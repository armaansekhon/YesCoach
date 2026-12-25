import { attempt } from './compat'
import type { EngineInterface } from 'claude-code'
import { parseLine } from './parse'
import { configDir, dataDir } from './paths'
import { excerpt } from './scrub'
import { buildTurns } from './turns'
import type { TranscriptEvent, Turn } from './types'

const CHUNK = 1 << 20
const DAY = 86_400_000
const TRIES = 5

type Offsets = Record<string, { offset: number; size: number }>
type FileRef = { path: string; size: number; mtimeMs: number; isSubagent: boolean }
type Session = { id: string; project: string; files: FileRef[] }

export type IngestOptions = {
  scope: 'all' | 'repo'
  cwd: string
  retentionDays: number
  onProgress?: (done: number, total: number) => void
}

// `$.env.get` names must be spelled literally, so they are read here once.
export async function dirs($: EngineInterface): Promise<{ config: string; data: string }> {
  const vars: Record<string, string | undefined> = {
    CLAUDE_CONFIG_DIR: await $.env.get('CLAUDE_CONFIG_DIR'),
    HOME: await $.env.get('HOME'),
    USERPROFILE: await $.env.get('USERPROFILE'),
  }
  const env = async (name: string) => vars[name]
  return { config: await configDir(env), data: await dataDir(env) }
}

// Claude Code's own folder naming: every character but a letter or digit is '-'.
export const projectFolder = (cwd: string): string => cwd.replace(/[^a-zA-Z0-9]/g, '-')

async function listDir($: EngineInterface, dir: string) {
  try {
    return await $.fs.list(dir)
  } catch {
    return []
  }
}

const fromBase64 = (b64: string): Uint8Array => (Uint8Array as unknown as { fromBase64: (s: string) => Uint8Array }).fromBase64(b64)

// Reads `size` bytes in 1 MiB chunks, handing each complete line to `onLine`;
// an unfinished last line is carried into the next chunk; at the end it is
// handed on only if it parses as JSON. Returns the byte offset just past the
// last line that ended in a newline.
async function readLines($: EngineInterface, path: string, size: number, onLine: (line: string) => void): Promise<number> {
  const dec = new TextDecoder()
  let carry: Uint8Array = new Uint8Array(0)
  let pos = 0
  let done = 0
  while (pos < size) {
    const { base64 } = await $.fs.read(path, { as: 'bytes', offset: pos, length: Math.min(CHUNK, size - pos) })
    const chunk = fromBase64(base64)
    if (chunk.length === 0) break
    pos += chunk.length
    let buf = chunk
    if (carry.length) {
      buf = new Uint8Array(carry.length + chunk.length)
      buf.set(carry)
      buf.set(chunk, carry.length)
    }
    const nl = buf.lastIndexOf(10)
    if (nl < 0) {
      carry = buf
      continue
    }
    for (const line of dec.decode(buf.subarray(0, nl)).split('\n')) if (line.trim()) onLine(line)
    carry = buf.slice(nl + 1)
    done = pos - carry.length
  }
  // A last line with no newline yet: used if it is already whole JSON, but the
  // offset stays before it, so a line still being written is read again.
  if (carry.length) {
    const last = dec.decode(carry)
    let whole = false
    try {
      JSON.parse(last)
      whole = true
    } catch {
      // still being written
    }
    if (whole && last.trim()) onLine(last)
  }
  return done
}

// A session's id, as Claude Code names its transcript and its folder.
const SESSION_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

