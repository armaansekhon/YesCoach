import { expect, mock, test } from 'claude-code/testing'
import type { Engine } from 'claude-code/testing'
import type { ModelCompleteInput, ModelCompleteResult, On, PromptOrigin } from 'claude-code'
import type { Turn } from './lib/types'
import { welcomeLines } from './lib/story'
import { habitsIn } from './lib/hints/teach'
import { textHash } from './lib/ledger'

// Check before you send: a prompt ending with `??` is dropped and reviewed by
// a side model in the band above the input. Synthetic history only; the
// model is answered here by a hook on `model.complete`, never a real call.

// A drawn tree as the lines it shows in `width` cells, as the terminal lays
// it out: a column stacks; a row puts its children side by side, a Box of a
// fixed `width` padded to it and the rest in the room left (a `flexWrap` row
// flows its children, `columnGap` apart, onto more lines); a Text wraps at
// spaces (code points), unless it truncates; `marginLeft` and `paddingLeft` indent; a Button
// is `[ label ]`; an engine part beneath is nothing. Trailing spaces go.
type El = { type?: string; props?: Record<string, unknown>; children?: unknown[] }
const cps = (x: string) => Array.from(x).length
function wrapText(text: string, w: number): string[] {
  const out: string[] = []
  for (const para of text.split('\n')) {
    // Leading spaces are the text's own indent: kept.
    const lead = /^ */.exec(para)![0]
    let line = lead
    for (const word of para.slice(lead.length).split(' ')) {
      const cand = line.trim() === '' ? line + word : `${line} ${word}`
      if (line.trim() === '' || cps(cand) <= w) line = cand
      else {
        out.push(line)
        line = word
      }
    }
    out.push(line)
  }
  return out
}
const textOf = (el: unknown): string =>
  typeof el === 'string' || typeof el === 'number' ? String(el) : Array.isArray(el) ? el.map(textOf).join('') : el && typeof el === 'object' ? ((el as El).children ?? []).map(textOf).join('') : ''
const pad = (l: string, w: number) => l + ' '.repeat(Math.max(0, w - cps(l)))
function lay(el: unknown, w: number): string[] {
  if (el === null || el === undefined || el === false || el === true) return []
  if (typeof el === 'string' || typeof el === 'number') return wrapText(String(el), w)
  if (Array.isArray(el)) return el.flatMap(c => lay(c, w))
  const e = el as El
  if (e.type === 'Button') return [`[ ${String(e.props?.label ?? '')} ]`]
  // A Progress with no value: its label, with the surface's spinner.
  if (e.type === 'Progress') return [`${String(e.props?.label ?? '')} ⠋`]
  if (e.type === 'Text') {
    const text = textOf(e)
    return String(e.props?.wrap ?? '').startsWith('truncate') ? [Array.from(text).slice(0, w).join('')] : wrapText(text, w)
  }
  if (e.type !== 'Box') return (e.children ?? []).flatMap(c => lay(c, w))
  const ml = Number(e.props?.marginLeft ?? 0) + Number(e.props?.paddingLeft ?? 0)
  const outer = typeof e.props?.width === 'number' ? Math.min(e.props.width, w) : w
  const inner = outer - ml
  const kids = (e.children ?? []).flat(Infinity).filter(k => k !== null && k !== undefined && k !== false)
  let lines: string[]
  if (e.props?.flexDirection !== 'row') lines = kids.flatMap(k => lay(k, inner))
  else if (e.props?.flexWrap === 'wrap') {
    const gap = Number(e.props?.columnGap ?? 0)
    lines = []
    let cur = ''
    for (const k of kids) {
      const piece = lay(k, inner).join(' ')
      const cand = cur === '' ? piece : cur + ' '.repeat(gap) + piece
      if (cur === '' || cps(cand) <= inner) cur = cand
      else {
        lines.push(cur)
        cur = piece
      }
    }
    lines.push(cur)
  } else {
    const fixed = kids.reduce((n: number, k) => n + (typeof (k as El).props?.width === 'number' ? Number((k as El).props!.width) : 0), 0)
    const cols = kids.map(k => {
      const kw = typeof (k as El).props?.width === 'number' ? Number((k as El).props!.width) : Math.max(1, inner - fixed)
      return { kw, ls: lay(k, kw) }
    })
    const h = Math.max(0, ...cols.map(c => c.ls.length))
    lines = Array.from({ length: h }, (_, i) => cols.map((c, j) => (j === cols.length - 1 ? c.ls[i] ?? '' : pad(c.ls[i] ?? '', c.kw))).join(''))
  }
  return lines.map(l => (' '.repeat(ml) + l).trimEnd())
}
const screen = (el: unknown, width = 100) => lay(el, width)

const NOW = Date.parse('2026-12-17T12:00:00.000Z')
const enc = new TextEncoder()
const dec = new TextDecoder()
const COMPOSER: PromptOrigin = { kind: 'composer' }
const DRAFT = 'fix the cards on the community screen'
// The engine shows it as `Prompt dropped by a hook: <reason>`.
const DROP = 'yescoach: checking your prompt first (not sent). See the box above your message.'
const ANSWER = { good: 'clear goal: the cards on the community screen', add: 'which phones · what "fixed" looks like (done-when)', better: 'Fix the CommunityCard layout only. Check iOS and Android.\nDone when: screenshots of both look right.' }
const USAGE = { input_tokens: 300, output_tokens: 80, cache_read_input_tokens: 0, cache_creation_input_tokens: 0 }
const BAND = {
  plugin: 'yescoach',
  component: 'AbovePrompt',
  requestId: 'band',
  props: { hasSurvey: false, isCollapsed: false, isWorking: false, maxRows: 60, bodyColumns: 100, scroll: { offset: 0, bodyRows: 59 }, view: {} },
} as const
const SURFACES = ['terminal', 'desktop'] as const

// `similar` tasks like the draft, `fixups` of them followed by a fix-up in
// their session; each 9M tokens, the fixed-up ones 40M.
function history(similar: number, fixups: number): Turn[] {
  const out: Turn[] = []
  for (let i = 0; i < similar; i++) {
    const ts = NOW - 86_400_000 + i * 600_000
    const base = { sessionId: `hs${i}`, project: 'p', promptChars: 40, ctxAtSend: 50_000, toolCalls: 0, agents: 0, kind: 'ui' as const, files: [], interrupted: false, model: 'm' }
    out.push({ ...base, id: `h${i}`, ts: new Date(ts).toISOString(), excerpt: `${DRAFT} ${i}`, tokens: i < fixups ? 40_000_000 : 9_000_000, fixup: false })
    if (i < fixups) out.push({ ...base, id: `f${i}`, ts: new Date(ts + 60_000).toISOString(), excerpt: 'no, that is wrong', tokens: 1_000_000, fixup: true })
  }
  return out
}

