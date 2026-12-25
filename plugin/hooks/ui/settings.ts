// The coach's settings, kept in the store: read fresh each time (another chat
// may have changed them). `look`: what yescoach-keys needs to draw the coach.
import { atom, update } from 'claude-code'
import type { EngineInterface } from 'claude-code'
import type { Look } from '../../types'
import { dayOf } from '../lib/ledger'
import { parseSettings, type Settings, type SwitchId } from '../lib/settings'
import { inApp } from '../lib/typed'
import { applyLive } from './hints'

const KEY = 'coachSettings'
const look = atom({ plugin: 'yescoach', key: 'look' } as const, null as Look)
let options = { live: true, warnings: true }
export function configureSettings(o: { live: boolean; warnings: boolean }): void {
  options = o
}

export async function settings($: EngineInterface): Promise<Settings> {
  return parseSettings(await $.store.get(KEY).catch(() => undefined))
}
export async function isOn($: EngineInterface, id: SwitchId): Promise<boolean> {
  // A switch the person used wins over the plugin's option.
  if (id === 'live' || id === 'warnings') {
    const off = await $.store.get(id === 'live' ? 'hintsOff' : 'guardsOff').catch(() => undefined)
    return typeof off === 'boolean' ? !off : options[id]
  }
  const s = await settings($)
  if (id === 'online') return s.online === true
  return id === 'evening' ? s.evening ?? !(await inApp($)) : s[id]
}
export async function saveSettings($: EngineInterface, part: Partial<Settings>): Promise<void> {
  await $.store.set(KEY, { ...(await settings($)), ...part })
  await showLook($)
}
export async function setSwitch($: EngineInterface, id: SwitchId, on: boolean): Promise<void> {
  if (id === 'live') {
    await $.store.set('hintsOff', !on)
    await applyLive($)
  }
  else if (id === 'warnings') await $.store.set('guardsOff', !on)
  else await saveSettings($, { [id]: on })
}
export async function showLook($: EngineInterface): Promise<void> {
  const s = await settings($)
  const quiet = (await $.store.get('quietDay').catch(() => undefined)) === dayOf(await $.clock.now())
  await update($, look, (): Look => ({ coach: s.coach, moves: s.moves, quiet }))
}
