// 5a: FACTS for /coach start — numbers worked out on this machine from the
// stored turns, and up to 7 of the person's own prompts as stored (already
// scrubbed, ≤ 160 chars). The model only writes words around these; every
// number it writes must be one of them (lib/start-script validates).
// A fact there is too little data for is null: its beat is skipped, never filled.
import { ITEMS, usedOn, type ItemId } from './ladder'
import type { Profile } from './profile'
import { followedByFixup, nextTurn, score } from './stats'
import { similarity } from './turns'
import type { Kind, Turn } from './types'

const DAY = 86_400_000
const LONG = 150_000
const SHORT = 40
const PASTE = 4_000
const CODE: readonly Kind[] = ['ui', 'bugfix', 'feature']
const MULTI = /\b(and also|also|plus)\b|\bn add\b/i
// A repeat counts as checking by hand only when it asks about a state ("is the build green?"), never a bare "ok".
const CHECK = /\b(green|pass(ing|ed)?|done|status|ready|finish(ed)?|deploy(ed)?|build|ci|tests?|check(ed)?|working|running)\b/i

export type ExampleKind = 'vague' | 'multi' | 'short_in_long' | 'repeat' | 'paste' | 'good_file' | 'long_chat'
export type Example = { id: string; kind: ExampleKind; text: string; msg_index?: number; chat_tokens?: number; pages?: number; times?: number; tokens?: number }
export type StartFacts = {
  period_days: number; chats: number; prompts: number; prompts_per_day: number; tokens: number; pages: number; tokens_per_page: 500
  waste: { tokens: number; pct: number; rereads: number; ask_agains: number; pastes: number } | null
  longest_chat: { messages: number } | null
  short_in_long: { count: number } | null
  prompt_cost: { fresh: number; long: number; x: number } | null
  file_refs: { reask_with_pct: number; reask_without_pct: number } | null
  task_cost: { vague: number; clear: number } | null
  multi_ask: { count: number; followups: number; followups_single: number } | null
  pastes: { count: number; avg_tokens: number } | null
  build_checks: number
  big_changes_no_plan: number
  used: string[]
  never: string[]
  product: { hints_on: boolean; guards_on: boolean; trigger: string; sample: { stars: number; cheaper_pct: number } | null }
  examples: Example[]
}

const median = (xs: readonly number[]): number => {
  const s = [...xs].sort((a, b) => a - b)
  const m = Math.floor(s.length / 2)
  return s.length % 2 ? s[m]! : Math.round((s[m - 1]! + s[m]!) / 2)
}
const pct = (k: number, n: number): number => Math.round((100 * k) / n)
const at = (t: Turn): number => Date.parse(t.ts)
const pasteTokens = (t: Turn): number => Math.round(t.promptChars / 4)
// The prompt itself names a file (@path or a file name) — not a file Claude went on to edit.
const WEB = /\bhttps?:\/\/\S+|\b[\w-]+(\.[\w-]+)*\.(com|org|net|io|dev|ai|app|co|in)\b\S*/gi
export const namesFile = (t: Turn): boolean => /@[\w./-]+|\b[\w-]+\.(tsx?|jsx?|py|md|json|go|rs|java|kt|swift|css|scss|html|sql|ya?ml|sh|rb|php|c|cpp|h)\b/i.test(t.excerpt.replace(WEB, ' '))
const hasPlan = (t: Turn): boolean => (t.tools ?? []).includes('ExitPlanMode') || (t.marks ?? []).includes('plan')

// Each session's turns, in time order.
function bySession(turns: readonly Turn[]): Map<string, Turn[]> {
  const m = new Map<string, Turn[]>()
  for (const t of [...turns].sort((a, b) => at(a) - at(b))) { const l = m.get(t.sessionId); if (l) l.push(t); else m.set(t.sessionId, [t]) }
  return m
}

// How many fix-ups came right after an ask, in a row.
function fixupsAfter(t: Turn, all: Turn[]): number {
  let n = 0
  let cur = nextTurn(t, all)
  while (cur?.fixup) {
    n++
    cur = nextTurn(cur, all)
  }
  return n
}

