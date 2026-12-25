// Live refine v4 (docs/superpowers/live-refine-design-v3.md, and v4's best
// version): finish the draft, don't comment on it. The wiring: the pause
// after typing → the gate → the local lane (0 tokens) → the result cache →
// the pre-score → the small model (a cached system block, a few seconds,
// "◇ refining…" past 250 ms) → the checks → a dim prediction after the draft
// (→ appends it) and, when clearly better, the whole prompt rewritten under
// it (Ctrl+→ replaces the draft with it) → what became of it. Every decision
// goes to the debug log as a `yescoach:hint` line, so one `--debug` run
// proves each step.
import { chatContext } from '../lib/chatctx'
import { checklistLine, missingFor, namesPlace, taskTypeOf } from '../lib/hints/tasks'
import type { LiveHint, MoodNow } from '../../types'
import type { Piece } from '../lib/hints/tasks'
import { askWhat, goAheadLine, longLine, shortLine } from '../lib/hints/concrete'
import { bestBlock, habitsIn, learned, lessonFor, newTeach, noteAccepted, noteOwn } from '../lib/hints/teach'
import type { Habit, Teach } from '../lib/hints/teach'
import { brainFlagsOf } from '../lib/mutes'
import { atom, read, update } from 'claude-code'
import { cleanText } from '../lib/clean'
import { attempt } from '../lib/compat'
import { claimSlot } from './slot'
import { isOwnFill } from './box'
import { card, hasRoom, isApp, promptBlock } from './card'
import { askFeedback, readFeedback } from './feedback'
import { doneThinking, showMood } from './mood'
import { inApp, inTerminal } from '../lib/typed'
import { slashed } from '../lib/paths'
import { closeBandLine, talksOver } from './brief'
import { isOn, settings, showLook } from './settings'
import { notePlan } from './plan'
import { keepWay, useWay, waysFor } from './way'
import { feedbackLines, wasWrong } from '../lib/feedback'
import { PACE, type Often } from '../lib/settings'
import { parseWay, wayLines, wayText, type Way, type WayShown } from '../lib/ways'
import type { CommandRunResult, EngineInterface, ModelCompleteRequest, Next, PromptChangeInput, PromptDecoration, PromptEditInput, PromptEditResult, PromptPaintArgs, RenderInput, SessionMessage, Timer, UiKeyInput, UiKeyResult } from 'claude-code'
import type { Band, HintsBand, Overlay, ReviewState, WhyOpen } from '../../types'
import { hasFinishLine } from '../lib/ideas'
import { similarPast } from '../lib/review'
import { MIN_N } from '../lib/stats'
import { afterCall, callBlock, costOf, dayOf, freshCaps, limitsFor, nextGap, planHeldAfter, showBlock } from '../lib/hints/caps'
import type { CallCaps, CallOutcome, Profile } from '../lib/hints/caps'
import { cacheFind, cacheKey, cachePut, lastFailure, lastReplyLine, openKinds, pointerCandidates } from '../lib/hints/context'
import type { CacheEntry } from '../lib/hints/context'
import { MAX_LINE, slotIds } from '../lib/hints/fill'
import { changedEnough, intentOf, isPasteEdit, MAX_CALLS_WRITING_ON, MAX_STARTS_PER_DRAFT, pauseFor, REOPEN_WORDS, skipReason, trackPaste, typedPart } from '../lib/hints/gate'
import type { Intent, LastCall, Span } from '../lib/hints/gate'
import { acceptable, afterEdit, FINE, ghostDecorations, markDecorations, REFINING } from '../lib/hints/ghost'
import type { Ghost, Offer } from '../lib/hints/ghost'
import { detectLang } from '../lib/hints/lang'
import type { Lang } from '../lib/hints/lang'
import { CLEAR_REF, clearQuiet, heldBack, WAY_REF, KIND_NAMES, keepRows, keptAtSend, mutedState, quietLines, weeklyHintLines } from '../lib/hints/learn'
import type { HintRow, Outcome, QuietState, RowKind } from '../lib/hints/learn'
import { errorCarry, fixupStreak, freshHint, localWhere, orderedSteps, pointerFill, retryLine } from '../lib/hints/local'
import type { SentPrompt } from '../lib/hints/local'
import { scrub } from '../lib/scrub'
import { buildClearRequest, CLEAR_CHARS, checkAdds, checkClear, clearChat, clearPrompt, missingLines, onlySpelling, parseClear, withAdds } from '../lib/hints/clear'
import type { Added, ClearAnswer, ClearChat } from '../lib/hints/clear'
import { buildHintRequest, buildPack, DRAFT_CHARS, estTokens, HINT_MAX_TOKENS, nextOf, pastQuote, pickStats, statCandidates, SYSTEM_V4 } from '../lib/hints/pack'
import type { NextOf, Pack, StatCandidates } from '../lib/hints/pack'
import { parseAnswer } from '../lib/hints/parse'
import type { ModelAnswer } from '../lib/hints/parse'
import { hintMode } from '../lib/hints/privacy'
import { countAsks, hasAtPath, wordsOf } from '../lib/hints/text'
import { decide } from '../lib/hints/decide'
import { buildVocab, historyFacts, ignoreRules, mergeFacts, namesKnownPath, rankFiles, skipEntry } from '../lib/hints/vocab'
import type { FileFact, Vocab } from '../lib/hints/vocab'
import type { LiveTurn } from '../lib/live'
import type { Turn } from '../lib/types'
import { afterCacheOf } from '../lib/why'
import { historyFor } from './score'

const hintsBand = atom({ plugin: 'yescoach', key: 'hints' } as const, null as HintsBand)
// The live hint as a row above the box, with buttons: the same on the terminal, desktop and IDE (no key hook needed).
const liveHint = atom({ plugin: 'yescoach', key: 'livehint' } as const, null as LiveHint)
// Set by yescoach-keys as a session starts: Tab, → and Esc work here.
const keysReady = atom({ plugin: 'yescoach-keys', key: 'ready' } as const, false)
const reviewAtom = atom({ plugin: 'yescoach', key: 'review' } as const, null as ReviewState | null)
const moodAtom = atom({ plugin: 'yescoach', key: 'mood' } as const, null as MoodNow)
const whyAtom = atom({ plugin: 'yescoach', key: 'why' } as const, null as WhyOpen)
const overlayAtom = atom({ plugin: 'yescoach', key: 'overlay' } as const, null as Overlay)
const bandAtom = atom({ plugin: 'yescoach', key: 'band' } as const, { phase: 'idle' } as Band)

// §3.1: the pause before acting; the indicator only past 250 ms of call time.
const INDICATOR_MS = 250
// The width the line is held to where the box's width is not known.
const COLUMNS = 100
const COACH_PREFIX_HINTS = 10
// §4.3: the transcript rows read once a turn ends, for E1.
const LAST_MESSAGES = 6
const DAY = 86_400_000
const WALK_MAX = 3000
const WALK_DEPTH = 8
const BAND_ROWS = 5
// The first call of a process (a cold start) gets longer.
// Live run 2026-12-18: Haiku 5.5 always thinks; 4.5 s cut good answers off
// (the ◇ refining… mark shows meanwhile).
const TIMEOUT_MS = 8000
const COLD_TIMEOUT_MS = 9000
const LONG_TIMEOUT_MS = 15_000
// The transcript rows read for a draft to clear up, and the rows its block may take.
const CLEAR_MESSAGES = 40
const CLEAR_ROWS = 10
const LONG_ROWS = 24
// The one answer to "may drafts be sent?". Its key changed when v4 started
// sending more (Claude's last line) and rewriting the prompt: a yes given to
// the earlier question does not count, so everyone is asked once more.
// v5 (2026-12-18): your last message in this chat is sent too, so a yes to
// the narrower v4 question is asked once more.
// v6 (2026-12-24): your last few messages and most of Claude's last answer go
// too, with their notes to the coach and the names of their skills: a yes to
// less is asked once more, a no stays a no.
const CONSENT_KEY = 'hintConsent5'
const OLD_CONSENT_KEYS = ['hintConsent4', 'hintConsent3']
async function consentOf($: EngineInterface): Promise<'yes' | 'no' | undefined> {
  const now = await storeGet<'yes' | 'no'>($, CONSENT_KEY)
  if (now !== undefined) return now
  for (const k of OLD_CONSENT_KEYS) {
    const was = await storeGet<string>($, k)
    if (was !== undefined) return was === 'no' ? 'no' : undefined
  }
  return undefined
}

// `style`: 'clear' (as shipped) rewrites what is typed; 'complete' is the guess of
// the rest it replaced on 2026-12-24, kept until the new one has proved itself.
export type HintSettings = { style: 'clear' | 'complete'; liveHints: boolean; aiHints: boolean; hintModel: string; dailyCalls: number; trigger: string; profile: Profile }
let cfg: HintSettings = { style: 'clear', liveHints: true, aiHints: true, hintModel: 'sonnet', dailyCalls: 150, trigger: '??', profile: 'normal' }
// 4c: whether typing hints are on for this person, and the ?? trigger (the walkthrough lists only what is on).
export async function hintsOn($: EngineInterface): Promise<boolean> {
  return isOn($, 'live')
}
// How often the coach speaks up (the settings), read again at each pause.
let often: Often = 'normal'
const limits = () => {
  const lim = limitsFor(cfg.profile, cfg.dailyCalls)
  return cfg.profile === 'test' ? lim : { ...lim, sessionShown: PACE[often].shown }
}
// The live switch as it stands: the person's own, else the plugin's option.
export const liveOn = (): boolean => cfg.liveHints
export async function applyLive($: EngineInterface): Promise<void> {
  cfg.liveHints = await isOn($, 'live')
  often = (await settings($)).often
  if (!cfg.liveHints) await clearStanding($)
}
export const reviewTrigger = (): string => cfg.trigger
export function configureHints(s: HintSettings): void {
  cfg = s
}

