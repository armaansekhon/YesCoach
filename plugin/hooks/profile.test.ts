// 4b: the brain's profile — skills with dates, features, the teaching
// scoreboard, the 2-week habit test and what to teach next. Synthetic only.
import { expect, test } from 'claude-code/testing'
import { brainFlags, emptySkills, factsOf, parseProfile, rankNext, relevant, scoreboard, updateFeatures, updateProfile, updateSkills, updateTest, verdictOf, type Fact, type HabitTest, type IdeaEvent, type Profile } from './lib/profile'
import type { HintRow } from './lib/hints/learn'
import { joinLedger, textHash, type LedgerLine } from './lib/ledger'
import { excerpt } from './lib/scrub'
import type { Turn } from './lib/types'

const DAY = 86_400_000
const D = (day: number, h = 10, m = 0) => new Date(2026, 11, day, h, m).getTime()
let n = 0
const turn = (at: number, text: string, more: Partial<Turn> = {}): Turn =>
  ({ id: `p${n++}`, sessionId: `s${n}`, project: 'p', ts: new Date(at).toISOString(), excerpt: excerpt(text), promptChars: text.length, ctxAtSend: 0, tokens: 1000, afterCache: 800, toolCalls: 0, agents: 0, kind: 'feature', files: [], interrupted: false, fixup: false, model: 'm', ...more })
const line = (t: Turn, habits: string[], more: Partial<LedgerLine> = {}): LedgerLine => ({ sid: t.sessionId, at: Date.parse(t.ts), hash: textHash(t.excerpt), habits, ...more })
// Code prompts (relevant to done / where / scope), each with a full line.
function prompts(days: number[], habitsFor: (i: number) => string[]): { turns: Turn[]; lines: LedgerLine[] } {
  const turns = days.map((d, i) => turn(D(d, 10, i % 60), `add a settings toggle number ${i}`))
  return { turns, lines: turns.map((t, i) => line(t, habitsFor(i))) }
}
const factsFrom = (p: { turns: Turn[]; lines: LedgerLine[] }) => factsOf(p.turns, joinLedger(p.turns, p.lines))

test('facts: asks only, in time order, own habits only from full lines; the task type from the excerpt', () => {
  const a = turn(D(20), 'add a logout button'), b = turn(D(20, 11), 'still broken', { fixup: true }), c = turn(D(20, 9), 'the save button crashes with TypeError: x is undefined')
  const f = factsOf([a, b, c], joinLedger([a, b, c], [line(a, ['done']), line(c, ['error'], { partial: true })]))
  expect(f.map(x => x.own)).toEqual([null, ['done']])
  expect(f[0]!.task).toBe('debug')
  expect(relevant('error', f[0]!)).toBe(true)
  expect(relevant('error', f[1]!)).toBe(false)
})

test('a skill moves unseen → introduced → tried → habit, each with its date', () => {
  const none = updateSkills({ done: { state: 'unseen' }, where: { state: 'unseen' }, error: { state: 'unseen' }, scope: { state: 'unseen' } }, [], [], D(1))
  expect(none.done.state).toBe('unseen')
  const intro = updateSkills(none, [], [{ skill: 'done', day: '2026-12-02' }], D(2))
  expect(intro.done).toEqual({ state: 'introduced', introducedAt: '2026-12-02' })
  const once = prompts([3, 3, 3], i => (i === 2 ? ['done'] : []))
  const tried = updateSkills(intro, factsFrom(once), [], D(3, 12))
  expect(tried.done).toMatchObject({ state: 'tried', introducedAt: '2026-12-02', triedAt: '2026-12-03' })
  const more = prompts([3, 3, 3, 4, 4, 4, 4, 4], i => (i >= 3 && i !== 5 ? ['done'] : []))
  const habit = updateSkills(tried, factsFrom(more), [], D(4, 12))
  expect(habit.done).toMatchObject({ state: 'habit', triedAt: '2026-12-03', habitAt: '2026-12-04' })
  expect(habit.done.before).toBeUndefined()
})

