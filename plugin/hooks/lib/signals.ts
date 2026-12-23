// 5b: the signals in a person's last 30 days that make a pro move or a
// principle right for them. Each is 0..1 (how strong); `general` is always
// 0.2 so an entry that fits anyone can still be picked. Read from stored
// turns only (excerpts, kinds, tools, marks), on this machine.
import { similarity } from './turns'
import type { Turn } from './types'

export const SIGNALS = [
  'fixup_chains', 'ui_work', 'bugfix_work', 'build_checks', 'long_chats', 'big_changes', 'no_plan_big', 'parallel_sessions',
  'repeated_asks', 'shell_heavy', 'test_runs', 'research_heavy', 'no_done_line', 'no_why', 'short_prompts', 'vague_refs',
  'many_corrections', 'pastes', 'git_pr', 'docs_work', 'general',
] as const
export type SignalId = (typeof SIGNALS)[number]

const DAY = 86_400_000
const LONG = 150_000
const CHECK = /\b(green|pass(ing|ed)?|status|ready|deploy(ed)?|build|ci|tests?|check(ed)?|working|running)\b/i
const DONE = /\b(done when|so that|until|should (now )?(be|show|pass|return|work)|expect(ed)?|must|make sure)\b/i
const WHY = /\b(so that|because|the goal|in order to|so i can|so we can|so users?|for (the|our|my) (users?|team|client))\b/i
const VAGUE = /^\s*(fix|do|make|change|update|check)?\s*(it|this|that)\b|\b(it|this|that) (again|too|as well)\b|same as before/i
const GIT = /\b(pr|pull request|merge|rebase|commit|branch)\b/i

const clamp = (v: number): number => Math.round(Math.max(0, Math.min(1, v)) * 100) / 100
const isBig = (t: Turn): boolean => t.toolCalls >= 20 || t.files.length >= 4
const hasPlan = (t: Turn): boolean => (t.tools ?? []).includes('ExitPlanMode') || (t.marks ?? []).includes('plan')
const isAsk = (t: Turn): boolean => !t.fixup

// One prompt that shows the signal (for "You wrote"); none for whole-history signals.
const SHOWS: Partial<Record<SignalId, (t: Turn) => boolean>> = {
  ui_work: t => t.kind === 'ui',
  bugfix_work: t => t.kind === 'bugfix',
  research_heavy: t => t.kind === 'research',
  docs_work: t => t.kind === 'docs',
  git_pr: t => t.kind === 'git' || GIT.test(t.excerpt),
  build_checks: t => t.promptChars < 60 && CHECK.test(t.excerpt),
  long_chats: t => t.ctxAtSend >= LONG,
  big_changes: isBig,
  no_plan_big: t => isBig(t) && !hasPlan(t),
  shell_heavy: t => (t.tools ?? []).some(x => x.startsWith('Bash')),
  test_runs: t => (t.tools ?? []).includes('Bash:test'),
  no_done_line: t => isAsk(t) && t.promptChars >= 15 && !DONE.test(t.excerpt),
  no_why: t => isAsk(t) && t.promptChars >= 15 && !WHY.test(t.excerpt),
  short_prompts: t => isAsk(t) && t.promptChars < 40,
  vague_refs: t => isAsk(t) && VAGUE.test(t.excerpt),
  pastes: t => t.promptChars > 4_000,
  many_corrections: t => t.fixup,
  fixup_chains: t => t.fixup,
}

// The longest run of fix-ups per session, counted when 3 or more.
function chains(bySession: Map<string, Turn[]>): number {
  let n = 0
  for (const list of bySession.values()) {
    let run = 0
    for (const t of list) {
      run = t.fixup ? run + 1 : 0
      if (run === 3) n++
    }
  }
  return n
}

// Days on which two chats ran at the same time.
function parallelDays(bySession: Map<string, Turn[]>): { days: number; workDays: number } {
  const spans = [...bySession.values()].map(l => ({ a: Date.parse(l[0]!.ts), b: Date.parse(l.at(-1)!.ts) }))
  const work = new Set<string>()
  const both = new Set<string>()
  for (const s of spans) work.add(new Date(s.a).toDateString())
  for (let i = 0; i < spans.length; i++)
    for (let j = i + 1; j < spans.length; j++)
      if (spans[i]!.a < spans[j]!.b && spans[j]!.a < spans[i]!.b) both.add(new Date(Math.max(spans[i]!.a, spans[j]!.a)).toDateString())
  return { days: both.size, workDays: work.size }
}