// The ghost standing after the draft, with its row and what is still dim.
// `plain`: the prediction's own line, for when the best version under it no
// longer fits the draft.
type Standing = Ghost & { rowId: string; draw: string; fillAtShow?: number; plain?: string }
// One draft: from an empty box to a send, a clear or a recall.
type Draft = {
  // 4a: the kinds of hints taken on this draft (the ledger's `hint`).
  taken: string[]
  seq: number
  text: string
  cursor: number
  spans: Span[]
  // Answered calls on this draft; calls started (cut by typing or not).
  calls: number
  started: number
  // Calls cut by typing within a second (not counted in `started`).
  cuts: number
  // Times typing went on past a hint or a running call: the next pause is longer.
  interrupted: number
  // The long-prompt line was shown on this draft.
  longSaid?: boolean
  last?: LastCall
  ghost?: Standing
  // v4: the habits of a best version taken with Ctrl+→, until it is sent.
  bestTaken?: Habit[]
  // A hint was dropped by an edit: the next look asks fresh (no prefix reuse).
  reopened?: boolean
  // A suggestion was shown (or held back) and not accepted: no more on this draft.
  shown: boolean
  timer?: Timer
  indicator?: Timer
  stop?: AbortController
  // The mark painted under the draft: the indicator or the ✓.
  marked?: string
  // → was pressed: the fill is on its way (its prompt.change settles it).
  accepting?: { rowId: string; key: string; text: string; mode: 'append' | 'replace' }
  // Rows of this draft, for what they became at the send.
  rows: { id: string; kind: RowKind; ref: string; shown: boolean; added?: string; fillAtShow?: number }[]
}
type Sess = {
  draft: Draft
  caps: CallCaps
  // §2.4: shown and not accepted this session; sent prompts since one was
  // shown; the gap now asked for (adaptive).
  shownOpen: number
  sentSinceShown: number
  gap: number
  prompts: SentPrompt[]
  // The suggestions of the last 3 drafts.
  recent: { kind: string; ref?: string }[][]
  vocab?: Vocab
  facts: FileFact[]
  history: Turn[]
  // Worked out from the history once (and again as a turn ends), never per pause.
  next: NextOf
  stats: StatCandidates
  asks: Turn[]
  consentAsked: boolean
  // Rows of the prompt sent last, waiting for its turn and the next prompt.
  lastSentRows: string[]
  // §3.4: the last 20 answers, by the draft's words.
  cache: CacheEntry[]
  // The last 20 drafts cleared up, with the chat they were read in.
  cleared: { typed: string; answer: ClearAnswer; chat: ClearChat; way?: WayShown }[]
  // Better ways shown in this chat: each once.
  waysShown: Set<string>
  // §4.3: read once each turn ends: its failing line (E1), the files it
  // edited and the changed files (repo-relative).
  lastError?: string
  lastTurnFiles: string[]
  changed: string[]
  // v4: Claude's last answer, first line.
  lastReply?: string
}
const sessions = new Map<string, Sess>()
// The session the box belongs to, for the → key (50 ms, no `$` call).
let activeSid: string | undefined
// Plan 2e: a draft's task type and the checklist pieces it lacks, minus
// those the person now writes themselves (learned).
function typeOf(typed: string, intent: string) {
  const taskType = taskTypeOf(typed, intent === 'question')
  const skip = skipped() as readonly string[]
  // Live run 2026-12-18: mid-chat, a draft about the work just done needs no
  // file or screen: the chat already has it.
  const s = activeSid ? sessions.get(activeSid) : undefined
  const mid = !!s && (s.prompts.length > 0 || !!s.lastReply)
  const missing = missingFor(typed, taskType, mid).filter(p => !skip.includes(p)) as Piece[]
  return { taskType, missing }
}
// A call has been answered in this process: later calls are warm.
let warmed = false
// v4 teaching: which habits the person writes themselves, and accepts. Never
// written back before the stored state was read.
let teach: Teach = newTeach()
// 4b: the habits the brain saw formed over time (help fades until one slips),
// read at each draft's gate.
let brainHabits: Habit[] = []
const skipped = (): Habit[] => [...new Set([...learned(teach), ...brainHabits])]
let teachLoaded = false
async function ensureTeach($: EngineInterface): Promise<boolean> {
  if (teachLoaded) return true
  try {
    const v = await $.store.get('hintTeach')
    teach = v && typeof v === 'object' && Array.isArray((v as Teach).recent) ? (v as Teach) : newTeach()
    teachLoaded = true
  } catch (err) {
    dbg($, `teaching state not read: ${err}`)
  }
  return teachLoaded
}
// For tests: forget the process's state.
export function resetHints(): void {
  sessions.clear()
  activeSid = undefined
  warmed = false
  teach = newTeach()
  teachLoaded = false
  brainHabits = []
}
const newDraft = (seq = 0, text = '', cursor = 0): Draft => ({ seq, text, cursor, spans: [], calls: 0, started: 0, cuts: 0, interrupted: 0, shown: false, rows: [], taken: [] })
function sess(sid: string): Sess {
  let s = sessions.get(sid)
  if (!s) {
    s = { draft: newDraft(), caps: freshCaps(), shownOpen: 0, sentSinceShown: 99, gap: 0, prompts: [], recent: [], facts: [], history: [], next: new Map(), stats: { s3: {} }, asks: [], consentAsked: false, lastSentRows: [], cache: [], cleared: [], waysShown: new Set(), lastTurnFiles: [], changed: [] }
    sessions.set(sid, s)
  }
  return s
}

function dbg($: EngineInterface, msg: string): void {
  $.ui.log(`yescoach:hint ${msg}`, { to: 'debug' })
}

// The dim text in the box. Where it cannot be drawn (an older Claude Code, or a
// surface with no such box) the hint still shows in its row above the box.
async function paint($: EngineInterface, input: PromptPaintArgs): Promise<{ isPainted: boolean }> {
  return { isPainted: (await attempt(() => $.prompt.paint(input)))?.isPainted === true }
}

// ---- The store: rows of what each suggestion became (never a draft).
let writes: Promise<unknown> = Promise.resolve()
async function loadRows($: EngineInterface): Promise<HintRow[]> {
  const v = await $.store.get('hintLog').catch(() => undefined)
  return Array.isArray(v) ? (v as HintRow[]) : []
}
function editRows($: EngineInterface, fn: (rows: HintRow[], now: number) => HintRow[]): Promise<unknown> {
  writes = writes.then(async () => {
    const now = await $.clock.now()
    await $.store.set('hintLog', keepRows(fn(await loadRows($), now), now))
  }).catch(err => dbg($, `store failed: ${err}`))
  return writes
}
async function storeGet<T>($: EngineInterface, key: string): Promise<T | undefined> {
  return (await $.store.get(key).catch(() => undefined)) as T | undefined
}

// ---- The project vocabulary: built once as the session starts, refreshed after each turn.
export async function primeHints($: EngineInterface, cwd: string): Promise<void> {
  await applyLive($)
  if (!cfg.liveHints) return
  await ensureTeach($)
  const s = sess(await $.session.id())
  const now = await $.clock.now()
  setHistory(s, await historyFor($))
  const fromHistory = historyFacts(s.history, cwd, now)
  const listed = await walkRepo($, cwd).catch(() => [] as FileFact[])
  const changed = await changedFiles($, cwd)
  s.facts = mergeFacts(listed, fromHistory, changed)
  s.vocab = buildVocab(s.facts)
  dbg($, `vocabulary: ${s.facts.length} files (${fromHistory.length} from history, ${listed.length} listed, ${changed.length} changed now)`)
}

// The history and what is worked out from it once: each turn's next turn,
// the stat lines it can give, the asks to compare a draft with.
function setHistory(s: Sess, history: Turn[]): void {
  s.history = history
  s.next = nextOf(history)
  s.stats = statCandidates(history, s.next)
  s.asks = history.filter(t => !t.fixup && t.excerpt)
}

// The repo listing: at most 3,000 entries, 8 folders deep, build and vendor
// folders, lock and binary files and what .gitignore lists left out.
async function walkRepo($: EngineInterface, cwd: string): Promise<FileFact[]> {
  const gi = await $.fs.read(`${cwd}/.gitignore`).then(t => (typeof t === 'string' ? t : ''), () => '')
  const ignored = ignoreRules(gi)
  const out: FileFact[] = []
  let seen = 0
  const queue: { rel: string; depth: number }[] = [{ rel: '', depth: 0 }]
  while (queue.length > 0 && seen < WALK_MAX) {
    const { rel, depth } = queue.shift()!
    const entries = await $.fs.list(rel ? `${cwd}/${rel}` : cwd).catch(() => [])
    for (const e of entries) {
      if (++seen > WALK_MAX) break
      const path = rel ? `${rel}/${e.name}` : e.name
      const isDir = e.kind === 'dir'
      if (e.kind === 'other' || skipEntry(e.name, isDir) || ignored(path, isDir)) continue
      if (isDir) {
        if (depth + 1 < WALK_DEPTH) queue.push({ rel: path, depth: depth + 1 })
      } else out.push({ path, edits: 0 })
    }
  }
  return out
}

async function changedFiles($: EngineInterface, cwd: string): Promise<FileFact[]> {
  const st = await attempt(() => $.vcs.status({ path: cwd }))
  if (!st || st.changes === undefined) return []
  const root = `${slashed(cwd)}/`
  return st.changes.filter(c => c.state !== 'deleted').map(c => ({ ...c, path: slashed(c.path) })).map(c => ({ path: c.path.startsWith(root) ? c.path.slice(root.length) : c.path, edits: 0, changed: true }))
}

// ---- Stopping: the pause, a running call and the indicator, on any change.
function stopWork($: EngineInterface, d: Draft, why: string): void {
  d.timer?.cancel()
  d.timer = undefined
  d.indicator?.cancel()
  d.indicator = undefined
  if (d.stop) {
    d.stop.abort()
    d.stop = undefined
    if (why === 'typing') d.interrupted++
    dbg($, `call aborted: ${why} (draft ${d.seq})`)
  }
}


function schedule($: EngineInterface, sid: string, d: Draft): void {
  if (d.shown || d.ghost || d.text.trim() === '') return
  const seq = d.seq
  d.timer = $.clock.after(pauseFor(d.text, d.interrupted) * PACE[often].pause, () => {
    onPause($, sid, seq).catch(err => dbg($, `pause failed: ${err}`))
  })
}

// Live run 2026-12-18: a space at the end (or a key the terminal turned into
// one) is not a new draft; the best version still fits.
export const sameDraft = (a: string, b: string): boolean => a.trimEnd() === b.trimEnd()

// Live run 2026-12-18: an edit that drops a hint (not erasing all) gets a
// fresh look after the next pause, once the words really changed (gate's
// changedEnough, within the per-draft call cap).
function reopen(d: Draft, base: string): void {
  d.shown = false
  d.reopened = true
  d.interrupted++
  d.last = { words: wordsOf(base), result: 'dropped' }
}

// ---- Typing: every `prompt.edit` cuts a running call and restarts the
// pause; a standing ghost is kept (shrunk as its own characters are typed),
// taken by typing it, or dropped (§2.2).
export async function hintEdit($: EngineInterface, e: PromptEditInput, r: PromptEditResult): Promise<PromptDecoration[]> {
  if (!cfg.liveHints) return []
  const sid = await $.session.id()
  activeSid = sid
  const s = sess(sid)
  const d = s.draft
  stopWork($, d, 'typing')
  d.marked = undefined
  if (r.text.trim() === '') {
    if (d.ghost) await settle($, s, d.ghost, 'cleared', 'the box was emptied')
    // Live run 2026-12-18: a cleared box is a fresh start, like a sent
    // prompt, for the gap between hints (once per draft that had text).
    if (d.text.trim() !== '') s.sentSinceShown++
    s.draft = newDraft(d.seq + 1)
    // Live run 2026-12-18: the painted hint came back on the next draft. Wipe it.
    void paint($, { text: r.text, decorations: [] }).catch(() => undefined)
    return []
  }
  d.spans = trackPaste(d.spans, e)
  d.seq++
  d.text = r.text
  d.cursor = r.cursor
  let ours: PromptDecoration[] = []
  const g = d.ghost
  if (g) {
    const after = afterEdit(g, { text: r.text, cursor: r.cursor }, { paste: isPasteEdit(e.inputText), trigger: cfg.trigger })
    if ('keep' in after && g.best && !sameDraft(r.text, g.base) && !g.take) {
      // A best version alone, and the draft moved on: it no longer fits.
      d.ghost = undefined
      await settle($, s, g, 'cleared', `typed on: the best version was for the draft before (${g.base.length}→${r.text.length} chars)`)
      reopen(d, g.base)
      // Live run 2026-12-18: the block stayed on screen after it was dropped.
      void paint($, { text: r.text, decorations: [] }).catch(() => undefined)
    } else if ('keep' in after) {
      if (g.best && !sameDraft(r.text, g.base)) {
        // The best version was written for the draft before: it goes, the prediction stays.
        g.best = undefined
        g.line = g.plain ?? ''
        dbg($, 'best version dropped: the draft changed')
      }
      g.draw = after.draw
      ours = ghostDecorations(r.text, after.draw, g.line)
    } else if ('done' in after) {
      // Taken by hand: like an accept, the draft may get one more.
      d.ghost = undefined
      d.shown = false
      d.last = undefined
      const row = d.rows.find(x => x.id === g.rowId)
      if (row && g.take) row.added = g.take.text
      await settle($, s, g, 'typed', 'typed out by hand')
    } else {
      d.ghost = undefined
      // Live run 2026-12-18: writing on past a hint is still writing, not a
      // no; the longer draft gets its own look. Only a send with the hint
      // standing, or Esc, counts against the next one.
      await settle($, s, g, 'cleared', after.drop === 'ignored' ? 'typed past it (still writing)' : `edit (${after.drop})`)
      reopen(d, g.base)
    }
  }
  // A hint dropped by this edit leaves nothing painted behind.
  if (g && !d.ghost) void paint($, { text: r.text, decorations: ours }).catch(() => undefined)
  // Live run 2026-12-18: in the terminal an earlier paint outlives the edit,
  // so a kept hint drew twice (paint + this answer). The answer carries it.
  else if (g && d.ghost && ours.length) void paint($, { text: r.text, decorations: [] }).catch(() => undefined)
  schedule($, sid, d)
  return ours
}

