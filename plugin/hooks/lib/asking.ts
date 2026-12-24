// When the full check asks a question (author 2026-12-24: great, but not every
// time). The rule: ask only when the answer changes what Claude builds and only
// the person knows it; else guess, and show the guess. The model writes down the
// readings it sees and why it cannot tell; code decides. A confidence number is
// never used: measured, they were right half the time. Pure.
import { cleanText } from './clean'
import { plainCounts } from './counts'
import { intentOf } from './hints/gate'
import { isGoAhead } from './hints/text'

export const GAPS = ['target', 'goal', 'scope', 'behaviour', 'look'] as const
export type Gap = (typeof GAPS)[number]
export const ASK_RULE: readonly string[] = [
  '- "readings": decide this before "better". Usually []. Only when this draft can mean 2 (at most 3) really different things that lead Claude to build different things, and neither the draft nor the chat tells which: one item for each, the likeliest first. {"label": what they would pick, at most 6 plain words, an outcome and not a technical choice; "line": the full instruction to Claude if they mean this; "touches": 2 or 3 things Claude would change for it; "quote": words in the chat that point to this one, copied exactly, or ""}.',
  '- With readings, "better" holds the FIRST reading\'s "line", word for word, as a line of its own, and nothing that fights the other readings.',
  '- "whoKnows": who can settle it: "chat", "code" (Claude can look), "convention" (there is a usual answer) or "person" (only they know). "ifWrong": what a wrong guess costs: "tweak" (a small fix after), "redo" or "hard_to_undo". "gap": "target", "goal", "scope", "behaviour" or "look".',
  '- "question": the question that settles it, at most 10 plain words, in their language. Good: "How should people log in?" (Google / Email and password), "What bugs you about the header?" (Looks plain / Cramped on phones), "What should change?" (Fewer steps / Same steps, clearer). Bad: "What do you mean by better?" (hands the work back), "Which file is it in?" (Claude can find it), "Should it handle errors?" (always yes). No readings: all of these "".',
]

export type Option = { label: string; line: string }
export type Ask = { question: string; gap: Gap; options: Option[] }
const words = (t: string): string[] => t.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []
const flat = (t: string): string => words(t).join(' ')
const text = (v: unknown, max: number): string => (typeof v === 'string' ? cleanText(v).replace(/\s+/g, ' ').trim().slice(0, max) : '')
// How alike two readings' work is: shared words over all of the smaller one.
const alike = (a: readonly string[], b: readonly string[]): number => {
  const x = new Set(a.flatMap(words))
  const y = new Set(b.flatMap(words))
  return x.size === 0 || y.size === 0 ? 1 : [...x].filter(w => y.has(w)).length / Math.min(x.size, y.size)
}

// The question to show, or why not. `safe`: the checks every line of a better prompt gets.
export function askOf(o: Record<string, unknown>, better: string, draft: string, chat: string, safe: (line: string) => boolean): Ask | { no: string } {
  const raw = Array.isArray(o.readings) ? o.readings.slice(0, 3) : []
  if (raw.length < 2) return { no: 'one reading' }
  if (isGoAhead(draft) || intentOf(draft) === 'question') return { no: 'a question or a go-ahead' }
  if (o.whoKnows !== 'person') return { no: `${text(o.whoKnows, 12) || 'nobody'} can settle it` }
  if (o.ifWrong !== 'redo' && o.ifWrong !== 'hard_to_undo') return { no: 'a wrong guess is a small fix' }
  const question = text(o.question, 90)
  if (words(question).length < 3 || words(question).length > 13 || !/[?？]$/.test(question)) return { no: 'no clear question' }
  const known = flat(`${draft} ${chat}`)
  const list = raw.map(r => {
    const x = (r && typeof r === 'object' ? r : {}) as Record<string, unknown>
    return { label: text(x.label, 48), line: plainCounts(text(x.line, 240), draft), touches: Array.isArray(x.touches) ? x.touches.filter((t): t is string => typeof t === 'string') : [], quote: flat(text(x.quote, 200)) }
  })
  if (list.some(x => x.label === '' || words(x.label).length > 8 || words(x.line).length < 3 || !safe(x.line))) return { no: 'an option that may not be shown' }
  if (new Set(list.map(x => flat(x.label))).size < list.length) return { no: 'the same option twice' }
  // The chat does point to one of them: its words are really there.
  if (list.filter(x => words(x.quote).length >= 3 && known.includes(x.quote)).length === 1) return { no: 'the chat tells which' }
  if (alike(list[0]!.touches, list[1]!.touches) >= 0.6) return { no: 'both lead to the same work' }
  if (!better.split('\n').some(l => flat(l) === flat(list[0]!.line))) return { no: 'the guess is not in the prompt' }
  return { question, gap: GAPS.includes(o.gap as Gap) ? (o.gap as Gap) : 'goal', options: list.map(({ label, line }) => ({ label, line })) }
}

// What they did with the last questions, and how many checks went by since.
export type Answer = 'guess' | 'other' | 'own' | 'skipped'
export type AskLog = { checks: number; asked: { at: number; gap: Gap; answer?: Answer }[] }
const EVERY = 4
const REST = 20
export function parseLog(v: unknown): AskLog {
  const o = v && typeof v === 'object' ? (v as Partial<AskLog>) : {}
  return { checks: typeof o.checks === 'number' ? o.checks : 0, asked: Array.isArray(o.asked) ? o.asked.filter(a => a && typeof a.at === 'number').slice(-40) : [] }
}
// Never two checks in a row, one in four at most, and a kind of question they
// skipped (or left at the guess) twice running rests for 20 checks.
export function mayAsk(log: AskLog, gap: Gap): boolean {
  const last = log.asked.at(-1)
  if (last && log.checks - last.at < 2) return false
  if (log.asked.filter(a => log.checks - a.at < EVERY * 2).length >= 2) return false
  const same = log.asked.filter(a => a.gap === gap).slice(-2)
  return !(same.length === 2 && same.every(a => a.answer === 'guess' || a.answer === 'skipped') && log.checks - same[1]!.at < REST)
}
// Their own few words, said so Claude knows what they answer. Where the guess was
// the whole ask (the first line), the ask itself stays.
export function ownLine(ask: Ask, own: string, better: string, draft: string): string {
  const said = words(own).length >= 7 ? own : `${ask.question.replace(/[?？]\s*$/, '')}: ${own}`
  const first = flat(better.split('\n')[0] ?? '') === flat(ask.options[0]!.line)
  const kept = first && words(own).length < 7 ? `${draft.trim().replace(/[.!?]*$/, '')}. ` : ''
  return `${kept}${said.replace(/[.]*$/, '')}.`
}
// The better prompt with the picked reading in place of the guess.
export function withAnswer(better: string, ask: Ask, line: string): string {
  return better.split('\n').map(l => (flat(l) === flat(ask.options[0]!.line) ? line : l)).join('\n')
}