type Answer = ModelCompleteResult | 'reject' | Promise<ModelCompleteResult>
function world(t: Engine, on: On, opts: { history?: Turn[]; answer?: (e: ModelCompleteInput) => Answer; fills?: boolean; suggests?: boolean; welcome?: true; brokenState?: true; ideas?: true; submitFails?: (text: string) => 'reject' | 'drop' | false; usage?: { tokens: number; percent: number }; writeFails?: true; slowLedger?: true } = {}) {
  const clock = mock.clock(on, { now: NOW })
  mock.env(on, { CLAUDE_CONFIG_DIR: '/cfg', HOME: '/h' })
  const files = new Map<string, Uint8Array>()
  const store = new Map<string, unknown>()
  if (!opts.welcome) store.set('welcomeShown', true)
  if (!opts.welcome) store.set('firstRunDone', true)
  // Playbook ideas off unless a test asks for them (their own tests below).
  if (!opts.ideas) store.set('ideaMutes', ['finish-line', 'at-files', 'clear', 'screenshots', 'tests'])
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
  on('store.get', (_, e) => (e.isVersioned ? { value: store.get(e.key), version: store.has(e.key) ? 1 : 0 } : { value: store.get(e.key) }))
  on('store.set', (_, e) => {
    store.set(e.key, JSON.parse(JSON.stringify(e.value)))
    return { value: e.ifVersion === undefined ? undefined : { isSet: true, version: 2 } }
  })
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('command.register', (_, e) => ({ value: { command: e.name } }))
  const logs: string[] = []
  on('ui.log', (_, e) => (logs.push(e.text), { value: undefined }))
  on('settings.read', () => ({ value: {} }))
  on('session.id', () => ({ value: 'sA' }))
  // The session's rows, newest last: each prompt that entered is one.
  const rows: { role: 'user'; text: string; uuid: string; toolUses: [] }[] = []
  on('session.messages', (_, e) => ({ value: e.last === undefined ? rows : rows.slice(-e.last) }))
  on('session.usage', () => ({ value: { startedAt: NOW, context: { window: 200_000, ...(opts.usage ?? {}) }, rateLimits: [] } }))
  // What is in the box now (prompt.read), and paste files written.
  const box = { text: '' }
  on('prompt.read', () => ({ value: { text: box.text, cursor: box.text.length } }) as never)
  on('fs.write', (_, e) => {
    if (opts.writeFails && e.path.includes('/help-')) return { deny: `${e.path} failed: EACCES` }
    if (opts.slowLedger && e.path.includes('/help-')) return new Promise(() => {}) as never
    files.set(e.path, enc.encode(e.text))
    return { value: undefined }
  })
  // The engine beneath: what entered, and the turn each starts inside next(e).
  const entered: { text: string; origin: PromptOrigin }[] = []
  const pictures: number[] = []
  const turns: string[] = []
  on('prompt.submit', async (_, e) => {
    const fails = opts.submitFails?.(e.text)
    if (fails === 'drop') return { drop: 'a hook beneath said no' }
    if (fails === 'reject') throw new Error('the session is ending')
    entered.push({ text: e.text, origin: e.origin })
    if (e.attachments) pictures.push(e.attachments.length)
    rows.push({ role: 'user', text: e.text, uuid: `row-${entered.length}`, toolUses: [] })
    await t.turn.start({ text: e.text, turnId: `turn-${entered.length}` })
    return { text: e.text }
  })
  on('turn.start', (_, e) => (turns.push(e.turnId), { turnId: e.turnId }))
  on('turn.step', async function* (_, e) {
    return {
      turnId: e.turnId, index: e.index, answer: 'done', toolUses: [], stopReason: 'end_turn' as const,
      usage: { input_tokens: 1_000, output_tokens: 2_000, cache_read_input_tokens: 50_000, cache_creation_input_tokens: 0, model: 'm' },
    }
  })
  on('turn.complete', (_, e) => ({ text: e.answer }))
  on('session.measure', (_, e) => ({ changed: e.changed }))
  const suggested: string[] = []
  on('prompt.suggest', (_, e) => (opts.suggests === false ? { isShown: false } : (suggested.push(e.text), { isShown: true })))
  const filled: string[] = []
  on('prompt.fill', (_, e) => (opts.fills === false ? { isFilled: false } : (filled.push(e.text), { isFilled: true })))
  // The review's own state, unreadable: the review path throws.
  if (opts.brokenState) {
    on('state.get', (_, e, next) => (e.key === 'review' ? { deny: 'broken' } : next(e)))
  }
  // The side model.
  const asked: ModelCompleteInput[] = []
  let cut = 0
  on('model.complete', async (_, e, next) => {
    asked.push(e)
    next.signal.addEventListener('abort', () => cut++)
    const a = (opts.answer ?? (() => answered(ANSWER)))(e)
    if (a === 'reject') return { deny: 'offline' }
    return { value: await a }
  })
  const settle = async () => { for (let i = 0; i < 30; i++) await clock.settle() }
  on('prompt.edit', (_, e) => ({ text: e.text.slice(0, e.start) + e.inputText + e.text.slice(e.end), cursor: e.start + e.inputText.length }) as never)
  return {
    box,
    async pass(ms: number) { await clock.advance(ms); await settle() },
    // Typing `input` at the end of `text`.
    async edit(text: string, input: string) {
      box.text = text + input
      await (t.prompt as unknown as { edit: (e: unknown) => Promise<unknown> }).edit({ text, cursor: text.length, start: text.length, end: text.length, inputText: input })
      await settle()
    },
    // 4a: the help ledger lines written so far.
    ledger: () => [...files].filter(([p]) => /\/help-\d{4}-\d{2}\.jsonl$/.test(p)).flatMap(([, b]) => dec.decode(b).split('\n').filter(Boolean).map(l => JSON.parse(l) as Record<string, unknown>)),
    // 4b: the idea log lines written so far.
    ideaLog: () => [...files].filter(([p]) => /\/ideas-\d{4}-\d{2}\.jsonl$/.test(p)).flatMap(([, b]) => dec.decode(b).split('\n').filter(Boolean).map(l => JSON.parse(l) as Record<string, unknown>)),
    store, entered, pictures, turns, suggested, filled, asked, logs, settle,
    cut: () => cut,
    async start() {
      await t.session.start({ cwd: '/work/app', surface: 'terminal', isInteractive: true })
      await settle()
    },
    async submit(text: string, attachments?: { type: 'image' }[]) {
      const r = await t.prompt.submit({ text, wait: false, origin: COMPOSER, ...(attachments ? { attachments } : {}) })
      await settle()
      return r
    },
  }
}

const answered = (o: unknown): ModelCompleteResult => ({ isAnswered: true, text: JSON.stringify(o), usage: USAGE })

async function bandLines(t: Engine, surface: (typeof SURFACES)[number], columns = 100) {
  const ui = await t.ui.mount({ ...BAND, surface, props: { ...BAND.props, bodyColumns: columns } })
  const lines = screen(await ui.drawn(), columns)
  await ui.unmount()
  return lines
}

// Presses a band button, as the person does, on the band as drawn.
async function press(t: Engine, key: string) {
  const ui = await t.ui.mount({ ...BAND, surface: 'terminal' })
  await ui.press({ key })
  await ui.unmount()
}

const RULE = '─'.repeat(60)
// The approved layout: the title over a thin rule, Good and Add one line
// each behind a mark, the better prompt in its own block behind a bar, your
// numbers, and the buttons three spaces apart; a blank line between.
const READY_HEAD = [
  'yescoach · check before you send',
  RULE,
  ' ✓  clear goal: the cards on the community screen',
  ' +  which phones · what "fixed" looks like (done-when)',
  '',
  '    Better prompt',
  '    ┃ Fix the CommunityCard layout only. Check iOS and Android.',
  '    ┃ Done when: screenshots of both look right.',
  '',
]
const BUTTONS = ' [ Use better ]   [ Use mine ]   [ Edit ]   [ 👎 ]   [ Close ]'
const FAILED_LINES = ['yescoach · check before you send', RULE, "    Couldn't review this one.", '']

test('a ?? prompt is dropped (no turn starts) and the band says it is checking', async (t, on) => {
  let release: (r: ModelCompleteResult) => void = () => undefined
  const w = world(t, on, { answer: () => new Promise(res => (release = res)) })
  await w.start()
  const r = await w.submit(`${DRAFT} ??  `)
  expect(r).toEqual({ drop: DROP })
  expect(w.entered).toEqual([])
  expect(w.turns).toEqual([])
  for (const surface of ['terminal'] as const) {
    const ui = await t.ui.mount({ ...BAND, surface })
    expect(screen(await ui.drawn()).join('\n')).toContain('yescoach · checking your prompt…')
    expect(await ui.keepsBeneath()).toBe(true)
    await ui.unmount()
  }
  // The side call: the model from userConfig, a 30 s limit, the draft without the trigger.
  expect(w.asked.length).toBe(1)
  expect(w.asked[0]!.model).toBe('sonnet')
  expect(w.asked[0]!.timeoutMs).toBe(30_000)
  expect(w.asked[0]!.prompt).toContain(`Draft:\n${DRAFT}`)
  expect(w.asked[0]!.prompt).not.toContain('??')
  release(answered(ANSWER))
  await w.settle()
})

test('?? inside a prompt is sent as usual and never reviewed', async (t, on) => {
  const w = world(t, on)
  await w.start()
  await w.submit('what does a ?? b do in JS')
  expect(w.entered.map(e => e.text)).toEqual(['what does a ?? b do in JS'])
  expect(w.asked).toEqual([])
})

test('reviewTrigger and reviewModel come from userConfig', { options: { reviewTrigger: '!!check', reviewModel: 'haiku' } }, async (t, on) => {
  const w = world(t, on)
  await w.start()
  await w.submit(`${DRAFT} ??`)
  expect(w.entered.map(e => e.text)).toEqual([`${DRAFT} ??`])
  expect(await w.submit(`${DRAFT} !!check`)).toEqual({ drop: DROP })
  expect(w.asked[0]!.model).toBe('haiku')
})

