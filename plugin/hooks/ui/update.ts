// Between the first version that runs yescoach (2.1.300) and the first with all
// of it (2.1.333), some parts are off: say so once for each version.
import type { EngineInterface } from 'claude-code'
import { newerThan } from '../lib/pick'

export const FULL_FROM = '2.1.333'
export const updateLine = (v: string): string => `yescoach works here, but your Claude Code (${v}) is too old for all of it. To get the rest: Check for Updates in Claude Desktop, or claude update in a terminal.`

export async function sayUpdate($: EngineInterface): Promise<void> {
  const v = (await $.session.version()).version
  if (!newerThan(FULL_FROM, v) || (await $.store.get('updateSaid')) === v) return
  await $.store.set('updateSaid', v)
  await $.ui.log(updateLine(v))
}
