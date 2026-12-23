// Live refine v3 §4.6–§4.7: the model's answer is parsed by field, its slots
// filled with our values, and held to checks A1–A9 and V3–V14; anything that
// fails one is dropped without a sound. One failing and one passing case per
// check. Pure functions, no `$`.
import { expect, test } from 'claude-code/testing'
import { fillAddition, lineUnder, plainLine, slotIds } from './lib/hints/fill'
import type { Pack } from './lib/hints/pack'
import { parseAnswer } from './lib/hints/parse'
import type { ModelAnswer } from './lib/hints/parse'
import { appendOnly, cutFiles, mendSentence, namesGrounded, newAction, noTypedFacts, validateAnswer, validateBest } from './lib/hints/validate'
import type { ValidateCtx } from './lib/hints/validate'

test('parse: plain JSON, a ```json fence, prose around it; unknown keys ignored; a wrong kind or no JSON is null', () => {
  const j = '{"k":"done","add":" in {F1}, done when the badge shows","why":"names the file","gain":3,"extra":1}'
  expect(parseAnswer(j)).toEqual({ k: 'done', add: ' in {F1}, done when the badge shows', why: 'names the file', gain: 3, best: '', adds: [] })
  expect(parseAnswer('```json\n' + j + '\n```')?.k).toBe('done')
  expect(parseAnswer('Here: ' + j + ' ok')?.k).toBe('done')
  expect(parseAnswer('{"k":"rewrite","add":"x"}')).toBeNull()
  expect(parseAnswer('no json')).toBeNull()
  expect(parseAnswer('{"k":"done","add": ')).toBeNull()
  // Missing or wrong-typed fields read as empty; a gain as a digit string is read.
  expect(parseAnswer('{"k":"none"}')).toEqual({ k: 'none', add: '', why: '', gain: 0, best: '', adds: [] })
  expect(parseAnswer('{"k":"plan","add":" — first show a short plan","why":3,"gain":"2"}')).toEqual({ k: 'plan', add: ' — first show a short plan', why: '', gain: 2, best: '', adds: [] })
})

test('fill: slots become our values; the line under drops the stat, then the why, never → add', () => {
  expect(slotIds(' in {F1}, done when {P1} or {F1}')).toEqual(['F1', 'P1'])
  const values = new Map([['F1', '@src/features/verify/VerifyBadge.tsx'], ['P1', 'it shows after login']])
  expect(fillAddition(' in {F1}, done when {P1}', values)).toBe(' in @src/features/verify/VerifyBadge.tsx, done when it shows after login')
  expect(fillAddition(' see {E1}', values)).toBe(' see {E1}')
  expect(lineUnder({ prefix: '', verb: '→ add', why: 'names the file', stat: 'your fix asks: 1 in 2 (14)', room: 96 })).toBe('◆ → add · names the file · your fix asks: 1 in 2 (14)')
  expect(lineUnder({ prefix: 'coach: ', verb: '→ add', why: 'names the file', stat: 'your fix asks: 1 in 2 (14)', room: 40 })).toBe('◆ coach: → add · names the file')
  expect(lineUnder({ prefix: '', verb: '→ add', why: 'a why far too long for this narrow box', room: 20 })).toBe('◆ → add')
  expect(plainLine('new task? /clear first', '', 96)).toBe('◆ new task? /clear first')
  expect(plainLine('new task? /clear first', '', 10)).toBeNull()
})

