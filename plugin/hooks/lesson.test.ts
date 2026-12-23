// 4d: /coach me picks one lesson — by what it costs this person, at their
// step, never what is already a habit — and words it plainly. Synthetic only.
import { expect, test } from 'claude-code/testing'
import { ITEMS, updateLadder, type ItemId, type Ladder } from './lib/ladder'
import { choose, costFor, lessonsFor, lessonStep, type LessonEvent } from './lib/lesson'
import { emptySkills, scoreboard, type Profile } from './lib/profile'
import type { Turn } from './lib/types'

const DAY = 86_400_000
const D = (day: number, h = 10) => new Date(2026, 11, day, h, 0).getTime()
const NOW = D(28)
let n = 0
const turn = (day: number, more: Partial<Turn> = {}): Turn =>
  ({ id: `k${n++}`, sessionId: `ks${n}`, project: 'p', ts: new Date(D(day, 9 + (n % 8))).toISOString(), excerpt: `look at this thing ${n}`, promptChars: 20, ctxAtSend: 20_000, tokens: 1000, toolCalls: 0, agents: 0, kind: 'chat', files: [], interrupted: false, fixup: false, model: 'opus', tools: [], ...more })
const many = (k: number, more: Partial<Turn>) => Array.from({ length: k }, (_, i) => turn(1 + (i % 25), more))

