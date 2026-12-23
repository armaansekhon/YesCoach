import { expect, mock, test } from 'claude-code/testing'
import type { Engine } from 'claude-code/testing'
import type { On } from 'claude-code'
import { projectFolder } from './lib/ingest'

// Ingest runs from the plugin's own session.start hook; these hooks stand for
// the engine beneath it, over an in-memory file map and store.
const NOW = Date.parse('2026-12-16T12:00:00.000Z')
const P = '/cfg/projects'
const DATA = '/cfg/yescoach'
const MIB = 1 << 20
const enc = new TextEncoder()
const dec = new TextDecoder()

const iso = (daysAgo: number, min = 0) => new Date(NOW - daysAgo * 86_400_000 + min * 60_000).toISOString()
const user = (sid: string, ts: string, text: string) =>
  JSON.stringify({ type: 'user', timestamp: ts, sessionId: sid, message: { role: 'user', content: text } })
const asst = (sid: string, ts: string) =>
  JSON.stringify({
    type: 'assistant', timestamp: ts, sessionId: sid,
    message: { model: 'm', usage: { input_tokens: 10, output_tokens: 5, cache_read_input_tokens: 0, cache_creation_input_tokens: 0 }, content: [] },
  })
const jsonl = (...lines: string[]) => lines.map(l => l + '\n').join('')
// A session of `n` prompts, each answered, starting `daysAgo` days back.
const session = (sid: string, n: number, daysAgo = 1) =>
  jsonl(...Array.from({ length: n }, (_, i) => [user(sid, iso(daysAgo, i * 2), `prompt ${i} of ${sid}`), asst(sid, iso(daysAgo, i * 2 + 1))]).flat())

type Turn = { id: string; sessionId: string; project: string; ts: string; excerpt: string; promptChars: number }