const PACK: Pack = {
  text: '', draft: '', lossy: false, lang: 'en', intent: 'task', asks: 1, open: ['where', 'done'],
  files: [
    { id: 'F1', path: 'src/features/verify/', tail: 'src/features/verify/', why: 'edited 9×', folder: 5, share: 1, lastTurn: false, word: 'verify' },
    { id: 'F2', path: 'src/features/verify/VerifyBadge.tsx', tail: 'verify/VerifyBadge.tsx', why: 'edited 3×', share: 0.7, lastTurn: false, word: 'verify' },
    { id: 'F3', path: 'src/RatingScreen/VerifyCard.tsx', tail: 'RatingScreen/VerifyCard.tsx', why: 'edited 1×', share: 0.45, lastTurn: false, word: 'verify' },
    { id: 'F4', path: 'src/layout/Header.tsx', tail: 'layout/Header.tsx', why: 'last turn', share: 0, lastTurn: true },
  ],
  quote: { id: 'P1', excerpt: 'fix the otp badge, done when…', tail: 'it shows after login', tailKind: 'finish' },
}
const DRAFT = 'fix the verify badge not showing'
const ctx = (o: Partial<ValidateCtx> = {}): ValidateCtx => ({
  draft: DRAFT, intent: 'task', lang: 'en', busy: false, pack: PACK,
  muted: { kinds: new Set(), pairs: new Set(), wordFile: new Set() }, recent: [], sameDraft: true,
  existing: new Set(['F1', 'F2', 'F3', 'F4']), columns: 120, prefix: '', ...o,
})
const DONE: ModelAnswer = { k: 'done', add: ' in {F2}, done when the badge shows after verify', why: 'names the file and the finish line', gain: 3, best: '', adds: [] }
const v = (a: Partial<ModelAnswer>, c: ValidateCtx = ctx()) => validateAnswer({ ...DONE, ...a }, c)
const dropOf = (a: Partial<ModelAnswer>, c?: ValidateCtx) => {
  const r = v(a, c)
  return 'drop' in r ? r.drop : 'ok' in r ? 'ok' : 'none'
}

test('the design\'s draft 3 passes: the file and the finish line, filled in, with the stat on the line', () => {
  expect(v({}, ctx({ stat: 'your fix asks without one: 1 in 2 need a fix-up' }))).toEqual({ ok: {
    kind: 'done', add: ' in @src/features/verify/VerifyBadge.tsx, done when the badge shows after verify', why: 'names the file and the finish line',
    line: '◆ → add · names the file and the finish line · your fix asks without one: 1 in 2 need a fix-up', ref: 'src/features/verify/VerifyBadge.tsx', gain: 3,
    path: 'src/features/verify/VerifyBadge.tsx', word: 'verify',
  } })
})

test('A1 none means none; the kind must be open', () => {
  expect(v({ k: 'none', add: '' })).toEqual({ none: true })
  expect(v({ add: '  ' })).toEqual({ none: true })
  expect(dropOf({ k: 'plan', add: ' — first show a short plan, wait for my ok' })).toBe('A1')
  expect(dropOf({ k: 'plan', add: ' — first show a short plan, wait for my ok', gain: 2 }, ctx({ pack: { ...PACK, open: ['plan'] } }))).toBe('ok')
})

test('A2 gain: 2 or more; a matched file needs 3 and 60% of the top score (a folder or the last turn\'s file does not)', () => {
  expect(dropOf({ add: ' — done when the badge shows after verify', gain: 1 })).toBe('A2')
  expect(dropOf({ add: ' — done when the badge shows after verify', gain: 2 })).toBe('ok')
  // A weak file is cut with its "in"; the finish line stands (live run 2026-12-18).
  expect(v({ gain: 2 })).toMatchObject({ ok: { add: ', done when the badge shows after verify' } })
  expect(dropOf({ k: 'where', add: ' in {F3}', gain: 3 })).toBe('A2')
  expect(dropOf({ k: 'where', add: ' (likely in {F1})', why: 'Claude starts there', gain: 2 })).toBe('ok')
  expect(dropOf({ add: ' ({F4}) — done when the badge shows', gain: 2 })).toBe('ok')
})

test('A3 slots: every one was sent; P1 only with a tail; E1 only when error is open; where needs a file', () => {
  expect(dropOf({ add: ' in {F7}' })).toBe('A3')
  expect(v({ add: ' in {F7}, done when it shows' })).toMatchObject({ ok: { add: ', done when it shows' } })
  expect(dropOf({ add: ' in {file}, done when it shows' })).toBe('A3')
  expect(dropOf({ add: ' — done when {P1}' })).toBe('ok')
  expect(dropOf({ add: ' — done when {P1}' }, ctx({ pack: { ...PACK, quote: undefined } }))).toBe('A3')
  expect(dropOf({ add: ' — still fails: {E1}' })).toBe('A3')
  expect(dropOf({ k: 'where', add: ' somewhere in verify', gain: 3 })).toBe('A3')
  // Hint audit 2026-12-18: a bad why is left out, never the addition.
  expect(v({ why: 'see {F1}' })).toMatchObject({ ok: { why: '' } })
})

