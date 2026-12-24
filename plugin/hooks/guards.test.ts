import { expect, test } from 'claude-code/testing'
import { bigPaste, fullChat, repeatTry, trimToError, wrongModel } from './lib/guards/send'
import { check, DEFAULT_LIMITS, newLive, noteCall, noteResult, stopStarter } from './lib/guards/live'
import { limitsFor } from './lib/guards/limits'
import type { Turn } from './lib/types'

const turn = (o: Partial<Turn>): Turn => ({ id: 'x', sessionId: 's', project: 'p', ts: '2026-12-01T10:00:00Z', excerpt: '', promptChars: 20, ctxAtSend: 0, tokens: 100_000, toolCalls: 1, agents: 0, kind: 'chat', files: [], interrupted: false, fixup: false, model: 'claude-opus-5-5', ...o })

test('full chat: 70% or more and a new task; never on a follow-up', () => {
  const b = fullChat({ fill: 82, contextTokens: 480_000, followUp: false })!
  expect(b.id).toBe('full')
  expect(b.title).toBe('This chat is 82% full · each step re-reads ~480k tokens')
  expect(b.choices.map(c => c.key)).toEqual(['send', 'compact', 'fresh'])
  expect(fullChat({ fill: 82, contextTokens: 480_000, followUp: true })).toBeNull()
  expect(fullChat({ fill: 60, contextTokens: 300_000, followUp: false })).toBeNull()
})

test('cold cache: a big chat (50%+) after an hour idle; never on a small one', () => {
  expect(fullChat({ fill: 55, contextTokens: 120_000, followUp: true, idleMs: 72 * 60_000 })!.title).toBe('Back after 72 min · the cache has expired · this send re-reads ~120k tokens at full price')
  expect(fullChat({ fill: 30, contextTokens: 60_000, followUp: true, idleMs: 72 * 60_000 })).toBeNull()
  expect(fullChat({ fill: 55, contextTokens: 120_000, followUp: true, idleMs: 20 * 60_000 })).toBeNull()
})

test('big paste: 300+ lines or ~8k+ tokens; the error part kept with context', () => {
  expect(bigPaste({ lines: 2140, chars: 124_000 })!.title).toBe("You're pasting 2,140 lines (~31k tokens) · it's re-read every step")
  expect(bigPaste({ lines: 40, chars: 2000 })).toBeNull()
  const log = [...Array.from({ length: 50 }, (_, i) => `ok line ${i}`), 'TypeError: cannot read token', '    at verify (otp.ts:12)', ...Array.from({ length: 50 }, (_, i) => `ok tail ${i}`)].join('\n')
  const t = trimToError(log)!
  expect(t).toContain('TypeError: cannot read token')
  expect(t).toContain('ok line 47')
  expect(t.split('\n').length).toBeLessThan(15)
  expect(trimToError('all good\nnothing here')).toBeNull()
})

test('repeat try: the same ask again counts tries and their cost; a different ask is fine', () => {
  const recent = [{ text: 'fix the verify badge not showing after rating', tokens: 900_000, failed: true }, { text: 'fix the verify badge not showing after rating please', tokens: 1_200_000, failed: true }]
  const b = repeatTry({ typed: 'fix the verify badge not showing after rating', recent })!
  expect(b.title).toBe('3rd try at the same ask · the last ones cost ~2.1M tokens')
  expect(repeatTry({ typed: 'add dark mode to the settings screen', recent })).toBeNull()
  expect(repeatTry({ typed: 'fix it', recent })).toBeNull()
})

test('repeat try (I3): only after a try that went wrong; never a go-ahead or a routine re-run', () => {
  const ok = [{ text: 'run the tests again and commit', tokens: 50_000, failed: false }]
  expect(repeatTry({ typed: 'run the tests again and commit', recent: ok })).toBeNull()
  const bad = [{ text: 'yes go ahead with that please', tokens: 50_000, failed: true }]
  expect(repeatTry({ typed: 'yes go ahead with that please', recent: bad })).toBeNull()
  const loose = [{ text: 'fix the login screen layout on android', tokens: 50_000, failed: true }]
  expect(repeatTry({ typed: 'fix the settings screen layout on ios', recent: loose })).toBeNull()
})