function world(t: Engine, on: On, opts: { costKept?: false; afterCacheKept?: false; firstRunDone?: boolean; conflictOnce?: 'advanced' | 'other' | 'newer'; offsets?: Record<string, unknown>; denyRead?: string; toolsKept?: true } = {}) {
  const clock = mock.clock(on, { now: NOW })
  mock.env(on, { CLAUDE_CONFIG_DIR: '/cfg', HOME: '/h' })
  const files = new Map<string, Uint8Array>()
  const versions = new Map<string, number>()
  let tick = 1
  const reads: { path: string; offset?: number; length?: number }[] = []
  const writes: string[] = []
  const storeSets: string[] = []
  const lists: string[] = []
  const put = (path: string, bytes: Uint8Array) => { files.set(path, bytes); versions.set(path, tick++) }

  on('fs.list', (_, e) => {
    lists.push(e.path)
    const dir = e.path.replace(/\/$/, '') + '/'
    const seen = new Map<string, { name: string; kind: 'file' | 'dir'; size: number; mtimeMs: number; isLink: boolean }>()
    for (const [p, b] of files) {
      if (!p.startsWith(dir)) continue
      const rest = p.slice(dir.length)
      const name = rest.split('/')[0] ?? ''
      const isDir = rest.includes('/')
      seen.set(name, { name, kind: isDir ? 'dir' : 'file', size: isDir ? 0 : b.length, mtimeMs: isDir ? 0 : NOW, isLink: false })
    }
    return seen.size ? { value: [...seen.values()] } : { deny: `${e.path} failed: ENOENT` }
  })
  on('fs.stat', (_, e) => {
    const b = files.get(e.path)
    return b ? { value: { kind: 'file', size: b.length, mtimeMs: NOW, isLink: false, version: versions.get(e.path) } } : { deny: `${e.path} failed: ENOENT` }
  })
  on('fs.read', (_, e) => {
    reads.push({ path: e.path, offset: e.offset, length: e.length })
    if (opts.denyRead && e.path.includes(opts.denyRead)) return { deny: `${e.path} failed: ENOENT` }
    const b = files.get(e.path)
    if (!b) return { deny: `${e.path} failed: ENOENT` }
    const off = e.offset ?? 0
    const part = b.subarray(off, e.length === undefined ? b.length : off + e.length)
    return { value: e.as === 'bytes' ? { base64: (part as any).toBase64() } : dec.decode(part) }
  })
  on('fs.write', (_, e) => {
    writes.push(e.path)
    const cur = files.has(e.path) ? versions.get(e.path)! : 0
    if (e.ifVersion !== undefined && e.ifVersion !== cur) return { value: { isSet: false, version: cur } }
    put(e.path, enc.encode(e.text))
    return { value: e.ifVersion === undefined ? undefined : { isSet: true, version: versions.get(e.path)! } }
  })
  on('fs.remove', (_, e) => {
    writes.push(e.path)
    const cur = files.has(e.path) ? versions.get(e.path)! : 0
    if (e.ifVersion !== undefined && e.ifVersion !== cur) return { value: { isDeleted: false, version: cur } }
    files.delete(e.path)
    return { value: e.ifVersion === undefined ? undefined : { isDeleted: true, version: 0 } }
  })

  const store = new Map<string, { value: unknown; version: number }>()
  if (opts.firstRunDone !== false) store.set('firstRunDone', { value: true, version: 1 })
  if (opts.offsets) store.set('offsets', { value: opts.offsets, version: 1 })
  // Turns stored since costs were kept, unless the test says otherwise.
  if (opts.costKept !== false) store.set('costKept', { value: true, version: 1 })
  if (opts.costKept !== false && opts.afterCacheKept !== false) store.set('afterCacheKept', { value: true, version: 1 })
  if (opts.toolsKept) store.set('toolsKept', { value: true, version: 1 })
  let conflictOnce = opts.conflictOnce
  on('store.get', (_, e) => {
    const s = store.get(e.key)
    return e.isVersioned ? { value: s?.value, version: s?.version ?? 0 } : { value: s?.value }
  })
  on('store.set', (_, e) => {
    storeSets.push(e.key)
    const cur = store.get(e.key)?.version ?? 0
    const value = JSON.parse(JSON.stringify(e.value))
    if (e.ifVersion === undefined) { store.set(e.key, { value, version: cur + 1 }); return { value: undefined } }
    if (conflictOnce && e.key === 'offsets') {
      // Another session's run got there first: it advanced the same files, read
      // them at a newer size, or advanced other files.
      const other = conflictOnce === 'advanced' ? value
        : conflictOnce === 'newer' ? Object.fromEntries(Object.keys(value).map(k => {
          // the file grew and that run saw (and saved) the new size
          put(k, enc.encode(dec.decode(files.get(k)) + jsonl(user('s1', iso(0, 1), 'grew while we ran'))))
          return [k, { offset: files.get(k)!.length, size: files.get(k)!.length }]
        }))
          : { ...(store.get(e.key)?.value as object), '/elsewhere.jsonl': { offset: 1, size: 1 } }
      conflictOnce = undefined
      store.set(e.key, { value: other, version: cur + 1 })
      return { value: { isSet: false, version: cur + 1 } }
    }
    if (e.ifVersion !== cur) return { value: { isSet: false, version: cur } }
    store.set(e.key, { value, version: cur + 1 })
    return { value: { isSet: true, version: cur + 1 } }
  })
  const logs: string[] = []
  on('ui.log', (_, e) => { logs.push(e.text); return { value: undefined } })
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('command.register', (_, e) => ({ value: { command: e.name } }))

  return {
    reads, writes, storeSets, logs, lists,
    allowReads() { opts.denyRead = undefined },
    offsets: () => (store.get('offsets')?.value ?? {}) as Record<string, unknown>,
    put: (path: string, text: string) => put(path, enc.encode(text)),
    async run(cwd = '/work/app') {
      await t.session.start({ cwd, surface: 'desktop', isInteractive: true })
      for (let i = 0; i < 20; i++) await clock.settle()
    },
    turns(): Turn[] {
      return [...files].filter(([p]) => /\/turns-\d{4}-\d{2}\.jsonl$/.test(p))
        .flatMap(([, b]) => dec.decode(b).split('\n').filter(Boolean).map(l => JSON.parse(l)))
    },
  }
}

const ids = (ts: Turn[]) => ts.map(t => t.id).sort()

