import { expect, mock, test } from 'claude-code/testing'
import type { Engine } from 'claude-code/testing'
import type { On, PromptOrigin, SessionContextBreakdown } from 'claude-code'
import { register } from './register'
import { faceFor, meterText } from './ui/meter'
import { fitScore, rowScore, scoreLine } from './ui/score'
import { promptRowId } from './lib/live'
import { ABOUT, HELP, HINT as FIRST_RUN_HINT } from './ui/brief'
import type { Turn } from './lib/types'

test('meterText fills round(pct/20) of 5 cells and rounds the percent', () => {
  expect(meterText(60)).toBe('▰▰▰▱▱ 60%')
  expect(meterText(0)).toBe('▱▱▱▱▱ 0%')
  expect(meterText(100)).toBe('▰▰▰▰▰ 100%')
  expect(meterText(59.6)).toBe('▰▰▰▱▱ 60%')
  expect(meterText(60, 'Context')).toBe('▰▰▰▱▱ Context 60%')
})

test('meterText: any fill that rounds to 1% or more shows one cell at least', () => {
  expect(meterText(6)).toBe('▰▱▱▱▱ 6%')
  expect(meterText(1)).toBe('▰▱▱▱▱ 1%')
  expect(meterText(0.4)).toBe('▱▱▱▱▱ 0%')
  expect(meterText(29)).toBe('▰▱▱▱▱ 29%')
  expect(meterText(30)).toBe('▰▰▱▱▱ 30%')
})

test('faceFor: calm under 70, tired from 70, alarmed when stuck', () => {
  expect(faceFor(10, false)).toBe('•ᴗ•')
  expect(faceFor(69, false)).toBe('•ᴗ•')
  expect(faceFor(70, false)).toBe('•_•')
  expect(faceFor(80, false)).toBe('•_•')
  expect(faceFor(10, true)).toBe('°□°')
})

test('scoreLine: dots and a comparison with your own similar prompts of that kind, in the tour\'s words; or tokens alone', () => {
  expect(scoreLine(null, 4_100_000, 'ui')).toBe('4.1M tokens')
  const s = { stars: 4, cheaperThanPct: 70, n: 12, fixupRate: 0.1 } as const
  expect(scoreLine(s, 4_100_000, 'ui')).toBe('●●●●○ 4.1M tokens · cheaper than 7 of your 10 similar UI prompts')
  expect(scoreLine({ ...s, cheaperThanPct: 74 }, 4_100_000, 'git')).toBe('●●●●○ 4.1M tokens · cheaper than 7 of your 10 similar git prompts')
  expect(scoreLine({ ...s, cheaperThanPct: 75 }, 4_100_000, 'docs')).toBe('●●●●○ 4.1M tokens · cheaper than 8 of your 10 similar docs prompts')
  // A score kept before kinds were kept says "similar prompts".
  expect(scoreLine(s, 4_100_000)).toBe('●●●●○ 4.1M tokens · cheaper than 7 of your 10 similar prompts')
  // The edges in words, not "0 in 10" or "10 in 10".
  expect(scoreLine({ ...s, cheaperThanPct: 4 }, 4_100_000, 'ui')).toBe('●●●●○ 4.1M tokens · cheaper than almost none of your similar UI prompts')
  expect(scoreLine({ ...s, cheaperThanPct: 5 }, 4_100_000, 'ui')).toBe('●●●●○ 4.1M tokens · cheaper than 1 of your 10 similar UI prompts')
  expect(scoreLine({ ...s, cheaperThanPct: 95 }, 4_100_000, 'ui')).toBe('●●●●○ 4.1M tokens · cheaper than 9 of your 10 similar UI prompts')
  expect(scoreLine({ ...s, cheaperThanPct: 96 }, 4_100_000, 'ui')).toBe('●●●●○ 4.1M tokens · cheaper than nearly all of your similar UI prompts')
})

test('rowScore: the after-cache tokens lead, the raw total in brackets; no kind words; the edges in words', () => {
  const s = { stars: 3, cheaperThanPct: 40, n: 28, fixupRate: 0 } as const
  expect(rowScore(s, 294_000, 66_840)).toBe('●●●○○ ≈67k tokens (294k before cache) · cheaper than 4 of 10')
  expect(rowScore({ ...s, cheaperThanPct: 4 }, 294_000, 66_840)).toBe('●●●○○ ≈67k tokens (294k before cache) · cheaper than almost none')
  expect(rowScore({ ...s, cheaperThanPct: 96 }, 294_000, 66_840)).toBe('●●●○○ ≈67k tokens (294k before cache) · cheaper than nearly all')
  expect(rowScore(null, 294_000, 66_840)).toBe('≈67k tokens (294k before cache)')
  // Cached re-reads a small share (after cache within 10% of the total): the tokens plain.
  expect(rowScore(s, 60_000, 55_000)).toBe('●●●○○ 60k tokens · cheaper than 4 of 10')
  expect(rowScore(s, 60_000, 53_999)).toBe('●●●○○ ≈54k tokens (60k before cache) · cheaper than 4 of 10')
  // A score kept before the after-cache figure was kept.
  expect(rowScore(s, 26_973)).toBe('●●●○○ 27k tokens · cheaper than 4 of 10')
  expect(rowScore(null, 26_973)).toBe('27k tokens')
})

test('fitScore: the hint goes first when the row is short, then the before-cache total, then the comparison; never wider than the room', () => {
  const s = { stars: 3, cheaperThanPct: 40, n: 28, fixupRate: 0 } as const
  const full = '●●●○○ ≈67k tokens (294k before cache) · cheaper than 4 of 10 · /coach why'
  const n = (x: string) => Array.from(x).length
  expect(fitScore(s, 294_000, 66_840, true)).toBe(full)
  expect(fitScore(s, 294_000, 66_840, true, n(full))).toBe(full)
  expect(fitScore(s, 294_000, 66_840, true, n(full) - 1)).toBe('●●●○○ ≈67k tokens (294k before cache) · cheaper than 4 of 10')
  expect(fitScore(s, 294_000, 66_840, true, 50)).toBe('●●●○○ ≈67k tokens · cheaper than 4 of 10')
  expect(fitScore(s, 294_000, 66_840, true, 30)).toBe('●●●○○ ≈67k tokens')
  expect(fitScore(s, 294_000, 66_840, true, 5)).toBe('●●●○○ ≈67k tokens')
  expect(fitScore(s, 294_000, 66_840, false, 200)).toBe('●●●○○ ≈67k tokens (294k before cache) · cheaper than 4 of 10')
  expect(fitScore(null, 294_000, 66_840, true, 30)).toBe('≈67k tokens')
})

test('the score line never says money words', () => {
  const s = { stars: 3, cheaperThanPct: 40, n: 28, fixupRate: 0 } as const
  expect(fitScore(s, 294_000, 66_840, true)).not.toMatch(/cost|paid|pay|\$/i)
})

