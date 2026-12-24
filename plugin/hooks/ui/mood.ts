// The coach's passing faces: he reads along while you type, is glad when you
// take a suggestion. The lasting ones come from what is on screen (yescoach-keys).
import { atom, update } from 'claude-code'
import type { EngineInterface, Timer } from 'claude-code'
import type { MoodNow } from '../../types'

const mood = atom({ plugin: 'yescoach', key: 'mood' } as const, null as MoodNow)
let now: MoodNow = null
let timer: Timer | undefined
const LASTS: Record<NonNullable<MoodNow>, number> = { read: 1500, happy: 6000, wink: 4000, think: 20_000, good: 3000 }

// The call ended: he stops thinking (another face set since stays).
export async function doneThinking($: EngineInterface): Promise<void> {
  if (now !== 'think') return
  timer?.cancel()
  now = null
  await update($, mood, (): MoodNow => null)
}

export async function showMood($: EngineInterface, m: NonNullable<MoodNow>): Promise<void> {
  timer?.cancel()
  timer = $.clock.after(LASTS[m], () => {
    now = null
    void update($, mood, (): MoodNow => null).catch(() => undefined)
  })
  if (now === m) return
  now = m
  await update($, mood, (): MoodNow => m)
}
