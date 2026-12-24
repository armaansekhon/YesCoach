// Live refine v3 §3.2 (v2 §2): the local gate. Decides, for free, whether a paused draft
// is worth a look at all; most drafts stop here. Pure.
import { taskTypeOf } from './tasks'
import { hasFinishLine } from '../ideas'
import { scrub } from '../scrub'
import { countAsks, hasAtPath, isGoAhead, POINTER, RETRY_WORDS, wordsOf } from './text'

export type Intent = 'question' | 'task' | 'follow-up'
export type Span = { start: number; end: number }

export const MIN_WORDS = 4
const PASTE_CHARS = 200
const PASTE_LINES = 3
const SECRET_SHARE = 0.3

// The box's own chips for a paste or an image: `[Pasted text #1 +38 lines]`.
const CHIP = /\[(?:Pasted text|Image) #\d+(?: \+(\d+) lines)?\]/g

// A paste: one edit of over 200 characters, or with 3+ new lines.
export const isPasteEdit = (inputText: string): boolean => inputText.length > PASTE_CHARS || (inputText.match(/\n/g) ?? []).length >= PASTE_LINES

// One edit: the draft before it and the splice. A paste (one edit of over 200
// characters, or with 3+ new lines) marks its span; spans after the edit
// move with it, and one the edit cut into is dropped (it is no longer the paste).
export function trackPaste(spans: readonly Span[], edit: { text: string; start: number; end: number; inputText: string }): Span[] {
  const delta = edit.inputText.length - (edit.end - edit.start)
  const out: Span[] = []
  for (const s of spans) {
    if (s.end <= edit.start) out.push(s)
    else if (s.start >= edit.end) out.push({ start: s.start + delta, end: s.end + delta })
  }
  if (isPasteEdit(edit.inputText)) out.push({ start: edit.start, end: edit.start + edit.inputText.length })
  return out.sort((a, b) => a.start - b.start)
}

// The draft without its pasted spans: `typed` (only what was typed, for
// counting words) and `marked` (each paste a `[pasted N lines]` marker, the
// one the model may see).
export function typedPart(text: string, spans: readonly Span[]): { typed: string; marked: string; hasPaste: boolean } {
  let marked = ''
  let typed = ''
  let at = 0
  for (const s of [...spans].sort((a, b) => a.start - b.start)) {
    if (s.start < at) continue
    const piece = text.slice(at, s.start)
    marked += piece
    typed += piece
    const n = text.slice(s.start, s.end).split('\n').filter(l => l.trim() !== '').length
    marked += ` [pasted ${n} lines] `
    typed += ' '
    at = s.end
  }
  marked += text.slice(at)
  typed += text.slice(at)
  let chips = false
  marked = marked.replace(CHIP, (_, n: string | undefined) => {
    chips = true
    return ` [pasted ${n ?? 1} lines] `
  })
  typed = typed.replace(CHIP, () => ' ')
  const fold = (s: string) => s.replace(/[ \t]+/g, ' ').replace(/ *\n */g, '\n').trim()
  return { typed: fold(typed), marked: fold(marked), hasPaste: spans.length > 0 || chips }
}

// How much of the text scrub() replaced, 0 to 1.
export function scrubbedShare(text: string): number {
  if (text.length === 0) return 0
  const out = scrub(text)
  const marks = (s: string) => (s.match(/\[(secret|email)\]/g) ?? []).reduce((n, m) => n + m.length, 0)
  const kept = out.length - (marks(out) - marks(text))
  return Math.max(0, Math.min(1, (text.length - kept) / text.length))
}

const QUESTION_START = /^(what|whats|what's|where|which|why|how|who|when|is|are|can|could|does|did|should|would|will|kya|kaise|kahan|kahaan|kyun|kyu|kyon|kaun|kab|kitna|kitne)\b|^do (you|we|i|they|u)\b/i
const QUESTION_ANY = /\b(let me know|tell me|explain|batao|bata do|samjhao)\b|\?\s*$/i
// A question that is a retry: the last try failed again.
const RETRY_ASK = /\b(not working|doesn'?t work|didn'?t work|same (error|issue|problem)|still (fails?|failing|broken|crash\w*|not)|abhi bhi|phir se|fir se|nahi chal|nahi hua|wahi (error|problem))\b/i
// Hint study 2026-12-18 (1,900 real prompts): one in seven starts "ok",
// "so", "also", "yes" or "no" — a lead-in, not a follow-up. What follows it
// says what the draft is.
const LEAD = /^\s*(?:(?:ok(?:ay)?|so|and|also|but|well|yes|yeah|yep|no|nope|hmm+|then|now|alright|right|great|cool|nice|good|fine|perfect|agreed?|leave it|park it|park all this|got it|done|accepted)\b[\s,.!-]*)+/i
// The last try failed: a retry.
const RETRY_INTENT = /\b(still (not|the same|same|broken|fail\w*|crash\w*|happening|there|showing|wrong|blank|stuck)|not working|doesn'?t work|didn'?t work|same (error|issue|problem|thing)( again)?|again (not|the same)|abhi bhi|phir se|fir se|nahi chal\w*|nahi hua|wahi (error|problem))\b/i
// "can you / can we …": a polite ask to do something, not a question
// ("can you tell me …" asks for an answer).
const INFO = '(?:tell|explain|let|say|confirm|clarify|share|think|guess|summari[sz]e|see (?:if|whether)|check (?:if|whether|what|which|how|why))'
const REQUEST_START = new RegExp(`^(?:can|could|would|cant|can'?t|pls|please)\\s+(?:you|u|we)\\s+(?:please\\s+)?(?!${INFO}\\b)[a-z]`, 'i')
const REQUEST_ANY = new RegExp(`\\b(?:can|could|would)\\s+(?:you|u|we)\\s+(?:please\\s+)?(?!${INFO}\\b)(?:make|add|move|remove|change|fix|try|do|create|build|run|set|use|update|increase|reduce|keep|put|show|turn|bring|give|write|implement|integrate|slightly|slight|just)\\b`, 'i')
// A question wherever it sits in a run-on draft.
const ASKS_SOMETHING = /\b(i have a (quick |small |little )?(q[a-z]{1,5}ion|quer\w*|doubt|confusion)|what if|what do you (think|suggest|prefer|recommend|mean)|do you think|(your|ur) (honest )?(opinion|take|view)|how (much|many|long)|(at|in|on|from|for|to) which)\b|(?:^|[,.;:!?]\s*|\b(?:also|and|but|so|then|now|ok|okay|me|know)\s+)(what|whats|what's|which|why|how (do|does|did|is|are|can|should|we|i|it|its|the))\b|^\s*if\b.*\b(what|which|how)\b/i
const FOLLOW = /^(same|now do)\b|\bdo the same\b/i

// Our guess at what the draft is: a follow-up to the last answer, a question,
// or a task. The model is told it; Retry, Fresh and V4 lean on it.
export function intentOf(draft: string): Intent {
  const d = draft.trim()
  // Hint audit 2026-12-18: "which tasks are still open" asks; "still" is no retry there.
  if (QUESTION_START.test(d) && !RETRY_ASK.test(d) && !REQUEST_START.test(d)) return 'question'
  const rest = d.replace(LEAD, '')
  if (rest === '' || isGoAhead(d) || RETRY_INTENT.test(d) || FOLLOW.test(rest) || FOLLOW.test(d)) return 'follow-up'
  if (REQUEST_START.test(rest)) return 'task'
  if (QUESTION_START.test(rest)) return 'question'
  if (REQUEST_ANY.test(rest)) return 'task'
  if (QUESTION_ANY.test(rest) || ASKS_SOMETHING.test(rest)) return 'question'
  return 'task'
}

export type Skip = 'caret' | 'command' | 'review' | 'go-ahead' | 'too-short' | 'pasted' | 'strong' | 'secret'

export type GateInput = {
  text: string
  cursor: number
  // The typed part (pasted spans out).
  typed: string
  hasPaste: boolean
  // The `??` review trigger.
  trigger: string
  // The draft names a path the project vocabulary knows.
  namesKnownPath: boolean
}

// A pointer word ("it", "this", "isko") in a draft that names no path.
export const unresolvedPointer = (typed: string, namesPath: boolean): boolean => !namesPath && POINTER.test(typed)

// §2.2 in order: the first reason to stay silent, or null to go on.
export function skipReason(g: GateInput): Skip | null {
  if (g.cursor !== g.text.length) return 'caret'
  const t = g.text.trim()
  if (t.startsWith('/') || t.startsWith('!')) return 'command'
  if (g.trigger !== '' && t.endsWith(g.trigger)) return 'review'
  if (isGoAhead(g.typed)) return 'go-ahead'
  const n = wordsOf(g.typed).length
  // A paste with a short ask (4 words or fewer, as §9 example 7) is a good prompt already.
  if (g.hasPaste && n <= MIN_WORDS) return 'pasted'
  // "still not working" (3 words) is short, but the error carry-over needs it.
  // Live run 2026-12-18: "make a dsr" is a whole ask. Three words do when they
  // name a kind of task (not general).
  if (n < MIN_WORDS && !(n >= 2 && RETRY_WORDS.test(g.typed)) && !(n === 3 && taskTypeOf(g.typed, false) !== 'general')) return 'too-short'
  const named = hasAtPath(g.typed) || g.namesKnownPath
  if (named && hasFinishLine(g.typed) && countAsks(g.typed) <= 2 && !unresolvedPointer(g.typed, named)) return 'strong'
  if (scrubbedShare(g.typed) > SECRET_SHARE) return 'secret'
  return null
}

export type LastCall = { words: string[]; result: 'none' | 'dropped' | 'shown' | 'held' }
export const MAX_CALLS_PER_DRAFT = 3
// Calls started on one draft, answered or cut by typing: one who types in
// bursts does not start a call at every pause.
export const MAX_STARTS_PER_DRAFT = 3
const NEW_WORDS = 6
const REWRITE = 0.7

// §2.4: call again on this draft only once it changed enough since the last
// answered call; never while a hint stands; at most 2 answered calls a draft.
// Hint audit 2026-12-18: a draft whose hint was dropped by writing on (a
// mid-sentence pause) asks again after `REOPEN_WORDS` new words, not 6.
export const REOPEN_WORDS = 3
// Hint study 2026-12-18: a run-on draft is typed in 4–6 bursts; three calls
// went on its first halves and the finished draft got the generic line. A
// draft still being written past its hints may have up to 6.
// 2026-12-24: 6 calls ran in between while the author was still typing. The
// pause now waits for the end of the draft (pauseFor), so 3 are enough.
export const MAX_CALLS_WRITING_ON = 3
export function changedEnough(last: LastCall | undefined, words: readonly string[], answered: number, minNew = NEW_WORDS): boolean {
  if (answered >= (minNew < NEW_WORDS ? MAX_CALLS_WRITING_ON : MAX_CALLS_PER_DRAFT)) return false
  if (!last) return true
  if (last.result === 'shown' || last.result === 'held') return false
  const pool = new Map<string, number>()
  for (const w of last.words) pool.set(w, (pool.get(w) ?? 0) + 1)
  let kept = 0
  let fresh = 0
  for (const w of words) {
    const c = pool.get(w) ?? 0
    if (c > 0) {
      kept++
      pool.set(w, c - 1)
    } else fresh++
  }
  if (last.words.length > 0 && kept / last.words.length < REWRITE) return true
  return fresh >= minNew
}

// Live run 2026-12-18: people pause mid-sentence to find the next words.
// Stopped right after "and", "to", "the", "we need to", a comma: still
// writing, so wait longer; anywhere else the usual pause.
// Hint study 2026-12-18 (1,900 real prompts): "that", "on", "first" and "a"
// end finished asks ("do that", "go on", "do that first", "go with a" — the
// option A), so they are no sign of a stop mid-phrase; "like", "as", "my",
// "very", "when" never end one.
// 2026-12-24: 0.8 s took every breath for the end of the draft. Now 2 s, and
// each time typing goes on past a hint or a call, the next wait is longer.
export const PAUSE_MS = 2000
export const LONG_PAUSE_MS = 4000
const MAX_WAITS = 3
const DANGLING = /(?:^|\s)(and|but|or|so|to|the|an|of|for|with|in|at|from|about|which|we|i|need|needs|want|should|will|then|also|because|if|like|as|into|by|than|whether|when|while|my|our|your|very|slightly|just|ke|ki|ka|aur|phir)\s*$|[,:;(-]\s*$/i
export const pauseFor = (text: string, interrupted = 0): number => (DANGLING.test(text) ? LONG_PAUSE_MS : PAUSE_MS) * Math.min(1 + interrupted, MAX_WAITS)