test('promptRowId: among the rows after the turn began, the one user row that is the prompt', () => {
  const u = (uuid: string, text: string, extra: object = {}) => ({ role: 'user' as const, text, uuid, ...extra })
  // Context blocks after the prompt; a tool result and a reminder are not it.
  expect(promptRowId([u('new', 'fix the login bug\n<context>x</context>'), u('tr', 'fix the login bug', { toolResults: [{}] }), u('rem', 'a reminder')], 'fix the login bug')).toBe('new')
  // Exact first: a later row that merely starts with a short prompt is not it.
  expect(promptRowId([u('m', 'ok'), u('q', 'okay, and the tests too')], 'ok')).toBe('m')
  expect(promptRowId([u('q', 'okay, and the tests too')], 'ok')).toBeUndefined()
  // Two that qualify: not attached.
  expect(promptRowId([u('a', 'yes'), u('b', 'yes')], 'yes')).toBeUndefined()
  expect(promptRowId([u('a', 'yes\n<x/>'), u('b', 'yes\n<y/>')], 'yes')).toBeUndefined()
  expect(promptRowId([u('a', 'something else')], 'fix the login bug')).toBeUndefined()
  expect(promptRowId([u('a', '  ')], '  ')).toBeUndefined()
})

// ---- Through the plugin: a turn, as the engine raises it, then the drawings.
// The hooks below stand for the engine beneath the plugin.

const NOW = Date.parse('2026-12-16T12:00:00.000Z')
const enc = new TextEncoder()
const dec = new TextDecoder()
const COMPOSER: PromptOrigin = { kind: 'composer' }

// The score line as the tour words it; the terminal adds how to ask why.
// 50k re-read from cache, 1k new, a 2k answer: about 8k after cache.
const DONE = '●●●●○ ≈8k tokens (53k before cache) · cheaper than nearly all'
const WHY_HINT = ' · /coach why'

const BESIDE = {
  plugin: 'yescoach',
  component: 'BesidePrompt',
  requestId: 'beside',
  props: { maxColumns: 60, floatRows: 0, floatColumns: 0, isWorking: false, view: {} },
} as const
const STATUS = { plugin: 'yescoach', component: 'StatusLine', requestId: 'status', props: { text: 'main', isManaged: false, isWorking: false, maxRows: 3, columns: 100 } } as const
// A message row as the terminal's fullscreen layout (or a desktop) draws it,
// where a row is drawn again when what it read changes.
const userRow = (id: string) =>
  ({ plugin: 'yescoach', component: 'UserMessage', requestId: id, viewport: FULL, props: { text: 'fix the login bug', origin: COMPOSER, isExpanded: false } }) as const

// `similar` history turns: kind chat, about the live turn's context, each dearer.
const hist = (n: number): Turn[] =>
  Array.from({ length: n }, (_, i) => ({
    id: `h${i}`, sessionId: `hs${i}`, project: 'p', ts: new Date(NOW - 86_400_000 + i * 60_000).toISOString(), excerpt: `old ${i}`,
    promptChars: 40, ctxAtSend: 50_000, tokens: 500_000, toolCalls: 0, agents: 0, kind: 'chat',
    files: [], interrupted: false, fixup: false, model: 'm',
  }))

