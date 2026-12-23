// Plan 4b: the coach's brain. A per-person profile kept in profile.json in the
// data folder (numbers, ids and dates only — never prompt words): where each
// habit stands (introduced → tried → habit, or slipped), which features they
// use, how each kind of help has done for them (the teaching scoreboard), the
// current 2-week habit test, and what to teach next. Rules and statistics
// only; no model. Pure: the engine side is ui/brain.tsx.
import { CHECKLIST, taskTypeOf, type TaskType } from './hints/tasks'
import { dayOf, type LedgerLine } from './ledger'
import { ITEMS, updateLadder, usedOn, type Ladder } from './ladder'
import type { LessonEvent } from './lesson'
import { followedByFixup } from './stats'
import type { Turn } from './types'

const DAY = 86_400_000

// ---- Skills: the habits the coach teaches, which the page can name plainly.
export const SKILLS = ['done', 'where', 'error', 'scope'] as const
export type SkillId = (typeof SKILLS)[number]
export type SkillState = 'unseen' | 'introduced' | 'tried' | 'habit' | 'slipped'
// Dates are local days (YYYY-MM-DD). `before`: already there when the coach
// first looked, so never counted as learned with it.
export type Skill = { state: SkillState; introducedAt?: string; triedAt?: string; habitAt?: string; slippedAt?: string; before?: true }
export type Skills = Record<SkillId, Skill>

// ---- Features (only tool names already seen in stored turns).
export const FEATURES = {
  subagents: (tools: readonly string[]) => tools.includes('Agent') || tools.includes('Task'),
  background: (tools: readonly string[]) => tools.includes('Bash:bg'),
  'plan-mode': (tools: readonly string[]) => tools.includes('ExitPlanMode'),
  tests: (tools: readonly string[]) => tools.includes('Bash:test'),
} as const
export type FeatureId = keyof typeof FEATURES
export type Feature = { firstUsed: string; uses30d: number; before?: true }

// ---- The teaching scoreboard (Task 3) and the 2-week test (Task 4).
export type Verdict = 'works' | 'no-effect' | 'too-early'
// n1/f1: the helped side with a known outcome / how many needed asking again;
// n2/f2: held back (tested) or the other choice (compared).
export type Score = { how: 'tested' | 'compared'; shown: number; taken: number; held: number; cmp: { n1: number; f1: number; n2: number; f2: number }; verdict: Verdict; pausedUntil?: string; retryFrom?: string; final?: true }
export type HabitTest = { habit: SkillId; startedAt: string; endsAt: string; baseline: { n: number; rate: number }; now?: { n: number; rate: number }; result?: 'worked' | 'no-change' | 'too-few' }
export type CheckStatus = { at: string; status: 'green' | 'amber' | 'red'; problems: { id: string; status: 'amber' | 'red'; say: string }[] }

export type Profile = {
  version: 1
  createdAt: string
  updatedAt: string
  skills: Skills
  features: Partial<Record<FeatureId, Feature>>
  teaching: Record<string, Score>
  test?: HabitTest
  tests: HabitTest[]
  next: SkillId[]
  checkup?: CheckStatus
  // 4d: the pro ladder (lib/ladder): each item unseen → tried → habit with
  // dates, and the person's step with its reason. Absent before 4d.
  ladder?: Ladder
}

export const emptySkills = (): Skills => ({ done: { state: 'unseen' }, where: { state: 'unseen' }, error: { state: 'unseen' }, scope: { state: 'unseen' } })

