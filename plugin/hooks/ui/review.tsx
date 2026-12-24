// Check before you send: a prompt that ends with the trigger (`??`) never
// reaches Claude. A side model reviews it, shown a few of the person's own
// similar past prompts, and the band above the input shows the review with
// buttons. Nothing here enters the conversation but what the person sends
// with Use better or Use mine.
import { chatContext } from '../lib/chatctx'
import { clearChat } from '../lib/hints/clear'
import type { ChatContext } from '../lib/chatctx'
import { isTipOpen, openWhyTip } from './why'
import { atom, read, update } from 'claude-code'
import { claimSlot } from './slot'
import { fillOwn } from './box'
import { card, isApp, promptBlock } from './card'
import { oftenSkips } from '../lib/week'
import { linesOf, without } from '../lib/lines'
import { detectLang } from '../lib/hints/lang'
import { askOf, mayAsk, ownLine, parseLog, withAnswer } from '../lib/asking'
import { askFeedback, readFeedback } from './feedback'
import { showMood } from './mood'
import { isOn, settings } from './settings'
import { keepWay, useWay, waysFor } from './way'
import { feedbackLines } from '../lib/feedback'
import { PACE } from '../lib/settings'
import { parseWay, wayLines, wayText } from '../lib/ways'
import type { EngineInterface, Next, PromptSubmitAttachment, RenderChildren, RenderInput } from 'claude-code'
import type { AskShown, CoachUse, ReviewOutcome, ReviewState, ShownIdea, WayShown } from '../../types'
import { noteEdited } from '../lib/coach'
import { cleanText } from '../lib/clean'
import { plainCounts } from '../lib/counts'
import { inApp } from '../lib/typed'
import { attempt } from '../lib/compat'
import { ideaFor } from '../lib/ideas'
import { modelTipForDraft, predictKind } from '../lib/modeltip'
import { ideaMutes, toShown } from '../lib/mutes'
import { offerIdea } from './brain'
import { noteFolded } from './folded'
import { buildRequest, clipWords, isLongDraft, isReviewRequest, jsonOf, outcomeOf, outcomeText, parseLong, parseReview, safeBetter, safeLine, shortLines, similarPast, wrapWords } from '../lib/review'
import { excerpt, scrub } from '../lib/scrub'
import { followedByFixup } from '../lib/stats'
import { loadTurns } from '../lib/ingest'

const review = atom({ plugin: 'yescoach', key: 'review' } as const, null as ReviewState | null)

// The engine prints it as `Prompt dropped by a hook: <reason>`.
export const DROPPED = 'yescoach: checking your prompt first (not sent). See the box above your message.'
export const CANCELLED = 'yescoach: not sent, you cancelled the check.'
export const HEAD = 'yescoach · check before you send'
export const THINKING = 'yescoach · checking your prompt…'
export const FAILED = "Couldn't review this one."
// Over the better prompt of a long draft: what was done with it.
const LONG_TITLE = { rewrite: 'Better prompt', top: 'Better prompt · your full message goes under it', extra: 'Better prompt · your words, with this added under them', none: '' }
// Rows of a long better prompt shown; Edit shows it all.
const LONG_ROWS = 24
const LONG_TIMEOUT_MS = 60_000
export const STALE = 'You changed your prompt since. End it with ?? to check the new one.'
export const TOO_FEW = 'Not enough of your past prompts yet to compare.'
export const NOT_PLACED = "Couldn't put it in the box — copy it from above."
export const NOT_SENT = "Couldn't send it — press again, or copy it from above."
const TIMEOUT_MS = 30_000
const MISSES = 200
// The days of the person's history the review compares with (as the score's).
const HISTORY_DAYS = 90

// Each review's id, and the call it is waiting on while it runs.
let seq = 0
const stops = new Map<number, AbortController>()

// The band's layout: text starts after a gutter of 4 cells (` ✓  `); the
// better prompt's bar takes 2 more (`┃ `); the rule under the title is 60
// cells at most.
const GUTTER = 4
const BAR = 2
const RULE = 60
const BUTTON_GAP = 3

// What the side call is about: the prompt without the trigger, whether it
// carries `@file` mentions or attachments (a plugin's prompt expands neither,
// so the person sends it from the box), and the trigger (kept off `better`).
export type Draft = { text: string; hasRefs: boolean; trigger: string }

// An `@path` mention at the start of a word (an email's @ is inside one).
const MENTION = /(^|\s)@\S/

export const hasRefs = (text: string, attachments: number): boolean => attachments > 0 || MENTION.test(text)

// A prompt ended with the trigger: the band says it is checking at once (the
// caller then drops the prompt), and the side call runs beside the session.
// Any review still running is cancelled; the review takes the band.
export async function startReview($: EngineInterface, draft: Draft, model: string, media?: Media): Promise<number> {
  await cancelReview($)
  trigger = draft.trigger
  // One coach message at a time (5a): the review takes the slot.
  await claimSlot($, 'review')
  const id = ++seq
  const stop = new AbortController()
  stops.set(id, stop)
  await update($, review, (): ReviewState => ({ phase: 'thinking', draft: draft.text, id, ...(media ? { held: true } : draft.hasRefs ? { hasRefs: true } : {}) }))
  open = true
  if (!media) $.clock.after(CLEAR_MS, () => { void clearTrigger($, draft).catch(() => undefined) })
  runReview($, draft, model, id, stop, media).catch(err => $.ui.log(`yescoach review failed: ${err}`, { to: 'debug' }))
  return id
}

