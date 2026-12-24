import { isApp, noteCoach } from './card'
import type { Look } from '../../types'
import { atom, read, update } from 'claude-code'
import type { EngineInterface, Next, RenderInput, SessionContextUsage } from 'claude-code'

// As yescoach-keys asks (NEEDS).
const COACH_NEEDS = 16
const keysReady = atom({ plugin: 'yescoach-keys', key: 'ready' } as const, false)
const look = atom({ plugin: 'yescoach', key: 'look' } as const, null as Look)
const contextPct = atom({ plugin: 'yescoach', key: 'contextPct' } as const, null as number | null)
const contextMeaning = atom({ plugin: 'yescoach', key: 'contextMeaning' } as const, null as boolean | null)
const statusLineTaken = atom({ plugin: 'yescoach', key: 'statusLineTaken' } as const, null as boolean | null)

const CELLS = 5
const AMBER = 70
const MEANING = ' (chat memory used)'
// The meaning shows in the first sessions that draw the meter, then fades.
const MEANING_SESSIONS = 10

export type Face = '•ᴗ•' | '•_•' | '°□°'

// `▰▰▰▱▱ 60%`: round(pct/20) of 5 cells filled, the percent rounded; `term`
// goes before the number (`▰▰▰▱▱ Context 60%`). A fill shown as 1% or more
// fills one cell at least: an empty bar beside `6%` reads as nothing used.
export function meterText(pct: number, term?: string): string {
  const shown = Math.round(pct)
  const full = Math.min(CELLS, Math.max(shown > 0 ? 1 : 0, Math.round(pct / 20)))
  return `${'▰'.repeat(full)}${'▱'.repeat(CELLS - full)} ${term ? `${term} ` : ''}${shown}%`
}

// Calm, tired as the chat fills, alarmed when Claude is stuck.
export function faceFor(pct: number, stuck: boolean): Face {
  if (stuck) return '°□°'
  return pct >= AMBER ? '•_•' : '•ᴗ•'
}

// The chat's fill as Claude Code itself gives it, from one source: the
// engine's `SessionContextUsage.percent`, which the types document as the
// status line's `context_window` figure (`used_percentage`). Nothing is
// worked out here from tokens and the window. No figure (none yet, or not a
// number): null.
export function contextPercent(ctx: SessionContextUsage | undefined): number | null {
  const p = ctx?.percent
  return typeof p === 'number' && Number.isFinite(p) ? Math.min(100, Math.max(0, p)) : null
}

// A new reading of the engine's figure: kept until the next one. A reading
// with no figure keeps the last.
export async function recordContext($: EngineInterface, ctx: SessionContextUsage): Promise<void> {
  const pct = contextPercent(ctx)
  if (pct === null) return
  await update($, contextPct, () => pct)
  if ((await read($, contextMeaning)) !== null) return
  // Once a session: count it, and say what context means the first few times.
  const seen = await $.store.get('termSeen')
  const counts = seen && typeof seen === 'object' ? (seen as Record<string, unknown>) : {}
  const n = typeof counts.context === 'number' ? counts.context : 0
  await $.store.set('termSeen', { ...counts, context: n + 1 })
  await update($, contextMeaning, () => n < MEANING_SESSIONS)
}

// After a main-loop step (a plugin above may skip the engine's measure): the
// same figure, read from the engine.
export async function refreshContext($: EngineInterface): Promise<void> {
  try {
    await recordContext($, (await $.session.usage()).context)
  } catch (err) {
    $.ui.log(`yescoach meter failed: ${err}`, { to: 'debug' })
  }
}

type Line = { face: string; meter: string; meaning: string; amber: boolean }

// Drawn from the engine's figure as it stands at the draw (none yet, as in a
// fresh or just-compacted chat: no meter, as the status line has none); where
// the engine cannot be asked, the last figure kept.
async function line($: EngineInterface, companionFace: boolean): Promise<Line | null> {
  const usage = await $.session.usage().catch(() => null)
  const pct = usage ? contextPercent(usage.context) : await read($, contextPct)
  if (pct === null) return null
  const n = Math.round(pct)
  return {
    face: companionFace ? `${faceFor(n, false)} ` : '',
    meter: meterText(n, 'Context'),
    meaning: (await read($, contextMeaning)) === true ? MEANING : '',
    amber: n >= AMBER,
  }
}

