import { expect, test } from 'claude-code/testing'
import { buildTurns, classifyKind, isFixup, similarity } from './lib/turns'
import type { Turn, TranscriptEvent } from './lib/types'

const edit = (file: string, name = 'Edit') => ({ name, input: { file_path: file } })
const bash = (command: string) => ({ name: 'Bash', input: { command } })

test('tsx edit is ui', () => expect(classifyKind([edit('a.tsx')])).toBe('ui'))
test('simulator bash is ui', () => expect(classifyKind([bash('xcrun simctl; open simulator')])).toBe('ui'))
test('tests after edit, few files, is bugfix', () =>
  expect(classifyKind([edit('a.ts'), bash('npx vitest run')])).toBe('bugfix'))
test('tests after edit, many files, is feature', () =>
  expect(classifyKind([edit('a.ts'), edit('b.ts'), edit('c.ts'), edit('d.ts'), bash('pytest')])).toBe('feature'))
test('tests before any edit is not the bugfix rule', () =>
  expect(classifyKind([bash('pytest'), edit('a.ts')])).toBe('bugfix'))
test('edits with no test run: few files bugfix, many feature', () => {
  expect(classifyKind([edit('a.ts'), edit('b.ts', 'Write')])).toBe('bugfix')
  expect(classifyKind([edit('a.ts'), edit('b.ts'), edit('c.ts'), edit('d.ts')])).toBe('feature')
})
test('md edits only is docs', () => expect(classifyKind([edit('README.md')])).toBe('docs'))
test('git bash without edits is git', () => expect(classifyKind([bash('git status')])).toBe('git'))
test('web tools are research', () => expect(classifyKind([{ name: 'WebSearch', input: {} }])).toBe('research'))
test('read-only is research', () => expect(classifyKind([{ name: 'Read', input: {} }, { name: 'Grep', input: {} }])).toBe('research'))
test('no tools is chat', () => expect(classifyKind([])).toBe('chat'))

test('similarity English', () => expect(similarity('make the cards better', 'make the cards better please')).toBeGreaterThan(0.6))
test('similarity Hindi', () => expect(similarity('इस बटन को ठीक करो', 'इस बटन को ठीक करो अभी')).toBeGreaterThan(0.6))
test('similarity unrelated', () => expect(similarity('fix login', 'write release notes')).toBeLessThan(0.2))
test('similarity Hinglish', () => expect(similarity('isko thoda better karo', 'isko thoda aur better karo yaar')).toBeGreaterThan(0.5))
test('similarity Arabic', () => expect(similarity('أصلح زر الدخول', 'أصلح زر الدخول الآن')).toBeGreaterThan(0.6))
test('similarity mixed script runs', () => {
  const v = similarity('login button ko fix karo', 'लॉगिन बटन fix karo')
  expect(v >= 0 && v <= 1).toBe(true)
})
test('similarity short strings compare whole', () => {
  expect(similarity('ok', 'ok')).toBe(1)
  expect(similarity('ok', 'no')).toBe(0)
  expect(similarity('', '')).toBe(0)
})

const turn = (o: Partial<Turn>): Turn => ({
  id: 'x', sessionId: 's', project: 'p', ts: '', excerpt: '', promptChars: 0, ctxAtSend: 0, tokens: 0,
  toolCalls: 0, agents: 0, kind: 'chat', files: [], interrupted: false, fixup: false, model: '', ...o,
})
test('isFixup: short gap + same file', () =>
  expect(isFixup(turn({ files: ['a.ts'] }), 'alpha beta', turn({ files: ['a.ts'] }), 'zzz qqq', 2 * 60000)).toBe(true))
test('isFixup: long gap false', () =>
  expect(isFixup(turn({ files: ['a.ts'] }), 'alpha', turn({ files: ['a.ts'] }), 'alpha', 2 * 3600000)).toBe(false))