// ---- A prompt with pictures or files. Dropped, they would be lost: no plugin
// can put them back in the box. So the prompt itself waits in its own submit
// hook while the check runs, and goes on, with everything attached, on a press.
export type Media = { note: string; blocks: ImageBlock[] }
type ImageBlock = { type: 'image'; source: { type: 'base64'; media_type: string; data: string } }
export type Held = { text: string; coach?: CoachUse }
const decided = new Map<number, Held>()
const cancelled = new Set<number>()
const MAX_IMAGES = 3
const MAX_BYTES = 2_500_000
const HOLD_MS = 20 * 60_000

// Read now: the engine hands them out only while the prompt is on its way.
export async function readMedia($: EngineInterface, items: readonly PromptSubmitAttachment[]): Promise<Media> {
  const blocks: ImageBlock[] = []
  let bytes = 0
  for (const a of items) {
    if (a.type !== 'image' || !a.id || blocks.length >= MAX_IMAGES) continue
    const m = await attempt(() => $.prompt.media({ id: a.id! }))
    if (!m?.base64 || m.next !== undefined || bytes + m.size! > MAX_BYTES) continue
    bytes += m.size!
    blocks.push({ type: 'image', source: { type: 'base64', media_type: m.mediaType!, data: m.base64 } })
  }
  const names = items.map(a => a.filename).filter((n): n is string => !!n).slice(0, 5)
  return { blocks, note: `Attached to the draft: ${items.length} ${items.length === 1 ? 'item' : 'items'}${names.length ? ` (${names.join(', ')})` : ''}. ${blocks.length ? 'The pictures are above: use what they show, never ask for a screenshot.' : 'You cannot see them; Claude will. Never ask for what they may hold.'}` }
}

// Waits for the press. Null: cancelled, replaced by another prompt, or left for long.
export async function holdReview($: EngineInterface, draft: Draft, model: string, items: readonly PromptSubmitAttachment[]): Promise<Held | null> {
  const id = await startReview($, draft, model, await readMedia($, items))
  const until = (await $.clock.now()) + HOLD_MS
  for (;;) {
    const d = decided.get(id)
    if (d) {
      decided.delete(id)
      return d
    }
    // Not the state: a hook that is still running reads it as it was at its start.
    if (cancelled.delete(id)) return null
    if ((await $.clock.now()) > until) {
      await cancelReview($)
      return null
    }
    await $.clock.sleep(200)
  }
}
async function decide($: EngineInterface, id: number, held: Held): Promise<void> {
  if (!(await take($, id))) return
  await noteAnswer($, await read($, review))
  const draft = (await read($, review))?.draft
  decided.set(id, { ...held, text: cleanText(held.text) })
  await closeReview($, id)
  if (draft !== undefined) await emptyBox($, draft)
}

// The box after a check. Claude Code puts a held prompt back with its `??`
// still on: typing on checked the old text too, and Enter checked again instead
// of sending. The trigger is taken off, once, where the box holds that very text.
const CLEAR_MS = 200
// The open review's trigger.
let trigger = '??'
async function clearTrigger($: EngineInterface, draft: Draft): Promise<void> {
  const box = await $.prompt.read()
  // Claude Desktop leaves the box empty instead: the prompt goes back there too.
  const emptied = box.text.trim() === '' && (await inApp($))
  if (!emptied && isReviewRequest(box.text, draft.trigger) !== draft.text) return
  await fillOwn($, draft.text)
}

// Sent from the band: the draft it came from is done with, so it leaves the
// box too (with or without its trigger). Words typed since are never touched.
const flat = (t: string): string => t.replace(/\s+/g, ' ').trim()
async function emptyBox($: EngineInterface, draft: string): Promise<boolean> {
  const box = await attempt(() => $.prompt.read())
  if (!box || flat(box.text) === '' || flat(isReviewRequest(box.text, trigger) ?? box.text) !== flat(draft)) return false
  return fillOwn($, '')
}

// The box changed: a review of other words is marked (and unmarked when the
// words come back). An empty box says nothing: the text may be on its way back.
let open = false
export async function noteBox($: EngineInterface, text: string, trigger: string): Promise<void> {
  if (!open || text.trim() === '') return
  const now = (isReviewRequest(text, trigger) ?? text).trim()
  await update($, review, (cur): ReviewState | null => {
    if (!cur || (now !== cur.draft.trim()) === (cur.stale === true)) return cur
    const { stale: _, ...rest } = cur
    return now !== cur.draft.trim() ? { ...rest, stale: true } : rest
  })
}

// The hook failed on a prompt that asked for a review: the prompt is still
// held back, and the band offers it back as it does for a failed review.
export async function failReview($: EngineInterface, draft: Draft): Promise<void> {
  const id = ++seq
  await update($, review, (): ReviewState => ({ phase: 'failed', draft: draft.text, id, ...(draft.hasRefs ? { hasRefs: true } : {}) }))
}

