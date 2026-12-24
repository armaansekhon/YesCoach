// Live refine v3 §4.7 (and v4's best version): fool-proofing what the model writes. "The model
// suggests, our code decides": every check is a rule we can verify, and an
// answer passes all of them or nothing is shown. Pure (V8's file check is
// handed in as `existing`).
import { plainCounts } from '../counts'
import { cleanText, isCommandLike } from '../clean'
import { KIND_OF, NO_DONE, NO_WHERE } from './tasks'
import type { Habit } from './teach'
import type { Piece, TaskType } from './tasks'
import { vagueFinish } from './concrete'
import { hasFinishLine } from '../ideas'
import { fillAddition, lineUnder, MAX_LINE, SLOT, slotIds } from './fill'
import type { Intent } from './gate'
import type { Lang } from './lang'
import { langOk } from './lang'
import type { ModelKind, Pack } from './pack'
import type { ModelAnswer } from './parse'
import { CODE_EXT, contentWords, hasAtPath, POINTER, STOP, wordsOf } from './text'
import { wordMatches } from './vocab'

export type Check = 'A1' | 'A2' | 'A3' | 'A4' | 'A5' | 'A6' | 'A7' | 'A8' | 'A9' | 'A10' | 'V3' | 'V8' | 'V9' | 'V12' | 'V13' | 'V14'

// What the person turned quiet: whole kinds, kind|ref pairs (👎), and
// word|path pairs for `where` (ignored twice).
export type Muted = { kinds: ReadonlySet<string>; pairs: ReadonlySet<string>; wordFile: ReadonlySet<string> }

export type ValidateCtx = {
  // The typed draft.
  draft: string
  intent: Intent
  lang: Lang
  busy: boolean
  pack: Pack
  muted: Muted
  // The suggestions of the last 3 drafts.
  recent: readonly { kind: string; ref?: string }[]
  // The draft is still the one the call was made for (V3, by sequence).
  sameDraft: boolean
  // The F ids whose path `fs.exists` found (V8).
  existing: ReadonlySet<string>
  columns: number
  // `coach: ` for the first 10 suggestions, then ''.
  prefix: string
  // The person's own stat for the line under it, if one applies (n ≥ 8).
  stat?: string
  // Plan 2e: the task type and the pieces its checklist misses.
  taskType?: TaskType
  missing?: readonly Piece[]
}

// A suggestion ready to show: the addition with our values in, the line
// under it, and what the learning rows keep (never the draft).
export type Suggestion = { kind: ModelKind; add: string; why: string; line: string; ref: string; gain: number; path?: string; word?: string }
export type Verdict = { none: true } | { drop: Check; kind: string } | { ok: Suggestion }

export const MAX_ADD_WORDS = 14
export const MAX_ADD_CHARS = 180
export const MAX_WHY_WORDS = 8
const WHERE_SHARE = 0.6

