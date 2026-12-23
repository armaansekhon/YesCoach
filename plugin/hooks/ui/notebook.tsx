// Plan 4a: the coach's notebook, the engine side. The ledger line of each
// prompt the person sent; the day cards and the daily page (lib/days.ts,
// lib/daily.ts) are built from it with their stored turns.
import type { CommandRunResult, EngineInterface } from 'claude-code'
import { buildReportPage } from '../lib/report-page'
import { usesMove } from '../lib/moves'
import type { DayRow } from '../lib/report-page'
import { buildStudyPage } from '../lib/study-page'
import { MOVES } from '../lib/moves-data'
import { todayPick } from './picks'
import { openPage } from '../lib/open'
import { NO_REPORT, whereIs } from './brief'
import type { CoachUse } from '../../types'
import { habitsIn } from '../lib/hints/teach'
import { appendLedger, dayOf, filePort, joinLedger, readLedger, textHash, type LedgerLine } from '../lib/ledger'
import { backfillLines, dayFileYears, isHelped, parseDayFile, refreshCards, yearText, type DayCard, type DayFile } from '../lib/days'
import type { HintRow } from '../lib/hints/learn'
import { dirs, loadTurns } from '../lib/ingest'
import type { Turn } from '../lib/types'
import { takeGuardChoice } from './guards'
import type { Submitted } from './hints'
import { takeReviewOutcome } from './review'
import { updateBrain } from './brain'
import { dailyCheckup } from './checkup'
import type { Profile } from '../lib/profile'

// One line for a prompt of the person's that went in: their own habits (the
// words they typed themselves) and the help it got. Never throws.
export async function noteSent($: EngineInterface, sid: string, text: string, submitted: Submitted | undefined, coach: CoachUse | undefined, sentMine: boolean): Promise<void> {
  const guard = await takeGuardChoice($, sid)
  const closed = await takeReviewOutcome($, sid)
  const review: LedgerLine['review'] = coach?.via ?? (sentMine && !guard ? 'mine' : closed)
  const own = submitted?.own ?? text
  const line: LedgerLine = {
    sid,
    at: await $.clock.now(),
    hash: textHash(text),
    habits: habitsIn(own),
    ...(submitted && submitted.taken.length ? { hint: submitted.taken } : {}),
    ...(review ? { review } : {}),
    ...(guard ? { guard } : {}),
  }
  await appendLedger($, line)
}

// ---- The day cards: rebuilt from turns, the ledger and the hint log.
export type Notebook = { today: DayCard; past: DayCard[]; turns: Turn[]; joined: Map<string, LedgerLine>; lines: LedgerLine[] }
const DAY = 86_400_000

const daysPath = (data: string, year: number): string => `${data}/days-${year}.json`

