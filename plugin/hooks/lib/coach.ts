// Prompts that came from the coach's better prompt. Use better sends it
// (review.tsx marks the text sent); Edit puts it in the box, and the person's
// next prompt counts as coach-based when it is still close to it (they may
// have changed a few words), within 30 minutes. One Edit, one prompt.
import type { CoachUse, ReviewOutcome } from '../../types'
import { similarity } from './turns'

const WINDOW_MS = 30 * 60_000
const CLOSE_ENOUGH = 0.5

let edited: { text: string; usual?: ReviewOutcome; at: number } | undefined

export function noteEdited(text: string, usual: ReviewOutcome | undefined, at: number): void {
  edited = { text, ...(usual ? { usual } : {}), at }
}

export function takeEdited(text: string, now: number): CoachUse | undefined {
  const e = edited
  if (!e || now - e.at > WINDOW_MS || similarity(text, e.text) < CLOSE_ENOUGH) return undefined
  edited = undefined
  return { via: 'edited', ...(e.usual ? { usual: e.usual } : {}) }
}