test('wrong model: numbers only from n ≥ 8 on both models; a plain suggestion otherwise; never on Sonnet', () => {
  expect(wrongModel({ model: 'claude-sonnet-5-5', kind: 'chat', history: [] })).toBeNull()
  expect(wrongModel({ model: 'claude-opus-5-5', kind: 'bugfix', history: [] })).toBeNull()
  expect(wrongModel({ model: 'claude-opus-5-5', kind: 'chat', history: [] })!.title).toBe('Looks like a quick question · Sonnet is likely enough for it')
  const hist = [...Array.from({ length: 8 }, () => turn({ afterCache: 300_000 })), ...Array.from({ length: 8 }, () => turn({ model: 'claude-sonnet-5-5', afterCache: 100_000 }))]
  expect(wrongModel({ model: 'claude-opus-5-5', kind: 'chat', history: hist })!.title).toBe('Looks like a quick question on Opus · your 8 similar asks on Sonnet cost ~3.0× less, with no more fix-ups')
})

test('live: the same test failing 3×, a file edited 6×, a command run 4× — going in circles; once a turn', () => {
  const s = newLive()
  for (let i = 0; i < 3; i++) { noteCall(s, 'Bash', { command: 'npm test' }); noteResult(s, 'Bash', { command: 'npm test' }, true) }
  s.tokens = 12_000_000
  const b = check(s, DEFAULT_LIMITS, [])!
  expect(b.title).toBe('Claude may be going in circles · the same test failed 3× · 12M tokens so far')
  expect(stopStarter(b, s)).toContain('You kept failing on `npm test`')
  s.done.add('circles')
  expect(check(s, DEFAULT_LIMITS, [])).toBeNull()
  const e = newLive()
  for (let i = 0; i < 6; i++) noteCall(e, 'Edit', { file_path: '/r/src/a.ts' })
  // I5: six edits of one file is normal refactoring work.
  expect(check(e, DEFAULT_LIMITS, [])).toBeNull()
  for (let i = 0; i < 6; i++) noteCall(e, 'Edit', { file_path: '/r/src/a.ts' })
  expect(check(e, DEFAULT_LIMITS, [])!.title).toContain('a.ts edited 12×')
})

test('live: wandering needs 25 reads, no edit and tokens past the p90; scope creep needs many files outside what was named', () => {
  const s = newLive()
  for (let i = 0; i < 30; i++) noteCall(s, 'Read', { file_path: `/r/f${i}.ts` })
  s.tokens = 1_000_000
  expect(check(s, DEFAULT_LIMITS, [])).toBeNull()
  s.tokens = 4_100_000
  expect(check(s, DEFAULT_LIMITS, [])!.title).toBe('It has read 30 files and changed none · 4.1M tokens so far')
  const c = newLive()
  for (let i = 0; i < 9; i++) noteCall(c, 'Edit', { file_path: `/r/d${i % 4}/f${i}.ts` })
  expect(check(c, DEFAULT_LIMITS, ['src/x.ts'])!.title).toBe('It has changed 9 files across 4 folders · you named 1')
  expect(check(c, DEFAULT_LIMITS, ['/r/d0/', 'd1', 'f2.ts', 'f3.ts', 'f4.ts', 'f5.ts', 'f6.ts'])).toBeNull()
})

test('limits from history: the p90 of tokens and median files for the kind, defaults below n = 8', () => {
  expect(limitsFor([])).toEqual(DEFAULT_LIMITS)
  const hist = Array.from({ length: 10 }, (_, i) => turn({ kind: 'bugfix', tokens: (i + 1) * 1_000_000, files: Array.from({ length: i % 3 + 1 }, (_, j) => `f${j}`) }))
  expect(limitsFor(hist, 'bugfix')).toEqual({ tokensP90: 10_000_000, filesMedian: 2 })
})

test('keep only the error part: the line that names the error is kept, even after a long stack', () => {
  const stack = Array.from({ length: 400 }, (_, i) => `  at step ${i} (src/file${i}.ts:${i}:3)`).join('\n')
  const t = trimToError(`${stack}\nTypeError: cannot read properties of undefined\n    at total (src/price.ts:14:9)`)!
  expect(t).toContain('TypeError: cannot read properties of undefined')
  expect(t).toContain('src/price.ts:14:9')
  expect(t.split('\n').length).toBeLessThan(12)
  // No line names one: the lines that look like it, as before.
  expect(trimToError('step 1 ok\nthe upload was refused\nstep 3 ok')).toContain('refused')
})