function world(t: Engine, on: On, opts: { breakdown?: SessionContextBreakdown; history?: Turn[]; termSeen?: number; statusLine?: unknown; declined?: true; rowsDenied?: true; managedStatusLine?: true; liveStep?: { window: number; percent: number } } = {}) {
  const clock = mock.clock(on, { now: NOW })
  mock.env(on, { CLAUDE_CONFIG_DIR: '/cfg', HOME: '/h' })
  const files = new Map<string, Uint8Array>()
  const store = new Map<string, unknown>()
  if (opts.termSeen !== undefined) store.set('termSeen', { context: opts.termSeen })
  if (opts.declined) store.set('firstRunDeclined', true)
  // The one-time welcome went in an earlier session.
  store.set('welcomeShown', true)
  if (opts.history) files.set('/cfg/yescoach/turns-2026-12.jsonl', enc.encode(opts.history.map(x => JSON.stringify(x) + '\n').join('')))

  on('fs.list', () => ({ deny: 'ENOENT' }))
  on('fs.stat', (_, e) => {
    const b = files.get(e.path)
    return b ? { value: { kind: 'file', size: b.length, mtimeMs: NOW, isLink: false, version: 1 } } : { deny: `${e.path} failed: ENOENT` }
  })
  on('fs.read', (_, e) => {
    const b = files.get(e.path)
    if (!b) return { deny: `${e.path} failed: ENOENT` }
    const off = e.offset ?? 0
    const part = b.subarray(off, e.length === undefined ? b.length : off + e.length)
    return { value: e.as === 'bytes' ? { base64: (part as unknown as { toBase64: () => string }).toBase64() } : dec.decode(part) }
  })
  // The store answers a moment later, as a file read does.
  on('store.get', async (_, e) => {
    for (let i = 0; i < 50; i++) await null
    return e.isVersioned ? { value: store.get(e.key), version: store.has(e.key) ? 1 : 0 } : { value: store.get(e.key) }
  })
  on('store.set', (_, e) => {
    store.set(e.key, JSON.parse(JSON.stringify(e.value)))
    return { value: e.ifVersion === undefined ? undefined : { isSet: true, version: 2 } }
  })
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('command.register', (_, e) => ({ value: { command: e.name } }))
  on('ui.log', () => ({ value: undefined }))
  // The engine's own end of each event a turn raises. As the types say,
  // prompt.submit's next(e) resolves once the prompt entered the session and
  // its turn started: the row is stored and turn.start raised inside it.
  let entering: ((text: string) => Promise<void>) | undefined
  on('prompt.submit', async (_, e) => {
    const enter = entering
    entering = undefined
    if (enter) await enter(e.text)
    return { text: e.text }
  })
  on('turn.start', (_, e) => ({ turnId: e.turnId }))
  on('turn.complete', (_, e) => ({ text: e.answer }))
  on('session.measure', (_, e) => {
    usage = e.context
    return { changed: e.changed }
  })
  // The session's rows as the engine keeps them, newest last, and what
  // $.session.usage() answers: the window, and the fill as of the last
  // measure (the engine's measure comes after the turn's end).
  const rows: { role: 'user' | 'assistant'; text: string; uuid: string }[] = []
  let usage: { window: number; tokens?: number; percent?: number } = { window: 200_000 }
  on('session.append', async (_, e, next) => {
    const text = e.message.content.flatMap(b => (b.type === 'text' ? [b.text] : [])).join('\n')
    if (e.message.role) rows.push({ role: e.message.role, text, uuid: e.uuid })
    return next(e)
  })
  on('session.messages', (_, e) => {
    if (opts.rowsDenied) return { deny: 'not for you' }
    const from = e.after === undefined ? 0 : rows.findIndex(r => r.uuid === e.after) + 1
    if (e.after !== undefined && from === 0) return { deny: 'gone' }
    const part = rows.slice(from)
    return { value: (e.last === undefined ? part : part.slice(-e.last)).map(r => ({ ...r, toolUses: [] })) }
  })
  // It answers a moment later, as a call across the engine does.
  let usageDown = false
  on('session.usage', async (_, e) => {
    for (let i = 0; i < 5; i++) await null
    if (usageDown) return { deny: 'not answering' }
    const breakdown = e.breakdown !== undefined && opts.breakdown ? { breakdown: opts.breakdown } : {}
    return { value: { startedAt: NOW, context: { ...usage, ...breakdown }, rateLimits: [] } }
  })
  // Only the person's statusLine setting is read.
  // A managed one shows on the policy source's read alone here.
  on('settings.read', (_, e) => {
    if (opts.managedStatusLine) return { value: e.source === 'policy' ? { statusLine: { type: 'command', command: 'org-line' } } : {} }
    return { value: opts.statusLine === undefined ? {} : { statusLine: opts.statusLine } }
  })
  // A main-loop step reads 51k and writes 2k; a subagent's step reads 10k,
  // writes 5k and edits a .tsx file.
  on('turn.step', async function* (_, e) {
    if (e.agentId !== undefined) {
      return {
        turnId: e.turnId, index: e.index, answer: '', stopReason: 'end_turn' as const,
        toolUses: [{ name: 'Edit', input: { file_path: '/work/app/src/Login.tsx' } }],
        usage: { input_tokens: 10_000, output_tokens: 5_000, cache_read_input_tokens: 0, cache_creation_input_tokens: 0, model: 'm' },
      }
    }
    // `liveStep`: the engine has this response's figures by the step's end.
    // The engine has this response's figures by the step's end (51k read).
    usage = opts.liveStep
      ? { ...opts.liveStep, tokens: (opts.liveStep.percent * opts.liveStep.window) / 100 }
      : { window: usage.window, tokens: 51_000, percent: Math.round((100 * 51_000) / usage.window) }
    return {
      turnId: e.turnId, index: e.index, answer: 'done', toolUses: [], stopReason: 'end_turn' as const,
      usage: { input_tokens: 1_000, output_tokens: 2_000, cache_read_input_tokens: 50_000, cache_creation_input_tokens: 0, model: 'm' },
    }
  })
  let sid = 'sA'
  on('session.id', () => ({ value: sid }))
  // The engine's own rows, drawn as text a test can read.
  on('ui.render', { component: 'UserMessage' }, ($, e) => {
    const { Text } = $.ui.resolve(e)
    return <Text>{e.props.text}</Text>
  })
  on('ui.render', { component: 'StatusLine' }, ($, e) => {
    const { Text } = $.ui.resolve(e)
    return <Text>{e.props.text ?? ''}</Text>
  })
  on('ui.render', { component: 'PromptHint' }, ($, e) => {
    const { Text } = $.ui.resolve(e)
    return <Text>{e.props.tail ? `${e.props.hint} ${e.props.tail}` : e.props.hint}</Text>
  })
  on('ui.render', { component: 'TurnDuration' }, ($, e) => {
    const { Text } = $.ui.resolve(e)
    return <Text>{`${e.props.word} for ${Math.round(e.props.durationMs / 1000)}s`}</Text>
  })

  const settle = async () => { for (let i = 0; i < 30; i++) await clock.settle() }
  const step = async (turnId: string, agentId?: string) => {
    const s = t.turn.step({ turnId, index: 0, model: 'm', messageCount: 1, ...(agentId ? { agentId } : {}) })
    for await (const _ of s) { /* drain */ }
    await s.result
  }
  // `text` is what was typed, `rowText` the row as stored (default: the
  // same), `later` rows stored after it before the first step.
  type TurnOpts = { id: string; durationMs?: number; origin?: PromptOrigin; isMeta?: true; window?: number; tokens?: number; percent?: number; agentStep?: true; text?: string; rowText?: string; later?: string[] }
  // Enter (or another origin), the stored row, the turn's start.
  const begin = async (o: TurnOpts) => {
    const text = o.text ?? 'fix the login bug'
    entering = async entered => {
      await t.session.append({
        message: { type: 'user', role: 'user', content: [{ type: 'text', text: o.rowText ?? entered }], ...(o.isMeta ? { isMeta: true } : {}) },
        door: 'prompt', origin: o.origin ?? COMPOSER, uuid: o.id,
      })
      for (const [i, later] of (o.later ?? []).entries()) await w.row(`${o.id}-later${i}`, later)
      await t.turn.start({ text: entered, turnId: `turn-${o.id}` })
    }
    await t.prompt.submit({ text, wait: false, origin: o.origin ?? COMPOSER, ...(o.isMeta ? { isMeta: true } : {}) })
  }
  // A subagent's step (when asked) ahead of the main step, so it cannot pass
  // for the context the prompt was sent with; the turn's end, then the
  // engine's measure (window 200k).
  const end = async (o: TurnOpts) => {
    if (o.agentStep) await step(`agent-turn-${o.id}`, 'agent-1')
    await step(`turn-${o.id}`)
    await t.turn.complete({ answer: 'done', durationMs: o.durationMs ?? 4_000, isAborted: false, turnId: `turn-${o.id}`, reason: 'answer' })
    // As the types document it: `percent` is `tokens` over `window`, whole.
    const window = o.window ?? 200_000
    const tokens = o.tokens ?? 120_000
    await t.session.measure({ context: { window, tokens, percent: o.percent ?? Math.round((100 * tokens) / window) }, rateLimits: [], changed: ['context'] })
    await settle()
  }
  const w = {
    // A row stored outside any turn of the test (resumed history, a queued line).
    async row(uuid: string, text: string) {
      await t.session.append({ message: { type: 'user', role: 'user', content: [{ type: 'text', text }] }, door: 'prompt', origin: COMPOSER, uuid })
    },
  }
  return {
    store, begin, end, step, settle, row: w.row,
    usageDown(down: boolean) { usageDown = down },
    session(id: string) { sid = id },
    async start() {
      await t.session.start({ cwd: '/work/app', surface: 'terminal', isInteractive: true })
      await settle()
    },
    async turn(o: TurnOpts) {
      await begin(o)
      await end(o)
    },
  }
}

