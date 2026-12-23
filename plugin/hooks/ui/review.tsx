// Check before you send: a prompt that ends with the trigger (`??`) never
// reaches Claude. A side model reviews it, shown a few of the person's own
// similar past prompts, and the band above the input shows the review with
// buttons. Nothing here enters the conversation but what the person sends
// with Use better or Use mine.
import { chatContext } from '../lib/chatctx'
import type { ChatContext } from '../lib/chatctx'
import { isTipOpen, openWhyTip } from './why'
import { atom, read, update } from 'claude-code'
import { claimSlot } from './slot'
import type { EngineInterface, Next, RenderChildren, RenderInput } from 'claude-code'
import type { CoachUse, ReviewOutcome, ReviewState } from '../../types'
import { noteEdited } from '../lib/coach'
import { cleanText } from '../lib/clean'
import { ideaFor } from '../lib/ideas'
import { modelTipForDraft, predictKind } from '../lib/modeltip'
import { ideaMutes, muteIdea, toShown } from '../lib/mutes'
import { offerIdea } from './brain'
import { noteFolded } from './folded'
import { buildRequest, clipWords, isReviewRequest, outcomeOf, outcomeText, parseReview, safeBetter, shortLines, similarPast, wrapWords } from '../lib/review'
import { excerpt, scrub } from '../lib/scrub'
import { followedByFixup } from '../lib/stats'
import { loadTurns } from '../lib/ingest'

const review = atom({ plugin: 'yescoach', key: 'review' } as const, null as ReviewState | null)

// The engine prints it as `Prompt dropped by a hook: <reason>`.
export const DROPPED = 'yescoach: checking your prompt (it was not sent yet)'
export const HEAD = 'yescoach · check before you send'
export const THINKING = 'yescoach · checking your prompt…'
export const FAILED = "Couldn't review this one."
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
export async function startReview($: EngineInterface, draft: Draft, model: string): Promise<void> {
  await cancelReview($)
  // One coach message at a time (5a): the review takes the slot.
  await claimSlot($, 'review')
  const id = ++seq
  const stop = new AbortController()
  stops.set(id, stop)
  await update($, review, (): ReviewState => ({ phase: 'thinking', draft: draft.text, id, ...(draft.hasRefs ? { hasRefs: true } : {}) }))
  runReview($, draft, model, id, stop).catch(err => $.ui.log(`yescoach review failed: ${err}`, { to: 'debug' }))
}

// The hook failed on a prompt that asked for a review: the prompt is still
// held back, and the band offers it back as it does for a failed review.
export async function failReview($: EngineInterface, draft: Draft): Promise<void> {
  const id = ++seq
  await update($, review, (): ReviewState => ({ phase: 'failed', draft: draft.text, id, ...(draft.hasRefs ? { hasRefs: true } : {}) }))
}

async function currentChat($: EngineInterface, draft: string): Promise<ChatContext | null> {
  const read = await $.session.messages({ last: 12 }).catch(() => [])
  const rows = (Array.isArray(read) ? read : []).filter(m => typeof m === 'object' && m !== null && 'role' in m && typeof (m as { text?: unknown }).text === 'string') as unknown as { role: string; text: string }[]
  const asks = rows.filter(m => m.role === 'user' && m.text.trim() !== '' && !m.text.trimStart().startsWith('<')).map(m => m.text)
  const reply = [...rows].reverse().find(m => m.role === 'assistant' && m.text.trim() !== '')?.text
  return chatContext(draft, asks, reply, { asks: 2, chars: 150, reply: 200 })
}

async function runReview($: EngineInterface, draft: Draft, model: string, id: number, stop: AbortController): Promise<void> {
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
    const chat = await currentChat($, draft.text)
    const request = { ...buildRequest(scrub(draft.text), similarPast(draft.text, asks), history, model, chat), timeoutMs: TIMEOUT_MS }
    if (stop.signal.aborted) return
    const r = await $.model.complete(request, { signal: stop.signal })
    if (!r.isAnswered) $.ui.log(`yescoach review: no answer (${r.reason})`, { to: 'debug' })
    const parsed = r.isAnswered ? parseReview(r.text) : null
    if (r.isAnswered && !parsed) $.ui.log('yescoach review: the reply was not the review asked for', { to: 'debug' })
    // A better prompt that ends with the trigger would only be reviewed again.
    // One idea from Claude's docs that this person's history backs, and a
    // model tip where the task looks simple for the largest model.
    const kind = predictKind(all)
    const fill = await $.session.usage().then(u => u.context.percent, () => undefined)
    // 4b: an idea is held back now and then (a fair test), and logged — only
    // when the review shows, so a failed review never counts as shown.
    const shown = parsed && await offerIdea($, ideaFor('review', { draft: draft.text, ...(kind ? { predictedKind: kind } : {}), ...(typeof fill === 'number' ? { fill } : {}) }, history, await ideaMutes($)), await $.session.id(), w => (logIdea = w)) || null
    const modelTip = modelTipForDraft(kind, await $.session.model().catch(() => ''), (await $.session.usage().catch(() => null))?.context.tokens)
    // Security (audit M1): a rewrite that fails the safety checks is held back (empty: no Use better, no Edit).
    const safe = parsed ? safeBetter(isReviewRequest(parsed.better, draft.trigger) ?? parsed.better, draft.text) : null
    if (parsed && safe === null) $.ui.log('yescoach review: the rewrite was held back by the safety checks', { to: 'debug' })
    if (parsed) next = { ...parsed, better: safe ?? '', ...(yours ? { yours } : {}), ...(wentOk ? { wentOk } : {}), ...(shown ? { idea: toShown(shown) } : {}), ...(modelTip ? { modelTip } : {}) }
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
  if (cur.phase === 'ready') closedAt.set(await $.session.id(), await $.clock.now())
  taken.add(cur.id)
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
  const shown = await read($, review)
  await closeReview($, id)
  sent.set(text, coach ?? null)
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
  const placed = (await $.prompt.fill({ text, mode: 'replace' }).catch(() => ({ isFilled: false }))).isFilled
    || (await $.prompt.suggest({ text }).catch(() => ({ isShown: false }))).isShown
  if (placed) {
    // An Edit of the better prompt: the person's next prompt close to it is coach-based.
    if (usual !== undefined) noteEdited(text, usual ?? undefined, await $.clock.now())
    return closeReview($, id)
  }
  taken.delete(id)
  await update($, review, (cur): ReviewState | null => (cur?.id === id ? { ...withoutNotSent(cur), notPlaced: true } : cur))
}