test('the draft is scrubbed before the side call', async (t, on) => {
  const w = world(t, on)
  await w.start()
  await w.submit('deploy with password=hunter2 and mail me at a@b.co ??')
  expect(w.asked[0]!.prompt).not.toContain('hunter2')
  expect(w.asked[0]!.prompt).not.toContain('a@b.co')
})

test('once the model answers: Good, Add, Better, the outcome lines and four buttons (10 similar, 2 fixed up)', async (t, on) => {
  const w = world(t, on, { history: history(10, 2) })
  await w.start()
  await w.submit(`${DRAFT}??`)
  for (const surface of ['terminal'] as const) {
    expect(await bandLines(t, surface)).toEqual([
      ...READY_HEAD,
      '    Your 10 similar prompts: 1 in 5 needed a fix-up · usually 9M tokens',
      '    Went OK: 8 of those 10 · usually 9M tokens',
      '',
      BUTTONS,
    ])
  }
  // Up to 3 short past excerpts went with the draft, nothing more.
  expect(w.asked[0]!.prompt.split('\n').filter(l => l.startsWith('"')).length).toBe(3)
})

test('the numbers say tokens after cache, as the score does: usually ≈', async (t, on) => {
  const w = world(t, on, { history: history(10, 2).map(h => ({ ...h, afterCache: h.tokens / 50 })) })
  await w.start()
  await w.submit(`${DRAFT}??`)
  expect(await bandLines(t, 'terminal')).toEqual([
    ...READY_HEAD,
    '    Your 10 similar prompts: 1 in 5 needed a fix-up · usually ≈180k tokens',
    '    Went OK: 8 of those 10 · usually ≈180k tokens',
    '',
    BUTTONS,
  ])
})

test('with 3 similar prompts: no numbers, the one dim line instead', async (t, on) => {
  const w = world(t, on, { history: history(3, 0) })
  await w.start()
  await w.submit(`${DRAFT}??`)
  for (const surface of ['terminal'] as const) {
    expect(await bandLines(t, surface)).toEqual([...READY_HEAD, '    Not enough of your past prompts yet to compare.', '', BUTTONS])
    const ui = await t.ui.mount({ ...BAND, surface })
    expect((await ui.find({ type: 'Text', text: 'Not enough of your past prompts yet to compare.' }))?.props?.dimColor).toBe(true)
    await ui.unmount()
  }
})

test('Use better submits exactly the better prompt, and the band closes', async (t, on) => {
  const w = world(t, on)
  await w.start()
  await w.submit(`${DRAFT}??`)
  await press(t, 'review-better')
  await w.settle()
  expect(w.entered.map(e => e.text)).toEqual([ANSWER.better])
  // As the person's own words, not framed as the plugin's.
  expect(w.entered[0]!.origin).toMatchObject({ kind: 'plugin', asUser: true })
  expect(await bandLines(t, 'terminal')).toEqual([])
})

test('Use mine submits the draft without ??', async (t, on) => {
  const w = world(t, on)
  await w.start()
  await w.submit(`${DRAFT} ??`)
  await press(t, 'review-mine')
  await w.settle()
  expect(w.entered.map(e => e.text)).toEqual([DRAFT])
  expect(await bandLines(t, 'desktop')).toEqual([])
})

test('Edit puts the better prompt in the box, over what it holds; nothing is sent', async (t, on) => {
  const w = world(t, on)
  await w.start()
  await w.submit(`${DRAFT}??`)
  await press(t, 'review-edit')
  await w.settle()
  expect(w.filled).toEqual([ANSWER.better])
  expect(w.suggested).toEqual([])
  expect(w.entered).toEqual([])
  expect(await bandLines(t, 'terminal')).toEqual([])
})

for (const [why, answer] of [
  ['the call rejects', () => 'reject'],
  ['the API errors', () => ({ isAnswered: false, reason: 'api-error', status: 529, error: 'overloaded', usage: USAGE })],
  ['the call times out', () => ({ isAnswered: false, reason: 'aborted', usage: USAGE })],
  ['the reply is not the JSON asked for', () => ({ isAnswered: true, text: 'Sure! Here is my review…', usage: USAGE })],
] as [string, () => Answer][]) {
  test(`${why}: Couldn't review this one, with Use mine and Edit; the draft is not lost`, async (t, on) => {
    const w = world(t, on, { answer })
    await w.start()
    await w.submit(`${DRAFT}??`)
    for (const surface of ['terminal'] as const) {
      expect(await bandLines(t, surface)).toEqual([...FAILED_LINES, ' [ Use mine ]   [ Edit ]   [ Close ]'])
    }
    await press(t, 'review-edit')
    await w.settle()
    expect(w.filled).toEqual([DRAFT])
    expect(w.entered).toEqual([])
  })
}

test('a normal prompt while checking cancels the review; its late answer draws nothing', async (t, on) => {
  let release: (r: ModelCompleteResult) => void = () => undefined
  const w = world(t, on, { answer: () => new Promise(res => (release = res)) })
  await w.start()
  await w.submit(`${DRAFT}??`)
  await w.submit('just fix it')
  expect(w.entered.map(e => e.text)).toEqual(['just fix it'])
  expect(await bandLines(t, 'terminal')).toEqual([])
  release(answered(ANSWER))
  await w.settle()
  // The running call was cut, not left to answer.
  expect(w.cut()).toBe(1)
  for (const surface of SURFACES) expect(await bandLines(t, surface)).toEqual([])
})

test('a ready review closes after your next message', async (t, on) => {
  const w = world(t, on)
  await w.start()
  await w.submit(`${DRAFT}??`)
  expect((await bandLines(t, 'terminal'))[0]).toBe('yescoach · check before you send')
  await w.submit('never mind, do the login page')
  expect(await bandLines(t, 'terminal')).toEqual([])
})

test('a second ?? replaces the first: only the newest review shows', async (t, on) => {
  const releases: ((r: ModelCompleteResult) => void)[] = []
  const w = world(t, on, { answer: () => new Promise(res => releases.push(res)) })
  await w.start()
  await w.submit('first draft about the cards??')
  await w.submit(`${DRAFT}??`)
  releases[1]!(answered(ANSWER))
  await w.settle()
  releases[0]!(answered({ good: 'stale', add: 'stale', better: 'stale' }))
  await w.settle()
  expect((await bandLines(t, 'terminal')).slice(0, READY_HEAD.length)).toEqual(READY_HEAD)
})

test('the review and the why never stack: the newest takes the band', async (t, on) => {
  const w = world(t, on)
  await w.start()
  await w.submit('fix the login bug')
  const s = t.turn.step({ turnId: 'turn-1', index: 0, model: 'm', messageCount: 1 })
  for await (const _ of s) { /* drain */ }
  await s.result
  await t.turn.complete({ answer: 'done', durationMs: 4_000, isAborted: false, turnId: 'turn-1', reason: 'answer' })
  await w.settle()
  await t.command.run({ command: 'coach', args: 'why', origin: COMPOSER, presentation: { isFullscreen: false, columns: 100 } })
  await w.settle()
  expect((await bandLines(t, 'terminal'))[0]).toBe('yescoach · why ≈8k tokens (53k before cache)?')
  await w.submit(`${DRAFT}??`)
  const lines = await bandLines(t, 'terminal')
  expect(lines.some(l => l.startsWith('yescoach · why'))).toBe(false)
  expect(lines[0]).toBe('yescoach · check before you send')
  // And the newest wins the other way too: asking why closes the review.
  await t.command.run({ command: 'coach', args: 'why', origin: COMPOSER, presentation: { isFullscreen: false, columns: 100 } })
  await w.settle()
  const after = await bandLines(t, 'terminal')
  expect(after[0]).toBe('yescoach · why ≈8k tokens (53k before cache)?')
  expect(after.some(l => l.includes('check before you send'))).toBe(false)
})

test('👎 keeps a miss with excerpts of 160 characters at most, and closes', async (t, on) => {
  const long = 'make the community screen cards look right '.repeat(6).trim()
  const better = 'Fix the CommunityCard layout only, on iOS and Android. '.repeat(6).trim()
  const w = world(t, on, { answer: () => answered({ ...ANSWER, better }) })
  await w.start()
  await w.submit(`${long}??`)
  await press(t, 'review-miss')
  await w.settle()
  const misses = w.store.get('reviewMisses') as { ts: number; draft: string; better: string }[]
  expect(misses.length).toBe(1)
  expect(misses[0]!.ts).toBe(NOW)
  expect(Array.from(misses[0]!.draft).length).toBeLessThanOrEqual(160)
  expect(Array.from(misses[0]!.better).length).toBeLessThanOrEqual(160)
  expect(misses[0]!.draft.startsWith('make the community screen cards')).toBe(true)
  expect(w.entered).toEqual([])
  // The review goes; the coach asks what was wrong.
  const after = await bandLines(t, 'terminal')
  expect(after[0]).toBe('What was wrong with it?')
  expect(after.join('\n')).not.toContain('check before you send')
})

