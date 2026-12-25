import { atom, read, update } from 'claude-code'
import { claimSlot } from './slot'
import { card, isApp } from './card'
import { askAfterStart } from './hints'
import { DEFAULT_STORY_MODEL, NEXT_LINE, showStory } from './start'
import { FOLDED_HINT, isFoldedWaiting } from './folded'
import type { CommandRunResult, EngineInterface, Next, RenderChildren, RenderInput } from 'claude-code'
import type { Band, Overlay } from '../../types'
import { spanDays } from '../lib/brief'
import { ingest, loadTurns, survey } from '../lib/ingest'
import { fileUrl, shownPath } from '../lib/open'
import { welcomeLines } from '../lib/story'
import type { Turn } from '../lib/types'
import { shortDate, thousands } from '../lib/words'

const band = atom({ plugin: 'yescoach', key: 'band' } as const, { phase: 'idle' } as Band)
const overlay = atom({ plugin: 'yescoach', key: 'overlay' } as const, null as Overlay)
const showHint = atom({ plugin: 'yescoach', key: 'showHint' } as const, false)

export const HINT = 'yescoach: type /coach start to read your history (free, local)'
const READ = 'Read now'
const STUCK_MS = 10 * 60_000
const NOT_NOW = 'Not now'
export const FAILED = "yescoach: couldn't read your history — type /coach start to try again"
// The band once the story is written: opened in the browser, or not.
export const RESULTS_LINE = 'yescoach: your story is open in your browser · /coach today for your day'
export const READY_LINE = 'yescoach: your story is ready · the chat says where to open it'
// 5a: what replaced the old commands.
export const NO_REPORT = 'yescoach: no report yet — type /coach start first.'
export const FULL_MOVED = 'The full report is now /coach today (Day, Week, Month and All time).'
export const TOUR_MOVED = 'The tour is now part of /coach start.'
const WELCOME_CLOSING = 'Closes after your next message'
// What Claude is told, in its system prompt, so it never takes the plugin's
// own surfaces for its own or for broken. Fixed text: no scores, no excerpts.
export const ABOUT =
  "The user runs yescoach, a local coaching plugin. Its meter, per-message score, band above the input and /coach replies printed in the chat are drawn by the plugin, not by you. /coach start reads their history (local, free); /coach start and /coach today, /coach week, /coach month open local pages; /coach me shows today's pick in the band; /coach why explains the last message's score; /coach checkup tests the plugin. A prompt ending in ?? is caught by the plugin, which checks the draft itself; it never reaches you. Don't call it broken unless the user says so."
const SUPERSEDED = 'A newer /coach start is reading your chats; its reply will have your results.'

export type FirstRunOptions = { scope: 'all' | 'repo'; retentionDays: number; storyModel?: string }

const plural = (n: number, one: string): string => `${n} ${one}${n === 1 ? '' : 's'}`

// On session start: the hint shows only while the person has neither agreed
// nor said Not now; after Not now, /coach start still works. The very first
// session shows the welcome in the band instead, once.
export async function offerFirstRun($: EngineInterface, interactive: boolean): Promise<void> {
  if ((await $.store.get('firstRunDone')) === true || (await $.store.get('firstRunDeclined')) === true) return
  // A headless session draws no band: the welcome waits for one that does.
  if (interactive && (await $.store.get('welcomeShown')) !== true) {
    await $.store.set('welcomeShown', true)
    await update($, overlay, (): Overlay => ({ kind: 'welcome' }))
    return
  }
  await update($, showHint, () => true)
}

// Printed in the chat as the command's output, for the person alone (never
// in a request).
const said = (text: string): CommandRunResult => ({ text, isTextDisplayOnly: true })

// Plain `/coach`, or a word it does not know: where to go next.
export const HELP = [
  'yescoach commands:',
  '/coach ask <a task>: the best way to do it with Claude',
  '/coach settings: turn parts of the coach on or off, and how often he speaks up',
  '/coach start: your story so far, and how the coach works (asks first)',
  "/coach me: today's pro move or principle, made for you",
  '/coach today: your day in pictures',
  '/coach week: your week',
  '/coach month: your month and all time',
  '/coach why: why your last message took its tokens',
  '/coach checkup: check that the coach itself works',
  '/coach doctor: see what works in this app',
  '/coach hints: your typing hints (on | off)',
  '/coach guards: the short notes before you send (on | off)',
  '/coach quiet: no typing hints until tomorrow',
  'End a prompt with ?? to check it before it is sent. This includes questions that end in many question marks, like “what???”. If that happens, press Use mine and it is sent as you typed it.',
].join('\n')
export function coachHelp(): CommandRunResult {
  return said(HELP)
}

// Where the report is, as the chat says it: `~/.claude/yescoach/report.html`,
// never the home folder (it names the person). Where the browser could not
// open it, a clickable file link instead, but only where the printed row stays
// on this machine (not under Remote Control; unknown counts as off it).
export async function whereIs($: EngineInterface, path: string, opened: boolean, anchor = ''): Promise<string> {
  const home = (await $.env.get('HOME')) ?? (await $.env.get('USERPROFILE'))
  if (opened) return shownPath(path, home)
  const offBox = await $.session.usage({ breakdown: 'summary' }).then(u => u.context.breakdown?.isPersistedOffBox !== false, () => true)
  return offBox ? shownPath(path, home) : `${fileUrl(path)}${anchor}`
}

