// `/coach doctor`: what of the coach works in the app it runs in. The person
// types a word, presses two buttons, and looks; each step ticks as it is seen.
// The result is kept in ~/.claude/yescoach/doctor.json: yes, no, sizes and
// versions, never what they typed.
import { atom, read, update } from 'claude-code'
import type { CommandRunResult, EngineInterface, Next, RenderInput } from 'claude-code'
import type { DoctorOpen } from '../../types'
import { blocks, FACE } from '../lib/coach-art'
import { attempt } from '../lib/compat'
import { liveSays } from './hints'
import { FULL_FROM, updateLine } from './update'
import { newerThan } from '../lib/pick'
import { platformOf } from '../lib/open'
import { dirs } from '../lib/ingest'
import { claimSlot } from './slot'

const doctor = atom({ plugin: 'yescoach', key: 'doctor' } as const, null as DoctorOpen)
const keysReady = atom({ plugin: 'yescoach-keys', key: 'ready' } as const, false)
export const PANE = 'coach-test'
const TEST = 'coach test'
const FRESH = { typing: false, change: false, fill: null, read: null, panel: null, coach: null, gutter: null, asked: null } as const

async function put($: EngineInterface, part: Partial<NonNullable<DoctorOpen>>): Promise<void> {
  await update($, doctor, (d): DoctorOpen => (d ? { ...d, ...part } : d))
}

export async function coachDoctor($: EngineInterface): Promise<CommandRunResult> {
  const surfaces = [...((await attempt(() => $.session.surfaces())) ?? [])]
  const version = (await attempt(() => $.session.version()))?.version ?? '?'
  await claimSlot($, 'doctor')
  await update($, doctor, (): DoctorOpen => ({ ...FRESH, surfaces, version }))
  const platform = await platformOf($)
  const lines = [
    `yescoach doctor · Claude Code ${version} · ${platform ?? 'unknown system'} · ${surfaces.join(', ') || 'no screen'}. Follow the steps above the message box.`,
    `Live suggestions: ${await liveSays($)}`,
    ...(newerThan(FULL_FROM, version) ? [updateLine(version, platform)] : []),
  ]
  return { text: lines.join('\n'), isTextDisplayOnly: true }
}

// The room beside the box, as last asked for (kept here: a drawing writes no state).
let gutter: number | null = null
// Noted only while the doctor is open.
let on = false
export async function doctorSaw($: EngineInterface, what: 'typing' | 'change', text: string): Promise<void> {
  if (!on || text.trim() === '' || text === TEST) return
  const d = await read($, doctor)
  if (d && !d[what]) await put($, { [what]: true })
}
export async function doctorPrompt($: EngineInterface, origin: string): Promise<void> {
  if (on && (await read($, doctor))) await put($, { asked: origin })
}

async function tryBox($: EngineInterface): Promise<void> {
  const fill = (await attempt(() => $.prompt.fill({ text: TEST, mode: 'replace' })))?.isFilled === true
  const back = await attempt(() => $.prompt.read())
  await put($, { fill, read: back?.text === TEST })
}
async function tryPanel($: EngineInterface): Promise<void> {
  const r = await attempt(() => $.ui.open({ id: PANE, title: 'Coach' }))
  await put($, { panel: r ? (r.isPlaced ? 'open' : `not shown: ${r.reason}`) : 'refused' })
}
async function finish($: EngineInterface): Promise<void> {
  const d = await read($, doctor)
  on = false
  await update($, doctor, (): DoctorOpen => null)
  await attempt(() => $.ui.close({ id: PANE }))
  if (!d) return
  const path = `${(await dirs($)).data}/doctor.json`
  const text = JSON.stringify({ at: await $.clock.now(), ...d, gutter, surfaces: [...((await attempt(() => $.session.surfaces())) ?? [])] }, null, 2)
  const saved = await $.fs.write(path, text).then(() => true, () => false)
  await $.ui.log(!saved ? 'yescoach doctor: the result could not be saved.' : 'yescoach doctor: done. The result is saved in ~/.claude/yescoach/doctor.json')
}

