// Plan 4d: the pro ladder — five steps from clear asks to running many jobs
// at once (spec §6.4). Each item is seen only in the person's own chats: the
// names ingest keeps (Turn.tools, Turn.marks), checked on real transcripts
// first (.superpowers/sdd/2026-12-22-yescoach-4d-ladder/detector-study.md);
// the clear-asks items follow the brain's habits (lib/profile skills). What
// the coach cannot see in chats (hooks, headless runs) stays on the path as
// "not seen yet", never as "you don't use it". Pure; lives in the profile.
import { dayOf } from './ledger'
import type { LadderItem } from './library'
import type { SkillId, Skills } from './profile'
import type { Turn } from './types'

export type Level = 1 | 2 | 3 | 4 | 5
export type ItemId = Extract<LadderItem,
  | 'done-when' | 'at-files' | 'specific' | 'screenshots'
  | 'clear' | 'compact' | 'plan-mode' | 'rewind'
  | 'subagents' | 'background' | 'choose-model'
  | 'skills' | 'mcp' | 'claude-md' | 'hooks'
  | 'worktrees' | 'schedule' | 'headless'>

// `name`: the feature as Claude Code calls it; `meaning`: 2–4 plain words.
// `seen`: the coach can see it in chats. `passive`: it can be there without
// the person choosing it (a CLAUDE.md someone else wrote), so it never sets
// their step alone. `skill`: a clear-asks habit the brain already tracks.
export type ItemDef = { level: Level; name: string; meaning: string; seen: boolean; passive?: true; skill?: SkillId }

export const ITEMS: Record<ItemId, ItemDef> = {
  'done-when': { level: 1, name: 'Say what “done” looks like', meaning: 'a clear finish line', seen: true, skill: 'done' },
  'at-files': { level: 1, name: '@ a file', meaning: 'point at the file', seen: true, skill: 'where' },
  specific: { level: 1, name: 'The exact error', meaning: 'paste what you saw', seen: true, skill: 'error' },
  screenshots: { level: 1, name: 'A picture', meaning: 'show, not describe', seen: true },
  clear: { level: 2, name: '/clear', meaning: 'start a fresh chat', seen: true },
  compact: { level: 2, name: '/compact', meaning: 'shrink a long chat', seen: true },
  'plan-mode': { level: 2, name: 'plan mode', meaning: 'plan before changing', seen: true },
  rewind: { level: 2, name: '/rewind', meaning: 'go back a step', seen: true },
  subagents: { level: 3, name: 'subagents', meaning: 'helpers that search', seen: true },
  background: { level: 3, name: 'background runs', meaning: 'keep working meanwhile', seen: true },
  'choose-model': { level: 3, name: 'a model per job', meaning: 'the right size model', seen: true },
  skills: { level: 4, name: 'skills', meaning: 'saved prompts you reuse', seen: true },
  mcp: { level: 4, name: 'MCP', meaning: 'plug in other tools', seen: true },
  'claude-md': { level: 4, name: 'CLAUDE.md', meaning: 'rules Claude always reads', seen: true, passive: true },
  hooks: { level: 4, name: 'hooks', meaning: 'commands that run themselves', seen: false },
  worktrees: { level: 5, name: 'worktrees', meaning: 'jobs side by side', seen: true },
  schedule: { level: 5, name: '/loop and /schedule', meaning: 'run on a timer', seen: true },
  headless: { level: 5, name: 'claude -p', meaning: 'run from a script', seen: false },
}

export const LEVELS: readonly { n: Level; name: string; meaning: string; items: ItemId[] }[] = [
  { n: 1, name: 'Clear prompts', meaning: 'say what you want', items: ['done-when', 'at-files', 'specific', 'screenshots'] },
  { n: 2, name: 'Tidy chats', meaning: 'keep chats small', items: ['clear', 'compact', 'plan-mode', 'rewind'] },
  { n: 3, name: 'Helpers', meaning: 'share the work', items: ['subagents', 'background', 'choose-model'] },
  { n: 4, name: 'Your own tools', meaning: 'make Claude yours', items: ['skills', 'mcp', 'claude-md', 'hooks'] },
  { n: 5, name: 'Running many', meaning: 'many jobs at once', items: ['worktrees', 'schedule', 'headless'] },
]

// ---- Detectors: the days a turn showed the item.
const has = (t: Turn, ...names: string[]) => names.some(n => (t.tools ?? []).includes(n) || (t.marks ?? []).includes(n))
const DETECT: Partial<Record<ItemId, (t: Turn) => boolean>> = {
  screenshots: t => has(t, 'image'),
  clear: t => has(t, '/clear'),
  compact: t => has(t, '/compact'),
  'plan-mode': t => has(t, 'ExitPlanMode', 'plan'),
  rewind: t => has(t, '/rewind'),
  subagents: t => has(t, 'Agent', 'Task'),
  background: t => has(t, 'Bash:bg'),
  skills: t => has(t, 'Skill', '/custom'),
  mcp: t => (t.tools ?? []).some(n => n.startsWith('mcp__')),
  'claude-md': t => has(t, 'claude-md'),
  worktrees: t => has(t, 'worktree', 'EnterWorktree'),
  schedule: t => has(t, '/loop', '/schedule', 'Skill:loop', 'Skill:schedule'),
}
const realModel = (m: string): boolean => m !== '' && !m.startsWith('<')