// The cell beside the prompt (terminal fullscreen, desktop): face, meter,
// meaning, after what is beneath it (kept, never replaced). The terminal's
// main screen has no such cell (its hint or status line has the meter).
export async function drawMeter($: EngineInterface, e: RenderInput<'BesidePrompt'>, next: Next<'ui.render', RenderInput<'BesidePrompt'>>, companionFace: boolean) {
  // The cell is asked for only where it is drawn: an unknown viewport is fullscreen here.
  if (offFullscreen(e, false)) return next(e)
  // In an app the coach himself shows it, where he fits (yescoach-keys draws him).
  if (isApp(e.surface)) {
    const coach = e.props.floatColumns >= COACH_NEEDS && (await read($, keysReady)) && (await read($, look))?.coach === true
    noteCoach(coach)
    if (coach) return next(e)
  }
  const l = await line($, companionFace)
  const room = e.props.maxColumns
  if (!l || l.face.length + l.meter.length > room) return next(e)
  const { Box, Text } = $.ui.resolve(e)
  const withMeaning = l.meaning !== '' && l.face.length + l.meter.length + l.meaning.length <= room
  return (
    <Box flexDirection="row">
      {[
        await next(e),
        ...(l.face ? [<Text>{l.face}</Text>] : []),
        l.amber ? <Text color="warning">{l.meter}</Text> : <Text dimColor>{l.meter}</Text>,
        ...(withMeaning ? [<Text dimColor>{l.meaning}</Text>] : []),
      ]}
    </Box>
  )
}

// Whether the person's settings name a statusLine of their own: theirs is
// never written over. Read once a session; a refused read leaves it unknown.
// A managed one (the organization's, drawn above the site) counts as taken.
export async function recordStatusLine($: EngineInterface): Promise<void> {
  const named = (v: unknown) => v !== undefined && v !== null
  const own = await $.settings.read({ key: 'statusLine' }).then(named, () => null)
  const managed = await $.settings.read({ source: 'policy' }).then(p => named(p.statusLine), () => null)
  const taken = own === true || managed === true ? true : own === null || managed === null ? null : false
  await update($, statusLineTaken, () => taken)
}

// Where the meter goes on the terminal off its fullscreen layout, which draws
// no cell beside the prompt: the status line. Not the hint row's tail: that
// comes after the permission mode's indicator (`⏵⏵ auto mode on`) and the
// first-run hint, and is cut where the row ends (PromptHint.tail).
// `unknown`: what a terminal that does not say its viewport counts as.
export function offFullscreen(e: { surface: string; viewport?: { isFullscreen?: boolean } }, unknown = true): boolean {
  if (e.surface !== 'terminal') return false
  const full = e.viewport?.isFullscreen
  return full === undefined ? unknown : !full
}

const rowsOf = (text: string | null): number => (text === null ? 0 : text.split('\n').length)

// The status line. Where it is free (no command of the person's, none of the
// organization's) the meter is its text, amber as an SGR style. Where it is
// theirs (or not known to be free) it is drawn exactly as it is and the meter
// is a dim row under it, while a row is to spare (`maxRows`).
export async function drawStatusMeter($: EngineInterface, e: RenderInput<'StatusLine'>, next: Next<'ui.render', RenderInput<'StatusLine'>>, companionFace: boolean) {
  if (!offFullscreen(e)) return next(e)
  const l = await line($, companionFace)
  if (!l) return next(e)
  const mine = `${l.face}${l.meter}${l.meaning}`
  const free = e.props.text === null && !e.props.isManaged && (await read($, statusLineTaken)) === false
  if (free) return next({ ...e, props: { ...e.props, text: l.amber ? `${l.face}\x1b[33m${l.meter}\x1b[39m${l.meaning}` : mine } })
  if (rowsOf(e.props.text) + 1 > e.props.maxRows) return next(e)
  const { Box, Text } = $.ui.resolve(e)
  const row = l.amber ? <Text color="warning">{mine}</Text> : <Text dimColor>{mine}</Text>
  // No output of theirs yet (or the organization's, drawn above): the row alone.
  if (e.props.text === null) return row
  return (
    <Box flexDirection="column">
      {await next(e)}
      {row}
    </Box>
  )
}