// ---- §2.3 never stale: a clear, a recall, an undo, another plugin's fill,
// dictation, anything the box takes that no edit carried, drops the ghost,
// the line and the indicator and aborts the call. Our own → fill settles its
// row as accepted, and the draft goes on (a second suggestion may come).
export async function hintChange($: EngineInterface, e: PromptChangeInput): Promise<void> {
  if (!cfg.liveHints) return
  const sid = await $.session.id()
  activeSid = sid
  const s = sess(sid)
  const d = s.draft
  const origin = e.origin.kind === 'plugin' ? `plugin ${e.origin.name}` : e.origin.kind
  stopWork($, d, `prompt.change ${origin}`)
  const mine = e.origin.kind === 'plugin' && e.origin.name === 'yescoach' && d.accepting !== undefined
  if (mine && d.ghost && d.accepting) {
    const g = d.ghost
    const how = d.accepting.key
    const replaced = d.accepting.mode === 'replace'
    const row = d.rows.find(x => x.id === g.rowId)
    if (row) row.added = d.accepting.text
    d.ghost = undefined
    d.accepting = undefined
    await settle($, s, g, 'accepted', `with ${how}`)
    void showMood($, 'happy').catch(() => undefined)
    d.shown = false
    d.last = undefined
    d.seq++
    d.text = e.text
    d.cursor = e.cursor
    // A replace (the best version) is a new text: the old paste spans no longer index into it.
    if (replaced) {
      d.spans = []
      // Live run 2026-12-24: the better prompt just taken was sent for a hint of
      // its own. It gets one only once more words are written.
      d.last = { words: wordsOf(e.text), result: 'dropped' }
      await paint($, { decorations: [] })
      return
    }
  } else {
    if (d.ghost) await settle($, s, d.ghost, 'cleared', `by prompt.change ${origin}`)
    else if (d.marked) dbg($, `cleared: the mark, by prompt.change ${origin}`)
    s.draft = newDraft(d.seq + 1, e.text, e.cursor)
  }
  await paint($, { decorations: [] }).catch(() => undefined)
  // The checked prompt, its ?? taken off: no hint of its own until it changes.
  if (e.origin.kind === 'plugin' && isOwnFill(e.text)) {
    s.draft.last = { words: wordsOf(e.text), result: 'dropped' }
    return
  }
  // A recalled entry is a fresh draft: it may get its own suggestion after the pause.
  if (e.cursor === e.text.length) schedule($, sid, s.draft)
}

// ---- §2.2 the → key (Ctrl+→ where → is not delivered): taken only while a
// ghost stands and the caret is known to be at the end of its draft. The
// fill is not awaited: a key hook answers within 50 ms. Esc is never taken:
// it drops the ghost and goes on.
export function hintKey($: EngineInterface, e: UiKeyInput, next: Next<'ui.key', UiKeyInput>): UiKeyResult | Promise<UiKeyResult> {
  const s = activeSid === undefined ? undefined : sessions.get(activeSid)
  const d = s?.draft
  if (e.key === 'escape') {
    if (s && d?.ghost) {
      const g = d.ghost
      d.ghost = undefined
      void settle($, s, g, 'dismissed', 'Esc').then(() => paint($, { text: d.text, decorations: [] })).catch(() => undefined)
    }
    return next(e)
  }
  // Tab takes the best version, else the hint's addition (Ctrl+→ still works where it arrives).
  const tab = e.key === 'tab' && !e.ctrl && !e.shift && !e.meta
  if (tab) {
    // Never steal Tab from an @-file or /command being completed.
    if (!d?.ghost || /(^|\s)[@/]\S*$/.test(d.text.slice(0, d.cursor))) return next(e)
  } else if (e.key !== 'right' || e.shift || e.meta || !d?.ghost) return next(e)
  // v4: Ctrl+→ puts the best version in place of the draft (still editable),
  // only while the draft is the one it was written for; else the key is not ours.
  if ((e.ctrl || tab) && d.ghost.best) {
    if (d.text.slice(d.cursor).trim() !== '' || !sameDraft(d.text, d.ghost.base)) return next(e)
    const g = d.ghost
    d.accepting = { rowId: g.rowId, key: tab ? 'Tab best' : 'Ctrl+→ best', text: g.best!.text, mode: 'replace' }
    d.bestTaken = g.best!.adds as Habit[]
    void $.prompt.fill({ text: cleanText(g.best!.text), mode: 'replace' }).then(
      r => { if (!r.isFilled) { d.accepting = undefined; d.bestTaken = undefined; dbg($, `best not taken: the box refused (${r.refusal ?? 'a hook'})`) } },
      err => { d.accepting = undefined; d.bestTaken = undefined; dbg($, `best not taken: ${err}`) },
    )
    return {}
  }
  const take = acceptable(d.ghost, { text: d.text, cursor: d.cursor })
  if (!take) return next(e)
  const key = tab ? 'Tab' : e.ctrl ? 'Ctrl+→' : '→'
  d.accepting = { rowId: d.ghost.rowId, key, text: take.text, mode: take.mode }
  void $.prompt.fill({ text: cleanText(take.text), mode: take.mode }).then(
    r => {
      if (r.isFilled) return
      d.accepting = undefined
      dbg($, `accept failed: the box did not take the fill (${r.refusal ?? 'refused by a hook'})`)
    },
    err => {
      d.accepting = undefined
      dbg($, `accept failed: ${err}`)
    },
  )
  return {}
}

// Another coach message is showing: one message at a time.
async function otherMessage($: EngineInterface): Promise<string | null> {
  // A ?? review stands aside live hints only while it is being worked out;
  // once it shows, a new draft typed gets its hints again.
  if ((await read($, reviewAtom))?.phase === 'thinking') return '?? review (checking)'
  if ((await read($, whyAtom)) !== null) return 'why'
  if ((await read($, overlayAtom)) !== null) return 'welcome'
  const b = await read($, bandAtom)
  if (b.phase !== 'idle') {
    if (talksOver(b, (await inApp($)) && !(await inTerminal($)))) return 'first-run band'
    await closeBandLine($)
  }
  if ((await read($, hintsBand)) !== null) return '/coach hints band'
  return null
}

// A ?? check starts: the hint for the same draft stops and goes (one message at a time).
export async function holdHints($: EngineInterface): Promise<void> {
  const s = sessions.get(await $.session.id())
  if (!s) return
  stopWork($, s.draft, 'checking')
  const g = s.draft.ghost
  s.draft = newDraft(s.draft.seq + 1)
  if (g) await settle($, s, g, 'cleared', 'the ?? check took over')
  await paint($, { decorations: [] })
}

// A dim mark under the draft (the indicator, the test profile's ✓), or none.
async function paintMark($: EngineInterface, d: Draft, mark: string | null): Promise<void> {
  if (mark === null && d.marked === undefined) return
  const painted = await paint($, { text: d.text, decorations: mark === null ? [] : markDecorations(d.text, mark) }).catch(() => ({ isPainted: false }))
  d.marked = mark !== null && painted.isPainted ? mark : undefined
}

type DraftFacts = { typed: string; marked: string; hasPaste: boolean; lang: Lang; intent: Intent; busy: boolean; fill?: number; hasPath: boolean; quiet: QuietState; prefix: string; room: number; now: number }