// Short asks that repeat an earlier short ask of the same chat (≥ 0.7 alike),
// grouped under the first one.
function repeats(sessions: Map<string, Turn[]>): { first: Turn; times: number }[] {
  const out: { first: Turn; times: number }[] = []
  for (const list of sessions.values()) {
    const groups: { first: Turn; times: number }[] = []
    for (const t of list) {
      if (t.promptChars >= 60 || t.excerpt.trim().length < 10 || !CHECK.test(t.excerpt)) continue
      const g = groups.find(x => similarity(x.first.excerpt, t.excerpt) >= 0.7)
      if (g) g.times++
      else groups.push({ first: t, times: 1 })
    }
    out.push(...groups.filter(g => g.times > 1))
  }
  return out
}

const top = (xs: readonly Turn[], by: (t: Turn) => number): Turn | undefined => xs.reduce<Turn | undefined>((b, t) => (!b || by(t) > by(b) ? t : b), undefined)

export function startFacts(turns: readonly Turn[], _profile: Profile | null, on: { hints: boolean; guards: boolean; trigger: string }, now: number): StartFacts {
  const all = [...turns].sort((a, b) => at(a) - at(b))
  const sessions = bySession(all)
  const prompts = all.length
  const tokens = all.reduce((s, t) => s + t.tokens, 0)
  const period_days = prompts ? Math.floor((at(all[prompts - 1]!) - at(all[0]!)) / DAY) + 1 : 0
  const asks = all.filter(t => !t.fixup)

  const fresh = [...sessions.values()].flatMap(l => l.slice(0, 3)).map(t => t.ctxAtSend)
  const long = all.filter(t => t.ctxAtSend >= LONG)
  const prompt_cost = fresh.length >= 5 && long.length >= 5 && median(fresh) > 0
    ? { fresh: median(fresh), long: median(long.map(t => t.ctxAtSend)), x: Math.round(median(long.map(t => t.ctxAtSend)) / median(fresh)) }
    : null
  const sil = long.filter(t => t.promptChars < SHORT)
  const rereads = prompt_cost ? sil.reduce((s, t) => s + Math.max(0, t.ctxAtSend - prompt_cost.fresh), 0) : 0
  const fixups = all.filter(t => t.fixup)
  const ask_agains = fixups.reduce((s, t) => s + t.tokens, 0)
  const pasted = all.filter(t => t.promptChars > PASTE)
  const pasteSum = pasted.reduce((s, t) => s + pasteTokens(t), 0)
  const wasteSum = rereads + ask_agains + pasteSum

  const withFiles = asks.filter(namesFile)
  const without = asks.filter(t => !namesFile(t))
  const rate = (xs: Turn[]) => pct(xs.filter(t => followedByFixup(t, all)).length, xs.length)
  const vague = asks.filter(t => CODE.includes(t.kind) && t.promptChars < 60 && !namesFile(t))
  const clear = asks.filter(t => CODE.includes(t.kind) && t.promptChars >= 60 && namesFile(t))
  const multi = asks.filter(t => MULTI.test(t.excerpt))
  const single = asks.filter(t => !MULTI.test(t.excerpt))
  const mean1 = (xs: Turn[]) => Math.round((10 * xs.reduce((s, t) => s + fixupsAfter(t, all), 0)) / xs.length) / 10
  const reps = repeats(sessions)
  const longest = [...sessions.values()].reduce((m, l) => Math.max(m, l.length), 0)

  const usedIds = (Object.keys(ITEMS) as ItemId[]).filter(id => usedOn(id, all).size > 0)
  const used = usedIds.map(id => ITEMS[id].name)
  const never = (Object.keys(ITEMS) as ItemId[]).filter(id => ITEMS[id].seen && !usedIds.includes(id) && ITEMS[id].level >= 2).map(id => ITEMS[id].name)
  const last = all[prompts - 1]
  const s = last ? score(last, all) : null

  // Examples: the costliest of each kind, never the same prompt twice.
  const taken = new Set<string>()
  const examples: Example[] = []
  const add = (kind: ExampleKind, t: Turn | undefined, more: Partial<Example> = {}) => {
    if (!t || taken.has(t.excerpt) || !t.excerpt.trim()) return
    taken.add(t.excerpt)
    examples.push({ id: `e${examples.length + 1}`, kind, text: t.excerpt, ...more })
  }
  const indexIn = (t: Turn) => (sessions.get(t.sessionId) ?? []).indexOf(t) + 1
  const silTop = top(sil, t => t.ctxAtSend)
  if (silTop) add('short_in_long', silTop, { msg_index: indexIn(silTop), chat_tokens: silTop.ctxAtSend, pages: Math.round(silTop.ctxAtSend / 500) })
  const rep = reps.reduce<{ first: Turn; times: number } | undefined>((b, r) => (!b || r.times > b.times ? r : b), undefined)
  if (rep) add('repeat', rep.first, { times: rep.times })
  const pasteTop = top(pasted, t => t.promptChars)
  if (pasteTop) add('paste', pasteTop, { tokens: pasteTokens(pasteTop) })
  // The general kinds last: a prompt that is a clear case of a specific habit shows as that.
  add('multi', top(multi, t => t.tokens))
  add('vague', top(vague, t => t.tokens))
  add('good_file', withFiles.find(t => !followedByFixup(t, all)))
  const longChat = [...sessions.values()].find(l => l.length === longest && longest >= 20)
  const lateAsk = longChat ? [...longChat].reverse().find(t => t.promptChars >= SHORT && !t.fixup) : undefined
  if (lateAsk) add('long_chat', lateAsk, { msg_index: indexIn(lateAsk) })

  return {
    period_days, chats: sessions.size, prompts, prompts_per_day: period_days ? Math.round(prompts / period_days) : 0,
    tokens, pages: Math.round(tokens / 500), tokens_per_page: 500,
    waste: tokens > 0 && wasteSum > 0 ? { tokens: wasteSum, pct: pct(wasteSum, tokens), rereads, ask_agains, pastes: pasteSum } : null,
    longest_chat: longest > 0 ? { messages: longest } : null,
    short_in_long: sil.length ? { count: sil.length } : null,
    prompt_cost,
    file_refs: withFiles.length >= 20 && without.length >= 20 ? { reask_with_pct: rate(withFiles), reask_without_pct: rate(without) } : null,
    task_cost: vague.length >= 8 && clear.length >= 8 ? { vague: median(vague.map(t => t.tokens)), clear: median(clear.map(t => t.tokens)) } : null,
    multi_ask: multi.length >= 3 && single.length > 0 ? { count: multi.length, followups: mean1(multi), followups_single: mean1(single) } : null,
    pastes: pasted.length ? { count: pasted.length, avg_tokens: Math.round(pasteSum / pasted.length) } : null,
    build_checks: reps.reduce((s, r) => s + r.times - 1, 0),
    big_changes_no_plan: all.filter(t => t.toolCalls >= 20 && CODE.includes(t.kind) && !hasPlan(t)).length,
    used, never,
    product: { hints_on: on.hints, guards_on: on.guards, trigger: on.trigger, sample: s ? { stars: s.stars, cheaper_pct: s.cheaperThanPct } : null },
    examples,
  }
}

// Every number in FACTS (any depth), and the counting words 0–12.
// `counting` false: the FACTS numbers alone (a % or a × must be one of them).
export function allowedNumbers(f: StartFacts, counting = true): Set<number> {
  const out = new Set<number>(counting ? Array.from({ length: 13 }, (_, i) => i) : [])
  const walk = (v: unknown): void => {
    if (typeof v === 'number' && Number.isFinite(v)) out.add(v)
    else if (Array.isArray(v)) v.forEach(walk)
    else if (v && typeof v === 'object') Object.values(v).forEach(walk)
  }
  walk(f)
  return out
}