async function findSessions($: EngineInterface, root: string, scope: IngestOptions['scope'], cwd: string): Promise<Session[]> {
  const only = scope === 'repo' ? projectFolder(cwd) : undefined
  const out = new Map<string, Session>()
  for (const p of await listDir($, root)) {
    if (p.kind !== 'dir' || (only !== undefined && p.name !== only)) continue
    const dir = `${root}/${p.name}`
    const of = (id: string): Session => {
      const key = `${p.name}/${id}`
      if (!out.has(key)) out.set(key, { id, project: p.name, files: [] })
      return out.get(key)!
    }
    const entries = await listDir($, dir)
    const mains = new Set(entries.flatMap(e => (e.kind === 'file' && e.name.endsWith('.jsonl') ? [e.name.slice(0, -6)] : [])))
    for (const e of entries) {
      if (e.kind === 'file' && e.name.endsWith('.jsonl')) {
        of(e.name.slice(0, -6)).files.push({ path: `${dir}/${e.name}`, size: e.size, mtimeMs: e.mtimeMs, isSubagent: false })
      } else if (e.kind === 'dir' && (mains.has(e.name) || SESSION_ID.test(e.name))) {
        // Only a session's own folder holds its subagents; `memory` and any
        // other folder of the project are not sessions.
        const sub = `${dir}/${e.name}/subagents`
        for (const s of await listDir($, sub)) {
          if (s.kind === 'file' && s.name.endsWith('.jsonl')) of(e.name).files.push({ path: `${sub}/${s.name}`, size: s.size, mtimeMs: s.mtimeMs, isSubagent: true })
        }
      }
    }
  }
  return [...out.values()]
}

const srcKey = (s: Session): string => `${s.project}/${s.id}`
const monthOf = (ts: string): string => ts.slice(0, 7)
const monthFile = (data: string, month: string): string => `${data}/turns-${month}.jsonl`
const byTs = (a: Turn, b: Turn): number => (a.ts < b.ts ? -1 : a.ts > b.ts ? 1 : 0)
const serialize = (turns: Turn[]): string => turns.map(t => JSON.stringify(t) + '\n').join('')

async function readMonth($: EngineInterface, path: string) {
  const st = await $.fs.stat(path).catch(() => undefined)
  const turns: Turn[] = []
  if (st) await readLines($, path, st.size, line => {
    try {
      turns.push(JSON.parse(line))
    } catch {
      // a bad line is skipped
    }
  })
  return { turns, version: st ? st.version : 0 }
}

const srcsOf = (t: Turn): string[] => t.srcs ?? [`${t.project}/${t.sessionId}`]

// One turn per id: where several files produced it, the one with more tokens,
// noting every file that holds it.
function dedupe(turns: Turn[]): Turn[] {
  const out = new Map<string, Turn>()
  for (const t of turns) {
    const had = out.get(t.id)
    if (!had) { out.set(t.id, t); continue }
    const srcs = [...new Set([...srcsOf(had), ...srcsOf(t)])]
    out.set(t.id, { ...(t.tokens > had.tokens ? t : had), srcs })
  }
  return [...out.values()]
}

// Rewrites one month file: a stored turn loses the files re-read this run
// (`dropped`) from its sources and goes once no source is left, unless a re-read
// file produced it again; turns before the cutoff go; then `incoming` is added.
// Writes only on a change, conditioned on the version it read. Returns how
// many ids it newly stored.
async function upsertMonth($: EngineInterface, path: string, incoming: Turn[], dropped: Set<string>, cutoff: number): Promise<number> {
  for (let i = 0; i < TRIES; i++) {
    const { turns: old, version } = await readMonth($, path)
    const oldIds = new Set(old.map(t => t.id))
    const fresh = new Map(incoming.map(t => [t.id, t]))
    const kept: Turn[] = []
    for (const t of old) {
      if (Date.parse(t.ts) < cutoff) continue
      const left = srcsOf(t).filter(s => !dropped.has(s))
      const f = fresh.get(t.id)
      if (f) fresh.set(t.id, { ...f, srcs: [...new Set([...srcsOf(f), ...left])] })
      else if (left.length) kept.push(left.length === srcsOf(t).length ? t : { ...t, srcs: left })
    }
    const text = serialize([...kept, ...fresh.values()].sort(byTs))
    const added = incoming.filter(t => !oldIds.has(t.id)).length
    if (text === serialize(old)) return added
    if (version === undefined) {
      await $.fs.write(path, text)
      return added
    }
    const r = (text === '' && version > 0 && (await attempt(() => $.fs.remove(path, { ifVersion: version })))?.isDeleted)
      // Also where the file cannot be removed (an older Claude Code): left empty.
      || await $.fs.write(path, text, { ifVersion: version }).then(s => (s ? s.isSet : true))
    if (r) return added
  }
  throw new Error(`yescoach: ${path} kept changing`)
}

