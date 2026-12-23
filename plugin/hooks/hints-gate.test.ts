// Live refine v3 §2.4 and §3.2: the local gate, the caps (profiles and the
// adaptive gap) and the language. Pure functions, no `$`.
import { expect, test } from 'claude-code/testing'
import { afterCall, callBlock, freshCaps, limitsFor, nextGap, showBlock } from './lib/hints/caps'
import { changedEnough, intentOf, LONG_PAUSE_MS, PAUSE_MS, pauseFor, scrubbedShare, skipReason, trackPaste, typedPart, unresolvedPointer } from './lib/hints/gate'
import { detectLang, langOk } from './lib/hints/lang'
import { countAsks, isGoAhead, splitAsks } from './lib/hints/text'

const g = (text: string, o: Partial<Parameters<typeof skipReason>[0]> = {}) =>
  skipReason({ text, cursor: text.length, typed: text, hasPaste: false, trigger: '??', namesKnownPath: false, ...o })

test('gate: commands, the ?? trigger, go-aheads (English and Hinglish) and short drafts get nothing', () => {
  expect(g('/review the auth module please')).toBe('command')
  expect(g('!git status and more words')).toBe('command')
  expect(g('fix the date bug in the picker ??')).toBe('review')
  for (const d of ['yes', 'ok', 'continue', 'go on', 'do it', 'kar do', 'theek hai', 'haan karo', 'chalo aage badho'])
    expect(g(d)).toBe('go-ahead')
  // 2026-12-18: three words naming a task pass ("make a dsr").
  expect(g('fix the bug')).toBe(null)
  expect(g('fix the login bug now')).toBeNull()
  // Retry words are exempt: the error carry-over works on "still not working".
  expect(g('still not working')).toBeNull()
  expect(g('abhi bhi nahi')).toBeNull()
  expect(g('still')).toBe('too-short')
})

test('gate: the caret must be at the end', () => {
  expect(g('fix the login bug now', { cursor: 3 })).toBe('caret')
})

test('gate: a pasted log with a short ask is a good prompt already; the paste is never counted', () => {
  const text = 'why is this failing\n' + 'at x.ts:1\n'.repeat(40)
  expect(g(text, { typed: 'why is this failing', hasPaste: true })).toBe('pasted')
  expect(g(text, { typed: 'why is this failing when I open the settings page', hasPaste: true })).toBeNull()
})

test('gate: an already strong draft (a known path, a finish line, 1–2 asks) costs no call', () => {
  const d = 'In src/api/auth.ts make refreshToken retry once on 401. Done when auth.test.ts passes.'
  expect(g(d, { namesKnownPath: true })).toBe('strong')
  expect(g('fix @src/api/auth.ts refresh, done when the tests pass')).toBe('strong')
  // No finish line: not strong.
  expect(g('fix @src/api/auth.ts refresh token handling')).toBeNull()
  // A pointer word with no path is unresolved; a named path resolves it.
  expect(unresolvedPointer('make it look better', false)).toBe(true)
  expect(unresolvedPointer('isko thoda better karo', false)).toBe(true)
  expect(unresolvedPointer('make it look better', true)).toBe(false)
  expect(unresolvedPointer('fix the iterator and itself', false)).toBe(false)
})

test('gate: a mostly secret draft is never sent', () => {
  const key = 'sk-' + 'a'.repeat(60)
  expect(scrubbedShare(`use ${key}`)).toBeGreaterThan(0.3)
  expect(g(`use this ${key} now`)).toBe('secret')
  expect(scrubbedShare('make the home page look better')).toBe(0)
})

test('paste tracking: one edit over 200 characters or with 3+ newlines marks a span; later edits move it', () => {
  let spans = trackPaste([], { text: 'why ', start: 4, end: 4, inputText: 'x'.repeat(250) })
  expect(spans).toEqual([{ start: 4, end: 254 }])
  // Typing before the span moves it.
  spans = trackPaste(spans, { text: 'why ' + 'x'.repeat(250), start: 0, end: 0, inputText: 'so ' })
  expect(spans).toEqual([{ start: 7, end: 257 }])
  expect(trackPaste([], { text: '', start: 0, end: 0, inputText: 'a\nb\nc\nd' })).toEqual([{ start: 0, end: 7 }])
  expect(trackPaste([], { text: '', start: 0, end: 0, inputText: 'hello' })).toEqual([])
  // Deleting inside a span drops it.
  expect(trackPaste([{ start: 0, end: 10 }], { text: 'x'.repeat(10), start: 2, end: 5, inputText: '' })).toEqual([])
})