// Whether a read began under 10 minutes ago is still running.
async function reading($: EngineInterface): Promise<boolean> {
  const cur = await read($, band)
  return cur.phase === 'reading' && (await $.clock.now()) - (cur.startedAt ?? 0) < STUCK_MS
}

// `/coach start`: say what will be read, ask once, then read in the background.
export async function coachStart($: EngineInterface, options: FirstRunOptions): Promise<CommandRunResult> {
  // A read that began over 10 minutes ago is taken as stuck (interrupted): a new one may start.
  if (await reading($)) return said('Already reading your history.')
  // The band is about to show the read: the welcome steps aside.
  await update($, overlay, (): Overlay => null)
  // The session's folder, read now: a reload or an early command keeps it right.
  const opts = { ...options, cwd: await $.session.cwd() }
  const s = await survey($, opts)
  // Each saved transcript file is one chat; the engine names the plugin before the line.
  const from = shortDate(s.from)
  const to = shortDate(s.to)
  const when = from === to ? from : `${from} – ${to}`
  $.ui.log(`About to read your saved Claude chats: ${plural(s.files, 'chat')} from ${plural(s.projects, 'project')}, ${when} (last ${opts.retentionDays} days). Reading is free and stays on this machine.`)
  const answer = await $.ui.ask('Read now?', [READ, NOT_NOW]).catch(() => undefined)
  if (answer !== READ) {
    // Only a chosen Not now quiets the hint; a dismissed or failed ask does not.
    if (answer === NOT_NOW) {
      await $.store.set('firstRunDeclined', true)
      await update($, showHint, () => false)
    }
    return { text: 'Not now. Type /coach start any time.', isTextDisplayOnly: true }
  }
  // Agreed once: from here session.start keeps the history up to date.
  await $.store.set('firstRunDone', true)
  await $.store.set('firstRunDeclined', false)
  // The welcome may have come up meanwhile (the app attaches as the command runs): it is answered.
  await update($, overlay, (): Overlay => null)
  await update($, showHint, () => false)
  const startedAt = await $.clock.now()
  await update($, band, (): Band => ({ phase: 'reading', done: 0, total: 0, startedAt }))
  $.ui.log('Reading your chats… this can take a minute or two. Your story will open in your browser when it is ready.')
  // The read is this command's run: its answer is three lines in the chat (for
  // the person alone), with no words of their prompts; the rest is the report.
  try {
    const turns = await readHistory($, opts, startedAt)
    // A newer /coach start took this read over: its own reply has the results.
    if (turns === null) return said(SUPERSEDED)
    // 5a: the story (start.html): written by the person's model with their yes, else the template.
    const story = await showStory($, turns, opts.storyModel ?? DEFAULT_STORY_MODEL)
    const opened = story.opened
    const line = `Your story: ${await whereIs($, story.path, opened)} (${opened ? 'opening it now' : 'open it in your browser'})${story.simple ? ' · simple version' : ''}`
    if (mine(await read($, band), startedAt)) await claimSlot($, 'band')
    await update($, band, (b): Band => (mine(b, startedAt) ? { phase: 'brief', opened } : b))
    // Typing hints ask their one question right after the read (once ever).
    await askAfterStart($).catch(err => $.ui.log(`yescoach:hint consent failed: ${err}`, { to: 'debug' }))
    const days = spanDays(turns)
    return said([`yescoach read ${thousands(turns.length)} of your prompts (last ${days} ${days === 1 ? 'day' : 'days'}).`, line, NEXT_LINE].join('\n'))
  } catch (err) {
    $.ui.log(`yescoach first read failed: ${err}`, { to: 'debug' })
    await update($, band, (b): Band => (mine(b, startedAt) ? { phase: 'failed' } : b))
    return said(FAILED)
  }
}

// Another coach message takes the band: the band's one line closes; the
// first-run welcome stays (it closes after the person's next message).
export async function closeBandLine($: EngineInterface): Promise<void> {
  await update($, band, (b): Band => (b.phase === 'brief' || b.phase === 'failed' ? { phase: 'idle' } : b))
}

// The person's own next prompt closes the band's line or the welcome; a
// prompt sent while the read runs leaves the line that comes after it.
export async function closeBand($: EngineInterface): Promise<void> {
  await update($, overlay, (): Overlay => null)
  await update($, band, (b): Band => (b.phase === 'brief' || b.phase === 'failed' ? { phase: 'idle' } : b))
}

// Whether the band's message keeps live suggestions quiet. A read does. A failed
// read does not (it stood there for good, and live never spoke), nor, in an app,
// the line about the story: the chat says both.
export const talksOver = (b: Band, app: boolean): boolean => b.phase === 'reading' || (b.phase === 'brief' && !app)

