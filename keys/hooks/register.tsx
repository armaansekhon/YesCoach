// What of yescoach needs a newer Claude Code: the terminal's keys, the spinner
// tip, and the moving coach beside the message box in Claude Desktop. In a plugin of their own, since an older Claude Code (some Claude
// Desktop builds) refuses a whole module over `ui.key` or `ui.tip`. Here that
// costs only these; yescoach itself loads and its buttons work.
import { atom, read, update } from 'claude-code'
import type { EngineInterface, Next, Register, RenderInput, UiKeyInput, UiKeyResult } from 'claude-code'
import type { LiveHint, Look, MoodNow, Phase, Press, SpinnerTip } from '../types'
import { moodOf, sayOf } from './faces'
import { takes } from './press'

const hint = atom({ plugin: 'yescoach', key: 'livehint' } as const, null as LiveHint)
const press = atom({ plugin: 'yescoach-keys', key: 'press' } as const, { key: 'escape', ctrl: false, n: 0 } as Press)

const tip = atom({ plugin: 'yescoach', key: 'tip' } as const, null as SpinnerTip)
// Sessions that showed the tip: once each.
const tipped = new Set<string>()

const ready = atom({ plugin: 'yescoach-keys', key: 'ready' } as const, false)

const tell = ($: EngineInterface, key: Press['key'], ctrl: boolean): void => {
  void update($, press, (p): Press => ({ key, ctrl, n: p.n + 1 })).catch(err => $.ui.log(`yescoach-keys: ${err}`, { to: 'debug' }))
}

async function take($: EngineInterface, e: UiKeyInput, next: Next<'ui.key', UiKeyInput>): Promise<UiKeyResult> {
  const h = await read($, hint)
  // No hint standing: the key is not ours, and the box is not read.
  if (!h || !takes(e, await $.prompt.read(), h)) return next(e)
  tell($, e.key as Press['key'], e.ctrl === true)
  return {}
}

// What yescoach has on screen, for the coach's face.
const review = atom({ plugin: 'yescoach', key: 'review' } as const, null as Phase<'thinking' | 'ready' | 'failed'>)
const feedback = atom({ plugin: 'yescoach', key: 'feedback' } as const, null as Phase<'ask' | 'saved'>)
const guard = atom({ plugin: 'yescoach', key: 'guard' } as const, null as object | null)
const offer = atom({ plugin: 'yescoach', key: 'offer' } as const, null as { line: string } | null)
const mood = atom({ plugin: 'yescoach', key: 'mood' } as const, null as MoodNow)
const look = atom({ plugin: 'yescoach', key: 'look' } as const, null as Look)
const contextPct = atom({ plugin: 'yescoach', key: 'contextPct' } as const, null as number | null)
// His size in characters: about 50 by 45 pixels in Claude Desktop.
const CELLS = 6.5
const ROWS = 2.45
const NEEDS = 16

// He floats: standing on the message box (or on the card over it), a little in
// from its right end. So he takes no room and fits a narrow window too.
async function drawCoach($: EngineInterface, e: RenderInput<'BesidePrompt'>, next: Next<'ui.render', RenderInput<'BesidePrompt'>>) {
  if (e.surface !== 'desktop' || e.props.floatColumns < NEEDS || e.props.floatRows < 3) return next(e)
  const l = await read($, look)
  if (!l?.coach) return next(e)
  const fill = await read($, contextPct)
  const seen = {
    feedback: (await read($, feedback))?.phase ?? null, review: (await read($, review))?.phase ?? null, guard: (await read($, guard)) !== null,
    hint: (await read($, hint)) !== null, offer: (await read($, offer)) !== null, mood: await read($, mood), quiet: l.quiet, fill,
  }
  const say = sayOf(seen, (await read($, offer))?.line)
  const { Box, Client, Text } = $.ui.resolve(e)
  return (
    <Box position="absolute" anchor="above" right={2} flexDirection="row" alignItems="flex-end">
      {say ? <Box marginRight={1} marginBottom={1}><Text dimColor>{say}</Text></Box> : null}
      <Client key="coach" module="./coach.tsx" props={{ mood: moodOf(seen), moves: l.moves }} width={CELLS} height={ROWS} />
    </Box>
  )
}

export const register: Register = on => {
  on('ui.render', { component: 'BesidePrompt' }, ($, e, next) => drawCoach($, e, next))
  // A click on him opens his panel: yescoach hears it as a press.
  on('ui.message', async ($, e, next) => {
    if (e.element === 'coach' && (e.data as { open?: unknown } | null)?.open === true) tell($, 'coach', false)
    return next(e)
  })
  // yescoach leaves its buttons out where the keys work.
  on('session.start', async ($, e, next) => {
    await update($, ready, () => true).catch(() => undefined)
    return next(e)
  })
  on('ui.key', { component: 'Prompt', key: 'right' }, ($, e, next) => take($, e, next))
  on('ui.key', { component: 'Prompt', key: 'tab' }, ($, e, next) => take($, e, next))
  // Esc closes what yescoach shows, and still does what Esc does.
  on('ui.key', { component: 'Prompt', key: 'escape' }, ($, e, next) => {
    tell($, 'escape', false)
    return next(e)
  })
  on('ui.tip', async ($, e, next) => {
    const sid = await $.session.id()
    const t = tipped.has(sid) ? null : await read($, tip)
    if (!t) return next(e)
    tipped.add(sid)
    return t
  })
}
