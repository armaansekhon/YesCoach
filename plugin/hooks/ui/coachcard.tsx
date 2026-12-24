// 5b: `/coach me` — today's pick as a coach card above the box: the move in
// one line, the person's own prompt that shows why, what to try, and four
// buttons. Study it opens the study page at that move; I'll try it and Not
// for me are logged (ids and times only) and close the card.
import { atom, read, update } from 'claude-code'
import type { CardOpen } from '../../types'
import type { CommandRunResult, EngineInterface, Next, RenderInput } from 'claude-code'
import { dirs } from '../lib/ingest'
import { MOVES } from '../lib/moves-data'
import { openPage } from '../lib/open'
import { buildStudyPage } from '../lib/study-page'
import { logMove, todayPick } from './picks'
import { claimSlot } from './slot'
import { card as lessonCard, isApp } from './card'

const card = atom({ plugin: 'yescoach', key: 'card' } as const, null as CardOpen)

export const NO_READ_CARD = 'To get your daily pick, the coach first reads your chats. Type /coach start.'

export async function coachCard($: EngineInterface, retentionDays: number): Promise<CommandRunResult> {
  if ((await $.store.get('firstRunDone')) !== true) return { text: NO_READ_CARD, isTextDisplayOnly: true }
  const { pick } = await todayPick($, retentionDays)
  await claimSlot($, 'card')
  await update($, card, (): CardOpen => ({ id: pick.move.id, hook: pick.move.hook, tryNow: pick.move.try_now, ...(pick.example ? { example: pick.example.excerpt } : {}) }))
  return { isTextDisplayOnly: true }
}

export async function closeCard($: EngineInterface): Promise<void> {
  await update($, card, (): CardOpen => null)
}

// Writes the study page (every move, today's first) and opens it at `id`.
export async function openStudy($: EngineInterface, id: string): Promise<void> {
  const path = `${(await dirs($)).data}/study.html`
  await $.fs.write(path, buildStudyPage(MOVES, id))
  await openPage($, `${path}#${id}`)
}

async function say($: EngineInterface, id: string, said: 'try' | 'not-for-me'): Promise<void> {
  await logMove($, { at: await $.clock.now(), id, said })
  await closeCard($)
}

export async function drawCard($: EngineInterface, e: RenderInput<'AbovePrompt'>, next: Next<'ui.render', RenderInput<'AbovePrompt'>>) {
  const open = await read($, card)
  if (!open || e.props.hasSurvey) return next(e)
  const { Box, Button, Text } = $.ui.resolve(e)
  if (isApp(e.surface)) {
    const ours = lessonCard($.ui.resolve(e), e.surface, {
      title: open.hook,
      body: [open.example ? <Text dimColor>{`You wrote: ${open.example}`}</Text> : null, <Text>{open.tryNow}</Text>],
      buttons: [
        <Button key="card-study" label="Show me how" variant="primary" onPress={() => { void openStudy($, open.id).catch(err => $.ui.log(`yescoach study: ${err}`, { to: 'debug' })) }} />,
        <Button key="card-try" label="I'll try it" onPress={() => say($, open.id, 'try')} />,
        <Button key="card-not" label="Not for me" onPress={() => say($, open.id, 'not-for-me')} />,
        <Button key="card-close" label="Close" onPress={() => closeCard($)} />,
      ],
    })
    return <Box flexDirection="column">{await next(e)}{ours}</Box>
  }
  return (
    <Box flexDirection="column">
      {await next(e)}
      <Text bold>{`● coach · today: ${open.hook}`}</Text>
      {open.example ? <Text dimColor>{`You wrote › ${open.example}`}</Text> : null}
      <Text>{`▸ Try it   ${open.tryNow}`}</Text>
      <Text> </Text>
      <Box flexDirection="row" gap="sm" marginLeft={1}>
        <Button key="card-study" label="Study it" onPress={() => { void openStudy($, open.id).catch(err => $.ui.log(`yescoach study: ${err}`, { to: 'debug' })) }} />
        <Button key="card-try" label="I'll try it" onPress={() => say($, open.id, 'try')} />
        <Button key="card-not" label="Not for me" onPress={() => say($, open.id, 'not-for-me')} />
        <Button key="card-close" label="Close" onPress={() => closeCard($)} />
      </Box>
    </Box>
  )
}