test('relevance: a code prompt without an error does not count against "error"', () => {
  const p = prompts([5, 5, 5, 5, 5], () => [])
  const s = updateSkills(undefined, factsFrom(p), [], D(5, 12))
  expect(s.error.state).toBe('unseen')
})

test('a habit slips below 40% in a week and comes back on 4 of 5', () => {
  const start = { done: { state: 'habit' as const, triedAt: '2026-12-01', habitAt: '2026-12-02' }, where: { state: 'unseen' as const }, error: { state: 'unseen' as const }, scope: { state: 'unseen' as const } }
  const low = prompts([16, 17, 18, 19, 20, 21], i => (i === 0 ? ['done'] : []))
  const slipped = updateSkills(start, factsFrom(low), [], D(21, 12))
  expect(slipped.done).toMatchObject({ state: 'slipped', habitAt: '2026-12-02', slippedAt: '2026-12-21' })
  // Kept as a habit while the week has too few prompts to tell.
  expect(updateSkills(start, factsFrom(prompts([20, 21], () => [])), [], D(21, 12)).done.state).toBe('habit')
  const back = prompts([16, 17, 18, 19, 20, 21, 22, 22, 22, 22, 22], i => (i >= 6 ? ['done'] : []))
  expect(updateSkills(slipped, factsFrom(back), [], D(22, 12)).done).toMatchObject({ state: 'habit', habitAt: '2026-12-02' })
})

test('first build: what was already there is marked before, never learned', () => {
  const p = prompts([10, 10, 11, 11, 12], () => ['done', 'where'])
  const s = updateSkills(undefined, factsFrom(p), [], D(12, 12))
  expect(s.done).toMatchObject({ state: 'habit', before: true })
  expect(s.scope.state).toBe('unseen')
  expect(s.scope.before).toBeUndefined()
})

test('features: first use never moves later; uses in 30 days; found on the first build are before', () => {
  const ts = [turn(D(5), 'run the tests', { tools: ['Bash:test'] }), turn(D(9), 'search all files', { tools: ['Agent', 'Read'] }), turn(D(10), 'search again', { tools: ['Task'] })]
  const first = updateFeatures(undefined, ts, D(12))
  expect(first.subagents).toEqual({ firstUsed: '2026-12-09', uses30d: 2, before: true })
  expect(first.tests).toEqual({ firstUsed: '2026-12-05', uses30d: 1, before: true })
  const later = updateFeatures(first, [turn(D(20), 'long build', { tools: ['Bash:bg'] }), ...ts.slice(2)], D(21))
  expect(later.subagents).toEqual({ firstUsed: '2026-12-09', uses30d: 1, before: true })
  expect(later.background).toEqual({ firstUsed: '2026-12-20', uses30d: 1 })
  expect(later.tests).toEqual({ firstUsed: '2026-12-05', uses30d: 0, before: true })
})

test('parseProfile: empty is new (null); junk is broken; a good file reads back', () => {
  expect(parseProfile('')).toBeNull()
  expect(parseProfile('{nope')).toBe('broken')
  expect(parseProfile('[]')).toBe('broken')
  const p = parseProfile(JSON.stringify({ version: 1, createdAt: '2026-12-01', updatedAt: '2026-12-01', skills: {}, features: {}, teaching: {}, tests: [], next: [] }))
  expect(p && p !== 'broken' ? p.createdAt : '').toBe('2026-12-01')
})

// ---- Task 3: the teaching scoreboard
const cmp = (n1: number, f1: number, n2: number, f2: number) => ({ n1, f1, n2, f2 })
test('verdict: too early under 20 shown or under 8 on a side; a held side that never asked again is never "works"', () => {
  expect(verdictOf({ shown: 19, cmp: cmp(19, 1, 9, 5) })).toBe('too-early')
  expect(verdictOf({ shown: 30, cmp: cmp(30, 1, 7, 5) })).toBe('too-early')
  expect(verdictOf({ shown: 30, cmp: cmp(7, 1, 9, 5) })).toBe('too-early')
  expect(verdictOf({ shown: 30, cmp: cmp(30, 3, 10, 5) })).toBe('works')
  expect(verdictOf({ shown: 30, cmp: cmp(30, 13, 10, 5) })).toBe('no-effect')
  expect(verdictOf({ shown: 30, cmp: cmp(30, 0, 10, 0) })).toBe('no-effect')
})

