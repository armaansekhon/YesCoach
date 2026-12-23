// Live refine v3 §3.3: the local lane (no call): error carry-over, "it" =
// the file, ordered steps, fresh chat, the retry line, the strong local
// `where`; and the session's live fix-up streak. Pure functions, no `$`.
import { expect, test } from 'claude-code/testing'
import { errorCarry, fixupStreak, freshHint, localWhere, orderedSteps, pointerFill, retryLine } from './lib/hints/local'
import { buildVocab, rankFiles } from './lib/hints/vocab'

const ctx = { lang: 'en' as const, prefix: '', room: 96 }
const E1 = "TypeError: Cannot read 'verified' of undefined (VerifyCard.tsx:42)"

test('error carry-over: retry words + the last turn\'s failing line → appended; the line says why', () => {
  const o = errorCarry({ ...ctx, typed: 'still not working', error: E1, hasPaste: false, streak: 0 })
  expect(o).toMatchObject({ kind: 'error', lane: 'local', ghost: ` — still fails: ${E1}`, take: { text: ` — still fails: ${E1}`, mode: 'append' } })
  expect(o!.line).toBe('◆ → add · Claude sees the real error, not a guess')
  // Fix-up streak 2+: the undo tip joins the line.
  expect(errorCarry({ ...ctx, typed: 'still not working', error: E1, hasPaste: false, streak: 2 })!.line).toBe('◆ → add · Claude sees the real error, not a guess · try 3: Esc Esc undoes instead')
  expect(errorCarry({ ...ctx, lang: 'hinglish', typed: 'abhi bhi nahi chal raha', error: E1, hasPaste: false, streak: 0 })!.ghost).toBe(` — abhi bhi error: ${E1}`)
})

test('error carry-over: not without retry words, an error, or with a paste or the error already in the draft', () => {
  expect(errorCarry({ ...ctx, typed: 'now add the settings page', error: E1, hasPaste: false, streak: 0 })).toBeNull()
  expect(errorCarry({ ...ctx, typed: 'still not working', error: undefined, hasPaste: false, streak: 0 })).toBeNull()
  expect(errorCarry({ ...ctx, typed: 'still not working', error: E1, hasPaste: true, streak: 0 })).toBeNull()
  expect(errorCarry({ ...ctx, typed: `still not working: ${E1}`, error: E1, hasPaste: false, streak: 0 })).toBeNull()
})

test('retry line (no error readable): follow-up words and 2+ fix-ups; never while busy or with a paste', () => {
  const r = (typed: string, o: Partial<Parameters<typeof retryLine>[0]> = {}) => retryLine({ ...ctx, typed, streak: 2, busy: false, hasPaste: false, ...o })
  expect(r('still not working')).toMatchObject({ kind: 'retry', ghost: '', line: '◆ try 3 on this · paste the exact error, or Esc Esc to undo' })
  expect(r('still not working')!.take).toBeUndefined()
  expect(r('abhi bhi nahi chal raha', { lang: 'hinglish' })!.line).toBe('◆ 3vi baar · exact error paste karo, ya Esc Esc se undo')
  expect(r('still not working', { streak: 1 })).toBeNull()
  expect(r('still not working', { busy: true })).toBeNull()
  expect(r('still not working', { hasPaste: true })).toBeNull()
  expect(r('now add the settings page')).toBeNull()
})

const vocabWords = buildVocab([{ path: 'src/layout/Header.tsx', edits: 1 }, { path: 'src/features/payments/Checkout.tsx', edits: 1 }]).words

