// Plan 2d fix wave (final-review-2d.md I1–I8, M1, M4): the pure parts. What
// may leave the machine is scrubbed; a best version is held to the checks an
// addition gets and is offered only whole and only where nothing would be
// lost; a negated action is never turned around; the caps see timeouts,
// aborts and cut calls; the stats are worked out once; teaching counts only
// what the person wrote. Pure functions, no `$`.
import { expect, test } from 'claude-code/testing'
import { afterCall, callBlock, costOf, freshCaps, limitsFor } from './lib/hints/caps'
import { concreteAdds } from './lib/hints/concrete'
import { lastReplyLine } from './lib/hints/context'
import { buildPack, statCandidates, statLines, pickStats } from './lib/hints/pack'
import type { Pack, PackInput } from './lib/hints/pack'
import { bestBlock, habitsIn, noteOwn, newTeach } from './lib/hints/teach'
import { negatedActions, newAction, validateBest } from './lib/hints/validate'
import type { Turn } from './lib/types'

const DAY = '2026-12-18'
const NOW = Date.parse('2026-12-18T12:00:00.000Z')
const L = limitsFor('normal', 150)

test('I1: the last reply line is scrubbed before it can leave', () => {
  const rows = [{ role: 'assistant', text: 'Set API_KEY=sk-live-abcdef1234567890abcdef and mail riya@example.com\nmore' }]
  const line = lastReplyLine(rows)!
  expect(line).not.toContain('sk-live-abcdef1234567890abcdef')
  expect(line).not.toContain('riya@example.com')
})

const PACK = {
  text: '', draft: 'fix the verify badge not showing', lang: 'en', intent: 'task', asks: 1, open: ['done'], lossy: false,
  files: [
    { id: 'F1', path: 'src/rating/VerifyCard.tsx', tail: 'rating/VerifyCard.tsx', why: '', share: 1, lastTurn: true },
    { id: 'F2', path: 'src/old/Badge.tsx', tail: 'old/Badge.tsx', why: '', share: 0.4, lastTurn: false },
  ],
} as unknown as Pack
const NO_MUTES = { kinds: new Set<string>(), pairs: new Set<string>(), wordFile: new Set<string>() }
const B = (best: string, o: Partial<Parameters<typeof validateBest>[1]> = {}) =>
  validateBest(best, { draft: 'fix the verify badge not showing', lang: 'en', pack: PACK, gain: 3, existing: new Set(['F1', 'F2']), muted: NO_MUTES, ...o })

test('I4: the best version gets the addition\'s checks: typed numbers, files that exist, a weak file match, advice, mutes', () => {
  expect(B('Fix the verify badge in {F1}: it is not showing. Done when it shows after rating.')).toEqual({ ok: 'Fix the verify badge in @src/rating/VerifyCard.tsx: it is not showing. Done when it shows after rating.' })
  // A4: a number the model typed.
  expect(B('Fix the verify badge in {F1} on port 3000: not showing. Done when it shows.')).toEqual({ drop: 'B-facts' })
  // A4: a path the model typed (the draft's own names stay fine).
  expect(B('Fix the verify badge in src/x/Badge: not showing. Done when it shows.')).toEqual({ drop: 'B-facts' })
  // A file that is gone, or a weak match (not the last turn's: a guess), is
  // cut with the words that lead to it; the rest of the ask stands (live run 2026-12-18).
  expect(B('Fix the verify badge in {F1}: it is not showing. Done when it shows after rating.', { existing: new Set() })).toEqual({ ok: 'Fix the verify badge: it is not showing. Done when it shows after rating.', cut: ['B-file'] })
  expect(B('Fix the verify badge in {F2}: it is not showing. Done when it shows after rating.')).toEqual({ ok: 'Fix the verify badge: it is not showing. Done when it shows after rating.', cut: ['B-weak-file'] })
  expect(B('Fix the verify badge in {F1}: it is not showing. Done when it shows after rating.', { gain: 2 })).toEqual({ ok: 'Fix the verify badge in @src/rating/VerifyCard.tsx: it is not showing. Done when it shows after rating.' })
  // V9: advice.
  // (The advice clause goes; what is left lost the draft's "not", so nothing shows.)
  expect(B('Fix the verify badge in {F1}; be more specific about when it is not showing.')).toEqual({ drop: 'B-negation' })
  expect(B('Fix the verify badge in {F1}: it is not showing, be more specific. Done when it shows.')).toEqual({ ok: 'Fix the verify badge in @src/rating/VerifyCard.tsx: it is not showing. Done when it shows.', cut: ['B-advice'] })
  // V14: a muted best.
  expect(B('Fix the verify badge in {F1}: it is not showing. Done when it shows after rating.', { muted: { ...NO_MUTES, kinds: new Set(['best']) } })).toEqual({ drop: 'B-muted' })
  expect(B('Fix the verify badge in {F1}: it is not showing. Done when it shows after rating.', { muted: { ...NO_MUTES, pairs: new Set(['done|best']) } })).toEqual({ drop: 'B-muted' })
  // A draft's own number and file name stay.
  expect(B('Fix the verify badge in VerifyCard.tsx on iOS 17. Done when it shows.', { draft: 'fix the verify badge in VerifyCard.tsx on ios 17' })).toEqual({ ok: 'Fix the verify badge in VerifyCard.tsx on iOS 17. Done when it shows.' })
})

