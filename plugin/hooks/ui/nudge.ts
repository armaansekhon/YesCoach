// 5b: the evening nudge. Once a local day, in a session someone is at, at the
// hour set (19:00 by default; a session opened later says it at once), and
// only after a day with asks: one toast, "your day is ready". The day is
// marked before the toast, so two sessions never both say it.
import type { EngineInterface } from 'claude-code'
import { loadTurns } from '../lib/ingest'
import { dayOf } from '../lib/ledger'
import { isOn } from './settings'

export const NUDGE_LINE = 'yescoach: your day is ready — /coach today to see it and today\'s pro move'
const DAY = 86_400_000

async function sayIt($: EngineInterface): Promise<void> {
  if (!(await isOn($, 'evening'))) return
  const now = await $.clock.now()
  const today = dayOf(now)
  if ((await $.store.get('nudgedDay')) === today) return
  const turns = await loadTurns($, 2).catch(() => [])
  const recent = turns.some(t => [today, dayOf(now - DAY)].includes(dayOf(Date.parse(t.ts))))
  if (!recent) return
  await $.store.set('nudgedDay', today)
  await $.ui.toast(NUDGE_LINE)
}

export async function scheduleNudge($: EngineInterface, interactive: boolean, hour: number): Promise<void> {
  if (!interactive || hour < 0 || hour > 23) return
  if ((await $.store.get('firstRunDone')) !== true) return
  const now = await $.clock.now()
  if ((await $.store.get('nudgedDay')) === dayOf(now)) return
  const target = new Date(now).setHours(hour, 0, 0, 0)
  if (now >= target) return sayIt($)
  $.clock.after(target - now, () => {
    void sayIt($).catch(err => $.ui.log(`yescoach nudge: ${err}`, { to: 'debug' }))
  })
}