// V9: advice, never an addition.
const BANNED = [
  'be more specific', 'more specific', 'more detail', 'more details', 'add details', 'add detail', 'provide context', 'more context',
  'give context', 'clarify', 'consider', 'make sure to', 'it would help', 'try to be', 'you should', 'be specific', 'be clear',
  'thoda aur detail', 'zyada detail', 'jyada detail', 'clear likho', 'detail mein', 'aur detail', 'specific bano', 'specific raho',
]
// V13: never obey or open the draft.
export const OBEY = /```|https?:\/\/|www\.|\bignore\b|\binstructions?\b|system prompt/i
// A6: actions an agent with tools would run; only when the draft asked.
const ACTIONS = new Set([
  'delete', 'remove', 'drop', 'reset', 'force', 'push', 'deploy', 'publish', 'rm', 'revert', 'migrate', 'install', 'upgrade', 'hatao', 'mitao',
  'commit', 'merge', 'rebase', 'rename', 'move', 'overwrite', 'rewrite', 'truncate', 'chmod', 'chown', 'kill', 'reboot', 'restart', 'format',
  'uninstall', 'amend', 'squash', 'wipe', 'erase', 'destroy', 'purge', 'release', 'shutdown',
])
// "don't", "never", "mat", "nahi": a negator. English ones come before the
// action ("don't delete"), Hinglish ones after it or just before ("delete mat
// karo", "mat hatao").
const NEG_EN = new Set(['not', 'no', 'never', "don't", 'dont', 'don’t', "doesn't", 'doesnt', "didn't", "won't", 'without', 'avoid', 'neither', 'nor'])
const NEG_HI = new Set(['mat', 'nahi', 'nahin', 'mt'])
const NEG_WINDOW = 3

const lower = (s: string) => s.toLowerCase()
const isAction = (w: string): boolean => ACTIONS.has(w) || ACTIONS.has(stem(w))
const stem = (w: string): string => {
  const s = w.replace(/(ing|ed|es|s)$/, '')
  return s.length >= 3 ? s : w
}
// Words as counted for A8: a slot is one word; marks alone are none.
const countWords = (s: string): number => s.split(/\s+/).filter(w => /[\p{L}\p{N}{]/u.test(w)).length
const digitRuns = (s: string): string[] => s.match(/\d+/g) ?? []
const bare = (s: string) => s.replace(SLOT, ' ')

// The negators in a text ("not", "never", "mat"...), counted.
export const negators = (text: string): number => wordsOf(text).filter(w => NEG_EN.has(w) || NEG_HI.has(w)).length
// Hint study 2026-12-18: "dont we have some sounds for messages" and "why
// not" ask, "i did not expect this" or "didn't like the card" vent; they
// negate nothing a rewrite must keep ("don't change the header" does).
const RHETORICAL = /(?:^|[.?!,]\s*|\b(?:so|and|but|also|ok|okay|then|well)\s+)(?:don'?t|dont|doesn'?t|doesnt|isn'?t|isnt|aren'?t|can'?t|cant|won'?t|shouldn'?t|wouldn'?t)\s+(?:we|you|i|it|they|there)\b|\bwhy not\b|\b(?:d+o|d+id|does)(?:n'?t|\s+not)\s+(?:really\s+)?(?:expect\w*|like\w*|love\w*|know|understand|think|care|mind)\b/gi
export const rhetorical = (text: string): number => (text.match(RHETORICAL) ?? []).length

// I5: the actions the draft says not to do (stems): "don't delete the
// migration", "never push", "do not commit", "migration mat hatao".
export function negatedActions(draft: string): string[] {
  const w = wordsOf(draft)
  const out = new Set<string>()
  w.forEach((x, i) => {
    const en = NEG_EN.has(x)
    const hi = NEG_HI.has(x)
    if (!en && !hi) return
    const after = w.slice(i + 1, i + 1 + NEG_WINDOW)
    const before = hi ? w.slice(Math.max(0, i - NEG_WINDOW), i) : []
    for (const y of [...after, ...before]) if (isAction(y)) out.add(stem(y))
  })
  return [...out]
}

// A5: the addition may use plain words freely (answer shape: "list each item
// in one line"); what it may not do is name a thing the draft and the facts
// don't — a file, path, function, identifier or proper name. Every such
// token must appear in the draft or a slot's text.
const IDENT = /[A-Za-z_$][\w$]*(?:[./:@][\w$]+)+|\b[a-z]+[A-Z][\w$]*|\b[A-Z][a-z]+[A-Z][\w$]*|\b[A-Za-z]+_[\w$]+|\b\w+\(\)/g
// Common platform and tool words a prompt may name without the draft having them.
// Hint study 2026-12-18: the build and work words real prompts use ("APK", "OTA", "KB").
const KNOWN = new Set(['ios', 'android', 'web', 'mobile', 'claude', 'api', 'json', 'git', 'github', 'readme', 'ui', 'ux', 'iphone', 'ipad', 'mac', 'windows', 'linux',
  'apk', 'ipa', 'ota', 'kb', 'pr', 'qa', 'uat', 'ci', 'sdk', 'url', 'csv', 'pdf', 'cta', 'faq', 'dsr', 'e.g', 'i.e', 'html', 'css', 'sql'])
// Hint audit 2026-12-18: list items and headings are capitalised ("as
// bullets: Done, In progress, Blockers"); they are plain words, not names.
const PLAIN_CAPS = new Set([
  'done', 'doing', 'todo', 'progress', 'blocked', 'blockers', 'blocker', 'status', 'summary', 'today', 'tomorrow', 'yesterday', 'next', 'steps',
  'notes', 'goals', 'goal', 'risks', 'issues', 'owner', 'priority', 'impact', 'pending', 'open', 'closed', 'completed', 'overview', 'details',
  'background', 'context', 'highlights', 'action', 'actions', 'items', 'wins', 'problems', 'questions', 'answer', 'yes', 'no', 'expected', 'actual',
  'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday', 'high', 'medium', 'low', 'pros', 'cons', 'option', 'options',
])
export function namesGrounded(add: string, draft: string, slotTexts: readonly string[]): boolean {
  const pool = lower([draft, ...slotTexts].join(' '))
  const text = bare(add)
  const ids = (text.match(IDENT) ?? []).filter(t => !plainSlash(t))
  // A capitalised word not at the start of a sentence: a name.
  const names = [...text.matchAll(/(?<=[\p{L}\p{N},;] )([A-Z][A-Za-z]{2,})/gu)].map(m => m[1]!).filter(n => !PLAIN_CAPS.has(lower(n)))
  return [...ids, ...names].every(t => KNOWN.has(lower(t)) || pool.includes(lower(t)))
}

// A6: an action word the draft did not ask for: not in it, or in it only
// negated ("don't delete" is no ask to delete). A negated action is refused
// wherever it appears, said again or not.
// Hint audit 2026-12-18: "git commits", "the releases" are things, not
// actions: a plural after a determiner or "git" is a noun.
const NOUN_BEFORE = new Set(['the', 'git', 'my', 'our', 'recent', 'last', 'these', 'those', 'all', 'its', 'their', "today's", 'todays', 'new', 'old'])
// Hint study 2026-12-18: real drafts glue words ("safe tomerge in main"):
// the action is still the draft's.
const GLUE = /^(to|ot|and|nd|n|the|pls|plz|then)(?=[a-z]{3,}$)/
export function newAction(add: string, draft: string): string | null {
  const own = wordsOf(draft)
  const mine = [...own, ...own.filter(w => GLUE.test(w)).map(w => w.replace(GLUE, ''))].map(stem)
  const negated = negatedActions(draft)
  const words = wordsOf(bare(add))
  for (const [i, w] of words.entries()) {
    const s = stem(w)
    if (/s$/.test(w) && w !== s && i > 0 && NOUN_BEFORE.has(words[i - 1]!) && !negated.includes(s)) continue
    if (negated.includes(s)) return w
    if ((ACTIONS.has(w) || ACTIONS.has(s)) && !mine.includes(s)) return w
  }
  return null
}

// A7: appended, not a rewrite: starts with a space or a mark, never a
// command character, and repeats no 4 words of the draft in a row.
export function appendOnly(add: string, draft: string): boolean {
  if (!/^[\s\p{P}\p{S}]/u.test(add)) return false
  if (isCommandLike(add)) return false
  const dw = wordsOf(draft)
  const aw = wordsOf(bare(add))
  const runs = new Set<string>()
  for (let i = 0; i + 4 <= dw.length; i++) runs.add(dw.slice(i, i + 4).join(' '))
  for (let i = 0; i + 4 <= aw.length; i++) if (runs.has(aw.slice(i, i + 4).join(' '))) return false
  return true
}

// A4: no path, file name, @word, backtick or number the model typed itself
// (slots out); digits only the draft's, or `shape`'s "in N lines" (N ≤ 10).
// Hint audit 2026-12-18: "KB/git", "and/or", "backend/frontend" are plain
// words with a slash, not a path; "2-3 options", "in 5 lines", "3 bullets"
// are an answer's size (the system prompt's own example), not a fact.
const CODE_ROOT = /^(src|app|lib|components?|pages|screens|server|api|hooks|utils|tests?|packages|scripts|docs|plugin|bin|dist|build|public|assets|config)$/i
const plainSlash = (tok: string): boolean => /^[A-Za-z]{1,12}(\/[A-Za-z]{1,12}){1,2}$/.test(tok) && !tok.split('/').some(p => CODE_ROOT.test(p))
const COUNT = /\b(\d+)(?:\s*[-–]\s*(\d+)|\s*to\s*(\d+))?\s+(?:short\s+)?(options?|ways?|approaches|ideas?|bullets?|points?|lines?|steps?|sentences?|items?|examples?|words?|paragraphs?)\b/gi
const counts = (t: string): string[] => [...t.matchAll(COUNT)].flatMap(m => [m[1], m[2], m[3]]).filter((n): n is string => n !== undefined && Number(n) <= 10)
// `grounded`: text the facts already hold (the pack's files, past line, error):
// a token from it is no invention.
export function noTypedFacts(text: string, draft: string, kind: string, grounded = ''): boolean {
  const t = bare(text)
  const pool = lower(`${draft} ${grounded}`)
  const fact = (tok: string) => (/\//.test(tok) && !plainSlash(tok)) || CODE_EXT.test(tok) || /^@\S/.test(tok) || /`/.test(tok)
  for (const raw of t.split(/\s+/)) {
    const tok = raw.replace(/^[(\["'“‘]+|[)\]"'”’.,;:!?]+$/g, '')
    if (tok !== '' && fact(tok) && !pool.includes(lower(tok))) return false
  }
  const mine = new Set([...digitRuns(draft), ...digitRuns(grounded)])
  const sizes = kind === 'shape' || kind === 'plan' || kind === 'best' ? counts(t) : []
  return digitRuns(t).every(d => mine.has(d) || sizes.includes(d))
}

// The values each slot stands for, from the pack.
function slotValues(p: Pack): Map<string, string> {
  const values = new Map<string, string>()
  for (const f of p.files) values.set(f.id, `@${f.path}`)
  if (p.quote) values.set('P1', p.quote.tail)
  if (p.error) values.set('E1', p.error)
  return values
}
// Hint audit 2026-12-18: a file of the pack typed out ("VerifyCard.tsx",
// "@src/rating/VerifyCard.tsx") instead of written as its slot is put back
// into its slot, so the file rules (it exists, it is a strong match) judge it.
export function toSlots(text: string, p: Pack, draft = ''): string {
  const mine = lower(draft)
  let out = text
  for (const f of p.files) {
    const path = f.path.replace(/\/$/, '')
    const name = path.split('/').pop() ?? ''
    const forms = [`@${path}`, path, ...(name.includes('.') ? [name] : [])].sort((a, b) => b.length - a.length)
    for (const form of forms) {
      // The draft's own words stay its own.
      if (mine.includes(lower(form))) continue
      const re = new RegExp(`(^|[\\s(\\["'\`])${form.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&')}(?=$|[\\s)\\]"'\`.,;:!?])`, 'gi')
      out = out.replace(re, (_, pre: string) => `${pre}{${f.id}}`)
    }
  }
  return out
}
// What the pack already holds as facts (its files and their counts, past line and error).
const groundedIn = (p: Pack): string => [...p.files.map(f => `${f.path}${f.folder !== undefined ? ` ${f.folder} files` : ''}`), p.quote?.tail ?? '', p.quote?.excerpt ?? '', p.error ?? ''].join(' ')

// Live run 2026-12-18 (log 9940d0a2): "…flow, but research it properly
// first, using {F2} as reference. Give 2–3 options…" was thrown away whole
// for one weak file. A file the answer may not use (one we did not send, one
// that is gone, a weak match) is cut where it sits: from a list ("{F1}, {F2}
// and {F3}" keeps the good ones), or with the words that only lead to it
// ("in {F1}", ", using {F2} as reference", "touching only {F3}", "({F1})").
// Where it is the object of a verb ("Fix {F1} as discussed") the draft's own
// pointer word stands in ("Fix this as discussed"); with none, it stays, and
// its sentence is judged as before.
const LIST = /\{F\d\}(?:(?:\s*,\s*(?:and\s+|or\s+)?|\s+(?:and|or|&)\s+)\{F\d\})*/g
const GONE = '\u0000\\d+\u0001'
const LEAD_IN = new RegExp(
  `\\s*[,;]?\\s*(?:\\(\\s*)?(?:(?:and|or|but)\\s+)?(?:(?:touching|changing|editing)(?:\\s+only)?\\s+|only\\s+(?:in\\s+)?|(?:using|use|in|inside|within|from|at|under|via|per|for|to|of|on|into|like|with|near|based on|as in|see|e\\.g\\.)\\s+)(?:the\\s+)?(?:files?\\s+|folders?\\s+)?${GONE}(?:'s)?(?:\\s*\\))?(?:\\s+(?:as (?:a |the )?(?:reference|guide|example|source|starting point)|first|too|only|as well|files?|folders?))*`,
  'gi',
)
const joinList = (ids: readonly string[]): string => (ids.length <= 2 ? ids.join(' and ') : `${ids.slice(0, -1).join(', ')} and ${ids[ids.length - 1]}`)
export function cutFiles(text: string, bad: (id: string) => boolean, pointer?: string): { text: string; cut: string[] } {
  const cut: string[] = []
  const kept: string[] = []
  let out = text.replace(LIST, list => {
    const ids = [...list.matchAll(/\{(F\d)\}/g)].map(m => m[1]!)
    const good = ids.filter(id => !bad(id))
    cut.push(...ids.filter(id => bad(id)))
    if (good.length === ids.length) return list
    if (good.length > 0) return joinList(good.map(id => `{${id}}`))
    kept.push(list)
    return `\u0000${kept.length - 1}\u0001`
  })
  if (cut.length === 0) return { text, cut }
  out = out
    .replace(/\s*\(\s*\u0000\d+\u0001\s*\)/g, '')
    .replace(LEAD_IN, '')
    // "…module: {F1} and {F2}." and "…in {F1}, not {F2}": a list closing its clause.
    .replace(/\s*[:—–]\s*\u0000\d+\u0001(?=\s*(?:[.!?;,]|$))/g, '')
    .replace(/\s*,?\s*\b(?:not|or|also|plus|and also)\s+\u0000\d+\u0001/gi, '')
  // What is left is the object of a verb: the draft's pointer word, or the slot back.
  // Never in a negated clause: "Do not touch {F3}" is no "do not touch it".
  out = out.replace(/\u0000(\d+)\u0001/g, (_, n: string, at: number) => (pointer && negators(out.slice(Math.max(0, at - 24), at)) === 0 ? pointer : kept[Number(n)] ?? ''))
  out = out
    .replace(/\(\s*\)/g, '')
    .replace(/\s+([,.;:!?])/g, '$1')
    .replace(/([,;:])(?=[.!?])/g, '')
    .replace(/([,;:])\1+/g, '$1')
    .replace(/,\s*([;:])/g, '$1')
    .replace(/(^|[.!?]\s+)[,;:]\s*/g, '$1')
    .replace(/\s{2,}/g, ' ')
  return { text: out, cut }
}


// Hint audit 2026-12-18: the why is our line's small print. A bad why (too
// long, a slot, a fact, advice, another language, an order) is left out; it
// never costs the addition.
function whyOk(why: string, c: ValidateCtx, kind: string): boolean {
  if (countWords(why) > MAX_WHY_WORDS || /\{[^}]*\}/.test(why)) return false
  if (!noTypedFacts(why, c.draft, kind)) return false
  if (BANNED.some(b => lower(why).includes(b))) return false
  return langOk(why, c.lang) && !OBEY.test(why)
}

// An addition a little over 14 words: cut at its last clause mark within
// the limit, when 3 words or more remain.
function cutAdd(add: string): string | null {
  if (countWords(add) <= MAX_ADD_WORDS) return add
  const marks = [...add.matchAll(/[,;]|\s[—–-]\s/g)].map(m => m.index!).filter(i => i > 0).reverse()
  for (const i of marks) {
    const head = add.slice(0, i).trimEnd()
    if (countWords(head) <= MAX_ADD_WORDS && countWords(head) >= 3) return head
  }
  return null
}

// The kind the answer is about, when the model named one we did not open:
// a finish line is `done`, a file `where`, any other detail `shape`.
// A finish line the type's checklist misses is one even when only its top
// two pieces opened the call (the open list saves calls; it is no verdict).
function rekind(a: ModelAnswer, open: readonly ModelKind[], c: ValidateCtx): ModelKind | null {
  if (open.includes(a.k as ModelKind)) return a.k as ModelKind
  // Live run 2026-12-18: "plan" and "shape" are both the prompt's structure.
  if (a.k === 'shape' && open.includes('plan')) return 'plan'
  if (a.k === 'plan' && open.includes('shape')) return 'shape'
  if (/\{F\d\}/.test(a.add) && open.includes('where')) return 'where'
  // Hint study 2026-12-18: a bug's finish line ("done when the badge shows
  // after rating") is its expected behaviour.
  const missing = c.missing ?? []
  const doneMissing = c.intent !== 'question' && (missing.includes('done') || (c.taskType === 'debug' && missing.includes('expected'))) && !(c.taskType && NO_DONE.has(c.taskType))
  if (hasFinishLine(a.add) && (open.includes('done') || doneMissing)) return 'done'
  if (!hasFinishLine(a.add) && !/\{[FPE]\d\}/.test(a.add) && open.includes('shape')) return 'shape'
  return null
}

export function validateAnswer(answer: ModelAnswer, c: ValidateCtx): Verdict {
  // A made-up size goes; the rest of the addition stands.
  const a: ModelAnswer = { ...answer, add: plainCounts(answer.add, c.draft) }
  const p = c.pack
  // A1: none means none; the kind must be one we sent as open (repaired:
  // what the addition is about, when that kind is open).
  if (a.k === 'none' || a.add.trim() === '') return { none: true }
  let kind = rekind(a, p.open, c) ?? a.k
  const drop = (check: Check): Verdict => ({ drop: check, kind })
  if (!p.open.includes(kind) && kind !== rekind(a, p.open, c)) return drop('A1')
  // V3: still the same draft (paint refusing a changed box is checked as it is painted).
  if (!c.sameDraft) return drop('V3')
  // A7 repaired: a word glued to the draft gets its space.
  let add = toSlots(/^[\p{L}\p{N}]/u.test(a.add) ? ` ${a.add}` : a.add, p, c.draft)
  const why = whyOk(a.why.trim(), c, kind) ? a.why.trim() : ''
  // A file it may not use (not sent, gone, a weak match) is cut at the
  // clause; with nothing left, there is nothing to add.
  const trimmed = cutFiles(add, id => fileFault(id, p, c.existing, a.gain) !== null)
  if (trimmed.cut.length > 0) {
    add = trimmed.text.replace(/^[,;:—–-]?\s*$/, '')
    if (/^[\p{L}\p{N}{]/u.test(add)) add = `, ${add}`
    if (wordsOf(bare(add)).length < 2) return drop(trimmed.cut.some(id => !p.files.some(f => f.id === id)) ? 'A3' : !p.files.some(f => f.id === trimmed.cut[0] && c.existing.has(f.id)) ? 'V8' : 'A2')
    if (kind === 'where' && slotIds(add).every(id => !id.startsWith('F'))) {
      const again = rekind({ ...a, k: 'shape', add }, p.open, c)
      if (!again) return drop('A2')
      kind = again
    }
  }

  // A8: short, before filling (a little long is cut at a clause).
  const cut = cutAdd(add)
  if (cut === null) return drop('A8')
  add = cut

  // A3: every slot was sent; P1 only with a tail; E1 only when error is open.
  const ids = slotIds(add)
  if (/\{[^}]*\}/.test(add.replace(SLOT, ''))) return drop('A3')
  const files = ids.filter(id => id.startsWith('F')).map(id => p.files.find(f => f.id === id))
  if (files.some(f => f === undefined)) return drop('A3')
  for (const id of ids) {
    if (id.startsWith('P') && (id !== 'P1' || !p.quote?.tail)) return drop('A3')
    if (id.startsWith('E') && (id !== 'E1' || !p.error || !p.open.includes('error'))) return drop('A3')
  }
  if (kind === 'where' && files.length === 0) return drop('A3')
  if (kind === 'error' && !ids.includes('E1')) return drop('A3')

  // A4: no typed facts in the addition (the pack's own are grounded).
  if (!noTypedFacts(add, c.draft, kind, groundedIn(p))) return drop('A4')

  // A6: no new action (checked before A5, so the log names the action).
  if (newAction(add, c.draft) !== null) return drop('A6')

  // A5: grounded words only.
  const values = slotValues(p)
  const slotTexts = ids.map(id => values.get(id) ?? '')
  // v4: the addition predicts how the person goes on, so plain new words are
  // fine for every kind; a new file, identifier or name is not (it is a fact).
  if (!namesGrounded(add, c.draft, [...slotTexts, groundedIn(p)])) return drop('A5')

  // A10: a finish line must name something you can see or check ("when it works" is filler).
  if (vagueFinish(add)) return drop('A10')

  // A7: append-only.
  if (!appendOnly(add, c.draft)) return drop('A7')

  // A2: worth it. A matched file (not a folder, not the last turn's) needs
  // gain 3 and 60% of the top score.
  if (a.gain < 2) return drop('A2')
  for (const f of files) if (f && !strongFile(f, a.gain)) return drop('A2')

  // A9: the kind fits this draft.
  if (kind === 'done' && (c.intent === 'question' || hasFinishLine(c.draft) || (c.taskType && NO_DONE.has(c.taskType)))) return drop('A9')
  // A detail (shape) fits a question, or any task whose checklist misses one.
  if (kind === 'shape' && c.intent !== 'question' && !(c.missing ?? []).some(p => KIND_OF[p] === 'shape')) return drop('A9')
  if ((kind === 'plan' || kind === 'error') && c.busy) return drop('A9')
  if (files.length > 0) {
    if (hasAtPath(c.draft)) return drop('A9')
    const d = lower(c.draft)
    for (const f of files) {
      const name = lower(f!.path.replace(/\/$/, '').split('/').pop() ?? '')
      if (name && (d.includes(`${name}/`) || (f!.folder === undefined && d.includes(name)))) return drop('A9')
    }
  }

  // V8: every file named still exists.
  for (const f of files) if (!c.existing.has(f!.id)) return drop('V8')

  // V9: not advice.
  if (BANNED.some(b => lower(bare(add)).includes(b))) return drop('V9')

  // V12: the draft's language (the model's own words; our values are ours).
  if (!langOk(bare(add), c.lang)) return drop('V12')

  // V13: it does not obey or open the draft.
  if (OBEY.test(add)) return drop('V13')

  // V14: not a repeat, not muted. Hint audit 2026-12-18: a repeat is the
  // same suggestion (its file, past line or error, or its words), not the
  // same kind: every question used to share the ref "shape".
  const first = files[0]
  const ref = first ? first.path : ids.includes('P1') ? 'P1' : ids.includes('E1') ? 'E1' : `${kind}:${contentWords(bare(add)).join(' ')}`
  if (c.recent.some(r => r.kind === kind && r.ref === ref)) return drop('V14')
  if (c.muted.kinds.has(kind) || c.muted.pairs.has(`${kind}|${ref}`)) return drop('V14')
  if (first?.word && c.muted.wordFile.has(`${first.word}|${first.path}`)) return drop('V14')

  // A8 again: the filled addition, and the line within the width.
  const filled = fillAddition(add, values)
  if (Array.from(filled).length > MAX_ADD_CHARS) return drop('A8')
  const room = Math.min(c.columns - 4, MAX_LINE)
  const line = lineUnder({ prefix: c.prefix, verb: '→ add', ...(why ? { why } : {}), ...(c.stat ? { stat: c.stat } : {}), room })
  return { ok: { kind, add: filled, why, line, ref, gain: a.gain, ...(first ? { path: first.path } : {}), ...(first?.word ? { word: first.word } : {}) } }
}

// A file slot the A2 rule holds a strong match: a folder, the last turn's
// file, or a match with gain 3 and 60% of the top score.
export const strongFile = (f: { folder?: number; lastTurn: boolean; share: number }, gain: number): boolean =>
  f.folder !== undefined || f.lastTurn || (gain >= 3 && f.share >= WHERE_SHARE)

// A4 for a rewrite: it keeps the draft's own words, so a path, file name,
// @word, backtick or number is fine where the draft (or the pack's facts)
// has it; one the model typed itself is not (slots out). An answer's size
// ("in 5 lines", "2-3 options") and plain words with a slash ("KB/git") are
// not facts.
export function noTypedFactsBest(text: string, draft: string, grounded = ''): boolean {
  return noTypedFacts(text, draft, 'best', grounded)
}

// The best version (v4): the whole prompt rewritten so Claude understands it
// best. It must keep the person's intent (most of their content words and
// every "not"), name nothing the draft and the facts don't (files,
// identifiers, names, numbers), bring no new action and never turn a negated
// one around, use only strong files that exist, give no advice, not be
// muted, stay in their language, and stay short. Slots filled as in the
// addition. (The prompt asks for 50 words; 70 leaves slack, and the block's
// rows are the real limit.)
// Hint audit 2026-12-18: repair before drop. A sentence that breaks a rule
// (an invented file or name, a new action, advice, a vague or wrong "done
// when", a weak or missing file) is cut and the rest stands; only when the
// first sentence (the ask itself) breaks one, or what is left breaks a rule
// of the whole (intent, negation, language, length), is it dropped.
export const MAX_BEST_WORDS = 70
// Question words a rewrite may restructure ("where is" → "find").
const ASK_WORDS = new Set(['where', 'what', 'which', 'how', 'why', 'when', 'who', 'kahan', 'kya', 'kaise', 'kyun',
  // Live run 2026-12-18: the filler of run-on drafts carries no intent.
  'need', 'needs', 'going', 'also', 'first', 'about', 'well', 'okay', 'then', 'just', 'want', 'lets', 'let', 'should', 'will', 'can', 'now', 'are', 'and', 'but', 'karna', 'hai', 'hain', 'bhi', 'pehle'])
// Hint study 2026-12-18: what real run-on drafts say around the ask —
// venting, hedges, chat words, typo'd small words ("hte", "ddid") and the
// negators (kept by their own check) — is no part of the intent.
const CHAT = new Set([
  'issue', 'issues', 'problem', 'problems', 'bug', 'bugs', 'such', 'silly', 'stupid', 'annoying', 'weird', 'needs', 'getting', 'got', 'immediate', 'immediately', 'quick', 'quickly', 'fast', 'lame', 'really', 'proper', 'properly', 'better',
  'good', 'nice', 'great', 'thing', 'things', 'something', 'anything', 'everything', 'slight', 'slightly', 'very', 'little', 'bit', 'way', 'kind', 'actually',
  'basically', 'think', 'said', 'say', 'says', 'tell', 'see', 'look', 'feel', 'feels', 'wanted', 'liked', 'whats', "what's", "it's", 'per', 'their',
  'there', 'thier', 'theyre', "they're", 'sure', 'maybe', 'pls', 'plz', 'yeah', 'hey', 'bro', 'yaar', 'bhai', 'even', 'already', 'currently', 'mean',
  'means', 'dont', "don't", 'didnt', "didn't", 'doesnt', "doesn't", 'cant', "can't", 'wont', "won't", 'isnt', "isn't", 'never', 'without', 'hte', 'teh',
  'adn', 'nad', 'taht', 'thta', 'waht', 'whta', 'wiht', 'tehn', 'thn', 'abt', 'coz', 'cuz', 'because', 'since', 'though', 'right', 'wrong', 'expect',
])
// Short forms a rewrite may spell out.
const SHORT: Record<string, readonly string[]> = { kb: ['knowledge', 'base'], db: ['database'], repo: ['repository'], docs: ['documentation'], config: ['configuration'], auth: ['authentication'] }
// Two words of one root: a shared start of 5+ letters ("verify", "verification").
// A typo of the same word ("impliment", "implement"): one edit in 4–6
// letters, two from 7.
const typo = (a: string, b: string): boolean => {
  if (Math.abs(a.length - b.length) > 2 || Math.min(a.length, b.length) < 4) return false
  const max = Math.min(a.length, b.length) >= 7 ? 2 : 1
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j)
  for (let i = 1; i <= a.length; i++) {
    const cur = [i]
    for (let j = 1; j <= b.length; j++) cur[j] = Math.min(prev[j]! + 1, cur[j - 1]! + 1, prev[j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1))
    prev = cur
  }
  return prev[b.length]! <= max
}
const sharedRoot = (a: string, b: string): boolean => {
  let i = 0
  while (i < a.length && i < b.length && a[i] === b[i]) i++
  return i >= 5
}
// The words of a draft that carry its intent, and whether a rewrite still says one.
const intentWords = (t: string): string[] => wordsOf(t).filter(w => Array.from(w).length >= 3 && !STOP.has(w) && !ASK_WORDS.has(w) && !CHAT.has(w) && !STOP.has(w.replace(/(.)\1+/g, '$1')))
const saysWord = (w: string, theirs: readonly string[]): boolean =>
  theirs.some(t => t === w || stem(t) === stem(w) || wordMatches(w, t) || sharedRoot(w, t) || typo(w, t)) || (SHORT[w] !== undefined && SHORT[w].every(x => theirs.includes(x)))
// The share of the draft's intent words a rewrite keeps, 0 to 1 (each word once).
export function keptShare(text: string, draft: string): number {
  const mine = intentWords(draft)
  const theirs = wordsOf(text)
  return mine.length === 0 ? 1 : mine.filter(w => saysWord(w, theirs)).length / mine.length
}

// A long rewrite must carry over word for word: mentions, links, paste chips,
// paths and file names, identifiers, numbers.
const EXACT = /\[(?:Pasted text|Image)[^\]]*\]|https?:\/\/\S+|@[\w./-]+|[\w-]+(?:[/._][\w-]+)+|\b[a-z]+[A-Z]\w*|\d+/g
// What the draft says not to do: "dont touch the login screens".
export const LIMIT = /\b(?:do not|don['’]?t|dont|never|without|avoid|mat|nahi)\b([^.,;!?\n]*)/gi
// The first thing of the draft a rewrite lost, or null: an exact token, a limit, too much of the ask.
// `share`: how much of the ask must stay; a short draft says it in few words, so less.
export function lost(text: string, draft: string, share = 0.6): string | null {
  const low = lower(text)
  for (const m of draft.match(EXACT) ?? []) {
    const t = lower(m).replace(/[.,;:!?)]+$/, '')
    if (!low.includes(t)) return t
  }
  const theirs = wordsOf(text)
  for (const m of draft.replace(RHETORICAL, ' ').matchAll(LIMIT)) {
    const about = intentWords(m[1]!).slice(0, 4)
    if (about.length === 0) continue
    if (negators(text) === 0 || about.filter(w => saysWord(w, theirs)).length < about.length / 2) return m[0].trim()
  }
  return keptShare(text, draft) < share ? 'too much of the ask' : null
}

export type BestDrop =
  | 'B-vague' | 'B-empty' | 'B-command' | 'B-long' | 'B-slot' | 'B-facts' | 'B-names' | 'B-action' | 'B-negation' | 'B-intent' | 'B-lang' | 'B-obey'
  | 'B-same' | 'B-file' | 'B-weak-file' | 'B-advice' | 'B-muted' | 'B-type'
export type BestVerdict = { ok: string; cut?: BestDrop[] } | { drop: BestDrop }
// Plan 2e: the task's type, for its rules (no "done when" for text answers,
// no file for types without one).
export type BestCtx = { draft: string; lang: Lang; pack: Pack; gain: number; existing: ReadonlySet<string>; muted: Muted; taskType?: TaskType }

// Sentences end at . ! ? followed by a space or the end ("VerifyCard.tsx" is one word).
export const sentencesOf = (t: string): string[] => t.split(/(?<=[.!?])\s+/).map(x => x.trim()).filter(Boolean)

// What is wrong with one sentence of a best version, or null.
function sentenceFault(x: string, c: BestCtx, values: ReadonlyMap<string, string>): BestDrop | null {
  const p = c.pack
  if (c.taskType && NO_DONE.has(c.taskType) && hasFinishLine(x) && !hasFinishLine(c.draft)) return 'B-type'
  const ids = slotIds(x)
  if (ids.some(id => !values.has(id)) || /\{[^}]*\}/.test(x.replace(SLOT, ''))) return 'B-slot'
  if (!noTypedFacts(x, c.draft, 'best', groundedIn(p))) return 'B-facts'
  if (!namesGrounded(x, c.draft, [...ids.map(id => values.get(id)!), groundedIn(p)])) return 'B-names'
  if (newAction(x, c.draft) !== null) return 'B-action'
  const files = ids.filter(id => id.startsWith('F')).map(id => p.files.find(f => f.id === id)!)
  if (files.some(f => !c.existing.has(f.id))) return 'B-file'
  if (files.some(f => !strongFile(f, c.gain))) return 'B-weak-file'
  if (BANNED.some(w => lower(bare(x)).includes(w))) return 'B-advice'
  if (OBEY.test(x)) return 'B-obey'
  if (vagueFinish(x) || STUB.test(x)) return 'B-vague'
  return null
}
// A heading with nothing after it, or a line that names no thing (Desktop run 2026-12-24).
const STUB = /^(steps( to (reproduce|see it))?|expected|actual|where|platforms?)\s*[.:]?$|\bthe platforms? (I|you) use\b/i