test('👎 keeps at most 200 misses, the newest', async (t, on) => {
  const w = world(t, on)
  w.store.set('reviewMisses', Array.from({ length: 200 }, (_, i) => ({ ts: i, draft: `d${i}`, better: `b${i}` })))
  await w.start()
  await w.submit(`${DRAFT}??`)
  await press(t, 'review-miss')
  await w.settle()
  const misses = w.store.get('reviewMisses') as { ts: number; draft: string }[]
  expect(misses.length).toBe(200)
  expect(misses[0]!.draft).toBe('d1')
  expect(misses[199]!.draft).toBe(DRAFT)
})

test('Edit: where the box cannot be filled, the dim suggestion (Tab to take)', async (t, on) => {
  const w = world(t, on, { fills: false })
  await w.start()
  await w.submit(`${DRAFT}??`)
  await press(t, 'review-edit')
  await w.settle()
  expect(w.suggested).toEqual([ANSWER.better])
  expect(await bandLines(t, 'terminal')).toEqual([])
})

test('Edit: where neither takes, the band stays with a line to copy it from above', async (t, on) => {
  const w = world(t, on, { fills: false, suggests: false })
  await w.start()
  await w.submit(`${DRAFT}??`)
  await press(t, 'review-edit')
  await w.settle()
  expect(w.entered).toEqual([])
  for (const surface of ['terminal'] as const) {
    const lines = await bandLines(t, surface)
    expect(lines.slice(-3)).toEqual(['', "    Couldn't put it in the box — copy it from above.", BUTTONS])
    expect(lines.slice(0, READY_HEAD.length)).toEqual(READY_HEAD)
  }
  const ui = await t.ui.mount({ ...BAND, surface: 'terminal' })
  expect((await ui.find({ type: 'Text', text: /copy it from above/ }))?.props?.dimColor).toBe(true)
  await ui.unmount()
  // Its buttons still work.
  await press(t, 'review-mine')
  await w.settle()
  expect(w.entered.map(e => e.text)).toEqual([DRAFT])
})

test('two quick presses of Use better send once', async (t, on) => {
  const w = world(t, on)
  await w.start()
  await w.submit(`${DRAFT}??`)
  const ui = await t.ui.mount({ ...BAND, surface: 'terminal' })
  await Promise.all([ui.press({ key: 'review-better' }), ui.press({ key: 'review-better' }).catch(() => undefined), ui.press({ key: 'review-mine' }).catch(() => undefined)])
  await ui.unmount()
  await w.settle()
  expect(w.entered.map(e => e.text)).toEqual([ANSWER.better])
})

test('a press on a review already cancelled does nothing', async (t, on) => {
  const w = world(t, on)
  await w.start()
  await w.submit(`${DRAFT}??`)
  const ui = await t.ui.mount({ ...BAND, surface: 'terminal' })
  await w.submit('never mind')
  for (const key of ['review-better', 'review-mine', 'review-miss', 'review-edit']) await ui.press({ key }).catch(() => undefined)
  await ui.unmount()
  await w.settle()
  expect(w.entered.map(e => e.text)).toEqual(['never mind'])
  expect(w.filled).toEqual([])
  expect(w.store.get('reviewMisses')).toBeUndefined()
})

const EDIT_BUTTONS = ' [ Edit better ]   [ Edit mine ]   [ 👎 ]   [ Close ]'
test('a draft with an @file mention goes back by the box: Edit better and Edit mine', async (t, on) => {
  const w = world(t, on)
  await w.start()
  const draft = `${DRAFT} in @src/CommunityCard.tsx`
  await w.submit(`${draft}??`)
  expect((await bandLines(t, 'terminal')).at(-1)).toBe(EDIT_BUTTONS)
  await press(t, 'review-edit-mine')
  await w.settle()
  expect(w.filled).toEqual([draft])
  expect(w.entered).toEqual([])
  // An email is no mention.
  await w.submit('mail the cards to a@b.co ??')
  expect((await bandLines(t, 'terminal')).at(-1)).toBe(BUTTONS)
})

test('a failed review of a draft with a mention: Edit mine alone', async (t, on) => {
  const w = world(t, on, { answer: () => 'reject' })
  await w.start()
  await w.submit('fix @src/a.ts ??')
  expect(await bandLines(t, 'terminal')).toEqual([...FAILED_LINES, ' [ Edit mine ]   [ Close ]'])
})

test('the hook failing on a ?? prompt still holds it back; other prompts go on', async (t, on) => {
  const w = world(t, on, { brokenState: true })
  await w.start()
  expect(await w.submit(`${DRAFT}??`)).toEqual({ drop: DROP })
  expect(w.turns).toEqual([])
  expect(w.logs.some(l => l.startsWith('yescoach review hook failed'))).toBe(true)
  await w.submit('fix the login bug')
  expect(w.entered.map(e => e.text)).toEqual(['fix the login bug'])
})

test('a prompt sent with Use better is the person\'s: it is scored', async (t, on) => {
  const w = world(t, on)
  await w.start()
  await w.submit(`${DRAFT}??`)
  await press(t, 'review-better')
  await w.settle()
  const s = t.turn.step({ turnId: 'turn-1', index: 0, model: 'm', messageCount: 1 })
  for await (const _ of s) { /* drain */ }
  await s.result
  await t.turn.complete({ answer: 'done', durationMs: 4_000, isAborted: false, turnId: 'turn-1', reason: 'answer' })
  await w.settle()
  expect(w.logs.some(l => l.startsWith('yescoach:score kept'))).toBe(true)
})

// Its row is a plugin's (yescoach, as the person's words), yet theirs: the
// score shows on it where rows are drawn again (fullscreen, desktop), and
// once only (the closing line leaves it to the row).
test('the score of a prompt sent with Use better shows on its row in fullscreen and desktop', async (t, on) => {
  const w = world(t, on, { history: history(10, 2) })
  await w.start()
  await w.submit(`${DRAFT}??`)
  await press(t, 'review-better')
  await w.settle()
  const s = t.turn.step({ turnId: 'turn-1', index: 0, model: 'm', messageCount: 1 })
  for await (const _ of s) { /* drain */ }
  await s.result
  await t.turn.complete({ answer: 'done', durationMs: 4_000, isAborted: false, turnId: 'turn-1', reason: 'answer' })
  await w.settle()
  const FULL = { columns: 100, rows: 40, isFullscreen: true }
  for (const surface of ['terminal'] as const) {
    const row = await t.ui.mount({ plugin: 'yescoach', component: 'UserMessage', requestId: 'row-1', surface, viewport: FULL, props: { text: ANSWER.better, origin: { kind: 'plugin', name: 'yescoach', asUser: true }, isExpanded: false } })
    expect((await row.find({ type: 'Text', text: /tokens/ }))?.text).toMatch(/^≈\d+k tokens \(\d+k before cache\)$/)
    await row.unmount()
  }
  const dur = await t.ui.mount({ plugin: 'yescoach', component: 'TurnDuration', requestId: 'd1', surface: 'terminal', viewport: FULL, props: { word: 'Baked', durationMs: 4_000 } })
  expect(await dur.find({ type: 'Text', text: /tokens/ })).toBeUndefined()
  await dur.unmount()
})

// Never lose the person's text: a send that fails puts the review back, its
// buttons free again, with a line to copy it from above.
for (const how of ['reject', 'drop'] as const) {
  test(`a Use better or Use mine whose send fails (${how}) puts the review back; a press after sends`, async (t, on) => {
    let failing = true
    const w = world(t, on, { submitFails: () => (failing ? how : false) })
    await w.start()
    await w.submit(`${DRAFT}??`)
    await press(t, 'review-better')
    await w.settle()
    expect(w.entered).toEqual([])
    for (const surface of ['terminal'] as const) {
      const lines = await bandLines(t, surface)
      expect(lines.slice(0, READY_HEAD.length)).toEqual(READY_HEAD)
      expect(lines.slice(-3)).toEqual(['', "    Couldn't send it — press again, or copy it from above.", BUTTONS])
    }
    expect(w.logs.some(l => l.startsWith('yescoach review: the send failed'))).toBe(true)
    await press(t, 'review-mine')
    await w.settle()
    expect(w.entered).toEqual([])
    expect((await bandLines(t, 'terminal')).at(-1)).toBe(BUTTONS)
    failing = false
    await press(t, 'review-mine')
    await w.settle()
    expect(w.entered.map(e => e.text)).toEqual([DRAFT])
    expect(await bandLines(t, 'terminal')).toEqual([])
  })
}

