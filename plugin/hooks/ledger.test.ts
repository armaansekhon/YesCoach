// 4a: the help ledger — one line per sent prompt, joined to stored turns by
// session, time and a hash of the scrubbed excerpt (never prompt words).
import { expect, test } from 'claude-code/testing'
import { appendLines, dayOf, joinLedger, readLines, textHash, type FilePort, type LedgerLine } from './lib/ledger'
import { excerpt } from './lib/scrub'
import type { Turn } from './lib/types'

const T0 = new Date(2026, 11, 22, 10, 0, 0).getTime()
const turn = (id: string, sid: string, at: number, text: string): Turn =>
  ({ id, sessionId: sid, project: 'p', ts: new Date(at).toISOString(), excerpt: excerpt(text), promptChars: text.length, ctxAtSend: 0, tokens: 1000, toolCalls: 0, agents: 0, kind: 'feature', files: [], interrupted: false, fixup: false, model: 'm' })
const line = (sid: string, at: number, text: string, more: Partial<LedgerLine> = {}): LedgerLine => ({ sid, at, hash: textHash(text), habits: [], ...more })

test('textHash matches a stored excerpt; 8 hex; differs by text', () => {
  const long = 'fix the login '.repeat(30)
  expect(textHash(long)).toBe(textHash(excerpt(long)))
  expect(textHash('a')).toMatch(/^[0-9a-f]{8}$/)
  expect(textHash('fix the login')).not.toBe(textHash('fix the logout'))
})

test('dayOf is the local calendar day', () => {
  const late = new Date(2026, 11, 22, 23, 59).getTime()
  expect(dayOf(late)).toBe('2026-12-22')
  expect(dayOf(late + 2 * 60_000)).toBe('2026-12-23')
})

test('join: twins in one second and two sessions each join their own turn', () => {
  const text = 'add a logout button'
  const turns = [turn('a1', 'a', T0, text), turn('a2', 'a', T0 + 800, text), turn('b1', 'b', T0 + 300, text)]
  const lines = [line('a', T0 + 50, text, { hint: ['where'] }), line('a', T0 + 820, text), line('b', T0 + 310, text, { review: 'better' })]
  const m = joinLedger(turns, lines)
  expect(m.size).toBe(3)
  expect(m.get('a1')!.hint).toEqual(['where'])
  expect(m.get('a2')!.hint).toBeUndefined()
  expect(m.get('b1')!.review).toBe('better')
})

test('join: 11 s off or another hash does not join', () => {
  const turns = [turn('a1', 'a', T0, 'fix the crash')]
  expect(joinLedger(turns, [line('a', T0 + 11_000, 'fix the crash')]).size).toBe(0)
  expect(joinLedger(turns, [line('a', T0, 'fix the other crash')]).size).toBe(0)
})

test('join: a live guard choice goes to the turn running then', () => {
  const turns = [turn('a1', 'a', T0, 'refactor the auth module'), turn('a2', 'a', T0 + 600_000, 'now the tests')]
  const lines = [line('a', T0, 'refactor the auth module'), { sid: 'a', at: T0 + 120_000, hash: '', habits: [], live: true as const, guard: { id: 'circles', choice: 'stop' } }]
  expect(joinLedger(turns, lines).get('a1')!.guard).toEqual({ id: 'circles', choice: 'stop' })
})

function memPort(opts: { missOnce?: boolean } = {}) {
  const files = new Map<string, { text: string; version: number }>()
  let miss = opts.missOnce === true
  const port: FilePort = {
    async read(p) { return files.get(p) ?? null },
    async write(p, text, ifVersion) {
      const cur = files.get(p)?.version ?? 0
      if (miss) { miss = false; files.set(p, { text: (files.get(p)?.text ?? '') + JSON.stringify(line('x', T0, 'other session')) + '\n', version: cur + 1 }); return false }
      if (ifVersion !== undefined && ifVersion !== cur) return false
      files.set(p, { text, version: cur + 1 })
      return true
    },
  }
  return { files, port }
}

test('read/append: missing file is empty; a corrupt line is skipped; a version miss is retried once', async () => {
  const { files, port } = memPort({ missOnce: true })
  expect(await readLines(port, '/d/help-2026-12.jsonl')).toEqual([])
  await appendLines(port, '/d/help-2026-12.jsonl', [line('a', T0, 'first')])
  const got = await readLines(port, '/d/help-2026-12.jsonl')
  expect(got.map(l => l.sid).sort()).toEqual(['a', 'x'])
  files.set('/d/help-2026-12.jsonl', { text: files.get('/d/help-2026-12.jsonl')!.text + '{not json\n', version: 9 })
  expect((await readLines(port, '/d/help-2026-12.jsonl')).length).toBe(2)
})