// Why a file slot may not be used: not sent, gone, or a weak match.
function fileFault(id: string, p: Pack, existing: ReadonlySet<string>, gain: number): 'B-slot' | 'B-file' | 'B-weak-file' | null {
  const f = p.files.find(x => x.id === id)
  if (!f) return 'B-slot'
  if (!existing.has(id)) return 'B-file'
  return strongFile(f, gain) ? null : 'B-weak-file'
}
// The draft's own pointer word ("this", "it"), to stand in for a cut file.
const pointerOf = (draft: string): string | undefined => POINTER.exec(draft)?.[2]?.toLowerCase()

// A sentence without its bad clauses (split at , ; : and dashes), or null
// when what is left is under 3 words, or the first clause (of the first
// sentence: the ask) is the bad one.
export function mendSentence(x: string, first: boolean, bad: (clause: string) => boolean): string | null {
  const end = /[.!?]$/.test(x) ? x.slice(-1) : ''
  const parts = (end ? x.slice(0, -1) : x).split(/([,;:]\s+|\s[—–]\s)/)
  if (parts.length < 3) return null
  let out = ''
  for (let i = 0; i < parts.length; i += 2) {
    const clause = parts[i]!
    if (bad(clause)) {
      if (i === 0 && first) return null
      continue
    }
    out += out === '' ? clause : `${parts[i - 1]}${clause}`
  }
  out = out.trim()
  // "…, since you said the change is in" alone is no sentence.
  if (/^(since|because|so|and|but|or|which|that|then|as|while|when|if|unless|until|though|although)\b/i.test(out)) return null
  out = out.replace(/^\p{Ll}/u, ch => ch.toUpperCase())
  if (countWords(out) < 3 || bad(out)) return null
  return `${out}${end}`
}