// ---- The pause: the pipeline, cheapest steps first.
async function onPause($: EngineInterface, sid: string, seq: number): Promise<void> {
  const s = sess(sid)
  const d = s.draft
  if (d.seq !== seq || d.shown || d.ghost) return
  const box = await $.prompt.read()
  if (box.text !== d.text) return dbg($, 'gate: skip (the box no longer reads the draft)')
  d.cursor = box.cursor
  often = (await settings($)).often
  const now = await $.clock.now()
  const info = await attempt(() => $.session.info())
  const usage = await $.session.usage().catch(() => undefined)
  const offBox = await $.session.usage({ breakdown: 'summary' }).then(u => u.context.breakdown?.isPersistedOffBox, () => undefined)
  const consent = await consentOf($)
  const windows: CallWindows = [...(await notePlan($, usage?.rateLimits)).map(w => ({ kind: w.kind, percentUsed: w.used })), ...(usage?.rateLimits ?? []).filter(w => !w.resetsAt)]
  const mode = hintMode({
    liveHints: cfg.liveHints, aiHints: cfg.aiHints, screenReader: info?.isScreenReader, remote: info?.isWorkspaceRemote,
    dataRules: info?.dataRules, offBox, quietToday: (await storeGet<string>($, 'quietDay')) === dayOf(now),
    hintsOff: (await storeGet<boolean>($, 'hintsOff')) === true, ...(consent ? { consent } : {}),
  })
  if (mode.mode === 'off') return dbg($, `gate: skip (off: ${mode.reason})`)
  if ((await storeGet<number>($, 'hintFirstOnAt')) === undefined) await $.store.set('hintFirstOnAt', now)
  const other = await otherMessage($)
  if (other) return dbg($, `gate: skip (another coach message: ${other})`)

  const tp = typedPart(box.text, d.spans)
  const hasPath = hasAtPath(tp.typed) || (s.vocab ? namesKnownPath(tp.typed, s.vocab) : false)
  const skip = skipReason({ text: box.text, cursor: box.cursor, typed: tp.typed, hasPaste: tp.hasPaste, trigger: cfg.trigger, namesKnownPath: hasPath })
  if (skip === 'go-ahead') {
    // A go-ahead gets a line only where it matters (free, no call).
    const rows = await $.session.messages({ last: 1 }).catch(() => null)
    const fresh = s.prompts.length === 0 && !s.lastReply && Array.isArray(rows) && rows.length === 0
    const text = goAheadLine({ typed: tp.typed, lang: detectLang(tp.typed), fill: usage?.context.percent, lastReply: s.lastReply, fresh })
    if (!text) return dbg($, 'gate: skip (go-ahead, nothing that matters)')
    dbg($, 'local: go-ahead (0 tokens)')
    const fGo: DraftFacts = { typed: tp.typed, marked: tp.marked, hasPaste: tp.hasPaste, lang: detectLang(tp.typed), intent: intentOf(tp.typed), busy: false, ...(usage?.context.percent !== undefined ? { fill: usage.context.percent } : {}), hasPath, quiet: mutedState([], 0, { resetAt: 0, firstOnAt: 0, thumbs: [], quietDays: 14 }), prefix: '', room: Math.min(COLUMNS - 4, MAX_LINE), now: await $.clock.now() }
    return present($, s, seq, { kind: 'fresh', lane: 'local', ghost: '', line: text, ref: 'go-ahead' }, fGo)
  }
  // A 2–3 word draft: one short, free nudge to say what and where (live test 2026-12-23: "kb chekc karna" got nothing).
  if (skip === 'too-short') {
    const lang = detectLang(tp.typed)
    const text = shortLine(tp.typed, lang)
    if (!text) return dbg($, 'gate: skip (too-short, one word)')
    dbg($, 'local: too-short (0 tokens)')
    const fShort: DraftFacts = { typed: tp.typed, marked: tp.marked, hasPaste: tp.hasPaste, lang, intent: intentOf(tp.typed), busy: false, ...(usage?.context.percent !== undefined ? { fill: usage.context.percent } : {}), hasPath, quiet: mutedState([], 0, { resetAt: 0, firstOnAt: 0, thumbs: [], quietDays: 14 }), prefix: '', room: Math.min(COLUMNS - 4, MAX_LINE), now: await $.clock.now() }
    return present($, s, seq, { kind: 'fresh', lane: 'local', ghost: '', line: text, ref: 'too-short' }, fShort)
  }
  if (skip) return dbg($, `gate: skip (${skip})`)
  const lim = limits()
  const rows = await loadRows($)
  const quiet0 = mutedState(rows, now, { resetAt: (await storeGet<number>($, 'hintResetAt')) ?? 0, firstOnAt: (await storeGet<number>($, 'hintFirstOnAt')) ?? now, thumbs: (await storeGet<{ kind: string; ref?: string }[]>($, 'hintMutes')) ?? [], quietDays: lim.quietDays })
  // 4b: kinds the brain paused (no difference for this person) stay quiet too.
  const brain = await brainFlagsOf($)
  brainHabits = brain.habits as Habit[]
  const quiet = brain.hints.length ? { ...quiet0, kinds: new Set([...quiet0.kinds, ...brain.hints]) } : quiet0
  const shownCount = (await storeGet<number>($, 'hintShownCount')) ?? 0
  const f: DraftFacts = {
    typed: tp.typed, marked: tp.marked, hasPaste: tp.hasPaste, lang: detectLang(tp.typed), intent: intentOf(tp.typed), busy: info?.state?.status === 'busy',
    ...(usage?.context.percent !== undefined ? { fill: usage.context.percent } : {}), hasPath, quiet, prefix: shownCount < COACH_PREFIX_HINTS ? 'coach: ' : '', room: Math.min(COLUMNS - 4, MAX_LINE), now,
  }
  dbg($, `gate: pass · ${wordsOf(tp.typed).length} words · ${f.intent} · ${f.lang}${f.busy ? ' · turn running' : ''}${hasPath ? ' · names a path' : ''} · mode ${mode.mode} · profile ${cfg.profile}`)

  // 2026-12-24: past DRAFT_CHARS the model reads only part of the draft, so its
  // rewrite could never be shown: no call. One free line, once, points to ??.
  if (Array.from(tp.marked.replace(/\s+/g, ' ').trim()).length > (cfg.style === 'clear' && mode.mode === 'ai' ? CLEAR_CHARS : DRAFT_CHARS)) {
    if (d.longSaid || cfg.trigger === '' || quiet.kinds.has('checklist')) return dbg($, 'local: long draft · no call')
    d.longSaid = true
    dbg($, 'local: long draft (0 tokens)')
    return present($, s, seq, { kind: 'checklist', lane: 'local', ghost: '', line: longLine(cfg.trigger, f.lang), ref: 'long-prompt' }, f)
  }

  // §3.3: the local lane (0 tokens), the first that applies.
  const asks = countAsks(tp.typed)
  const similar = s.asks.length >= MIN_N ? similarPast(tp.marked, s.asks, 5) : []
  const stats = pickStats(s.stats, { finishLine: hasFinishLine(tp.typed), asks, similar })
  const line = { lang: f.lang, prefix: f.prefix, room: f.room }
  const streak = fixupStreak(s.prompts)
  const target = pointerCandidates(s.lastTurnFiles, s.changed)
  const locals: [string, () => Offer | null][] = [
    ['error', () => errorCarry({ ...line, typed: tp.typed, error: f.busy ? undefined : s.lastError, hasPaste: tp.hasPaste, streak })],
    ['retry', () => (s.lastError ? null : retryLine({ ...line, typed: tp.typed, streak, busy: f.busy, hasPaste: tp.hasPaste }))],
    ['pointer', () => pointerFill({ ...line, typed: tp.typed, hasPath, target, vocabWords: s.vocab?.words ?? new Set() })],
    // "isko = ?": nothing tells what it is — ask, with the consequence, never a
    // fake rewrite. A draft naming the place ("login page pe error… isko") says it.
    ['ask', () => {
      const text = askWhat({ typed: tp.typed, lang: f.lang, hasPath: hasPath || namesPlace(tp.typed), known: target !== null || !!s.lastReply || !!s.lastError, recent: [...s.facts].sort((x, y) => (y.lastEdit ?? 0) - (x.lastEdit ?? 0)).slice(0, 2).map(x => x.path), question: f.intent === 'question' })
      return text ? { kind: 'ask', lane: 'local', ghost: '', line: text, ref: 'ask' } : null
    }],
    ['steps', () => orderedSteps({ ...line, typed: tp.typed, intent: f.intent, hasPaste: tp.hasPaste, ...(stats.find(x => x.topic === 'asks') ? { stat: stats.find(x => x.topic === 'asks')!.short } : {}) })],
    ['fresh', () => freshHint({ ...line, draft: tp.typed, intent: f.intent, fill: f.fill, recent: s.prompts.map(p => p.text), busy: f.busy })],
  ]
  for (const [kind, make] of locals) {
    if (quiet.kinds.has(kind)) continue
    // The clear rewrite puts several asks in order too, and fixes their words.
    if (kind === 'steps' && cfg.style === 'clear' && mode.mode === 'ai') continue
    const offer = make()
    if (offer) {
      dbg($, `local: ${kind} (0 tokens)`)
      return present($, s, seq, offer, f)
    }
  }
  // No model may be asked (aiHints off, a data rule, no yes): a strong where only.
  if (mode.mode === 'local') {
    const ranked = s.vocab ? rankFiles(tp.typed, s.vocab, now) : []
    const offer = quiet.kinds.has('where') ? null : localWhere({ ...line, hasPath, ranked })
    if (!offer) return dbg($, `local: nothing (${mode.reason}, no model)`)
    dbg($, 'local: where (0 tokens, no model)')
    return present($, s, seq, offer, f)
  }
  if (mode.mode === 'ask') return askOnFetch($, s, sid, seq)

  if (cfg.style === 'clear') return clearUp($, s, seq, f, tp.marked, windows)

  // §3.4: the result cache, revalidated before showing.
  const hit = cacheFind(s.cache, tp.typed)
  if (hit && !(d.reopened && hit.how !== 'exact')) {
    dbg($, `cache: ${hit.how} hit (${hit.entry.answer.k}) · 0 tokens`)
    // A best version only for the very draft it was written for.
    return judge($, s, seq, hit.entry.answer, hit.entry.pack, f, { lane: 'cache' }, hit.entry.typed === f.typed)
  }

  // §3.5: the pre-score. No kind open, no call.
  // Live run 2026-12-18: a file from history that is not in this folder was
  // offered, then its use rejected (B-file). Only files that exist here.
  const cwdNow = await $.session.cwd().catch(() => '')
  const ranked: typeof rankedAll = []
  const rankedAll = s.vocab ? rankFiles(tp.typed, s.vocab, now) : []
  // Hint study review 2026-12-18: checked at once, not one after another (it sat before every call).
  const here = await Promise.all(rankedAll.slice(0, 8).map(r => $.fs.exists(`${cwdNow}/${r.file.path.replace(/\/$/, '')}`).catch(() => false)))
  rankedAll.slice(0, 8).forEach((r, i) => { if (here[i]) ranked.push(r) })
  if (d.seq !== seq) return
  const candidates = ranked.filter(r => r.score > 0).length
  const quote = pastQuote(tp.typed, s.history, s.next)
  const error = f.busy ? undefined : s.lastError
  // Plan 2e: the task's type and what its checklist misses (minus what they write themselves).
  const { taskType, missing } = typeOf(tp.typed, f.intent)
  dbg($, `task: ${taskType} · missing ${missing.join(',') || 'none'}`)
  const opened = openKinds({ typed: tp.typed, intent: f.intent, hasPath, busy: f.busy, hasPaste: tp.hasPaste, candidates, ...(quote ? { quote } : {}), finishStat: stats.some(x => x.topic === 'finish'), ...(error ? { error } : {}), taskType, missing })
  const open = opened.filter(k => !quiet.kinds.has(k))
  const quietOnly = opened.length > 0 && open.length === 0
  if (open.length === 0 && quietOnly) {
    // Hint audit 2026-12-18: the kinds open here were turned quiet: no call
    // (it saves usage), but the free line still helps a new draft.
    dbg($, 'pre-score: the open kinds are quiet · no call')
    return checklistFallback($, s, seq, f, 'quiet kinds')
  }
  if (open.length === 0) {
    // In the test profile, show that the draft was checked.
    if (cfg.profile === 'test') await paintMark($, d, FINE)
    return dbg($, `pre-score: nothing open · no call (${candidates} where-candidates, ${quote ? 'a' : 'no'} past tail)`)
  }
  const go = await mayCall($, s, seq, f, open, windows)
  if (!go) return
  const { words, caps, today } = go

  const stat = (open.includes('done') ? stats.find(x => x.topic === 'finish') : undefined) ?? stats.find(x => x.topic === 'kind')
  // The person's last ask in this chat, when the draft goes on with it (short, scrubbed).
  const asked = chatContext(tp.typed, s.prompts.map(p => p.text), s.lastReply, { asks: 1, chars: 100, reply: 160 })?.asks[0]
  const pack = buildPack({ marked: tp.marked, lang: f.lang, intent: f.intent, asks, ...(f.fill !== undefined ? { fill: f.fill } : {}), busy: f.busy, open, ranked, ...(quote ? { quote } : {}), ...(error ? { error } : {}), ...(stat ? { stat } : {}), ...(s.lastReply ? { reply: s.lastReply } : {}), ...(asked ? { asked } : {}), skip: skipped(), taskType, missing, now })
  const req = buildHintRequest(pack, cfg.hintModel, warmed ? TIMEOUT_MS : COLD_TIMEOUT_MS)
  dbg($, `call start: ${cfg.hintModel} · draft ${seq} · open ${pack.open.join(',')} · pack ≈${estTokens(pack.text)} tokens + system ≈${estTokens(SYSTEM_V4)} (cached) · F${pack.files.length} P${pack.quote ? 1 : 0} E${pack.error ? 1 : 0} S${pack.stat ? 1 : 0}`)
  await callModel($, s, seq, req, f, async (text, meta) => {
    const a = parseAnswer(text)
    if (!a) {
      d.last = { words, result: 'dropped' }
      dbg($, 'reject parse: not the JSON asked for')
      await editRows($, rs => [...rs, { id: `${activeSid ?? ''}:${seq}:${f.now}`, ts: f.now, sessionId: activeSid ?? '', kind: 'done', shown: false, dropped: 'parse', lang: f.lang, ...meta }])
      return
    }
    s.cache = cachePut(s.cache, { key: cacheKey(f.typed), typed: f.typed, answer: a, pack })
    await judge($, s, seq, a, pack, f, meta)
  }, { caps, today })
}

type CallWindows = readonly { kind?: string; percentUsed: number }[]
function refuse($: EngineInterface, msg: string): null {
  dbg($, msg)
  return null
}