// With their yes to typing hints: as much of the chat as those see, so "it" is
// known and the added lines fit. Without: the last 2 asks and a line of the answer.
async function currentChat($: EngineInterface, draft: string, yes: boolean): Promise<ChatContext | null> {
  const read = await $.session.messages({ last: yes ? 40 : 12 }).catch(() => [])
  const rows = (Array.isArray(read) ? read : []).filter(m => typeof m === 'object' && m !== null && 'role' in m && typeof (m as { text?: unknown }).text === 'string') as unknown as { role: string; text: string }[]
  if (yes) {
    const c = clearChat(rows)
    return c.asks.length || c.reply ? { asks: c.asks, ...(c.reply ? { reply: c.reply } : {}) } : null
  }
  const asks = rows.filter(m => m.role === 'user' && m.text.trim() !== '' && !m.text.trimStart().startsWith('<')).map(m => m.text)
  const reply = [...rows].reverse().find(m => m.role === 'assistant' && m.text.trim() !== '')?.text
  return chatContext(draft, asks, reply, { asks: 2, chars: 150, reply: 200 })
}

async function runReview($: EngineInterface, draft: Draft, model: string, id: number, stop: AbortController, media?: Media): Promise<void> {
  let next: ReviewState['review'] | null = null
  let logIdea: (() => Promise<void>) | undefined
  try {
    const history = await loadTurns($, HISTORY_DAYS).catch(() => [])
    // The person's own asks, not the fix-ups that followed them.
    const asks = history.filter(t => !t.fixup)
    const all = similarPast(draft.text, asks, Infinity)
    const yours = outcomeOf(all, history)
    const wentOk = yours ? outcomeOf(all.filter(t => !followedByFixup(t, history)), history) : undefined
    // Only the draft (scrubbed) and at most 3 short scrubbed past excerpts go.
    // This chat, to understand the draft (author 2026-12-18): the last 2 asks
    // and the start of Claude's reply, scrubbed; none on a topic switch.
    const yes = (await $.store.get('hintConsent5').catch(() => undefined)) === 'yes'
    const chat = await currentChat($, draft.text, yes)
    const known = chat ? [...chat.asks, chat.reply ?? ''].join('\n') : ''
    // Their notes and the names of their skills go only with their yes to typing hints.
    const fill = await $.session.usage().then(u => u.context.percent, () => undefined)
    const told = await readFeedback($)
    const ways = await waysFor($, draft.text, typeof fill === 'number' ? fill : undefined, yes)
    const extra = [...(yes ? feedbackLines(told, draft.text) : []), ...wayLines(ways)]
    const text = { ...buildRequest(scrub(draft.text), similarPast(draft.text, asks), history, model, chat, extra), timeoutMs: isLongDraft(draft.text) ? LONG_TIMEOUT_MS : TIMEOUT_MS }
    const words = media ? `${text.prompt as string}\n\n${media.note}` : (text.prompt as string)
    const request = { ...text, prompt: media?.blocks.length ? [{ role: 'user' as const, content: [...media.blocks, { type: 'text' as const, text: words }] }] : words }
    if (stop.signal.aborted) return
    const r = await $.model.complete(request, { signal: stop.signal })
    if (!r.isAnswered) $.ui.log(`yescoach review: no answer (${r.reason})`, { to: 'debug' })
    const long = r.isAnswered && isLongDraft(draft.text) ? parseLong(r.text, draft.text, known) : null
    if (long?.why) $.ui.log(`yescoach review: long rewrite not used (${long.why.startsWith('lost') ? 'lost a detail' : long.why}) → ${long.kept}`, { to: 'debug' })
    const parsed = long ? { good: long.good, add: long.add, better: '' } : r.isAnswered && !isLongDraft(draft.text) ? parseReview(r.text) : null
    if (r.isAnswered && !parsed) $.ui.log('yescoach review: the reply was not the review asked for', { to: 'debug' })
    // A better prompt that ends with the trigger would only be reviewed again.
    // One idea from Claude's docs that this person's history backs, and a
    // model tip where the task looks simple for the largest model.
    const kind = predictKind(all)
    // 4b: an idea is held back now and then (a fair test), and logged — only
    // when the review shows, so a failed review never counts as shown.
    const shown = parsed && await offerIdea($, ideaFor('review', { draft: draft.text, ...(kind ? { predictedKind: kind } : {}), ...(typeof fill === 'number' ? { fill } : {}) }, history, await ideaMutes($)), await $.session.id(), w => (logIdea = w)) || null
    const modelTip = modelTipForDraft(kind, await $.session.model().catch(() => ''), (await $.session.usage().catch(() => null))?.context.tokens)
    // Security (audit M1): a rewrite that fails the safety checks is held back (empty: no Use better, no Edit).
    const short = !long && parsed ? safeBetter(isReviewRequest(parsed.better, draft.trigger) ?? parsed.better, draft.text, known) : null
    const safe = long ? (isReviewRequest(long.better, draft.trigger) ?? long.better) || null : short?.text ?? null
    if (parsed && safe === null) $.ui.log('yescoach review: the rewrite was held back by the safety checks', { to: 'debug' })
    const way = r.isAnswered ? parseWay(jsonOf(r.text) ?? {}, ways, PACE[(await settings($)).often].fitCheck) : undefined
    await keepWay($, draft.text, way)
    // A question, only when nothing but the person can settle it, and not often.
    const log = parseLog(await $.store.get('askLog').catch(() => undefined))
    log.checks++
    const found = parsed && r.isAnswered && safe !== null ? askOf(jsonOf(r.text) ?? {}, long ? safe : shortLines(safe), draft.text, known, l => safeLine(l, draft.text, known)) : null
    const ask = found && 'question' in found && (await isOn($, 'questions')) && (await settings($)).often !== 'quiet' && mayAsk(log, found.gap) ? found : null
    if (found) $.ui.log(`yescoach review: ${'question' in found ? (ask ? `asks (${found.gap})` : 'a question held back, asked lately') : `no question: ${found.no}`}`, { to: 'debug' })
    if (ask) log.asked.push({ at: log.checks, gap: ask.gap })
    await $.store.set('askLog', { ...log, asked: log.asked.slice(-40) }).catch(() => undefined)
    if (parsed) next = { ...parsed, add: plainCounts(parsed.add, draft.text), better: safe ?? '', ...(long ? { kept: long.kept } : short?.kept ? { kept: short.kept } : {}), ...(yours ? { yours } : {}), ...(wentOk ? { wentOk } : {}), ...(shown ? { idea: toShown(shown) } : {}), ...(modelTip ? { modelTip } : {}), ...(way ? { way } : {}), ...(parsed && r.isAnswered && oftenSkips(jsonOf(r.text)?.piece, asks) ? { often: true as const } : {}), ...(ask ? { ask } : {}) }
  } catch (err) {
    $.ui.log(`yescoach review call failed: ${err}`, { to: 'debug' })
  } finally {
    stops.delete(id)
  }
  // Only the review still showing takes its answer; a cancelled one draws nothing.
  let ready = false
  await update($, review, (cur): ReviewState | null => {
    if (cur?.id !== id || cur.phase !== 'thinking') return cur
    ready = !!next
    return next ? { ...cur, phase: 'ready', review: next } : { ...cur, phase: 'failed' }
  })
  // Its idea is logged (shown or held back) only once the review shows.
  if (ready && logIdea) await logIdea()
}

