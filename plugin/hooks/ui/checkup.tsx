// Plan 4b: the check-up, the engine side. Facts gathered on this computer
// (small files and the store; no model call), once a local day at session
// start and on /coach checkup. Green: a dot in the page footer. Amber: a line
// on the page. Red: one toast, once per new red problem, naming /coach checkup.
import type { CommandRunResult, EngineInterface } from 'claude-code'
import { checkRows, checkupText, selfTest, statusOf, type CheckFacts } from '../lib/checkup'
import { parseDayFile } from '../lib/days'
import type { HintRow } from '../lib/hints/learn'
import { dirs, staleChats } from '../lib/ingest'
import { dayOf, filePort } from '../lib/ledger'
import type { CheckStatus, Profile } from '../lib/profile'
import { scrub } from '../lib/scrub'
import { readProfile, writeProfile } from './brain'
import { NO_REPORT } from './brief'
import { refreshNotebook, type Notebook } from './notebook'

const DAY = 86_400_000

type Cfg = { scope: 'all' | 'repo'; liveHints: boolean; holdBack: boolean; dailyCalls: number }
let cfg: Cfg = { scope: 'all', liveHints: true, holdBack: true, dailyCalls: 150 }
export function configureCheckup(c: Cfg): void {
  cfg = c
}

// Each finished turn: whether its score found its message row (per day).
export async function countRow($: EngineInterface, found: boolean): Promise<void> {
  const today = dayOf(await $.clock.now())
  const v = (await $.store.get('scoreRows').catch(() => undefined)) as { day?: string; found?: number; missing?: number } | undefined
  const cur = v && v.day === today ? { day: today, found: v.found ?? 0, missing: v.missing ?? 0 } : { day: today, found: 0, missing: 0 }
  if (found) cur.found++
  else cur.missing++
  await $.store.set('scoreRows', cur).catch(() => undefined)
}

async function storeBytes($: EngineInterface): Promise<number> {
  let n = 0
  for (const k of await $.store.keys().catch(() => [] as string[])) n += k.length + JSON.stringify((await $.store.get(k).catch(() => null)) ?? null).length
  return n
}