// Empty: none yet (a new person). Anything that is not a profile: broken.
export function parseProfile(text: string): Profile | null | 'broken' {
  if (text.trim() === '') return null
  try {
    const v = JSON.parse(text) as Profile
    if (v && typeof v === 'object' && !Array.isArray(v) && v.skills && typeof v.skills === 'object' && typeof v.createdAt === 'string') {
      const { ladder, ...rest } = v
      const okLadder = ladder && typeof ladder === 'object' && ladder.items && typeof ladder.items === 'object' && ladder.step && typeof ladder.step.n === 'number'
      return { ...rest, skills: { ...emptySkills(), ...v.skills }, features: v.features ?? {}, teaching: v.teaching ?? {}, tests: Array.isArray(v.tests) ? v.tests : [], next: Array.isArray(v.next) ? v.next : [], ...(okLadder ? { ladder } : {}) }
    }
  } catch {
    // broken
  }
  return 'broken'
}

// ---- Facts: one per ask still kept, in time order.
// `own`: the habits the person wrote themselves (null: no full ledger line).
export type Fact = { at: number; day: string; sid: string; task: TaskType; own: string[] | null; firstTry: boolean }

export function factsOf(turns: readonly Turn[], joined: ReadonlyMap<string, LedgerLine>): Fact[] {
  const all = [...turns]
  return all
    .filter(t => !t.fixup)
    .map(t => {
      const l = joined.get(t.id)
      const at = Date.parse(t.ts)
      return { at, day: dayOf(at), sid: t.sessionId, task: taskTypeOf(t.excerpt, t.excerpt.trim().endsWith('?')), own: l && !l.partial ? l.habits : null, firstTry: !followedByFixup(t, all) }
    })
    .sort((a, b) => a.at - b.at)
}

// A prompt a habit matters for: its task's checklist has it.
export const relevant = (skill: SkillId, f: Fact): boolean => (CHECKLIST[f.task] as readonly string[]).includes(skill)

const HABIT_OF = 5
const HABIT_MIN = 4
const SLIP_SHARE = 0.4
const SLIP_MIN = 5
const minDay = (a: string | undefined, b: string | undefined): string | undefined => (a === undefined ? b : b === undefined ? a : a < b ? a : b)

// Where each skill stands now. `taught`: days the coach showed help for it.
// A habit: written by them in 4 of their last 5 relevant prompts (the hints'
// rule, kept over time); slipped: under 40% over the last 7 days (5+ prompts).
export function updateSkills(prev: Skills | undefined, facts: readonly Fact[], taught: readonly { skill: SkillId; day: string }[], now: number): Skills {
  const today = dayOf(now)
  const weekFrom = now - 7 * DAY
  const out = emptySkills()
  for (const id of SKILLS) {
    const was: Skill = prev?.[id] ?? { state: 'unseen' }
    const rel = facts.filter(f => f.own !== null && relevant(id, f))
    const has = (f: Fact) => f.own!.includes(id)
    const introducedAt = minDay(was.introducedAt, taught.filter(x => x.skill === id).map(x => x.day).sort()[0])
    const triedAt = minDay(was.triedAt, rel.find(has)?.day)
    const last = rel.slice(-HABIT_OF)
    const formed = last.length === HABIT_OF && last.filter(has).length >= HABIT_MIN
    const week = rel.filter(f => f.at >= weekFrom)
    const low = week.length >= SLIP_MIN && week.filter(has).length / week.length < SLIP_SHARE
    let state: SkillState
    let habitAt = was.habitAt
    let slippedAt = was.slippedAt
    if (formed) {
      state = 'habit'
      habitAt ??= today
    } else if (was.state === 'habit' || was.state === 'slipped') {
      state = low ? 'slipped' : was.state
      if (state === 'slipped' && was.state === 'habit') slippedAt = today
    } else state = triedAt ? 'tried' : introducedAt ? 'introduced' : 'unseen'
    const s: Skill = { state }
    if (introducedAt) s.introducedAt = introducedAt
    if (triedAt) s.triedAt = triedAt
    if (habitAt) s.habitAt = habitAt
    if (slippedAt) s.slippedAt = slippedAt
    if (prev ? was.before : state === 'tried' || state === 'habit') s.before = true
    out[id] = s
  }
  return out
}

