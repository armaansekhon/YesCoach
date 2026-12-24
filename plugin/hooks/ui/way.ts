// Doing a better way for the person: their skill or a line in the box (they
// send it), a fresh or shorter chat with their words kept, or how to do it.
import type { EngineInterface } from 'claude-code'
import type { Command, WayShown } from '../lib/ways'
import { shortlist, type Way } from '../lib/ways'
import { atom, update } from 'claude-code'
import { SMALL_CHAT } from '../lib/modeltip'
import { attempt } from '../lib/compat'
import { cleanText } from '../lib/clean'
import { readFeedback } from './feedback'
import { chatDo } from './guards'
import { isOn } from './settings'
import { fillOwn } from './box'

export async function waysFor($: EngineInterface, draft: string, fill: number | undefined, withSkills: boolean): Promise<Way[]> {
  if (!(await isOn($, 'ways'))) return []
  // The names of their skills go out only with their yes.
  const commands = (withSkills ? (await attempt(() => $.command.list())) ?? [] : []) as readonly Command[]
  const model = (await attempt(() => $.session.model())) ?? ''
  const tokens = (await attempt(() => $.session.usage()))?.context.tokens
  const version = (await attempt(() => $.session.version()))?.version ?? null
  return shortlist({ draft, ...(fill !== undefined ? { fill } : {}), commands, feedback: await readFeedback($), version, model, small: tokens === undefined || tokens <= SMALL_CHAT })
}

// The ways found for the prompt at hand, for the panel's Now: the newest first, two at most.
const ways = atom({ plugin: 'yescoach', key: 'ways' } as const, { draft: '', list: [] } as { draft: string; list: WayShown[] })
export async function keepWay($: EngineInterface, draft: string, way: WayShown | undefined): Promise<void> {
  if (way) await update($, ways, w => ({ draft, list: [way, ...w.list.filter(x => x.id !== way.id)].slice(0, 2) }))
}
export async function clearWays($: EngineInterface): Promise<void> {
  await update($, ways, w => (w.list.length ? { draft: '', list: [] } : w))
}

// True once the box (or the chat) has it; false: nothing changed.
export async function useWay($: EngineInterface, w: WayShown, draft: string): Promise<boolean> {
  const a = w.act
  if (a.kind === 'tell') return true
  if (a.kind === 'chat') {
    if (!(await chatDo($, a.what))) {
      await $.ui.log(`yescoach: ${a.what === 'clear' ? "Couldn't start a fresh chat." : "Couldn't shorten this chat."} Your prompt is still here.`)
      return false
    }
    return fillOwn($, draft)
  }
  return fillOwn($, cleanText(a.kind === 'command' ? `${a.text} ${draft}` : `${draft}\n${a.text}`))
}
