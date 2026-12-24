// Plan 3: guards. Before a prompt goes (prompt.submit) and while Claude works
// (tool.run, turn.step), free checks may show one band above the prompt with
// a number and a choice. The prompt is never lost: every failure sends it as
// typed, and every close puts it back in the box.
import { attempt } from '../lib/compat'
import { atom, read, update } from 'claude-code'
import { claimSlot } from './slot'
import { card, isApp } from './card'
import { isOn } from './settings'
import { cleanText } from '../lib/clean'
import type { EngineInterface, Next, RenderInput } from 'claude-code'
import { similarity } from '../lib/turns'
import { bigPaste, fullChat, repeatTry, SAME_AT, trimToError, wrongModel, type Band, type GuardId } from '../lib/guards/send'
import { check, newLive, noteCall, noteResult, stopStarter, type Live } from '../lib/guards/live'
import { limitsFor } from '../lib/guards/limits'
import { intentOf } from '../lib/hints/gate'
import { isGoAhead } from '../lib/hints/text'
import { predictKind, SMALL_CHAT } from '../lib/modeltip'
import { dirs } from '../lib/ingest'
import { similarPast } from '../lib/review'
import type { Turn } from '../lib/types'
import type { GuardHeld } from '../../types'
import { markSent, reviewOpen } from './review'
import { appendLedger } from '../lib/ledger'
import { brainFlagsOf } from '../lib/mutes'
import { isTipOpen } from './why'

export const GUARD_DROPPED = 'yescoach: one thing before this goes (it was not sent yet)'

type Held = NonNullable<GuardHeld>
const guard = atom({ plugin: 'yescoach', key: 'guard' } as const, null as GuardHeld)


// ---- Per session: the last prompts and when the last turn ended.
type Past = { text: string; tokens: number; failed: boolean }
const recent = new Map<string, Past[]>()
const lastDone = new Map<string, number>()
// A prompt the person chose to send anyway goes once, unchecked.
const passOnce = new Set<string>()
// The model for the next turn, when they chose it on the band.
let nextModel: string | undefined
// Final review I4: a chat-wide guard sent past once stays quiet in that chat.
const passedIn = new Map<string, Set<string>>()
const CHAT_WIDE = new Set(['full', 'cold', 'model'])
// 4a: the person's choice on a held band, for the ledger line of the prompt that goes next.
const choiceFor = new Map<string, { id: string; choice: string; at: number }>()
export async function takeGuardChoice($: EngineInterface, sid: string): Promise<{ id: string; choice: string } | undefined> {
  const c = choiceFor.get(sid)
  choiceFor.delete(sid)
  return c && (await $.clock.now()) - c.at <= 10 * 60_000 ? { id: c.id, choice: c.choice } : undefined
}
async function noteChoice($: EngineInterface, id: string, choice: string): Promise<void> {
  choiceFor.set(await $.session.id(), { id, choice, at: await $.clock.now() })
}
// Whether the turn that just ended had a failed run (read before its state goes).
let lastTurnFailed = false

// How many times in a row the same thing was asked (1: once).
export function guardTries(sid: string): number {
  const list = recent.get(sid) ?? []
  const last = list[list.length - 1]
  if (!last) return 0
  let n = 1
  for (let i = list.length - 2; i >= 0 && similarity(list[i]!.text, last.text) >= SAME_AT; i--) n++
  return n
}
// Whether a command failed in the turn that just ended (before guardTurnDone takes it).
export const turnFailed = (): boolean => lastTurnFailed

export function guardTurnDone(sid: string, text: string, tokens: number, now: number, aborted = false): void {
  const list = recent.get(sid) ?? []
  recent.set(sid, [...list, { text, tokens, failed: aborted || lastTurnFailed }].slice(-3))
  lastTurnFailed = false
  lastDone.set(sid, now)
}