let r = 0
const hrow = (at: number, more: Partial<HintRow>): HintRow => ({ id: `h${r++}`, ts: at, sessionId: 's', kind: 'done', lane: 'local', shown: true, lang: 'en', ...more }) as HintRow
// 20 shown (half asked again) and 10 held back (half asked again), from `day`.
const even = (day: number) => [
  ...Array.from({ length: 20 }, (_, i) => hrow(D(day, 9, i), { shown: true, outcome: 'accepted', fixupAfter: i % 2 === 0 })),
  ...Array.from({ length: 10 }, (_, i) => hrow(D(day, 11, i), { shown: false, heldBack: true, fixupAfter: i % 2 === 0 })),
]
const board = (prev: Profile['teaching'], o: { rows?: HintRow[]; ideas?: IdeaEvent[]; turns?: Turn[]; lines?: LedgerLine[]; now: number }) =>
  scoreboard(prev, { rows: o.rows ?? [], ideas: o.ideas ?? [], turns: o.turns ?? [], joined: joinLedger(o.turns ?? [], o.lines ?? []), now: o.now })

test('a hint kind no better than held back is paused 30 days, retried once on new rows only, then stopped for good', () => {
  const first = board({}, { rows: even(1), now: D(2) })
  expect(first['hint:done']).toMatchObject({ how: 'tested', shown: 20, taken: 20, held: 10, cmp: cmp(20, 10, 10, 5), verdict: 'no-effect', pausedUntil: '2027-01-01', retryFrom: '2027-01-01' })
  expect(first['hint:done']!.final).toBeUndefined()
  // While paused it is left as it was.
  expect(board(first, { rows: [...even(1), ...even(10)], now: D(20) })['hint:done']).toEqual(first['hint:done']!)
  // After the pause: only rows from the retry on count.
  const retry = board(first, { rows: even(1), now: new Date(2027, 0, 2).getTime() })
  expect(retry['hint:done']).toMatchObject({ shown: 0, verdict: 'too-early', retryFrom: '2027-01-01' })
  const rows2 = [...even(1), ...even(1).map(x => ({ ...x, id: `${x.id}b`, ts: x.ts + 33 * DAY }))]
  const again = board(retry, { rows: rows2, now: new Date(2027, 0, 5).getTime() })
  expect(again['hint:done']).toMatchObject({ verdict: 'no-effect', final: true })
  expect(brainFlags({ teaching: again, skills: emptySkills() } as Profile, '2027-06-01').hints).toEqual(['done'])
})

test('a hint that helps is not paused', () => {
  const rows = [
    ...Array.from({ length: 20 }, (_, i) => hrow(D(1, 9, i), { kind: 'where', fixupAfter: i < 2 })),
    ...Array.from({ length: 10 }, (_, i) => hrow(D(1, 11, i), { kind: 'where', shown: false, heldBack: true, fixupAfter: i < 5 })),
  ]
  const b = board({}, { rows, now: D(2) })
  expect(b['hint:where']).toMatchObject({ verdict: 'works', taken: 0 })
  expect(b['hint:where']!.pausedUntil).toBeUndefined()
})

// `k` asks in their own sessions, the first `fix` of them asked again.
function asked(k: number, fix: number, day: number, hour: number, choice: (i: number) => Partial<LedgerLine>): { turns: Turn[]; lines: LedgerLine[] } {
  const turns: Turn[] = []
  const lines: LedgerLine[] = []
  for (let i = 0; i < k; i++) {
    const t = turn(D(day, hour, i), `change the footer text ${hour} ${i}`, { sessionId: `g${hour}-${i}` })
    turns.push(t)
    lines.push(line(t, [], choice(i)))
    if (i < fix) turns.push(turn(D(day, hour, i) + 20_000, 'no that is wrong', { sessionId: `g${hour}-${i}`, fixup: true }))
  }
  return { turns, lines }
}