test('a better prompt that ends with the trigger is sent without it', async (t, on) => {
  const w = world(t, on, { answer: () => answered({ ...ANSWER, better: 'Fix the CommunityCard layout??' }) })
  await w.start()
  await w.submit(`${DRAFT}??`)
  await press(t, 'review-better')
  await w.settle()
  expect(w.entered.map(e => e.text)).toEqual(['Fix the CommunityCard layout'])
})

test('Your similar prompts counts your asks, not the fix-ups after them', async (t, on) => {
  // 10 asks, 2 followed by a fix-up worded like the ask.
  const h = history(10, 2).map(x => (x.fixup ? { ...x, excerpt: `${DRAFT} again` } : x))
  const w = world(t, on, { history: h })
  await w.start()
  await w.submit(`${DRAFT}??`)
  expect((await bandLines(t, 'terminal')).find(l => l.includes('similar prompts'))).toBe('    Your 10 similar prompts: 1 in 5 needed a fix-up · usually 9M tokens')
})

test('5a: a review takes the slot from the first-run welcome; the two never stack', async (t, on) => {
  const w = world(t, on, { welcome: true })
  await w.start()
  const head = welcomeLines()[0]!
  // The welcome's first line is wider than the band: it wraps.
  expect((await bandLines(t, 'terminal')).join(' ')).toContain(head)
  await w.submit(`${DRAFT}??`)
  const lines = await bandLines(t, 'terminal')
  expect(lines.join(' ')).not.toContain(head)
  expect(lines).toContain('yescoach · check before you send')
})

// ---- The approved layout at other widths and in other languages.

test('thinking: the title with its spinner, over the rule', async (t, on) => {
  let release: (r: ModelCompleteResult) => void = () => undefined
  const w = world(t, on, { answer: () => new Promise(res => (release = res)) })
  await w.start()
  await w.submit(`${DRAFT}??`)
  expect(await bandLines(t, 'terminal')).toEqual(['yescoach · checking your prompt… ⠋', RULE, ' [ Close ]'])
  release(answered(ANSWER))
  await w.settle()
})

test('Good is green and Add amber, in the theme\'s colors; the bar and the rule are dim', async (t, on) => {
  const w = world(t, on)
  await w.start()
  await w.submit(`${DRAFT}??`)
  const ui = await t.ui.mount({ ...BAND, surface: 'terminal' })
  expect((await ui.find({ type: 'Text', text: '✓' }))?.props?.color).toBe('success')
  expect((await ui.find({ type: 'Text', text: '+' }))?.props?.color).toBe('warning')
  for (const bar of await ui.findAll({ type: 'Text', text: '┃' })) expect(bar.props?.dimColor).toBe(true)
  expect((await ui.find({ type: 'Text', text: RULE }))?.props?.dimColor).toBe(true)
  await ui.unmount()
})

test('a narrow band (40 cells): nothing overflows, long lines wrap inside their block, the buttons flow on', async (t, on) => {
  const answer = {
    good: 'Clear question: you want to know what changed.',
    add: 'Say which update you mean, and how short the answer should be.',
    better: 'What is the update on (the task or part you mean)?\nLook only at (that part) and answer in 5 lines or fewer.\nDone when I know what changed and what is left.',
  }
  const w = world(t, on, { history: history(10, 2), answer: () => answered(answer) })
  await w.start()
  await w.submit(`${DRAFT}??`)
  const lines = await bandLines(t, 'terminal', 40)
  expect(lines).toEqual([
    'yescoach · check before you send',
    '─'.repeat(40),
    ' ✓  Clear question: you want to know',
    '    what changed.',
    ' +  Say which update you mean, and how',
    '    short the answer should be.',
    '',
    // This rewrite is not about the draft: the person's words stay.
    '    Better prompt · your words, with',
    '    this added under them',
    '    ┃ Look only at (that part) and',
    '    ┃ answer in a few lines.',
    '    ┃ Done when I know what changed and',
    '    ┃ what is left.',
    '',
    '    Your 10 similar prompts: 1 in 5',
    '    needed a fix-up · usually 9M tokens',
    '    Went OK: 8 of those 10 · usually 9M',
    '    tokens',
    '',
    ' [ Use better ]   [ Use mine ]',
    ' [ Edit ]   [ 👎 ]   [ Close ]',
  ])
  for (const l of lines) expect(cps(l)).toBeLessThanOrEqual(40)
})

test('a Hindi review: Good and Add cut to 12 words at a word, the better prompt as written', async (t, on) => {
  const answer = {
    good: 'साफ़ सवाल है कि आप जानना चाहते हैं क्या बदला है और कब तक बदलेगा',
    add: 'कौन सा काम, और जवाब कितना छोटा हो',
    better: 'सिर्फ़ CommunityCard का layout ठीक करो।\niOS और Android दोनों पर देखो।',
  }
  const w = world(t, on, { answer: () => answered(answer) })
  await w.start()
  await w.submit('कार्ड ठीक करो ??')
  expect(await bandLines(t, 'terminal')).toEqual([
    'yescoach · check before you send',
    RULE,
    ' ✓  साफ़ सवाल है कि आप जानना चाहते हैं क्या बदला है और…',
    ' +  कौन सा काम, और जवाब कितना छोटा हो',
    '',
    '    Better prompt',
    '    ┃ सिर्फ़ CommunityCard का layout ठीक करो।',
    '    ┃ iOS और Android दोनों पर देखो।',
    '',
    '    Not enough of your past prompts yet to compare.',
    '',
    BUTTONS,
  ])
})

test('Went OK shows only when it differs: all 10 went OK, so one line', async (t, on) => {
  const w = world(t, on, { history: history(10, 0) })
  await w.start()
  await w.submit(`${DRAFT}??`)
  const lines = await bandLines(t, 'terminal')
  expect(lines.filter(l => l.includes('similar prompts') || l.includes('Went OK'))).toEqual(['    Your 10 similar prompts: none needed a fix-up · usually 9M tokens'])
})

const HINT_ROW = { plugin: 'yescoach', component: 'PromptHint', requestId: 'hint', props: { isDraft: false, isWorking: false, hint: '? for shortcuts' } } as const

test('a review in a folded band: a dim line under the input says how to open it; unfolded, it goes', async (t, on) => {
  let release: (r: ModelCompleteResult) => void = () => undefined
  const w = world(t, on, { answer: () => new Promise(res => (release = res)) })
  on('ui.render', { component: 'PromptHint' }, ($, e) => {
    const { Text } = $.ui.resolve(e)
    return <Text>{e.props.tail ? `${e.props.hint} ${e.props.tail}` : e.props.hint}</Text>
  })
  await w.start()
  await w.submit(`${DRAFT} ??`)
  const folded = await t.ui.mount({ ...BAND, surface: 'terminal', props: { ...BAND.props, isCollapsed: true } })
  await folded.drawn()
  await folded.unmount()
  const hint = await t.ui.mount({ ...HINT_ROW, surface: 'terminal' })
  expect(screen(await hint.drawn()).join('\n')).toContain('yescoach: your coach box is folded · ctrl+x ctrl+a to open it')
  await hint.unmount()
  const open = await t.ui.mount({ ...BAND, surface: 'terminal' })
  await open.drawn()
  await open.unmount()
  const after = await t.ui.mount({ ...HINT_ROW, surface: 'terminal' })
  expect(screen(await after.drawn()).join('\n')).not.toContain('folded')
  await after.unmount()
  release(answered({ good: 'g', add: 'a', better: 'b' }))
})

test('a playbook idea under the + line, from Claude\'s docs; 👎 on the review does not mute the idea', async (t, on) => {
  const w = world(t, on, { ideas: true, answer: () => answered(ANSWER) })
  await w.start()
  await w.submit(`${DRAFT} ??`)
  const lines = await bandLines(t, 'terminal')
  expect(lines.join('\n')).toContain("From Claude's docs: Claude stops when the work looks done.")
  await press(t, 'review-miss')
  expect(w.store.get('ideaMutes')).toBeUndefined()
  await w.submit(`${DRAFT} ??`)
  expect((await bandLines(t, 'terminal')).join('\n')).toContain("From Claude's docs")
})