// First use never moves later; uses counted over the last 30 days.
export function updateFeatures(prev: Profile['features'] | undefined, turns: readonly Turn[], now: number): Profile['features'] {
  const out: Profile['features'] = {}
  const since = now - 30 * DAY
  for (const id of Object.keys(FEATURES) as FeatureId[]) {
    const used = turns.filter(t => t.tools && FEATURES[id](t.tools)).map(t => Date.parse(t.ts)).sort((a, b) => a - b)
    const was = prev?.[id]
    if (!used.length && !was) continue
    const firstUsed = minDay(was?.firstUsed, used.length ? dayOf(used[0]!) : undefined)!
    const f: Feature = { firstUsed, uses30d: used.filter(at => at >= since).length }
    if (prev ? was?.before : true) f.before = true
    out[id] = f
  }
  return out
}

// ---- The teaching scoreboard: every kind of help, tested (held back) or
// compared (the person's other choice), with a verdict; what makes no
// difference is paused 30 days, retried once, then stopped for good.
export type IdeaEvent = { at: number; sid: string; idea: string; shown: boolean }
type Ev = { item: string; at: number; side: 1 | 2 | 0; taken: boolean; fix: boolean | undefined }

const MIN_SHOWN = 20
const MIN_SIDE = 8
const CLEAR_DROP = 0.8
const PAUSE_DAYS = 30
const IDEA_JOIN_MS = 30 * 60_000
// A guard helped only when its advice was taken (4a final review I3).
const TOOK = new Set(['edit', 'compact', 'fresh', 'trim', 'file', 'sonnet', 'stop'])
const HINT_KINDS = new Set(['error', 'pointer', 'steps', 'fresh', 'retry', 'where', 'done', 'plan', 'shape', 'ask', 'best', 'checklist'])
// Help the person asks for is scored, never paused.
const NEVER_PAUSED = new Set(['review:??', 'lesson:all'])

export function verdictOf(s: Pick<Score, 'shown' | 'cmp'>): Verdict {
  const { n1, f1, n2, f2 } = s.cmp
  if (s.shown < MIN_SHOWN || n1 < MIN_SIDE || n2 < MIN_SIDE) return 'too-early'
  const helped = f1 / n1
  const other = f2 / n2
  return other > 0 && helped <= CLEAR_DROP * other ? 'works' : 'no-effect'
}

export const addDays = (day: string, n: number): string => dayOf(new Date(`${day}T12:00:00`).getTime() + n * DAY)
const startOf = (day: string): number => new Date(`${day}T00:00:00`).getTime()

// 4d: a lesson worked when its item was used within 14 days after it (shown
// or held back alike); known once 14 days passed or it was used. Scored
// pooled, as one item (final review I1): one person sees each lesson only a
// few times, too few for a verdict per lesson. Used: the ladder's saved
// first-try or habit day falls in the 14 days, or a kept turn used it then —
// so the whole 90-day lesson log counts, not only the kept turns. In the
// scoreboard's "asked again" slot: not used.
export const LESSONS_ITEM = 'lesson:all'
const LESSON_DAYS = 14
function lessonEvents(lessons: readonly LessonEvent[], turns: readonly Turn[], joined: ReadonlyMap<string, LedgerLine>, ladder: Ladder | undefined, now: number): Ev[] {
  const out: Ev[] = []
  const shows = lessons.filter((e): e is Extract<LessonEvent, { shown: boolean }> => 'shown' in e)
  if (!shows.length) return out
  const facts = factsOf(turns, joined)
  const days = new Map<string, string[]>()
  const daysOf = (item: keyof typeof ITEMS): string[] => {
    if (!days.has(item)) {
      const skill = ITEMS[item]?.skill
      const kept = skill ? facts.filter(f => f.own?.includes(skill)).map(f => f.day) : [...usedOn(item, turns)]
      const saved = [ladder?.items[item]?.triedAt, ladder?.items[item]?.habitAt].filter((d): d is string => !!d)
      days.set(item, [...kept, ...saved])
    }
    return days.get(item)!
  }
  for (const e of shows) {
    if (!ITEMS[e.item]) continue
    const from = dayOf(e.at), to = addDays(from, LESSON_DAYS)
    const used = daysOf(e.item).some(d => d >= from && d <= to)
    const fix = used ? false : now >= e.at + LESSON_DAYS * DAY ? true : undefined
    out.push({ item: LESSONS_ITEM, at: e.at, side: e.shown ? 1 : 2, taken: false, fix })
  }
  return out
}

