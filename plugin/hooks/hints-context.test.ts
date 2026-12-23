// Live refine v3 §3.4, §3.5, §4.3: the last turn's failing line (E1), the
// one file "it" means, the pre-score's open kinds, and the result cache.
// Pure functions, no `$`.
import { expect, test } from 'claude-code/testing'
import { cacheFind, cacheKey, cachePut, failingLine, lastFailure, openKinds, pointerCandidates } from './lib/hints/context'
import type { CacheEntry, MessageLike, OpenInput } from './lib/hints/context'
import type { Pack } from './lib/hints/pack'

const prompt = (text: string): MessageLike => ({ role: 'user', text, toolUses: [] })
const ran = (tool: string, text: string, isError?: true): MessageLike => ({ role: 'assistant', text: '', toolUses: [{ tool, text, ...(isError ? { isError } : {}) }] })
const results: MessageLike = { role: 'user', text: '', toolUses: [], toolResults: [{}] }

const JEST = `Exit code 1
 FAIL  src/features/verify/VerifyCard.test.tsx
  ● VerifyCard › shows the badge
    TypeError: Cannot read properties of undefined (reading 'verified')
      at VerifyCard (src/features/verify/VerifyCard.tsx:42:17)`

test('E1: the named error line, with the nearest file:line, from a failed shell run', () => {
  expect(failingLine(JEST)).toBe("TypeError: Cannot read properties of undefined (reading 'verified') (VerifyCard.tsx:42)")
  expect(lastFailure([prompt('fix the verify badge'), ran('Bash', JEST, true), results])).toBe("TypeError: Cannot read properties of undefined (reading 'verified') (VerifyCard.tsx:42)")
})

test('E1: a compiler error, a Python traceback\'s last line, one line ≤ 140 chars, scrubbed', () => {
  expect(failingLine('Exit code 2\nsrc/a.ts(3,5): error TS2322: Type string is not assignable')).toBe('src/a.ts(3,5): error TS2322: Type string is not assignable')
  expect(failingLine('Traceback (most recent call last):\n  File "app.py", line 3\nValueError: bad input: x')).toBe('ValueError: bad input: x')
  const long = failingLine(`Error: ${'x'.repeat(300)}\n at a.ts:9`)!
  expect(Array.from(long).length).toBeLessThanOrEqual(140)
  expect(long.endsWith(' (a.ts:9)')).toBe(true)
  expect(failingLine(`Error: token sk-${'a'.repeat(40)} rejected`)).toBe('Error: token [secret] rejected')
  expect(failingLine('all good\nnothing here')).toBeNull()
})

test('E1: only the last turn; the newest shell run decides; never Claude\'s prose', () => {
  // The tests passed after the failure: nothing to carry over.
  expect(lastFailure([prompt('fix it'), ran('Bash', JEST, true), results, ran('Bash', 'Tests: 12 passed'), results])).toBeNull()
  // A failure before the person's last prompt belongs to another turn.
  expect(lastFailure([prompt('fix it'), ran('Bash', JEST, true), results, prompt('now the header'), ran('Edit', 'ok'), results])).toBeNull()
  // A tool error that reads like a failure, with no shell run.
  expect(lastFailure([prompt('x'), ran('mcp__test__run', 'FAIL: login spec', true), results])).toBe('FAIL: login spec')
  // An edit refused for its own reasons is no failure to report.
  expect(lastFailure([prompt('x'), ran('Edit', 'String to replace not found', true), results])).toBeNull()
  expect(lastFailure([prompt('x'), { role: 'assistant', text: 'TypeError: this is prose', toolUses: [] }])).toBeNull()
})

test('pointer: the one file the last turn edited, else the one changed file; two in a folder → the folder', () => {
  expect(pointerCandidates(['src/layout/Header.tsx'], ['a.ts', 'b.ts'])).toEqual({ path: 'src/layout/Header.tsx', folder: false, from: 'turn' })
  expect(pointerCandidates(['src/layout/Header.tsx', 'src/layout/Footer.tsx'], [])).toEqual({ path: 'src/layout/', folder: true, from: 'turn' })
  expect(pointerCandidates(['src/layout/Header.tsx', 'src/api/x.ts'], ['a.ts'])).toBeNull()
  expect(pointerCandidates([], ['src/api/x.ts'])).toEqual({ path: 'src/api/x.ts', folder: false, from: 'changed' })
  expect(pointerCandidates([], ['a.ts', 'b.ts', 'c.ts'])).toBeNull()
  expect(pointerCandidates([], [])).toBeNull()
})

