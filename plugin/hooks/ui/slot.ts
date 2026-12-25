// 5a: one slot above the prompt box. Each coach message (the band's results
// line or welcome, /coach why, a /coach me lesson, a ?? review, the hints band,
// a guard) claims it, and the others close; any /coach command clears it
// first. A guard holds the person's typed prompt, so only its own choice or Esc
// closes it: it is never cleared, and it closes the rest when it claims.
import { atom, read, update } from 'claude-code'
import type { EngineInterface } from 'claude-code'
import type { Band, CardOpen, FeedbackOpen, GuardHeld, HintsBand, LessonOpen, LiveHint, Overlay, ReviewState, WhyOpen } from '../../types'
import { closeHintsBand } from './hints'
import { cancelReview } from './review'
import { closeWhy } from './why'
import { closeAskBand, isAskBand } from './ask'

export type SlotOwner = 'band' | 'why' | 'lesson' | 'card' | 'review' | 'hints' | 'guard' | 'doctor' | 'feedback' | 'ask'

const band = atom({ plugin: 'yescoach', key: 'band' } as const, { phase: 'idle' } as Band)
const overlay = atom({ plugin: 'yescoach', key: 'overlay' } as const, null as Overlay)
const lessonBand = atom({ plugin: 'yescoach', key: 'lesson' } as const, null as LessonOpen)
const cardBand = atom({ plugin: 'yescoach', key: 'card' } as const, null as CardOpen)
const liveHint = atom({ plugin: 'yescoach', key: 'livehint' } as const, null as LiveHint)

const feedback = atom({ plugin: 'yescoach', key: 'feedback' } as const, null as FeedbackOpen)
const guard = atom({ plugin: 'yescoach', key: 'guard' } as const, null as GuardHeld)
const review = atom({ plugin: 'yescoach', key: 'review' } as const, null as ReviewState | null)
const why = atom({ plugin: 'yescoach', key: 'why' } as const, null as WhyOpen)
const hints = atom({ plugin: 'yescoach', key: 'hints' } as const, null as HintsBand)

// No coach message is up.
export async function isSlotFree($: EngineInterface): Promise<boolean> {
  if ((await read($, band)).phase !== 'idle' || (await isAskBand($))) return false
  for (const a of [await read($, overlay), await read($, lessonBand), await read($, cardBand), await read($, liveHint), await read($, feedback), await read($, guard), await read($, review), await read($, why), await read($, hints)]) if (a !== null) return false
  return true
}

// Closes every owner but `keep` (and never the guard, nor a read in progress).
async function closeAllBut($: EngineInterface, keep: SlotOwner | null): Promise<void> {
  const quiet = (p: Promise<unknown>) => p.then(() => undefined, err => $.ui.log(`yescoach slot: ${err}`, { to: 'debug' }))
  if (keep !== 'band') {
    await quiet(update($, overlay, (): Overlay => null))
    await quiet(update($, band, (b): Band => (b.phase === 'brief' || b.phase === 'failed' ? { phase: 'idle' } : b)))
  }
  if (keep !== 'why') await quiet(closeWhy($))
  if (keep !== 'lesson') await quiet(update($, lessonBand, (): LessonOpen => null))
  if (keep !== 'card') await quiet(update($, cardBand, (): CardOpen => null))
  // A live hint gives way to any coach message.
  await quiet(update($, liveHint, (): LiveHint => null))
  if (keep !== 'feedback') await quiet(update($, feedback, (): FeedbackOpen => null))
  if (keep !== 'review') await quiet(cancelReview($))
  if (keep !== 'ask') await quiet(closeAskBand($))
  if (keep !== 'hints') await quiet(closeHintsBand($))
}

export async function claimSlot($: EngineInterface, owner: SlotOwner): Promise<void> {
  await closeAllBut($, owner)
}

export async function clearSlot($: EngineInterface): Promise<void> {
  await closeAllBut($, null)
}