// Reads the years' card files, rebuilds the days still kept, writes back what
// changed (one retry on a version miss), and backfills the hint log once.
// Never throws: a failure leaves the cards as they were.
export async function refreshNotebook($: EngineInterface, retentionDays: number): Promise<Notebook> {
  const now = await $.clock.now()
  const keptSince = now - retentionDays * DAY
  const { data } = await dirs($)
  const port = filePort($)
  const turns = await loadTurns($, retentionDays).catch(() => [] as Turn[])
  const raw = await $.store.get('hintLog').catch(() => undefined)
  const rows = (Array.isArray(raw) ? raw : []) as HintRow[]
  let lines = await readLedger($, keptSince, now).catch(() => [] as LedgerLine[])
  if ((await $.store.get('ledgerBackfilled').catch(() => undefined)) !== true) {
    const add = backfillLines(rows, turns, joinLedger(turns, lines))
    let ok = true
    const wrote: LedgerLine[] = []
    for (const l of add) if (await appendLedger($, l)) wrote.push(l); else ok = false
    lines = [...lines, ...wrote]
    // 4b (M4): marked done only once every line is written; else tried again next start.
    if (ok) await $.store.set('ledgerBackfilled', true).catch(() => undefined)
  }
  const joined = joinLedger(turns, lines)
  // 4b: every year with a day file (the all-time tab), and those that may be written.
  const listed = await $.fs.list(data).then(es => es.map(e => e.name), () => [] as string[])
  const years = dayFileYears(listed, [new Date(keptSince).getFullYear(), new Date(now).getFullYear(), new Date(now - 28 * DAY).getFullYear()])
  // A read that failed or a file that will not parse: that year is left as it is (final review C1).
  const files = new Map<number, { file: DayFile | null; version: number; text: string }>()
  for (const y of years) {
    let f: { text: string; version: number } | null | undefined
    try { f = await port.read(daysPath(data, y)) } catch { f = undefined }
    files.set(y, f === undefined ? { file: null, version: 0, text: '' } : { file: parseDayFile(f?.text ?? ''), version: f?.version ?? 0, text: f?.text ?? '' })
  }
  const stored: Record<string, DayCard> = {}
  for (const { file } of files.values()) if (file) Object.assign(stored, file.days)
  const { cards, today } = refreshCards(stored, turns, joined, rows, now, keptSince)
  for (const [y, f] of files) {
    const text = yearText(f.file, cards, y)
    if (text === null || text === f.text) continue
    const path = daysPath(data, y)
    const ok = await port.write(path, text, f.version).catch(() => false)
    if (!ok) {
      // Another session wrote first: its cards and ours are built from the same data.
      const again = await port.read(path).catch(() => null)
      await port.write(path, text, again?.version).catch(err => $.ui.log(`yescoach day cards not written: ${err}`, { to: 'debug' }))
    }
  }
  const past = Object.values(cards).sort((a, b) => a.day.localeCompare(b.day))
  return { today, past, turns, joined, lines }
}

// ---- The daily page: written at session start (after the history read),
// at session end and on /coach today | week | report.
export async function writeDaily($: EngineInterface, retentionDays: number): Promise<{ day: string; week: string; month: string; nb: Notebook; profile: Profile | null }> {
  const nb = await refreshNotebook($, retentionDays)
  // 4b: the brain learns from the day cards' data, before the pages are drawn.
  const brain = await updateBrain($, nb, retentionDays)
  // 4b: the check-up, once a local day (quiet unless something is wrong).
  const profile = brain ? await dailyCheckup($, nb, brain, retentionDays) : brain
  const now = await $.clock.now()
  // 5b: the report: one row per day (numbers only), today's pick (logged as shown only when opened), the study page.
  const { pick, tomorrow } = await todayPick($, retentionDays, false)
  const page = (open: 'day' | 'week' | 'month') => buildReportPage({ days: dayRows([...nb.past, nb.today], nb.turns), today: dayOf(now), open, ladder: profile?.ladder?.items ?? {}, names: Object.fromEntries(MOVES.map(m => [m.id, m.name])), pick: pick.move, why: pick.why, ...(tomorrow ? { tomorrow: tomorrow.move } : {}), studyHref: 'study.html' })
  const dir = (await dirs($)).data
  const day = `${dir}/today.html`
  const week = `${dir}/week.html`
  const month = `${dir}/month.html`
  await writeIfChanged($, day, page('day'))
  await writeIfChanged($, week, page('week'))
  await writeIfChanged($, month, page('month'))
  await writeIfChanged($, `${dir}/study.html`, buildStudyPage(MOVES, pick.move.id))
  return { day, week, month, nb, profile }
}

export async function coachToday($: EngineInterface, retentionDays: number, tab: 'day' | 'week' | 'month'): Promise<CommandRunResult> {
  if ((await $.store.get('firstRunDone').catch(() => undefined)) !== true) return { text: NO_REPORT, isTextDisplayOnly: true }
  let paths: { day: string; week: string; month: string }
  try {
    paths = await writeDaily($, retentionDays)
  } catch (err) {
    $.ui.log(`yescoach daily page failed: ${err}`, { to: 'debug' })
    return { text: 'yescoach: the daily page could not be written just now — try again in a moment.', isTextDisplayOnly: true }
  }
  const path = paths[tab]
  // Opening it shows today's pick: logged as shown (once a day).
  await todayPick($, retentionDays).catch(err => $.ui.log(`yescoach pick log failed: ${err}`, { to: 'debug' }))
  const opened = await openPage($, path)
  const where = await whereIs($, path, opened)
  return { text: `Your ${tab}: ${where} (${opened ? 'opening it now' : 'open it in your browser'})`, isTextDisplayOnly: true }
}