test('(a) two sessions, one with a subagent, give every prompt one turn', async (t, on) => {
  const w = world(t, on)
  w.put(`${P}/-work-app/s1.jsonl`, session('s1', 3))
  w.put(`${P}/-work-app/s1/subagents/agent-1.jsonl`, jsonl(asst('s1', iso(1, 1))))
  w.put(`${P}/-other/s2.jsonl`, session('s2', 2))
  await w.run()
  const turns = w.turns()
  expect(turns.length).toBe(5)
  expect(new Set(turns.map(x => x.id)).size).toBe(5)
  expect(turns.find(x => x.sessionId === 's2')?.project).toBe('-other')
  expect(turns.find(x => x.id === `s1:${iso(1, 0)}`)?.excerpt).toBe('prompt 0 of s1')
  for (const x of turns) expect(x.excerpt.length).toBeLessThanOrEqual(160)
})

test('only a session\'s own folder is looked in for subagents: memory and other folders are not', async (t, on) => {
  const w = world(t, on)
  w.put(`${P}/-work-app/s1.jsonl`, session('s1', 1))
  w.put(`${P}/-work-app/s1/subagents/agent-1.jsonl`, jsonl(asst('s1', iso(1, 1))))
  w.put(`${P}/-work-app/memory/MEMORY.md`, '- a note\n')
  w.put(`${P}/-work-app/memory/subagents/x.jsonl`, jsonl(asst('memory', iso(1, 1))))
  w.put(`${P}/-work-app/0b6f9c1e-1111-4222-8333-944455556666/subagents/agent-2.jsonl`, jsonl(asst('0b6f9c1e-1111-4222-8333-944455556666', iso(1, 3))))
  await w.run()
  expect(w.lists).toContain(`${P}/-work-app/s1/subagents`)
  // A session id with its main file gone (cleaned up) still is one.
  expect(w.lists).toContain(`${P}/-work-app/0b6f9c1e-1111-4222-8333-944455556666/subagents`)
  expect(w.lists.filter(l => l.includes('/memory'))).toEqual([])
  expect(w.turns().some(x => x.sessionId === 'memory')).toBe(false)
})

test('(b) a second run with no file changes writes nothing', async (t, on) => {
  const w = world(t, on)
  w.put(`${P}/-work-app/s1.jsonl`, session('s1', 2))
  await w.run()
  const before = ids(w.turns())
  w.writes.length = 0
  w.reads.length = 0
  w.storeSets.length = 0
  await w.run()
  expect(ids(w.turns())).toEqual(before)
  expect(w.writes).toEqual([])
  expect(w.storeSets).toEqual([])
  expect(w.reads.filter(r => r.path.endsWith('s1.jsonl'))).toEqual([])
})

test('(b2) a still-running turn is updated, not stored partial', async (t, on) => {
  const w = world(t, on)
  const first = jsonl(user('s1', iso(1, 0), 'build it'))
  w.put(`${P}/-work-app/s1.jsonl`, first)
  await w.run()
  expect(w.turns()[0]?.id).toBe(`s1:${iso(1, 0)}`)
  w.put(`${P}/-work-app/s1.jsonl`, first + jsonl(asst('s1', iso(1, 1)), user('s1', iso(1, 2), 'next')))
  await w.run()
  const turns = w.turns()
  expect(turns.length).toBe(2)
  expect((turns.find(x => x.id === `s1:${iso(1, 0)}`) as any).tokens).toBe(15)
})

test('(c) a line longer than 1 MiB across chunks is parsed once', async (t, on) => {
  const w = world(t, on)
  const big = 'é'.repeat(700_000) + 'x' // about 1.4 MB of UTF-8, two bytes a character
  w.put(`${P}/-work-app/s1.jsonl`, jsonl(user('s1', iso(1, 0), 'small'), user('s1', iso(1, 1), big), user('s1', iso(1, 2), 'after')))
  await w.run()
  const turns = w.turns()
  expect(turns.length).toBe(3)
  expect(new Set(turns.map(x => x.id)).size).toBe(3)
  expect(turns.find(x => x.id === `s1:${iso(1, 1)}`)?.promptChars).toBe(big.length)
  const transcriptReads = w.reads.filter(r => r.path.endsWith('s1.jsonl'))
  expect(transcriptReads.length).toBeGreaterThan(1)
  for (const r of transcriptReads) expect(r.length ?? Infinity).toBeLessThanOrEqual(MIB)
})

