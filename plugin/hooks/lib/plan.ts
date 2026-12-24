// How much of the person's Claude plan is used, so live suggestions pause in time. Each chat hears it only with its own
// answers, so a quiet chat holds an old figure (2026-12-24: 82% left shown, 28%
// true). The readings of all chats are kept together: within one window use only
// grows, so the highest one is the newest. Pure.
export type Window = { kind: string; percentUsed: number; resetsAt?: string }
export type PlanSeen = { kind: string; used: number; resetsAt: number }[]
// Two readings of one window may name its end a little differently.
const SAME = 5 * 60_000

export function parsePlan(v: unknown): PlanSeen {
  return Array.isArray(v) ? v.filter((x): x is PlanSeen[number] => !!x && typeof x.kind === 'string' && typeof x.used === 'number' && typeof x.resetsAt === 'number') : []
}
export function mergePlan(seen: PlanSeen, now: number, windows: readonly Window[]): PlanSeen {
  const out = new Map(seen.filter(w => w.resetsAt > now).map(w => [w.kind, w]))
  for (const w of windows) {
    const ends = Date.parse(w.resetsAt ?? '')
    if (!(ends > now)) continue
    const was = out.get(w.kind)
    if (!was || ends > was.resetsAt + SAME) out.set(w.kind, { kind: w.kind, used: w.percentUsed, resetsAt: ends })
    else if (ends >= was.resetsAt - SAME && w.percentUsed > was.used) out.set(w.kind, { ...was, used: w.percentUsed })
  }
  return [...out.values()].sort((a, b) => a.kind.localeCompare(b.kind))
}