test('a turn with 8+ similar prompts scores your message; the meter shows beside the prompt', async (t, on) => {
  const w = world(t, on, { history: hist(10) })
  await w.start()
  await w.turn({ id: 'm1' })
  for (const surface of ['terminal', 'desktop'] as const) {
    const row = await t.ui.mount({ ...userRow('m1'), surface })
    const mark = await row.find({ type: 'Text', text: /tokens/ })
    // A why? button beside it on both: no hint.
    expect(mark?.text).toBe(surface === 'desktop' ? '8k tokens, less than usual for you' : DONE)
    expect(await row.find({ type: 'Text', text: 'fix the login bug' })).toBeDefined()
    await row.unmount()

    const cell = await t.ui.mount({ ...BESIDE, surface })
    expect((await cell.find({ type: 'Text', text: /▰/ }))?.text).toBe('▰▰▰▱▱ Context 60%')
    expect((await cell.find({ type: 'Text', text: /chat memory/ }))?.text).toBe(' (chat memory used)')
    expect(await cell.find({ type: 'Text', text: /•/ })).toBeUndefined()
    await cell.unmount()
  }
  // Another message is left as it was.
  const other = await t.ui.mount({ ...userRow('m0'), surface: 'terminal' })
  expect(await other.find({ type: 'Text', text: /tokens/ })).toBeUndefined()
  await other.unmount()
  // One place only: the closing line leaves a score its message row shows.
  const dur = await t.ui.mount({ plugin: 'yescoach', component: 'TurnDuration', requestId: 'd1', surface: 'terminal', viewport: FULL, props: { word: 'Baked', durationMs: 4_000 } })
  expect(await dur.find({ type: 'Text', text: /cheaper than/ })).toBeUndefined()
  await dur.unmount()
})

// In fullscreen the row carries the score, but only a row that was drawn:
// one never drawn leaves it to the closing line, so it is never lost.
test('fullscreen: a found row never drawn leaves the score to the closing line', async (t, on) => {
  const w = world(t, on, { history: hist(10) })
  await w.start()
  await w.turn({ id: 'm1' })
  const dur = await t.ui.mount({ plugin: 'yescoach', component: 'TurnDuration', requestId: 'd1', surface: 'terminal', viewport: FULL, props: { word: 'Baked', durationMs: 4_000 } })
  expect(await dur.find({ type: 'Text', text: /cheaper than/ })).toBeDefined()
  await dur.unmount()
})

test('a subagent\'s steps count: its tokens add up, and its .tsx edit makes the kind ui', async (t, on) => {
  const w = world(t, on, { history: hist(10).map(h => ({ ...h, kind: 'ui' as const })) })
  await w.start()
  await w.turn({ id: 'm1', agentStep: true })
  const row = await t.ui.mount({ ...userRow('m1'), surface: 'desktop' })
  // 53k on the main loop + 15k in the subagent; similar to the ui history only.
  expect((await row.find({ type: 'Text', text: /tokens/ }))?.text).toBe('23k tokens, less than usual for you')
  await row.unmount()
})

test('turns in two sessions at once are each scored on their own message', async (t, on) => {
  const w = world(t, on, { history: hist(10) })
  await w.start()
  w.session('sA')
  await w.begin({ id: 'a1' })
  w.session('sB')
  await w.turn({ id: 'b1' })
  w.session('sA')
  await w.end({ id: 'a1' })
  for (const id of ['a1', 'b1']) {
    const row = await t.ui.mount({ ...userRow(id), surface: 'terminal' })
    expect((await row.find({ type: 'Text', text: /tokens/ }))?.text).toBe(DONE)
    await row.unmount()
  }
})

test('with 3 similar prompts your message shows tokens alone', async (t, on) => {
  const w = world(t, on, { history: hist(3) })
  await w.start()
  await w.turn({ id: 'm1' })
  for (const surface of ['terminal', 'desktop'] as const) {
    const row = await t.ui.mount({ ...userRow('m1'), surface })
    expect((await row.find({ type: 'Text', text: /tokens/ }))?.text).toBe(surface === 'desktop' ? '8k tokens' : '≈8k tokens (53k before cache)')
    expect(await row.find({ type: 'Text', text: /●/ })).toBeUndefined()
    await row.unmount()
  }
})

test('a meta prompt, or one not from your Enter, gets no score', async (t, on) => {
  const w = world(t, on, { history: hist(10) })
  await w.start()
  await w.turn({ id: 'meta', isMeta: true, origin: { kind: 'unclassified' } })
  await w.turn({ id: 'meta2', isMeta: true })
  await w.turn({ id: 'peer', origin: { kind: 'peer' } })
  for (const id of ['meta', 'meta2', 'peer']) {
    const row = await t.ui.mount({ ...userRow(id), surface: 'terminal' })
    expect(await row.find({ type: 'Text', text: /tokens/ })).toBeUndefined()
    await row.unmount()
  }
})

test('companionFace shows the face before the meter, amber past 70%', { options: { companionFace: true } }, async (t, on) => {
  const w = world(t, on)
  await w.start()
  await w.turn({ id: 'm1', tokens: 160_000 })
  for (const surface of ['terminal', 'desktop'] as const) {
    const cell = await t.ui.mount({ ...BESIDE, surface })
    expect((await cell.find({ type: 'Text', text: /•/ }))?.text).toBe('•_• ')
    expect((await cell.find({ type: 'Text', text: /▰/ }))?.text).toBe('▰▰▰▰▱ Context 80%')
    await cell.unmount()
  }
})

test('the meaning fades after 10 sessions, counted once a session; no figure from the engine, no meter', async (t, on) => {
  const w = world(t, on, { termSeen: 10 })
  await w.start()
  await w.turn({ id: 'm1' })
  await w.turn({ id: 'm2' })
  expect(w.store.get('termSeen')).toEqual({ context: 11 })
  const cell = await t.ui.mount({ ...BESIDE, surface: 'desktop' })
  expect((await cell.find({ type: 'Text', text: /▰/ }))?.text).toBe('▰▰▰▱▱ Context 60%')
  expect(await cell.find({ type: 'Text', text: /chat memory/ })).toBeUndefined()
  await cell.unmount()
  await w.turn({ id: 'm3', window: 0 })
  const none = await t.ui.mount({ ...BESIDE, surface: 'desktop' })
  expect(await none.find({ type: 'Text', text: /%/ })).toBeUndefined()
  await none.unmount()
})

const HINT = { plugin: 'yescoach', component: 'PromptHint', requestId: 'hint', props: { isDraft: false, isWorking: false, hint: '? for shortcuts' } } as const
const MAIN = { columns: 100, rows: 40, isFullscreen: false }
const FULL = { columns: 100, rows: 40, isFullscreen: true }
const textOf = async (h: { find: (q: { type: 'Text' }) => Promise<{ text?: string } | undefined> }) => (await h.find({ type: 'Text' }))?.text