test('(c2) an unfinished last line waits for its newline', async (t, on) => {
  const w = world(t, on)
  const done = jsonl(user('s1', iso(1, 0), 'one'))
  const partial = user('s1', iso(1, 2), 'two')
  w.put(`${P}/-work-app/s1.jsonl`, done + partial.slice(0, 20))
  await w.run()
  expect(w.turns().length).toBe(1)
  w.put(`${P}/-work-app/s1.jsonl`, done + partial + '\n')
  await w.run()
  expect(w.turns().length).toBe(2)
})

test('(d) a file that shrinks has its turns replaced, no duplicates', async (t, on) => {
  const w = world(t, on)
  w.put(`${P}/-work-app/s1.jsonl`, session('s1', 3))
  w.put(`${P}/-work-app/s2.jsonl`, session('s2', 1))
  await w.run()
  expect(w.turns().length).toBe(4)
  w.put(`${P}/-work-app/s1.jsonl`, jsonl(user('s1', iso(0, 5), 'fresh start')))
  await w.run()
  const turns = w.turns()
  expect(ids(turns)).toEqual([`s1:${iso(0, 5)}`, `s2:${iso(1, 0)}`].sort())
})

test('(e) an offsets version conflict leaves no duplicate turns', async (t, on) => {
  const w = world(t, on, { conflictOnce: 'advanced' })
  w.put(`${P}/-work-app/s1.jsonl`, session('s1', 2))
  await w.run()
  await w.run()
  w.put(`${P}/-work-app/s1.jsonl`, session('s1', 3))
  await w.run()
  const turns = w.turns()
  expect(turns.length).toBe(3)
  expect(new Set(turns.map(x => x.id)).size).toBe(3)
})

test('(e2) an offsets conflict over other files is retried and keeps both', async (t, on) => {
  const w = world(t, on, { conflictOnce: 'other' })
  w.put(`${P}/-work-app/s1.jsonl`, session('s1', 2))
  await w.run()
  w.writes.length = 0
  w.storeSets.length = 0
  await w.run()
  expect(w.writes).toEqual([])
  expect(w.storeSets).toEqual([])
  expect(w.turns().length).toBe(2)
})

test('(f) scope repo reads only the current project folder', { options: { scope: 'repo' } }, async (t, on) => {
  const w = world(t, on)
  w.put(`${P}/-Users-a-my-app-2-0/s1.jsonl`, session('s1', 2))
  w.put(`${P}/-elsewhere/s2.jsonl`, session('s2', 2))
  await w.run('/Users/a/my_app@2.0')
  expect(w.turns().map(x => x.sessionId)).toEqual(['s1', 's1'])
  expect(w.reads.some(r => r.path.includes('-elsewhere'))).toBe(false)
})

test('(g) turns older than retentionDays are not added and are pruned', { options: { retentionDays: 30 } }, async (t, on) => {
  const w = world(t, on)
  const old = { id: `s0:${iso(45)}`, sessionId: 's0', project: '-work-app', ts: iso(45), excerpt: 'old' }
  const recent = { id: `s0:${iso(20)}`, sessionId: 's0', project: '-work-app', ts: iso(20), excerpt: 'recent' }
  w.put(`${DATA}/turns-${iso(45).slice(0, 7)}.jsonl`, jsonl(JSON.stringify(old), JSON.stringify(recent)))
  w.put(`${DATA}/turns-2026-01.jsonl`, jsonl(JSON.stringify({ ...old, id: 'ancient', ts: '2026-01-05T00:00:00.000Z' })))
  w.put(`${P}/-work-app/s1.jsonl`, jsonl(user('s1', iso(45), 'too old'), user('s1', iso(2), 'kept')))
  await w.run()
  expect(ids(w.turns())).toEqual([`s0:${iso(20)}`, `s1:${iso(2)}`].sort())
})