// Whether the band still shows the read that began at `startedAt` (a stuck read
// replaced by a newer one leaves the band alone).
const mine = (b: Band, startedAt: number): boolean => b.phase === 'reading' && b.startedAt === startedAt

async function readHistory($: EngineInterface, opts: FirstRunOptions & { cwd: string }, startedAt: number): Promise<Turn[] | null> {
  // Progress counts chats (sessions) to read; its writes go one after another,
  // so the bar never steps back.
  let writes = Promise.resolve()
  const onProgress = (done: number, total: number) => {
    writes = writes.then(() => update($, band, (b): Band => (mine(b, startedAt) ? { phase: 'reading', done, total, startedAt } : b))).then(() => undefined)
  }
  await ingest($, { ...opts, onProgress })
  await writes
  const turns = await loadTurns($, opts.retentionDays)
  // A newer read keeps the band its own.
  return mine(await read($, band), startedAt) ? turns : null
}

export async function drawHint($: EngineInterface, e: RenderInput<'PromptHint'>, next: Next<'ui.render', RenderInput<'PromptHint'>>) {
  // A coach message waiting in a folded band comes first: say how to open it.
  if (isFoldedWaiting()) return next({ ...e, props: { ...e.props, tail: FOLDED_HINT } })
  if (!(await read($, showHint))) return next(e)
  return next({ ...e, props: { ...e.props, tail: HINT } })
}

// `/coach start` from the welcome's button: it says what it reads and asks, as typed.
async function welcomeStart($: EngineInterface): Promise<void> {
  await update($, overlay, (): Overlay => null)
  await $.command.run({ command: 'coach', args: 'start' }).catch(() => $.ui.log('yescoach: type /coach start in the message box.'))
}

// The first session's welcome, over whatever the band holds beneath; Hide
// closes it alone.
async function drawWelcome($: EngineInterface, e: RenderInput<'AbovePrompt'>) {
  const { Box, Button, Text } = $.ui.resolve(e)
  if (isApp(e.surface)) {
    return card($.ui.resolve(e), e.surface, {
      title: 'Hi, I am your coach',
      body: [<Text>I help you write prompts that work the first time. May I read your past chats on this computer to learn how you work? Reading is free, and nothing is sent without asking you.</Text>],
      buttons: [
        <Button key="welcome-yes" label="Yes, read them" variant="primary" onPress={() => welcomeStart($)} />,
        <Button key="hide" label="Not now" onPress={() => update($, overlay, (): Overlay => null)} />,
      ],
    })
  }
  const [head, ...rest] = welcomeLines()
  return (
    <Box flexDirection="column">
      <Text bold>{head}</Text>
      {rest.map(l => <Text>{l}</Text>)}
      <Box flexDirection="row" gap="sm">
        <Text dimColor>{WELCOME_CLOSING}</Text>
        <Button key="hide" label="Hide" onPress={() => update($, overlay, (): Overlay => null)} />
      </Box>
    </Box>
  )
}

// The band's row is drawn over what lies beneath it, never in its place.
export async function drawBand($: EngineInterface, e: RenderInput<'AbovePrompt'>, next: Next<'ui.render', RenderInput<'AbovePrompt'>>) {
  if (e.props.hasSurvey) return next(e)
  if (await read($, overlay)) return over($, e, next, await drawWelcome($, e))
  const state = await read($, band)
  if (state.phase === 'idle') return next(e)
  const { Box, Button, Progress, Text } = $.ui.resolve(e)
  if (state.phase === 'reading') {
    return over($, e, next, (
      <Box>
        <Progress
          label="yescoach: reading your history"
          value={state.total ? state.done : undefined}
          max={state.total || undefined}
          valueText={state.total ? `${state.done} of ${state.total} chats` : undefined}
        />
      </Box>
    ))
  }
  // One line: where the results are. It closes after the next message, or on Hide.
  return over($, e, next, (
    <Box flexDirection="row" gap="sm">
      <Text dimColor>{state.phase === 'failed' ? FAILED : state.opened === false ? READY_LINE : RESULTS_LINE}</Text>
      <Button key="hide" label="Hide" onPress={() => update($, band, (): Band => ({ phase: 'idle' }))} />
    </Box>
  ))
}

// What lies beneath the band's row, then ours under it.
async function over($: EngineInterface, e: RenderInput<'AbovePrompt'>, next: Next<'ui.render', RenderInput<'AbovePrompt'>>, ours: RenderChildren) {
  const { Box } = $.ui.resolve(e)
  return (
    <Box flexDirection="column">
      {await next(e)}
      {ours}
    </Box>
  )
}

// A /coach reply of a few lines in the chat, one line each. An error passes through.
export async function drawStory($: EngineInterface, e: RenderInput<'CommandOutput'>, next: Next<'ui.render', RenderInput<'CommandOutput'>>) {
  if (e.props.isErrored || !e.props.text.includes('\n')) return next(e)
  const { Box, Text } = $.ui.resolve(e)
  return <Box flexDirection="column">{e.props.text.split('\n').map(l => <Text>{l === '' ? ' ' : l}</Text>)}</Box>
}
