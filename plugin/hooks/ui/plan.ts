// The plan's windows, shared by all of the person's chats through the store.
import type { EngineInterface } from 'claude-code'
import { attempt } from '../lib/compat'
import { mergePlan, parsePlan, type PlanSeen, type Window } from '../lib/plan'

const KEY = 'planSeen'
export async function notePlan($: EngineInterface, windows: readonly Window[] | undefined): Promise<PlanSeen> {
  const now = await $.clock.now()
  const was = parsePlan(await $.store.get(KEY).catch(() => undefined))
  const next = mergePlan(was, now, windows ?? [])
  if (JSON.stringify(next) !== JSON.stringify(was)) await attempt(() => $.store.set(KEY, next))
  return next
}
