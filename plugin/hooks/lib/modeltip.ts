// Suggest-only model tips (spec §8.15): never switches a model. Only when
// the current model is the largest tier and the task looks simple, or when
// helper agents on it took half or more of a turn.
import type { WhyBreakdown } from '../../types'
import { MIN_N } from './stats'
import type { Kind, Turn } from './types'

const LARGEST = /opus|fable/i
const SIMPLE: Partial<Record<Kind, string>> = { research: 'a quick lookup', git: 'a git task', docs: 'a docs edit', chat: 'a quick question' }
const tier = (model: string): string => (/fable/i.test(model) ? 'Fable' : 'Opus')

// The most common kind among a draft's similar past prompts (8 or more), else unknown.
export function predictKind(similar: Turn[]): Kind | undefined {
  if (similar.length < MIN_N) return undefined
  const count = new Map<Kind, number>()
  for (const t of similar) count.set(t.kind, (count.get(t.kind) ?? 0) + 1)
  return [...count].sort((a, b) => b[1] - a[1])[0]?.[0]
}

// A chat this small or smaller is cheap to re-read on another model. Past it,
// switching costs more than it saves: the cache is the model's own, so the
// whole chat is re-read at full price (author, 2026-12-18).
export const SMALL_CHAT = 20_000

export function modelTipForDraft(kind: Kind | undefined, model: string, contextTokens?: number): string | null {
  const what = kind ? SIMPLE[kind] : undefined
  if (!what || !LARGEST.test(model)) return null
  if (contextTokens !== undefined && contextTokens <= SMALL_CHAT) return `looks like ${what} · Sonnet is likely enough · /model sonnet`
  return `looks like ${what} · next time, start asks like this in a new chat on Sonnet (switching here re-reads this chat without cache)`
}

export function modelTipForTurn(b: WhyBreakdown, model: string, agentModel?: string): string | null {
  const share = (b.agents ?? 0) / Math.max(1, b.total)
  const m = agentModel ?? model
  if (share < 0.5 || !LARGEST.test(m)) return null
  // Which model the helpers ran on is not known here: say it as a check.
  return `Your helper agents used ${Math.round(share * 100)}% of this. If they run on ${tier(m)}, a smaller model fits searches.`
}