export async function gatherFacts($: EngineInterface, nb: Notebook, retentionDays: number): Promise<CheckFacts> {
  const now = await $.clock.now()
  const today = dayOf(now)
  const midnight = new Date(`${today}T00:00:00`).getTime()
  const keptSince = now - retentionDays * DAY
  const { data } = await dirs($)
  const listed = await $.fs.list(data).catch(() => [] as { name: string; size: number }[])
  const get = async <T,>(k: string): Promise<T | undefined> => (await $.store.get(k).catch(() => undefined)) as T | undefined
  const rows = ((await get<HintRow[]>('hintLog')) ?? []).filter(r => r && typeof r.ts === 'number')
  const prompts = nb.lines.filter(l => !l.live && !l.backfill)
  // Lines of closed days only: today's turns may not be read in yet.
  const closed = prompts.filter(l => l.at < midnight)
  const linked = new Set(nb.joined.values())
  const hintDay = await get<{ day?: string; calls?: number }>('hintDay')
  const sr = await get<{ day?: string; found?: number; missing?: number }>('scoreRows')
  const srRecent = sr && sr.day !== undefined && sr.day >= dayOf(now - DAY)
  // Each closed day still fully kept: its stored card must count its turns.
  const counts = new Map<string, number>()
  for (const t of nb.turns) {
    const d = dayOf(Date.parse(t.ts))
    if (d < today && new Date(`${d}T00:00:00`).getTime() >= keptSince) counts.set(d, (counts.get(d) ?? 0) + 1)
  }
  const stored: Record<string, { asks: number; fixups: number }> = {}
  for (const y of new Set([...counts.keys()].map(d => d.slice(0, 4)))) {
    const f = await filePort($).read(`${data}/days-${y}.json`).catch(() => null)
    Object.assign(stored, parseDayFile(f?.text ?? '')?.days ?? {})
  }
  const cardsOff = [...counts].filter(([d, n]) => !stored[d] || stored[d]!.asks + stored[d]!.fixups !== n).map(([d]) => d).sort()
  const cwd = await $.session.cwd().catch(() => '')
  return {
    now,
    ...(nb.turns.length ? { newestTurnAt: Math.max(...nb.turns.map(t => Date.parse(t.ts))) } : {}),
    staleChats: await staleChats($, { scope: cfg.scope, cwd, retentionDays }, DAY).catch(() => 0),
    storeBytes: await storeBytes($),
    turnFileBytes: listed.filter(e => /^turns-\d{4}-\d{2}\.jsonl$/.test(e.name)).map(e => e.size),
    // A repo-scoped read keeps other projects' prompts out: they never link.
    promptLines: cfg.scope === 'all' ? closed.filter(l => l.at >= keptSince).length : 0,
    linkedLines: cfg.scope === 'all' ? closed.filter(l => l.at >= keptSince && linked.has(l)).length : 0,
    hintsOn: cfg.liveHints && (await get<boolean>('hintsOff')) !== true,
    typed3d: prompts.filter(l => l.at >= now - 3 * DAY).length,
    shown3d: rows.filter(r => r.shown && r.ts >= now - 3 * DAY).length,
    callsToday: hintDay?.day === today ? hintDay.calls ?? 0 : 0,
    callCap: cfg.dailyCalls,
    shown7d: rows.filter(r => r.shown && r.ts >= now - 7 * DAY).length,
    held7d: rows.filter(r => r.heldBack && r.ts >= now - 7 * DAY).length,
    holdBackOn: cfg.holdBack,
    rowsFound: srRecent ? sr!.found ?? 0 : 0,
    rowsMissing: srRecent ? sr!.missing ?? 0 : 0,
    cardsOff,
    longExcerpts: nb.turns.filter(t => Array.from(t.excerpt).length > 160).length,
    secrets: nb.turns.filter(t => scrub(t.excerpt) !== t.excerpt).length,
    selfTest: selfTest(),
  }
}

// Once a local day: the status kept in the profile; a red problem not told
// yet → one toast. Answers the profile as it now stands. Never throws.
export async function dailyCheckup($: EngineInterface, nb: Notebook, profile: Profile, retentionDays: number): Promise<Profile> {
  try {
    const today = dayOf(await $.clock.now())
    if ((await $.store.get('checkupDay').catch(() => undefined)) === today) return profile
    const status = statusOf(checkRows(await gatherFacts($, nb, retentionDays)), today)
    const p = { ...profile, checkup: status }
    await writeProfile($, p)
    await $.store.set('checkupDay', today)
    await tellOnce($, status)
    return p
  } catch (err) {
    $.ui.log(`yescoach check-up failed: ${err}`, { to: 'debug' })
    return profile
  }
}

async function tellOnce($: EngineInterface, s: CheckStatus): Promise<void> {
  const red = s.problems.filter(p => p.status === 'red')
  const key = red.map(p => p.id).sort().join(',')
  const told = await $.store.get('checkupToasted').catch(() => undefined)
  if ((told ?? '') === key) return
  await $.store.set('checkupToasted', key)
  if (red.length) await $.ui.toast(`yescoach check-up: ${red[0]!.say} · /coach checkup`)
}

// /coach checkup: every check, run now.
export async function coachCheckup($: EngineInterface, retentionDays: number): Promise<CommandRunResult> {
  if ((await $.store.get('firstRunDone').catch(() => undefined)) !== true) return { text: NO_REPORT, isTextDisplayOnly: true }
  const nb = await refreshNotebook($, retentionDays)
  const rows = checkRows(await gatherFacts($, nb, retentionDays))
  const profile = await readProfile($)
  if (profile) await writeProfile($, { ...profile, checkup: statusOf(rows, dayOf(await $.clock.now())) })
  return { text: checkupText(rows), isTextDisplayOnly: true }
}

