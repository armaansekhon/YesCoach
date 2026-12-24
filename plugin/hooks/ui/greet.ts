// Claude Desktop and VS Code: the session starts with nobody at it, then the app
// attaches or the person types. What waits for a person (the welcome, the
// evening note, the day's recap) starts then, once. In a terminal
// session.start does it.
import type { EngineInterface } from 'claude-code'
import { offerFirstRun } from './brief'
import { afterRead } from './notebook'
import { scheduleNudge } from './nudge'

let greeted = false
let ingested: Promise<unknown> = Promise.resolve()
export function readyToGreet(isInteractive: boolean, read: Promise<unknown>): void {
  greeted = isInteractive
  ingested = read
}

export async function greet($: EngineInterface, retentionDays: number, nudgeHour: number): Promise<void> {
  if (greeted) return
  greeted = true
  await offerFirstRun($, true).catch(() => undefined)
  await scheduleNudge($, true, nudgeHour).catch(err => $.ui.log(`yescoach nudge failed: ${err}`, { to: 'debug' }))
  void ingested.catch(() => undefined).then(() => afterRead($, retentionDays, true)).catch(err => $.ui.log(`yescoach notebook failed: ${err}`, { to: 'debug' }))
}
