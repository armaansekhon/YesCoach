// Which playbook idea, if any, to show — and only where the person's own
// history shows it matters to them (author's rules, 2026-12-17):
//  1. their data must show the problem; with too little data (< MIN_N) an
//     idea shows only where this draft or turn itself shows the trigger, with
//     no personal numbers; with enough data showing no problem, never;
//  2. ranked by what costs them most;
//  3. an idea they muted (👎) stays quiet.
// No model call: plain rules over the draft, the turn and the history.
import { ideaOf } from './playbook'
import type { Idea } from './playbook'
import { MIN_N, nextTurn } from './stats'
import type { Kind, Turn } from './types'
import { oneIn } from './words'

export type TriggerId =
  | 'done-when' | 'name-files' | 'fresh-chat' | 'compact' | 'setup-heavy' | 'screenshot-ui' | 'run-tests'
  | 'rewind' | 'subagents-search' | 'plan-mode' | 'background' | 'choose-model' | 'subagent-model'

export type Signal = {
  draft?: string
  predictedKind?: Kind
  turn?: { steps: number; setupShare?: number; kind?: Kind; toolCalls?: number; agents?: number }
  fill?: number
  ctxAtSend?: number
}
export type Shown = { idea: Idea; personal?: string }

// A finish line in the person's words: English, Hinglish, Hindi.
export const FINISH = /\b(done when|done means|until|make sure|so that|expected|should (now )?(work|show|pass|look)|jab tak|ho ja(ye|e)|\w+na chahiye)\b/i
// Hindi script has no \b: whole phrases only ("जब तक", "…ना चाहिए", "हो जाए").
export const FINISH_HI = /(जब तक|ना चाहिए|हो जाए)/
export const hasFinishLine = (s: string): boolean => FINISH.test(s) || FINISH_HI.test(s)

// A file named without @ (an @path or a path's tail is already pointed at).
const FILE = /(^|[^@\w/.])[\w.-]+\.(tsx?|jsx?|py|md|json|css|scss|html|swift|kt|java|go|rs|rb|php|ya?ml)\b/i

const LONG_CHAT = 300_000
const SHORT = 30

type Candidate = { trigger: TriggerId; weight: number; personal?: string }

// Of the asks that had a next turn, how often a fix-up followed.
export function fixupRate(turns: Turn[], history: Turn[]): { n: number; rate: number } {
  const had = turns.filter(t => nextTurn(t, history) !== undefined)
  return { n: had.length, rate: had.length ? had.filter(t => nextTurn(t, history)!.fixup).length / had.length : 0 }
}

// The person's own gap between two groups; null = enough data and no gap
// (never show); undefined = too little data (show from the signal alone).
function gap(worse: Turn[], better: Turn[], history: Turn[], say: (w: string, b: string) => string): Candidate | null | undefined {
  const w = fixupRate(worse, history)
  const b = fixupRate(better, history)
  if (w.n < MIN_N || b.n < MIN_N) return undefined
  if (!(w.rate > 0) || w.rate < 1.5 * b.rate) return null
  return { trigger: 'done-when', weight: (w.rate - b.rate) * w.n, personal: say(oneIn(w.rate), oneIn(b.rate)) }
}

const asks = (history: Turn[]) => history.filter(t => !t.fixup)

function candidates(surface: 'review' | 'why', s: Signal, history: Turn[]): Candidate[] {
  const out: Candidate[] = []
  const add = (c: Candidate | null | undefined, trigger: TriggerId, fallback = 1) => {
    if (c === null) return
    out.push(c ? { ...c, trigger } : { trigger, weight: fallback })
  }
  if (surface === 'review' && s.draft !== undefined) {
    const d = s.draft
    if (!hasFinishLine(d)) {
      const mine = asks(history).filter(t => t.excerpt)
      add(gap(mine.filter(t => !hasFinishLine(t.excerpt)), mine.filter(t => hasFinishLine(t.excerpt)), history,
        (w, b) => `For you: asks without a finish line needed a fix-up ${w} times (vs ${b} with one).`), 'done-when', 2)
    }
    if (FILE.test(d)) add(undefined, 'name-files')
    const long = (s.fill ?? 0) >= 50 || (s.ctxAtSend ?? 0) > LONG_CHAT
    if (long && d.length < SHORT) add(undefined, 'fresh-chat', 3)
    if (s.predictedKind === 'ui' || s.predictedKind === 'bugfix') {
      const kind = s.predictedKind
      const mine = asks(history)
      add(gap(mine.filter(t => t.kind === kind), mine.filter(t => t.kind !== kind), history,
        (w, b) => `For you: ${kind === 'ui' ? 'UI changes' : 'bug fixes'} needed a fix-up ${w} times (vs ${b} for other asks).`) ?? null,
        kind === 'ui' ? 'screenshot-ui' : 'run-tests')
    }
  }
  if (surface === 'why' && s.turn) {
    if ((s.fill ?? 0) >= 70) add(undefined, 'compact', 3)
    else if ((s.fill ?? 0) >= 50) add(undefined, 'fresh-chat', 3)
    if ((s.turn.setupShare ?? 0) >= 0.5) add(undefined, 'setup-heavy', 2)
    if (s.turn.kind === 'research' && (s.turn.toolCalls ?? 0) >= 15 && (s.turn.agents ?? 0) === 0) add(undefined, 'subagents-search', 2)
  }
  return out
}

function pick(cands: Candidate[], muted: readonly string[]): Shown | null {
  const best = cands
    .map(c => ({ c, idea: ideaOf(c.trigger) }))
    .filter((x): x is { c: Candidate; idea: Idea } => x.idea !== undefined && !muted.includes(x.idea.id) && !muted.includes(x.c.trigger))
    .sort((a, b) => b.c.weight - a.c.weight)[0]
  return best ? { idea: best.idea, ...(best.c.personal ? { personal: best.c.personal } : {}) } : null
}

export function ideaFor(surface: 'review' | 'why', signal: Signal, history: Turn[], muted: readonly string[]): Shown | null {
  return pick(candidates(surface, signal, history), muted)
}

// A feature the person never used that fits their work (seen in the tools
// their turns ran). Nothing where history carries no tool lists yet.
export function newToYou(history: Turn[], muted: readonly string[]): Shown | null {
  const known = history.filter(t => t.tools !== undefined)
  if (known.length === 0) return null
  const used = new Set(known.flatMap(t => t.tools ?? []))
  const cands: Candidate[] = []
  const big = known.filter(t => t.files.length >= 4)
  if (!used.has('ExitPlanMode') && big.length >= MIN_N)
    cands.push({ trigger: 'plan-mode', weight: big.length, personal: `You made ${big.length} big changes (4+ files) without plan mode.` })
  const tests = known.filter(t => t.tools!.includes('Bash:test'))
  if (!used.has('Bash:bg') && tests.length >= MIN_N)
    cands.push({ trigger: 'background', weight: tests.length * 0.8, personal: `You ran tests ${tests.length} times and waited for them each time.` })
  const wide = known.filter(t => t.kind === 'research' && t.toolCalls >= 15 && t.agents === 0)
  if (!used.has('Agent') && !used.has('Task') && wide.length >= MIN_N)
    cands.push({ trigger: 'subagents-search', weight: wide.length * 0.6, personal: `You searched through many files ${wide.length} times in your main chat.` })
  return pick(cands, muted)
}