test('off fullscreen, with no status line of your own, the meter is the status line', async (t, on) => {
  const w = world(t, on, { declined: true })
  await w.start()
  await w.turn({ id: 'm1' })
  const line = await t.ui.mount({ ...STATUS, props: { ...STATUS.props, text: null }, surface: 'terminal', viewport: MAIN })
  expect(await textOf(line)).toBe('▰▰▰▱▱ Context 60% (chat memory used)')
  await line.unmount()
  const hint = await t.ui.mount({ ...HINT, surface: 'terminal', viewport: MAIN })
  expect(await textOf(hint)).toBe('? for shortcuts')
  await hint.unmount()
  // Fullscreen: the cell beside the prompt has it, so neither line does.
  const full = await t.ui.mount({ ...STATUS, props: { ...STATUS.props, text: null }, surface: 'terminal', viewport: FULL })
  expect(await textOf(full)).toBe('')
  await full.unmount()
  const fullHint = await t.ui.mount({ ...HINT, surface: 'terminal', viewport: FULL })
  expect(await textOf(fullHint)).toBe('? for shortcuts')
  await fullHint.unmount()
})

// The live run's debug log: `yescoach (user) answered ui.render without
// next()` at the cell beside the prompt. The cell keeps what is beneath it,
// and off fullscreen (where the terminal shows no such cell) it is left alone.
test('the cell beside the prompt adds to what is beneath it, and off fullscreen draws nothing of its own', async (t, on) => {
  const w = world(t, on, { declined: true })
  await w.start()
  await w.turn({ id: 'm1' })
  for (const [surface, viewport] of [['terminal', FULL], ['desktop', MAIN]] as const) {
    const cell = await t.ui.mount({ ...BESIDE, surface, viewport })
    expect((await cell.find({ type: 'Text', text: /▰/ }))?.text).toBe('▰▰▰▱▱ Context 60%')
    expect(await cell.keepsBeneath()).toBe(true)
    await cell.unmount()
  }
  const main = await t.ui.mount({ ...BESIDE, surface: 'terminal', viewport: MAIN })
  expect(await main.find({ type: 'Text', text: /▰/ })).toBeUndefined()
  expect(await main.keepsBeneath()).toBe(true)
  await main.unmount()
})

// The live run: Terminal.app off fullscreen, the person's own statusLine
// command, auto mode's indicator in the hint row, the first-run hint showing.
// The hint row's tail comes after the indicator and the first-run hint and is
// cut where the row ends, so the meter is a row of its own under their status
// line, which is left exactly as it is.
const AUTO = '⏵⏵ auto mode on (shift+tab to cycle)'
const texts = async (h: { findAll: (q: { type: 'Text' }) => Promise<readonly { text?: string }[]> }) => (await h.findAll({ type: 'Text' })).map(x => x.text)

test('off fullscreen, with your own status line, it stays yours and the meter is a row under it', async (t, on) => {
  const w = world(t, on, { statusLine: { type: 'command', command: 'my-line' } })
  await w.start()
  await w.turn({ id: 'm1' })
  const mine = 'Opus 5.5 | yescoach-test | ctx 11%'
  const line = await t.ui.mount({ ...STATUS, props: { ...STATUS.props, text: mine }, surface: 'terminal', viewport: MAIN })
  expect(await texts(line)).toEqual([mine, '▰▰▰▱▱ Context 60% (chat memory used)'])
  await line.unmount()
  // Before the command's first output too.
  const early = await t.ui.mount({ ...STATUS, props: { ...STATUS.props, text: null }, surface: 'terminal', viewport: MAIN })
  // No output yet: the meter row alone, no empty row above it.
  expect(await texts(early)).toEqual(['▰▰▰▱▱ Context 60% (chat memory used)'])
  await early.unmount()
  // The hint row keeps auto mode's indicator and the first-run hint alone.
  const hint = await t.ui.mount({ ...HINT, props: { ...HINT.props, hint: AUTO }, surface: 'terminal', viewport: MAIN })
  expect(await textOf(hint)).toBe(`${AUTO} ${FIRST_RUN_HINT}`)
  await hint.unmount()
  // Not on the desktop, which draws no tail.
  const desk = await t.ui.mount({ ...HINT, surface: 'desktop', viewport: MAIN })
  expect(await textOf(desk)).toBe(`? for shortcuts ${FIRST_RUN_HINT}`)
  await desk.unmount()
})

test('off fullscreen, where your status line leaves no row to spare, it is left exactly as it is', async (t, on) => {
  const w = world(t, on, { statusLine: { type: 'command', command: 'my-line' } })
  await w.start()
  await w.turn({ id: 'm1' })
  const mine = 'line one\nline two'
  const line = await t.ui.mount({ ...STATUS, props: { ...STATUS.props, text: mine, maxRows: 2 }, surface: 'terminal', viewport: MAIN })
  expect(await texts(line)).toEqual([mine])
  await line.unmount()
})

// A plugin above that continues past our hooks: the debug log's
// `yescoach: session.append bypassed by cc-plugin-sec-default (tier prepend)`.
const SEC = {
  name: 'cc-plugin-sec-default',
  tier: 'prepend',
  register(on: On) {
    on('session.append', (_, e, next) => next.to(e, 'append'))
    on('session.measure', (_, e, next) => next.to(e, 'append'))
  },
} as const

test('a plugin above that continues past session.append and session.measure: your message is still scored, the meter still shows', { plugins: [SEC] }, async (t, on) => {
  const w = world(t, on, { history: hist(10) })
  await w.start()
  await w.turn({ id: 'm1' })
  const row = await t.ui.mount({ ...userRow('m1'), surface: 'terminal' })
  expect((await row.find({ type: 'Text', text: /tokens/ }))?.text).toBe(DONE)
  await row.unmount()
  const other = await t.ui.mount({ ...userRow('m0'), surface: 'terminal' })
  expect(await other.find({ type: 'Text', text: /tokens/ })).toBeUndefined()
  await other.unmount()
  // session.measure skipped: the engine's own figure, read at the draw.
  const line = await t.ui.mount({ ...STATUS, props: { ...STATUS.props, text: null }, surface: 'terminal', viewport: MAIN })
  expect(await textOf(line)).toBe('▰▰▰▱▱ Context 60% (chat memory used)')
  await line.unmount()
})

// The status line's `ctx 15%` (its `context_window.used_percentage`, the
// engine's `percent`): the meter shows the engine's figure itself.
test('the meter shows the engine\'s own context percent, the one the status line shows', async (t, on) => {
  const w = world(t, on, { statusLine: { type: 'command', command: 'mine' } })
  await w.start()
  await w.turn({ id: 'm1', window: 1_000_000, tokens: 150_000 })
  const line = await t.ui.mount({ ...STATUS, props: { ...STATUS.props, text: 'Opus 5.5 | app | ctx 15%' }, surface: 'terminal', viewport: MAIN })
  expect(await texts(line)).toEqual(['Opus 5.5 | app | ctx 15%', '▰▱▱▱▱ Context 15% (chat memory used)'])
  await line.unmount()
  const cell = await t.ui.mount({ ...BESIDE, surface: 'desktop' })
  expect((await cell.find({ type: 'Text', text: /▰/ }))?.text).toBe('▰▱▱▱▱ Context 15%')
  await cell.unmount()
})