test('typedPart: pasted spans and the box\'s own paste chips become a marker; the typed words stay', () => {
  const text = 'why is this failing ' + 'line\n'.repeat(38)
  const t = typedPart(text, [{ start: 20, end: text.length }])
  expect(t.typed).toBe('why is this failing')
  expect(t.marked).toBe('why is this failing [pasted 38 lines]')
  expect(t.hasPaste).toBe(true)
  const chip = typedPart('why does it crash [Pasted text #1 +38 lines] here', [])
  expect(chip.hasPaste).toBe(true)
  expect(chip.typed).toBe('why does it crash here')
  expect(chip.marked).toBe('why does it crash [pasted 38 lines] here')
})

test('intent: question, follow-up or task', () => {
  expect(intentOf('let me know where in which screen is the verify module')).toBe('question')
  expect(intentOf('where is the verify module')).toBe('question')
  expect(intentOf('kya ye sahi hai')).toBe('question')
  expect(intentOf('still not working')).toBe('follow-up')
  expect(intentOf('ok now do the same for the settings page')).toBe('follow-up')
  expect(intentOf('abhi bhi nahi chal raha')).toBe('follow-up')
  expect(intentOf('isko thoda better karo')).toBe('task')
  expect(intentOf('make the home page look better')).toBe('task')
})

test('asks: "and also", "also", ";", list lines, and task verbs joined by and/aur/phir', () => {
  expect(countAsks('add dark mode and also fix login crash and update readme and speed up onboarding')).toBe(4)
  expect(countAsks('add dark mode to settings and also fix the login crash and update the readme and make onboarding faster')).toBe(4)
  expect(countAsks('make the cards and the header blue')).toBe(1)
  expect(countAsks('fix the crash; update the docs')).toBe(2)
  expect(countAsks('do these:\n- fix login\n- add tests\n- update docs')).toBe(3)
  expect(countAsks('login fix karo aur readme update karo')).toBe(2)
})

test('the asks split in the person\'s own words, joining words out', () => {
  expect(splitAsks('add dark mode to settings and also fix the login crash and update the readme')).toEqual(['add dark mode to settings', 'fix the login crash', 'update the readme'])
  expect(splitAsks('make the cards and the header blue')).toEqual(['make the cards and the header blue'])
  expect(splitAsks('do these:\n- fix login\n- add tests\n- update docs')).toEqual(['fix login', 'add tests', 'update docs'])
  expect(splitAsks('login fix karo aur readme update karo phir tests chalao')).toEqual(['login fix karo', 'readme update karo', 'tests chalao'])
})

test('go-ahead list', () => {
  expect(isGoAhead('ok go on')).toBe(true)
  expect(isGoAhead('ok but also fix the header please')).toBe(false)
})

test('changed enough since the last call: 6 new words after none or a drop, a rewrite, never while a hint stands, 3 calls a draft', () => {
  const w = (s: string) => s.split(' ')
  const last = { words: w('make the home page look better'), result: 'none' as const }
  expect(changedEnough(undefined, w('make the home page'), 0)).toBe(true)
  expect(changedEnough(last, w('make the home page look better and the cards'), 1)).toBe(false)
  expect(changedEnough(last, w('make the home page look better and the cards line up on all phones'), 1)).toBe(true)
  expect(changedEnough({ ...last, result: 'dropped' }, w('make the home page look better and the cards line up on all phones'), 1)).toBe(true)
  // A rewrite: under 70% of the last call's words are still there.
  expect(changedEnough(last, w('fix the settings toggle crash'), 1)).toBe(true)
  expect(changedEnough({ ...last, result: 'shown' }, w('a b c d e f g h i j k l'), 1)).toBe(false)
  expect(changedEnough(last, w('make the home page look better and the cards line up on all phones'), 3)).toBe(false)
})