test('pointer filled: "it" with no path and one target → (in @path); the line names it', () => {
  const o = pointerFill({ ...ctx, typed: 'make it look better', hasPath: false, target: { path: 'src/layout/Header.tsx', folder: false, from: 'turn' }, vocabWords })
  expect(o).toMatchObject({ kind: 'pointer', ghost: ' (in @src/layout/Header.tsx)', take: { text: ' (in @src/layout/Header.tsx)', mode: 'append' }, path: 'src/layout/Header.tsx' })
  expect(o!.line).toBe('◆ → add · "it" = the file Claude just edited')
  const hi = pointerFill({ ...ctx, lang: 'hinglish', typed: 'isko thoda better karo', hasPath: false, target: { path: 'src/layout/', folder: true, from: 'changed' }, vocabWords })
  expect(hi!.ghost).toBe(' (@src/layout/)')
  expect(hi!.line).toBe('◆ → add · "isko" = the folder you changed')
})

test('pointer filled: not with a path, no target, no pointer word, or the draft naming another part', () => {
  const target = { path: 'src/layout/Header.tsx', folder: false, from: 'turn' as const }
  expect(pointerFill({ ...ctx, typed: 'make it look better', hasPath: true, target, vocabWords })).toBeNull()
  expect(pointerFill({ ...ctx, typed: 'make it look better', hasPath: false, target: null, vocabWords })).toBeNull()
  expect(pointerFill({ ...ctx, typed: 'make the header look better', hasPath: false, target, vocabWords })).toBeNull()
  // A topic switch: "checkout" is another part of the project.
  expect(pointerFill({ ...ctx, typed: 'now make it work on checkout', hasPath: false, target, vocabWords })).toBeNull()
  // Hint study 2026-12-18: a long run-on is the AI's; "it" after a named thing is that thing.
  expect(pointerFill({ ...ctx, typed: 'ok so we need to change the plans and the way people pick one and also we need research about it first', hasPath: false, target, vocabWords })).toBeNull()
  expect(pointerFill({ ...ctx, typed: 'the subscription needs research before we build it', hasPath: false, target, vocabWords })).toBeNull()
})

test('ordered steps: 3–5 clean asks of a task → a numbered list to replace the draft; the ghost shows the lead', () => {
  const o = orderedSteps({ ...ctx, typed: 'add dark mode to settings and also fix the login crash and update the readme', intent: 'task', hasPaste: false, stat: 'your 3+ ask prompts: fix-up 2 in 3 (9)' })
  expect(o!.take).toEqual({ mode: 'replace', text: 'Do these one at a time, and wait for my ok after each:\n1. add dark mode to settings\n2. fix the login crash\n3. update the readme' })
  expect(o!.ghost).toBe('\n  → Do these one at a time, and wait for my ok after each: (3 steps)')
  expect(o!.line).toBe('◆ → list them · your 3+ ask prompts: fix-up 2 in 3 (9)')
  const hi = orderedSteps({ ...ctx, lang: 'hinglish', typed: 'login fix karo aur readme update karo phir tests chalao', intent: 'task', hasPaste: false })
  expect(hi!.take!.text.split('\n')[0]).toBe('Ek ek karke karo, har step ke baad mera ok lo:')
  // 2 asks, a question, a paste, a one-word ask: nothing.
  expect(orderedSteps({ ...ctx, typed: 'fix the login crash and update the readme', intent: 'task', hasPaste: false })).toBeNull()
  expect(orderedSteps({ ...ctx, typed: 'add dark mode to settings and also fix the login crash and update the readme', intent: 'question', hasPaste: false })).toBeNull()
  expect(orderedSteps({ ...ctx, typed: 'add dark mode to settings and also fix the login crash and update the readme', intent: 'task', hasPaste: true })).toBeNull()
  expect(orderedSteps({ ...ctx, typed: 'add dark mode; fix; update the readme', intent: 'task', hasPaste: false })).toBeNull()
  // Hint study 2026-12-18: a run-on whose parts are no asks is left to the AI.
  expect(orderedSteps({ ...ctx, typed: 'can we make the modal a bit wider also tidy the price card so we can also see the totals as well', intent: 'task', hasPaste: false })).toBeNull()
  expect(orderedSteps({ ...ctx, typed: 'the demo felt slow, use the cached images we have also the spinner never stops also it flickers', intent: 'task', hasPaste: false })).toBeNull()
})