test('session.measure skipped and the engine not answering at the draw: the figure read after the last step is kept', { plugins: [SEC] }, async (t, on) => {
  const w = world(t, on, { liveStep: { window: 1_000_000, percent: 13 } })
  await w.start()
  await w.begin({ id: 'm1' })
  await w.step('turn-m1')
  await w.settle()
  w.usageDown(true)
  const line = await t.ui.mount({ ...STATUS, props: { ...STATUS.props, text: null }, surface: 'terminal', viewport: MAIN })
  expect(await textOf(line)).toBe('▰▱▱▱▱ Context 13% (chat memory used)')
  await line.unmount()
})

test('the meter never shows a figure the engine did not give: no percent, or not a number, draws none', async (t, on) => {
  const w = world(t, on, {})
  await w.start()
  for (const percent of [Number.NaN, Number.POSITIVE_INFINITY]) {
    await w.turn({ id: `m${percent}`, percent })
    const cell = await t.ui.mount({ ...BESIDE, surface: 'desktop' })
    expect(await cell.find({ type: 'Text', text: /%/ })).toBeUndefined()
    await cell.unmount()
  }
})

test('a plugin above skips session.append: an earlier identical prompt never takes the new turn\'s score', { plugins: [SEC] }, async (t, on) => {
  const w = world(t, on, { history: hist(10) })
  await w.start()
  // Resumed history holds the same words; this turn's row was stored rewritten.
  await w.row('old', 'fix the login bug')
  await w.turn({ id: 'm2', rowText: '<note>x</note>\nfix the login bug' })
  const old = await t.ui.mount({ ...userRow('old'), surface: 'terminal' })
  expect(await old.find({ type: 'Text', text: /tokens/ })).toBeUndefined()
  await old.unmount()
  const dur = await t.ui.mount({ plugin: 'yescoach', component: 'TurnDuration', requestId: 'd2', surface: 'terminal', props: { word: 'Baked', durationMs: 4_000 } })
  expect(await dur.find({ type: 'Text', text: /cheaper than nearly all/ })).toBeDefined()
  await dur.unmount()
})

test('a plugin above skips session.append: a later row that starts with a short prompt is not taken for it', { plugins: [SEC] }, async (t, on) => {
  const w = world(t, on, { history: hist(10) })
  await w.start()
  await w.turn({ id: 'm1', text: 'ok', later: ['okay, and the tests too'] })
  const mine = await t.ui.mount({ ...userRow('m1'), surface: 'terminal' })
  expect(await mine.find({ type: 'Text', text: /tokens/ })).toBeDefined()
  await mine.unmount()
  const later = await t.ui.mount({ ...userRow('m1-later0'), surface: 'terminal' })
  expect(await later.find({ type: 'Text', text: /tokens/ })).toBeUndefined()
  await later.unmount()
})

test('the meter counts a session once, however many sources measure it', async (t, on) => {
  const w = world(t, on, { termSeen: 0 })
  await w.start()
  await w.turn({ id: 'm1' })
  await w.turn({ id: 'm2' })
  expect(w.store.get('termSeen')).toEqual({ context: 1 })
})

test('a managed status line counts as taken: the meter is a row under it', async (t, on) => {
  const w = world(t, on, { declined: true, managedStatusLine: true })
  await w.start()
  await w.turn({ id: 'm1' })
  const line = await t.ui.mount({ ...STATUS, props: { ...STATUS.props, text: null, isManaged: true }, surface: 'terminal', viewport: MAIN })
  // The engine draws the organization's line above the site; the meter row alone here.
  expect(await texts(line)).toEqual(['▰▰▰▱▱ Context 60% (chat memory used)'])
  await line.unmount()
  const hint = await t.ui.mount({ ...HINT, surface: 'terminal', viewport: MAIN })
  expect(await textOf(hint)).toBe('? for shortcuts')
  await hint.unmount()
})

test('where the row cannot be found, the closing line still carries the score', { plugins: [SEC] }, async (t, on) => {
  const w = world(t, on, { history: hist(10), rowsDenied: true })
  await w.start()
  await w.turn({ id: 'm1' })
  const dur = await t.ui.mount({ plugin: 'yescoach', component: 'TurnDuration', requestId: 'd1', surface: 'terminal', props: { word: 'Baked', durationMs: 4_000 } })
  expect(await dur.find({ type: 'Text', text: /cheaper than nearly all/ })).toBeDefined()
  await dur.unmount()
})

// The live run (Terminal.app, main screen, a plugin above skipping
// session.append): the person's row was drawn as the turn began, before any
// score, and never again. Off fullscreen the score goes on the turn's closing
// line, which is drawn after the turn and has it at its first draw.
const closing = (durationMs: number, viewport: typeof MAIN | typeof FULL) =>
  ({ plugin: 'yescoach', component: 'TurnDuration', requestId: 'dur', surface: 'terminal', viewport, props: { word: 'Baked', durationMs } }) as const

test('off fullscreen: your row, drawn before the score, stays as it was; the closing line has the score at its first draw', { plugins: [SEC] }, async (t, on) => {
  const w = world(t, on, { history: hist(10) })
  await w.start()
  await w.begin({ id: 'm1' })
  const row = await t.ui.mount({ ...userRow('m1'), surface: 'terminal', viewport: MAIN })
  expect(await row.find({ type: 'Text', text: /tokens/ })).toBeUndefined()
  await w.step('turn-m1')
  // No settling after the turn's end: the closing line is drawn right after it.
  await t.turn.complete({ answer: 'done', durationMs: 4_000, isAborted: false, turnId: 'turn-m1', reason: 'answer' })
  const dur = await t.ui.mount(closing(4_000, MAIN))
  expect((await dur.find({ type: 'Text', text: /cheaper than/ }))?.text).toBe(`${DONE}${WHY_HINT}`)
  // The engine's own line is kept, the score after it.
  expect(await dur.find({ type: 'Text', text: 'Baked for 4s' })).toBeDefined()
  await dur.unmount()
  // Drawn again (a resize), the row still shows no score: it is shown once.
  await row.redraw()
  expect(await row.find({ type: 'Text', text: /tokens/ })).toBeUndefined()
  await row.unmount()
})

test('fullscreen and desktop: your row, drawn before the score, shows it once it lands; the closing line does not repeat it', { plugins: [SEC] }, async (t, on) => {
  const w = world(t, on, { history: hist(10) })
  await w.start()
  await w.begin({ id: 'm1' })
  const rows = [await t.ui.mount({ ...userRow('m1'), surface: 'terminal', viewport: FULL }), await t.ui.mount({ ...userRow('m1'), surface: 'desktop' })]
  for (const row of rows) expect(await row.find({ type: 'Text', text: /tokens/ })).toBeUndefined()
  await w.end({ id: 'm1' })
  for (const [i, row] of rows.entries()) {
    expect((await row.find({ type: 'Text', text: /tokens/ }))?.text).toBe(i === 0 ? DONE : '8k tokens, less than usual for you')
    await row.unmount()
  }
  const dur = await t.ui.mount(closing(4_000, FULL))
  expect(await dur.find({ type: 'Text', text: /cheaper than/ })).toBeUndefined()
  await dur.unmount()
})