const DAY = 'd1'
const L = (dailyCalls: number) => limitsFor('normal', dailyCalls)
test('call caps: 40 a session, the daily calls and tokens, the plan window, failures, a refused model', () => {
  const c = freshCaps()
  expect(callBlock(c, 0, DAY, [], L(150))).toBeNull()
  expect(callBlock({ ...c, sessionCalls: 40 }, 0, DAY, [], L(150))).toBe('session-calls')
  expect(callBlock({ ...c, day: DAY, dayCalls: 150 }, 0, DAY, [], L(150))).toBe('day-calls')
  expect(callBlock({ ...c, day: DAY, dayCalls: 10 }, 0, DAY, [], L(10))).toBe('day-calls')
  // A new day starts the day's counts over.
  expect(callBlock({ ...c, day: 'd0', dayCalls: 150 }, 0, DAY, [], L(150))).toBeNull()
  expect(callBlock({ ...c, day: DAY, dayTokens: 200_000 }, 0, DAY, [], L(150))).toBe('day-tokens')
  expect(callBlock(c, 0, DAY, [{ kind: 'five_hour', percentUsed: 85 }], L(150))).toBe('plan-window')
  // Held until the window falls below 80%.
  const held = { ...c, planHeld: true }
  expect(callBlock(held, 0, DAY, [{ kind: 'five_hour', percentUsed: 82 }], L(150))).toBe('plan-window')
  expect(callBlock(held, 0, DAY, [{ kind: 'five_hour', percentUsed: 79 }], L(150))).toBeNull()
  expect(callBlock({ ...c, refused: true }, 0, DAY, [], L(150))).toBe('refused')
})

test('failures: 3 in a row pause 10 minutes; after 3 pauses, off for the session; a call cut by typing counts in the session only', () => {
  let c = freshCaps()
  c = afterCall(c, 'aborted', 0, 0, DAY)
  expect(c).toMatchObject({ sessionCalls: 1, dayCalls: 0 })
  c = afterCall(c, 'answered', 1000, 0, DAY)
  expect(c).toMatchObject({ sessionCalls: 2, dayCalls: 1, dayTokens: 1000, failStreak: 0 })
  for (let i = 0; i < 3; i++) c = afterCall(c, 'failed', 0, 1000, DAY)
  expect(callBlock(c, 1000 + 9 * 60_000, DAY, [], L(150))).toBe('failures')
  expect(callBlock(c, 1000 + 10 * 60_000, DAY, [], L(150))).toBeNull()
  for (let p = 0; p < 2; p++) for (let i = 0; i < 3; i++) c = afterCall(c, 'failed', 0, 10 ** 9, DAY)
  expect(callBlock(c, 10 ** 12, DAY, [], L(150))).toBe('failures')
  expect(afterCall(freshCaps(), 'refused', 0, 0, DAY).refused).toBe(true)
})

test('show caps: one per draft; the adaptive gap (the error carry-over exempt); 15 a session; the test profile has neither', () => {
  // Hint audit 2026-12-18: the shipped profile has no gap now; the rule itself is kept.
  const normal = { ...limitsFor('normal', 150), adaptiveGap: true }
  expect(limitsFor('normal', 150).adaptiveGap).toBe(false)
  const t = limitsFor('test', 150)
  const s = { shownOpen: 0, sentSinceShown: 0, gap: 0, draftShown: false }
  expect(showBlock(s, 'done', normal)).toBeNull()
  expect(showBlock({ ...s, draftShown: true }, 'done', normal)).toBe('one-per-draft')
  expect(showBlock({ ...s, gap: 2, sentSinceShown: 1 }, 'done', normal)).toBe('gap')
  expect(showBlock({ ...s, gap: 2, sentSinceShown: 2 }, 'done', normal)).toBeNull()
  expect(showBlock({ ...s, gap: 2, sentSinceShown: 1 }, 'error', normal)).toBeNull()
  expect(showBlock({ ...s, shownOpen: 15 }, 'done', normal)).toBe('session-shown')
  expect(showBlock({ ...s, gap: 3, sentSinceShown: 0, shownOpen: 99 }, 'done', t)).toBeNull()
  expect(showBlock({ ...s, draftShown: true }, 'done', t)).toBe('one-per-draft')
})