type ScoreInput = { rows: readonly HintRowLike[]; ideas: readonly IdeaEvent[]; turns: readonly Turn[]; joined: ReadonlyMap<string, LedgerLine>; lessons?: readonly LessonEvent[]; ladder?: Ladder; now: number }
function events(o: ScoreInput): Ev[] {
  const out: Ev[] = lessonEvents(o.lessons ?? [], o.turns, o.joined, o.ladder, o.now)
  for (const r of o.rows) {
    if (!HINT_KINDS.has(r.kind)) continue
    if (r.shown) out.push({ item: `hint:${r.kind}`, at: r.ts, side: 1, taken: r.outcome === 'accepted' || r.outcome === 'typed', fix: r.fixupAfter })
    else if (r.heldBack) out.push({ item: `hint:${r.kind}`, at: r.ts, side: 2, taken: false, fix: r.fixupAfter })
  }
  const asks = o.turns.filter(t => !t.fixup)
  for (const e of o.ideas) {
    const next = asks
      .filter(t => t.sessionId === e.sid && Date.parse(t.ts) >= e.at && Date.parse(t.ts) - e.at <= IDEA_JOIN_MS)
      .sort((a, b) => Date.parse(a.ts) - Date.parse(b.ts))[0]
    out.push({ item: `idea:${e.idea}`, at: e.at, side: e.shown ? 1 : 2, taken: false, fix: next ? followedByFixup(next, o.turns as Turn[]) : undefined })
  }
  for (const t of asks) {
    const l = o.joined.get(t.id)
    if (!l) continue
    const at = Date.parse(t.ts)
    const fix = followedByFixup(t, o.turns as Turn[])
    if (l.guard) {
      const side = TOOK.has(l.guard.choice) ? 1 : l.guard.choice === 'send' ? 2 : 0
      out.push({ item: `guard:${l.guard.id}`, at, side, taken: side === 1, fix })
    }
    if (l.review) {
      const side = l.review === 'better' || l.review === 'edited' ? 1 : l.review === 'mine' ? 2 : 0
      out.push({ item: 'review:??', at, side, taken: side === 1, fix })
    }
  }
  return out
}
// The hint log's rows, as far as the scoreboard reads them.
type HintRowLike = { kind: string; ts: number; shown: boolean; heldBack?: boolean; outcome?: string; fixupAfter?: boolean }

function tally(item: string, evs: readonly Ev[]): Omit<Score, 'verdict'> {
  const s = { how: (item.startsWith('guard:') || item.startsWith('review:') ? 'compared' : 'tested') as Score['how'], shown: 0, taken: 0, held: 0, cmp: { n1: 0, f1: 0, n2: 0, f2: 0 } }
  for (const e of evs) {
    // Tested: a held-back one was never shown. Compared: every one was shown.
    if (e.side === 2) s.held++
    if (e.side !== 2 || s.how === 'compared') s.shown++
    if (e.taken) s.taken++
    if (e.fix === undefined || e.side === 0) continue
    if (e.side === 1) { s.cmp.n1++; if (e.fix) s.cmp.f1++ } else { s.cmp.n2++; if (e.fix) s.cmp.f2++ }
  }
  return s
}

export const isPaused = (s: Score | undefined, today: string): boolean => !!s && (!!s.final || (s.pausedUntil !== undefined && today < s.pausedUntil))

