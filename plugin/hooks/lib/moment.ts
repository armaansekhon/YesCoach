// "In the moment" (Plan 2c): quiet help while typing and waiting, all from
// the person's own history and the playbook; no model call.
//  - bestExample / placeholderText: one of their own prompts that worked
//    first time, for the empty box in a new session
//  - spinnerTip: the idea their history backs most, under the spinner
//  - whyTipRows: "Why?" on a tip — the idea, their proof, the impact
import { fixupRate, hasFinishLine, newToYou } from './ideas'
import type { Idea } from './playbook'
import { MIN_N, fmtTokens, nextTurn } from './stats'
import type { Turn } from './types'
import { oneIn, quote } from './words'

const asks = (h: Turn[]) => h.filter(t => !t.fixup && t.excerpt)

// Their own prompt with a finish line that needed no fix-up after it, the
// cheapest; only where 8 or more such prompts exist.
export function bestExample(history: Turn[]): string | undefined {
  const good = asks(history).filter(t => hasFinishLine(t.excerpt) && t.excerpt.length >= 20 && nextTurn(t, history) !== undefined && !nextTurn(t, history)!.fixup)
  if (good.length < MIN_N) return undefined
  return [...good].sort((a, b) => (a.afterCache ?? a.tokens) - (b.afterCache ?? b.tokens))[0]!.excerpt
}

const PLACEHOLDER_CHARS = 55
export function placeholderText(example: string): string {
  const words = example.split(/\s+/)
  let cut = ''
  for (const w of words) {
    const next = cut ? `${cut} ${w}` : w
    if (Array.from(next).length > PLACEHOLDER_CHARS) return `Try it like your best prompts: "${cut}…"`
    cut = next
  }
  return `Try it like your best prompts: "${cut}"`
}

// The person's own finish-line gap, where 8+ prompts on each side show one.
function finishGap(history: Turn[]) {
  const mine = asks(history)
  const without = mine.filter(t => !hasFinishLine(t.excerpt))
  const withLine = mine.filter(t => hasFinishLine(t.excerpt))
  const w = fixupRate(without, history)
  const b = fixupRate(withLine, history)
  if (w.n < MIN_N || b.n < MIN_N || !(w.rate > 0) || w.rate < 1.5 * b.rate) return null
  return { w, b, without }
}

export function spinnerTip(history: Turn[], muted: readonly string[]): { id: string; label: string; text: string } | null {
  const g = finishGap(history)
  if (g && !muted.includes('finish-line')) return { id: 'yescoach-finish-line', label: 'Coach', text: `say what "done" looks like — your prompts without a finish line needed a fix-up ${oneIn(g.w.rate)} times` }
  const s = newToYou(history, muted)
  return s ? { id: `yescoach-${s.idea.id}`, label: 'Coach', text: `${s.idea.title.toLowerCase()} — ${s.personal ?? s.idea.idea}` } : null
}

const TRY: Record<string, string> = {
  'finish-line': 'end your next prompt with "Done when: …"',
  'at-files': 'type @ and pick the file in your next prompt',
  clear: 'type /clear before your next new task',
  compact: 'type /compact and say what to keep',
  'mcp-off': 'run /mcp and turn off one server you never use',
  screenshots: 'paste a screenshot with your next UI ask',
  tests: 'ask Claude to run the tests after the fix',
  rewind: 'press Esc twice to undo, instead of asking for another fix',
  subagents: 'ask Claude to "use a subagent to search for …"',
  'plan-mode': 'press shift+tab to plan mode before your next big change',
  background: 'ask Claude to run the tests in the background',
}

// "Why?" on a tip, as lines: the idea, the person's proof (a real example of
// theirs and their numbers; only with 8+), the impact for them, how to try it.
export function whyTipRows(idea: Idea, history: Turn[], columns: number): string[] {
  const cols = Math.max(30, columns)
  const rows = [`yescoach · why "${idea.title}"?`, '─'.repeat(Math.min(61, cols)), `Idea     ${idea.idea}`]
  const g = idea.id === 'finish-line' ? finishGap(history) : null
  if (g) {
    const bad = g.without.filter(t => nextTurn(t, history)?.fixup).sort((a, b) => b.tokens - a.tokens)[0]
    if (bad) rows.push(`Proof    ${quote(bad.excerpt)} → a fix-up came after · ${fmtTokens(bad.afterCache ?? bad.tokens)} tokens`)
    rows.push(`vs       your prompts with a finish line: ${oneIn(g.b.rate)} needed a fix-up (${g.b.n} of them)`)
    rows.push(`Impact   ${oneIn(g.w.rate)} → ${oneIn(g.b.rate)} fix-ups for you`)
  } else {
    rows.push(idea.id === 'finish-line' ? 'Not enough of your own prompts yet to show proof.' : 'General advice from Claude\'s docs; your own proof shows here once your history has it.')
  }
  rows.push(`Try it   ${TRY[idea.id] ?? 'try it on your next prompt'}`)
  rows.push(`From Claude's docs · ${idea.link.replace(/^https:\/\//, '')}`)
  return rows
}
