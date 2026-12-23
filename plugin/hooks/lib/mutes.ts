// Ideas the person turned down (👎): kept locally, never shown again.
import type { EngineInterface } from 'claude-code'
import type { ShownIdea } from '../../types'
import type { Shown } from './ideas'
import { IDEA_SKILL, SKILLS, type BrainFlags, type SkillId } from './profile'

const KEY = 'ideaMutes'
const MAX = 100

export async function mutedIdeas($: EngineInterface): Promise<string[]> {
  const v = await $.store.get(KEY).catch(() => undefined)
  return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []
}

export async function muteIdea($: EngineInterface, id: string): Promise<void> {
  const cur = await mutedIdeas($)
  if (!cur.includes(id)) await $.store.set(KEY, [...cur, id].slice(-MAX))
}

// 4b: what the brain keeps quiet, from the small store flag the profile
// update writes (paused items; habits formed). A bad flag reads as nothing.
const strings = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [])
export async function brainFlagsOf($: EngineInterface): Promise<BrainFlags> {
  const v = (await $.store.get('brain').catch(() => undefined)) as Partial<Record<keyof BrainFlags, unknown>> | undefined
  const o = v && typeof v === 'object' && !Array.isArray(v) ? v : {}
  return { hints: strings(o.hints), ideas: strings(o.ideas), guards: strings(o.guards), habits: strings(o.habits).filter((x): x is SkillId => (SKILLS as readonly string[]).includes(x)) }
}

// The ideas kept quiet where one could show: the person's 👎, the brain's
// paused ideas, and those whose habit is formed (help fades). The person's
// own list is never written from here.
export async function ideaMutes($: EngineInterface): Promise<string[]> {
  const b = await brainFlagsOf($)
  const faded = Object.entries(IDEA_SKILL).filter(([, s]) => b.habits.includes(s)).map(([id]) => id)
  return [...new Set([...(await mutedIdeas($)), ...b.ideas, ...faded])]
}

export const toShown = (s: Shown): ShownIdea => ({ id: s.idea.id, idea: s.idea.idea, link: s.idea.link, ...(s.personal ? { personal: s.personal } : {}) })