export function scoreboard(prev: Readonly<Record<string, Score>>, o: ScoreInput): Record<string, Score> {
  const today = dayOf(o.now)
  const evs = events(o)
  // The old per-lesson items (before lessons were pooled) are dropped.
  const items = new Set([...Object.keys(prev).filter(k => !k.startsWith('lesson:') || k === LESSONS_ITEM), ...evs.map(e => e.item)])
  const out: Record<string, Score> = {}
  for (const item of items) {
    const was = prev[item]
    // Paused, or stopped for good: left as it was (its evidence stays readable).
    if (was && isPaused(was, today)) { out[item] = was; continue }
    const from = was?.retryFrom ? startOf(was.retryFrom) : -Infinity
    const t = tally(item, evs.filter(e => e.item === item && e.at >= from))
    const s: Score = { ...t, verdict: verdictOf(t) }
    if (was?.retryFrom) {
      s.retryFrom = was.retryFrom
      if (was.pausedUntil) s.pausedUntil = was.pausedUntil
    }
    if (s.verdict === 'no-effect' && !NEVER_PAUSED.has(item)) {
      if (was?.retryFrom) s.final = true
      else {
        s.pausedUntil = addDays(today, PAUSE_DAYS)
        s.retryFrom = s.pausedUntil
      }
    }
    out[item] = s
  }
  return out
}

// What the live paths need, kept small in the store: paused items by family
// and the habits formed (help fades for them until they slip).
export type BrainFlags = { hints: string[]; ideas: string[]; guards: string[]; habits: SkillId[] }
export function brainFlags(p: Pick<Profile, 'teaching' | 'skills'>, today: string): BrainFlags {
  const f: BrainFlags = { hints: [], ideas: [], guards: [], habits: [] }
  for (const [item, s] of Object.entries(p.teaching ?? {})) {
    if (!isPaused(s, today)) continue
    const [fam, id] = [item.slice(0, item.indexOf(':')), item.slice(item.indexOf(':') + 1)]
    if (fam === 'hint') f.hints.push(id)
    else if (fam === 'idea') f.ideas.push(id)
    else if (fam === 'guard') f.guards.push(id)
  }
  for (const id of SKILLS) if (p.skills?.[id]?.state === 'habit') f.habits.push(id)
  return f
}

// The playbook ideas that teach a skill: quiet once it is a habit.
export const IDEA_SKILL: Readonly<Record<string, SkillId>> = { 'finish-line': 'done', 'at-files': 'where' }

// ---- What to teach next: ranked by what it costs this person (prompts
// without the habit went right the first time less often), not yet a habit,
// not muted by them. One thing at a time. (Every 4b skill is level 1, so the
// spec's level filter passes all until the ladder of 4d.)
const MIN_N = 8
const PRIOR = 0.1
export function rankNext(skills: Skills, facts: readonly Fact[], mutedSkills: readonly SkillId[]): SkillId[] {
  const rate = (fs: readonly Fact[]) => fs.filter(f => f.firstTry).length / fs.length
  return SKILLS.map(id => {
    if (skills[id].state === 'habit' || mutedSkills.includes(id)) return { id, w: 0 }
    const rel = facts.filter(f => f.own !== null && relevant(id, f))
    const withIt = rel.filter(f => f.own!.includes(id))
    const without = rel.filter(f => !f.own!.includes(id))
    if (withIt.length >= MIN_N && without.length >= MIN_N) return { id, w: Math.max(0, rate(withIt) - rate(without)) * without.length }
    return { id, w: without.length * PRIOR }
  })
    .filter(x => x.w > 0)
    .sort((a, b) => b.w - a.w)
    .map(x => x.id)
}