// A model picked for the job: a helper given its own model, /model, or a chat
// started on another model than the person's usual one.
function modelDays(turns: readonly Turn[]): Set<string> {
  const out = new Set<string>()
  const count = new Map<string, number>()
  for (const t of turns) if (realModel(t.model)) count.set(t.model, (count.get(t.model) ?? 0) + 1)
  const usual = [...count].sort((a, b) => b[1] - a[1])[0]?.[0]
  const firstOf = new Map<string, Turn>()
  for (const t of [...turns].sort((a, b) => a.ts.localeCompare(b.ts))) if (!firstOf.has(t.sessionId)) firstOf.set(t.sessionId, t)
  for (const t of turns) {
    if (has(t, 'Agent:model', 'Task:model', '/model')) out.add(dayOf(Date.parse(t.ts)))
  }
  for (const t of firstOf.values()) if (usual && realModel(t.model) && t.model !== usual) out.add(dayOf(Date.parse(t.ts)))
  return out
}

export function usedOn(id: ItemId, turns: readonly Turn[]): Set<string> {
  if (id === 'choose-model') return modelDays(turns)
  const d = DETECT[id]
  return new Set(d ? turns.filter(d).map(t => dayOf(Date.parse(t.ts))) : [])
}

// ---- State per item, kept in the profile.
export type ItemState = { state: 'unseen' | 'tried' | 'habit'; triedAt?: string; habitAt?: string; days: number }
export type Step = { n: Level; why: string }
export type Ladder = { items: Record<ItemId, ItemState>; step: Step }

// A habit: used on 3 different days (a feature is used when a job needs it,
// so a habit stays one).
export const HABIT_DAYS = 3
const minDay = (a: string | undefined, b: string | undefined): string | undefined => (a === undefined ? b : b === undefined ? a : a < b ? a : b)

function itemState(id: ItemId, was: ItemState | undefined, turns: readonly Turn[], skills: Skills, today: string): ItemState {
  const def = ITEMS[id]
  if (def.skill) {
    const s = skills[def.skill]
    const state: ItemState['state'] = s.state === 'habit' ? 'habit' : s.state === 'tried' || s.state === 'slipped' ? 'tried' : 'unseen'
    return { state, ...(s.triedAt ? { triedAt: s.triedAt } : {}), ...(state === 'habit' && s.habitAt ? { habitAt: s.habitAt } : {}), days: 0 }
  }
  const used = [...usedOn(id, turns)].sort()
  const triedAt = minDay(was?.triedAt, used[0])
  const habit = was?.state === 'habit' || used.length >= HABIT_DAYS
  const habitAt = habit ? minDay(was?.habitAt, used.length >= HABIT_DAYS ? used[HABIT_DAYS - 1] : undefined) ?? today : undefined
  const state: ItemState['state'] = habit ? 'habit' : triedAt ? 'tried' : 'unseen'
  return { state, ...(triedAt ? { triedAt } : {}), ...(habitAt ? { habitAt } : {}), days: used.length }
}

// The clear-asks habits, as the step's reason says them.
const DOING: Partial<Record<ItemId, string>> = {
  'done-when': 'say what “done” looks like',
  'at-files': 'point at the file with @',
  specific: 'paste the exact error',
  screenshots: 'show a picture',
}
const named = (id: ItemId): string => `${ITEMS[id].name} (${ITEMS[id].meaning})`

// The highest step with a habit, or with two things tried; at least 1.
export function stepOf(items: Record<ItemId, ItemState>): Step {
  for (const l of [...LEVELS].reverse()) {
    const ids = l.items.filter(id => !ITEMS[id].passive)
    const habit = ids.filter(id => items[id]?.state === 'habit').sort((a, b) => (items[b]?.days ?? 0) - (items[a]?.days ?? 0))[0]
    if (habit) {
      const d = items[habit]!.days
      const why = DOING[habit] ? `You often ${DOING[habit]}.` : `You use ${named(habit)} often${d > 0 ? `: on ${d} ${d === 1 ? 'day' : 'days'} lately` : ''}.`
      return { n: l.n, why }
    }
    const tried = ids.filter(id => items[id]?.state === 'tried')
    if (tried.length >= 2) return { n: l.n, why: `You tried ${named(tried[0]!)} and ${named(tried[1]!)}.` }
  }
  return { n: 1, why: 'Everyone starts here. As you use more of Claude Code, the coach marks it on your path.' }
}

export function updateLadder(prev: Ladder | undefined, turns: readonly Turn[], skills: Skills, now: number): Ladder {
  const items = {} as Record<ItemId, ItemState>
  for (const id of Object.keys(ITEMS) as ItemId[]) items[id] = itemState(id, prev?.items?.[id], turns, skills, dayOf(now))
  return { items, step: stepOf(items) }
}