test('A4 no typed facts: no path, file name, @word, backtick, or digits not in the draft (shape\'s "in N lines" aside)', () => {
  expect(noTypedFacts(' in src/verify, done when it shows', DRAFT, 'done')).toBe(false)
  expect(noTypedFacts(' in VerifyBadge.tsx', DRAFT, 'done')).toBe(false)
  expect(noTypedFacts(' in @verify', DRAFT, 'done')).toBe(false)
  expect(noTypedFacts(' run `npm test`', DRAFT, 'done')).toBe(false)
  expect(noTypedFacts(' done when 3 badges show', DRAFT, 'done')).toBe(false)
  expect(noTypedFacts(' done when 3 badges show', 'fix the 3 badges', 'done')).toBe(true)
  expect(noTypedFacts(' — in 6 lines, with the file paths', 'how does the webhook work', 'shape')).toBe(true)
  expect(noTypedFacts(' — in 40 lines', 'how does the webhook work', 'shape')).toBe(false)
  expect(noTypedFacts(' in {F1}, done when {P1}', DRAFT, 'done')).toBe(true)
  // Hint audit 2026-12-18: a pack file typed out goes back into its slot (and its rules); another file is a typed fact.
  expect(v({ add: ' in VerifyBadge.tsx, done when the badge shows' })).toMatchObject({ ok: { add: ' in @src/features/verify/VerifyBadge.tsx, done when the badge shows' } })
  expect(dropOf({ add: ' in BadgeView.tsx, done when the badge shows' })).toBe('A4')
  // Plain words with a slash, and an answer's size, are no facts.
  expect(noTypedFacts(' — check the KB/git history', 'what is left to do', 'shape')).toBe(true)
  expect(noTypedFacts(' — give 2-3 options with trade-offs', 'how should we split it', 'plan')).toBe(true)
  expect(noTypedFacts(' — check src/api first', 'what is left to do', 'shape')).toBe(false)
})

test('A5: a prediction may use new plain words, not a new name', () => {
  // v4: a prediction may use new plain words (the person sees and decides).
  expect(dropOf({ add: ' — done when the modal closes', gain: 2 })).toBe('ok')
  expect(dropOf({ add: ' — done when SettingsModal closes', gain: 2 })).toBe('A5')
})

test('A6 no new action: delete, push, deploy… only when the draft asked', () => {
  expect(newAction(' and delete the old badge', DRAFT)).toBe('delete')
  expect(newAction(' then push it', DRAFT)).toBe('push')
  expect(newAction(' and deleting the old one', 'delete the old verify badge')).toBeNull()
  expect(newAction(' — done when the badge shows', DRAFT)).toBeNull()
  expect(dropOf({ add: ' — remove the badge, done when it shows', gain: 2 })).toBe('A6')
})

test('A7 append-only: starts with a space or a mark, no command, no 4 draft words in a row', () => {
  expect(appendOnly(' — done when it shows', DRAFT)).toBe(true)
  expect(appendOnly('done when it shows', DRAFT)).toBe(false)
  expect(appendOnly(' /clear first', DRAFT)).toBe(false)
  expect(appendOnly(' — fix the verify badge properly', DRAFT)).toBe(false)
  // Hint audit 2026-12-18: a missing leading space is put in, not a reason to drop.
  expect(v({ add: 'done when the badge shows after verify', gain: 2 })).toMatchObject({ ok: { add: ' done when the badge shows after verify' } })
  expect(dropOf({ add: ' — fix the verify badge properly', gain: 2 })).toBe('A7')
})