// The person's own next message, or another coach message taking the band:
// a running call is cut, and the review closes.
// Answers whether a review was showing.
// 4a: a shown review closed without its prompt: the next sent prompt notes 'closed'.
const closedAt = new Map<string, number>()
export async function takeReviewOutcome($: EngineInterface, sid: string): Promise<'closed' | undefined> {
  const at = closedAt.get(sid)
  closedAt.delete(sid)
  return at !== undefined && (await $.clock.now()) - at <= 10 * 60_000 ? 'closed' : undefined
}

export async function cancelReview($: EngineInterface): Promise<boolean> {
  const cur = await read($, review)
  if (!cur) return false
  await noteAnswer($, cur)
  if (cur.phase === 'ready') closedAt.set(await $.session.id(), await $.clock.now())
  taken.add(cur.id)
  if (cur.held) cancelled.add(cur.id)
  stops.get(cur.id)?.abort()
  stops.delete(cur.id)
  await update($, review, (): ReviewState | null => null)
  return true
}

// The one press that takes review `id`: checked and marked in one step (no
// await between), so a double press, or a press on a review cancelled or
// replaced since it was drawn, does nothing.
const taken = new Set<number>()
async function take($: EngineInterface, id: number): Promise<boolean> {
  if (taken.has(id)) return false
  taken.add(id)
  return (await read($, review))?.id === id
}

// Closes the band if it still shows review `id`.
async function closeReview($: EngineInterface, id: number): Promise<void> {
  await update($, review, (cur): ReviewState | null => (cur?.id === id ? null : cur))
}

// Texts sent on the person's press, until their turn starts: that turn is
// theirs, scored as a typed prompt is (a plugin's own prompt.submit hook may
// not hear the plugin's own call).
// null: sent on a press, not from the coach's prompt (Use mine).
const sent = new Map<string, CoachUse | null>()
// A prompt another band (guards) sent on the person's press: theirs, scored.
export function markSent(text: string): void {
  sent.set(text, null)
}
// The ?? review shows (any phase).
export async function reviewOpen($: EngineInterface): Promise<boolean> {
  return (await read($, review)) !== null
}
export function takeSent(text: string): CoachUse | null | undefined {
  if (!sent.has(text)) return undefined
  const c = sent.get(text) ?? null
  sent.delete(text)
  return c
}