test('Why? on the tip opens its why over the review; Got it brings the review back; 👎 mutes the idea', async (t, on) => {
  const w = world(t, on, { ideas: true, answer: () => answered(ANSWER) })
  await w.start()
  await w.submit(`${DRAFT} ??`)
  await press(t, 'review-why')
  const why = (await bandLines(t, 'terminal')).join('\n')
  expect(why).toContain('yescoach · why "Say what "done" looks like"?')
  expect(why).toContain('Idea     Claude stops when the work looks done.')
  expect(why).not.toContain('Better prompt')
  await press(t, 'tip-got')
  expect((await bandLines(t, 'terminal')).join('\n')).toContain('Better prompt')
  await press(t, 'review-why')
  await press(t, 'tip-miss')
  expect(w.store.get('ideaMutes')).toEqual(['finish-line'])
})

test('Close dismisses the review in every state', async (t, on) => {
  let release: (r: ModelCompleteResult) => void = () => undefined
  const w = world(t, on, { answer: () => new Promise(res => (release = res)) })
  await w.start()
  await w.submit(`${DRAFT} ??`)
  await press(t, 'review-close')
  expect((await bandLines(t, 'terminal')).join('\n')).not.toContain('yescoach · check')
  release(answered(ANSWER))
  await w.settle()
  expect((await bandLines(t, 'terminal')).join('\n')).not.toContain('Better prompt')
  const w2 = await w.submit(`${DRAFT} ??`)
  void w2
  await w.settle()
  await press(t, 'review-close')
  expect((await bandLines(t, 'terminal')).join('\n')).not.toContain('Better prompt')
})

// ---- Plan 3: guards before send (the big-paste guard needs no context figures).
const BIG = ['fix this crash', ...Array.from({ length: 50 }, (_, i) => `ok line ${i}`), 'TypeError: cannot read token', ...Array.from({ length: 320 }, (_, i) => `ok tail ${i}`)].join('\n')

test('guards: a big paste is held with its numbers; Send anyway sends it once, unchecked', async (t, on) => {
  const w = world(t, on)
  await w.start()
  const r = await w.submit(BIG)
  expect('drop' in r && r.drop).toBe('yescoach: one thing before this goes (it was not sent yet)')
  expect(w.entered).toEqual([])
  const lines = (await bandLines(t, 'terminal')).join('\n')
  expect(lines).toContain("You're pasting 372 lines")
  const ui = await t.ui.mount({ ...BAND, surface: 'terminal' })
  await ui.press({ key: 'guard-send' })
  await ui.unmount()
  await w.settle()
  expect(w.entered.map(e => e.text)).toEqual([BIG])
})

test('guards: Esc or Close puts the held prompt back in the box — never lost; Keep only the error part trims it', async (t, on) => {
  const w = world(t, on)
  await w.start()
  await w.submit(BIG)
  const ui = await t.ui.mount({ ...BAND, surface: 'terminal' })
  await ui.press({ key: 'guard-close' })
  await w.settle()
  expect(w.filled.at(-1)).toBe(BIG)
  // Sent from the box after a Close: not held again.
  await w.submit(BIG)
  expect(w.entered.map(e => e.text)).toEqual([BIG])
  await ui.unmount()
})

test('guards: Keep only the error part puts the ask and the error lines in the box', async (t, on) => {
  const w = world(t, on)
  await w.start()
  await w.submit(BIG)
  const ui = await t.ui.mount({ ...BAND, surface: 'terminal' })
  await ui.press({ key: 'guard-trim' })
  await ui.unmount()
  await w.settle()
  const out = w.filled.at(-1)!
  expect(out.startsWith('fix this crash')).toBe(true)
  expect(out).toContain('TypeError: cannot read token')
  expect(out.split('\n').length).toBeLessThan(15)
})

test('guards: a check that fails sends the prompt as typed', async (t, on) => {
  const w = world(t, on)
  on('state.get', (_, e, next) => (e.key === 'guard' ? { deny: 'broken' } : next(e)))
  await w.start()
  await w.submit(BIG)
  expect(w.entered.map(e => e.text)).toEqual([BIG])
})

test('guards: never while the ?? review is open; /coach guards off turns them off', async (t, on) => {
  const w = world(t, on)
  await w.start()
  await w.submit(`${DRAFT}??`)
  await w.submit(BIG)
  expect(w.entered.map(e => e.text)).toEqual([BIG])
})

test('guards: /coach guards off turns them off', async (t, on) => {
  const w = world(t, on)
  w.store.set('guardsOff', true)
  await w.start()
  await w.submit(BIG)
  expect(w.entered.map(e => e.text)).toEqual([BIG])
})

test('?? knows this chat: a draft going on with it carries the last asks; a new topic carries none', async (t, on) => {
  const w = world(t, on)
  await w.start()
  await w.submit('add the rsvp button to the event screen')
  await w.submit('test the flow we just built??')
  expect(w.asked.at(-1)!.prompt).toContain('This chat (to understand the draft, not to copy from):')
  expect(w.asked.at(-1)!.prompt).toContain('You asked: "add the rsvp button to the event screen"')
  await w.submit('write a DSR for today from the git logs??')
  expect(w.asked.at(-1)!.prompt).not.toContain('This chat')
})

// ---- Final review 2026-12-22 (C1, I1, I2, I4)
test('guards (C1): a prompt with an image is never held — the image cannot come back from the box', async (t, on) => {
  const w = world(t, on)
  await w.start()
  await w.submit(BIG, [{ type: 'image' }])
  expect(w.entered.map(e => e.text)).toEqual([BIG])
})

test('guards (I1): a new prompt sent past a held band clears it; Esc never replaces a draft the person is typing', async (t, on) => {
  const w = world(t, on)
  await w.start()
  await w.submit(BIG)
  await w.submit('add a logout button to the settings screen')
  expect(w.entered.map(e => e.text)).toEqual(['add a logout button to the settings screen'])
  expect((await bandLines(t, 'terminal')).join('\n')).not.toContain("You're pasting")
  await w.submit(`${BIG}\nagain`)
  w.box.text = 'my half-typed next ask'
  const ui = await t.ui.mount({ ...BAND, surface: 'terminal' })
  await ui.press({ key: 'guard-close' })
  await ui.unmount()
  await w.settle()
  expect(w.filled.includes(`${BIG}\nagain`)).toBe(false)
})

const ASK_LAST = [...Array.from({ length: 200 }, (_, i) => `ok line ${i}`), 'Error: token expired', ...Array.from({ length: 150 }, (_, i) => `ok tail ${i}`), 'fix this, it breaks on login'].join('\n')
test('guards (I2): Keep only the error part and Save to a file keep the ask typed under the paste', async (t, on) => {
  const w = world(t, on)
  await w.start()
  await w.submit(ASK_LAST)
  let ui = await t.ui.mount({ ...BAND, surface: 'terminal' })
  await ui.press({ key: 'guard-trim' })
  await ui.unmount()
  await w.settle()
  expect(w.filled.at(-1)).toContain('fix this, it breaks on login')
  expect(w.filled.at(-1)).toContain('Error: token expired')
  await w.submit(`${ASK_LAST}\nplease`)
  ui = await t.ui.mount({ ...BAND, surface: 'terminal' })
  await ui.press({ key: 'guard-file' })
  await ui.unmount()
  await w.settle()
  expect(w.filled.at(-1)).toContain('please')
  expect(w.filled.at(-1)).toContain('read only the parts you need')
})

test('guards (I4): after Send anyway, the full-chat band does not come back for every prompt in that chat', async (t, on) => {
  const w = world(t, on, { usage: { tokens: 160_000, percent: 80 } })
  await w.start()
  await w.submit('add a logout button to the settings screen')
  expect(w.entered).toEqual([])
  const ui = await t.ui.mount({ ...BAND, surface: 'terminal' })
  await ui.press({ key: 'guard-send' })
  await ui.unmount()
  await w.settle()
  await w.submit('now make the profile photo round on the same screen')
  expect(w.entered.map(e => e.text)).toEqual(['add a logout button to the settings screen', 'now make the profile photo round on the same screen'])
})