// Asks that repeat an ask from another chat (the newest 300 asks).
function repeatedAsks(asks: Turn[]): number {
  const recent = asks.slice(-300).filter(t => t.promptChars >= 20)
  let n = 0
  for (let i = 0; i < recent.length; i++)
    for (let j = 0; j < i; j++)
      if (recent[j]!.sessionId !== recent[i]!.sessionId && similarity(recent[i]!.excerpt, recent[j]!.excerpt) >= 0.6) { n++; break }
  return n
}

export function signalStrengths(turns: readonly Turn[], now: number): Record<SignalId, number> {
  const all = turns.filter(t => now - Date.parse(t.ts) < 30 * DAY && Date.parse(t.ts) <= now).sort((a, b) => Date.parse(a.ts) - Date.parse(b.ts))
  const asks = all.filter(isAsk)
  const bySession = new Map<string, Turn[]>()
  for (const t of all) { const l = bySession.get(t.sessionId); if (l) l.push(t); else bySession.set(t.sessionId, [t]) }
  const share = (id: SignalId, of: Turn[]) => (of.length ? of.filter(SHOWS[id]!).length / of.length : 0)
  const count = (id: SignalId) => all.filter(SHOWS[id]!).length
  const big = all.filter(isBig)
  const par = parallelDays(bySession)
  const out = {} as Record<SignalId, number>
  for (const id of SIGNALS) out[id] = 0
  if (all.length === 0) return { ...out, general: 0.2 }
  Object.assign(out, {
    ui_work: clamp(share('ui_work', asks) * 2),
    bugfix_work: clamp(share('bugfix_work', asks) * 2),
    research_heavy: clamp(share('research_heavy', asks) * 2),
    docs_work: clamp(share('docs_work', asks) * 2),
    git_pr: clamp(share('git_pr', asks) * 2),
    build_checks: clamp(count('build_checks') / 10),
    long_chats: clamp(share('long_chats', all) * 2),
    big_changes: clamp(share('big_changes', all) * 3),
    no_plan_big: big.length >= 3 ? clamp(big.filter(t => !hasPlan(t)).length / big.length) : 0,
    parallel_sessions: par.workDays ? clamp(par.days / par.workDays) : 0,
    repeated_asks: clamp(repeatedAsks(asks) / 10),
    shell_heavy: clamp(share('shell_heavy', all) * 1.5),
    test_runs: clamp(share('test_runs', all) * 2),
    no_done_line: clamp(share('no_done_line', asks.filter(t => t.promptChars >= 15))),
    no_why: clamp(share('no_why', asks.filter(t => t.promptChars >= 15))),
    short_prompts: clamp(share('short_prompts', asks)),
    vague_refs: clamp(share('vague_refs', asks) * 2),
    many_corrections: asks.length ? clamp((all.length - asks.length) / asks.length * 3) : 0,
    fixup_chains: clamp(chains(bySession) / 5),
    pastes: clamp(count('pastes') / 5),
    general: 0.2,
  })
  return out
}

// Words a person typed, not a paste or a code dump: short enough, mostly letters.
const typed = (s: string): boolean => {
  const x = s.trim()
  const letters = (x.match(/[\p{L}\s]/gu) ?? []).length
  return x.length > 0 && x.length <= 140 && letters / x.length >= 0.75
}

// The newest prompt of theirs that shows the signal, if it can be shown by one
// (a paste is never shown back as "you wrote").
export function matchExample(sig: SignalId, turns: readonly Turn[]): Turn | undefined {
  const shows = SHOWS[sig]
  if (!shows || sig === 'pastes') return undefined
  return [...turns].filter(t => shows(t) && typed(t.excerpt) && t.promptChars <= 4_000).sort((a, b) => Date.parse(b.ts) - Date.parse(a.ts))[0]
}

// Whether one prompt shows the signal (undefined: a whole-history signal).
export function showsSignal(sig: SignalId, t: Turn): boolean | undefined {
  return SHOWS[sig]?.(t)
}