// Sends `text` as the person's own words, on their press; once. A send that
// fails (refused, or dropped beneath) puts the review back with its buttons
// free again and a line to copy it from above: the text is never lost.
async function send($: EngineInterface, id: number, text: string, consent: string, coach?: CoachUse): Promise<void> {
  if (!(await take($, id))) return
  await noteAnswer($, await read($, review))
  const shown = await read($, review)
  await closeReview($, id)
  sent.set(text, coach ?? null)
  const emptied = shown ? await emptyBox($, shown.draft) : false
  let failed: string | undefined
  try {
    // Last line of defence (audit H1): only visible text goes out.
    text = cleanText(text)
    const r = await $.prompt.submit({ text, asUser: true, consent })
    if ('drop' in r && r.drop) failed = `dropped: ${r.drop}`
  } catch (err) {
    failed = String(err)
  }
  if (failed === undefined) return
  // Not sent: the draft goes back, unless they typed something since.
  if (emptied && (await attempt(() => $.prompt.read()))?.text.trim() === '') await fillOwn($, shown!.draft)
  sent.delete(text)
  taken.delete(id)
  $.ui.log(`yescoach review: the send failed (${failed})`, { to: 'debug' })
  // Back where the band is free; a newer coach message keeps it.
  if (shown?.id === id) await update($, review, (cur): ReviewState | null => (cur === null ? { ...shown, notSent: true } : cur))
}

const withoutNotSent = ({ notSent: _, ...rest }: ReviewState): ReviewState => rest

// Puts `text` in the prompt box for the person to change and send: over the
// box, else as its dim suggestion (Tab to take). Where neither takes, the band
// stays, its buttons free again, with a line to copy it from above.
async function edit($: EngineInterface, id: number, text: string, usual?: ReviewOutcome | null): Promise<void> {
  if (!(await take($, id))) return
  text = cleanText(text)
  const placed = (await fillOwn($, text))
    || (await $.prompt.suggest({ text }).catch(() => ({ isShown: false }))).isShown
  if (placed) {
    await noteAnswer($, await read($, review))
    // An Edit of the better prompt: the person's next prompt close to it is coach-based.
    await showMood($, 'happy')
    if (usual !== undefined) noteEdited(text, usual ?? undefined, await $.clock.now())
    return closeReview($, id)
  }
  taken.delete(id)
  await update($, review, (cur): ReviewState | null => (cur?.id === id ? { ...withoutNotSent(cur), notPlaced: true } : cur))
}

// The review missed: kept locally (short, scrubbed) to learn from, never sent.
async function miss($: EngineInterface, id: number, draft: string, better: string, way?: WayShown, idea?: ShownIdea): Promise<void> {
  if (!(await take($, id))) return
  // 👎 on a waiting prompt: it goes on as they wrote it.
  if ((await read($, review))?.held) decided.set(id, { text: draft })
  await closeReview($, id)
  const ts = await $.clock.now()
  const kept = await $.store.get('reviewMisses')
  const list = Array.isArray(kept) ? kept : []
  await $.store.set('reviewMisses', [...list, { ts, draft: excerpt(draft), better: excerpt(better) }].slice(-MISSES))
  // What was wrong, in one click (ui/feedback); a way or an idea shown with it may be known already.
  await askFeedback($, { kind: way ? `way:${way.id}` : 'review', draft, said: way ? way.title : better, ...(way ? { id: `way:${way.id}`, name: way.title } : idea ? { id: `idea:${idea.id}`, name: idea.idea, idea: idea.id } : {}) })
}

// Under what lies beneath the band's row (never in its place): the approved
// layout. The title over a thin rule; Good (green ✓) and Add (amber +), one
// line each; the better prompt in its own block behind a dim bar, each line
// wrapped to the band so the bar runs down every row; the person's numbers;
// the buttons, three cells apart. Every block keeps its text after a gutter
// of fixed width, so a wrapped line hangs under its first.
// The model the full check runs on, for the buttons that start one.
let checkModel = ''
export function configureReview(o: { model: string; trigger: string }): void {
  checkModel = o.model
  trigger = o.trigger
}
// Checks what is in the box now ("Check it fully", "Check again", the panel's button).
export async function checkBox($: EngineInterface): Promise<void> {
  const box = await attempt(() => $.prompt.read())
  const text = (box ? isReviewRequest(box.text, trigger) ?? box.text : '').trim()
  if (text === '') return $.ui.log('yescoach: type your prompt in the message box first, then press Check my prompt.')
  await startReview($, { text, hasRefs: hasRefs(text, 0), trigger }, checkModel)
}
async function takeWay($: EngineInterface, id: number, way: WayShown, draft: string): Promise<void> {
  if (!(await take($, id))) return
  if (await useWay($, way, draft)) {
    await closeReview($, id)
    return showMood($, 'happy')
  }
  taken.delete(id)
}