async function muted($: EngineInterface): Promise<Set<string>> {
  const v = await $.store.get('guardMutes').catch(() => undefined)
  return new Set(Array.isArray(v) ? (v as string[]) : [])
}
// 4b: the person's mutes and the guards the brain paused (checks only; the
// person's list is written from muted() alone).
async function quiet($: EngineInterface): Promise<Set<string>> {
  return new Set([...(await muted($)), ...(await brainFlagsOf($)).guards])
}
async function off($: EngineInterface): Promise<boolean> {
  return !(await isOn($, 'warnings'))
}
// 4c: whether guards are on (the walkthrough lists only what is on).
export async function guardsOn($: EngineInterface): Promise<boolean> {
  return !(await off($))
}
function dbg($: EngineInterface, msg: string): void {
  $.ui.log(`yescoach:guard ${msg}`, { to: 'debug' })
}

// ---- Before send. Returns a drop reason when a band now holds the prompt.
export async function guardBeforeSend($: EngineInterface, text: string, hasRefs: boolean, history: Promise<Turn[]>, attachments = 0): Promise<string | null> {
  try {
    if (passOnce.delete(text)) return null
    // Final review C1: an image can't come back from the box, so a prompt with one is never held.
    if (attachments > 0) return null
    if (await off($)) return null
    const cur = await read($, guard)
    // Final review I1: a held band the person sent past is stale: it goes.
    if (cur?.when === 'send') await update($, guard, () => null)
    else if (cur !== null) return null
    if ((await reviewOpen($)) || (await isTipOpen($))) return null
    const sid = await $.session.id()
    const now = await $.clock.now()
    const usage = await $.session.usage().catch(() => null)
    const fill = usage?.context.percent
    const contextTokens = usage?.context.tokens
    const words = text.trim().split(/\s+/).length
    const followUp = isGoAhead(text) || intentOf(text) === 'follow-up'
    const last = lastDone.get(sid)
    const mutes = await quiet($)
    const lines = text.split('\n').length
    const typedPart = text.length > 4000 ? text.slice(0, 400) : text
    const model = (await $.session.model().catch(() => '')) ?? ''
    const hist = await history
    const kind = predictKind(similarPast(text, hist, 12))
    const candidates: (() => Band | null)[] = [
      () => bigPaste({ lines, chars: text.length }),
      () => fullChat({ ...(fill !== undefined ? { fill } : {}), ...(contextTokens !== undefined ? { contextTokens } : {}), followUp, ...(last !== undefined ? { idleMs: now - last } : {}) }),
      () => repeatTry({ typed: typedPart, recent: recent.get(sid) ?? [] }),
      // Only in a fresh or small chat: Sonnet can't reuse Opus's cache.
      () => (contextTokens !== undefined && contextTokens <= SMALL_CHAT && words >= 2 ? wrongModel({ model, ...(kind ? { kind } : {}), history: hist }) : null),
    ]
    for (const make of candidates) {
      const band = make()
      if (!band || mutes.has(band.id) || passedIn.get(sid)?.has(band.id)) continue
      await claimSlot($, 'guard')
      await update($, guard, (): GuardHeld => ({ band, text, hasRefs, when: 'send' }))
      dbg($, `held: ${band.id}`)
      return GUARD_DROPPED
    }
    return null
  } catch (err) {
    dbg($, `check failed, sent as typed: ${err}`)
    return null
  }
}

// The model the person chose on the band, for this turn's steps only.
export function takeNextModel(): string | undefined {
  const m = nextModel
  nextModel = undefined
  return m
}

async function sendText($: EngineInterface, text: string, hasRefs: boolean, why: string): Promise<void> {
  text = cleanText(text)
  passOnce.add(text)
  if (hasRefs) {
    // @files and images only go from the box: put it back, they press Enter.
    await $.prompt.fill({ text, mode: 'replace' }).catch(() => undefined)
    return
  }
  markSent(text)
  const r = await $.prompt.submit({ text, asUser: true, consent: why }).catch(err => ({ drop: String(err) }))
  if ('drop' in r && r.drop) {
    passOnce.add(text)
    await $.prompt.fill({ text, mode: 'replace' }).catch(() => undefined)
  }
}

