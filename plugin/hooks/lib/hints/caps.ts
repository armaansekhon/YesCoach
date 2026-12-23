// Live refine v3 §2.4 (v2 §2.5): the caps. Every call that went out counts:
// answered, failed and timed out ones toward the session and the day, one cut
// by typing toward the session (the provider may have thought already). Pure:
// the wiring keeps the counts and hands them in.
import type { ModelUsage } from 'claude-code'

export type CallCaps = {
  sessionCalls: number
  // The local day the day's counts are for (`2026-12-17`).
  day: string
  dayCalls: number
  dayTokens: number
  // Failed calls in a row; the time a pause ends; pauses so far.
  failStreak: number
  pausedUntil: number
  pauses: number
  // The engine refused the model (blocked, not allowed): off for the session.
  refused: boolean
  // A plan window reached 85%: held until every window is under 80%.
  planHeld: boolean
}

// §2.4: `test` for the author while trying it (no gap, nothing held back,
// higher call caps), `normal` as shipped.
export type Profile = 'test' | 'normal'
export type Limits = {
  sessionCalls: number
  dailyCalls: number
  dailyTokens: number
  // Shown suggestions a session (accepted ones do not count).
  sessionShown: number
  // The gap after ignored suggestions applies.
  adaptiveGap: boolean
  // A kind ignored 5 times in a row is quiet this many days.
  quietDays: number
  // The held-back group is on.
  holdBack: boolean
}
export function limitsFor(profile: Profile, dailyCalls: number): Limits {
  if (profile === 'test') return { sessionCalls: 300, dailyCalls: 300, dailyTokens: 300_000, sessionShown: Infinity, adaptiveGap: false, quietDays: 1, holdBack: false }
  // Hint audit 2026-12-18: no adaptive gap as shipped. It made the drafts
  // after an ignored hint blank (or, with the free line, generic only, which
  // was then ignored and muted). The anti-nag that stays: one hint a draft,
  // no repeat, a kind quiet after 5 ignored in a row, 15 said-no a session.
  // Live run 2026-12-18: the 1-in-10 comparison group hid good suggestions
  // and read as broken; off as shipped (the code stays for a later study).
  return { sessionCalls: 40, dailyCalls, dailyTokens: 200_000, sessionShown: 15, adaptiveGap: false, quietDays: 14, holdBack: false }
}
const PLAN_STOP = 85
const PLAN_RESUME = 80
const FAILS = 3
const PAUSE_MS = 10 * 60_000
const MAX_PAUSES = 3

export const freshCaps = (): CallCaps => ({ sessionCalls: 0, day: '', dayCalls: 0, dayTokens: 0, failStreak: 0, pausedUntil: 0, pauses: 0, refused: false, planHeld: false })

// The local day of a time, as the day's counts are keyed.
export function dayOf(ms: number): string {
  const d = new Date(ms)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

export type CallBlock = 'refused' | 'failures' | 'session-calls' | 'day-calls' | 'day-tokens' | 'plan-window'

// Why no call may go now, or null. Reading the plan windows also settles the
// hold: pass the result's `planHeld` back into the counts.
export function callBlock(c: CallCaps, now: number, today: string, windows: readonly { kind?: string; percentUsed: number }[], lim: Pick<Limits, 'sessionCalls' | 'dailyCalls' | 'dailyTokens'>): CallBlock | null {
  if (c.refused) return 'refused'
  if (c.pauses >= MAX_PAUSES || now < c.pausedUntil) return 'failures'
  if (c.sessionCalls >= lim.sessionCalls) return 'session-calls'
  const sameDay = c.day === today
  if (sameDay && c.dayCalls >= lim.dailyCalls) return 'day-calls'
  if (sameDay && c.dayTokens >= lim.dailyTokens) return 'day-tokens'
  const top = Math.max(0, ...windows.map(w => w.percentUsed))
  if (top >= PLAN_STOP || (c.planHeld && top >= PLAN_RESUME)) return 'plan-window'
  return null
}

// Whether the plan hold stands after reading the windows.
export const planHeldAfter = (c: CallCaps, windows: readonly { kind?: string; percentUsed: number }[]): boolean => {
  const top = Math.max(0, ...windows.map(w => w.percentUsed))
  return top >= PLAN_STOP || (c.planHeld && top >= PLAN_RESUME)
}

export type CallOutcome = 'answered' | 'failed' | 'timeout' | 'aborted' | 'refused'

// What a call spent, as the day's token cap counts it: cached reads at a
// tenth (what they cost), everything else in full.
export const costOf = (u: ModelUsage): number => u.input_tokens + u.cache_creation_input_tokens + Math.round(u.cache_read_input_tokens / 10) + u.output_tokens

// The counts after a call: answered, failed and timed-out calls count toward
// the session and the day (with what they spent); a call cut by typing
// counts toward the session only; 3 failures or timeouts in a row pause 10
// minutes (the third pause lasts the session); a refused model ends the
// session's calls.
export function afterCall(c: CallCaps, outcome: CallOutcome, tokens: number, now: number, today: string): CallCaps {
  const day = c.day === today ? c : { ...c, day: today, dayCalls: 0, dayTokens: 0 }
  if (outcome === 'refused') return { ...day, refused: true }
  if (outcome === 'aborted') return { ...day, sessionCalls: day.sessionCalls + 1, dayTokens: day.dayTokens + tokens }
  const spent = { ...day, sessionCalls: day.sessionCalls + 1, dayCalls: day.dayCalls + 1, dayTokens: day.dayTokens + tokens }
  if (outcome === 'answered') return { ...spent, failStreak: 0 }
  const failStreak = day.failStreak + 1
  if (failStreak < FAILS) return { ...spent, failStreak }
  return { ...spent, failStreak: 0, pauses: day.pauses + 1, pausedUntil: now + PAUSE_MS }
}

// What the session did with its suggestions: shown and not accepted, sent
// prompts since the last one shown, the gap now asked for, and whether this
// draft already shows one (accepted ones free the draft for another).
export type ShowState = { shownOpen: number; sentSinceShown: number; gap: number; draftShown: boolean }
export type ShowBlock = 'one-per-draft' | 'gap' | 'session-shown'
export const MAX_GAP = 3

// §2.4: one a draft; the adaptive gap (the error carry-over is urgent and
// exempt); the session's cap. The test profile has no gap and no cap.
export function showBlock(s: ShowState, kind: string, lim: Pick<Limits, 'sessionShown' | 'adaptiveGap'>): ShowBlock | null {
  if (s.draftShown) return 'one-per-draft'
  if (s.shownOpen >= lim.sessionShown) return 'session-shown'
  if (lim.adaptiveGap && kind !== 'error' && s.sentSinceShown < s.gap) return 'gap'
  return null
}

// The gap after what the person did with the last suggestion: 0 after an
// accept (taken with → or typed out), one more sent prompt after each ignore, up to 3.
export function nextGap(gap: number, outcome: string): number {
  if (outcome === 'accepted' || outcome === 'typed') return 0
  if (outcome === 'ignored' || outcome === 'dismissed') return Math.min(MAX_GAP, gap + 1)
  return gap
}