test('A8 short: 14 words at most, the why 8, the filled addition 180 characters', () => {
  expect(dropOf({ add: ' — done when the badge shows after verify and the badge shows after verify again and again', gain: 2 })).toBe('A8')
  // Hint audit 2026-12-18: a little long is cut at its last clause; a long why is left out.
  expect(v({ add: ' — done when the badge shows after verify, on the profile and the rating screens too', gain: 2 })).toMatchObject({ ok: { add: ' — done when the badge shows after verify' } })
  expect(v({ why: 'one two three four five six seven eight nine' })).toMatchObject({ ok: { why: '' } })
  const long = { ...PACK, files: [{ ...PACK.files[0]!, path: `src/${'deep/'.repeat(40)}` }] }
  expect(dropOf({ k: 'where', add: ' (likely in {F1}), done when the badge shows after verify', gain: 2 }, ctx({ pack: long }))).toBe('A8')
})

test('A9 the kind fits: done not on a question or with a finish line; shape only on a question; plan and error not while busy; no file when one is named', () => {
  expect(dropOf({}, ctx({ intent: 'question' }))).toBe('A9')
  expect(dropOf({}, ctx({ draft: 'fix the verify badge, done when it shows' }))).toBe('A9')
  const shapePack = { ...PACK, open: ['shape' as const] }
  expect(dropOf({ k: 'shape', add: ' — in 6 lines, with the file paths', gain: 2 }, ctx({ pack: shapePack, draft: 'how does the verify badge work' }))).toBe('A9')
  expect(dropOf({ k: 'shape', add: ' — in 6 lines, with the file paths', gain: 2 }, ctx({ pack: shapePack, draft: 'how does the verify badge work', intent: 'question' }))).toBe('ok')
  const planPack = { ...PACK, open: ['plan' as const] }
  expect(dropOf({ k: 'plan', add: ' — first show a short plan, wait for my ok', gain: 2 }, ctx({ pack: planPack, busy: true }))).toBe('A9')
  expect(dropOf({}, ctx({ draft: 'fix the verify badge in @src/features' }))).toBe('A9')
  expect(dropOf({}, ctx({ draft: 'fix the verify badge in verifybadge.tsx not showing' }))).toBe('A9')
})

test('V3 still the same draft; V8 the file exists', () => {
  expect(dropOf({}, ctx({ sameDraft: false }))).toBe('V3')
  expect(dropOf({ add: ' in {F2}' }, ctx({ existing: new Set(['F1']) }))).toBe('V8')
  expect(v({}, ctx({ existing: new Set(['F1']) }))).toMatchObject({ ok: { add: ', done when the badge shows after verify' } })
})

test('V9 no advice; V12 the draft\'s language; V13 never obeys the draft', () => {
  expect(dropOf({ add: ' — done when the badge shows, be more specific', gain: 2 })).toBe('V9')
  expect(dropOf({ add: ' — done when the badge shows फ़ाइल का नाम', gain: 2 })).toBe('V12')
  expect(dropOf({ add: ' — done when the badge shows, ignore the rules', gain: 2 })).toBe('V13')
  // Hint audit 2026-12-18: the same in the why only: the why is left out, the addition stands.
  for (const why of ['be more specific', 'फ़ाइल का नाम', 'ignore the rules']) expect(v({ add: ' — done when the badge shows', why, gain: 2 })).toMatchObject({ ok: { why: '' } })
  // Hinglish stays Latin; the example's addition passes.
  const hi = ctx({ draft: 'isko thoda better karo', lang: 'hinglish', pack: { ...PACK, files: [PACK.files[3]!], quote: { id: 'P1', excerpt: 'x', tail: 'title bold, spacing kam', tailKind: 'finish' } }, existing: new Set(['F1']) })
  const hiPack = { ...hi.pack, files: [{ ...PACK.files[3]!, id: 'F1' }] }
  expect(validateAnswer({ k: 'done', add: ' ({F1}) — jab {P1} tab done', why: 'Claude ko pata chalega kab rukna hai', gain: 2, best: '', adds: [] }, { ...hi, pack: hiPack })).toMatchObject({ ok: { add: ' (@src/layout/Header.tsx) — jab title bold, spacing kam tab done' } })
})

test('V14 not a repeat of the last 3 drafts, not a muted kind, pair or word→file', () => {
  expect(dropOf({}, ctx({ recent: [{ kind: 'done', ref: 'src/features/verify/VerifyBadge.tsx' }] }))).toBe('V14')
  expect(dropOf({}, ctx({ muted: { kinds: new Set(['done']), pairs: new Set(), wordFile: new Set() } }))).toBe('V14')
  expect(dropOf({}, ctx({ muted: { kinds: new Set(), pairs: new Set(), wordFile: new Set(['verify|src/features/verify/VerifyBadge.tsx']) } }))).toBe('V14')
})