test('nothing is read or written before firstRunDone', async (t, on) => {
  const w = world(t, on, { firstRunDone: false })
  w.put(`${P}/-work-app/s1.jsonl`, session('s1', 2))
  await w.run()
  expect(w.reads).toEqual([])
  expect(w.writes).toEqual([])
  // The one-time welcome's flag is the only thing kept; no history.
  expect(w.storeSets.filter(k => k !== 'welcomeShown')).toEqual([])
})

test('project folder follows Claude Code naming', () => {
  expect(projectFolder('/Users/a/my_app@2.0')).toBe('-Users-a-my-app-2-0')
})

test('offsets for transcripts that are gone are dropped', async (t, on) => {
  const gone = `${P}/-work-app/old.jsonl`
  const w = world(t, on, { offsets: { [gone]: { offset: 5, size: 5 }, '/not/under/root.jsonl': { offset: 1, size: 1 } } })
  w.put(`${P}/-work-app/s1.jsonl`, session('s1', 1))
  await w.run()
  expect(Object.keys(w.offsets()).sort()).toEqual(['/not/under/root.jsonl', `${P}/-work-app/s1.jsonl`].sort())
})

test('scope repo drops gone offsets only inside its own project', { options: { scope: 'repo' } }, async (t, on) => {
  const mineGone = `${P}/-work-app/old.jsonl`
  const otherProject = `${P}/-other/s9.jsonl`
  const w = world(t, on, { offsets: { [mineGone]: { offset: 5, size: 5 }, [otherProject]: { offset: 5, size: 5 } } })
  w.put(`${P}/-work-app/s1.jsonl`, session('s1', 1))
  await w.run('/work/app')
  expect(Object.keys(w.offsets()).sort()).toEqual([otherProject, `${P}/-work-app/s1.jsonl`].sort())
})

test('a run that lost the race to a newer read forces a re-read next run', async (t, on) => {
  const w = world(t, on, { conflictOnce: 'newer' })
  w.put(`${P}/-work-app/s1.jsonl`, session('s1', 2))
  await w.run()
  expect(w.offsets()[`${P}/-work-app/s1.jsonl`]).toBeUndefined()
  w.reads.length = 0
  await w.run()
  expect(w.reads.some(r => r.path.endsWith('s1.jsonl'))).toBe(true)
  expect((w.offsets()[`${P}/-work-app/s1.jsonl`] as any)?.size).toBeGreaterThan(0)
  expect(w.turns().length).toBe(3)
})

test('a prompt line repeated in a resumed session file is stored once', async (t, on) => {
  const w = world(t, on)
  const original = jsonl(user('s1', iso(1, 0), 'build it'), asst('s1', iso(1, 1)))
  w.put(`${P}/-work-app/s1.jsonl`, original)
  await w.run()
  expect(ids(w.turns())).toEqual([`s1:${iso(1, 0)}`])
  // Resumed in another file: the earlier lines are copied in, then new work.
  w.put(`${P}/-work-app/s2.jsonl`, original + jsonl(user('s2', iso(1, 10), 'more'), asst('s2', iso(1, 11))))
  w.writes.length = 0
  await w.run()
  expect(ids(w.turns())).toEqual([`s1:${iso(1, 0)}`, `s2:${iso(1, 10)}`].sort())
})

test('the same prompt line in two files read in one run gives one turn', async (t, on) => {
  const original = jsonl(user('s1', iso(1, 0), 'build it'), asst('s1', iso(1, 1)))
  const w2 = world(t, on)
  w2.put(`${P}/-x/a.jsonl`, original)
  w2.put(`${P}/-x/b.jsonl`, original)
  await w2.run()
  expect(ids(w2.turns())).toEqual([`s1:${iso(1, 0)}`])
})

test('a turn another file still produces is kept when its own file drops it', async (t, on) => {
  const w = world(t, on)
  const original = jsonl(user('s1', iso(1, 0), 'build it'), asst('s1', iso(1, 1)))
  w.put(`${P}/-work-app/s1.jsonl`, original + jsonl(user('s1', iso(1, 2), 'only in s1')))
  w.put(`${P}/-work-app/s2.jsonl`, original + jsonl(user('s2', iso(1, 10), 'more')))
  await w.run()
  expect(w.turns().length).toBe(3)
  // s1's file is rewritten without its earlier prompts; s2's file is unchanged.
  w.put(`${P}/-work-app/s1.jsonl`, jsonl(user('s1', iso(0, 5), 'fresh start')))
  await w.run()
  expect(ids(w.turns())).toEqual([`s1:${iso(1, 0)}`, `s1:${iso(0, 5)}`, `s2:${iso(1, 10)}`].sort())
})