// ---- 4a: every sent prompt notes its own habits and the help it got.
test('ledger: a plain typed prompt writes one line with its own habits and no help', async (t, on) => {
  const w = world(t, on)
  await w.start()
  const text = 'add a logout button, done when it shows on the settings screen'
  await w.submit(text)
  const l = w.ledger()
  expect(l.length).toBe(1)
  expect(l[0]!.habits).toEqual(habitsIn(text))
  expect((l[0]!.habits as string[]).length).toBeGreaterThan(0)
  expect(l[0]!.hint ?? l[0]!.review ?? l[0]!.guard).toBeUndefined()
  expect(l[0]!.hash).toBe(textHash(text))
})

test('ledger: Use better writes review better; Use mine writes mine; Close then a typed prompt writes closed', async (t, on) => {
  const w = world(t, on)
  await w.start()
  await w.submit(`${DRAFT}??`)
  await press(t, 'review-better')
  await w.settle()
  await w.submit(`${DRAFT} again??`)
  await press(t, 'review-mine')
  await w.settle()
  await w.submit(`${DRAFT} once more??`)
  await press(t, 'review-close')
  await w.settle()
  await w.submit('ok just make the cards smaller')
  expect(w.ledger().map(l => l.review)).toEqual(['better', 'mine', 'closed'])
})

test('ledger: a held guard then Send anyway writes the guard choice', async (t, on) => {
  const w = world(t, on)
  await w.start()
  await w.submit(BIG)
  await press(t, 'guard-send')
  await w.settle()
  expect(w.ledger().map(l => l.guard)).toEqual([{ id: 'paste', choice: 'send' }])
})

test('ledger: a dropped prompt (?? or held) writes nothing; a write failure never blocks the prompt', async (t, on) => {
  const w = world(t, on, { writeFails: true })
  await w.start()
  await w.submit(`${DRAFT}??`)
  await w.submit(BIG)
  expect(w.ledger()).toEqual([])
  await w.submit('add a logout button to settings')
  expect(w.entered.map(e => e.text)).toContain('add a logout button to settings')
  expect(w.ledger()).toEqual([])
})

test('I6: a slow ledger write never holds the prompt up', async (t, on) => {
  const w = world(t, on, { slowLedger: true })
  await w.start()
  await w.submit('add a logout button to settings')
  expect(w.entered.map(e => e.text)).toEqual(['add a logout button to settings'])
})

// ---- 4b: an idea at the ?? box is logged (shown or held back) only when the review shows.
test('4b: the ?? box logs its idea once per review shown; a failed review logs none', async (t, on) => {
  const w = world(t, on, { ideas: true, answer: () => answered(ANSWER) })
  await w.start()
  await w.submit(`${DRAFT} ??`)
  const log = w.ideaLog()
  expect(log.length).toBe(1)
  expect(log[0]).toMatchObject({ idea: 'finish-line' })
  const shown = (await bandLines(t, 'terminal')).join('\n').includes("From Claude's docs")
  expect(log[0]!.shown).toBe(shown)
})

test('4b: a failed review logs no idea', async (t, on) => {
  const w = world(t, on, { ideas: true, answer: () => ({ isAnswered: false, reason: 'aborted', usage: USAGE }) as ModelCompleteResult })
  await w.start()
  await w.submit(`${DRAFT} ??`)
  expect(w.ideaLog()).toEqual([])
})

test('final M2: a review cancelled while checking logs no idea, even when its answer comes back', async (t, on) => {
  let release: (r: ModelCompleteResult) => void = () => undefined
  const w = world(t, on, { ideas: true, answer: () => new Promise(res => (release = res)) })
  await w.start()
  await w.submit(`${DRAFT} ??`)
  await w.submit('just fix it')
  release(answered(ANSWER))
  await w.settle()
  expect(w.ideaLog()).toEqual([])
})

const LONG_DRAFT = `${'the price on the summary stays old when guests change. '.repeat(12)}\n\ndont touch the login screens`
test('a long draft: Use better sends the full rewrite, line breaks kept', async (t, on) => {
  const better = 'Fix the summary price:\n1. Update the price when guests change; now it stays old.\n\nDo not touch the login screens.\nDone when the price updates at once.'
  const w = world(t, on, { answer: () => answered({ good: 'clear bug', add: 'when it is done', better, extra: '' }) })
  await w.start()
  await w.submit(`${LONG_DRAFT} ??`)
  const text = (await bandLines(t, 'terminal')).join('\n')
  expect(text).toContain('┃ 1. Update the price when guests change')
  expect(text).toContain('┃ Do not touch the login screens.')
  await press(t, 'review-better')
  await w.settle()
  expect(w.entered.map(e => e.text)).toEqual([better])
})

test('a long rewrite that lost a limit: their words stay, with the lines added under them', async (t, on) => {
  const w = world(t, on, { answer: () => answered({ good: 'clear bug', add: 'when it is done', better: 'Update the summary price when guests change.', extra: 'Done when the price updates at once.' }) })
  await w.start()
  await w.submit(`${LONG_DRAFT} ??`)
  const text = (await bandLines(t, 'terminal')).join('\n')
  expect(text).toContain('your words, with this added under them')
  expect(text).toContain('┃ Done when the price updates at once.')
  await press(t, 'review-better')
  await w.settle()
  expect(w.entered.map(e => e.text)).toEqual([`${LONG_DRAFT}\n\nDone when the price updates at once.`])
})

// 2026-12-24: the author changed the prompt, checked again, and saw the older one.
test('a checked prompt goes back without its ??; once it is changed, the old review loses its buttons and says so', async (t, on) => {
  const w = world(t, on)
  await w.start()
  w.box.text = `${DRAFT} ??`
  await w.submit(`${DRAFT} ??`)
  await w.pass(300)
  expect(w.filled).toEqual([DRAFT])
  expect((await bandLines(t, 'terminal')).join('\n')).toContain('Use better')
  await w.edit(DRAFT, ' and the header')
  const text = (await bandLines(t, 'terminal')).join('\n')
  expect(text).toContain('You changed your prompt since')
  expect(text).not.toContain('Use better')
  expect(text).not.toContain('Use mine')
  expect(text).toContain('[ Close ]')
})

// 2026-12-24: Claude Desktop hosts the session, so a typed prompt arrives as `sdk` there; ?? was ignored.
test('?? works in Claude Desktop (origin sdk, the app attached), never for a script', async (t, on) => {
  let surfaces: string[] = []
  on('session.surfaces' as never, (() => ({ value: surfaces })) as never)
  const w = world(t, on)
  await w.start()
  const send = async () => { const r = await t.prompt.submit({ text: `${DRAFT} ??`, wait: false, origin: { kind: 'sdk' } }); await w.settle(); return r }
  await send()
  expect(w.entered.length).toBe(1)
  expect(w.asked).toEqual([])
  surfaces = ['desktop']
  expect(await send()).toEqual({ drop: DROP })
  expect(w.asked.length).toBe(1)
})

test('/coach takes its word in any case: /coach Doctor opens the doctor', async (t, on) => {
  on('session.surfaces' as never, (() => ({ value: ['desktop'] })) as never)
  const w = world(t, on)
  await w.start()
  const r = await t.command.run({ command: 'coach', args: 'Doctor' } as never)
  await w.settle()
  expect((r as { text?: string }).text).toContain('yescoach doctor')
  expect((await bandLines(t, 'desktop')).join('\n')).toContain('Type any word in the message box')
})

test('Claude Desktop empties the box at ??: the prompt is put back, without its ??; a terminal box the person emptied stays empty', async (t, on) => {
  let surfaces = ['desktop']
  on('session.surfaces' as never, (() => ({ value: surfaces })) as never)
  const w = world(t, on)
  await w.start()
  w.box.text = ''
  await w.submit(`${DRAFT} ??`)
  await w.pass(300)
  expect(w.filled).toEqual([DRAFT])
  surfaces = ['terminal']
  await w.submit(`${DRAFT} ??`)
  await w.pass(300)
  expect(w.filled).toEqual([DRAFT])
})

// 2026-12-24: a picture sent with ?? was lost. The prompt waits instead, and goes on with it.
test('?? with a picture: the check sees it, and Send better sends the prompt on with the picture still attached', async (t, on) => {
  const w = world(t, on)
  await w.start()
  const sent = t.prompt.submit({ text: `${DRAFT} ??`, wait: false, origin: COMPOSER, attachments: [{ type: 'image', mediaType: 'image/png', filename: 'cards.png' }] })
  for (let i = 0; i < 4; i++) await w.pass(250)
  expect(w.entered).toEqual([])
  expect(JSON.stringify(w.asked[0]!.prompt)).toContain('cards.png')
  expect((await bandLines(t, 'terminal')).join('\n')).toContain('Send better')
  await press(t, 'review-better')
  for (let i = 0; i < 4; i++) await w.pass(250)
  await sent
  expect(w.entered.map(e => e.text)).toEqual([ANSWER.better])
  expect(w.pictures).toEqual([1])
})

