// The coach's own line, twice a day at most and by chance: only after Claude finished, with
// the box empty and no other coach message up. It leaves after 20 seconds or
// as soon as they type; nothing opens by itself.
import { atom, read, update } from 'claude-code'
import type { EngineInterface, Next, RenderInput, Timer } from 'claude-code'
import type { LessonOffer } from '../../types'
import { attempt } from '../lib/compat'
import { FIRST_AFTER_MS, mayOffer, parseOffer, SHOWS_MS } from '../lib/offer'
import { inApp } from '../lib/typed'
import { dayOf } from '../lib/ledger'
import { isVague, pickQuip, quip, quipLang, quipsFor, type QuipKind, type QuipLang, type Said } from '../lib/quips'
import { CLEAR_REF, type HintRow } from '../lib/hints/learn'
import { isGoAhead } from '../lib/hints/text'
import { loadTurns } from '../lib/ingest'
import { readProfile } from './brain'
import { hasRoom, isApp } from './card'
import { openPanel } from './panel'
import { todayPick } from './picks'
import { isOn, settings } from './settings'
import { isSlotFree } from './slot'

const offer = atom({ plugin: 'yescoach', key: 'offer' } as const, null as LessonOffer)
const KEY = 'lessonOffer'
const SETTLE_MS = 1500
let startedAt = 0
let timer: Timer | undefined
let up = false
export function offerFrom(now: number): void {
  startedAt = now
}

let kind: QuipKind | null = null
const SAID = 'quipSaid'
const saidOf = (v: unknown): Said => {
  const o = v && typeof v === 'object' ? (v as Partial<Said>) : {}
  return { day: typeof o.day === 'string' ? o.day : '', kinds: Array.isArray(o.kinds) ? o.kinds.filter((x): x is string => typeof x === 'string') : [] }
}
// For tests: how lucky the moment is, 0 to 1 (low: he speaks).
let luck = (): number => Math.random()
export function setLuck(f: () => number): void {
  luck = f
}

// After a turn ended: `text` is the prompt it answered, `ok` whether it went well.
export async function offerLine($: EngineInterface, retentionDays: number, o: { tries?: number; text?: string; ok?: boolean } = {}): Promise<void> {
  if (!(await inApp($)) || !(await isOn($, 'coach'))) return
  const now = await $.clock.now()
  if ((await $.store.get('quietDay')) === dayOf(now)) return
  $.clock.after(SETTLE_MS, () => { void showLine($, retentionDays, o).catch(err => $.ui.log(`yescoach line: ${err}`, { to: 'debug' })) })
}

