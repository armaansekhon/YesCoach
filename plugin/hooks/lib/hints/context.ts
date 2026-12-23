// Live refine v3 §3.4, §3.5 and §4.3: the facts the machine knows that the
// person forgot to type (the last turn's failing line, the file "it" means),
// which model kinds are open for a draft (the pre-score: no kind open, no
// call), and the session's result cache. Pure.
import { cleanText } from '../clean'
import { KIND_OF, NO_DONE, NO_WHERE } from './tasks'
import type { Piece, TaskType } from './tasks'
import { hasFinishLine } from '../ideas'
import { scrub } from '../scrub'
import type { Intent } from './gate'
import type { ModelKind, Pack, PackQuote } from './pack'
import type { ModelAnswer } from './parse'
import { contentWords, wordsOf } from './text'

// ---- E1: the last turn's failure.

// The tool uses of a transcript read, as `$.session.messages` returns them.
export type MessageLike = {
  role: 'user' | 'assistant'
  text: string
  toolUses: readonly { tool: string; text?: string; isError?: true }[]
  toolResults?: readonly unknown[]
}

const E1_CHARS = 140
const ERR = /(Error|error:|ERR!|Exception|FAIL|failed|Traceback|error TS\d+|✕|✗)/
const NAMED = /\b\w*(Error|Exception)\b[^\n]*:/
const TS = /error TS\d+/
const EXIT = /^Exit code [1-9]\d*/m
const PLACE = /([\w.-]+\.[A-Za-z]{1,5}):(\d+)/
const ANSI = /\u001b\[[0-9;]*m/g

// The one line a person would paste: a named error (`TypeError: …`), else a
// compiler error, else the first failing line; with the nearest `file:line`
// (its name only) when the line has none. Scrubbed, one line, ≤ 140 chars.
export function failingLine(text: string): string | null {
  const lines = cleanText(text).split('\n').map(l => l.trim()).filter(l => l !== '' && !EXIT.test(l))
  const at = [NAMED, TS, ERR].map(re => lines.findIndex(l => re.test(l))).find(i => i >= 0)
  if (at === undefined) return null
  let line = lines[at]!.replace(/\s+/g, ' ')
  if (!PLACE.test(line)) {
    const near = [...lines.slice(at + 1), ...lines.slice(0, at).reverse()].map(l => PLACE.exec(l)).find(m => m !== null)
    if (near) line += ` (${near[1]!.split('/').pop()}:${near[2]})`
  }
  line = scrub(line)
  const cs = Array.from(line)
  if (cs.length <= E1_CHARS) return line
  const place = / \([^()]+:\d+\)$/.exec(line)?.[0] ?? ''
  return `${cs.slice(0, E1_CHARS - Array.from(place).length - 1).join('').trimEnd()}…${place}`
}

// §4.3 E1: from the last turn only (the rows after the person's last
// prompt), the newest shell run decides: failed (an error, or a non-zero
// exit) gives its failing line, passed gives none. With no shell run, the
// newest tool error that reads like a failure. Never from Claude's prose.
export function lastFailure(messages: readonly MessageLike[]): string | null {
  let from = 0
  messages.forEach((m, i) => {
    if (m.role === 'user' && m.text.trim() !== '' && !(m.toolResults && m.toolResults.length > 0)) from = i + 1
  })
  const uses = messages.slice(from).filter(m => m.role === 'assistant').flatMap(m => m.toolUses).filter(u => u.text !== undefined)
  for (let i = uses.length - 1; i >= 0; i--) {
    const u = uses[i]!
    if (u.tool === 'Bash') return u.isError || EXIT.test(u.text!) ? failingLine(u.text!) : null
    if (u.isError && ERR.test(u.text!)) return failingLine(u.text!)
  }
  return null
}

// ---- "it" / "isko": the one file it most likely means.

// `from`: the last turn's edits, or the changed files.
export type PointerTarget = { path: string; folder: boolean; from: 'turn' | 'changed' }
const parent = (p: string) => p.split('/').slice(0, -1).join('/')

// §3.3.2: the file Claude edited in the last turn (if it edited one), else
// the one changed file; two in one folder point at the folder. Repo-relative.
export function pointerCandidates(lastTurnFiles: readonly string[], changed: readonly string[]): PointerTarget | null {
  for (const [list, from] of [[lastTurnFiles, 'turn'], [changed, 'changed']] as const) {
    const files = [...new Set(list)]
    if (files.length === 0) continue
    if (files.length === 1) return { path: files[0]!, folder: false, from }
    if (files.length === 2 && parent(files[0]!) !== '' && parent(files[0]!) === parent(files[1]!)) return { path: `${parent(files[0]!)}/`, folder: true, from }
    return null
  }
  return null
}

// ---- §3.5 the pre-score: which model kinds are open for this draft.

const SCOPE = /\b(whole|all|everything|entire|refactor|migrate|poora|pura|saara|sara|sab)\b/i
const SHAPE_START = /^(explain|how|why|samjhao|kaise)\b/i
const FAILS = /\b(fail|fails|failing|failed|broken|breaks|crash|crashes|error|errors|still|not working|nahi chal)\b/i

export type OpenInput = {
  // The typed draft.
  typed: string
  intent: Intent
  // The draft has an @path or names a known path.
  hasPath: boolean
  busy: boolean
  hasPaste: boolean
  // Where-candidates above the floor (the last turn's files not counted).
  candidates: number
  quote?: PackQuote
  // The person's finish-line stat applies (S1, n ≥ 8).
  finishStat: boolean
  // E1, when the last turn failed.
  error?: string
  // Plan 2e: the task's type and what its checklist misses.
  taskType?: TaskType
  missing?: readonly Piece[]
}

export function openKinds(o: OpenInput): ModelKind[] {
  const words = wordsOf(o.typed).length
  const task = o.intent === 'task'
  const question = o.intent === 'question'
  const open = new Set<ModelKind>()
  const finish = hasFinishLine(o.typed)
  // Plan 2e: a typed task other than code opens only for its checklist
  // (below); code keeps v4.
  const typed = o.taskType !== undefined && o.taskType !== 'code' && o.missing !== undefined && words >= 3
  // Any task without a finish line, from 3 words ("isko thoda theek karo" too).
  if (task && !finish && words >= 3 && !typed) open.add('done')
  // Hint study 2026-12-18: only where the checklist misses a file (mid-chat,
  // "it" is the chat's, and a type without files has none to miss).
  if (!o.hasPath && o.candidates > 0 && (o.missing === undefined || o.missing.includes('where'))) open.add('where')
  // Reuse: their own past tail, as done for a task, as shape for a question.
  if (o.quote && task && !finish) open.add('done')
  if (o.quote && question) open.add('shape')
  if (task && !o.busy && (SCOPE.test(o.typed) || (o.candidates === 0 && !o.hasPath && words >= 12))) open.add('plan')
  if (question && (SHAPE_START.test(o.typed.trim()) || /\bsamjhao\b/i.test(o.typed))) open.add('shape')
  // A short open question with nothing to point at: its answer's size or form
  // is the one thing worth adding ("what is today dsr" → "list each item in one line").
  if (question && !o.hasPath && words >= 3) open.add('shape')
  if (o.error && !o.busy && !o.hasPaste && FAILS.test(o.typed)) open.add('error')
  // Plan 2e: the task type's checklist (2e review #3, cost). Only its top two
  // missing pieces that can be added here open a call: a file needs a
  // candidate, the error needs E1. `goal` alone never opens 'plan' (the SCOPE
  // / 12-word rule above still does). Types whose answer is text never get
  // 'done'; types without files never get 'where'.
  if (o.taskType && o.missing && words >= 3) {
    if (typed) {
      const addable = o.missing.filter(p => p !== 'goal' && (p !== 'where' || (!o.hasPath && o.candidates > 0)) && (p !== 'error' || open.has('error')))
      for (const p of addable.slice(0, 2)) {
        const k = KIND_OF[p]
        if (k === 'shape' || (k === 'plan' && !o.busy)) open.add(k)
        if (k === 'done' && !finish && !NO_DONE.has(o.taskType)) open.add('done')
      }
    }
    if (NO_DONE.has(o.taskType)) open.delete('done')
    // Live run 2026-12-18: a DSR was offered files. No file for a type without one.
    if (NO_WHERE.has(o.taskType)) open.delete('where')
  }
  return (['where', 'done', 'error', 'plan', 'shape'] as const).filter(k => open.has(k))
}

// ---- §3.4 the result cache: the last 20 answers, by the draft's words.

// `typed`: the draft exactly as the answer was made for it (a best version
// stands only for that draft).
export type CacheEntry = { key: string; typed: string; answer: ModelAnswer; pack: Pack }
export const CACHE_SIZE = 20

export const cacheKey = (typed: string): string => wordsOf(typed).join(' ')

// The same draft again (an answer of none included), or an answer for a
// draft whose words start this one, while its addition is not in it yet.
export function cacheFind(entries: readonly CacheEntry[], typed: string): { entry: CacheEntry; how: 'exact' | 'prefix' } | null {
  const key = cacheKey(typed)
  const exact = entries.find(e => e.key === key)
  if (exact) return { entry: exact, how: 'exact' }
  const mine = new Set(contentWords(typed))
  for (let i = entries.length - 1; i >= 0; i--) {
    const e = entries[i]!
    // Hint study 2026-12-18: an answer with no ending to give (its best
    // version was for the shorter draft) would only block a fresh look.
    if (e.answer.k === 'none' || e.answer.add.trim() === '' || e.key === '' || !key.startsWith(`${e.key} `)) continue
    // Live run 2026-12-18: a run-on draft that grew by more than a few words
    // says something new: it gets its own look.
    if (contentWords(key.slice(e.key.length)).length > 3) continue
    const added = contentWords(e.answer.add.replace(/\{[FPE]\d\}/g, ' '))
    if (added.length > 0 && added.every(w => mine.has(w))) continue
    return { entry: e, how: 'prefix' }
  }
  return null
}

export function cachePut(entries: readonly CacheEntry[], entry: CacheEntry): CacheEntry[] {
  return [...entries.filter(e => e.key !== entry.key), entry].slice(-CACHE_SIZE)
}

// Claude's last answer, its first line (≤ 160 chars): what "it"/"this" refer
// to. Scrubbed, as everything that may leave the machine is (it can quote a
// secret from tool output).
export function lastReplyLine(messages: readonly { role: string; text: string }[]): string | null {
  for (let i = messages.length - 1; i >= 0; i--) {
    const m = messages[i]!
    if (m.role === 'assistant' && m.text.trim() !== '') {
      const line = scrub(m.text.trim().split('\n')[0]!.trim())
      return Array.from(line).length > 160 ? `${Array.from(line).slice(0, 159).join('')}…` : line
    }
  }
  return null
}
