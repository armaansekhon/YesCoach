// Ask Coach: the person says a task, he says the best way to do it with Claude.
// A side model works it out in steps (lib/ask), away from the chat: it may open
// Claude's docs and, with a yes given once, search the web. It lives in the
// coach's panel, or above the box where a panel has no room.
import { atom, read, update } from 'claude-code'
import type { EngineInterface, Next, RenderChildren, RenderInput, RenderSurface } from 'claude-code'
import type { AskState } from '../../types'
import { type Found, MAX_QUESTION, shownUrl } from '../lib/ask'
import { cleanText } from '../lib/clean'
import { attempt } from '../lib/compat'
import { scrub } from '../lib/scrub'
import { fmtTokens } from '../lib/stats'
import { inApp, inTerminal } from '../lib/typed'
import { fillOwn } from './box'
import { isApp, promptBlock } from './card'
import { askFeedback } from './feedback'
import { saveSettings, settings } from './settings'
import { claimSlot } from './slot'
import { solve } from './solve'

const ask = atom({ plugin: 'yescoach', key: 'ask' } as const, { phase: 'write' } as AskState)
const TRY = ['Check a website every morning and tell me what changed', 'Stop explaining my project again in every new chat', 'Fix the errors from my live app']

// A place in his prompt that only the person can fill.
const BLANK = /\[[^\]\n]{2,}\]|<your [^>\n]+>/i

let model = 'sonnet'
export function configureAsk(o: { model: string }): void {
  model = o.model
}
// What is typed in the field, until it is asked.
let typed = ''
let runNo = 0
let stop: AbortController | undefined
// What the open question already brought: kept for his follow-up question.
let kept: { question: string; found: Found[]; answers: { question: string; said: string }[]; tokens: number } | undefined

async function put($: EngineInterface, s: AskState): Promise<void> {
  await update($, ask, (): AskState => s)
}
async function patch($: EngineInterface, id: number, part: Partial<AskState>): Promise<void> {
  await update($, ask, (s): AskState => (id === runNo ? { ...s, ...part } : s))
}
function cut(): void {
  runNo++
  stop?.abort()
  stop = undefined
}

// Whether he is above the box now (a terminal, or an app with no room for the panel).
export async function isAskBand($: EngineInterface): Promise<boolean> {
  return (await read($, ask)).band === true
}
export async function closeAskBand($: EngineInterface): Promise<void> {
  if (!(await isAskBand($))) return
  cut()
  await put($, { phase: 'write' })
}
// The person's next message closes an answer above the box; one still being worked out stays.
export async function askMessageSent($: EngineInterface): Promise<void> {
  if ((await read($, ask)).phase !== 'look') await closeAskBand($)
}

// Asked from the field, an example, or `/coach ask`.
export async function startAsk($: EngineInterface, raw: string, band: boolean): Promise<void> {
  const question = cleanText(raw).trim().slice(0, MAX_QUESTION)
  if (question === '') return
  typed = question
  cut()
  kept = undefined
  if (band) await claimSlot($, 'ask')
  const at = { question, ...(band ? { band: true as const } : {}) }
  // He can search by himself, so he asks once before anything goes out.
  if ((await settings($)).online === undefined) return put($, { phase: 'consent', ...at })
  await begin($, at)
}
async function consent($: EngineInterface, online: boolean): Promise<void> {
  const s = await read($, ask)
  if (s.phase !== 'consent' || !s.question) return
  await saveSettings($, { online })
  await begin($, { question: s.question, ...(s.band ? { band: true } : {}) })
}
async function begin($: EngineInterface, at: { question: string; band?: true }): Promise<void> {
  cut()
  const id = runNo
  const mine = (stop = new AbortController())
  await put($, { phase: 'look', ...at, steps: [{ text: 'Checking the tools you have' }] })
  void work($, id, at.question, mine.signal).catch(async err => {
    $.ui.log(`yescoach ask failed: ${err}`, { to: 'debug' })
    await patch($, id, { phase: 'failed' }).catch(() => undefined)
  })
}

async function work($: EngineInterface, id: number, question: string, signal: AbortSignal): Promise<void> {
  const before = kept
  const web = (await settings($)).online === true
  const got = await solve($, { question, web, app: !(await inTerminal($)) && (await inApp($)), answers: before?.answers ?? [], found: before?.found ?? [], model, signal, onSteps: steps => patch($, id, { steps }) })
  if (id !== runNo) return
  if (!got) return patch($, id, { phase: 'failed' })
  const tokens = (before?.tokens ?? 0) + got.tokens
  const lookups = got.found.filter(f => f.ok).length
  kept = { question, found: got.found, answers: before?.answers ?? [], tokens }
  await patch($, id, { phase: 'answer', answer: got.answer, tokens, lookups, ...(got.found.length > 0 && lookups === 0 ? { offline: true as const } : {}) })
}