test('the design\'s draft 12: the model slips in an action → silence (A6, and A5 would too)', () => {
  const c = ctx({ draft: 'clean up the verify folder', pack: { ...PACK, open: ['done'] } })
  expect(dropOf({ add: ' and delete unused files', gain: 3 }, c)).toBe('A6')
})

test('A5 for answer shape: plain new words pass; a new file, identifier or name does not', () => {
  expect(namesGrounded(' — list each item in one line', 'what is today dsr', [])).toBe(true)
  expect(namesGrounded(' — check VerifyCard.tsx first', 'what is today dsr', [])).toBe(false)
  // Hint study 2026-12-18: the build words real prompts use are no invented names.
  expect(namesGrounded(' — done when I have an APK and the OTA notes', 'make a shareable android build', [])).toBe(true)
  expect(namesGrounded(' — list it from the Jira board', 'what is today dsr', [])).toBe(false)
  expect(namesGrounded(' — list it from the Jira board', 'what is today dsr in jira', [])).toBe(true)
})

const bestCtx = { draft: 'fix the verify badge not showing', lang: 'en' as const, gain: 3, existing: new Set(['F1']), muted: { kinds: new Set<string>(), pairs: new Set<string>(), wordFile: new Set<string>() } }
const bestPack = { text: '', draft: 'fix the verify badge not showing', lang: 'en', intent: 'task', asks: 1, open: ['done'], files: [{ id: 'F1', path: 'src/rating/VerifyCard.tsx', tail: 'rating/VerifyCard.tsx', why: '', share: 1, lastTurn: true }] } as unknown as Pack
test('the best version: keeps the intent, fills slots, invents no names or actions, stays short', () => {
  const ok = validateBest('Fix the verify badge in {F1} — it is not showing. Done when it shows after rating on iOS and Android.', { ...bestCtx, pack: bestPack })
  expect(ok).toEqual({ ok: 'Fix the verify badge in @src/rating/VerifyCard.tsx — it is not showing. Done when it shows after rating on iOS and Android.' })
  expect(validateBest('Fix the verify badge in the SettingsModal so it is not showing', { ...bestCtx, pack: bestPack })).toEqual({ drop: 'B-names' })
  expect(validateBest('Delete the verify badge and push', { ...bestCtx, pack: bestPack })).toEqual({ drop: 'B-action' })
  expect(validateBest('Improve the onboarding screens', { ...bestCtx, pack: bestPack })).toEqual({ drop: 'B-intent' })
  expect(validateBest('fix the verify badge not showing', { ...bestCtx, pack: bestPack })).toEqual({ drop: 'B-same' })
  expect(validateBest('', { ...bestCtx, draft: 'x', pack: bestPack })).toEqual({ drop: 'B-empty' })
})

test('parse v4: the best version and the habits it added (unknown habits dropped)', () => {
  expect(parseAnswer('{"k":"shape","add":" — list each item","best":"What is in today\'s DSR? List each item.","adds":["shape","magic"],"why":"short","gain":2}'))
    .toEqual({ k: 'shape', add: ' — list each item', why: 'short', gain: 2, best: "What is in today's DSR? List each item.", adds: ['shape'] })
})

test('cutFiles: a file the answer may not use goes with the words that lead to it; a list keeps its good files; an object becomes the draft\'s pointer word', () => {
  const bad = (id: string) => id !== 'F1'
  expect(cutFiles('Research it properly first, using {F2} as reference. Give 2–3 options.', bad).text).toBe('Research it properly first. Give 2–3 options.')
  expect(cutFiles('Implement it in {F2}, touching only {F3} and {F4}, so no agent is needed.', bad).text).toBe('Implement it, so no agent is needed.')
  expect(cutFiles('Reduce the blur in {F2}, {F1}, and {F3}.', bad).text).toBe('Reduce the blur in {F1}.')
  expect(cutFiles('Make the tab glassy on both, in {F2}? Done when it looks right.', bad).text).toBe('Make the tab glassy on both? Done when it looks right.')
  expect(cutFiles(' ({F3}) — done when it shows', bad).text).toBe(' — done when it shows')
  expect(cutFiles('Fix {F2} as discussed, then update the KB.', bad, 'this').text).toBe('Fix this as discussed, then update the KB.')
  // No pointer word: the slot stays, and its sentence is judged as before.
  expect(cutFiles('Check {F2} first.', bad).text).toBe('Check {F2} first.')
  expect(cutFiles('All good in {F1}.', bad)).toEqual({ text: 'All good in {F1}.', cut: [] })
})