// Whether the model may be asked about this draft now: the caps, the plan and
// the yes. Null: no (a free line may have been shown instead).
async function mayCall($: EngineInterface, s: Sess, seq: number, f: DraftFacts, open: readonly string[], windows: CallWindows): Promise<{ words: string[]; caps: CallCaps; today: string } | null> {
  const d = s.draft
  const label = open.join(',')
  const lim = limits()
  // Hint audit 2026-12-18: every way of not calling the model still leaves
  // the free checklist line (0 tokens). The anti-nag gap now saves calls;
  // it never silences a new draft.
  const blocked = showBlock({ shownOpen: s.shownOpen, sentSinceShown: s.sentSinceShown, gap: s.gap, draftShown: d.shown }, label.includes('error') ? 'error' : 'model', lim)
  if (blocked === 'gap') {
    dbg($, `pre-score: open ${label} · no call (show cap: gap, gap ${s.gap}, sent since ${s.sentSinceShown})`)
    await checklistFallback($, s, seq, f, 'the gap after ignored hints')
    return null
  }
  if (blocked) return refuse($, `pre-score: open ${label} · no call (show cap: ${blocked}, gap ${s.gap}, sent since ${s.sentSinceShown})`)
  const words = wordsOf(f.typed)
  // Hint study 2026-12-18: a draft that already showed a hint and is still
  // being written stays quiet until it says more (the generic line came back
  // at every mid-sentence pause).
  const writing = d.rows.some(r => r.shown)
  // A held-back answer, like a hint written past, is asked again after 3 new words.
  if (!changedEnough(d.last, words, d.calls, d.reopened || d.last?.result === 'dropped' ? REOPEN_WORDS : undefined)) {
    dbg($, `pre-score: open ${label} · no call (not changed enough since the last call, ${d.calls} answered)`)
    // The model said the draft is fine: stay quiet.
    if (d.last?.result !== 'none' && !writing) await checklistFallback($, s, seq, f, 'no new call')
    return null
  }
  if (d.started >= (d.reopened ? MAX_CALLS_WRITING_ON : MAX_STARTS_PER_DRAFT)) {
    dbg($, `pre-score: open ${label} · no call (${d.started} calls started on this draft)`)
    if (!writing) await checklistFallback($, s, seq, f, 'the calls on this draft')
    return null
  }
  const day = (await storeGet<{ day: string; calls: number; tokens: number }>($, 'hintDay')) ?? { day: '', calls: 0, tokens: 0 }
  const today = dayOf(f.now)
  const caps: CallCaps = { ...s.caps, day: day.day, dayCalls: day.calls, dayTokens: day.tokens }
  const cap = callBlock(caps, f.now, today, windows, lim)
  s.caps = { ...s.caps, planHeld: planHeldAfter(s.caps, windows) }
  if (cap) {
    // No AI call, but never silent: the free checklist line still shows, and
    // a plan near its limit says so (live run 2026-12-18).
    dbg($, `pre-score: open ${label} · no call (call cap: ${cap})`)
    const top = Math.round(Math.max(0, ...windows.map(w => w.percentUsed)))
    await checklistFallback($, s, seq, f, `call cap ${cap}`, cap === 'plan-window' ? `AI hints paused: your Claude plan is ${top}% used` : undefined)
    return null
  }
  // No call ever before a yes, read again now.
  if ((await consentOf($)) !== 'yes') return refuse($, 'pre-score: no call (no yes to sending drafts)')
  dbg($, `pre-score: open ${label} · calling`)
  return { words, caps, today }
}

// ---- What is typed, cleared up (clear.ts): no guess at the rest, nothing added.
async function sayRefining($: EngineInterface): Promise<void> {
  if (await inApp($)) await showMood($, 'think')
}

async function clearUp($: EngineInterface, s: Sess, seq: number, f: DraftFacts, marked: string, windows: CallWindows): Promise<void> {
  const d = s.draft
  // Tab replaces the box: a paste, a picture or a secret in it would be lost.
  if (f.hasPaste || scrub(marked) !== marked) return checklistFallback($, s, seq, f, 'a paste or a secret in the draft')
  if (clearQuiet(await loadRows($), f.now, (await storeGet<number>($, 'hintResetAt')) ?? 0)) return dbg($, 'clear: quiet today (5 skipped in a row)')
  const told = await readFeedback($)
  if (wasWrong(told, 'live', f.typed)) return dbg($, 'clear: not wanted for a prompt like this')
  const hit = s.cleared.find(x => x.typed === f.typed)
  if (hit) return judgeClear($, s, seq, hit.answer, hit.chat, f, { lane: 'cache' }, hit.way)
  const go = await mayCall($, s, seq, f, ['clear'], windows)
  if (!go) return
  const rows = await $.session.messages({ last: CLEAR_MESSAGES }).catch(() => [])
  const chat = clearChat((Array.isArray(rows) ? rows : []).filter(m => typeof m === 'object' && m !== null && 'role' in m && typeof (m as { text?: unknown }).text === 'string') as unknown as { role: string; text: string }[])
  const ways: Way[] = (await waysFor($, f.typed, f.fill, true)).filter(w => !s.waysShown.has(w.id))
  if (d.seq !== seq) return
  const prompt = clearPrompt(f.typed, chat, f.lang, [...feedbackLines(told, f.typed), ...missingLines(typeOf(f.typed, f.intent).missing), ...wayLines(ways)])
  dbg($, `call start: ${cfg.hintModel} · draft ${seq} · clear · about ${estTokens(prompt)} tokens`)
  await callModel($, s, seq, buildClearRequest(prompt, cfg.hintModel, f.typed.length > DRAFT_CHARS ? LONG_TIMEOUT_MS : warmed ? TIMEOUT_MS : COLD_TIMEOUT_MS), f, async (text, meta) => {
    const a = parseClear(text)
    if (a === null) {
      d.last = { words: go.words, result: 'dropped' }
      return dbg($, 'reject parse: not the JSON asked for')
    }
    const way = parseWay(a, ways, PACE[often].fitLive)
    dbg($, `way: ${typeof a.way === 'string' && a.way ? a.way : 'none'} (fit ${String(a.fit ?? 0)}) of ${ways.length}`)
    await keepWay($, f.typed, way)
    s.cleared = [...s.cleared, { typed: f.typed, answer: a, chat, ...(way ? { way } : {}) }].slice(-20)
    await judgeClear($, s, seq, a, chat, f, meta, way)
  }, go)
}

async function judgeClear($: EngineInterface, s: Sess, seq: number, answer: ClearAnswer, chat: ClearChat, f: DraftFacts, meta: CallMeta, way?: WayShown): Promise<void> {
  const d = s.draft
  const v = checkClear(answer.best, f.typed, chat, f.lang)
  let adds: Added[] = checkAdds(answer.adds, f.typed, chat, f.lang, 'ok' in v ? v.ok : '').filter(a => !skipped().includes(a.piece))
  dbg($, `clear: ${'ok' in v ? 'rewritten' : 'same' in v ? 'fine as typed' : `rewrite held back (${v.drop})`} · added ${adds.map(a => a.piece).join(',') || 'nothing'} of ${Array.isArray(answer.adds) ? answer.adds.length : 0}`)
  // Without a rewrite to trust, the pieces go under their own words.
  const base = 'ok' in v && (adds.length > 0 || !onlySpelling(v.ok, f.typed)) ? v.ok : adds.length > 0 ? f.typed.trim() : null
  const tip = way ? `${way.title}. ${wayText(way, false)}` : undefined
  if (base === null) {
    // A better way stands on its own where there is no other suggestion.
    if (way) {
      s.waysShown.add(way.id)
      return present($, s, seq, { kind: 'best', lane: meta.lane, ghost: '', line: `✦ ${tip}`, ref: WAY_REF, way }, f, meta)
    }
    if ('same' in v || 'ok' in v) {
      if (await inApp($)) void showMood($, 'good').catch(() => undefined)
      d.last = { words: wordsOf(f.typed), result: 'none' }
      if (cfg.profile === 'test' && s.draft === d && d.seq === seq) await paintMark($, d, FINE)
      return
    }
    d.last = { words: wordsOf(f.typed), result: 'dropped' }
    return checklistFallback($, s, seq, f, 'a rewrite held back')
  }
  const names = () => adds.map(a => a.piece)
  const block = () => bestBlock({ best: withAdds(base, adds), adds: names(), lesson: tip ? null : lessonFor(teach, names()), ghost: false, width: COLUMNS, rows: f.typed.length > DRAFT_CHARS ? LONG_ROWS : CLEAR_ROWS, ...(tip ? { tip } : {}) })
  // Too tall for the block: the least useful piece goes first.
  let line = block()
  while (line === null && adds.length > 0) {
    adds = adds.slice(0, -1)
    line = block()
  }
  if (line === null || (adds.length === 0 && !('ok' in v))) {
    d.last = { words: wordsOf(f.typed), result: 'dropped' }
    return checklistFallback($, s, seq, f, 'more rows than the block shows')
  }
  if (way) s.waysShown.add(way.id)
  await present($, s, seq, { kind: 'best', lane: meta.lane, ghost: '', line, ref: CLEAR_REF, best: { text: withAdds(base, adds), adds: names() }, base, pieces: adds, ...(way ? { way } : {}) }, f, meta)
}

// ---- §4.1 the call, with the indicator past 250 ms; every outcome logged
// with its tokens (in / cached read / cache write / out) and latency.
async function callModel($: EngineInterface, s: Sess, seq: number, req: ModelCompleteRequest, f: DraftFacts, answered: (text: string, meta: CallMeta) => Promise<void>, o: { caps: CallCaps; today: string }): Promise<void> {
  const d = s.draft
  const stop = new AbortController()
  d.stop = stop
  d.started++
  // An app draws no mark in its box: the coach says it there, at once (the timer
  // below may run late).
  const said = sayRefining($).catch(() => undefined)
  d.indicator = $.clock.after(INDICATOR_MS, () => {
    if (d.stop !== stop || s.draft !== d || d.seq !== seq || d.ghost) return
    paintMark($, d, REFINING).then(() => dbg($, 'indicator: ◇ refining… (call past 250 ms)'), () => undefined)
  })
  const t0 = await $.clock.now()
  let outcome: CallOutcome = 'failed'
  let tokens = 0
  try {
    let r
    try {
      r = await $.model.complete(req, { signal: stop.signal })
    } catch (err) {
      // Only a request the engine refuses to send rejects (a blocked model).
      outcome = 'refused'
      return dbg($, `call refused by the engine: ${err} · AI suggestions off for this session`)
    }
    d.indicator?.cancel()
    d.indicator = undefined
    const ms = (await $.clock.now()) - t0
    if (!r.isAnswered) {
      // A timeout is a failure (it ran its full time); a cut by typing is an abort.
      outcome = r.reason === 'aborted' ? (stop.signal.aborted ? 'aborted' : 'timeout') : 'failed'
      if ('usage' in r && r.usage) tokens = costOf(r.usage)
      dbg($, `call end: ${r.reason}${r.reason === 'aborted' ? (stop.signal.aborted ? ' (typing)' : ' (timeout)') : ''} after ${ms}ms${tokens ? ` · ${tokens} tokens spent` : ''}`)
      // Live run 2026-12-18: a call cut by typing within a second spent next
      // to nothing; it does not use up the draft's calls (2 cuts at most).
      if (outcome === 'aborted' && ms < 1500 && d.cuts < 2) {
        d.cuts++
        d.started--
      }
      if (outcome !== 'aborted') await checklistFallback($, s, seq, f, outcome)
      return
    }
    outcome = 'answered'
    warmed = true
    const u = r.usage
    tokens = costOf(u)
    const cut = u.output_tokens >= (req.maxTokens ?? HINT_MAX_TOKENS) - 16
    dbg($, `call end: answered after ${ms}ms · in ${u.input_tokens} · cached ${u.cache_read_input_tokens} · cache write ${u.cache_creation_input_tokens} · out ${u.output_tokens}/${req.maxTokens ?? HINT_MAX_TOKENS}${cut ? ' (cut)' : ''} · model ${r.model ?? '?'}`)
    d.calls++
    const meta = { latencyMs: ms, tokensIn: u.input_tokens + u.cache_creation_input_tokens, tokensCached: u.cache_read_input_tokens, tokensOut: u.output_tokens }
    await answered(r.text, { lane: 'model', ...meta })
  } catch (err) {
    dbg($, `after the call failed: ${err}`)
  } finally {
    if (d.stop === stop) d.stop = undefined
    d.indicator?.cancel()
    d.indicator = undefined
    void said.then(() => doneThinking($)).catch(() => undefined)
    // The indicator goes on any end; nothing replaces it but a suggestion (or the test ✓).
    if (s.draft === d && d.seq === seq && d.marked === REFINING) await paintMark($, d, null)
    s.caps = afterCall(o.caps, outcome, tokens, await $.clock.now(), o.today)
    if (outcome !== 'refused') await $.store.set('hintDay', { day: o.today, calls: s.caps.dayCalls, tokens: s.caps.dayTokens }).catch(() => undefined)
  }
}

