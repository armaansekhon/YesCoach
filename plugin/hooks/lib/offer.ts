// When a lesson may be offered: once a day; after 3 ignored in a row every
// third day, after 6 once a week; opening one brings back daily. Pure.
import type { Often } from './settings'
import { dayOf } from './hints/caps'

export type OfferLog = { at: number; ignored: number }
const DAY = 86_400_000
export const FIRST_AFTER_MS = 10 * 60_000
export const SHOWS_MS = 20_000
export function parseOffer(v: unknown): OfferLog {
  const o = v && typeof v === 'object' ? (v as Record<string, unknown>) : {}
  return { at: typeof o.at === 'number' ? o.at : 0, ignored: typeof o.ignored === 'number' ? o.ignored : 0 }
}
export function mayOffer(l: OfferLog, now: number, often: Often): boolean {
  const days = often === 'quiet' ? 7 : l.ignored >= 6 ? 7 : l.ignored >= 3 ? 3 : 1
  return days === 1 ? dayOf(l.at) !== dayOf(now) : now - l.at >= days * DAY
}