test('a narrow terminal: the closing line\'s score drops the hint first, then the before-cache total, then the comparison; never wraps', async (t, on) => {
  const w = world(t, on, { history: hist(10) })
  await w.start()
  await w.turn({ id: 'm1' })
  // The score on its own line, 2 cells in: 80 columns hold it all, 70 not the hint, 50 not the total either, 30 the dots and tokens.
  for (const [columns, text] of [[80, `${DONE}${WHY_HINT}`], [70, DONE], [50, '●●●●○ ≈8k tokens · cheaper than nearly all'], [30, '●●●●○ ≈8k tokens']] as const) {
    const dur = await t.ui.mount({ ...closing(4_000, MAIN), viewport: { ...MAIN, columns } })
    const got = await dur.find({ type: 'Text', text: /tokens/ })
    expect(got?.text).toBe(text)
    expect(got?.props?.wrap).toBe('truncate-end')
    await dur.unmount()
  }
})

test('the closing line\'s score sits on its own line under the engine\'s, two cells in (left-aligned, never beside it)', async (t, on) => {
  const w = world(t, on, { history: hist(10) })
  await w.start()
  await w.turn({ id: 'm1' })
  const dur = await t.ui.mount(closing(4_000, MAIN))
  const boxes = await dur.findAll({ type: 'Box' })
  expect(boxes[0]?.props?.flexDirection).toBe('column')
  expect(boxes.some(b => b.props?.paddingLeft === 2)).toBe(true)
  expect(boxes.some(b => b.props?.flexDirection === 'row')).toBe(false)
  await dur.unmount()
})

test('the row\'s button reads why? on every surface', async (t, on) => {
  const w = world(t, on, { history: hist(10) })
  await w.start()
  await w.turn({ id: 'm1' })
  for (const surface of ['terminal', 'desktop'] as const) {
    const row = await t.ui.mount({ ...userRow('m1'), surface })
    expect((await row.find({ type: 'Button', key: 'why-m1' }))?.props?.label).toBe(surface === 'desktop' ? 'Why?' : 'why?')
    await row.unmount()
  }
})

test('the closing line takes a score only for its own exact duration, a mark no other line took, and not in ctrl+o', async (t, on) => {
  const w = world(t, on, { history: hist(10) })
  await w.start()
  await w.turn({ id: 'm1' })
  const near = await t.ui.mount(closing(4_400, MAIN))
  expect(await near.find({ type: 'Text', text: /cheaper than/ })).toBeUndefined()
  await near.unmount()
  const own = await t.ui.mount(closing(4_000, MAIN))
  expect((await own.find({ type: 'Text', text: /cheaper than/ }))?.text).toBe(`${DONE}${WHY_HINT}`)
  await own.unmount()
  // Drawn again (a redraw of the same line): still its own.
  const again = await t.ui.mount(closing(4_000, MAIN))
  expect((await again.find({ type: 'Text', text: /cheaper than/ }))?.text).toBe(`${DONE}${WHY_HINT}`)
  await again.unmount()
  // Another closing line of the same length: the mark is taken.
  const other = await t.ui.mount({ ...closing(4_000, MAIN), requestId: 'dur-other' })
  expect(await other.find({ type: 'Text', text: /cheaper than/ })).toBeUndefined()
  await other.unmount()
  // The ctrl+o transcript draws the line as the engine does.
  const expanded = await t.ui.mount({ ...closing(4_000, MAIN), props: { word: 'Baked', durationMs: 4_000, isExpanded: true } })
  expect(await expanded.find({ type: 'Text', text: /cheaper than/ })).toBeUndefined()
  await expanded.unmount()
})

test('an unscored turn\'s closing line gets no score, however close in length to a scored one', async (t, on) => {
  const w = world(t, on, { history: hist(10) })
  await w.start()
  await w.turn({ id: 'm1' })
  const mine = await t.ui.mount({ ...closing(4_000, MAIN), requestId: 'dur-m1' })
  expect(await mine.find({ type: 'Text', text: /cheaper than/ })).toBeDefined()
  await mine.unmount()
  // A peer's message starts a turn of the same length, then one 3 ms longer: neither is the person's.
  for (const [id, ms] of [['p1', 4_000], ['p2', 4_003]] as const) {
    await w.turn({ id, origin: { kind: 'peer' } as PromptOrigin, durationMs: ms })
    const line = await t.ui.mount({ ...closing(ms, MAIN), requestId: `dur-${id}` })
    expect(await line.find({ type: 'Text', text: /cheaper than|tokens/ })).toBeUndefined()
    await line.unmount()
  }
})

// ---- "Why so many tokens?": /coach why anywhere, or a row's why? button.

const K = 1_000
const ctxRow = (id: NonNullable<SessionContextBreakdown['categories'][number]['id']>, tokens: number, kind: 'used' | 'free' = 'used') =>
  ({ id, name: id, tokens, color: 'x', isDeferred: false, kind })
// What `$.session.usage({ breakdown: 'summary' })` answers: the setup 31k.
const BREAKDOWN = {
  categories: [ctxRow('system_tools', 12 * K), ctxRow('skills', 9 * K), ctxRow('mcp_tools', 6 * K), ctxRow('memory_files', 4 * K), ctxRow('messages', 19 * K), ctxRow('free_space', 150 * K, 'free')],
  totalTokens: 50 * K, maxTokens: 200 * K, rawMaxTokens: 200 * K, autocompactSource: 'model', percentage: 25, gridRows: [], model: 'm',
  memoryFiles: [], agents: [], isAutoCompactEnabled: true, apiUsage: null,
  mcpTools: [{ name: 'mcp__linear__a', serverName: 'linear', tokens: 6 * K, isLoaded: true }],
  skills: { totalSkills: 1, includedSkills: 1, tokens: 9 * K, skillFrontmatter: [{ name: 'pdf', source: 'userSettings', tokens: 9 * K }] },
} as unknown as SessionContextBreakdown
const BAND = {
  plugin: 'yescoach',
  component: 'AbovePrompt',
  requestId: 'band',
  props: { hasSurvey: false, isCollapsed: false, isWorking: false, maxRows: 60, bodyColumns: 100, scroll: { offset: 0, bodyRows: 59 }, view: {} },
} as const
const COACH_WHY = { command: 'coach', args: 'why', origin: COMPOSER, presentation: { isFullscreen: false, columns: 100 } } as const
// The main step, as the band draws it (each row's text, a ✓ apart): 50k
// re-read, 1k new, a 2k answer; the setup 31k of one re-read, the chat 19k.
const WHY_M1 = [
  'yescoach · why ≈8k tokens (53k before cache)?',
  '─'.repeat(61),
  '"fix the login bug"',
  ' ',
  'Claude answered in one step. It first re-read the whole chat',
  '(~50k). It keeps a saved copy of text it already read, so',
  'that re-read counts as about 1/10.',
  ' ',
  '50k  re-reading the chat (cached)',
  ' 1k  new text it read',
  ' 2k  Claude\'s answer',
  '≈8k  after cache: re-reading the same chat counts at about 1/10',
  ' ',
  'The re-read (~50k) is mostly fixed setup:',
  'tools 12k · skills 9k · connected tools 6k · notes 4k · chat 19k',
  ' ',
  'To make it smaller',
  '✓',
  'Turn off skills or tools you don\'t use: cuts every step.',
  'Biggest: pdf skill 9k · linear tools 6k',
    "From Claude's docs: Run /mcp and turn off servers you are",
    'not using, so every message carries less.',
  '✓',
  'Start a fresh chat for new work once the chat gets long.',
  ' ',
]