test('fresh chat: a task, the chat 60%+ full, under 10% shared words with the last 5 prompts; never while busy', () => {
  const recent = ['fix the otp spacing', 'make the otp input bigger', 'otp verify crash on submit']
  const f = (draft: string, o: Partial<Parameters<typeof freshHint>[0]> = {}) => freshHint({ ...ctx, draft, intent: 'task', fill: 78, recent, busy: false, ...o })
  expect(f('now let\'s build the payments screen with stripe checkout')).toMatchObject({ kind: 'fresh', ghost: '', line: '◆ new task? /clear first · this chat is 78% full, re-read on every message' })
  // Hint study 2026-12-18: "it", "that", "the flow we just did" go on with the chat's work.
  expect(f('can we add a soft fade to it when the tab changes')).toBeNull()
  expect(f('now test the export flow we recently built on both phones')).toBeNull()
  expect(f('make the otp verify screen bigger')).toBeNull()
  expect(f('now let\'s build the payments screen with stripe checkout', { fill: 59 })).toBeNull()
  expect(f('now let\'s build the payments screen with stripe checkout', { busy: true })).toBeNull()
  expect(f('now let\'s build the payments screen with stripe checkout', { intent: 'question' })).toBeNull()
  expect(f('now let\'s build the payments screen with stripe checkout', { recent: [] })).toBeNull()
  expect(f('ab payments screen banao stripe checkout ke saath', { lang: 'hinglish' })!.line).toBe('◆ naya kaam? pehle /clear · chat 78% bhari hai, har message pe dobara padhi jaati hai')
})

test('local where (no model to ask): a folder, or the one file above the floor; never with a path', () => {
  const NOW = Date.parse('2026-12-17T12:00:00.000Z')
  const v = buildVocab([
    ...['Home', 'Settings', 'Profile', 'Login', 'Signup', 'Feed', 'Search', 'Cart'].map(s => ({ path: `src/screens/${s}Screen.tsx`, edits: 0 })),
    { path: 'src/features/verify/VerifyBadge.tsx', edits: 3, lastEdit: NOW },
    { path: 'src/features/verify/useVerify.ts', edits: 1, lastEdit: NOW },
  ])
  const o = localWhere({ ...ctx, hasPath: false, ranked: rankFiles('where is the verify module', v, NOW) })
  expect(o).toMatchObject({ kind: 'where', ghost: ' (likely in @src/features/verify/)', path: 'src/features/verify/', word: 'verify' })
  expect(o!.line).toBe('◆ → add · Claude starts there instead of searching')
  expect(localWhere({ ...ctx, hasPath: true, ranked: rankFiles('where is the verify module', v, NOW) })).toBeNull()
  expect(localWhere({ ...ctx, hasPath: false, ranked: [] })).toBeNull()
})

test('fix-up streak: prompts close in time that repeat the last one, follow an interrupt or touch its files', () => {
  const t = (at: number, text: string, o: { interrupted?: boolean; files?: string[] } = {}) => ({ text, at, endAt: at + 30_000, ...o })
  expect(fixupStreak([t(0, 'fix the login crash on submit'), t(60_000, 'the login crash on submit still happens'), t(120_000, 'still the login crash on submit')])).toBe(2)
  expect(fixupStreak([t(0, 'fix the login crash'), t(60_000, 'now add dark mode')])).toBe(0)
  expect(fixupStreak([t(0, 'fix the crash', { interrupted: true }), t(60_000, 'try another way')])).toBe(1)
  expect(fixupStreak([t(0, 'fix a', { files: ['x.ts'] }), t(60_000, 'hmm no', { files: ['x.ts'] })])).toBe(1)
  expect(fixupStreak([t(0, 'fix the login crash on submit'), t(60 * 60_000, 'fix the login crash on submit')])).toBe(0)
})