const u = { input: 1, output: 2, cacheRead: 10, cacheCreate: 100 }
test('buildTurns on a 3-prompt session', () => {
  const ev: TranscriptEvent[] = [
    { kind: 'prompt', ts: '2026-01-01T00:00:00Z', sessionId: 's', text: 'make the cards better' },
    { kind: 'reply', ts: '2026-01-01T00:00:05Z', sessionId: 's', usage: u, model: 'm1' },
    { kind: 'tool', ts: '2026-01-01T00:00:05Z', sessionId: 's', name: 'Edit', input: { file_path: 'a.ts' } },
    { kind: 'prompt', ts: '2026-01-01T00:01:00Z', sessionId: 's', text: 'make the cards better please' },
    { kind: 'reply', ts: '2026-01-01T00:01:05Z', sessionId: 's', usage: u, model: 'm1' },
    { kind: 'tool', ts: '2026-01-01T00:01:05Z', sessionId: 's', name: 'Task', input: {} },
    // subagent event, arrives out of order, belongs to turn 2
    { kind: 'reply', ts: '2026-01-01T00:01:10Z', sessionId: 's', usage: u, model: 'm2' },
    { kind: 'prompt', ts: '2026-05-01T00:00:00Z', sessionId: 's', text: 'write release notes' },
  ]
  const t = buildTurns([ev[7]!, ev[6]!, ...ev.slice(0, 6)], 'proj')
  expect(t.length).toBe(3)
  expect(t[0]?.toolCalls).toBe(1)
  expect(t[0]?.tokens).toBe(113)
  expect(t[0]?.ctxAtSend).toBe(111)
  expect(t[0]?.files).toEqual(['a.ts'])
  expect(t[0]?.model).toBe('m1')
  expect(t[0]?.project).toBe('proj')
  expect(t[0]?.id).toBe('s:2026-01-01T00:00:00Z')
  expect(t[1]?.tokens).toBe(226)
  expect(t[1]?.agents).toBe(1)
  expect(t[1]?.fixup).toBe(true)
  expect(t[0]?.fixup).toBe(false)
  expect(t[2]?.fixup).toBe(false)
  expect(t[2]?.kind).toBe('chat')
  expect(t[2]?.model).toBe('')
  expect(t[2]?.ctxAtSend).toBe(0)
})

test('latest.log after a md edit stays docs', () =>
  expect(classifyKind([edit('README.md'), bash('cat latest.log')])).toBe('docs'))
test('echo digit is not git', () => expect(classifyKind([bash('echo digit x')])).not.toBe('git'))
test('npm test after an Edit counts', () => expect(classifyKind([edit('README.md'), bash('npm test')])).toBe('bugfix'))
test('chained git status is git', () => expect(classifyKind([bash('cd x && git status')])).toBe('git'))

test('one API response split over several lines counts its usage once', () => {
  const big = { input: 1, output: 50, cacheRead: 10, cacheCreate: 100 }
  const small = { input: 1, output: 3, cacheRead: 10, cacheCreate: 100 }
  const ev: TranscriptEvent[] = [
    { kind: 'prompt', ts: '2026-01-01T00:00:00Z', sessionId: 's', text: 'go' },
    { kind: 'reply', ts: '2026-01-01T00:00:05Z', sessionId: 's', usage: small, model: 'm1', messageId: 'msg_a' },
    { kind: 'reply', ts: '2026-01-01T00:00:06Z', sessionId: 's', usage: big, model: 'm1', messageId: 'msg_a' },
    { kind: 'tool', ts: '2026-01-01T00:00:06Z', sessionId: 's', name: 'Read', input: {} },
    { kind: 'reply', ts: '2026-01-01T00:00:07Z', sessionId: 's', usage: small, model: 'm1', messageId: 'msg_a' },
    { kind: 'tool', ts: '2026-01-01T00:00:07Z', sessionId: 's', name: 'Grep', input: {} },
    // replies with no id still count one each
    { kind: 'reply', ts: '2026-01-01T00:00:08Z', sessionId: 's', usage: u, model: 'm1' },
    { kind: 'reply', ts: '2026-01-01T00:00:09Z', sessionId: 's', usage: u, model: 'm1' },
  ]
  const [t] = buildTurns(ev, 'p')
  expect(t?.tokens).toBe(161 + 2 * 113)
  expect(t?.toolCalls).toBe(2)
  expect(t?.ctxAtSend).toBe(111)
})

// The ?? box says the same after-cache count as the score: each past turn
// keeps it at ingest, its cached re-reads counted at a tenth.
test('buildTurns keeps each turn\'s tokens after cache', () => {
  const u = { input: 1_000, output: 500, cacheRead: 40_000, cacheCreate: 2_000 }
  const ev: TranscriptEvent[] = [
    { kind: 'prompt', ts: '2026-01-01T00:00:00Z', sessionId: 's', text: 'go' },
    { kind: 'reply', ts: '2026-01-01T00:00:05Z', sessionId: 's', usage: u, model: 'm1', messageId: 'a' },
    { kind: 'reply', ts: '2026-01-01T00:00:06Z', sessionId: 's', usage: u, model: 'm1', messageId: 'b' },
  ]
  const [t] = buildTurns(ev, 'p')
  expect(t?.tokens).toBe(2 * 43_500)
  expect(t?.afterCache).toBe(2 * (1_000 + 500 + 2_000 + 4_000))
})