// The person's own words around a paste: its first 2 and last 2 lines (final review I2).
const nonEmpty = (text: string) => text.split('\n').filter(l => l.trim())
const head = (text: string) => nonEmpty(text).slice(0, 2).join('\n')
const rest = (text: string) => { const l = text.split('\n'); let left = 2; const at = l.findIndex(x => x.trim() !== '' && left-- === 0); return at < 0 ? '' : l.slice(at).join('\n') }
const tail = (text: string) => { const l = nonEmpty(text); return l.length > 4 ? l.slice(-2).join('\n') : '' }

// A short brief from this chat, for a fresh one: the last asks, plain.
function brief(sid: string): string {
  const asks = (recent.get(sid) ?? []).map(p => `- ${p.text.replace(/\s+/g, ' ').slice(0, 120)}`)
  return asks.length ? `Context from my last chat (my recent asks):\n${asks.join('\n')}\n\nNow:` : ''
}

async function choose($: EngineInterface, key: string): Promise<void> {
  const held = await read($, guard)
  if (!held) return
  await update($, guard, () => null)
  dbg($, `${held.band.id}: ${key}`)
  if (held.when === 'live') {
    await appendLedger($, { sid: await $.session.id(), at: await $.clock.now(), hash: '', habits: [], live: true, guard: { id: held.band.id, choice: key } })
    if (key === 'stop') {
      const s = liveState.get(held.turnId)
      await $.turn.abort({ turnId: held.turnId }).catch(() => undefined)
      if (s) await $.prompt.fill({ text: stopStarter(held.band, s), mode: 'replace' }).catch(() => undefined)
    }
    return
  }
  const { text, hasRefs } = held
  await noteChoice($, held.band.id, key)
  if (CHAT_WIDE.has(held.band.id) && key !== 'edit') {
    const sid = await $.session.id()
    passedIn.set(sid, (passedIn.get(sid) ?? new Set()).add(held.band.id))
  }
  try {
    switch (key) {
      case 'compact':
        // Not shortened: the prompt goes back in the box, never sent as if it were.
        if (!(await chatDo($, 'compact'))) return await handBack($, text, "Couldn't shorten this chat. Your prompt is back in the box.")
        return await sendText($, text, hasRefs, 'Pressed Compact first')
      case 'fresh': {
        const b = brief(await $.session.id())
        if (!(await chatDo($, 'clear'))) return await handBack($, text, "Couldn't start a fresh chat. Your prompt is back in the box.")
        passOnce.add(b ? `${b}\n${text}` : text)
        return void (await $.prompt.fill({ text: b ? `${b}\n${text}` : text, mode: 'replace' }))
      }
      case 'trim': {
        // Their own first lines go in front anyway: "why does this fail" is no error line.
        const t = trimToError(rest(text)) ?? trimToError(text)
        const end = tail(text)
        const out = t ? [head(text), t, end && !t.includes(end) ? end : ''].filter(Boolean).join('\n\n') : text
        passOnce.add(out)
        return void (await $.prompt.fill({ text: out, mode: 'replace' }))
      }
      case 'file': {
        // Security (audit M3): kept 7 days, then deleted at session start (prunePastes).
        const dir = `${(await dirs($)).data}/pastes`
        const path = `${dir}/paste-${await $.clock.now()}.txt`
        await $.fs.write(path, text)
        const out = [head(text), tail(text), `The full text is in ${path} — read only the parts you need.`].filter(Boolean).join('\n\n')
        passOnce.add(out)
        return void (await $.prompt.fill({ text: out, mode: 'replace' }))
      }
      case 'edit':
        return void (await $.prompt.fill({ text, mode: 'replace' }))
      case 'sonnet':
        nextModel = 'sonnet'
        return await sendText($, text, hasRefs, 'Pressed Use Sonnet for this')
      default:
        return await sendText($, text, hasRefs, 'Pressed Send anyway')
    }
  } catch (err) {
    // Never lost: back in the box.
    dbg($, `${key} failed: ${err}`)
    passOnce.add(text)
    await $.prompt.fill({ text, mode: 'replace' }).catch(() => undefined)
  }
}

