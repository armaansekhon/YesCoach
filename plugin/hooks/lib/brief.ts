// What yescoach finds in the person's own history, for the story: the top weak
// spot (with the dearest prompt behind it and, when one exists, a prompt of the
// same kind of work that went well), the top strength, the usual fix-up rate.
// Every figure rests on gates: MIN_N prompts, MIN_EVENTS fix-ups, a GAP gap.
import { MIN_N, estimate, followedByFixup } from './stats'
import type { Kind, Turn } from './types'
import { words } from './words'

export const MIN_TURNS = 20
const DAY = 86_400_000
export const SHORT_CHARS = 30
export const LONG_CTX = 300_000
// A kind is a finding only on this many fix-ups, at this gap from the usual rate either way.
export const MIN_EVENTS = 5
export const GAP = 1.5
// An example says something: this many characters besides links.
const EXAMPLE_CHARS = 20
// A chat this short at send is a fresh one.
export const FRESH_CTX = 50_000

// One of the person's own prompts, as the report shows it: its words, what it
// cost, how full the chat was, its kind, and what came after it.
export type Example = { excerpt: string; tokens: number; ctx: number; kind: Kind; agents: number; ts: string; fixupAfter: boolean; interrupted: boolean }

// A weak spot, with what the story tells of it: its numbers, the dearest
// prompt behind it, and (when one exists) one of the same kind of work that
// went well. `reply`: the short reply typed most often, its words collapsed.
export type Top =
  | { type: 'longChat'; count: number; ratio: number; reply: string; allSame: boolean; costly: Example; contrast?: Example }
  | { type: 'kind'; kind: Kind; rate: number; usual: number; n: number; costly: Example; contrast?: Example }
  | { type: 'agents'; rate: number; other: number; n: number; costly: Example; contrast?: Example }

export type Strength = { kind: Kind; rate: number; usual: number }

// What the story says of the person's chats; null under MIN_TURNS prompts.
// `days`: the days the history spans, first prompt to last.
export type Facts = {
  prompts: number
  days: number
  fixupRate: number
  top: Top | null
  strength: Strength | null
}

type Weak = { effect: number; top: Top }
type Strong = { effect: number; strength: Strength }

const count = (turns: Turn[], hit: (t: Turn) => boolean): number => turns.filter(hit).length
const rate = (turns: Turn[], hit: (t: Turn) => boolean): number => count(turns, hit) / turns.length
// How far apart two rates are, on 0..1 whatever their size; nothing to compare is 0.
const spread = (a: number, b: number): number => (Math.max(a, b) > 0 ? Math.abs(a - b) / Math.max(a, b) : 0)
// The typical tokens of `turns` (the middle one); 0 under MIN_N.
export const median = (turns: Turn[]): number => estimate(turns.map(t => t.tokens))?.median ?? 0
const example = (t: Turn, followed: (t: Turn) => boolean): Example => ({
  excerpt: t.excerpt, tokens: t.tokens, ctx: t.ctxAtSend, kind: t.kind, agents: t.agents, ts: t.ts, fixupAfter: followed(t), interrupted: t.interrupted,
})
export const says = (t: Turn): boolean => words(t.excerpt).length >= EXAMPLE_CHARS
// A prompt that says what it wants: names a file or a path, or what done is.
export const SAYS_WHAT = /\.\w{1,5}\b|\/\w|\bdone\b|\bshould\b|\bso that\b|\buntil\b|\bmust\b/i

// The clearest costly case: the dearest of `pool` with an excerpt (else of `all`).
function costly(pool: Turn[], all: Turn[]): Turn | undefined {
  const pick = (ts: Turn[]) => ts.filter(t => t.excerpt).sort((a, b) => b.tokens - a.tokens)[0]
  return pick(pool) ?? pick(all)
}

// One that went well, from `pool`: says something, not stopped, no fix-up
// after; one that says what it wants first; the median by tokens.
function wentWell(pool: Turn[], followed: (t: Turn) => boolean): Example | undefined {
  const good = pool.filter(t => !t.fixup && !followed(t) && !t.interrupted && says(t))
  const clear = good.filter(t => SAYS_WHAT.test(t.excerpt))
  const from = clear.length ? clear : good
  const mid = [...from].sort((a, b) => a.tokens - b.tokens)[Math.floor(from.length / 2)]
  return mid ? example(mid, followed) : undefined
}

// A turn counts against its kind when the next turn of its session was a fix-up.
function followedSet(turns: Turn[]): Set<string> {
  const bySession = new Map<string, Turn[]>()
  for (const t of turns) { const k = t.sessionId; const l = bySession.get(k); if (l) l.push(t); else bySession.set(k, [t]) }
  return new Set(turns.filter(t => followedByFixup(t, bySession.get(t.sessionId)!)).map(t => t.id))
}

// One kind of work against the usual fix-up rate. `verdict`: `few` under
// MIN_N prompts or MIN_EVENTS fix-ups (nothing can be said), else `better` or
// `worse` past the GAP either way, else `usual`.
export type KindRow = { kind: Kind; ts: Turn[]; n: number; events: number; rate: number; verdict: 'few' | 'better' | 'worse' | 'usual' }