type P = Pick<Profile, 'ladder' | 'teaching' | 'skills' | 'next'>
const profileOf = (turns: Turn[], more: Partial<P> = {}): P => {
  const skills = more.skills ?? emptySkills()
  return { skills, teaching: {}, next: [], ladder: updateLadder(undefined, turns, skills, NOW), ...more }
}
const ids = (turns: Turn[], p: P, ev: LessonEvent[] = [], muted: string[] = []) => lessonsFor(p, turns, ev, muted, NOW).map(l => l.id)
const BLAME = /\b(mistakes?|bad|wrong|fail(ed|s|ure)?|never|you didn'?t|stupid|lazy)\b/i

test('4d: what it costs them, in their own numbers; nothing to say without the data', () => {
  expect(costFor('subagents', many(12, { kind: 'research', toolCalls: 20 }))).toEqual({ n: 12, say: 'You searched through many files in your main chat 12 times in the last 30 days.' })
  expect(costFor('background', many(9, { tools: ['Bash', 'Bash:test'] }))?.n).toBe(9)
  expect(costFor('plan-mode', many(8, { files: ['a', 'b', 'c', 'd'] }))?.say).toBe('You made 8 big changes in the last 30 days (4 or more files at once).')
  expect(costFor('clear', many(10, { ctxAtSend: 150_000 }))?.n).toBe(10)
  expect(costFor('screenshots', many(8, { kind: 'ui' }))?.say).toBe('You asked for 8 screen changes in the last 30 days without a picture.')
  const same = Array.from({ length: 3 }, () => turn(2, { excerpt: 'please read the whole design doc and update every screen to match the new spacing rules' }))
  expect(costFor('skills', same)).toEqual({ n: 3, say: 'You sent the same long prompt in 3 different chats.' })
  // Too few to say: null (the lesson can still come, without a number).
  expect(costFor('subagents', many(3, { kind: 'research', toolCalls: 20 }))).toBe(null)
  // A searched with a helper does not count.
  expect(costFor('subagents', many(12, { kind: 'research', toolCalls: 20, agents: 1 }))).toBe(null)
  // What the coach has no numbers for.
  for (const id of ['mcp', 'hooks', 'headless', 'worktrees', 'schedule', 'claude-md'] as ItemId[]) expect(costFor(id, many(20, {}))).toBe(null)
})

test('4d: the lesson that costs them most comes first; ties go to the lower step', () => {
  const t = [...many(12, { kind: 'research', toolCalls: 20 }), ...many(9, { ctxAtSend: 150_000 })]
  // Step 3 (helpers): wide searches (12) before long chats (9).
  const p = profileOf([...t, ...many(4, { tools: ['Agent'] }).map((x, i) => ({ ...x, ts: new Date(D(20 + i)).toISOString(), kind: 'feature' as const }))])
  expect(p.ladder!.step.n).toBe(3)
  // Helpers are a habit (4 days): not taught; long chats come first.
  const got = ids(t, p)
  expect(got[0]).toBe('clear')
  expect(got).not.toContain('subagents')
})

test('4d: never a habit; level at most one step above theirs', () => {
  const p = profileOf([])
  // Step 1: lessons at steps 1–2 only.
  const got = lessonsFor(p, [], [], [], NOW)
  expect(got.length).toBeGreaterThan(0)
  expect(got.every(l => ITEMS[l.id].level <= 2)).toBe(true)
  // A clear-asks habit is not taught.
  const sk = { ...emptySkills(), done: { state: 'habit' as const, habitAt: '2026-12-01' } }
  expect(ids([], profileOf([], { skills: sk }))).not.toContain('done-when')
})

test('4d: the clear-asks lessons follow what the brain says is next', () => {
  // The brain knows "done" costs them; "where" does not (always written or no gap).
  const p = profileOf([], { next: ['done'] })
  const got = ids(many(10, {}), p)
  expect(got).toContain('done-when')
  expect(got).not.toContain('at-files')
  expect(got).not.toContain('specific')
  // With too little data to tell, a habit not yet tried can come.
  expect(ids([], profileOf([]))).toContain('done-when')
})

test('4d: not again within 14 days; at most twice while unseen; once for one the coach cannot see', () => {
  const p = profileOf([], { ladder: { ...updateLadder(undefined, [], emptySkills(), NOW), step: { n: 4, why: 'x' } } })
  const shown = (item: ItemId, day: number): LessonEvent => ({ at: D(day), sid: 's', item, shown: true })
  expect(ids([], p)).toContain('clear')
  expect(ids([], p, [shown('clear', 20)])).not.toContain('clear')
  expect(ids([], p, [shown('clear', 1)])).toContain('clear')
  // Shown twice while still not seen in their chats: it rests.
  expect(ids([], p, [shown('clear', 1), shown('clear', 10)])).not.toContain('clear')
  // A held-back one rests 14 days too, but does not count as shown.
  expect(ids([], p, [{ at: D(20), sid: 's', item: 'clear', shown: false }])).not.toContain('clear')
  expect(ids([], p, [{ at: D(1), sid: 's', item: 'clear', shown: false }, shown('clear', 10)])).toContain('clear')
  // Hooks (the coach can't see them): once only.
  expect(ids([], p)).toContain('hooks')
  expect(ids([], p, [shown('hooks', 1)])).not.toContain('hooks')
})

test('4d: too easy moves lessons up and skips easier ones; too hard moves them down and rests that lesson', () => {
  const vote = (item: ItemId, v: 1 | -1, day = 20): LessonEvent => ({ at: D(day), item, vote: v })
  expect(lessonStep(1, [], NOW)).toBe(1)
  expect(lessonStep(1, [vote('clear', 1), vote('compact', 1), vote('rewind', 1)], NOW)).toBe(3)
  expect(lessonStep(3, [vote('subagents', -1)], NOW)).toBe(2)
  // Old votes (over 90 days) no longer count.
  expect(lessonStep(1, [{ at: NOW - 100 * DAY, item: 'clear', vote: 1 }], NOW)).toBe(1)
  const p = profileOf([])
  const up = lessonsFor(p, [], [vote('clear', 1)], [], NOW)
  // Step 1 + 1: lessons at 2–3; clear (too easy) never again.
  expect(up.every(l => ITEMS[l.id].level >= 2 && ITEMS[l.id].level <= 3)).toBe(true)
  expect(up.map(l => l.id)).not.toContain('clear')
  const p3 = profileOf([], { ladder: { ...updateLadder(undefined, [], emptySkills(), NOW), step: { n: 3, why: 'x' } } })
  const down = lessonsFor(p3, [], [vote('worktrees', -1)], [], NOW)
  expect(down.every(l => ITEMS[l.id].level <= 3)).toBe(true)
  expect(down.map(l => l.id)).not.toContain('worktrees')
})

test('4d: a muted tip is skipped; a legacy per-lesson pause no longer hides a lesson', () => {
  const p = profileOf([])
  expect(ids([], p, [], ['clear'])).not.toContain('clear')
  expect(ids([], p, [], ['finish-line'])).not.toContain('done-when')
  const paused = { ...p, teaching: { 'lesson:compact': { how: 'tested' as const, shown: 20, taken: 0, held: 8, cmp: { n1: 20, f1: 10, n2: 8, f2: 4 }, verdict: 'no-effect' as const, pausedUntil: '2027-01-20', retryFrom: '2027-01-20' } } }
  expect(ids([], paused)).toContain('compact')
})

test('final I1: a held-back lesson rests 14 days like a shown one, so the next /coach me moves on', () => {
  const p = profileOf([])
  const first = ids([], p)[0]!
  expect(ids([], p, [{ at: NOW - DAY, sid: 's', item: first, shown: false }])).not.toContain(first)
  expect(ids([], p, [{ at: NOW - 15 * DAY, sid: 's', item: first, shown: false }])).toContain(first)
})

test('4d: 3–6 plain lines: a title with its meaning, why for you, how to start, a learn-more link, the step', () => {
  const t = many(12, { kind: 'research', toolCalls: 20 })
  const p = profileOf([], { ladder: { ...updateLadder(undefined, [], emptySkills(), NOW), step: { n: 2, why: 'x' } } })
  const l = lessonsFor(p, t, [], [], NOW).find(x => x.id === 'subagents')!
  expect(l.title).toBe('Subagents: helpers that search')
  expect(l.lines[0]).toBe('You searched through many files in your main chat 12 times in the last 30 days. A helper searches in its own space and sends back a short answer, so your chat stays small.')
  expect(l.lines[1]!.startsWith('Try it: ')).toBe(true)
  expect(l.lines[2]).toBe('Learn more: code.claude.com/docs/en/sub-agents')
  expect(l.lines[3]).toBe('Step 3 of 5: Helpers (share the work)')
  expect(l.link).toBe('https://code.claude.com/docs/en/sub-agents')
  // Every lesson, with or without numbers.
  const all = lessonsFor(profileOf([], { next: ['done', 'where', 'error'], ladder: { ...updateLadder(undefined, [], emptySkills(), NOW), step: { n: 5, why: 'x' } } }), [], [], [], NOW)
  expect(all.length).toBe(Object.keys(ITEMS).length)
  for (const x of all) {
    expect(x.lines.length + 1 >= 3 && x.lines.length + 1 <= 6).toBe(true)
    expect(x.title).toContain(ITEMS[x.id].meaning)
    for (const s of [x.title, ...x.lines]) {
      expect(s).not.toMatch(BLAME)
      expect(s).not.toMatch(/undefined|NaN|null/)
    }
    expect(x.link.startsWith('https://code.claude.com/docs/en/')).toBe(true)
  }
})

test('4d: held back: the next lesson is shown instead; with only one, it is shown', () => {
  const a = { id: 'clear' } as never, b = { id: 'compact' } as never
  expect(choose([a, b], () => true)).toEqual({ show: b, held: a })
  expect(choose([a, b], () => false)).toEqual({ show: a })
  expect(choose([a], () => true)).toEqual({ show: a })
  expect(choose([], () => true)).toEqual({})
})

test('final I1: lessons are scored pooled as lesson:all — tried within 14 days (from the ladder dates too), shown vs held back', () => {
  const ev: LessonEvent[] = []
  // 20 shown (compact, a different person-week each), 8 held back (clear). No kept turns at all:
  // the outcome comes from the ladder's saved dates.
  for (let i = 0; i < 20; i++) ev.push({ at: D(1) - (i + 20) * DAY, sid: `a${i}`, item: 'compact', shown: true })
  for (let i = 0; i < 8; i++) ev.push({ at: D(1) - (i + 20) * DAY, sid: `b${i}`, item: 'clear', shown: false })
  const ladder = updateLadder(undefined, [], emptySkills(), NOW)
  // compact first tried 5 days after the earliest show: inside the 14 days of the 6 earliest shows.
  const firstShow = Math.min(...ev.map(e => e.at))
  ladder.items.compact = { state: 'tried', triedAt: new Date(firstShow + 5 * DAY).toISOString().slice(0, 10), days: 1 }
  const s = scoreboard({ 'lesson:clear': { how: 'tested', shown: 1, taken: 0, held: 0, cmp: { n1: 0, f1: 0, n2: 0, f2: 0 }, verdict: 'too-early' } }, { rows: [], ideas: [], turns: [], joined: new Map(), now: NOW, lessons: ev, ladder })
  expect(s['lesson:all']).toMatchObject({ how: 'tested', shown: 20, held: 8, cmp: { n1: 20, f1: 14, n2: 8, f2: 8 } })
  expect(s['lesson:all']!.verdict).not.toBe('too-early')
  // The old per-lesson items are gone.
  expect(Object.keys(s).filter(k => k.startsWith('lesson:'))).toEqual(['lesson:all'])
  // Help the person asks for is never paused.
  expect(s['lesson:all']!.pausedUntil).toBeUndefined()
  // Still inside its 14 days and not tried: no outcome yet.
  const early = scoreboard({}, { rows: [], ideas: [], turns: [], joined: new Map(), now: D(5), lessons: [{ at: D(1), sid: 'x', item: 'rewind', shown: true }] })
  expect(early['lesson:all']!.cmp.n1).toBe(0)
  // Tried in kept turns within 14 days: used.
  const t = scoreboard({}, { rows: [], ideas: [], turns: [turn(3, { marks: ['/compact'] })], joined: new Map(), now: NOW, lessons: [{ at: D(1), sid: 'x', item: 'compact', shown: true }] })
  expect(t['lesson:all']!.cmp).toEqual({ n1: 1, f1: 0, n2: 0, f2: 0 })
  // Votes are not shows.
  const v = scoreboard({}, { rows: [], ideas: [], turns: [], joined: new Map(), now: D(5), lessons: [{ at: D(1), item: 'rewind', vote: 1 }] })
  expect(v['lesson:all']).toBeUndefined()
})

test('4d: a profile with no ladder yet (before the first update) still gets lessons at step 1', () => {
  const p: P = { skills: emptySkills(), teaching: {}, next: [] }
  const got = lessonsFor(p, [], [], [], NOW)
  expect(got.length).toBeGreaterThan(0)
  expect(got.every(l => ITEMS[l.id].level <= 2)).toBe(true)
  void ({} as Ladder)
})

test('4d review: a command keeps its own spelling in the title; the timer example is quoted', () => {
  const all = lessonsFor(profileOf([], { next: ['done', 'where', 'error'], ladder: { ...updateLadder(undefined, [], emptySkills(), NOW), step: { n: 5, why: 'x' } } }), [], [], [], NOW)
  expect(all.find(l => l.id === 'headless')!.title).toBe('claude -p: run from a script')
  expect(all.find(l => l.id === 'clear')!.title).toBe('/clear: start a fresh chat')
  expect(all.find(l => l.id === 'schedule')!.lines[1]).toBe('Try it: type “/loop 10m check the build” to check it every 10 minutes.')
})

test('final UX: a lesson says the time it counts over, not "lately"', () => {
  expect(costFor('plan-mode', many(8, { files: ['a', 'b', 'c', 'd'] }))?.say).toBe('You made 8 big changes in the last 30 days (4 or more files at once).')
  expect(costFor('subagents', many(12, { kind: 'research', toolCalls: 20 }), 14)?.say).toBe('You searched through many files in your main chat 12 times in the last 14 days.')
  for (const id of Object.keys(ITEMS) as ItemId[]) expect(costFor(id, many(20, { kind: 'ui', ctxAtSend: 160_000, files: ['a', 'b', 'c', 'd'], tools: ['Bash:test'] }))?.say ?? '').not.toContain('lately')
})

// 5a: I know this / Not for me never move the step; known never comes back, not-for-me rests 30 days.
test('5a: said events never move the step', () => {
  const ev: LessonEvent[] = [{ at: 1, item: 'subagents', said: 'known' }, { at: 2, item: 'clear', said: 'not-for-me' }]
  expect(lessonStep(3, ev, 10)).toBe(3)
})

test('5a: I know this never shows that lesson again; Not for me rests it 30 days; neither moves the rest', () => {
  const p = profileOf([])
  const base = ids([], p)
  expect(base).toContain('clear')
  const known = ids([], p, [{ at: D(1), item: 'clear', said: 'known' }])
  expect(known).not.toContain('clear')
  expect(known).toEqual(base.filter(x => x !== 'clear'))
  expect(ids([], p, [{ at: D(20), item: 'clear', said: 'not-for-me' }])).not.toContain('clear')
  expect(ids([], p, [{ at: NOW - 31 * DAY, item: 'clear', said: 'not-for-me' }])).toContain('clear')
})