// Close (and Esc): a held prompt goes back in the box; a live alarm is silenced.
// Shortens or clears the chat. In an app (Claude Desktop) the session is the
// host's, which refuses the direct call; the command does it there.
export async function chatDo($: EngineInterface, what: 'compact' | 'clear'): Promise<boolean> {
  try {
    if (what === 'compact') await $.session.compact({})
    else await $.session.load({})
    return true
  } catch (err) {
    dbg($, `${what}: ${err}; trying the command`)
  }
  try {
    await $.command.run({ command: what })
    return true
  } catch (err) {
    dbg($, `/${what} failed: ${err}`)
    return false
  }
}
async function handBack($: EngineInterface, text: string, say: string): Promise<void> {
  passOnce.add(text)
  await $.prompt.fill({ text, mode: 'replace' }).catch(() => undefined)
  await $.ui.log(`yescoach: ${say}`)
}

export async function closeGuard($: EngineInterface): Promise<boolean> {
  const held = await read($, guard)
  if (!held) return false
  await update($, guard, () => null)
  if (held.when === 'send') {
    await noteChoice($, held.band.id, 'close')
    // Final review I1: never over a draft the person is typing now.
    const box = await $.prompt.read().catch(() => null)
    if (!box || box.text.trim() === '' || box.text === held.text) {
      passOnce.add(held.text)
      await $.prompt.fill({ text: held.text, mode: 'replace' }).catch(() => undefined)
    }
  }
  return true
}

async function mute($: EngineInterface, id: GuardId): Promise<void> {
  const m = await muted($)
  m.add(id)
  await $.store.set('guardMutes', [...m]).catch(() => undefined)
  await choose($, 'send')
  await noteChoice($, id, 'mute')
}

// ---- While Claude works.
const liveState = new Map<string, Live>()
let liveHistory: Turn[] = []
let liveNamed: string[] = []

export function guardHistory(h: Turn[]): void { liveHistory = h }

export function guardTurnStart(turnId: string, text: string, history: Turn[]): void {
  liveState.clear()
  liveState.set(turnId, newLive())
  liveHistory = history
  liveNamed = (text.match(/@?[\w./-]+\.(?:tsx?|jsx?|py|md|json|css|swift|kt|go|rs|sql)\b|@[\w./-]+\/?/g) ?? []).map(n => n.replace(/^@/, ''))
}

export function guardTurnEnd($: EngineInterface, turnId: string): void {
  lastTurnFailed = (liveState.get(turnId)?.fails.size ?? 0) > 0
  liveState.delete(turnId)
  void update($, guard, cur => (cur?.when === 'live' && cur.turnId === turnId ? null : cur)).catch(() => undefined)
}

export function guardStepTokens(turnId: string, tokens: number): void {
  const s = liveState.get(turnId)
  if (s) s.tokens += tokens
}

export async function guardToolRun($: EngineInterface, name: string, input: unknown, run: () => Promise<{ isError?: boolean } & object>): Promise<unknown> {
  const turnId = [...liveState.keys()][0]
  const s = turnId ? liveState.get(turnId) : undefined
  if (s) noteCall(s, name, input)
  const r = await run()
  if (!s || !turnId) return r
  try {
    noteResult(s, name, input, 'isError' in r && r.isError === true)
    if (await off($)) return r
    const band = check(s, limitsFor(liveHistory), liveNamed)
    if (band && !(await quiet($)).has(band.id) && (await read($, guard)) === null) {
      s.done.add(band.id)
      await claimSlot($, 'guard')
      await update($, guard, (): GuardHeld => ({ band, turnId, when: 'live' }))
      dbg($, `alarm: ${band.id}`)
    }
  } catch (err) {
    dbg($, `live check failed: ${err}`)
  }
  return r
}

