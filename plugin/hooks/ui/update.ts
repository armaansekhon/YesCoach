// Between the first version that runs yescoach (2.1.300) and the first with all
// of it (2.1.333), some parts are off: say so once for each version.
import type { EngineInterface } from 'claude-code'
import { platformOf } from '../lib/open'
import { newerThan } from '../lib/pick'

export const FULL_FROM = '2.1.333'
// Claude Desktop does not update itself on Linux: the system's updates bring it.
const HOW = (platform: string | undefined): string => (platform === 'linux' ? 'run this in a terminal, then restart Claude Desktop: sudo apt update && sudo apt upgrade'
  : platform === 'windows' ? 'open the Help menu in Claude Desktop, press Check for Updates, then restart it' : 'press Check for Updates in Claude Desktop, then restart it')
export const updateLine = (v: string, platform?: string): string => `Your Claude Code (${v}) is old. Live suggestions and the coach on your message box need a newer one. Most other things work. To update, ${HOW(platform)}. If you use Claude Code in a terminal, run: claude update`

export async function sayUpdate($: EngineInterface): Promise<void> {
  const v = (await $.session.version()).version
  if (!newerThan(FULL_FROM, v) || (await $.store.get('updateSaid')) === v) return
  await $.store.set('updateSaid', v)
  await $.ui.log(updateLine(v, await platformOf($)))
}