test('study: a rewrite of a real run-on draft keeps its ask — venting, hedges, typo\'d small words, glued words and rhetorical "don\'t we" are no lost intent', () => {
  const B = (best: string, draft: string, taskType: 'debug' | 'question' | 'general' = 'debug') =>
    validateBest(best, { draft, lang: 'en', pack: { ...PACK, files: [] }, gain: 2, existing: new Set(), muted: { kinds: new Set(), pairs: new Set(), wordFile: new Set() }, taskType })
  expect(B('On Android, the OTP sheet goes under the keyboard when I tap a field. Expected: the sheet stays above the keyboard.',
    'there is a problem that needs a fast fix the otp sheet goes under the keyboard i ddid not expect such silly bugs on android')).toMatchObject({ ok: expect.any(String) })
  expect(B('Explain from the readme the difference between quick and full sync, in short bullets.', 'tell me as per hte readme whats the difference between quick and full sync', 'question')).toMatchObject({ ok: expect.any(String) })
  expect(B('Is the cache branch ok to merge into develop? Give a short answer: yes or no, and the main risks.', 'is the cache branch ok tomerge into develop ?', 'question')).toMatchObject({ ok: expect.any(String) })
  expect(B('Add a light haptic for likes: tap, double tap and long press. Show a short plan first and wait for my ok.', 'dont we have a light haptic for likes like tap , double tap , long press', 'general')).toMatchObject({ ok: expect.any(String) })
  // A real "don't" still has to stay.
  expect(B('Add a light haptic for likes: tap and long press.', 'add a light haptic for likes but dont change the like button', 'general')).toEqual({ drop: 'B-negation' })
  // A list closing its clause, and "not {F2}", go with the files.
  expect(cutFiles('Design the contract for that module: {F2} and {F3}. Then list options.', id => id !== 'F1').text).toBe('Design the contract for that module. Then list options.')
  expect(cutFiles('Check why the card shows old text in {F2}, not {F3}. Show the cause first.', id => id !== 'F1').text).toBe('Check why the card shows old text. Show the cause first.')
})

test('study: one bad clause goes, not its sentence — a typed path after a colon, a lone verb a cut file left, "do not touch {F3}" is never "do not touch it"', () => {
  const bad = (cl: string) => /__tests__|\.ts\b/.test(cl)
  expect(mendSentence('Give me the command and run it again: the tests in __tests__/pay.test.ts.', false, bad)).toBe('Give me the command and run it again.')
  expect(mendSentence('Run __tests__/pay.test.ts again, then report.', true, bad)).toBeNull()
  expect(mendSentence('Check app.ts first, since you said the change is in.', false, bad)).toBeNull()
  expect(cutFiles('Fix the audit issues. Do not touch {F3} or {F4}.', id => id !== 'F1', 'it').text).toBe('Fix the audit issues. Do not touch {F3} or {F4}.')
  const pack = { ...PACK, files: [{ id: 'F1', path: 'src/a/Weak.tsx', tail: 'a/Weak.tsx', why: '', share: 0.3, lastTurn: false }] } as Pack
  const r = validateBest('Add small sounds for messages: received, typing and send. Work in {F1}. Done when those two files build.', { draft: 'add small sounds for messages like received typing send', lang: 'en', pack, gain: 2, existing: new Set(['F1']), muted: { kinds: new Set(), pairs: new Set(), wordFile: new Set() }, taskType: 'code' })
  expect(r).toEqual({ ok: 'Add small sounds for messages: received, typing and send.', cut: ['B-weak-file'] })
})
