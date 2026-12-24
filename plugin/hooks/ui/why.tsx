// The band's "Why so many tokens?": shown only when asked (/coach why, or a
// row's why? button), closed by Close or by the person's next message.
// Drawn in the ?? box's layout. Nothing here goes to the model.
import { whyTip } from './moment'
import { muteIdea } from '../lib/mutes'
import { atom, read, update } from 'claude-code'
import { claimSlot } from './slot'
import type { EngineInterface, Next, RenderInput } from 'claude-code'
import type { MessageScore, WhyOpen, WhyView } from '../../types'
import { bar } from '../lib/pics'
import { size, whyShort } from '../lib/whyshort'
import { card, isApp } from './card'
import { whyRows } from '../lib/why'
import type { WhyRow } from '../lib/why'
import { noteFolded } from './folded'

const why = atom({ plugin: 'yescoach', key: 'why' } as const, null as WhyOpen)

const scores = atom({ plugin: 'yescoach', key: 'scores' } as const, [] as MessageScore[])

export const NO_WHY = 'yescoach: no scored prompt yet in this chat.'

// Shows a prompt's why in the band, or (none) the line that none is scored yet.
// One coach message at a time: the why takes the band from a review.
export async function openWhy($: EngineInterface, view: WhyView | undefined): Promise<void> {
  // One coach message at a time (5a): the why takes the slot.
  await claimSlot($, 'why')
  await update($, why, (): WhyOpen => (view ? { view } : { none: true }))
}

// Why? on a playbook tip: shown over the band; a review beneath stays and
// comes back when it closes.
export async function openWhyTip($: EngineInterface, ideaId: string): Promise<void> {
  const tip = await whyTip($, ideaId)
  if (tip) await update($, why, (): WhyOpen => ({ tip }))
}

export async function isTipOpen($: EngineInterface): Promise<boolean> {
  const open = await read($, why)
  return open !== null && 'tip' in open
}

export async function closeWhy($: EngineInterface): Promise<void> {
  await update($, why, (): WhyOpen => null)
}

// Under what lies beneath the band's row (never in its place): the rows of
// lib/why, each on one line (they are wrapped to the band already), the ✓
// green in its gutter; then Close, one cell in.
export async function drawWhy($: EngineInterface, e: RenderInput<'AbovePrompt'>, next: Next<'ui.render', RenderInput<'AbovePrompt'>>) {
  const open = await read($, why)
  noteFolded($, 'why', open !== null && e.props.isCollapsed)
  if (!open) return next(e)
  if (e.props.hasSurvey) {
    $.ui.log('yescoach:why open but not drawn: a survey holds the band', { to: 'debug' })
    return next(e)
  }
  const { Box, Button, Text } = $.ui.resolve(e)
  const close = <Button key="why-close" label="Close" onPress={() => closeWhy($)} />
  if ('tip' in open) {
    const { ideaId, rows } = open.tip
    return (
      <Box flexDirection="column">
        {await next(e)}
        {rows.map((l, i) => <Text bold={i === 0} dimColor={i === 1 || i === rows.length - 1}>{l}</Text>)}
        <Text> </Text>
        <Box flexDirection="row" columnGap={3} marginLeft={1}>
          <Button key="tip-got" label="👍 Got it" onPress={() => closeWhy($)} />
          <Button key="tip-miss" label="👎 Doesn't apply to me" onPress={async () => { await muteIdea($, ideaId); await closeWhy($) }} />
        </Box>
      </Box>
    )
  }
  if ('none' in open) {
    return (
      <Box flexDirection="column">
        {await next(e)}
        <Box flexDirection="row" gap="sm">
          <Text dimColor>{NO_WHY}</Text>
          {close}
        </Box>
      </Box>
    )
  }
  if (isApp(e.surface)) {
    const { view } = open
    // Its score, for "normal for you".
    const mark = (await read($, scores)).find(m => m.why?.prompt === view.prompt && m.why.breakdown.total === view.breakdown.total)
    const w = whyShort(view.breakdown, mark?.score)
    const el = $.ui.resolve(e)
    const Svg = (el as { Svg?: unknown }).Svg as ((p: { source: string; alt: string; width: number }) => never) | undefined
    return (
      <Box flexDirection="column">
        {await next(e)}
        {card(el, e.surface, {
          title: w.title,
          body: [
            Svg ? <Svg source={bar(w.parts, 640)} alt={w.parts.map(p => `${p.name}: ${size(p.n)}`).join('. ')} width={Math.min(640, Math.max(200, e.props.bodyColumns * 7))} /> : null,
            <Box flexDirection="column" gap="xs">
              {w.parts.map(p => <Box flexDirection="row" gap="sm"><Text color={p.color}>■</Text><Box flexGrow={1} flexShrink={1}><Text>{p.name}</Text></Box><Text tabular>{size(p.n)}</Text></Box>)}
            </Box>,
            <Text><Text weight="semibold">To use less: </Text>{w.tip}</Text>,
            <Text dimColor size="footnote">Tokens are how Claude measures reading and writing.</Text>,
          ],
          buttons: [close],
        })}
      </Box>
    )
  }
  const row = (r: WhyRow) => {
    if (r.text === '') return <Text> </Text>
    const text = (
      <Text bold={r.tone === 'title' || r.tone === 'head'} dimColor={r.tone === 'rule'} wrap="truncate-end">
        {r.text}
      </Text>
    )
    if (r.mark) {
      return (
        <Box flexDirection="row">
          <Box width={r.pad} flexShrink={0} paddingLeft={r.pad - 3}><Text color="success">{r.mark}</Text></Box>
          {text}
        </Box>
      )
    }
    return r.pad > 0 ? <Box paddingLeft={r.pad}>{text}</Box> : text
  }
  const rows = whyRows(open.view.breakdown, open.view.prompt, open.view.heaviest, e.props.bodyColumns, open.view.coach, { ...(open.view.idea ? { idea: open.view.idea } : {}), ...(open.view.modelTip ? { modelTip: open.view.modelTip } : {}) })
  return (
    <Box flexDirection="column">
      {await next(e)}
      {rows.map(row)}
      <Text> </Text>
      <Box flexDirection="row" marginLeft={1}>{close}</Box>
    </Box>
  )
}