test('the adaptive gap: 0 after an accept, one more sent prompt per ignore, up to 3', () => {
  expect(nextGap(0, 'ignored')).toBe(1)
  expect(nextGap(2, 'ignored')).toBe(3)
  expect(nextGap(3, 'dismissed')).toBe(3)
  expect(nextGap(3, 'accepted')).toBe(0)
  expect(nextGap(2, 'typed')).toBe(0)
  expect(nextGap(2, 'cleared')).toBe(2)
})

test('profiles: test has higher call caps, quiets for a day, holds nothing back', () => {
  expect(limitsFor('test', 150)).toMatchObject({ dailyCalls: 300, dailyTokens: 300_000, quietDays: 1, holdBack: false, adaptiveGap: false })
  expect(limitsFor('normal', 120)).toMatchObject({ dailyCalls: 120, dailyTokens: 200_000, sessionShown: 15, quietDays: 14, holdBack: false, adaptiveGap: false })
})

test('language: English, Hinglish, Devanagari, Arabic, and code mixed with English', () => {
  expect(detectLang('make the home page look better')).toBe('en')
  expect(detectLang('isko thoda better karo')).toBe('hinglish')
  expect(detectLang('इसको थोड़ा बेहतर करो')).toBe('hi')
  expect(detectLang('اجعل الصفحة الرئيسية أفضل')).toBe('other:arabic')
  expect(detectLang('fix `const x = useMemo(() => a.b?.c)` in Header.tsx')).toBe('en')
  expect(langOk('seen before: verify · type @verify', 'en')).toBe(true)
  expect(langOk('पहले देखा: फ़ाइल', 'en')).toBe(false)
  expect(langOk('पहले देखा गया है', 'hi')).toBe(true)
  expect(langOk('kaise pata chalega ki ho gaya', 'hinglish')).toBe(true)
  expect(langOk('पहले देखा गया है', 'hinglish')).toBe(false)
  expect(langOk('أين الملف', 'other:arabic')).toBe(true)
  expect(langOk('which part first', 'other:arabic')).toBe(true)
  expect(langOk('Где файл', 'other:arabic')).toBe(false)
})

test('live run 2026-12-18: three words that name a kind of task pass ("make a dsr"); three general words do not', () => {
  expect(g('make a dsr')).not.toBe('too-short')
  expect(g('fix login crash')).not.toBe('too-short')
  expect(g('let us see')).toBe('too-short')
  expect(g('dsr please')).toBe('too-short')
})

// Hint study 2026-12-18: how real prompts start. "ok so", "also", "yes",
// "no" lead in; what follows says what the draft is.
test('study: intent after the lead-in words — a request is a task, a question is a question wherever it sits, a retry only when the last try failed', () => {
  for (const t of ['ok so tell me which calls time out on the search page', 'also which endpoints are still missing? only list those', 'and also does this ranking use the users history ?',
    'ok so are they merged to main ?', 'i have a qestion why does the linter run twice', 'so looking at my setup do you think the cache is worth it',
    'on which port does the mock server run', 'what if a list has 500 items', 'if we release tonight what changes will testers see'])
    expect(intentOf(t)).toBe('question')
  for (const t of ['can you draft a short reply to the vendor without promising dates', 'can we make the header blurred on both phones', 'could you move the badge to the right',
    'do 3b too and finish step 4 i will review them together', 'ok so we need to add the plans screen first', 'also add a reset button to settings', 'still need to fix the photo picker on android',
    'ok thats better one more small thing the list flickers when i scroll'])
    expect(intentOf(t)).toBe('task')
  for (const t of ['still not working', 'its still the same thing', 'same error again', 'ok go on']) expect(intentOf(t)).toBe('follow-up')
  expect(intentOf('do we need both of these ?')).toBe('question')
})

test('study: natural pauses — a finished ask ending "do that", "go on", "first", "go with a" is asked at once; a stop after "like", "my", "when" waits', () => {
  for (const t of ['ok do that', 'yes go on', 'run the tests first', 'go with a']) expect(pauseFor(t)).toBe(PAUSE_MS)
  for (const t of ['make the card feel more like', 'move the badge to my', 'the list jumps when', 'we need to', 'the flow and']) expect(pauseFor(t)).toBe(LONG_PAUSE_MS)
})