test('M4: a best version that starts a command or shell mode is refused', () => {
  expect(B('/clear then fix the verify badge in {F1}: not showing.')).toEqual({ drop: 'B-command' })
  expect(B('!rm the verify badge in {F1} so it is not showing')).toEqual({ drop: 'B-command' })
})

test('I4: concrete facts are counted once each, and a guessed weak file is no fact', () => {
  const strong = (id: string) => id === 'F1'
  expect(concreteAdds('Fix it in {F1} and {F1}.', 'fix it', strong)).toBe(1)
  expect(concreteAdds('Fix it in {F1} or {F2}.', 'fix it', strong)).toBe(1)
  expect(concreteAdds('Fix it in {F2}.', 'fix it', strong)).toBe(0)
  expect(concreteAdds('Fix it in {F1}. Done when it shows after rating.', 'fix it', strong)).toBe(2)
})

test('I5: a negated action in the draft is never turned around, by the addition or the best version', () => {
  const draft = "don't delete the migration, just fix the test"
  expect(negatedActions(draft)).toContain('delete')
  expect(negatedActions('migration mat hatao, sirf test theek karo')).toContain('hatao')
  expect(negatedActions('never push to main, fix the test')).toContain('push')
  expect(negatedActions('do not commit yet, fix the test')).toContain('commit')
  expect(newAction(' and delete it', draft)).toBe('delete')
  expect(B('Delete the migration and fix the test.', { draft })).toEqual({ drop: 'B-action' })
  // Dropping a "not" from the draft is a different ask.
  expect(B('Make the header bold and fix the layout.', { draft: 'keep the header as is, not bold, fix the layout' })).toEqual({ drop: 'B-negation' })
})

test('I5: the wider action list: commit, merge, rebase, rename, overwrite, truncate, chmod, kill, reboot, format, uninstall, amend, squash', () => {
  for (const a of ['commit', 'merge', 'rebase', 'rename', 'overwrite', 'truncate', 'chmod', 'kill', 'reboot', 'format', 'uninstall', 'amend', 'squash'])
    expect(newAction(` and ${a} it`, 'fix the login test')).toBe(a)
  expect(newAction(' and force-push', 'fix the login test')).not.toBeNull()
  expect(newAction(' and commit it', 'fix the login test and commit')).toBeNull()
})

const input = (o: Partial<PackInput> = {}): PackInput => ({ marked: 'fix the verify badge not showing', lang: 'en', intent: 'task', asks: 1, busy: false, open: ['done'], ranked: [], now: NOW, ...o })
test('I3: a pack knows when its draft was cut or scrubbed (no best version can stand for it)', () => {
  expect(buildPack(input()).lossy).toBe(false)
  expect(buildPack(input({ marked: `fix ${'the verify badge '.repeat(40)}` })).lossy).toBe(true)
  expect(buildPack(input({ marked: 'fix the badge, token=abcdef1234567890abcdef1234' })).lossy).toBe(true)
})

