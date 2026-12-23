// Plan 4d: `/coach me` — one lesson at a time, picked by the brain (spec
// §6.4): ranked by what it costs this person (their own numbers), never what
// is already a habit, at most one step above theirs, not muted, not paused by
// the scoreboard. Rules only, no model. Pure; the engine side is ui/lesson.tsx.
import { CHECKLIST, taskTypeOf } from './hints/tasks'
import { habitsIn } from './hints/teach'
import { dayOf } from './ledger'
import { ITEMS, LEVELS, type ItemId, type Level } from './ladder'
import { refFor } from './library'
import type { Profile, SkillId } from './profile'
import { followedByFixup, MIN_N } from './stats'
import type { Turn } from './types'
import { words } from './words'

const DAY = 86_400_000

// What the lesson log keeps (lessons-YYYY-MM.jsonl): ids and times only.
// `shown: false`: held back for the fair test. `vote`: 👍 too easy (1) or
// 👎 too hard (-1).
// 5a: `said` is the band's I know this (never again) or Not for me (rests 30
// days); neither moves the step. Votes are the 4d buttons, kept for old logs.
export type LessonEvent = { at: number; sid: string; item: ItemId; shown: boolean } | { at: number; item: ItemId; vote: 1 | -1 } | { at: number; item: ItemId; said: 'known' | 'not-for-me' }
export const isShow = (e: LessonEvent): e is Extract<LessonEvent, { shown: boolean }> => 'shown' in e
export const isVote = (e: LessonEvent): e is Extract<LessonEvent, { vote: 1 | -1 }> => 'vote' in e

export type Lesson = { id: ItemId; title: string; lines: string[]; link: string }

// ---- The words of each lesson: why it helps, and how to start.
const WORDS: Record<ItemId, { why: string; how: string }> = {
  'done-when': { why: 'Claude stops when the work looks done. A finish line, like “done when the test passes”, tells it when.', how: 'Try it: end your next prompt with “done when …” and a check.' },
  'at-files': { why: 'Type @ and a file name, so Claude reads that file first instead of searching for it.', how: 'Try it: in your next prompt, type @ and pick the file.' },
  specific: { why: 'The exact error tells Claude where to look. Copy it in just as you saw it.', how: 'Try it: next time something breaks, paste the error line into your prompt.' },
  screenshots: { why: 'For screen work, one picture says more than many words.', how: 'Try it: drag a screenshot into your next prompt about a screen, or paste it.' },
  clear: { why: 'Claude re-reads the whole chat with every message. A fresh chat for new work keeps it small.', how: 'Try it: type /clear before your next new task.' },
  compact: { why: '/compact swaps a long chat for a short summary, so each message costs less.', how: 'Try it: in a long chat, type /compact and say what to keep, like “/compact keep the API notes”.' },
  'plan-mode': { why: 'In plan mode Claude reads and shows you a plan before it changes anything.', how: 'Try it: press Shift+Tab until it says plan mode, then ask for the change.' },
  rewind: { why: '/rewind takes the code and the chat back to an earlier point, so you can try again cleanly.', how: 'Try it: when a change is not what you wanted, press Esc twice or type /rewind.' },
  subagents: { why: 'A helper searches in its own space and sends back a short answer, so your chat stays small.', how: 'Try it: ask “use a subagent to find where the login is checked”.' },
  background: { why: 'Long commands, like tests or a server, can run in the background while you keep working.', how: 'Try it: ask Claude to “run the tests in the background”.' },
  'choose-model': { why: 'A big model for big jobs; a smaller one costs less for quick, clear tasks.', how: 'Try it: type /model to pick one when you start a chat. Switching in the middle makes Claude re-read the whole chat.' },
  skills: { why: 'A skill keeps a prompt you use often. You run it with one short command.', how: 'Try it: put the prompt in .claude/skills/my-skill/SKILL.md, then type /my-skill.' },
  mcp: { why: 'MCP connects Claude to your other tools, like a database, an issue tracker or design files.', how: 'Try it: type /mcp to see what is connected.' },
  'claude-md': { why: 'Claude reads CLAUDE.md in every chat, so you don’t have to say your project rules again. Keep it short.', how: 'Try it: type /init and Claude writes a first CLAUDE.md for your project.' },
  hooks: { why: 'A hook runs your own command at set times, like tidying the code after each edit.', how: 'Try it: type /hooks to see where a hook can run.' },
  worktrees: { why: 'A worktree is a second copy of your project, so two Claude chats can change code at the same time.', how: 'Try it: ask Claude to “do this in a new worktree”.' },
  schedule: { why: '/loop runs a prompt again and again; /schedule runs it at a set time.', how: 'Try it: type “/loop 10m check the build” to check it every 10 minutes.' },
  headless: { why: 'claude -p runs one prompt without the chat screen, so a script can use Claude.', how: 'Try it: in a terminal, run claude -p "sum up today’s git log".' },
}