test('guards and ?? are compared, not tested; ?? is never paused', () => {
  const took = asked(20, 10, 3, 9, () => ({ guard: { id: 'paste', choice: 'trim' } }))
  const anyway = asked(10, 5, 3, 13, () => ({ guard: { id: 'paste', choice: 'send' } }))
  const better = asked(20, 10, 4, 9, () => ({ review: 'better' }))
  const mine = asked(10, 5, 4, 13, () => ({ review: 'mine' }))
  const all = [took, anyway, better, mine]
  const b = board({}, { turns: all.flatMap(x => x.turns), lines: all.flatMap(x => x.lines), now: D(5) })
  expect(b['guard:paste']).toMatchObject({ how: 'compared', shown: 30, taken: 20, held: 10, cmp: cmp(20, 10, 10, 5), verdict: 'no-effect', pausedUntil: '2027-01-04' })
  expect(b['review:??']).toMatchObject({ how: 'compared', shown: 30, verdict: 'no-effect' })
  expect(b['review:??']!.pausedUntil).toBeUndefined()
  expect(brainFlags({ teaching: b, skills: emptySkills() } as Profile, '2026-12-10')).toMatchObject({ guards: ['paste'], ideas: [], hints: [] })
})

test('an idea\'s outcome is the next prompt of its session within 30 minutes', () => {
  const a = turn(D(6, 10, 5), 'add a footer', { sessionId: 'i1' }), af = turn(D(6, 10, 6), 'not like that', { sessionId: 'i1', fixup: true })
  const late = turn(D(6, 11, 0), 'add a header', { sessionId: 'i2' })
  const ideas: IdeaEvent[] = [{ at: D(6, 10), sid: 'i1', idea: 'clear', shown: true }, { at: D(6, 10), sid: 'i2', idea: 'clear', shown: false }]
  const b = board({}, { turns: [a, af, late], ideas, now: D(7) })
  expect(b['idea:clear']).toMatchObject({ how: 'tested', shown: 1, held: 1, cmp: cmp(1, 1, 0, 0), verdict: 'too-early' })
})

test('brain flags: paused items by family and formed habits; a pause ends on its date', () => {
  const p = { skills: { ...emptySkills(), done: { state: 'habit' }, where: { state: 'slipped' } }, teaching: {
    'idea:clear': { how: 'tested', shown: 0, taken: 0, held: 0, cmp: cmp(0, 0, 0, 0), verdict: 'no-effect', pausedUntil: '2026-12-30', retryFrom: '2026-12-30' },
  } } as unknown as Profile
  expect(brainFlags(p, '2026-12-29')).toEqual({ hints: [], ideas: ['clear'], guards: [], habits: ['done'] })
  expect(brainFlags(p, '2026-12-30').ideas).toEqual([])
})

// ---- Task 4: what to teach next, the 2-week habit test, the whole update
// A code prompt fact (relevant to done, where, scope).
const fact = (at: number, own: string[], firstTry = true): Fact => ({ at, day: new Date(at).toISOString().slice(0, 10), sid: 's', task: 'code', own, firstTry })

test('next: the costliest missing habit first; habits and muted skills left out; no cost, no lesson', () => {
  const facts: Fact[] = []
  // done: written 8 times (all first try), missing 10 (half first try) → a big gap.
  for (let i = 0; i < 8; i++) facts.push(fact(D(1, 9, i), ['done', 'where']))
  for (let i = 0; i < 10; i++) facts.push(fact(D(2, 9, i), ['where'], i % 2 === 0))
  // where: written 18 times, never missing; scope: never written, too little to compare.
  const skills = emptySkills()
  expect(rankNext(skills, facts, [])).toEqual(['done', 'scope'])
  expect(rankNext({ ...skills, done: { state: 'habit' } }, facts, [])).toEqual(['scope'])
  expect(rankNext(skills, facts, ['done'])).toEqual(['scope'])
  expect(rankNext(skills, [], [])).toEqual([])
})