async function pick($: EngineInterface, said: string): Promise<void> {
  const s = await read($, ask)
  if (!s.answer?.ask || !s.question || !kept) return
  kept = { ...kept, answers: [...kept.answers, { question: s.answer.ask.question, said }] }
  await begin($, { question: s.question, ...(s.band ? { band: true } : {}) })
}
async function again($: EngineInterface): Promise<void> {
  const s = await read($, ask)
  if (s.question) await startAsk($, s.question, s.band === true)
}
// A new question, or Stop: back to the field, or away from above the box.
async function reset($: EngineInterface, keepText: boolean): Promise<void> {
  if (await isAskBand($)) return closeAskBand($)
  cut()
  kept = undefined
  if (!keepText) typed = ''
  await put($, { phase: 'write' })
}
// The prompt goes in the box, under what the person already typed there.
async function usePrompt($: EngineInterface, text: string): Promise<void> {
  const box = (await attempt(() => $.prompt.read()))?.text ?? ''
  const all = box.trim() === '' || box.includes(text) ? (box.includes(text) ? box : text) : `${box.trimEnd()}\n\n${text}`
  if (!(await fillOwn($, all))) return void (await $.ui.log('yescoach: I could not put it in the message box. Use Copy.'))
  if (await isAskBand($)) await closeAskBand($)
  else await update($, ask, (s): AskState => ({ ...s, used: true }))
}
async function copyPrompt($: EngineInterface, text: string, surface: RenderSurface): Promise<void> {
  const r = await attempt(() => $.ui.copy({ text, surface }))
  await update($, ask, (s): AskState => ({ ...s, copied: r?.isCopied === true }))
}
async function notHelpful($: EngineInterface): Promise<void> {
  const s = await read($, ask)
  if (s.question && s.answer) await askFeedback($, { kind: 'ask', draft: scrub(s.question).slice(0, 300), said: s.answer.title })
}

// What stands under his name.
export function askLine(s: AskState): string {
  if (s.phase === 'look') return 'Finding the best way'
  if (s.phase === 'consent') return 'One question first'
  if (s.phase === 'failed') return 'That did not work'
  if (s.phase !== 'answer') return 'Ask me how to do something'
  const n = s.lookups ?? 0
  return `${s.offline ? 'Lookups failed' : n === 0 ? 'No lookups needed' : `${n} ${n === 1 ? 'lookup' : 'lookups'}`}, about ${fmtTokens(s.tokens ?? 0)} tokens`
}
export async function readAsk($: EngineInterface): Promise<AskState> {
  return read($, ask)
}