// ---- What it costs them, in their own numbers (asks kept: the last 30 days).
const LONG = 100_000
const VERY_LONG = 150_000
const LONG_PROMPT = 60
const REPEAT_CHATS = 3
const SKILL_OF: Partial<Record<ItemId, SkillId>> = { 'done-when': 'done', 'at-files': 'where', specific: 'error' }

function missing(skill: SkillId, asks: readonly Turn[]): number {
  return asks.filter(t => {
    const task = taskTypeOf(t.excerpt, t.excerpt.trim().endsWith('?'))
    return (CHECKLIST[task] as readonly string[]).includes(skill) && !(habitsIn(t.excerpt) as string[]).includes(skill)
  }).length
}

// `days`: how far back the kept turns go, said instead of a vague "lately".
export function costFor(id: ItemId, turns: readonly Turn[], days = 30): { n: number; say: string } | null {
  const asks = turns.filter(t => !t.fixup)
  const lately = `in the last ${days} days`
  const enough = (n: number, say: string, min = MIN_N) => (n >= min ? { n, say } : null)
  switch (id) {
    case 'done-when': { const n = missing('done', asks); return enough(n, `About ${n} of your prompts ${lately} had no finish line.`) }
    case 'at-files': { const n = missing('where', asks); return enough(n, `About ${n} of your prompts ${lately} did not name a file.`) }
    case 'specific': { const n = missing('error', asks); return enough(n, `About ${n} of your bug reports ${lately} had no error message in them.`) }
    case 'screenshots': { const n = asks.filter(t => t.kind === 'ui' && !(t.marks ?? []).includes('image')).length; return enough(n, `You asked for ${n} screen changes ${lately} without a picture.`) }
    case 'clear': { const n = asks.filter(t => t.ctxAtSend >= LONG).length; return enough(n, `${n} of your prompts ${lately} went into a long chat.`) }
    case 'compact': { const n = asks.filter(t => t.ctxAtSend >= VERY_LONG).length; return enough(n, `${n} of your prompts ${lately} went into a very long chat.`) }
    case 'plan-mode': { const n = asks.filter(t => t.files.length >= 4).length; return enough(n, `You made ${n} big changes ${lately} (4 or more files at once).`) }
    case 'rewind': { const n = asks.filter(t => followedByFixup(t, turns as Turn[])).length; return enough(n, `Claude needed another try ${n} times ${lately}.`) }
    case 'subagents': { const n = asks.filter(t => t.kind === 'research' && t.toolCalls >= 15 && t.agents === 0).length; return enough(n, `You searched through many files in your main chat ${n} times ${lately}.`) }
    case 'background': { const n = turns.filter(t => (t.tools ?? []).includes('Bash:test')).length; return enough(n, `Claude ran your tests ${n} times ${lately} while you waited.`) }
    case 'choose-model': {
      const models = new Set(turns.map(t => t.model).filter(m => m && !m.startsWith('<')))
      const n = asks.filter(t => t.kind === 'chat').length
      return models.size === 1 ? enough(n, `${n} of your prompts ${lately} were quick questions, all on the same model.`) : null
    }
    case 'skills': {
      const chats = new Map<string, Set<string>>()
      for (const t of turns) {
        const w = words(t.excerpt).toLowerCase()
        if (w.length >= LONG_PROMPT) chats.set(w, (chats.get(w) ?? new Set()).add(t.sessionId))
      }
      const n = Math.max(0, ...[...chats.values()].map(s => s.size))
      return enough(n, `You sent the same long prompt in ${n} different chats.`, REPEAT_CHATS)
    }
    default: return null
  }
}

// ---- The step lessons are picked at: theirs, moved by 👍 too easy / 👎 too
// hard over the last 90 days (at most 2 either way).
const VOTE_DAYS = 90
const clampLevel = (n: number): Level => Math.min(5, Math.max(1, Math.round(n))) as Level
export function lessonStep(step: number, events: readonly LessonEvent[], now: number): Level {
  const sum = events.filter(isVote).filter(e => e.at >= now - VOTE_DAYS * DAY).reduce((s, e) => s + e.vote, 0)
  return clampLevel(step + Math.max(-2, Math.min(2, sum)))
}