// At the first session of a local day: one quiet line about yesterday, when
// yesterday had 3+ asks and today is not a quiet day. Never twice a day.
export async function recapOnce($: EngineInterface, retentionDays: number, nb?: Notebook): Promise<void> {
  const now = await $.clock.now()
  const today = dayOf(now)
  if ((await $.store.get('recapDay').catch(() => undefined)) === today) return
  if ((await $.store.get('quietDay').catch(() => undefined)) === today) return
  const book = nb ?? (await refreshNotebook($, retentionDays))
  const y = book.past.find(c => c.day === dayOf(now - DAY))
  if (!y || y.asks < 3) return
  await $.store.set('recapDay', today)
  const before = book.past.filter(c => c.day < y.day && c.day >= dayOf(now - 29 * DAY) && c.asks >= 3)
  const usual = before.length >= 3 ? before.map(c => c.firstTry / c.asks).sort((a, b) => a - b)[Math.floor(before.length / 2)]! : null
  await $.ui.toast(recapLine(y.firstTry, y.asks, usual, y.helped.hint + y.helped.review + y.helped.guard))
}

// The recap: yesterday and the usual said the same way, "N of M" (UX review).
export function recapLine(firstTry: number, asks: number, usualRate: number | null, helped: number): string {
  const usual = usualRate !== null ? ` (usually about ${Math.round(usualRate * asks)} of ${asks})` : ''
  return [`Yesterday Claude got ${firstTry} of ${asks} prompts right the first time${usual}`, ...(helped ? [`the coach helped ${helped} ${helped === 1 ? 'time' : 'times'}`] : []), '/coach today to see more'].join(' · ')
}

// Session start, after the history read: only once /coach start has run.
export async function afterRead($: EngineInterface, retentionDays: number, isInteractive = true): Promise<void> {
  // Final review I5: a headless run (claude -p) has no one to show it to.
  if (!isInteractive) return
  if ((await $.store.get('firstRunDone').catch(() => undefined)) !== true) return
  const { nb } = await writeDaily($, retentionDays)
  await recapOnce($, retentionDays, nb)
}

// One row per day for the report: counts only, and the library ids used that day (first use marked).
export function dayRows(cards: readonly DayCard[], turns: readonly Turn[]): DayRow[] {
  const byDay = new Map<string, Turn[]>()
  for (const t of turns) { const l = byDay.get(dayOf(Date.parse(t.ts))); if (l) l.push(t); else byDay.set(dayOf(Date.parse(t.ts)), [t]) }
  const seen = new Set<string>()
  return [...cards].filter(c => c.asks || c.fixups).sort((a, b) => a.day.localeCompare(b.day)).map(c => {
    const used = MOVES.filter(m => m.track === 'feature' && usesMove(m, byDay.get(c.day) ?? [])).map(m => m.id)
    const firsts = used.filter(id => !seen.has(id))
    used.forEach(id => seen.add(id))
    return { d: c.day, asks: c.asks, first: c.asks ? c.firstTry : null, help: c.helped.hint + c.helped.review + c.helped.guard, ac: Math.round(c.afterCache), fx: c.fixups, fxc: c.fixupCosts.length ? Math.round(c.fixupCosts.reduce((s, x) => s + x, 0) / c.fixupCosts.length) : 0, used, firsts }
  })
}

// A page whose text is the same as on disk is not written again.
async function writeIfChanged($: EngineInterface, path: string, text: string): Promise<void> {
  const cur = await $.fs.read(path).catch(() => null)
  if (cur !== text) await $.fs.write(path, text)
}
