// Plan 4a: the help ledger. One line per prompt the person sent: the habits
// they wrote themselves and the help the coach gave it (a hint taken, the ??
// box's outcome, a guard's choice). Numbers and ids only: the hash joins a
// line to its stored turn and cannot be read back as words. A separate file
// on purpose: ingest re-reads sessions and upserts turns, which would wipe
// any field written onto a stored turn.
import type { EngineInterface } from 'claude-code'
import { dirs } from './ingest'
import { excerpt } from './scrub'
import type { Turn } from './types'

export type Help = { hint?: string[]; review?: 'better' | 'edited' | 'mine' | 'closed'; guard?: { id: string; choice: string } }
export type LedgerLine = { sid: string; at: number; hash: string; habits: string[]; partial?: true; backfill?: true; live?: true } & Help

const JOIN_MS = 10_000

// FNV-1a 32 over the scrubbed 160-char excerpt, as a stored turn keeps it.
export function textHash(text: string): string {
  let h = 0x811c9dc5
  for (const ch of excerpt(text)) {
    const c = ch.codePointAt(0)!
    h ^= c & 0xff
    h = Math.imul(h, 0x01000193) >>> 0
    if (c > 0xff) {
      h ^= c >>> 8
      h = Math.imul(h, 0x01000193) >>> 0
    }
  }
  return h.toString(16).padStart(8, '0')
}

const two = (n: number) => String(n).padStart(2, '0')
// The local calendar day of a moment: YYYY-MM-DD.
export function dayOf(ms: number): string {
  const d = new Date(ms)
  return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`
}
export function monthOf(ms: number): string {
  const d = new Date(ms)
  return `${d.getFullYear()}-${two(d.getMonth() + 1)}`
}
export const ledgerPath = (dataDir: string, ms: number): string => `${dataDir}/help-${monthOf(ms)}.jsonl`

// ---- Files, through a small port (the engine's fs, or memory in tests).
export type FilePort = {
  read(path: string): Promise<{ text: string; version: number } | null>
  // false: the file changed since `ifVersion` (another session wrote it).
  write(path: string, text: string, ifVersion?: number): Promise<boolean>
}

export function filePort($: EngineInterface): FilePort {
  return {
    async read(path) {
      const st = await $.fs.stat(path).catch(() => undefined)
      if (!st) return null
      const text = await $.fs.read(path).catch(() => null)
      return typeof text === 'string' ? { text, version: st.version ?? 0 } : null
    },
    // ifVersion 0: only if the file is not there yet (two sessions creating it).
    async write(path, text, ifVersion) {
      if (ifVersion === undefined) {
        await $.fs.write(path, text)
        return true
      }
      return $.fs.write(path, text, { ifVersion }).then(r => (r ? r.isSet : true))
    },
  }
}

const parse = (text: string): LedgerLine[] =>
  text.split('\n').flatMap(l => {
    if (!l.trim()) return []
    try {
      const v = JSON.parse(l) as LedgerLine
      return typeof v.sid === 'string' && typeof v.at === 'number' && typeof v.hash === 'string' ? [v] : []
    } catch {
      return []
    }
  })

export async function readLines(port: FilePort, path: string): Promise<LedgerLine[]> {
  const f = await port.read(path).catch(() => null)
  return f ? parse(f.text) : []
}

// Appends; on a version miss reads again and tries once more.
export async function appendLines<T = LedgerLine>(port: FilePort, path: string, lines: readonly T[]): Promise<void> {
  const add = lines.map(l => JSON.stringify(l) + '\n').join('')
  for (let i = 0; i < 2; i++) {
    const f = await port.read(path)
    if (await port.write(path, (f?.text ?? '') + add, f?.version ?? 0)) return
  }
  throw new Error(`yescoach: ${path} kept changing`)
}

async function dataDir($: EngineInterface): Promise<string> {
  return (await dirs($)).data
}

// Answers whether the line was written (4b, M4); never throws.
export async function appendLedger($: EngineInterface, line: LedgerLine): Promise<boolean> {
  try {
    await appendLines(filePort($), ledgerPath(await dataDir($), line.at), [line])
    return true
  } catch (err) {
    $.ui.log(`yescoach ledger write failed: ${err}`, { to: 'debug' })
    return false
  }
}

// The month files from `sinceMs` to now.
export async function readLedger($: EngineInterface, sinceMs: number, nowMs: number): Promise<LedgerLine[]> {
  const dir = await dataDir($)
  const port = filePort($)
  const out: LedgerLine[] = []
  const d = new Date(sinceMs)
  const cur = new Date(d.getFullYear(), d.getMonth(), 1)
  while (cur.getTime() <= nowMs) {
    out.push(...(await readLines(port, ledgerPath(dir, cur.getTime()))))
    cur.setMonth(cur.getMonth() + 1)
  }
  return out.filter(l => l.at >= sinceMs)
}

// Turn id → its prompt's line (same session, within 10 s, same hash; the
// nearest wins, each line once). A live guard choice joins the turn that was
// running then: the session's latest turn started before it.
export function joinLedger(turns: Turn[], lines: LedgerLine[]): Map<string, LedgerLine> {
  const out = new Map<string, LedgerLine>()
  const used = new Set<LedgerLine>()
  const prompts = lines.filter(l => !l.live)
  const pairs: { t: Turn; l: LedgerLine; d: number }[] = []
  for (const t of turns) {
    const at = Date.parse(t.ts)
    const h = textHash(t.excerpt)
    for (const l of prompts) {
      const d = Math.abs(l.at - at)
      if (l.sid === t.sessionId && d <= JOIN_MS && l.hash === h) pairs.push({ t, l, d })
    }
  }
  pairs.sort((a, b) => a.d - b.d)
  for (const p of pairs) {
    if (out.has(p.t.id) || used.has(p.l)) continue
    out.set(p.t.id, p.l)
    used.add(p.l)
  }
  for (const l of lines.filter(x => x.live && x.guard)) {
    const run = turns.filter(t => t.sessionId === l.sid && Date.parse(t.ts) <= l.at).sort((a, b) => Date.parse(b.ts) - Date.parse(a.ts))[0]
    if (!run) continue
    const cur = out.get(run.id) ?? { sid: l.sid, at: Date.parse(run.ts), hash: textHash(run.excerpt), habits: [] }
    if (!cur.guard) out.set(run.id, { ...cur, guard: l.guard! })
  }
  return out
}