// The offsets with their version. An older store (seen on 2.1.300) keeps none and
// answers the bare value (undefined on a first read): version undefined there.
async function heldOffsets($: EngineInterface): Promise<{ value?: Offsets; version?: number }> {
  const r = (await $.store.get('offsets', { isVersioned: true })) as { value?: Offsets; version?: unknown } | Offsets | undefined
  if (r && typeof r.version === 'number') return r as { value?: Offsets; version: number }
  return r ? { value: r as Offsets } : {}
}

// Saves this run's offsets. On a version conflict it re-reads them and leaves
// alone each file another run has moved since this run began; where that run
// saw the file at another size, the entry is dropped so the next run re-reads
// it (this run may have stored an older snapshot of its turns). Entries under
// `under` that this run's listing did not find are dropped, so the key stays small.
async function saveOffsets($: EngineInterface, start: Offsets, version: number | undefined, mine: Offsets, under: string, listed: Set<string>): Promise<void> {
  const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)
  let base = start
  for (let i = 0; i < TRIES; i++) {
    const merged: Offsets = { ...base }
    for (const [path, o] of Object.entries(mine)) {
      if (same(base[path], start[path])) merged[path] = o
      else if (!same(base[path], o)) delete merged[path]
    }
    for (const path of Object.keys(merged)) if (path.startsWith(under) && !listed.has(path)) delete merged[path]
    if (same(merged, base)) return
    // No versions here: saved as it is.
    if (version === undefined) return void (await $.store.set('offsets', merged))
    const r = await $.store.set('offsets', merged, { ifVersion: version })
    if (r.isSet) return
    const again = await heldOffsets($)
    base = again.value ?? {}
    version = again.version
  }
  throw new Error('yescoach: offsets kept changing')
}

export async function ingest($: EngineInterface, opts: IngestOptions): Promise<{ added: number }> {
  const { config, data } = await dirs($)
  const root = `${config}/projects`
  const cutoff = (await $.clock.now()) - opts.retentionDays * DAY
  const held = await heldOffsets($)
  const start = held.value ?? {}

  const sessions = await findSessions($, root, opts.scope, opts.cwd)
  const listed = new Set(sessions.flatMap(s => s.files.map(f => f.path)))
  const under = opts.scope === 'repo' ? `${root}/${projectFolder(opts.cwd)}/` : `${root}/`
  // Turns stored before each kept its cost, or its after-cache count: every
  // session is read once more.
  const costKept = (await $.store.get('costKept')) === true && (await $.store.get('afterCacheKept')) === true && (await $.store.get('toolsKept')) === true && (await $.store.get('marksKept')) === true
  const changed = costKept ? sessions.filter(s => s.files.some(f => start[f.path]?.size !== f.size)) : sessions
  const mine: Offsets = {}
  const produced = new Map<string, Turn[]>()
  const skipped: string[] = []
  for (const [i, s] of changed.entries()) {
    // A session last written before the cutoff has nothing to keep: note it, read nothing.
    if (s.files.every(f => f.mtimeMs < cutoff)) {
      for (const f of s.files) mine[f.path] = { offset: f.size, size: f.size }
    } else {
      // A file can vanish between the listing and the read (Claude Code's
      // cleanup): that session is skipped, its offsets left for the next run.
      const events: TranscriptEvent[] = []
      const read: Offsets = {}
      try {
        for (const f of s.files) {
          const offset = await readLines($, f.path, f.size, line => events.push(...parseLine(line, f.isSubagent)))
          read[f.path] = { offset, size: f.size }
        }
      } catch (err) {
        skipped.push(String(err))
        opts.onProgress?.(i + 1, changed.length)
        continue
      }
      Object.assign(mine, read)
      const texts = new Map<string, string>()
      for (const e of events) if (e.kind === 'prompt') texts.set(`${e.sessionId}:${e.ts}`, e.text)
      const turns = buildTurns(events, s.project)
        .filter(t => Date.parse(t.ts) >= cutoff)
        .map(t => ({ ...t, excerpt: excerpt(texts.get(t.id) ?? ''), srcs: [srcKey(s)] }))
      produced.set(srcKey(s), turns)
    }
    opts.onProgress?.(i + 1, changed.length)
  }
  if (skipped.length) await $.ui.log(`yescoach skipped ${skipped.length} unreadable chat(s): ${skipped[0]}`, { to: 'debug' })

  // Month files: those this run adds to; with any session re-read, every
  // stored month (its old turns may be gone); always the ones the cutoff reaches.
  const cutMonth = monthOf(new Date(cutoff).toISOString())
  const incoming = new Map<string, Turn[]>()
  for (const t of dedupe([...produced.values()].flat())) { const k = monthOf(t.ts); const l = incoming.get(k); if (l) l.push(t); else incoming.set(k, [t]) }
  const stored = (await listDir($, data)).flatMap(e => (e.kind === 'file' && /^turns-\d{4}-\d{2}\.jsonl$/.test(e.name) ? [e.name.slice(6, 13)] : []))
  const months = new Set([...incoming.keys(), ...stored.filter(m => m <= cutMonth || produced.size > 0)])
  const dropped = new Set(produced.keys())
  let added = 0
  for (const m of [...months].sort()) {
    if (m < cutMonth) await attempt(() => $.fs.remove(monthFile(data, m)))
    else added += await upsertMonth($, monthFile(data, m), incoming.get(m) ?? [], dropped, cutoff)
  }

  await saveOffsets($, start, held.version, mine, under, listed)
  // Kept once a read skipped none (a repo-scoped read covers its project
  // alone: other projects' older turns keep no cost, and score by tokens).
  if (!costKept && skipped.length === 0) {
    await $.store.set('costKept', true)
    await $.store.set('afterCacheKept', true)
    await $.store.set('toolsKept', true)
    await $.store.set('marksKept', true)
  }
  return { added }
}