test('I3: the best block shows the whole text it would put in, or nothing', () => {
  const short = bestBlock({ best: 'Fix the verify badge. Done when it shows.', adds: ['done'], lesson: null, ghost: false, width: 100 })!
  expect(short).toContain('Fix the verify badge. Done when it shows.')
  expect(short).not.toContain('…')
  const words = Array.from({ length: 45 }, (_, i) => `word${i}`).join(' ')
  const four = bestBlock({ best: words, adds: [], lesson: null, ghost: false, width: 100 })
  expect(four).not.toBeNull()
  for (let i = 0; i < 45; i++) expect(four!).toContain(`word${i}`)
  const long = Array.from({ length: 120 }, (_, i) => `word${i}`).join(' ')
  expect(bestBlock({ best: long, adds: [], lesson: null, ghost: false, width: 100 })).toBeNull()
})

test('I6: a timeout is a failure and counts toward the budget; an abort by typing counts in the session', () => {
  let c = afterCall(freshCaps(), 'timeout', 0, 0, DAY)
  expect(c).toMatchObject({ sessionCalls: 1, dayCalls: 1, failStreak: 1 })
  c = afterCall(c, 'timeout', 0, 0, DAY)
  c = afterCall(c, 'timeout', 0, 1000, DAY)
  expect(callBlock(c, 2000, DAY, [], L)).toBe('failures')
  const a = afterCall(freshCaps(), 'aborted', 0, 0, DAY)
  expect(a).toMatchObject({ sessionCalls: 1, dayCalls: 0, failStreak: 0 })
  // A failed call's usage, when it has one, is spent.
  expect(afterCall(freshCaps(), 'failed', 700, 0, DAY)).toMatchObject({ sessionCalls: 1, dayCalls: 1, dayTokens: 700 })
})

test('I6: the day\'s tokens weigh cached reads at a tenth and output in full', () => {
  expect(costOf({ input_tokens: 100, cache_read_input_tokens: 1000, cache_creation_input_tokens: 50, output_tokens: 600 })).toBe(850)
})

// Two sessions of asks: half without a finish line went wrong.
function hist(n: number): Turn[] {
  const out: Turn[] = []
  for (let i = 0; i < n; i++) {
    const ts = NOW - (n - i) * 3_600_000
    const finish = i % 2 === 0
    const base: Turn = { id: `t${i}`, sessionId: `s${i}`, project: '-w', ts: new Date(ts).toISOString(), excerpt: finish ? 'fix otp, done when it shows' : 'make the otp screen better', promptChars: 1, ctxAtSend: 0, tokens: 1, toolCalls: 0, agents: 0, kind: 'ui', files: [], interrupted: false, fixup: false, model: 'm' }
    out.push(base, { ...base, id: `t${i}f`, ts: new Date(ts + 60_000).toISOString(), excerpt: 'no', fixup: !finish && i % 4 !== 1 })
  }
  return out
}
test('I7: the stats are worked out once a session and only picked per draft; the same lines as before', () => {
  const h = hist(40)
  const cands = statCandidates(h)
  for (const d of [{ finishLine: false, asks: 1, similar: [] }, { finishLine: true, asks: 4, similar: h.slice(0, 5) }])
    expect(pickStats(cands, d)).toEqual(statLines(h, d))
  expect(pickStats(cands, { finishLine: false, asks: 1, similar: [] }).map(s => s.id)).toEqual(['S1'])
})

test('I8: teaching counts what the person wrote, not what they took', () => {
  const t = noteOwn(newTeach(), 'fix the badge done when it shows', ['done'])
  expect(t.recent).toEqual([[]])
  expect(habitsIn('fix the badge done when it shows')).toEqual(['done'])
})
