// Teaching, not just rewriting (author, 2026-12-17): the best version names
// what it added (habits), a one-line lesson says why, and help fades as the
// person learns — a habit they wrote themselves in 4 of their last 5 prompts
// is no longer added; one they keep accepting without writing gets "try
// writing it yourself". Pure; the state is kept in the store by the caller.
import { PIECE, piecesIn } from './tasks'
import type { Piece } from './tasks'

// Plan 2e: a habit is any checklist piece (lib/hints/tasks), plus the three
// shapes of the best version itself (answer shape, plan first, one step at a time).
export type Habit = Piece | 'shape' | 'plan' | 'steps'
export const HABITS: readonly Habit[] = [...(Object.keys(PIECE) as Piece[]), 'shape', 'plan', 'steps']

const EXTRA: Record<'shape' | 'plan' | 'steps', { label: string; lesson: string; try: string }> = {
  shape: { label: '+ answer size', lesson: 'say how short or what form, so the answer fits', try: 'try saying the answer size yourself next time' },
  plan: { label: '+ plan first', lesson: 'for big changes, ask for a plan first and check it', try: 'try asking for a plan yourself next time' },
  steps: { label: '+ one step at a time', lesson: 'one ask at a time, so each gets done properly', try: 'try splitting the asks yourself next time' },
}
const isExtra = (h: Habit): h is 'shape' | 'plan' | 'steps' => h === 'shape' || h === 'plan' || h === 'steps'
// Hint audit 2026-12-18: the "Added" row in plain words ("Added source" read as jargon).
const ADDED_WORDS: Record<Habit, string> = {
  where: 'the file or screen', done: 'what "done" looks like', platform: 'which platforms', scope: 'what to leave alone', error: 'the exact error',
  repro: 'steps to reproduce', expected: 'what should happen', audience: 'who will read it', format: 'the format', length: 'how long', tone: 'the tone',
  source: 'where to look', depth: 'how deep', focus: 'what to check', output: 'the output', range: 'the time range', options: 'a few options',
  constraints: 'what must not change', criteria: 'what must pass', env: 'which environment', safety: 'confirm first', reference: 'a reference',
  states: 'empty, loading, error states', goal: 'the goal', shape: 'answer size', plan: 'plan first', steps: 'one step at a time',
}
export const ADDED = (h: Habit): string => ADDED_WORDS[h]
export const LABEL = (h: Habit): string => (isExtra(h) ? EXTRA[h].label : PIECE[h].label)
const LESSON = (h: Habit): string => `lesson: ${isExtra(h) ? EXTRA[h].lesson : PIECE[h].lesson}`
const TRY = (h: Habit): string => (isExtra(h) ? EXTRA[h].try : `try adding the ${PIECE[h].label.replace(/^\+ /, '')} yourself next time`)

const SHAPE = /\bin \d+ lines?\b|\blist (each|them|it)\b|\bone line\b|\bshort answer\b|\bbullet/i
const PLAN = /\b(plan first|show (me )?(a )?(short )?plan|wait for my ok)\b/i
const STEPS = /(^|\n)\s*(1[.)]|step 1)/i

// The habits a text shows (the person's own writing): every checklist piece
// it has, and the three shapes.
export function habitsIn(text: string): Habit[] {
  const out: Habit[] = [...piecesIn(text)]
  if (SHAPE.test(text)) out.push('shape')
  if (PLAN.test(text)) out.push('plan')
  if (STEPS.test(text)) out.push('steps')
  return out
}

export type Teach = { recent: Habit[][]; accepted: Partial<Record<Habit, number>> }
export const newTeach = (): Teach => ({ recent: [], accepted: {} })

// `text`: only what the person typed (no paste, no taken addition or best
// version); `except`: habits of a suggestion they took that is no longer
// found word for word in the text.
export function noteOwn(t: Teach, text: string, except: readonly Habit[] = []): Teach {
  const own = habitsIn(text).filter(h => !except.includes(h))
  const accepted = { ...t.accepted }
  for (const h of own) delete accepted[h]
  return { recent: [...t.recent, own].slice(-5), accepted }
}

export function noteAccepted(t: Teach, habits: readonly Habit[]): Teach {
  const accepted = { ...t.accepted }
  for (const h of habits) accepted[h] = (accepted[h] ?? 0) + 1
  return { ...t, accepted }
}

// Written by the person in 4 of their last 5 prompts: no longer added.
export function learned(t: Teach): Habit[] {
  return HABITS.filter(h => t.recent.filter(r => r.includes(h)).length >= 4)
}

// The line under the best version: the lesson of its first habit, or — after
// 3 accepts of it without writing it — the nudge to try it themselves.
export function lessonFor(t: Teach, adds: readonly Habit[]): string | null {
  const h = adds[0]
  if (!h) return null
  return (t.accepted[h] ?? 0) >= 3 ? TRY(h) : LESSON(h)
}

// The best version's rows at most: past them it is not offered (Ctrl+→ puts
// in only what the person could read).
// 6 at the narrower reading width (2026-12-18) holds the 50 words a best version may have.
export const BEST_ROWS = 6

// The block under the draft (v4; layout 2026-12-18): a title, the best
// version wrapped at a reading width (at most 4 rows, else null), what it
// added and why, then the keys, with a blank row between the parts. Rows are
// plain text; ghost.ts styles each by its label.
export const TITLE = '✦ Suggested prompt'
export function bestBlock(o: { best: string; adds: readonly Habit[]; lesson: string | null; ghost: boolean; width: number; rows?: number; tip?: string }): string | null {
  const w = Math.max(36, Math.min(o.width - 8, 72))
  const rows: string[] = []
  // Each line of it (one ask a line) starts a row of its own.
  for (const part of o.best.split('\n')) {
    let cur = ''
    for (const word of part.split(/\s+/).filter(Boolean)) {
      if (cur && Array.from(`${cur} ${word}`).length > w) {
        rows.push(cur)
        cur = word
      } else cur = cur ? `${cur} ${word}` : word
    }
    if (cur) rows.push(cur)
  }
  if (rows.length === 0 || rows.length > (o.rows ?? BEST_ROWS)) return null
  const out = ['', TITLE, ...rows.map(r => `  ${r}`)]
  if (o.adds.length) out.push(`  Added  ${o.adds.map(ADDED).join(' · ')}`)
  if (o.lesson) out.push(o.lesson.startsWith('lesson: ') ? `  Why    ${o.lesson.slice(8)}` : `  Tip    you take this often — ${o.lesson}`)
  if (o.tip) out.push(`  Tip    ${o.tip}`)
  // Live run 2026-12-18: Tab, not Ctrl+→ (macOS takes it for desktops); ?? for the full check.
  out.push('', `  ${KEYS(o.ghost)}`)
  return out.join('\n')
}
export const KEYS = (ghost: boolean): string => `tab use it (still editable)${ghost ? '  ·  → add the ending' : ''}  ·  ?? + enter for a deeper check`