export type Survey = { projects: number; files: number; from: number; to: number }

// What a first read would cover, from the listing alone (nothing is parsed):
// transcripts written since the cutoff, their projects, and when they were written.
export async function survey($: EngineInterface, opts: Omit<IngestOptions, 'onProgress'>): Promise<Survey> {
  const { config } = await dirs($)
  const now = await $.clock.now()
  const cutoff = now - opts.retentionDays * DAY
  const sessions = await findSessions($, `${config}/projects`, opts.scope, opts.cwd)
  const files = sessions.flatMap(s => s.files.filter(f => f.mtimeMs >= cutoff).map(f => ({ ...f, project: s.project })))
  const times = files.map(f => f.mtimeMs)
  return {
    projects: new Set(files.map(f => f.project)).size,
    files: files.length,
    from: times.length ? Math.min(...times) : now,
    to: times.length ? Math.max(...times) : now,
  }
}

export async function loadTurns($: EngineInterface, sinceDays: number): Promise<Turn[]> {
  const { data } = await dirs($)
  const now = await $.clock.now()
  const cutoff = now - sinceDays * DAY
  const end = monthOf(new Date(now).toISOString())
  const out: Turn[] = []
  const d = new Date(cutoff)
  for (let y = d.getUTCFullYear(), m = d.getUTCMonth(); ; m === 11 ? (y++, (m = 0)) : m++) {
    const month = `${y}-${String(m + 1).padStart(2, '0')}`
    if (month > end) break
    const { turns } = await readMonth($, monthFile(data, month))
    out.push(...turns.filter(t => Date.parse(t.ts) >= cutoff))
  }
  return out.sort(byTs)
}

// 4b check-up: chats in reach (written since the cutoff, but over `olderMs`
// ago) whose size the history read has not caught up with.
export async function staleChats($: EngineInterface, opts: Omit<IngestOptions, 'onProgress'>, olderMs: number): Promise<number> {
  const { config } = await dirs($)
  const now = await $.clock.now()
  const cutoff = now - opts.retentionDays * DAY
  const offsets = ((await $.store.get('offsets').catch(() => undefined)) ?? {}) as Offsets
  const sessions = await findSessions($, `${config}/projects`, opts.scope, opts.cwd)
  return sessions.filter(s => s.files.some(f => f.mtimeMs >= cutoff && f.mtimeMs < now - olderMs && offsets[f.path]?.size !== f.size)).length
}