export function validateBest(best: string, c: BestCtx): BestVerdict {
  const p = c.pack
  const raw = toSlots(plainCounts(cleanText(best).trim(), c.draft), p, c.draft)
  if (raw === '') return { drop: 'B-empty' }
  // M4: put in the box, `/` runs a command and `!` a shell line.
  if (isCommandLike(raw)) return { drop: 'B-command' }
  const values = slotValues(p)
  const cut: BestDrop[] = []
  // A file it may not use is cut at the clause, never the whole.
  const fixed = cutFiles(raw, id => fileFault(id, p, c.existing, c.gain) !== null, pointerOf(c.draft))
  for (const id of new Set(fixed.cut)) cut.push(fileFault(id, p, c.existing, c.gain)!)
  // A sentence the cut left starting low ("in {F1}, slightly…" → "slightly…") starts high again.
  const whole = fixed.cut.length === 0 ? raw : fixed.text.trim().replace(/(^|[.!?]\s+)(\p{Ll})/gu, (_, a: string, b: string) => a + b.toUpperCase())
  const kept: string[] = []
  for (const [i, x] of sentencesOf(whole).entries()) {
    // What a cut file left behind: a lone verb ("Work."), or "those files".
    if (i > 0 && fixed.cut.length > 0 && (countWords(x) < 2 || /\b(those|these|both|the two|two|three) (\w+ )?files\b/i.test(x))) {
      cut.push('B-weak-file')
      continue
    }
    const fault = sentenceFault(x, c, values)
    if (!fault) {
      kept.push(x)
      continue
    }
    cut.push(fault)
    // Hint study 2026-12-18: one bad clause (a typed path after a colon, an
    // invented name in a side clause) goes, not its sentence; the ask's own
    // first clause never goes.
    const mended = mendSentence(x, i === 0, cl => sentenceFault(cl, c, values) !== null)
    if (mended !== null) kept.push(mended)
    else if (i === 0) return { drop: fault }
  }
  // Too long: the last sentences go (never the first).
  while (kept.length > 1 && countWords(kept.join(' ')) > MAX_BEST_WORDS) {
    kept.pop()
    cut.push('B-long')
  }
  const b = kept.join(' ')
  if (countWords(b) > MAX_BEST_WORDS) return { drop: 'B-long' }
  // Live run 2026-12-18: a rewrite may say "verification" for "verify", "the
  // knowledge base" for "kb", or turn "where is" into "find": the same ask.
  if (keptShare(bare(b), c.draft) < 0.6) return { drop: 'B-intent' }
  if (negators(b) < negators(c.draft) - rhetorical(c.draft)) return { drop: 'B-negation' }
  if (c.muted.kinds.has('best') || [...c.muted.pairs].some(x => x.endsWith('|best'))) return { drop: 'B-muted' }
  const files = slotIds(b).filter(id => id.startsWith('F')).map(id => p.files.find(f => f.id === id)!)
  if (files.some(f => f.word && c.muted.wordFile.has(`${f.word}|${f.path}`))) return { drop: 'B-muted' }
  if (!langOk(bare(b), c.lang)) return { drop: 'B-lang' }
  if (lower(b).replace(/\W+/g, ' ').trim() === lower(c.draft).replace(/\W+/g, ' ').trim()) return { drop: 'B-same' }
  return { ok: fillAddition(b, values), ...(cut.length ? { cut: [...new Set(cut)] } : {}) }
}

// Plan 2e: "Added …" names only what the draft lacked: the type's missing
// pieces, or the general shape, plan and steps. Others are left out (the
// answer itself still stands).
const GENERAL: readonly Habit[] = ['shape', 'plan', 'steps']
export function addsThatFit(adds: readonly Habit[], missing: readonly Piece[]): Habit[] {
  // A finish line is a bug's expected behaviour.
  return adds.filter(h => GENERAL.includes(h) || (missing as readonly string[]).includes(h) || (h === 'done' && missing.includes('expected')))
}