type CallMeta = { lane: 'model' | 'cache'; latencyMs?: number; tokensIn?: number; tokensCached?: number; tokensOut?: number }

// §4.7: an answer (fresh or cached) held to every check, then shown or
// dropped. `bestFor`: the answer was written for this very draft (a cache hit
// for a shorter one may give its addition, never its best version).
async function judge($: EngineInterface, s: Sess, seq: number, a: ModelAnswer, pack: Pack, f: DraftFacts, meta: CallMeta, bestFor = true): Promise<void> {
  const d = s.draft
  const cwd = await $.session.cwd().catch(() => '')
  const existing = new Set<string>()
  await Promise.all(slotIds(`${a.add} ${a.best}`).filter(x => x.startsWith('F')).map(async id => {
    const file = pack.files.find(x => x.id === id)
    if (file && (await $.fs.exists(`${cwd}/${file.path.replace(/\/$/, '')}`).catch(() => false))) existing.add(id)
  }))
  const r = decide(a, pack, {
    typed: f.typed, intent: f.intent, lang: f.lang, busy: f.busy, hasPaste: f.hasPaste, quiet: f.quiet, prefix: f.prefix, recent: s.recent.flat(),
    sameDraft: s.draft === d && d.seq === seq, existing, ...typeOf(f.typed, f.intent), skip: skipped(), lesson: list => lessonFor(teach, list),
    columns: COLUMNS, lane: meta.lane, bestFor,
  })
  for (const l of r.log) dbg($, l)
  if ('offer' in r) return present($, s, seq, r.offer, f, meta)
  if ('none' in r) {
    d.last = { words: wordsOf(f.typed), result: 'none' }
    if (cfg.profile === 'test' && s.draft === d && d.seq === seq) {
      await paintMark($, d, FINE)
      dbg($, 'shown: ✓ (the model judged the draft fine; test profile only)')
    }
    return
  }
  d.last = { words: wordsOf(f.typed), result: 'dropped' }
  // In the test profile, a held-back answer is shown as such, never a bare flash.
  if (cfg.profile === 'test' && s.draft === d && d.seq === seq) await paintMark($, d, `✗ held back (${r.drop})`)
  else await checklistFallback($, s, seq, f, `reject ${r.drop}`)
  const { lane, ...nums } = meta
  await editRows($, rows => [...rows, { id: `${activeSid ?? ''}:${seq}:${f.now}`, ts: f.now, sessionId: activeSid ?? '', kind: r.kind as RowKind, lane, shown: false, dropped: r.drop, lang: f.lang, gain: a.gain, ...nums }])
}

// Live run 2026-12-18: a held-back or late answer left nothing. The free
// checklist line for the task's type shows instead (0 tokens).
async function checklistFallback($: EngineInterface, s: Sess, seq: number, f: DraftFacts, why: string, note?: string): Promise<void> {
  if (s.draft.seq !== seq || s.draft.shown || s.draft.ghost) return
  const { taskType, missing } = typeOf(f.typed, f.intent)
  const line = checklistLine(taskType, missing, f.lang, f.prefix)
  const text = line && note ? `${line}  ·  ${note}` : line
  if (!text || f.quiet.kinds.has('checklist')) return dbg($, `fallback: nothing (${why})`)
  dbg($, `local: checklist after ${why} (0 tokens)`)
  await present($, s, seq, { kind: 'checklist', lane: 'local', ghost: '', line: text, ref: `checklist:${taskType}` }, f)
}

// ---- Display: the caps, the held-back group, then the paint.
async function present($: EngineInterface, s: Sess, seq: number, offer: Offer & { plain?: string; way?: WayShown; base?: string; pieces?: Added[] }, f: DraftFacts, meta: Partial<CallMeta> = {}): Promise<void> {
  const d = s.draft
  const sid = await $.session.id()
  if (d.seq !== seq) return dbg($, `reject V3: the draft changed (${offer.kind})`)
  const lim = limits()
  // The gap is checked before the call (it saves calls); a new draft is never left blank by it.
  const blocked = showBlock({ shownOpen: s.shownOpen, sentSinceShown: s.sentSinceShown, gap: 0, draftShown: d.shown || d.ghost !== undefined }, offer.kind, lim)
  if (blocked) return dbg($, `not shown: ${offer.kind} (show cap: ${blocked}, gap ${s.gap})`)
  const now = await $.clock.now()
  const id = `${sid}:${seq}:${now}`
  const { lane: _, ...nums } = meta
  const base: HintRow = { id, ts: now, sessionId: sid, kind: offer.kind as RowKind, lane: offer.lane, shown: false, lang: f.lang, ref: offer.ref, ...(offer.gain !== undefined ? { gain: offer.gain } : {}), ...(offer.word ? { word: offer.word } : {}), ...(offer.path ? { path: offer.path } : {}), ...nums }
  const firstOnAt = (await storeGet<number>($, 'hintFirstOnAt')) ?? now
  const row = { id, kind: offer.kind as RowKind, ref: offer.ref, shown: false, ...(f.fill !== undefined ? { fillAtShow: f.fill } : {}) }
  if (lim.holdBack && offer.take && heldBack(id, firstOnAt, now)) {
    d.shown = true
    d.last = { words: [], result: 'held' }
    d.rows.push(row)
    dbg($, `held back: ${offer.kind} (${offer.lane}) · the honest comparison group`)
    await editRows($, r => [...r, { ...base, heldBack: true }])
    // Hint audit 2026-12-18: the comparison group gets the free line, not a blank box.
    d.shown = false
    await checklistFallback($, s, seq, f, 'held back')
    if (!d.ghost) d.shown = true
    return
  }
  const painted = await paint($, { text: d.text, decorations: ghostDecorations(d.text, offer.ghost, offer.line) }).catch(() => ({ isPainted: false }))
  // Not painted: stale only if the box reads something else; else its row alone shows it.
  const stale = !painted.isPainted && (await $.prompt.read().catch(() => null))?.text !== d.text
  if (stale || s.draft !== d || d.seq !== seq) {
    dbg($, `reject V3: paint refused (the box no longer reads the draft) · ${offer.kind}`)
    await editRows($, r => [...r, { ...base, dropped: 'V3' }])
    return
  }
  d.ghost = { ...offer, base: d.text, rowId: id, draw: offer.ghost, ...(f.fill !== undefined ? { fillAtShow: f.fill } : {}) }
  d.shown = true
  d.marked = undefined
  d.last = { words: [], result: 'shown' }
  d.rows.push({ ...row, shown: true })
  s.sentSinceShown = 0
  await $.store.set('hintShownCount', ((await storeGet<number>($, 'hintShownCount')) ?? 0) + 1)
  await update($, liveHint, (): LiveHint => ({ line: offer.line, add: !!offer.take, best: !!offer.best, base: d.text, painted: painted.isPainted, ...(offer.take?.mode === 'append' ? { ending: offer.take.text } : {}), ...(offer.best ? { text: offer.base ?? offer.best.text } : {}), ...(offer.pieces?.length ? { adds: offer.pieces.map(a => ({ ...a, on: true })) } : {}), ...(offer.way ? { way: offer.way } : {}) }))
  dbg($, `shown: ${offer.kind} (${offer.lane}${offer.gain !== undefined ? `, gain ${offer.gain}` : ''}) ref ${offer.ref} · ${offer.take ? `${offer.take.mode} ${Array.from(offer.take.text).length} chars` : 'line only'} · "${offer.line}"`)
  await editRows($, r => [...r, { ...base, shown: true, line: offer.line }])
}

// A ghost's outcome: kept on its row, and what it does to the gap.
async function settle($: EngineInterface, s: Sess, g: Standing, outcome: Outcome, how: string): Promise<void> {
  dbg($, `${outcome}: ${g.kind} · ${how}`)
  await update($, liveHint, (): LiveHint => null)
  await editRows($, rows => rows.map(r => (r.id === g.rowId ? { ...r, outcome } : r)))
  if (outcome === 'accepted' && !s.draft.taken.includes(g.kind)) s.draft.taken.push(g.kind)
  s.gap = nextGap(s.gap, outcome)
  // Hint audit 2026-12-18: the session's cap counts hints said no to (sent
  // past or Esc), not every hint shown: line-only hints can't be taken, and
  // one replaced by writing on is no "no". 15 of them used to end the session's hints.
  if (outcome === 'ignored' || outcome === 'dismissed') s.shownOpen++
  if (outcome === 'accepted' || outcome === 'typed') s.shownOpen = Math.max(0, s.shownOpen - 1)
}

// ---- The send: what each suggestion on this draft became; the fix-up of the last.
// 4a: what the ledger keeps of it: the hint kinds taken, and the person's own words.
export type Submitted = { taken: string[]; own: string }
export async function hintSubmit($: EngineInterface, text: string): Promise<Submitted> {
  if (!cfg.liveHints) return { taken: [], own: text }
  const sid = await $.session.id()
  const s = sess(sid)
  const d = s.draft
  stopWork($, d, 'sent')
  const now = await $.clock.now()
  const tp = typedPart(text, d.spans)
  const fill = await $.session.usage().then(u => u.context.percent, () => undefined)
  // The prompt before: was this one a fix-up of it?
  const prev = s.prompts[s.prompts.length - 1]
  const cur: SentPrompt = { text, at: now }
  if (prev && s.lastSentRows.length > 0) {
    const fix = fixupStreak([prev, cur]) === 1
    const ids = new Set(s.lastSentRows)
    await editRows($, rows => rows.map(r => (ids.has(r.id) ? { ...r, fixupAfter: fix } : r)))
  }
  s.prompts = [...s.prompts, cur].slice(-20)
  // v4 teaching: only what they typed themselves counts as their habit: the
  // pastes, the additions and best version they took are left out (a taken
  // text edited since: its habits are left out).
  let own = tp.typed
  const notOwn: Habit[] = []
  for (const r of d.rows) {
    const added = r.added?.trim()
    if (!added) continue
    const at = own.indexOf(added)
    if (at >= 0) own = `${own.slice(0, at)} ${own.slice(at + added.length)}`
    else notOwn.push(...habitsIn(added))
  }
  if (await ensureTeach($)) {
    teach = noteOwn(d.bestTaken ? noteAccepted(teach, d.bestTaken) : teach, own, notOwn)
    await $.store.set('hintTeach', teach).catch(() => undefined)
  }
  // Enter with a ghost standing: it was never sent.
  if (d.ghost) {
    const g = d.ghost
    d.ghost = undefined
    // The two lines with nothing to take are taken by doing what they say.
    // Hint audit 2026-12-18: the checklist line and the "this = ?" ask are
    // taken by writing what they asked for (a piece the draft lacked, a place).
    const lacked = (t: string) => typeOf(t, intentOf(t)).missing.length
    const didLine = (g.kind === 'checklist' && lacked(tp.typed) < lacked(g.base)) || (g.kind === 'ask' && (hasAtPath(tp.typed) || namesPlace(tp.typed)))
    const took = didLine || (g.kind === 'fresh' && g.fillAtShow !== undefined && fill !== undefined && fill < g.fillAtShow / 2) || (g.kind === 'retry' && tp.hasPaste)
    await settle($, s, g, took ? 'accepted' : 'ignored', took ? 'done as the line said' : 'sent with the ghost standing')
  }
  for (const r of d.rows.filter(x => x.added !== undefined)) {
    const kept = keptAtSend(text, r.added!)
    await editRows($, rows => rows.map(x => (x.id === r.id ? { ...x, keptAtSend: kept } : x)))
  }
  s.recent = [...s.recent, d.rows.filter(r => r.shown).map(r => ({ kind: r.kind, ref: r.ref }))].slice(-3)
  s.lastSentRows = d.rows.map(r => r.id)
  s.sentSinceShown++
  // A new turn starts: the last one's failing line is no longer the latest.
  s.lastError = undefined
  if (d.rows.length) dbg($, `sent: ${d.rows.length} row(s) settled`)
  s.draft = newDraft(d.seq + 1)
  // Hint audit 2026-12-18: the sent draft's hint never stays painted over the empty box.
  if (d.ghost || d.marked || d.rows.some(r => r.shown)) await paint($, { text: '', decorations: [] }).catch(() => undefined)
  return { taken: [...d.taken, ...(d.bestTaken ? ['best'] : [])], own }
}