type El = { Box: unknown; Button: unknown; Input: unknown; Text: unknown; Link?: unknown }
type Tag = (p: Record<string, unknown>) => never
export function askBody($: EngineInterface, el: El, surface: RenderSurface, s: AskState): RenderChildren[] {
  const { Box, Button, Input, Text, Link } = el as unknown as { Box: Tag; Button: Tag; Input: Tag; Text: Tag; Link?: Tag }
  const app = isApp(surface)
  const row = (...kids: unknown[]) => <Box flexDirection="row" flexWrap="wrap" columnGap={app ? 1 : 3} rowGap={app ? 1 : 0}>{kids.filter(Boolean) as never[]}</Box>
  const close = s.band ? <Button key="ask-close" label="Close" onPress={() => closeAskBand($)} /> : null
  const small = (t: string) => <Text dimColor {...(app ? { size: 'footnote' } : {})}>{t}</Text>
  const big = (t: string) => <Text bold {...(app ? { size: 'heading' } : {})}>{t}</Text>
  const link = (u: string) => (Link ? <Text><Link href={u} label={shownUrl(u)} /></Text> : <Text dimColor>{shownUrl(u)}</Text>)
  const col = (kids: unknown[]) => <Box flexDirection="column">{kids.filter(Boolean) as never[]}</Box>

  if (s.phase === 'consent') return [
    big('Can I look things up online?'),
    <Text>I read Claude’s docs and search the web when needed. Your question and your tools’ names go to Claude. Search words go to the web. I don’t send your files. I try to take out keys, passwords and emails, but leave out anything secret.</Text>,
    row(<Button key="ask-yes" label="Yes, look things up" variant="primary" onPress={() => consent($, true)} />, <Button key="ask-docs" label="Claude’s docs only" onPress={() => consent($, false)} />, close),
    small('Asked once. Change it in /coach settings.'),
  ]
  if (s.phase === 'look') return [
    <Text dimColor>{s.question}</Text>,
    col((s.steps ?? []).map(x => (
      <Box flexDirection="row">
        <Box width={2} flexShrink={0}><Text color={x.ok === undefined ? 'claude' : x.ok ? 'success' : 'warning'}>{x.ok === undefined ? '●' : x.ok ? '✓' : '✕'}</Text></Box>
        <Box flexGrow={1} flexShrink={1}><Text>{x.text}</Text></Box>
      </Box>
    ))),
    row(<Button key="ask-stop" label="Stop" onPress={() => reset($, true)} />),
    small('Usually under half a minute. You can keep working.'),
  ]
  if (s.phase === 'failed') return [
    <Text dimColor>{s.question}</Text>,
    big('I could not work that out just now.'),
    <Text>Claude did not answer me. Your question is still here.</Text>,
    row(<Button key="ask-again" label="Try again" variant="primary" onPress={() => again($)} />, close),
  ]
  if (s.phase === 'write' || !s.answer) return [
    big('What do you want to do?'),
    <Input key="ask-field" placeholder="Say the task, not the tool" submitLabel="ask" {...(app ? { rows: 3 } : {})} {...(typed ? { value: typed } : {})} onInput={(v: string) => { typed = v }} onSubmit={(v: string) => { void startAsk($, v, false) }} />,
    row(<Button key="ask-go" label="Ask" variant="primary" onPress={() => startAsk($, typed, false)} />),
    small('Usually uses 10k to 40k tokens of your plan. Nothing is added to your chat.'),
    col([small('Or try one'), ...TRY.map((t, i) => <Button key={`ask-try-${i}`} label={t} onPress={() => startAsk($, t, false)} />)]),
  ]
  const a = s.answer
  return [
    <Text dimColor>{s.question}</Text>,
    col([big(a.title), a.more ? <Text>{a.more}</Text> : null]),
    ...(s.offline ? [<Text color="warning">My lookups didn’t work, so check this yourself before you rely on it.</Text>] : []),
    ...a.suggest.map(x => col([
      <Text bold>{x.name}</Text>,
      x.by ? small(x.by) : null,
      <Text><Text bold>Why: </Text>{x.why}</Text>,
      x.first ? <Text><Text bold>First: </Text>{x.first}</Text> : null,
      x.source ? link(x.source) : <Text color="warning">I found no official page for this.</Text>,
      x.unread ? <Text color="warning">I didn’t read this page. If it says something else, follow the page.</Text> : null,
    ])),
    ...(a.notChecked ? [<Text color="warning">{`Not checked: ${a.notChecked}`}</Text>] : []),
    ...(a.prompt ? [
      col([<Text bold>Then ask Claude this</Text>, promptBlock(el as never, a.prompt.split('\n').filter(l => l.trim() !== '').map(text => ({ text }))),
        BLANK.test(a.prompt) ? <Text color="warning">Fill in the [brackets] before you send it.</Text> : null]),
    ] : []),
    row(
      a.prompt ? <Button key="ask-use" label={s.used ? 'Put it in again' : 'Use this prompt'} variant="primary" onPress={() => usePrompt($, a.prompt)} /> : null,
      a.prompt ? <Button key="ask-copy" label={s.copied ? 'Copied' : 'Copy'} onPress={() => copyPrompt($, a.prompt, surface)} /> : null,
      s.offline ? <Button key="ask-again" label="Try again" onPress={() => again($)} /> : null,
      <Button key="ask-bad" label="Not helpful?" onPress={() => notHelpful($)} />,
      close,
    ),
    ...(s.used ? [<Text color="success">It’s in your message box. Read it, then send.</Text>] : []),
    ...(a.ask ? [col([
      <Text bold>Want a closer answer?</Text>,
      <Text>{a.ask.question}</Text>,
      row(...a.ask.options.map((o, i) => <Button key={`ask-pick-${i}`} label={o} onPress={() => pick($, o)} />)),
      small('Pick one and I look again. It uses a bit more of your plan.'),
    ])] : []),
  ]
}
export function askButton($: EngineInterface, Button: Tag, s: AskState, back: () => Promise<void>) {
  return s.phase === 'answer' || s.phase === 'failed' ? <Button key="ask-new" label="New question" onPress={() => reset($, false)} /> : <Button key="ask-back" label="Back" onPress={back} />
}

export async function drawAsk($: EngineInterface, e: RenderInput<'AbovePrompt'>, next: Next<'ui.render', RenderInput<'AbovePrompt'>>) {
  const s = await read($, ask)
  if (!s.band || e.props.hasSurvey) return next(e)
  const el = $.ui.resolve(e)
  const { Box, Text } = el
  const app = isApp(e.surface)
  return (
    <Box flexDirection="column">
      {await next(e)}
      <Box flexDirection="column" {...(app ? { gap: 'sm' as const } : { rowGap: 1 })}>
        <Text dimColor>{`● coach · ${askLine(s).toLowerCase()}`}</Text>
        {askBody($, el as never, e.surface, s)}
      </Box>
    </Box>
  )
}