// The better prompt with their answer in place of the guess.
const answered = (cur: ReviewState): string => {
  const r = cur.review
  if (!r) return ''
  const better = r.kept === undefined ? shortLines(r.better) : r.better
  if (!r.ask) return better
  const line = r.ask.own !== undefined ? ownLine(r.ask, r.ask.own, better, cur.draft) : (r.ask.picked !== undefined ? r.ask.options[r.ask.picked]?.line : undefined)
  return line === undefined ? better : withAnswer(better, r.ask, line)
}
async function answer($: EngineInterface, id: number, a: { picked: number } | { own: string }): Promise<void> {
  if ('own' in a && cleanText(a.own).trim() === '') return
  await update($, review, (cur): ReviewState | null => {
    if (cur?.id !== id || !cur.review?.ask) return cur
    const { picked: _, own: __, ...ask } = cur.review.ask
    return { ...cur, review: { ...cur.review, ask: { ...ask, ...('own' in a ? { own: cleanText(a.own).replace(/\s+/g, ' ').trim().slice(0, 300) } : a) } } }
  })
}
// What became of a question, for how often to ask (lib/asking).
async function noteAnswer($: EngineInterface, cur: ReviewState | null): Promise<void> {
  const ask = cur?.review?.ask
  if (!ask) return
  const log = parseLog(await $.store.get('askLog').catch(() => undefined))
  const last = log.asked.at(-1)
  if (!last || last.answer) return
  last.answer = ask.own !== undefined ? 'own' : ask.picked === undefined ? 'skipped' : ask.picked === 0 ? 'guess' : 'other'
  await $.store.set('askLog', log)
}

// What of the better prompt goes in the box: all but the added lines taken out.
const isWhole = (cur: ReviewState): boolean => cur.review?.kept === 'top' || cur.review?.kept === 'extra'
const betterNow = (cur: ReviewState): string => {
  const better = answered(cur)
  return cur.off?.length ? without(linesOf(better, isWhole(cur) ? '' : cur.draft), cur.off) : better
}
async function takeOut($: EngineInterface, id: number, at: number | null): Promise<void> {
  await update($, review, (cur): ReviewState | null => (cur?.id === id ? { ...cur, off: at === null ? [] : [...(cur.off ?? []), at] } : cur))
}

// In an app: a card. The prompt stays in the box all the time; Put in my box
// puts the better one there, and only the person sends it. With pictures or
// files the prompt itself waits, so there it is sent.
const OFTEN: Partial<Record<string, string>> = { en: ' You often skip it.', hinglish: ' Ye aksar reh jaata hai.', hi: ' यह अक्सर रह जाता है।' }
// The question, its answers as buttons and a field for their own words. The guess
// is in the prompt already: no answer needed.
function askRow($: EngineInterface, el: ReturnType<EngineInterface['ui']['resolve']>, surface: string, id: number, ask: AskShown) {
  const { Box, Button, Input, Text } = el as unknown as { Box: (p: Record<string, unknown>) => never; Button: (p: Record<string, unknown>) => never; Input: (p: Record<string, unknown>) => never; Text: (p: Record<string, unknown>) => never }
  const on = ask.own !== undefined ? -1 : ask.picked ?? 0
  const answeredIt = ask.own !== undefined || ask.picked !== undefined
  return (
    <Box flexDirection="column" gap={isApp(surface) ? 'xs' : 0}>
      <Box flexDirection="row" gap="sm"><Text color="warning" weight="semibold" bold>{answeredIt ? '✓' : '?'}</Text><Box flexShrink={1}><Text weight="semibold" bold>{ask.question}</Text></Box></Box>
      <Box flexDirection="row" flexWrap="wrap" columnGap={isApp(surface) ? 1 : 3} marginLeft={isApp(surface) ? 0 : 2}>
        {ask.options.map((o, i) => <Button key={`ask-${i}`} label={`${o.label}${i === 0 && !answeredIt ? ' (my guess)' : ''}`} {...(answeredIt && on === i ? { variant: 'primary' } : {})} onPress={() => answer($, id, { picked: i })} />)}
      </Box>
      <Box marginLeft={isApp(surface) ? 0 : 2}><Input key={`ask-own-${id}`} placeholder="or say it in your own words" value={ask.own ?? ''} submitLabel="Use this" onSubmit={(v: string) => { void answer($, id, { own: v }).catch(() => undefined) }} /></Box>
    </Box>
  )
}

