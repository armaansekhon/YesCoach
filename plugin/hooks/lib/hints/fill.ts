// Live refine v3 §2.1 and §4.7: the addition with our own values put in
// where the model wrote a slot ({F1} → `@src/…/File.tsx`, {P1} → the past
// prompt's tail, {E1} → the failing line), and the one faint line under it.
// Pure.

export const MARK = '◆ '
export const MAX_LINE = 96
export const SLOT = /\{([FPE])(\d)\}/g

const cells = (s: string): number => Array.from(s).length

// The slot ids an addition uses, in order, each once: `['F1', 'P1']`.
export function slotIds(add: string): string[] {
  return [...new Set([...add.matchAll(SLOT)].map(m => `${m[1]}${m[2]}`))]
}

// Each slot put in from `values` (id → text); an id with no value stays as written.
export function fillAddition(add: string, values: ReadonlyMap<string, string>): string {
  return add.replace(SLOT, (whole, kind: string, n: string) => values.get(`${kind}${n}`) ?? whole)
}

// The line under the ghost, within `room` cells: `◆ → add · {why} · {stat}`
// (`◆ coach: → add · …` the first 10 times). Too wide, the stat goes first,
// then the why; the `→ add` part always stays.
export function lineUnder(o: { prefix: string; verb: string; why?: string; stat?: string; room: number }): string {
  const head = `${MARK}${o.prefix}${o.verb}`
  const why = o.why ? ` · ${o.why}` : ''
  const stat = o.stat ? ` · ${o.stat}` : ''
  for (const line of [head + why + stat, head + why, head]) if (cells(line) <= o.room) return line
  return head
}

// A line with no addition to take (fresh chat, the retry fallback): `◆ ` and
// the prefix first; null when it does not fit.
export function plainLine(text: string, prefix: string, room: number): string | null {
  const line = `${MARK}${prefix}${text}`
  return cells(line) <= room ? line : null
}
