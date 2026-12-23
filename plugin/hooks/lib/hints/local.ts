// Live refine v3 §3.3: the local lane, no call. Additions built from facts
// alone (the last error, the file "it" means, the asks as ordered steps), the
// fresh-chat line, the retry line where no error is readable, and, where no
// model may be asked, a strong `where` match. Each returns an Offer or null.
// Pure.
import { similarity } from '../turns'
import type { PointerTarget } from './context'
import { namedBefore } from './concrete'
import { refersBack } from './tasks'
import { lineUnder, plainLine } from './fill'
import type { Intent } from './gate'
import type { Offer } from './ghost'
import type { Lang } from './lang'
import { contentWords, HINGLISH_TASK, POINTER, RETRY_WORDS, splitAsks, TASK_VERBS, wordsOf } from './text'
import type { Ranked } from './vocab'
import { pathWords, wordMatches } from './vocab'

const RETRY_STREAK = 2
const FRESH_FILL = 60
const FRESH_OVERLAP = 0.1
const MAX_STEPS = 5
const MIN_STEPS = 3

type LineCtx = { lang: Lang; prefix: string; room: number }
const hi = (lang: Lang) => lang === 'hinglish'

// 1. Error carry-over: retry words, the last turn failed with a line we can
// read, no paste, and the draft does not hold that line already.
export function errorCarry(o: LineCtx & { typed: string; error: string | undefined; hasPaste: boolean; streak: number }): Offer | null {
  if (!o.error || o.hasPaste || !RETRY_WORDS.test(o.typed)) return null
  const head = o.error.toLowerCase().slice(0, 30)
  if (o.typed.toLowerCase().includes(head)) return null
  const add = hi(o.lang) ? ` — abhi bhi error: ${o.error}` : ` — still fails: ${o.error}`
  const why = hi(o.lang) ? 'Claude ko asli error dikhega, guess nahi' : 'Claude sees the real error, not a guess'
  const stat = o.streak >= RETRY_STREAK ? (hi(o.lang) ? `${o.streak + 1}vi baar: Esc Esc se undo karo` : `try ${o.streak + 1}: Esc Esc undoes instead`) : undefined
  return { kind: 'error', lane: 'local', ghost: add, take: { text: add, mode: 'append' }, line: lineUnder({ prefix: o.prefix, verb: '→ add', why, ...(stat ? { stat } : {}), room: o.room }), ref: 'E1' }
}

// The retry line where no error is readable: 2+ fix-ups in a row, retry
// words, not while a turn runs, no paste. A line, nothing to take.
export function retryLine(o: LineCtx & { typed: string; streak: number; busy: boolean; hasPaste: boolean }): Offer | null {
  if (o.busy || o.hasPaste || o.streak < RETRY_STREAK || !RETRY_WORDS.test(o.typed)) return null
  const k = o.streak + 1
  const text = hi(o.lang) ? `${k}vi baar · exact error paste karo, ya Esc Esc se undo` : `try ${k} on this · paste the exact error, or Esc Esc to undo`
  const line = plainLine(text, o.prefix, o.room)
  return line ? { kind: 'retry', lane: 'local', ghost: '', line, ref: 'retry' } : null
}

// 2. Pointer filled: "it" / "this" / "isko" and no path, one target (the
// file Claude just edited, or the one changed file; a folder for two in
// one), and the draft names no other part of the project.
export function pointerFill(o: LineCtx & { typed: string; hasPath: boolean; target: PointerTarget | null; vocabWords: ReadonlySet<string> }): Offer | null {
  const m = POINTER.exec(o.typed)
  if (!m || o.hasPath || !o.target) return null
  // Hint study 2026-12-18 (as "it = ?"): a long run-on draft is the AI's to
  // judge — a free line here would hold back its suggested prompt — and "it"
  // after the thing it stands for ("the subscription … research it") is that thing.
  if (wordsOf(o.typed).length >= 15) return null
  if (m[2]!.toLowerCase() !== 'this' && namedBefore(o.typed.slice(0, m.index + m[1]!.length))) return null
  const mine = pathWords(o.target.path)
  const vocab = [...o.vocabWords]
  const other = contentWords(o.typed, 4).some(w => vocab.some(v => wordMatches(w, v)) && !mine.some(p => wordMatches(w, p)))
  if (other) return null
  const word = m[2]!.toLowerCase()
  const add = hi(o.lang) ? ` (@${o.target.path})` : ` (in @${o.target.path})`
  const what = o.target.folder ? (o.target.from === 'turn' ? 'the folder Claude just worked in' : 'the folder you changed') : o.target.from === 'turn' ? 'the file Claude just edited' : 'the one changed file'
  return { kind: 'pointer', lane: 'local', ghost: add, take: { text: add, mode: 'append' }, line: lineUnder({ prefix: o.prefix, verb: '→ add', why: `"${word}" = ${what}`, room: o.room }), ref: o.target.path, path: o.target.path }
}