function reviewCard($: EngineInterface, e: RenderInput<'AbovePrompt'>, cur: ReviewState) {
  const el = $.ui.resolve(e)
  const { Box, Button, Progress, Text } = el
  const { id, draft } = cur
  const held = cur.held === true
  const stop = <Button key="review-close" label={cur.phase === 'thinking' ? 'Stop' : held ? 'Cancel' : 'Close'} onPress={() => cancelReview($)} />
  const mine = held
    ? <Button key="review-mine" label="Send my original" onPress={() => decide($, id, { text: draft })} />
    : cur.hasRefs
    ? <Button key="review-edit-mine" label="Keep my original" onPress={() => edit($, id, draft)} />
    : <Button key="review-mine" label="Send my original" onPress={() => send($, id, draft, 'Pressed Send my original')} />
  if (cur.stale) return card(el, e.surface, { body: [<Text>You changed your prompt, so this check is old.</Text>], buttons: [<Button key="review-again" label="Check again" variant="primary" onPress={() => checkBox($)} />, stop] })
  if (cur.phase === 'thinking') return card(el, e.surface, { title: 'Checking your prompt', body: [<Progress label={held ? 'A few seconds. Your prompt and its files wait here.' : 'A few seconds. It is not sent yet.'} />], buttons: [stop] })
  if (cur.phase === 'failed' || !cur.review) {
    return card(el, e.surface, {
      title: 'I could not check this one',
      body: [<Text dimColor>{held ? 'No answer came back. Your prompt and its files are safe.' : 'No answer came back. Your prompt is safe.'}</Text>],
      buttons: [held ? null : <Button key="review-again" label="Try again" variant="primary" onPress={() => checkBox($)} />, mine, stop],
    })
  }
  const r = cur.review
  const better = answered(cur)
  const ask = r.ask
  const open = ask !== undefined && ask.picked === undefined && ask.own === undefined
  const coach: CoachUse = { via: 'better', ...(r.yours ? { usual: r.yours } : {}) }
  const way = r.way
  const off = cur.off ?? []
  const lines = linesOf(better, isWhole(cur) ? '' : draft).slice(0, LONG_ROWS)
  const note = cur.notSent ? "I couldn't send it. Press again, or copy it from here." : cur.notPlaced ? "I couldn't put it in the box. Copy it from here." : null
  const body = [
    <Box flexDirection="row" gap="sm"><Text color="success" weight="semibold">✓ Good</Text><Box flexShrink={1}><Text dimColor>{clipWords(r.good)}</Text></Box></Box>,
    better ? promptBlock(el, lines.flatMap((l, i) => (off.includes(i) ? [] : [{ text: l.text, added: l.added, ...(open && l.text === ask.options[0]!.line ? { guess: true } : {}), ...(l.added ? { out: <Button key={`review-off-${i}`} label="✕" plain dimColor onPress={() => takeOut($, id, i)} /> } : {}) }])))
      : <Text dimColor>No good rewrite this time. Add what the line below says.</Text>,
    off.length ? <Box flexDirection="row"><Button key="review-back" label="Put lines back" plain dimColor onPress={() => takeOut($, id, null)} /></Box> : null,
    ask ? askRow($, el, e.surface, id, ask) : null,
    // The lesson: the one habit this prompt missed, in a line.
    <Box flexDirection="row" gap="sm"><Text color="claude" weight="semibold">Next time</Text><Box flexShrink={1}><Text>{`${clipWords(r.add).replace(/[.…]*$/, '')}.${r.often ? OFTEN[detectLang(draft)] ?? '' : ''}`}</Text></Box></Box>,
    way ? <Box flexDirection="column"><Text weight="semibold">{way.title}</Text><Text dimColor>{wayText(way, true)}</Text></Box> : null,
    note ? <Text color="warning">{note}</Text> : null,
  ]
  return card(el, e.surface, {
    title: 'Your prompt, checked', body,
    buttons: [
      better ? <Button key="review-better" label={held ? 'Send better' : 'Put in my box'} variant="primary" onPress={() => useBetter($, id, held, coach, r.yours ?? null)} /> : null,
      mine,
      way && way.act.kind !== 'tell' && !held ? <Button key="review-way" label={way.button} onPress={() => takeWay($, id, way, draft)} /> : null,
      stop,
    ],
    side: <Button key="review-miss" label="Not helpful?" plain dimColor onPress={() => miss($, id, draft, better, way, r.idea)} />,
  })
}
async function useBetter($: EngineInterface, id: number, held: boolean, coach: CoachUse, usual: ReviewOutcome | null): Promise<void> {
  const cur = await read($, review)
  if (cur?.id !== id) return
  const text = betterNow(cur)
  if (held) return decide($, id, { text, coach })
  return edit($, id, text, usual)
}