// The ctrl+x w chord is gone (the engine's chord window made it unreliable):
// no chord hook, and no word of it anywhere the person reads.
const hooksOf = () => {
  const hooks: { event: string; matcher: unknown }[] = []
  const rec = ((event: string, a: unknown, b?: unknown) => { hooks.push({ event, matcher: b === undefined ? undefined : a }); return { catch: () => undefined } }) as unknown as On
  register(rec, {})
  return hooks
}
test('no key hook here (an older Claude Code would refuse the plugin): keys come from yescoach-keys; no chord; /coach why is the way to ask', () => {
  expect(hooksOf().filter(h => h.event === 'ui.key')).toEqual([])
  expect(hooksOf().filter(h => h.event === 'state.set').map(h => h.matcher)).toEqual([{ plugin: 'yescoach-keys', key: 'press' }])
  expect(WHY_HINT).toBe(' · /coach why')
  expect(`${HELP} ${ABOUT}`).not.toMatch(/ctrl/)
  expect(HELP).toContain('/coach why')
})

test('/coach why opens why for your latest scored prompt in the band, over what lies beneath; your next message closes it', async (t, on) => {
  const w = world(t, on, { history: hist(10), breakdown: BREAKDOWN })
  await w.start()
  await w.turn({ id: 'm1' })
  // Nothing shows until asked.
  const quiet = await t.ui.mount({ ...BAND, surface: 'terminal', viewport: MAIN })
  expect(await quiet.find({ type: 'Text', text: /Why/ })).toBeUndefined()
  await quiet.unmount()

  expect((await t.command.run(COACH_WHY)).text).toBeUndefined()
  await w.settle()
  const band = await t.ui.mount({ ...BAND, surface: 'terminal', viewport: MAIN })
  expect(await texts(band)).toEqual(WHY_M1)
  expect(await band.find({ type: 'Button', key: 'why-close' })).toBeDefined()
  expect(await band.keepsBeneath()).toBe(true)
  await band.unmount()

  await w.begin({ id: 'm2', text: 'and the signup page' })
  const after = await t.ui.mount({ ...BAND, surface: 'terminal', viewport: MAIN })
  expect(await after.find({ type: 'Text', text: /Why/ })).toBeUndefined()
  await after.unmount()
})

test('/coach why with no scored prompt says so; after one it opens why, which Close closes', async (t, on) => {
  const w = world(t, on, { history: hist(10) })
  await w.start()
  expect((await t.command.run(COACH_WHY)).text).toBe('yescoach: no scored prompt yet in this chat.')
  await w.turn({ id: 'm1' })
  const out = await t.command.run(COACH_WHY)
  expect(out.text).toBeUndefined()
  const band = await t.ui.mount({ ...BAND, surface: 'terminal' })
  // No breakdown from the engine: the four figures alone, no guessed split.
  expect(await texts(band)).toEqual([
    'yescoach · why ≈8k tokens (53k before cache)?',
    '─'.repeat(61),
    '"fix the login bug"',
    ' ',
    'Claude answered in one step. It first re-read the whole chat',
    '(~50k). It keeps a saved copy of text it already read, so',
    'that re-read counts as about 1/10.',
    ' ',
    '50k  re-reading the chat (cached)',
    ' 1k  new text it read',
    ' 2k  Claude\'s answer',
    '≈8k  after cache: re-reading the same chat counts at about 1/10',
    ' ',
    'To make it smaller',
    '✓',
    'Start a fresh chat for new work once the chat gets long.',
    ' ',
  ])
  await t.ui.press({ plugin: 'yescoach', key: 'why-close' })
  await band.unmount()
  const closed = await t.ui.mount({ ...BAND, surface: 'desktop' })
  expect(await closed.find({ type: 'Text', text: /Why/ })).toBeUndefined()
  await closed.unmount()
})

test('desktop and fullscreen: a why? button on your scored row opens that prompt\'s why', async (t, on) => {
  const w = world(t, on, { history: hist(10), breakdown: BREAKDOWN })
  await w.start()
  await w.turn({ id: 'm1' })
  await w.turn({ id: 'm2', text: 'and the signup page' })
  const row = await t.ui.mount({ ...userRow('m1'), surface: 'desktop' })
  await t.ui.press({ plugin: 'yescoach', key: 'why-m1' })
  await row.unmount()
  const band = await t.ui.mount({ ...BAND, surface: 'desktop' })
  const why = (await texts(band)).join('\n')
  for (const x of ['This message used 8k tokens. That is less than usual for you.', 'Re-reading this chat', 'Writing the answer', 'To use less: ']) expect(why).toContain(x)
  expect(why).not.toContain('cache')
  await band.unmount()
  const full = await t.ui.mount({ ...userRow('m2'), surface: 'terminal', viewport: FULL })
  expect(await full.find({ type: 'Button', key: 'why-m2' })).toBeDefined()
  await full.unmount()
  // Off fullscreen nothing there can be pressed: no button.
  const main = await t.ui.mount({ ...userRow('m2'), surface: 'terminal', viewport: MAIN })
  expect(await main.find({ type: 'Button' })).toBeUndefined()
  await main.unmount()
})


test('final M1: /coach why takes the band from a /coach me lesson; the two never stack', async (t, on) => {
  const w = world(t, on, { history: hist(10) })
  await w.start()
  await w.turn({ id: 'm1' })
  w.store.set('firstRunDone', true)
  expect((await t.command.run({ ...COACH_WHY, args: 'me' })).text).toBeUndefined()
  await w.settle()
  const has = async (re: RegExp) => {
    const band = await t.ui.mount({ ...BAND, surface: 'terminal', viewport: MAIN })
    const found = await band.find({ type: 'Button', key: re.source })
    await band.unmount()
    return found !== undefined
  }
  expect(await has(/card-study/)).toBe(true)
  await t.command.run(COACH_WHY)
  await w.settle()
  expect(await has(/why-close/)).toBe(true)
  expect(await has(/card-study/)).toBe(false)
})