test('?? with a picture: Cancel sends nothing', async (t, on) => {
  const w = world(t, on)
  await w.start()
  const sent = t.prompt.submit({ text: `${DRAFT} ??`, wait: false, origin: COMPOSER, attachments: [{ type: 'image' }] })
  for (let i = 0; i < 4; i++) await w.pass(250)
  await press(t, 'review-close')
  for (let i = 0; i < 4; i++) await w.pass(250)
  expect(await sent).toEqual({ drop: 'yescoach: not sent, you cancelled the check.' })
  expect(w.entered).toEqual([])
})

// 2026-12-24: the author sent it from the band and had to erase the old words by hand.
for (const [button, label] of [['review-better', 'Use better'], ['review-mine', 'Use mine']] as const) {
  test(`${label} empties the box of the draft it came from`, async (t, on) => {
    const w = world(t, on)
    await w.start()
    w.box.text = DRAFT
    await w.submit(`${DRAFT} ??`)
    await press(t, button)
    await w.settle()
    expect(w.entered.length).toBe(1)
    expect(w.filled.at(-1)).toBe('')
  })
}

test('other words in the box are never cleared by Use better', async (t, on) => {
  const w = world(t, on)
  await w.start()
  await w.submit(`${DRAFT} ??`)
  w.box.text = 'my next ask'
  await press(t, 'review-better')
  await w.settle()
  expect(w.filled).not.toContain('')
})

test('a size the model made up is not shown or sent', async (t, on) => {
  const w = world(t, on, { answer: () => answered({ ...ANSWER, better: `${ANSWER.better} Answer in 3 points.` }) })
  await w.start()
  await w.submit(`${DRAFT} ??`)
  await press(t, 'review-better')
  await w.settle()
  expect(w.entered[0]!.text).toContain('Answer in a few points.')
})

// ---- 2026-12-24: the same check as a card in an app.
const pressIn = async (t: Engine, key: string) => {
  const ui = await t.ui.mount({ ...BAND, surface: 'desktop' })
  await ui.press({ key })
  await ui.unmount()
}
const cardText = async (t: Engine) => (await bandLines(t, 'desktop')).join('\n')

test('desktop: the card says what is good and missing; Put in my box fills it and sends nothing; a line taken out stays out', async (t, on) => {
  const better = `${DRAFT}.\nShow me before and after screenshots on a small phone.`
  const w = world(t, on, { answer: () => answered({ ...ANSWER, better }) })
  await w.start()
  await w.submit(`${DRAFT} ??`)
  const text = await cardText(t)
  for (const x of ['Your prompt, checked', '✓ Good', 'Next time', 'Put in my box', 'Send my original', 'Not helpful?']) expect(text).toContain(x)
  await pressIn(t, 'review-off-1')
  await w.settle()
  expect(await cardText(t)).not.toContain('before and after')
  expect(await cardText(t)).toContain('Put lines back')
  await pressIn(t, 'review-better')
  await w.settle()
  expect(w.filled.at(-1)).toBe(`${DRAFT}.`)
  expect(w.entered).toEqual([])
  expect(await bandLines(t, 'desktop')).toEqual([])
})

test('desktop: a changed prompt offers Check again, which checks the new one', async (t, on) => {
  const w = world(t, on)
  await w.start()
  w.box.text = DRAFT
  await w.submit(`${DRAFT} ??`)
  await w.edit(DRAFT, ' and the header')
  expect(await cardText(t)).toContain('this check is old')
  expect(await cardText(t)).not.toContain('Put in my box')
  await pressIn(t, 'review-again')
  await w.settle()
  expect(w.asked.length).toBe(2)
  expect(w.asked[1]!.prompt).toContain('and the header')
})

test('desktop: a check that failed can be tried again, and the prompt can go as it is', async (t, on) => {
  const w = world(t, on, { answer: () => 'reject' })
  await w.start()
  await w.submit(`${DRAFT} ??`)
  const text = await cardText(t)
  expect(text).toContain('I could not check this one')
  expect(text).toContain('Try again')
  await pressIn(t, 'review-mine')
  await w.settle()
  expect(w.entered.map(e => e.text)).toEqual([DRAFT])
})

test('the full check turned off in the settings: ?? is sent as typed', async (t, on) => {
  const w = world(t, on)
  w.store.set('coachSettings', { review: false })
  await w.start()
  await w.submit(`${DRAFT} ??`)
  expect(w.asked).toEqual([])
  expect(w.entered.map(e => e.text)).toEqual([`${DRAFT} ??`])
})

test('Not helpful?: Too many goes down one step and says so; Undo brings it back', async (t, on) => {
  const w = world(t, on)
  await w.start()
  await w.submit(`${DRAFT} ??`)
  await pressIn(t, 'review-miss')
  await w.settle()
  await pressIn(t, 'feedback-many')
  await w.settle()
  expect((w.store.get('coachSettings') as { often: string }).often).toBe('quiet')
  expect(await cardText(t)).toContain('I will speak up less')
  await pressIn(t, 'feedback-undo')
  await w.settle()
  expect((w.store.get('coachSettings') as { often: string }).often).toBe('normal')
  expect(await bandLines(t, 'desktop')).toEqual([])
})

test('Not helpful?: Wrong for this prompt is kept, short and scrubbed', async (t, on) => {
  const w = world(t, on)
  await w.start()
  await w.submit(`${DRAFT} ??`)
  await pressIn(t, 'review-miss')
  await w.settle()
  await pressIn(t, 'feedback-wrong')
  await w.settle()
  const f = w.store.get('coachFeedback') as { wrong: { kind: string; draft: string }[] }
  expect(f.wrong.map(x => [x.kind, x.draft])).toEqual([['review', DRAFT]])
})

// ---- 2026-12-24: a question, only when the check cannot tell what they want.
const GOOGLE = 'Let people log in with Google.'
const EMAIL = 'Let people log in with email and a password.'
const UNSURE = {
  good: 'clear goal', add: 'Say how people log in', better: `Add login.\n${GOOGLE}\nKeep the pages we have working.`, whoKnows: 'person', ifWrong: 'redo', gap: 'behaviour', question: 'How should people log in?',
  readings: [{ label: 'Google', line: GOOGLE, touches: ['OAuth setup'], quote: '' }, { label: 'Email and password', line: EMAIL, touches: ['signup form', 'password reset'], quote: '' }],
}
for (const surface of ['terminal', 'desktop'] as const) {
  test(`${surface}: an unclear prompt gets one question, with the guess already in; an answer changes that line`, async (t, on) => {
    const w = world(t, on, { answer: () => answered(UNSURE as never) })
    await w.start()
    await w.submit('add login ??')
    const text = (await bandLines(t, surface)).join('\n')
    for (const x of ['How should people log in?', 'Google (my guess)', 'Email and password', GOOGLE]) expect(text).toContain(x)
    const ui = await t.ui.mount({ ...BAND, surface })
    await ui.press({ key: 'ask-1' })
    await ui.unmount()
    await w.settle()
    const after = (await bandLines(t, surface)).join('\n')
    expect(after).toContain(EMAIL)
    expect(after).not.toContain(GOOGLE)
    const again = await t.ui.mount({ ...BAND, surface })
    await again.press({ key: 'review-better' })
    await again.unmount()
    await w.settle()
    const out = surface === 'terminal' ? w.entered.at(-1)!.text : w.filled.at(-1)
    expect(out).toBe(`Add login.\n${EMAIL}\nKeep the pages we have working.`)
    expect((w.store.get('askLog') as { asked: { answer: string }[] }).asked[0]!.answer).toBe('other')
  })
}

test('no answer is fine: the guess goes; the next check asks nothing; turned off, never', async (t, on) => {
  const w = world(t, on, { answer: () => answered(UNSURE as never) })
  await w.start()
  await w.submit('add login ??')
  await press(t, 'review-better')
  await w.settle()
  expect(w.entered.at(-1)!.text).toContain(GOOGLE)
  await w.submit('add login to the admin ??')
  expect((await bandLines(t, 'terminal')).join('\n')).not.toContain('How should people log in?')
  w.store.set('askLog', { checks: 50, asked: [] })
  w.store.set('coachSettings', { questions: false })
  await w.submit('add login to the shop ??')
  expect((await bandLines(t, 'terminal')).join('\n')).not.toContain('How should people log in?')
})