test('a transcript that cannot be read is skipped; the others are stored', async (t, on) => {
  const w = world(t, on, { denyRead: 's2.jsonl' })
  w.put(`${P}/-work-app/s1.jsonl`, session('s1', 2))
  w.put(`${P}/-work-app/s2.jsonl`, session('s2', 2))
  w.put(`${P}/-work-app/s3.jsonl`, session('s3', 1))
  await w.run()
  expect(w.turns().map(x => x.sessionId).sort()).toEqual(['s1', 's1', 's3'])
  // Not marked read, so a later run tries it again.
  expect(w.offsets()[`${P}/-work-app/s2.jsonl`]).toBeUndefined()
  expect(w.logs.filter(l => l.includes('s2.jsonl')).length).toBe(1)
  w.allowReads()
  await w.run()
  expect(w.turns().length).toBe(5)
})

test('a complete last line with no newline is parsed, its offset not passed', async (t, on) => {
  const w = world(t, on)
  const done = jsonl(user('s1', iso(1, 0), 'one'))
  w.put(`${P}/-work-app/s1.jsonl`, done + user('s1', iso(1, 2), 'two'))
  await w.run()
  expect(ids(w.turns())).toEqual([`s1:${iso(1, 0)}`, `s1:${iso(1, 2)}`])
  expect((w.offsets()[`${P}/-work-app/s1.jsonl`] as any).offset).toBe(enc.encode(done).length)
  // Its newline arrives: the file is re-read, still one turn each.
  w.put(`${P}/-work-app/s1.jsonl`, done + jsonl(user('s1', iso(1, 2), 'two')))
  await w.run()
  expect(ids(w.turns())).toEqual([`s1:${iso(1, 0)}`, `s1:${iso(1, 2)}`])
})

test('turns stored before costs were kept are read again once, so the score can compare cost', async (t, on) => {
  const text = session('s1', 2)
  const path = `${P}/-work-app/s1.jsonl`
  const w = world(t, on, { costKept: false, offsets: { [path]: { offset: enc.encode(text).length, size: enc.encode(text).length } } })
  w.put(path, text)
  await w.run()
  expect(w.reads.some(r => r.path === path)).toBe(true)
  // 10 in, 5 out per answer: 10 + 5 * 5.
  expect(w.turns().map(x => (x as Turn & { cost?: number }).cost)).toEqual([35, 35])
  w.reads.length = 0
  await w.run()
  expect(w.reads.filter(r => r.path === path)).toEqual([])
})

test('turns stored before the after-cache count was kept are read again once, so the ?? box can say it', async (t, on) => {
  const text = session('s1', 2)
  const path = `${P}/-work-app/s1.jsonl`
  const w = world(t, on, { afterCacheKept: false, offsets: { [path]: { offset: enc.encode(text).length, size: enc.encode(text).length } } })
  w.put(path, text)
  await w.run()
  expect(w.reads.some(r => r.path === path)).toBe(true)
  expect(w.turns().every(x => typeof (x as Turn & { afterCache?: number }).afterCache === 'number')).toBe(true)
  w.reads.length = 0
  await w.run()
  expect(w.reads.filter(r => r.path === path)).toEqual([])
})

test('4d: turns stored before marks were kept are read again once, so the ladder can see commands and pictures', async (t, on) => {
  const text = session('s1', 2)
  const path = `${P}/-work-app/s1.jsonl`
  const w = world(t, on, { toolsKept: true, offsets: { [path]: { offset: enc.encode(text).length, size: enc.encode(text).length } } })
  w.put(path, text)
  await w.run()
  expect(w.reads.some(r => r.path === path)).toBe(true)
  expect(w.storeSets).toContain('marksKept')
  w.reads.length = 0
  await w.run()
  expect(w.reads.filter(r => r.path === path)).toEqual([])
})