export async function drawDoctor($: EngineInterface, e: RenderInput<'AbovePrompt'>, next: Next<'ui.render', RenderInput<'AbovePrompt'>>) {
  const d = await read($, doctor)
  if (!d || e.props.hasSurvey) return next(e)
  on = true
  const { Box, Button, Text } = $.ui.resolve(e)
  const row = (state: boolean | null, text: string) => (
    <Box flexDirection="row" gap="sm">
      <Text color={state === null ? undefined : state ? 'success' : 'error'}>{state === null ? '○' : state ? '✓' : '✗'}</Text>
      <Text>{text}</Text>
    </Box>
  )
  return (
    <Box flexDirection="column">
      {await next(e)}
      <Text bold>yescoach doctor</Text>
      {row(d.typing ? true : null, d.typing ? 'I can see when you type. Live suggestions can work here.' : '1. Type any word in the message box. This line should tick.')}
      {row(d.fill === null ? null : d.fill && d.read === true, d.fill === null ? '2. Press Fill my box' : d.fill ? (d.read ? 'I can put text in your box and read it.' : 'I can put text in your box, but not read it.') : 'I cannot put text in your box.')}
      {row(d.panel === null ? null : d.panel === 'open', d.panel === null ? '3. Press Open the panel' : d.panel === 'open' ? 'The panel is open.' : `The panel: ${d.panel}`)}
      {row(d.coach, d.coach === null ? '4. Is there a small coach beside your message box?' : d.coach ? 'The coach shows beside the box.' : 'No coach beside the box.')}
      <Box flexDirection="row" flexWrap="wrap" columnGap={2}>
        <Button key="doctor-fill" label="Fill my box" onPress={() => tryBox($)} />
        <Button key="doctor-panel" label="Open the panel" onPress={() => tryPanel($)} />
        <Button key="doctor-yes" label="Coach: looks right" onPress={() => put($, { coach: true })} />
        <Button key="doctor-no" label="Coach: missing or broken" onPress={() => put($, { coach: false })} />
        <Button key="doctor-done" label="Done" onPress={() => finish($)} />
      </Box>
    </Box>
  )
}

// The block coach beside the box, while the doctor is open.
export async function drawDoctorCoach($: EngineInterface, e: RenderInput<'BesidePrompt'>, next: Next<'ui.render', RenderInput<'BesidePrompt'>>) {
  const d = await read($, doctor)
  if (!d) return next(e)
  gutter = e.props.maxColumns
  if (await read($, keysReady)) return next(e)
  const art = blocks(d.typing ? 'happy' : 'calm')
  if (e.props.maxColumns < art[0]!.length) return next(e)
  const { Box, Text } = $.ui.resolve(e)
  return (
    <Box mono flexDirection="column">
      {art.map(r => <Box flexDirection="row">{r.map(c => <Text color={c.fg} backgroundColor={c.bg}>{c.ch}</Text>)}</Box>)}
    </Box>
  )
}

export async function drawDoctorPane($: EngineInterface, e: RenderInput<'Pane'>, next: Next<'ui.render', RenderInput<'Pane'>>) {
  if (e.requestId !== PANE) return next(e)
  const el = $.ui.resolve(e) as ReturnType<typeof $.ui.resolve> & { Svg?: unknown }
  const { Box, Text } = el
  const Svg = el.Svg as ((p: { source: string; alt: string; width: number }) => never) | undefined
  return (
    <Box flexDirection="column" gap="md" padding={1}>
      {Svg && e.surface !== 'terminal' ? <Svg source={FACE} alt="The coach" width={120} /> : null}
      <Text bold>This is where your day, lessons and settings will be.</Text>
      <Text dimColor>You can close this. Go back and press Done.</Text>
    </Box>
  )
}