async function showLine($: EngineInterface, retentionDays: number, o: { tries?: number; text?: string; ok?: boolean }): Promise<void> {
  const box = await attempt(() => $.prompt.read())
  const info = await attempt(() => $.session.info())
  if (!box || box.text.trim() !== '' || info?.state?.status === 'busy' || !(await isSlotFree($))) return
  const now = await $.clock.now()
  const today = dayOf(now)
  const said = saidOf(await $.store.get(SAID).catch(() => undefined))
  const started = (await $.store.get('firstRunDone')) === true
  const often = (await settings($)).often
  const log = parseOffer(await $.store.get(KEY).catch(() => undefined))
  const well = o.ok !== false
  const all = started ? await loadTurns($, 14).catch(() => []) : []
  const turns = all.filter(t => dayOf(Date.parse(t.ts)) === today)
  const before = all.filter(t => dayOf(Date.parse(t.ts)) !== today).reduce((m, t) => Math.max(m, Date.parse(t.ts)), 0)
  const skills = started ? (await readProfile($).catch(() => null))?.skills : undefined
  const rows = await $.store.get('hintLog').catch(() => undefined)
  const last = (Array.isArray(rows) ? (rows as HintRow[]) : []).filter(r => r.shown && r.ref === CLEAR_REF && r.outcome !== undefined && r.outcome !== 'cleared' && dayOf(r.ts) === today).slice(-3)
  const usage = await attempt(() => $.session.usage())
  const at = new Date(now)
  const text = o.text ?? ''
  const kinds = quipsFor({
    started, tries: o.tries ?? 1, hour: at.getHours(), weekday: at.getDay(), asks: turns.filter(t => !t.fixup).length, redos: turns.filter(t => t.fixup).length,
    newHabit: !!skills && Object.values(skills).some(s => s.habitAt === today && !s.before),
    lesson: well && now - startedAt >= FIRST_AFTER_MS && (await isOn($, 'lessons')) && mayOffer(log, now, often),
    lines: text.split('\n').length, ok: isGoAhead(text), vague: isVague(text), fill: usage?.context.percent ?? 0,
    // The first prompt after days away.
    awayDays: before > 0 && turns.length <= 1 ? Math.floor((now - before) / 86_400_000) : 0,
    skipped: last.length === 3 && last.every(r => r.outcome === 'ignored' || r.outcome === 'dismissed') ? 3 : 0, used: last.length === 3 && last.every(r => r.outcome === 'accepted' || r.outcome === 'typed') ? 3 : 0,
  })
  // After a turn that went wrong only the third try is worth a word.
  const k = pickQuip(well ? kinds : kinds.filter(x => x === 'third' || x === 'first'), said, today, often === 'quiet', luck())
  if (!k) return
  const minutes = k === 'lesson' ? (await todayPick($, retentionDays, false)).pick.move.study.minutes : undefined
  // Marked first, as ignored: opening it takes that back.
  if (k === 'lesson') await $.store.set(KEY, { at: now, ignored: log.ignored + 1 })
  await $.store.set(SAID, { day: today, kinds: [...(said.day === today ? said.kinds : []), k] })
  await say($, k, quipLang(text, all.slice(-20).map(t => t.excerpt), luck()), { ...(minutes ? { minutes } : {}), lines: text.split('\n').length, hour: at.getHours() })
}
const LATELY = 'quipLines'
async function say($: EngineInterface, k: QuipKind, lang: QuipLang, o: { minutes?: number; lines?: number; hour?: number } = {}): Promise<void> {
  // Not one he said lately.
  const kept = await $.store.get(LATELY).catch(() => undefined)
  const lately = Array.isArray(kept) ? kept.filter((x): x is string => typeof x === 'string') : []
  const { id, line } = quip(k, lang, lately, luck(), o)
  await $.store.set(LATELY, [...lately.filter(x => x !== id), id].slice(-60))
  timer?.cancel()
  kind = k
  up = true
  await update($, offer, (): LessonOffer => ({ line }))
  timer = $.clock.after(SHOWS_MS, () => { void closeOffer($).catch(() => undefined) })
}

export async function closeOffer($: EngineInterface): Promise<void> {
  if (!up) return
  up = false
  timer?.cancel()
  await update($, offer, (): LessonOffer => null)
}

// A click on the coach: his line leads to the lesson, else what is going on now.
// The first click opens the panel. Quick ones after it are pokes: they never open
// it again, and the third in a row always gets an answer.
let clicks: number[] = []
const POKES = 3
const QUICK_MS = 2500
const READ_MS = 5000
let pokedAt = 0
export async function openFromCoach($: EngineInterface, retentionDays: number): Promise<void> {
  const now = await $.clock.now()
  const quick = clicks.length > 0 && now - clicks[clicks.length - 1]! < QUICK_MS
  clicks = quick ? [...clicks, now] : [now]
  if (quick) {
    // His last answer stays up long enough to be read.
    if (clicks.length < POKES || (up && kind === 'poke' && now - pokedAt < READ_MS)) return
    clicks = [now]
    pokedAt = now
    const recent = (await loadTurns($, 7).catch(() => [])).slice(-20).map(t => t.excerpt)
    return say($, 'poke', quipLang('', recent, luck()))
  }
  const lesson = up && kind === 'lesson'
  await closeOffer($)
  if (lesson) await $.store.set(KEY, { at: await $.clock.now(), ignored: 0 })
  await openPanel($, lesson ? 'learn' : 'now', retentionDays)
}

// Where he does not stand by the box, his line is a quiet button over it.
export async function drawOffer($: EngineInterface, e: RenderInput<'AbovePrompt'>, next: Next<'ui.render', RenderInput<'AbovePrompt'>>, retentionDays: number) {
  const cur = await read($, offer)
  if (!cur || e.props.hasSurvey || !isApp(e.surface) || hasRoom()) return next(e)
  const { Box, Button } = $.ui.resolve(e)
  return (
    <Box flexDirection="column">
      {await next(e)}
      <Box flexDirection="row" justifyContent="flex-end">
        <Button key="offer-open" label={cur.line} plain dimColor onPress={() => openFromCoach($, retentionDays)} />
      </Box>
    </Box>
  )
}