// ---- The 2-week habit test: one habit at a time; the baseline is the 14
// days before it starts (frozen); after 14 days it worked (a clear rise), made
// no change, or had too few prompts to tell. The coach's main proof.
const TEST_DAYS = 14
const RISE = 0.15
const KEEP_TESTS = 20
const RETEST_DAYS = 60
function shareOf(habit: SkillId, facts: readonly Fact[], from: number, to: number): { n: number; rate: number } {
  const fs = facts.filter(f => f.own !== null && relevant(habit, f) && f.at >= from && f.at < to)
  return { n: fs.length, rate: fs.length ? fs.filter(f => f.own!.includes(habit)).length / fs.length : 0 }
}
export function updateTest(prev: HabitTest | undefined, done: readonly HabitTest[], facts: readonly Fact[], next: readonly SkillId[], now: number): { test?: HabitTest; tests: HabitTest[] } {
  const today = dayOf(now)
  if (prev && !prev.result) {
    const cur = shareOf(prev.habit, facts, startOf(prev.startedAt), startOf(prev.endsAt))
    if (today < prev.endsAt) return { test: { ...prev, now: cur }, tests: [...done] }
    const result: HabitTest['result'] = cur.n < MIN_N ? 'too-few' : cur.rate - prev.baseline.rate >= RISE ? 'worked' : 'no-change'
    // A finished test: the next one starts at a later update, not at once.
    return { tests: [...done, { ...prev, now: cur, result }].slice(-KEEP_TESTS) }
  }
  const recent = new Set(done.filter(t => t.startedAt >= addDays(today, -RETEST_DAYS)).map(t => t.habit))
  const habit = next.find(h => !recent.has(h))
  if (!habit) return { tests: [...done] }
  const baseline = shareOf(habit, facts, now - TEST_DAYS * DAY, now)
  if (baseline.n < MIN_N) return { tests: [...done] }
  return { test: { habit, startedAt: today, endsAt: addDays(today, TEST_DAYS), baseline }, tests: [...done] }
}

// ---- The whole update, at session start after the day cards.
export function updateProfile(prev: Profile | null, o: { turns: readonly Turn[]; joined: ReadonlyMap<string, LedgerLine>; rows: readonly HintRowLike[]; ideas: readonly IdeaEvent[]; lessons?: readonly LessonEvent[]; muted: readonly string[]; now: number }): Profile {
  const today = dayOf(o.now)
  const facts = factsOf(o.turns, o.joined)
  const isSkill = (k: string): k is SkillId => (SKILLS as readonly string[]).includes(k)
  const taught: { skill: SkillId; day: string }[] = [
    ...o.rows.filter(r => r.shown && isSkill(r.kind)).map(r => ({ skill: r.kind as SkillId, day: dayOf(r.ts) })),
    ...o.ideas.filter(e => e.shown && IDEA_SKILL[e.idea]).map(e => ({ skill: IDEA_SKILL[e.idea]!, day: dayOf(e.at) })),
    ...(prev?.test && !prev.test.result ? [{ skill: prev.test.habit, day: prev.test.startedAt }] : []),
  ]
  const skills = updateSkills(prev?.skills, facts, taught, o.now)
  const mutedSkills = o.muted.map(m => IDEA_SKILL[m]).filter((x): x is SkillId => !!x)
  const next = rankNext(skills, facts, mutedSkills)
  const { test, tests } = updateTest(prev?.test, prev?.tests ?? [], facts, next, o.now)
  const ladder = updateLadder(prev?.ladder, o.turns, skills, o.now)
  // A test just started introduces its habit today.
  if (test && skills[test.habit].state === 'unseen') skills[test.habit] = { ...skills[test.habit], state: 'introduced', introducedAt: test.startedAt }
  const p: Profile = {
    version: 1,
    createdAt: prev?.createdAt ?? today,
    updatedAt: today,
    skills,
    features: updateFeatures(prev?.features, o.turns, o.now),
    teaching: scoreboard(prev?.teaching ?? {}, { rows: o.rows, ideas: o.ideas, turns: o.turns, joined: o.joined, ...(o.lessons ? { lessons: o.lessons } : {}), ladder, now: o.now }),
    tests,
    next,
    ladder,
  }
  if (test) p.test = test
  if (prev?.checkup) p.checkup = prev.checkup
  return p
}