// ---- The turn ended: its failing line (E1), its files ("it" and "last
// turn"), the changed files; its cost goes on the rows. One read of the
// transcript's last 6 rows a turn, never per keystroke.
export async function hintTurnDone($: EngineInterface, live: LiveTurn, interrupted: boolean): Promise<void> {
  if (!cfg.liveHints) return
  const s = sess(await $.session.id())
  const now = await $.clock.now()
  const cwd = await $.session.cwd().catch(() => '')
  const root = `${slashed(cwd)}/`
  const files = [...new Set(live.tools.filter(t => ['Edit', 'Write', 'MultiEdit', 'NotebookEdit'].includes(t.name)).map(t => t.input.file_path ?? t.input.notebook_path).filter((p): p is string => typeof p === 'string'))]
  const last = s.prompts[s.prompts.length - 1]
  if (last) {
    last.endAt = now
    last.interrupted = interrupted
    last.files = files
  }
  if (s.lastSentRows.length) {
    const ids = new Set(s.lastSentRows)
    const cost = afterCacheOf(live.usage)
    await editRows($, rows => rows.map(r => (ids.has(r.id) ? { ...r, ...(live.turnId ? { sentTurnId: live.turnId } : {}), costAfter: cost } : r)))
  }
  const rel = files.map(slashed).filter(f => f.startsWith(root)).map(f => f.slice(root.length))
  s.lastTurnFiles = rel
  if (rel.length && s.vocab) {
    const facts = s.facts.map(f => ({ ...f, lastTurn: false }))
    const fresh = rel.slice(0, 3).map(path => ({ path, edits: (facts.find(f => f.path === path)?.edits ?? 0) + 1, lastEdit: now, lastTurn: true }))
    s.facts = mergeFacts(facts.filter(f => !rel.includes(f.path)), fresh)
    s.vocab = buildVocab(s.facts)
  }
  s.changed = (await changedFiles($, cwd)).map(f => f.path)
  // The history grew by a turn: its stats are worked out again, once.
  setHistory(s, await historyFor($))
  const read = await $.session.messages({ last: LAST_MESSAGES }).catch(() => [])
  const rows = (Array.isArray(read) ? read : []).filter((m): m is SessionMessage => typeof m === 'object' && m !== null && 'toolUses' in m)
  s.lastError = lastFailure(rows) ?? undefined
  s.lastReply = lastReplyLine(Array.isArray(read) ? read.filter((m): m is SessionMessage => typeof m === 'object' && m !== null && 'role' in m && 'text' in m) : []) ?? undefined
  dbg($, `turn done: E1 ${s.lastError ? `"${s.lastError}"` : 'none'} · edited ${rel.length} file(s) · ${s.changed.length} changed now`)
}

// ---- The one question before any draft leaves: what goes, exactly, and
// what comes back (author's decisions: v2's, v3's error line, v4's last
// answer line and rewrite).
export const SENT = 'your unsent draft, your last few messages in this chat and most of Claude\'s last answer, with your notes to me and the names of your skills (secrets taken out)'
function consentQuestion(): string {
  const model = /haiku/i.test(cfg.hintModel) ? 'Claude Haiku, a small model' : /sonnet/i.test(cfg.hintModel) ? 'Claude Sonnet' : cfg.hintModel
  return `Typing hints: may yescoach send ${SENT} to ${model}? It rewrites what you typed so Claude understands it the first time, and adds the details that are missing (Tab uses it, and you can still change it). It may point to one of your skills that fits. It uses a little of your plan.`
}
const YES = 'Yes, send drafts'
const NO = 'No, local hints only'

async function askConsent($: EngineInterface, s: Sess, when: string): Promise<boolean> {
  s.consentAsked = true
  dbg($, `consent: asking (${when})`)
  const answer = await $.ui.ask(consentQuestion(), { options: [YES, NO], header: 'Hints' }).catch(() => undefined)
  if (answer === YES || answer === NO) {
    await $.store.set(CONSENT_KEY, answer === YES ? 'yes' : 'no')
    dbg($, `consent: ${answer === YES ? 'yes' : 'no'}`)
    return answer === YES
  }
  dbg($, 'consent: dismissed (asked again in a later session)')
  return false
}

// The first time a hint would be fetched. Never while /coach start is reading
// (it asks right after its read); at most once a session.
async function askOnFetch($: EngineInterface, s: Sess, sid: string, seq: number): Promise<void> {
  if (s.consentAsked) return dbg($, 'gate skip: waiting for a yes (asked this session)')
  if ((await read($, bandAtom)).phase === 'reading') return dbg($, 'gate skip: /coach start is reading; it asks after')
  // A yes runs the draft already in the box at once (live run: it waited for
  // the next keystroke).
  if ((await askConsent($, s, 'first hint')) && s.draft.seq === seq) {
    dbg($, 'consent: yes, running the draft in the box')
    await onPause($, sid, seq)
  }
}

// Right after /coach start's read, when no answer is kept yet.
export async function askAfterStart($: EngineInterface): Promise<void> {
  if (!cfg.liveHints || !cfg.aiHints) return
  if ((await consentOf($)) !== undefined) return
  const s = sess(await $.session.id())
  if (s.consentAsked) return
  await askConsent($, s, 'after /coach start')
}

// ---- `/coach hints`, `/coach hints on|off`, `/coach quiet`.
const said = (text: string): CommandRunResult => ({ text, isTextDisplayOnly: true })

export async function coachHints($: EngineInterface, arg: string): Promise<CommandRunResult> {
  const now = await $.clock.now()
  if (arg === 'off') {
    await $.store.set('hintsOff', true)
    await applyLive($)
    return said('Typing hints are off. /coach hints on brings them back.')
  }
  if (arg === 'on') {
    await $.store.set('hintsOff', false)
    await $.store.set('hintResetAt', now)
    if (cfg.aiHints) await $.store.set(CONSENT_KEY, 'yes')
    await applyLive($)
    return said(`Typing hints are on${cfg.aiHints ? `: ${SENT} go to ${cfg.hintModel}, for a clear rewrite of what you typed with the missing details added (Tab uses it). /coach hints off stops it` : ' (local only)'}.`)
  }
  const rows = await loadRows($)
  const consent = await consentOf($)
  const off = (await storeGet<boolean>($, 'hintsOff')) === true || !cfg.liveHints
  const status = off ? 'Typing hints: off · /coach hints on' : `Typing hints: on · ${cfg.aiHints && consent === 'yes' ? `written by ${cfg.hintModel} from your draft` : cfg.aiHints && consent === undefined ? 'local until you say yes once' : 'local only'} · profile ${cfg.profile} · /coach hints off`
  const turns = await historyFor($)
  const weekTokens = turns.filter(t => now - Date.parse(t.ts) < 7 * DAY).reduce((n, t) => n + t.tokens, 0)
  const weekly = weeklyHintLines(rows, now, weekTokens > 0 ? { weekTokens } : {})
  const quiet = quietLines(mutedState(rows, now, { resetAt: (await storeGet<number>($, 'hintResetAt')) ?? 0, firstOnAt: (await storeGet<number>($, 'hintFirstOnAt')) ?? now, thumbs: (await storeGet<{ kind: string; ref?: string }[]>($, 'hintMutes')) ?? [], quietDays: limitsFor(cfg.profile, cfg.dailyCalls).quietDays }))
  if (clearQuiet(rows, now, (await storeGet<number>($, 'hintResetAt')) ?? 0)) quiet.push('Clear rewrites are resting until tomorrow: you skipped 5 in a row · /coach hints on to bring them back')
  const last = rows.filter(r => r.shown && r.line).slice(-BAND_ROWS).reverse()
  if (last.length) await claimSlot($, 'hints')
  if (last.length) await update($, hintsBand, (): HintsBand => ({ rows: last.map(r => ({ id: r.id, kind: r.kind, ...(r.ref ? { ref: r.ref } : {}), line: r.line!, ts: r.ts })) }))
  return said([status, ...weekly, ...quiet, ...(last.length ? [] : ['No suggestions shown yet.'])].join('\n'))
}

// For /coach doctor: whether live suggestions can work here, and if not, why.
export async function liveSays($: EngineInterface): Promise<string> {
  const info = await attempt(() => $.session.info())
  const offBox = await $.session.usage({ breakdown: 'summary' }).then(u => u.context.breakdown?.isPersistedOffBox, () => undefined)
  const consent = await consentOf($)
  const mode = hintMode({
    liveHints: cfg.liveHints, aiHints: cfg.aiHints, screenReader: info?.isScreenReader, remote: info?.isWorkspaceRemote, dataRules: info?.dataRules, offBox,
    quietToday: (await storeGet<string>($, 'quietDay')) === dayOf(await $.clock.now()), hintsOff: (await storeGet<boolean>($, 'hintsOff')) === true, ...(consent ? { consent } : {}),
  })
  if (mode.mode === 'ai') return 'ready.'
  if (mode.mode === 'ask') return 'waiting for your yes. Start typing a prompt, pause for a few seconds, and I will ask.'
  if (mode.reason === 'data rules unknown') return `off, free tips only. I can't check your company's rules, so I send nothing. ${info ? 'Check that you are signed in.' : 'A newer Claude Code can tell me.'}`
  if (mode.reason.startsWith('data rules')) return "off, free tips only. Your company's rules limit what I may send."
  if (mode.reason === 'remote control') return offBox ? 'off, free tips only, because this chat is also open on another device.' : "off, free tips only. I can't check if this chat is open on another device, so I send nothing."
  if (mode.reason === 'said no to sending drafts') return 'off, free tips only, because you said no. To turn them on, type /coach hints on'
  if (mode.reason === '/coach quiet') return 'quiet until tomorrow, as you asked.'
  if (mode.reason === 'remote host') return 'off, because this chat runs on another computer.'
  if (mode.reason === 'screen reader') return 'off with a screen reader.'
  return mode.mode === 'local' ? 'off, free tips only. The AI part is off in the plugin options.' : 'off. /coach hints on brings them back.'
}

