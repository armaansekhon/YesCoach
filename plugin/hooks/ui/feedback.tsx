// "Not helpful?" on a coach message: one click changes something at once, the
// why is optional. Then he says what changed, with Undo.
import { atom, read, update } from 'claude-code'
import type { EngineInterface, Next, RenderInput } from 'claude-code'
import type { FeedbackAbout, FeedbackOpen } from '../../types'
import { addKnown, addNote, addWrong, forget, parseFeedback, type Feedback } from '../lib/feedback'
import { lessOften, type Often } from '../lib/settings'
import { muteIdea } from '../lib/mutes'
import { card, isApp } from './card'
import { logMove } from './picks'
import { saveSettings, settings } from './settings'
import { showMood } from './mood'
import { claimSlot } from './slot'

const KEY = 'coachFeedback'
const open = atom({ plugin: 'yescoach', key: 'feedback' } as const, null as FeedbackOpen)
// What is typed in the why field, until a press takes it.
let why = ''
let undo: { feedback: Feedback; often: Often } | null = null

export async function readFeedback($: EngineInterface): Promise<Feedback> {
  return parseFeedback(await $.store.get(KEY).catch(() => undefined))
}
export async function removeKnown($: EngineInterface, id: string): Promise<void> {
  await $.store.set(KEY, forget(await readFeedback($), id))
}

// The 👎 data written before this existed is brought in, once.
export async function importMisses($: EngineInterface): Promise<void> {
  if ((await $.store.get('feedbackImported').catch(() => undefined)) === true) return
  let f = await readFeedback($)
  const rows = async (key: string): Promise<Record<string, unknown>[]> => {
    const v = await $.store.get(key).catch(() => undefined)
    return Array.isArray(v) ? v.filter((x): x is Record<string, unknown> => !!x && typeof x === 'object') : []
  }
  const old = await rows('reviewMisses')
  // Nothing to bring in: nothing is written (a new person has not said yes to anything yet).
  if (old.length === 0) return
  for (const [i, r] of old.slice(-50).entries()) if (typeof r.draft === 'string') f = addWrong(f, { id: `old-review-${i}`, ts: Number(r.ts) || 0, kind: 'review', draft: r.draft, said: typeof r.better === 'string' ? r.better : '' })
  await $.store.set(KEY, f)
  await $.store.set('feedbackImported', true)
}

export async function askFeedback($: EngineInterface, about: FeedbackAbout): Promise<void> {
  why = ''
  await claimSlot($, 'feedback')
  await update($, open, (): FeedbackOpen => ({ phase: 'ask', about }))
}
export async function closeFeedback($: EngineInterface): Promise<void> {
  why = ''
  await update($, open, (): FeedbackOpen => null)
}

async function tell($: EngineInterface, reason: 'wrong' | 'many' | 'known' | 'note'): Promise<void> {
  const cur = await read($, open)
  if (cur?.phase !== 'ask') return
  const { about } = cur
  const now = await $.clock.now()
  const before = await readFeedback($)
  const often = (await settings($)).often
  undo = { feedback: before, often }
  const id = `f${now}`
  let f = addNote(before, `${id}n`, now, why)
  const noted = f !== before
  let said = 'Noted.'
  if (reason === 'wrong') {
    f = addWrong(f, { id, ts: now, kind: about.kind, draft: about.draft, said: about.said })
    said = 'I will not suggest that again for prompts like this.'
  } else if (reason === 'known' && about.id) {
    f = addKnown(f, { id: about.id, ts: now, name: about.name ?? about.said })
    if (about.idea) await muteIdea($, about.idea)
    if (about.move) await logMove($, { at: now, id: about.move, said: 'not-for-me' })
    said = 'I will not bring that up again.'
  } else if (reason === 'many') {
    if (often === 'quiet') said = 'I am already on Quiet. You can turn single parts off in Settings.'
    else {
      const next = lessOften(often)
      await saveSettings($, { often: next })
      said = `I will speak up less. I am on ${next === 'quiet' ? 'Quiet' : 'Normal'} now.`
    }
  } else if (!noted) return
  await $.store.set(KEY, f)
  if (noted) said += (await $.store.get('hintConsent5').catch(() => undefined)) === 'yes' ? ' Your note goes with my next suggestions.' : ' Your note stays on this computer.'
  why = ''
  await update($, open, (): FeedbackOpen => ({ phase: 'saved', line: said }))
  await showMood($, 'wink')
}

async function undoIt($: EngineInterface): Promise<void> {
  if (undo) {
    await $.store.set(KEY, undo.feedback)
    await saveSettings($, { often: undo.often })
    undo = null
  }
  await closeFeedback($)
}

export async function drawFeedback($: EngineInterface, e: RenderInput<'AbovePrompt'>, next: Next<'ui.render', RenderInput<'AbovePrompt'>>) {
  const cur = await read($, open)
  if (!cur || e.props.hasSurvey) return next(e)
  const el = $.ui.resolve(e)
  const { Box, Button, Input, Text } = el
  const close = <Button key="feedback-close" label="Close" onPress={() => closeFeedback($)} />
  const ours = cur.phase === 'saved'
    ? card(el, e.surface, { title: 'Got it', body: [<Text>{cur.line}</Text>], buttons: [<Button key="feedback-undo" label="Undo" onPress={() => undoIt($)} />, close] })
    : card(el, e.surface, {
      title: 'What was wrong with it?',
      body: [
        <Box flexDirection="row" flexWrap="wrap" columnGap={2}>
          <Button key="feedback-wrong" label="Wrong for this prompt" onPress={() => tell($, 'wrong')} />
          <Button key="feedback-many" label="Too many" onPress={() => tell($, 'many')} />
          {cur.about.id ? <Button key="feedback-known" label="I know this already" onPress={() => tell($, 'known')} /> : null}
        </Box>,
        <Input key="feedback-why" placeholder="Why? (optional)" submitLabel="Tell the coach" onInput={v => { why = v }} onSubmit={v => { why = v; void tell($, 'note').catch(() => undefined) }} />,
      ],
      buttons: [isApp(e.surface) ? null : <Button key="feedback-tell" label="Tell the coach" variant="primary" onPress={() => tell($, 'note')} />, close],
    })
  return <Box flexDirection="column">{await next(e)}{ours}</Box>
}