// 3. Ordered steps: a task of 3 to 5 asks that split cleanly (each 2+
// words), no paste. The one replace: → puts the numbered list in the box.
export function orderedSteps(o: LineCtx & { typed: string; intent: Intent; hasPaste: boolean; stat?: string }): Offer | null {
  if (o.intent !== 'task' || o.hasPaste) return null
  const asks = splitAsks(o.typed)
  if (asks.length < MIN_STEPS || asks.length > MAX_STEPS || asks.some(a => wordsOf(a).length < 2)) return null
  // Hint study 2026-12-18: a run-on draft splits at "also" into pieces that
  // are no asks ("so we can also see the timeline as well"); a numbered list
  // of them is worse than the draft. Only a clean list, each part an ask.
  const isAsk = (a: string) => {
    const w = wordsOf(a)
    return TASK_VERBS.has(w[0] === 'the' || w[0] === 'then' || w[0] === 'please' ? w[1] ?? '' : w[0]!) || HINGLISH_TASK.test(a)
  }
  if (!asks.every(isAsk)) return null
  const lead = hi(o.lang) ? 'Ek ek karke karo, har step ke baad mera ok lo:' : 'Do these one at a time, and wait for my ok after each:'
  const text = `${lead}\n${asks.map((a, i) => `${i + 1}. ${a}`).join('\n')}`
  return {
    kind: 'steps', lane: 'local', ghost: `\n  → ${lead} (${asks.length} steps)`, take: { text, mode: 'replace' },
    line: lineUnder({ prefix: o.prefix, verb: '→ list them', ...(o.stat ? { stat: o.stat } : {}), room: o.room }), ref: 'steps',
  }
}

// 4. Fresh chat: a task, the chat 60%+ full, under 10% of its content words
// shared with the session's last 5 prompts. Not while a turn runs. A line.
export function freshHint(o: LineCtx & { draft: string; intent: Intent; fill: number | undefined; recent: readonly string[]; busy: boolean }): Offer | null {
  if (o.busy || o.intent !== 'task' || o.fill === undefined || o.fill < FRESH_FILL || o.recent.length === 0) return null
  // Hint study 2026-12-18: "it", "this", "the flow we just did" go on with
  // the chat's work, whatever words they use: no new task.
  if (POINTER.test(o.draft) || refersBack(o.draft) || /\b(that|these|those|them)\b/i.test(o.draft)) return null
  const mine = new Set(contentWords(o.draft))
  if (mine.size === 0) return null
  const before = new Set(o.recent.slice(-5).flatMap(p => contentWords(p)))
  const shared = [...mine].filter(w => before.has(w)).length
  if (shared / mine.size >= FRESH_OVERLAP) return null
  const fill = Math.round(o.fill)
  const text = hi(o.lang) ? `naya kaam? pehle /clear · chat ${fill}% bhari hai, har message pe dobara padhi jaati hai` : `new task? /clear first · this chat is ${fill}% full, re-read on every message`
  const line = plainLine(text, o.prefix, o.room)
  return line ? { kind: 'fresh', lane: 'local', ghost: '', line, ref: 'fresh' } : null
}

// Where no model may be asked (aiHints off, no yes): `where` only for an
// unambiguous match, a folder or the one file above the floor.
export function localWhere(o: LineCtx & { hasPath: boolean; ranked: readonly Ranked[] }): Offer | null {
  if (o.hasPath) return null
  const cands = o.ranked.filter(r => r.score > 0)
  const top = cands[0]
  if (!top || !(top.folder !== undefined || cands.length === 1)) return null
  const add = hi(o.lang) ? ` (shayad @${top.file.path})` : ` (likely in @${top.file.path})`
  const why = hi(o.lang) ? 'Claude wahin se shuru karega' : 'Claude starts there instead of searching'
  return { kind: 'where', lane: 'local', ghost: add, take: { text: add, mode: 'append' }, line: lineUnder({ prefix: o.prefix, verb: '→ add', why, room: o.room }), ref: top.file.path, path: top.file.path, ...(top.word ? { word: top.word } : {}) }
}

export type SentPrompt = { text: string; at: number; endAt?: number; interrupted?: boolean; files?: string[] }
const FIXUP_GAP_MS = 10 * 60_000

// The session's fix-ups in a row at the end (the history's rule, lib/turns
// isFixup): within 10 minutes of the last turn's end, and it was cut short,
// reads much like it, or touched its files.
export function fixupStreak(prompts: readonly SentPrompt[]): number {
  let n = 0
  for (let i = prompts.length - 1; i >= 1; i--) {
    const prev = prompts[i - 1]!
    const cur = prompts[i]!
    const close = cur.at - (prev.endAt ?? prev.at) <= FIXUP_GAP_MS
    const fix = close && (prev.interrupted === true || similarity(prev.text, cur.text) >= 0.45 || (cur.files ?? []).some(f => (prev.files ?? []).includes(f)))
    if (!fix) break
    n++
  }
  return n
}