test('2-week test: starts with a frozen baseline, ends on day 14 exactly, and says worked / no change / too few', () => {
  const base = Array.from({ length: 10 }, (_, i) => fact(D(1, 9, i), i < 2 ? ['done'] : []))
  const started = updateTest(undefined, [], base, ['done'], D(10))
  expect(started.test).toEqual({ habit: 'done', startedAt: '2026-12-10', endsAt: '2026-12-24', baseline: { n: 10, rate: 0.2 } })
  // Too few prompts in the last 14 days: no test yet.
  expect(updateTest(undefined, [], base.slice(0, 7), ['done'], D(10)).test).toBeUndefined()
  const during = [...base, ...Array.from({ length: 9 }, (_, i) => fact(D(12, 9, i), i < 6 ? ['done'] : []))]
  const mid = updateTest(started.test, [], during, ['done'], D(23, 23))
  expect(mid.test).toMatchObject({ baseline: { n: 10, rate: 0.2 }, now: { n: 9, rate: 6 / 9 } })
  expect(mid.test!.result).toBeUndefined()
  const end = updateTest(mid.test, [], during, ['scope'], D(24, 8))
  expect(end.test).toBeUndefined()
  expect(end.tests[0]).toMatchObject({ habit: 'done', result: 'worked' })
  const flat = [...base, ...Array.from({ length: 9 }, (_, i) => fact(D(12, 9, i), i < 2 ? ['done'] : []))]
  expect(updateTest(started.test, [], flat, ['done'], D(24, 8)).tests[0]!.result).toBe('no-change')
  expect(updateTest(started.test, [], base, ['done'], D(24, 8)).tests[0]!.result).toBe('too-few')
  // A habit tested in the last 60 days is not tested again at once.
  const after = updateTest(undefined, end.tests, during, ['done'], D(24, 9))
  expect(after.test).toBeUndefined()
})

test('updateProfile on nothing: an empty profile — no test, nothing learned, nothing next', () => {
  const p = updateProfile(null, { turns: [], joined: new Map(), rows: [], ideas: [], muted: [], now: D(22) })
  expect(p).toMatchObject({ version: 1, createdAt: '2026-12-22', updatedAt: '2026-12-22', features: {}, teaching: {}, tests: [], next: [] })
  expect(p.test).toBeUndefined()
  expect(Object.values(p.skills).every(s => s.state === 'unseen')).toBe(true)
})

test('updateProfile: a shown hint introduces its skill; the running test keeps its habit introduced; createdAt kept', () => {
  const prev = updateProfile(null, { turns: [], joined: new Map(), rows: [], ideas: [], muted: [], now: D(1) })
  const p = updateProfile(prev, { turns: [], joined: new Map(), rows: [hrow(D(3), { kind: 'where' })], ideas: [{ at: D(4), sid: 's', idea: 'finish-line', shown: true }], muted: [], now: D(5) })
  expect(p.createdAt).toBe('2026-12-01')
  expect(p.skills.where).toEqual({ state: 'introduced', introducedAt: '2026-12-03' })
  expect(p.skills.done).toEqual({ state: 'introduced', introducedAt: '2026-12-04' })
  const withTest = updateProfile({ ...p, test: { habit: 'scope', startedAt: '2026-12-05', endsAt: '2026-12-19', baseline: { n: 9, rate: 0.1 } } as HabitTest }, { turns: [], joined: new Map(), rows: [], ideas: [], muted: [], now: D(6) })
  expect(withTest.skills.scope).toEqual({ state: 'introduced', introducedAt: '2026-12-05' })
  expect(withTest.test?.habit).toBe('scope')
})