// Playbook tips the person muted, as ladder items.
const IDEA_ITEM: Readonly<Record<string, ItemId>> = {
  'finish-line': 'done-when', 'at-files': 'at-files', clear: 'clear', compact: 'compact', screenshots: 'screenshots',
  rewind: 'rewind', subagents: 'subagents', 'plan-mode': 'plan-mode', background: 'background', 'choose-model': 'choose-model',
}

const REST_DAYS = 14
const HARD_REST_DAYS = 30
const PRIOR = 1
// A command keeps its own spelling (`claude -p`, `/clear`); a name is capitalised.
const cap = (s: string) => (/^(claude |\/|@)/.test(s) ? s : s.charAt(0).toUpperCase() + s.slice(1))
const linkText = (url: string) => url.replace(/^https:\/\//, '')

function lessonOf(id: ItemId, cost: { say: string } | null): Lesson {
  const def = ITEMS[id]
  const level = LEVELS[def.level - 1]!
  const ref = refFor(id)!
  return {
    id,
    title: `${cap(def.name)}: ${def.meaning}`,
    lines: [cost ? `${cost.say} ${WORDS[id].why}` : WORDS[id].why, WORDS[id].how, `Learn more: ${linkText(ref.link)}`, `Step ${def.level} of 5: ${level.name} (${level.meaning})`],
    link: ref.link,
  }
}

export function lessonsFor(p: Pick<Profile, 'ladder' | 'teaching' | 'skills' | 'next'>, turns: readonly Turn[], events: readonly LessonEvent[], muted: readonly string[], now: number, days = 30): Lesson[] {
  const step = lessonStep(p.ladder?.step.n ?? 1, events, now)
  const easier = events.filter(isVote).filter(e => e.at >= now - VOTE_DAYS * DAY).reduce((s, e) => s + e.vote, 0) > 0
  const mutedItems = new Set(muted.flatMap(m => (IDEA_ITEM[m] ? [IDEA_ITEM[m]!] : [])))
  const littleData = turns.filter(t => !t.fixup).length < MIN_N
  const out: { lesson: Lesson; w: number; level: number; order: number }[] = []
  for (const [order, id] of (Object.keys(ITEMS) as ItemId[]).entries()) {
    const def = ITEMS[id]
    const state = p.ladder?.items[id]?.state ?? (def.skill && p.skills[def.skill]?.state === 'habit' ? 'habit' : 'unseen')
    if (state === 'habit') continue
    if (def.level > step + 1 || (easier && def.level < step)) continue
    if (mutedItems.has(id)) continue
    const skill = SKILL_OF[id]
    // The clear-asks habits: what the brain says comes next (it reads the
    // full prompts); with too little data, any not yet tried.
    if (skill && !p.next.includes(skill) && !(littleData && p.skills[skill]?.state !== 'tried' && p.skills[skill]?.state !== 'slipped')) continue
    const mine = events.filter(e => e.item === id)
    if (mine.some(e => isVote(e) && (e.vote === 1 || e.at >= now - HARD_REST_DAYS * DAY))) continue
    if (mine.some(e => 'said' in e && (e.said === 'known' || e.at >= now - HARD_REST_DAYS * DAY))) continue
    // A held-back lesson rests 14 days too (final review I1), or the next
    // /coach me would offer the same one again.
    if (mine.some(e => isShow(e) && e.at >= now - REST_DAYS * DAY)) continue
    const shows = mine.filter(e => isShow(e) && e.shown)
    if (state === 'unseen' && shows.length >= (def.seen ? 2 : 1)) continue
    const cost = costFor(id, turns, days)
    out.push({ lesson: lessonOf(id, cost), w: cost ? cost.n : PRIOR, level: def.level, order })
  }
  return out.sort((a, b) => b.w - a.w || a.level - b.level || a.order - b.order).map(x => x.lesson)
}

// Held back for the fair test: the next lesson is shown instead, so the
// person always gets one; with only one, it is shown.
export function choose<T extends { id: ItemId }>(list: readonly T[], isHeld: (id: ItemId) => boolean): { show?: T; held?: T } {
  if (list.length === 0) return {}
  if (list.length >= 2 && isHeld(list[0]!.id)) return { show: list[1]!, held: list[0]! }
  return { show: list[0]! }
}