export async function coachQuiet($: EngineInterface): Promise<CommandRunResult> {
  await $.store.set('quietDay', dayOf(await $.clock.now()))
  await showLook($)
  await clearStanding($)
  return said('Quiet for today: no typing hints until tomorrow.')
}

async function clearStanding($: EngineInterface): Promise<void> {
  const s = sessions.get(await $.session.id())
  if (!s) return
  stopWork($, s.draft, 'hints turned off')
  if (s.draft.ghost) await settle($, s, s.draft.ghost, 'cleared', 'hints turned off')
  s.draft.ghost = undefined
  s.draft.shown = true
  await paint($, { decorations: [] }).catch(() => undefined)
}

export async function closeHintsBand($: EngineInterface): Promise<void> {
  await update($, hintsBand, (): HintsBand => null)
}

// 👎 on a row: that kind + ref goes quiet, and the line (never a draft) is kept.
async function thumbsDown($: EngineInterface, id: string): Promise<void> {
  const cur = await read($, hintsBand)
  const row = cur?.rows.find(r => r.id === id)
  if (!row) return
  const mutes = (await storeGet<{ kind: string; ref?: string }[]>($, 'hintMutes')) ?? []
  await $.store.set('hintMutes', [...mutes, { kind: row.kind, ...(row.ref ? { ref: row.ref } : {}) }].slice(-200))
  const misses = (await storeGet<{ ts: number; line: string }[]>($, 'hintMisses')) ?? []
  await $.store.set('hintMisses', [...misses, { ts: await $.clock.now(), line: row.line }].slice(-200))
  dbg($, `thumbs down: ${row.kind} ${row.ref ?? ''}`)
  if (cur!.rows.length === 1) return askFeedback($, { kind: row.ref === CLEAR_REF ? 'live' : row.kind, draft: '', said: row.line })
  await update($, hintsBand, (b): HintsBand => (b ? (b.rows.length > 1 ? { rows: b.rows.filter(r => r.id !== id) } : null) : null))
}

const ago = (ms: number): string => (ms < 3_600_000 ? `${Math.max(1, Math.round(ms / 60_000))}m ago` : ms < DAY ? `${Math.round(ms / 3_600_000)}h ago` : `${Math.round(ms / DAY)}d ago`)

export async function drawHintsBand($: EngineInterface, e: RenderInput<'AbovePrompt'>, next: Next<'ui.render', RenderInput<'AbovePrompt'>>) {
  if (e.props.hasSurvey) return next(e)
  const cur = await read($, hintsBand)
  if (!cur) return next(e)
  const { Box, Button, Text } = $.ui.resolve(e)
  const now = await $.clock.now()
  return (
    <Box flexDirection="column">
      {await next(e)}
      <Text bold>yescoach · your last typing hints</Text>
      <Text dimColor>{'─'.repeat(Math.min(60, e.props.bodyColumns))}</Text>
      {cur.rows.map(r => (
        <Box flexDirection="row" gap="sm">
          <Text dimColor>{`${KIND_NAMES[r.kind as RowKind] ?? r.kind} · ${ago(now - r.ts)}`}</Text>
          <Text>{r.line}</Text>
          <Button key={`hint-miss-${r.id}`} label="👎" onPress={() => thumbsDown($, r.id)} />
        </Box>
      ))}
      <Box flexDirection="row" marginLeft={1}>
        <Button key="hints-close" label="Close" onPress={() => closeHintsBand($)} />
      </Box>
    </Box>
  )
}

// ---- The live hint's own row: Add (what → did), Use better (what Tab did), ✕ (what Esc did).
export async function takeHint($: EngineInterface, how: 'add' | 'best'): Promise<void> {
  const s = activeSid === undefined ? undefined : sessions.get(activeSid)
  const d = s?.draft
  if (!s || !d?.ghost) return
  if (how === 'best' && d.ghost.best) {
    const g = d.ghost
    d.accepting = { rowId: g.rowId, key: 'button best', text: g.best!.text, mode: 'replace' }
    d.bestTaken = g.best!.adds as Habit[]
    const r = await $.prompt.fill({ text: cleanText(g.best!.text), mode: 'replace' }).catch(() => ({ isFilled: false }))
    if (!r.isFilled) { d.accepting = undefined; d.bestTaken = undefined }
    else await taken($, d, cleanText(g.best!.text))
    return
  }
  const take = acceptable(d.ghost, { text: d.text, cursor: d.text.length })
  if (!take) return
  d.accepting = { rowId: d.ghost.rowId, key: 'button add', text: take.text, mode: take.mode }
  const r = await $.prompt.fill({ text: cleanText(take.text), mode: take.mode }).catch(() => ({ isFilled: false }))
  if (!r.isFilled) d.accepting = undefined
  else await taken($, d, take.mode === 'append' ? d.text + cleanText(take.text) : cleanText(take.text))
}
// An app may not report our own fill as a change of its box: the suggestion is
// settled here then, so its card goes.
async function taken($: EngineInterface, d: Draft, text: string): Promise<void> {
  if (d.accepting) await hintChange($, { text, cursor: text.length, origin: { kind: 'plugin', name: 'yescoach' } } as unknown as PromptChangeInput)
}

// The better way on a live suggestion: done, and the suggestion goes.
async function takeLiveWay($: EngineInterface, way: WayShown): Promise<void> {
  const box = await attempt(() => $.prompt.read())
  if (await useWay($, way, box?.text ?? '')) {
    await update($, liveHint, (): LiveHint => null)
    await showMood($, 'happy')
  }
}
// A piece taken out of the suggestion, or put back: what Use this takes follows.
async function flipPiece($: EngineInterface, piece: string | null): Promise<void> {
  const d = activeSid === undefined ? undefined : sessions.get(activeSid)?.draft
  const hint = await read($, liveHint)
  if (!d?.ghost?.best || !hint?.adds || hint.text === undefined) return
  const adds = hint.adds.map(a => (piece === null ? { ...a, on: true } : a.piece === piece ? { ...a, on: !a.on } : a))
  const on = adds.filter(a => a.on)
  d.ghost.best = { text: withAdds(hint.text, on), adds: on.map(a => a.piece) }
  await update($, liveHint, (h): LiveHint => (h ? { ...h, adds } : h))
}
// "Not helpful?" on a live suggestion.
async function notHelpful($: EngineInterface, hint: NonNullable<LiveHint>): Promise<void> {
  await dismissHint($)
  const way = hint.text === undefined ? hint.way : undefined
  await askFeedback($, way ? { kind: `way:${way.id}`, draft: hint.base, said: way.title, id: `way:${way.id}`, name: way.title } : { kind: 'live', draft: hint.base, said: hint.text ?? hint.line })
}

export async function dismissHint($: EngineInterface): Promise<void> {
  const s = activeSid === undefined ? undefined : sessions.get(activeSid)
  const d = s?.draft
  await update($, liveHint, (): LiveHint => null)
  if (!s || !d?.ghost) return
  const g = d.ghost
  d.ghost = undefined
  await settle($, s, g, 'dismissed', '✕')
  await paint($, { text: d.text, decorations: [] }).catch(() => undefined)
}

// Where the box shows the hint itself and the keys work (a terminal with
// yescoach-keys), the row would say it twice: not drawn. A terminal without the
// keys gets the buttons alone; every other surface the text and the buttons.
// (No local may be named `h`: it is what draws an element.)
export async function drawLiveHint($: EngineInterface, e: RenderInput<'AbovePrompt'>, next: Next<'ui.render', RenderInput<'AbovePrompt'>>) {
  const hint = await read($, liveHint)
  // Refining, where there is no room for the coach to say it.
  if (!hint && isApp(e.surface) && !e.props.hasSurvey && !hasRoom() && (await read($, moodAtom)) === 'think') {
    const { Box, Text } = $.ui.resolve(e)
    return <Box flexDirection="column">{await next(e)}<Text dimColor>{REFINING}</Text></Box>
  }
  if (!hint || e.props.hasSurvey) return next(e)
  const inBox = e.surface === 'terminal' && hint.painted
  if (inBox && (await read($, keysReady))) return next(e)
  const { Box, Button, Text } = $.ui.resolve(e)
  if (isApp(e.surface)) {
    const way = hint.way
    const wayButton = way && way.act.kind !== 'tell' ? <Button key="hint-way" label={way.button} {...(hint.text === undefined ? { variant: 'primary' as const } : {})} onPress={() => takeLiveWay($, way)} /> : null
    const no = <Button key="hint-no" label="Not helpful?" plain dimColor onPress={() => notHelpful($, hint)} />
    const close = <Button key="hint-dismiss" label="Close" onPress={() => dismissHint($)} />
    const lines = (hint.text ?? hint.line.replace(/^[✦◆◇] /, '').replace(/→ add( · )?/, '')).split('\n').filter(l => l.trim() !== '' && !l.startsWith('  tab use it'))
    const adds = hint.adds ?? []
    const el = $.ui.resolve(e)
    const ours = hint.text !== undefined
      ? card(el, e.surface, {
        title: 'A better version',
        body: [
          promptBlock(el, [...lines.map(text => ({ text })), ...adds.filter(a => a.on).map(a => ({ text: a.text, added: true, out: <Button key={`hint-piece-${a.piece}`} label="✕" plain dimColor onPress={() => flipPiece($, a.piece)} /> }))]),
          adds.some(a => !a.on) ? <Box flexDirection="row"><Button key="hint-back" label="Put lines back" plain dimColor onPress={() => flipPiece($, null)} /></Box> : null,
          way ? <Box flexDirection="column"><Text weight="semibold">{way.title}</Text><Text dimColor>{wayText(way, true)}</Text></Box> : null,
        ],
        buttons: [<Button key="hint-best" label="Put in my box" variant="primary" onPress={() => takeHint($, 'best')} />, wayButton, close], side: no,
      })
      : way
      ? card(el, e.surface, { title: way.title, body: [<Text>{wayText(way, true)}</Text>], buttons: [wayButton, close], side: no })
      : card(el, e.surface, {
        body: [<Box flexDirection="column">{lines.map(l => <Text>{l}</Text>)}</Box>, hint.ending ? <Text dimColor>{`…${hint.ending}`}</Text> : null],
        buttons: [hint.add ? <Button key="hint-add" label="Add" variant="primary" onPress={() => takeHint($, 'add')} /> : null, close], side: no,
      })
    return <Box flexDirection="column">{await next(e)}{ours}</Box>
  }
  // The keys' own words go: the buttons stand for them.
  const rows = hint.line.split('\n').filter(l => l.trim() !== '' && !l.startsWith('  tab use it')).map(l => l.replace(/→ add( · )?/, '').replace(/^✦ /, ''))
  return (
    <Box flexDirection="column">
      {await next(e)}
      {inBox ? null : rows.map((l, i) => (
        <Box flexDirection="row" gap="sm">
          <Text color="warning">{i === 0 ? '✦' : ' '}</Text>
          <Text dimColor>{l}</Text>
        </Box>
      ))}
      {!inBox && hint.ending ? <Box flexDirection="row" gap="sm"><Text> </Text><Text>{`…${hint.ending}`}</Text></Box> : null}
      <Box flexDirection="row" gap="sm" marginLeft={2}>
        {hint.add ? <Button key="hint-add" label="Add" onPress={() => takeHint($, 'add')} /> : null}
        {hint.best ? <Button key="hint-best" label="Use better" onPress={() => takeHint($, 'best')} /> : null}
        <Button key="hint-dismiss" label="✕" onPress={() => dismissHint($)} />
      </Box>
    </Box>
  )
}