// In a card the first button is the main one: the choice that helps, sending as it is last.
const AS_IS = new Set(['send', 'continue', 'keep'])
export const helpFirst = <T extends { key: string }>(choices: readonly T[]): T[] => [...choices.filter(c => !AS_IS.has(c.key)), ...choices.filter(c => AS_IS.has(c.key))]

// ---- The band: the ?? box's look. A title, a line, the choices, Close.
export async function drawGuard($: EngineInterface, e: RenderInput<'AbovePrompt'>, next: Next<'ui.render', RenderInput<'AbovePrompt'>>) {
  if (e.props.hasSurvey) return next(e)
  const held = await read($, guard)
  if (!held || (await isTipOpen($))) return next(e)
  const { Box, Button, Text } = $.ui.resolve(e)
  const b = held.band
  const ours = isApp(e.surface) ? card($.ui.resolve(e), e.surface, {
    title: b.title,
    body: [b.detail ? <Text dimColor>{b.detail}</Text> : null],
    buttons: [
      ...helpFirst(b.choices).map((c, i) => <Button key={`guard-${c.key}`} label={c.label} {...(i === 0 ? { variant: 'primary' as const } : {})} onPress={() => choose($, c.key)} />),
      <Button key="guard-mute" label="Don't warn me about this" dimColor onPress={() => mute($, b.id)} />,
      <Button key="guard-close" label="Close" onPress={() => closeGuard($)} />,
    ],
  }) : (
    <Box flexDirection="column">
      <Text><Text bold color="text-accent">✦ </Text><Text bold>{b.title}</Text></Text>
      {b.detail ? <Text dimColor>{`  ${b.detail}`}</Text> : null}
      <Box flexDirection="row" flexWrap="wrap" columnGap={3} marginLeft={1}>
        {b.choices.map(c => <Button key={`guard-${c.key}`} label={c.label} onPress={() => choose($, c.key)} />)}
        <Button key="guard-mute" label="👎 Don't show this again" onPress={() => mute($, b.id)} />
        <Button key="guard-close" label="Close" onPress={() => closeGuard($)} />
      </Box>
    </Box>
  )
  const r = await next(e)
  return r ? <Box flexDirection="column">{r}{ours}</Box> : ours
}

// `/coach guards`, `/coach guards on|off`.
export async function coachGuards($: EngineInterface, arg: string): Promise<{ text: string; isTextDisplayOnly: true }> {
  if (arg === 'off' || arg === 'on') await $.store.set('guardsOff', arg === 'off').catch(() => undefined)
  if (arg === 'reset') await $.store.set('guardMutes', []).catch(() => undefined)
  const isOff = await off($)
  const m = [...(await muted($))]
  return { text: `Guards: ${isOff ? 'off · /coach guards on' : 'on · /coach guards off'}${m.length ? ` · hidden: ${m.join(', ')} (/coach guards reset)` : ''}`, isTextDisplayOnly: true }
}

// Security (audit M3): a paste saved by the guard (it may hold secrets) is kept
// 7 days, by the time in its name, then deleted. Only our own paste-<ms>.txt.
export async function prunePastes($: EngineInterface): Promise<void> {
  const dir = `${(await dirs($)).data}/pastes`
  const now = await $.clock.now()
  const list = await $.fs.list(dir).catch(() => [])
  for (const e of list) {
    const m = /^paste-(\d+)\.txt$/.exec(e.name)
    if (e.kind === 'file' && m && now - Number(m[1]) > 7 * 86_400_000) await attempt(() => $.fs.remove(`${dir}/${e.name}`))
  }
}