export function kindRows(turns: Turn[], followed: (t: Turn) => boolean): KindRow[] {
  const overall = rate(turns, followed)
  const kinds = new Map<Kind, Turn[]>()
  for (const t of turns) { const k = t.kind; const l = kinds.get(k); if (l) l.push(t); else kinds.set(k, [t]) }
  return [...kinds].map(([kind, ts]) => {
    const events = count(ts, followed)
    const r = rate(ts, followed)
    // A kind counts on enough prompts and fix-ups, and a clear gap from the usual rate.
    const verdict = ts.length < MIN_N || events < MIN_EVENTS ? 'few' : overall >= GAP * r ? 'better' : r >= GAP * overall ? 'worse' : 'usual'
    return { kind, ts, n: ts.length, events, rate: r, verdict }
  })
}

function kindFindings(turns: Turn[], followed: (t: Turn) => boolean): { strong: Strong[]; weak: Weak[] } {
  const overall = rate(turns, followed)
  const rows = kindRows(turns, followed)
  const strong = rows
    .filter(k => k.verdict === 'better')
    .map(k => ({ effect: spread(k.rate, overall), strength: { kind: k.kind, rate: k.rate, usual: overall } }))
  const weak = rows
    .filter(k => k.verdict === 'worse')
    .flatMap(k => {
      const dear = costly(k.ts.filter(followed), k.ts)
      if (!dear) return []
      const top: Top = { type: 'kind', kind: k.kind, rate: k.rate, usual: overall, n: k.n, costly: example(dear, followed), contrast: wentWell(k.ts, followed) }
      return [{ effect: spread(k.rate, overall), top }]
    })
  return { strong, weak }
}

// A short reply sent into a long chat.
export const isShortInLong = (t: Turn): boolean => t.promptChars < SHORT_CHARS && t.ctxAtSend > LONG_CTX

// Short replies sent into a long chat, and what they cost against the rest.
function shortInLongChat(turns: Turn[], followed: (t: Turn) => boolean): Weak[] {
  const short = turns.filter(isShortInLong)
  const rest = turns.filter(t => !isShortInLong(t))
  if (short.length < MIN_N || rest.length < MIN_N) return []
  const ratio = median(short) / median(rest)
  if (!(ratio > 1)) return []
  const times = ratio >= 10 ? Math.round(ratio) : Math.round(ratio * 10) / 10
  const dear = costly(short, short)
  if (!dear) return []
  // The reply typed most often among them (`continue`), its words collapsed.
  const said = new Map<string, number>()
  for (const t of short) {
    const key = words(t.excerpt).toLowerCase()
    if (key) said.set(key, (said.get(key) ?? 0) + 1)
  }
  const [reply = 'continue', most = 0] = [...said].sort((a, b) => b[1] - a[1])[0] ?? []
  // What went well: the same kind of work, in a fresh chat.
  const fresh = turns.filter(t => t.kind === dear.kind && t.ctxAtSend < FRESH_CTX)
  const top: Top = { type: 'longChat', count: short.length, ratio: times, reply, allSame: most === short.length, costly: example(dear, followed), contrast: wentWell(fresh, followed) }
  return [{ effect: 1 - 1 / ratio, top }]
}

// Prompts where Claude started helper agents and the person stopped it, against the others.
function agentsInterrupted(turns: Turn[], followed: (t: Turn) => boolean): Weak[] {
  const withAgents = turns.filter(t => t.agents > 0)
  const rest = turns.filter(t => t.agents === 0)
  if (withAgents.length < MIN_N || rest.length < MIN_N) return []
  const stopped = withAgents.filter(t => t.interrupted)
  const r = stopped.length / withAgents.length
  const other = rate(rest, t => t.interrupted)
  if (!(r > other)) return []
  const dear = costly(stopped, withAgents)
  if (!dear) return []
  // What went well: another big job with helper agents, not stopped.
  const top: Top = { type: 'agents', rate: r, other, n: withAgents.length, costly: example(dear, followed), contrast: wentWell(withAgents, followed) }
  return [{ effect: spread(r, other), top }]
}

const byEffect = <T extends { effect: number }>(xs: T[]): T[] => [...xs].sort((a, b) => b.effect - a.effect)

// The turns oldest first, and whether a fix-up came right after each.
export function ordered(turns: Turn[]): { sorted: Turn[]; followed: (t: Turn) => boolean } {
  const sorted = [...turns].sort((a, b) => Date.parse(a.ts) - Date.parse(b.ts))
  const ids = followedSet(sorted)
  return { sorted, followed: (t: Turn) => ids.has(t.id) }
}

// Every weak spot and strength that passes its gates, the strongest first.
export function findings(turns: Turn[]): { weak: Top[]; strong: Strength[]; fixupRate: number } {
  const { sorted, followed } = ordered(turns)
  const kinds = kindFindings(sorted, followed)
  return {
    weak: byEffect([...kinds.weak, ...shortInLongChat(sorted, followed), ...agentsInterrupted(sorted, followed)]).map(w => w.top),
    strong: byEffect(kinds.strong).map(s => s.strength),
    fixupRate: rate(sorted, followed),
  }
}

// The days a history spans, first prompt to last, counting both.
export function spanDays(turns: Turn[]): number {
  if (!turns.length) return 0
  const times = turns.map(t => Date.parse(t.ts))
  return Math.floor((Math.max(...times) - Math.min(...times)) / DAY) + 1
}

// What the story tells: the top weak spot and the top strength.
export function buildFacts(turns: Turn[]): Facts | null {
  if (turns.length < MIN_TURNS) return null
  const f = findings(turns)
  return { prompts: turns.length, days: spanDays(turns), fixupRate: f.fixupRate, top: f.weak[0] ?? null, strength: f.strong[0] ?? null }
}