const open = (typed: string, o: Partial<OpenInput> = {}) => openKinds({ typed, intent: 'task', hasPath: false, busy: false, hasPaste: false, candidates: 0, finishStat: false, ...o })
const quote = (tailKind: 'finish' | 'format') => ({ id: 'P1' as const, excerpt: 'x', tail: 'done / doing / blocked', tailKind })

test('pre-score: done for a task with no finish line and a past finish, a stat or 8+ words', () => {
  expect(open('fix the verify badge not showing')).toEqual(['done'])
  expect(open('fix the verify badge not showing', { finishStat: true })).toEqual(['done'])
  expect(open('fix the verify badge not showing', { quote: quote('finish') })).toEqual(['done'])
  expect(open('fix the verify badge that is not showing after the login')).toEqual(['done'])
  expect(open('fix the badge, done when it shows', { finishStat: true })).toEqual([])
  expect(open('where is the badge shown', { intent: 'question', finishStat: true })).toEqual(['shape'])
})

test('pre-score: where needs a candidate above the floor and no path; plan for scope words or a long unmatched task', () => {
  expect(open('fix the otp resend timer', { candidates: 1 })).toEqual(['where', 'done'])
  expect(open('fix the otp resend timer', { candidates: 1, hasPath: true })).toEqual(['done'])
  expect(open('refactor the whole auth flow', {})).toEqual(['done', 'plan'])
  expect(open('refactor the whole auth flow', { busy: true })).toEqual(['done'])
  expect(open('make the onboarding feel smoother for people who sign up on small phones')).toContain('plan')
  expect(open('poora auth flow naya karo', {})).toEqual(['done', 'plan'])
})

test('pre-score: shape for explain/how/why questions; reuse opens shape for a question with a past tail', () => {
  expect(open('how does the payment webhook work', { intent: 'question' })).toEqual(['shape'])
  expect(open('payment webhook samjhao', { intent: 'question' })).toEqual(['shape'])
  expect(open('what does this do', { intent: 'question' })).toEqual(['shape'])
  expect(open('what is todays DSR', { intent: 'question', quote: quote('format') })).toEqual(['shape'])
})

test('pre-score: error only with E1, failure words, not busy, no paste', () => {
  const error = 'TypeError: x (a.ts:1)'
  expect(open('the badge test fails', { error })).toEqual(['done', 'error'])
  expect(open('the badge test fails', { error, busy: true })).toEqual(['done'])
  expect(open('the badge test fails', { error, hasPaste: true })).toEqual(['done'])
  expect(open('now add a settings toggle', { error })).toEqual(['done'])
})

const pack = { text: '', draft: '', lossy: false, lang: 'en', intent: 'task', asks: 1, open: ['done'], files: [] } as Pack
const entry = (typed: string, add: string, k: 'done' | 'none' = 'done'): CacheEntry => ({ key: cacheKey(typed), typed, answer: { k, add, why: '', gain: 2, best: '', adds: [] }, pack })

test('result cache: the same draft again (none included); a prefix while its addition is not typed; the last 20', () => {
  const none = entry('what does this do', '', 'none')
  const done = entry('fix the verify badge', ' — done when the badge shows')
  const c = [none, done]
  expect(cacheFind(c, 'what does  this do?')?.how).toBe('exact')
  expect(cacheFind(c, 'fix the verify badge not showing')).toMatchObject({ how: 'prefix', entry: done })
  // Its addition's words are in the draft now: no reuse.
  expect(cacheFind(c, 'fix the verify badge, done when the badge shows')).toBeNull()
  // A none is never reused for a longer draft.
  expect(cacheFind(c, 'what does this do in the header')).toBeNull()
  let many: CacheEntry[] = []
  for (let i = 0; i < 25; i++) many = cachePut(many, entry(`draft number ${i}`, ' x'))
  expect(many.length).toBe(20)
  expect(cachePut(many, entry('draft number 24', ' y')).filter(e => e.key === 'draft number 24').length).toBe(1)
})