export async function drawReview($: EngineInterface, e: RenderInput<'AbovePrompt'>, next: Next<'ui.render', RenderInput<'AbovePrompt'>>) {
  if (e.props.hasSurvey) return next(e)
  // A Why? on its tip is open over it: the review waits beneath.
  if (await isTipOpen($)) return next(e)
  const cur = await read($, review)
  noteFolded($, 'review', cur !== null && e.props.isCollapsed)
  if (!cur) return next(e)
  const { Box, Button, Progress, Text } = $.ui.resolve(e)
  if (isApp(e.surface)) {
    const beneath = await next(e)
    return <Box flexDirection="column">{beneath}{reviewCard($, e, cur)}</Box>
  }
  const { id, draft } = cur
  const width = Math.max(GUTTER + BAR + 8, e.props.bodyColumns)
  const body = width - GUTTER
  // A block of lines after the gutter, `mark` in it (` ✓  `), or none.
  const after = (mark: string | null, color: string | undefined, lines: RenderChildren) => (
    <Box flexDirection="row">
      <Box width={GUTTER} flexShrink={0} paddingLeft={1}><Text color={color}>{mark ?? ' '}</Text></Box>
      <Box width={body} flexDirection="column">{lines}</Box>
    </Box>
  )
  const blank = <Text> </Text>
  const rule = <Text dimColor>{'─'.repeat(Math.min(RULE, e.props.bodyColumns))}</Text>
  // With `@file` mentions or attachments the person sends it from the box,
  // where those work; a plugin's prompt would carry neither.
  const refs = cur.hasRefs === true
  const held = cur.held === true
  const mine = held
    ? <Button key="review-mine" label="Send mine" onPress={() => decide($, id, { text: draft })} />
    : refs
    ? <Button key="review-edit-mine" label="Edit mine" onPress={() => edit($, id, draft)} />
    : <Button key="review-mine" label="Use mine" onPress={() => send($, id, draft, 'Pressed Use mine')} />
  const notPlaced = cur.notSent || cur.notPlaced ? after(null, undefined, <Text dimColor>{cur.notSent ? NOT_SENT : NOT_PLACED}</Text>) : null
  const buttons = (...bs: RenderChildren[]) => <Box flexDirection="row" flexWrap="wrap" columnGap={BUTTON_GAP} marginLeft={1}>{bs.filter(b => b !== null)}</Box>
  // Close dismisses the whole review, in every state (also Esc).
  const close = <Button key="review-close" label={held ? 'Cancel' : 'Close'} onPress={() => cancelReview($)} />
  let ours
  if (cur.phase === 'thinking') {
    ours = (
      <Box flexDirection="column">
        <Progress label={THINKING} />
        {rule}
        {buttons(close)}
      </Box>
    )
  } else if (cur.phase === 'failed' || !cur.review) {
    ours = (
      <Box flexDirection="column">
        <Text bold>{HEAD}</Text>
        {rule}
        {after(null, undefined, <Text>{FAILED}</Text>)}
        {blank}
        {notPlaced}
        {cur.stale ? buttons(close) : buttons(mine, refs || held ? null : <Button key="review-edit" label="Edit" onPress={() => edit($, id, draft)} />, close)}
      </Box>
    )
  } else {
    const r = cur.review
    const better = answered(cur)
    // Of a long one, only what is new shows: not their own message again.
    const fresh = r.kept === 'extra' ? better.slice(draft.length).trim() : r.kept === 'top' ? better.slice(0, better.length - draft.length).replace(/\n+---\n+$/, '') : better
    const all = fresh.split('\n').flatMap(l => wrapWords(l, body - BAR))
    const rows = r.kept !== undefined && all.length > LONG_ROWS ? [...all.slice(0, LONG_ROWS), `… ${all.length - LONG_ROWS} more lines · ${refs ? 'Edit better' : 'Edit'} shows all`] : all
    const outcome = outcomeText(r.yours, r.wentOk)
    const usual = r.yours ?? null
    const coach: CoachUse = { via: 'better', ...(r.yours ? { usual: r.yours } : {}) }
    ours = (
      <Box flexDirection="column">
        <Text bold>{HEAD}</Text>
        {rule}
        {after('✓', 'success', <Text>{clipWords(r.good)}</Text>)}
        {after('+', 'warning', <Text>{clipWords(r.add)}</Text>)}
        {r.idea ? after(null, undefined, [<Text dimColor>{`From Claude's docs: ${r.idea.idea}`}</Text>, ...(r.idea.personal ? [<Text dimColor>{r.idea.personal}</Text>] : [])]) : null}
        {blank}
        {!better ? after(null, undefined, <Text dimColor>No good rewrite this time. Add what the + line says.</Text>) : after(null, undefined, [
          <Text dimColor>{LONG_TITLE[r.kept ?? 'rewrite']}</Text>,
          ...rows.map(l => (
            <Box flexDirection="row">
              <Box width={BAR} flexShrink={0}><Text dimColor>┃</Text></Box>
              <Box width={body - BAR}><Text>{l}</Text></Box>
            </Box>
          )),
        ])}
        {blank}
        {r.ask ? <Box flexDirection="column" marginLeft={1}>{askRow($, $.ui.resolve(e), e.surface, id, r.ask)}<Text> </Text></Box> : null}
        {after(null, undefined, outcome.length ? outcome.map(l => <Text dimColor>{l}</Text>) : <Text dimColor>{TOO_FEW}</Text>)}
        {r.way ? after('✦', 'text-accent', [<Text>{r.way.title}</Text>, <Text dimColor>{wayText(r.way, false)}</Text>]) : null}
        {r.modelTip ? after(null, undefined, <Text dimColor>{`Model  ${r.modelTip}`}</Text>) : null}
        {blank}
        {cur.stale ? after(null, undefined, <Text dimColor>{STALE}</Text>) : null}
        {notPlaced}
        {cur.stale ? buttons(close) : buttons(
          !better ? null : held
            ? <Button key="review-better" label="Send better" onPress={() => decide($, id, { text: better, coach })} />
            : refs
            ? <Button key="review-edit-better" label="Edit better" onPress={() => edit($, id, better, usual)} />
            : <Button key="review-better" label="Use better" onPress={() => send($, id, better, 'Pressed Use better', coach)} />,
          mine,
          held || refs || !better ? null : <Button key="review-edit" label="Edit" onPress={() => edit($, id, better, usual)} />,
          r.way && r.way.act.kind !== 'tell' && !held ? <Button key="review-way" label={r.way.button} onPress={() => takeWay($, id, r.way!, draft)} /> : null,
          r.idea ? <Button key="review-why" label="Why?" onPress={() => openWhyTip($, r.idea!.id)} /> : null,
          <Button key="review-miss" label="👎" onPress={() => miss($, id, draft, better, r.way, r.idea)} />,
          close,
        )}
      </Box>
    )
  }
  return (
    <Box flexDirection="column">
      {await next(e)}
      {ours}
    </Box>
  )
}