// The review missed: kept locally (short, scrubbed) to learn from, never sent.
async function miss($: EngineInterface, id: number, draft: string, better: string, ideaId?: string): Promise<void> {
  if (!(await take($, id))) return
  await closeReview($, id)
  // The idea shown with it goes quiet for this person.
  if (ideaId) await muteIdea($, ideaId)
  const ts = await $.clock.now()
  const kept = await $.store.get('reviewMisses')
  const list = Array.isArray(kept) ? kept : []
  await $.store.set('reviewMisses', [...list, { ts, draft: excerpt(draft), better: excerpt(better) }].slice(-MISSES))
}

// Under what lies beneath the band's row (never in its place): the approved
// layout. The title over a thin rule; Good (green ✓) and Add (amber +), one
// line each; the better prompt in its own block behind a dim bar, each line
// wrapped to the band so the bar runs down every row; the person's numbers;
// the buttons, three cells apart. Every block keeps its text after a gutter
// of fixed width, so a wrapped line hangs under its first.
export async function drawReview($: EngineInterface, e: RenderInput<'AbovePrompt'>, next: Next<'ui.render', RenderInput<'AbovePrompt'>>) {
  if (e.props.hasSurvey) return next(e)
  // A Why? on its tip is open over it: the review waits beneath.
  if (await isTipOpen($)) return next(e)
  const cur = await read($, review)
  noteFolded($, 'review', cur !== null && e.props.isCollapsed)
  if (!cur) return next(e)
  const { Box, Button, Progress, Text } = $.ui.resolve(e)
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
  const mine = refs
    ? <Button key="review-edit-mine" label="Edit mine" onPress={() => edit($, id, draft)} />
    : <Button key="review-mine" label="Use mine" onPress={() => send($, id, draft, 'Pressed Use mine')} />
  const notPlaced = cur.notSent || cur.notPlaced ? after(null, undefined, <Text dimColor>{cur.notSent ? NOT_SENT : NOT_PLACED}</Text>) : null
  const buttons = (...bs: RenderChildren[]) => <Box flexDirection="row" flexWrap="wrap" columnGap={BUTTON_GAP} marginLeft={1}>{bs.filter(b => b !== null)}</Box>
  // Close dismisses the whole review, in every state (also Esc).
  const close = <Button key="review-close" label="Close" onPress={() => cancelReview($)} />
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
        {buttons(mine, refs ? null : <Button key="review-edit" label="Edit" onPress={() => edit($, id, draft)} />, close)}
      </Box>
    )
  } else {
    const r = cur.review
    const better = shortLines(r.better)
    const rows = better.split('\n').flatMap(l => wrapWords(l, body - BAR))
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
        {!better ? after(null, undefined, <Text dimColor>The rewrite was held back for safety. Use the + line above.</Text>) : after(null, undefined, [
          <Text dimColor>Better prompt</Text>,
          ...rows.map(l => (
            <Box flexDirection="row">
              <Box width={BAR} flexShrink={0}><Text dimColor>┃</Text></Box>
              <Box width={body - BAR}><Text>{l}</Text></Box>
            </Box>
          )),
        ])}
        {blank}
        {after(null, undefined, outcome.length ? outcome.map(l => <Text dimColor>{l}</Text>) : <Text dimColor>{TOO_FEW}</Text>)}
        {r.modelTip ? after(null, undefined, <Text dimColor>{`Model  ${r.modelTip}`}</Text>) : null}
        {blank}
        {notPlaced}
        {buttons(
          !better ? null : refs
            ? <Button key="review-edit-better" label="Edit better" onPress={() => edit($, id, better, usual)} />
            : <Button key="review-better" label="Use better" onPress={() => send($, id, better, 'Pressed Use better', coach)} />,
          mine,
          refs || !better ? null : <Button key="review-edit" label="Edit" onPress={() => edit($, id, better, usual)} />,
          r.idea ? <Button key="review-why" label="Why?" onPress={() => openWhyTip($, r.idea!.id)} /> : null,
          <Button key="review-miss" label="👎" onPress={() => miss($, id, draft, better)} />,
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
