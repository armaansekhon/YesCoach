// The few words yescoach says about the person's chats outside the report:
// the promise, the kinds in plain words, the one habit to try, and the chat's
// one-line "biggest win". Never any words of the person's own prompts.
import type { Facts, Top } from './brief'
import { fmtTokens } from './stats'
import type { Kind } from './types'

// The kinds as said inside a sentence.
export const KIND_WORDS: Record<Kind, string> = {
  ui: 'screen and design changes (UI)',
  bugfix: 'bug fixes',
  feature: 'new features',
  docs: 'docs and notes',
  git: 'git tasks (commits, branches)',
  research: 'looking things up',
  chat: 'questions where Claude changed no files',
}

// `77 million (77M)`: a big number in words, then its short form.
export function tokenWords(n: number): string {
  const short = fmtTokens(n)
  const unit = short.endsWith('B') ? 'billion' : short.endsWith('M') ? 'million' : short.endsWith('k') ? 'thousand' : ''
  return unit ? `${short.slice(0, -1)} ${unit} (${short})` : short
}
// `77 million`: the number in words alone.
export const inWords = (n: number): string => tokenWords(n).replace(/ \(.*\)$/, '')

export const PROMISE = 'yescoach helps Claude get it right the first time, so you ask again less and spend fewer tokens (what you pay for).'

// What to try for the top finding, in one line.
export function tryNext(t: Top): string {
  if (t.type === 'longChat') return 'for new work, start a fresh chat and say in one line what you want.'
  if (t.type === 'kind') return `for ${KIND_WORDS[t.kind]}, say what done looks like.`
  return 'for big jobs, say the goal, the files, and what done looks like.'
}

// Why, in a few words, with numbers only.
function because(t: Top): string {
  if (t.type === 'longChat') return `short replies in very long chats cost you about ${t.ratio}× a normal prompt`
  if (t.type === 'kind') return `these needed a fix-up more often than your usual`
  return 'you had to stop Claude more often on these'
}

const sentence = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1)

// The chat's second line after a read: the habit and why, or a gentle line.
export function winLine(f: Facts | null): string {
  if (!f?.top) return 'Nothing stands out clearly yet. Keep working; yescoach will look again on its own.'
  return `Biggest win for you: ${sentence(tryNext(f.top)).replace(/\.$/, '')} (${because(f.top)}).`
}

// The first session's welcome in the band, once.
export const welcomeLines = (): string[] => [
  PROMISE,
  'Type /coach start to begin; /coach today then shows how your day went',
  'End a prompt with ?? to check it first · /coach why: why so many tokens',
]
