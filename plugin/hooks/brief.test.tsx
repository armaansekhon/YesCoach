import { recapLine } from './ui/notebook'
import { expect, mock, test } from 'claude-code/testing'
import type { Engine } from 'claude-code/testing'
import type { On } from 'claude-code'
import { buildFacts, findings } from './lib/brief'
import { ABOUT, HELP, READY_LINE, RESULTS_LINE } from './ui/brief'
import { NEXT_LINE, STORY_ASK } from './ui/start'
import { MOVES } from './lib/moves-data'
import { mentionsCoach } from './lib/words'
import type { Kind, Turn } from './lib/types'

const DAY = 86_400_000

// A drawn tree as the lines it shows: a column stacks, a row joins (a space
// between where it has a gap), a Button is `[ label ]`.
type El = { type?: string; props?: Record<string, unknown>; children?: unknown[] }
export function screen(el: unknown): string[] {
  if (typeof el === 'string') return [el]
  const e = el as El
  if (!e || typeof e !== 'object') return []
  if (e.type === 'Button') return [`[ ${String(e.props?.label ?? '')} ]`]
  const kids = (e.children ?? []).map(screen).filter(ls => ls.length)
  if (e.type === 'Text') return [kids.map(ls => ls.join(' ')).join('')]
  if (e.type === 'Box' && e.props?.flexDirection === 'row') return [kids.map(ls => ls.join(' ')).join(e.props?.gap ? ' ' : '')]
  return kids.flat()
}
const START = Date.parse('2026-11-01T09:00:00.000Z')

let seq = 0
const mk = (o: Partial<Turn> = {}): Turn => {
  const i = seq++
  return {
    id: `t${i}`, sessionId: `s${i}`, project: 'p', ts: new Date(START + i * 60_000).toISOString(), excerpt: `prompt ${i}`,
    promptChars: 60, ctxAtSend: 50_000, tokens: 100_000, toolCalls: 2, agents: 0, kind: 'feature',
    files: [], interrupted: false, fixup: false, model: 'm', ...o,
  }
}

// One session per task: the task turn, then a fix-up turn when `withFixup`.
function task(kind: Kind, day: number, withFixup: boolean, o: Partial<Turn> = {}): Turn[] {
  const sid = `task${seq}`
  const ts = START + day * DAY + (seq % 500) * 60_000
  const t = mk({ kind, sessionId: sid, ts: new Date(ts).toISOString(), ...o })
  if (!withFixup) return [t]
  return [t, mk({ kind, sessionId: sid, ts: new Date(ts + 30_000).toISOString(), fixup: true, excerpt: 'no, fix it' })]
}

// 60 turns over 30 days: ui 20 tasks + 8 fix-ups, docs 20 tasks + 1 fix-up,
// and 11 other turns spread over kinds too small to count on their own.
function history60(): Turn[] {
  const out: Turn[] = []
  for (let i = 0; i < 20; i++) out.push(...task('ui', i, i % 5 < 2, { excerpt: `make the button blue ${i}`, tokens: 200_000 + i * 1000 }))
  for (let i = 0; i < 20; i++) out.push(...task('docs', i + 10, i === 0, { excerpt: `update the readme ${i}`, tokens: 50_000 + i * 1000 }))
  for (let i = 0; i < 6; i++) out.push(...task('feature', i * 4, false))
  for (let i = 0; i < 5; i++) out.push(...task('research', i * 5 + 1, false))
  return out
}

test('buildFacts with 10 turns is still learning (null)', () => {
  expect(buildFacts(Array.from({ length: 10 }, () => mk()))).toBe(null)
})

test('a 60-turn history: ui is the top weak spot, told in counts with its dearest fixed-up prompt; docs, on one fix-up, is no finding', () => {
  const f = buildFacts(history60())!
  expect(f.prompts).toBe(60)
  expect(f.days).toBe(30)
  expect(f.fixupRate).toBe(9 / 60)
  const top = f.top!
  expect(top).toMatchObject({ type: 'kind', kind: 'ui', rate: 8 / 28, usual: 9 / 60, n: 28 })
  // The clearest costly case: the dearest ui prompt that a fix-up followed.
  expect(top.costly).toMatchObject({ excerpt: 'make the button blue 16', tokens: 216_000 })
  expect(findings(history60()).weak.some(w => w.type === 'kind' && w.kind === 'docs')).toBe(false)
  // No kind did clearly better.
  expect(f.strength).toBe(null)
})

// 407 turns: ui 207 (5 fix-ups), chat 140 (40), docs 14 (4), git 46 (6).
// Usual: 55 in 407, 1 in 7.
function mixed(): Turn[] {
  const out: Turn[] = []
  for (let i = 0; i < 200; i++) out.push(...task('ui', i % 30, i < 5, { excerpt: `change the header colour to match the brand ${i}`, tokens: 100_000 + i * 1000 }))
  out.push(...task('ui', 3, false, { excerpt: 'ok do as per order', tokens: 85_000_000 }))
  out.push(...task('ui', 4, false, { excerpt: 'rebuild the whole settings page from scratch with tabs', tokens: 90_000_000 }))
  for (let i = 0; i < 100; i++) out.push(...task('chat', i % 30, i < 40, { excerpt: `move tab to end of the sidebar menu also change the black ui icons i want links ${i}`, tokens: 1_000_000 + i }))
  for (let i = 0; i < 10; i++) out.push(...task('docs', i, i < 4))
  for (let i = 0; i < 40; i++) out.push(...task('git', i % 30, i < 6))
  return out
}

test('a kind shows only on 5+ fix-ups and a 1.5x gap from your usual, either way', () => {
  const all = findings(mixed())
  expect(all.strong.find(s => s.kind === 'ui')?.rate).toBe(5 / 207)
  expect(all.weak.find(w => w.type === 'kind' && w.kind === 'chat')).toMatchObject({ rate: 40 / 140, n: 140 })
  // docs: a big gap on 4 fix-ups; git: 6 fix-ups at about the usual rate.
  expect(all.weak.some(w => w.type === 'kind' && (w.kind === 'docs' || w.kind === 'git'))).toBe(false)
  expect(all.strong.some(s => s.kind === 'docs' || s.kind === 'git')).toBe(false)
  expect(buildFacts(mixed())!.strength).toEqual({ kind: 'ui', rate: 5 / 207, usual: 55 / 407 })
})

test('the dearest example is the costly case; the one that went well is the same kind of work, says something, and no fix-up followed', () => {
  const top = buildFacts(mixed())!.top!
  expect(top.type).toBe('kind')
  expect(top.costly.excerpt).toBe('move tab to end of the sidebar menu also change the black ui icons i want links 39')
  // A chat prompt with no fix-up after it, the median by tokens.
  expect(top.contrast?.excerpt).toMatch(/^move tab to end of the sidebar menu also change the black ui icons i want links \d+$/)
  expect(Number(top.contrast!.excerpt.split(' ').at(-1))).toBeGreaterThanOrEqual(40)
})

test('a prompt that names a file or says what done is, is the one shown as going well', () => {
  const turns: Turn[] = []
  for (let i = 0; i < 10; i++) turns.push(mk({ agents: 2, interrupted: i < 6, excerpt: `research all of it and rebuild ${i}` }))
  turns.push(mk({ agents: 2, excerpt: 'move the inbox list into src/Inbox.tsx, done when tests pass' }))
  for (let i = 0; i < 30; i++) turns.push(mk())
  const top = buildFacts(turns)!.top!
  expect(top.type).toBe('agents')
  expect(top.contrast?.excerpt).toBe('move the inbox list into src/Inbox.tsx, done when tests pass')
})

test('short replies in a long chat and stopped agents are weak spots; the reply typed most is kept, its words collapsed', () => {
  const turns: Turn[] = []
  for (let i = 0; i < 10; i++) turns.push(mk({ promptChars: 12, ctxAtSend: 400_000, tokens: 4_000_000 + i, excerpt: i < 6 ? '  Go   on ' : `go on ${i}` }))
  for (let i = 0; i < 10; i++) turns.push(mk({ agents: 2, interrupted: i < 6, excerpt: `research all of it ${i}`, tokens: 300_000 + i }))
  for (let i = 0; i < 20; i++) turns.push(mk({ interrupted: i < 4 }))
  const all = findings(turns)
  expect(all.weak.length).toBe(2)
  const long = all.weak.find(w => w.type === 'longChat')!
  expect(long).toMatchObject({ count: 10, ratio: 40, reply: 'go on', allSame: false })
  expect(long.costly).toMatchObject({ excerpt: 'go on 9', tokens: 4_000_009, ctx: 400_000 })
  const agents = all.weak.find(w => w.type === 'agents')!
  expect(agents).toMatchObject({ rate: 0.6, other: 4 / 30, n: 10 })
  expect(agents.costly.excerpt).toBe('research all of it 5')
  expect(buildFacts(turns)!.top?.type).toBe('longChat')
})

test('effects share one scale: a big kind gap outranks a modest cost ratio', () => {
  const turns: Turn[] = []
  // ui: 10 tasks, 9 fixed up; feature: 30 tasks, 1 fixed up.
  for (let i = 0; i < 10; i++) turns.push(...task('ui', i, i < 9))
  for (let i = 0; i < 30; i++) turns.push(...task('feature', i, i === 0))
  // Ten short prompts in a long chat at 1.5x the tokens of the rest.
  for (let i = 0; i < 10; i++) turns.push(mk({ kind: 'chat', promptChars: 10, ctxAtSend: 400_000, tokens: 150_000, excerpt: `ok ${i}` }))
  expect(findings(turns).weak.map(w => w.type)).toEqual(['kind', 'longChat'])
})

test('agents are not judged against fewer than MIN_N other prompts', () => {
  const turns: Turn[] = []
  for (let i = 0; i < 20; i++) turns.push(mk({ agents: 1, interrupted: i < 10 }))
  for (let i = 0; i < 7; i++) turns.push(mk())
  expect(findings(turns).weak).toEqual([])
})

test('three kinds with clearly fewer fix-ups make three strengths', () => {
  const turns: Turn[] = []
  for (let i = 0; i < 20; i++) turns.push(...task('ui', (i * 3) % 30, true))
  for (const kind of ['docs', 'research', 'git'] as Kind[]) for (let i = 0; i < 100; i++) turns.push(...task(kind, i % 30, i % 20 === 0))
  const all = findings(turns)
  expect(all.strong.map(s => s.kind).sort()).toEqual(['docs', 'git', 'research'])
  for (const s of all.strong) expect(s.rate).toBe(5 / 105)
  expect(all.weak.find(w => w.type === 'kind' && w.kind === 'ui')).toMatchObject({ rate: 20 / 40, n: 40 })
})

// ---- First run through the plugin: hint, /coach start, consent, ingest, band.
// The hooks below stand for the engine beneath the plugin: a clock, env, an
// in-memory file map and store, and the question dialog's answer.

const NOW = Date.parse('2026-12-16T12:00:00.000Z')
const enc = new TextEncoder()
const dec = new TextDecoder()

const BAND = {
  plugin: 'yescoach',
  component: 'AbovePrompt',
  props: { hasSurvey: false, isCollapsed: false, isWorking: false, maxRows: 60, bodyColumns: 100, scroll: { offset: 0, bodyRows: 59 }, view: {} },
} as const
// `/coach start` typed at the prompt, as the engine runs it.
const COACH_START = { command: 'coach', args: 'start', origin: { kind: 'composer' }, presentation: { isFullscreen: false, columns: 100 } } as const
const COACH = (args: string) => ({ ...COACH_START, args })
const HINT = { plugin: 'yescoach', component: 'PromptHint', props: { isDraft: false, isWorking: false, hint: '? for shortcuts' } } as const

// `open`: how opening the report goes: `fail` (the opener exits 1), `deny`
// (refused), `hosted` (the session's machine is not the person's); else it opens.
function world(t: Engine, on: On, opts: { answer: string; story?: string; reply?: (e: { prompt: unknown }) => string | 'deny'; hintAnswer?: string; firstRunDone?: true; stored?: Turn[]; failWrite?: true; fresh?: true; remote?: true; open?: 'fail' | 'hosted' | 'deny'; home?: true }) {
  const clock = mock.clock(on, { now: NOW })
  // `home`: Claude's folder is the default one, under the person's home folder.
  mock.env(on, opts.home ? { HOME: '/Users/riya' } : { CLAUDE_CONFIG_DIR: '/cfg', HOME: '/h' })
  const cfg = opts.home ? '/Users/riya/.claude' : '/cfg'
  const files = new Map<string, Uint8Array>()
  const asked: string[] = []
  const logs: string[] = []
  let modelCalls = 0
  const requests: { prompt: unknown; model: string }[] = []
  // Each command run on the host (the browser opener), as its argument vector.
  const ran: string[][] = []
  let gate: Promise<void> | undefined
  let open = () => {}
  const store = new Map<string, unknown>()
  if (opts.firstRunDone) store.set('firstRunDone', true)
  // The one-time welcome was shown in an earlier session, unless `fresh`.
  if (!opts.fresh) store.set('welcomeShown', true)

  on('fs.list', (_, e) => {
    const dir = e.path.replace(/\/$/, '') + '/'
    const seen = new Map<string, { name: string; kind: 'file' | 'dir'; size: number; mtimeMs: number; isLink: boolean }>()
    for (const [p, b] of files) {
      if (!p.startsWith(dir)) continue
      const name = p.slice(dir.length).split('/')[0] ?? ''
      const isDir = p.slice(dir.length).includes('/')
      seen.set(name, { name, kind: isDir ? 'dir' : 'file', size: isDir ? 0 : b.length, mtimeMs: NOW - DAY, isLink: false })
    }
    return seen.size ? { value: [...seen.values()] } : { deny: `${e.path} failed: ENOENT` }
  })
  on('fs.stat', (_, e) => {
    const b = files.get(e.path)
    return b ? { value: { kind: 'file', size: b.length, mtimeMs: NOW, isLink: false, version: 1 } } : { deny: `${e.path} failed: ENOENT` }
  })
  on('fs.read', async (_, e) => {
    if (gate && e.path.startsWith(`${cfg}/projects/`)) await gate
    const b = files.get(e.path)
    if (!b) return { deny: `${e.path} failed: ENOENT` }
    const off = e.offset ?? 0
    const part = b.subarray(off, e.length === undefined ? b.length : off + e.length)
    return { value: e.as === 'bytes' ? { base64: (part as any).toBase64() } : dec.decode(part) }
  })
  on('fs.write', (_, e) => {
    if (opts.failWrite) return { deny: `${e.path} failed: EACCES` }
    files.set(e.path, enc.encode(e.text))
    return { value: e.ifVersion === undefined ? undefined : { isSet: true, version: 2 } }
  })
  on('fs.remove', (_, e) => {
    files.delete(e.path)
    return { value: e.ifVersion === undefined ? undefined : { isDeleted: true, version: 0 } }
  })
  on('store.get', (_, e) => (e.isVersioned ? { value: store.get(e.key), version: store.has(e.key) ? 1 : 0 } : { value: store.get(e.key) }))
  on('store.set', (_, e) => {
    store.set(e.key, JSON.parse(JSON.stringify(e.value)))
    return { value: e.ifVersion === undefined ? undefined : { isSet: true, version: 2 } }
  })
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('session.cwd', () => ({ value: '/work/app' }))
  on('session.id', () => ({ value: 's1' }))
  // Whether a printed row is kept off this machine (Remote Control): no, unless `remote`.
  on('session.usage', () => ({ value: { startedAt: NOW, context: { window: 200_000, breakdown: { isPersistedOffBox: opts.remote === true } as never }, rateLimits: [] } }))
  on('command.register', (_, e) => ({ value: { command: e.name } }))
  on('session.info', () => ({ value: { transcriptPath: '', platform: 'macos', isHosted: opts.open === 'hosted', isWorkspaceRemote: false } }))
  on('process.run', (_, e) => {
    ran.push([...e.argv])
    if (opts.open === 'deny') return { deny: 'not allowed' }
    return { value: { exitCode: opts.open === 'fail' ? 1 : 0, stdout: '', stderr: '', isStdoutTruncated: false, isStderrTruncated: false } }
  })
  on('fs.exists', (_, e) => ({ value: files.has(e.path) }))
  on('ui.log', (_, e) => { if (e.to !== 'debug') logs.push(e.text); return { value: undefined } })
  // The engine's own hint line, with any tail a plugin added after it.
  on('ui.render', { component: 'PromptHint' }, ($, e) => {
    const { Text } = $.ui.resolve(e)
    return <Text>{`${e.props.hint}${e.props.tail ? ` · ${e.props.tail}` : ''}`}</Text>
  })
  on('tool.call', { tool: 'AskUserQuestion' }, (_, e) => {
    asked.push(JSON.stringify(e))
    // The typing hints' one question, answered by `hintAnswer`.
    const q = /"question":"(Typing hints:[^"]*)"/.exec(JSON.stringify(e))?.[1] ?? ''
    const story = /"question":"(Write your story[^"]*)"/.exec(JSON.stringify(e))?.[1]
    if (story) return { result: { answers: { [story.replace(/\\"/g, '"')]: opts.story ?? '' } } }
    return { result: { answers: q.startsWith('Typing hints:') ? { [q]: opts.hintAnswer ?? '' } : { 'Read now?': opts.answer } } }
  })
  // No hint call may go out from any of these flows; the story's call answers with `reply`.
  on('model.complete', (_, e) => {
    modelCalls++
    requests.push(e)
    const r = opts.reply?.(e)
    if (r === undefined || r === 'deny') return { deny: 'not in this test' }
    return { value: { isAnswered: true, text: r, usage: { input_tokens: 1, output_tokens: 1, cache_read_input_tokens: 0, cache_creation_input_tokens: 0 } } }
  })

  // One transcript of two prompts, and the turns stored before (the month file).
  const user = (ts: string, text: string) => JSON.stringify({ type: 'user', timestamp: ts, sessionId: 's1', message: { role: 'user', content: text } })
  files.set(`${cfg}/projects/-work-app/s1.jsonl`, enc.encode([user(new Date(NOW - DAY).toISOString(), 'hello'), user(new Date(NOW - DAY + 60_000).toISOString(), 'more')].map(l => l + '\n').join('')))
  if (opts.stored) files.set(`${cfg}/yescoach/turns-2026-12.jsonl`, enc.encode(opts.stored.map(x => JSON.stringify(x) + '\n').join('')))

  return {
    asked, logs, store, files, clock, ran,
    modelCalls: () => modelCalls,
    requests,
    text: (path: string) => (files.has(path) ? dec.decode(files.get(path)) : undefined),
    put: (path: string, text: string) => files.set(path, enc.encode(text)),
    hold() { gate = new Promise(r => { open = r }) },
    release() { gate = undefined; open() },
    async settle() { for (let i = 0; i < 30; i++) await clock.settle() },
    async start() {
      await t.session.start({ cwd: '/work/app', surface: 'desktop', isInteractive: true })
      for (let i = 0; i < 5; i++) await clock.settle()
    },
  }
}

// 60 stored turns from this month, the same history as above.
function stored60(): Turn[] {
  return history60().map((x, i) => ({ ...x, ts: new Date(Date.parse('2026-12-01T00:00:00.000Z') + i * 3_600_000).toISOString() }))
}

test('a new user sees one dim hint, until they agree', async (t, on) => {
  const w = world(t, on, { answer: 'Read now', stored: stored60() })
  await w.start()
  for (const surface of ['terminal', 'desktop'] as const) {
    const ui = await t.ui.mount({ ...HINT, surface })
    expect((await ui.find({ type: 'Text' }))?.text).toBe('? for shortcuts · yescoach: type /coach start to read your history (free, local)')
    await ui.unmount()
  }
  await t.command.run(COACH_START)
  await w.settle()
  const ui = await t.ui.mount({ ...HINT, surface: 'terminal' })
  expect((await ui.find({ type: 'Text' }))?.text).toBe('? for shortcuts')
  await ui.unmount()
})

test('Not now leaves firstRunDone unset and reads nothing', async (t, on) => {
  const w = world(t, on, { answer: 'Not now' })
  await w.start()
  await t.command.run(COACH_START)
  await w.settle()
  expect(w.asked.length).toBe(1)
  expect(w.logs).toEqual(['About to read your saved Claude chats: 1 chat from 1 project, 15 Dec (last 30 days). Reading is free and stays on this machine.'])
  expect(w.store.has('firstRunDone')).toBe(false)
  expect([...w.files.keys()].some(p => p.startsWith('/cfg/yescoach/'))).toBe(false)
  const ui = await t.ui.mount({ ...BAND, surface: 'terminal' })
  expect(await ui.find({ type: 'Text', text: /Strengths|still learning/ })).toBeUndefined()
  await ui.unmount()
})

test('a failed first read says so in the band, with Hide', async (t, on) => {
  // An unreadable transcript is only skipped; a history that cannot be stored fails the read.
  const w = world(t, on, { answer: 'Read now', failWrite: true })
  await w.start()
  await t.command.run(COACH_START)
  await w.settle()
  for (const surface of ['terminal', 'desktop'] as const) {
    const ui = await t.ui.mount({ ...BAND, surface })
    expect((await ui.find({ type: 'Text', text: /couldn't read/ }))?.text).toBe("yescoach: couldn't read your history — type /coach start to try again")
    expect(await ui.find({ type: 'Button', key: 'hide' })).toBeDefined()
    await ui.unmount()
  }
})

test('/coach start while a read runs does not start another', async (t, on) => {
  const w = world(t, on, { answer: 'Read now', stored: stored60() })
  await w.start()
  w.hold()
  // The read is the command's run: it ends when the read does.
  const first = t.command.run(COACH_START)
  await w.settle()
  const again = await t.command.run(COACH_START)
  expect(again.text).toBe('Already reading your history.')
  expect(w.asked.length).toBe(1)
  w.release()
  await first
  await w.settle()
})

test('scope repo: /coach start reads the session folder, even before session.start', { options: { scope: 'repo' } }, async (t, on) => {
  const w = world(t, on, { answer: 'Not now' })
  w.put('/cfg/projects/-other/s9.jsonl', '{}\n')
  await t.command.run(COACH_START)
  expect(w.logs[0]).toContain('1 chat from 1 project')
})

test('after Not now the hint stops, across sessions, and /coach start still works', async (t, on) => {
  const opts: { answer: string } = { answer: 'Not now' }
  const w = world(t, on, opts)
  await w.start()
  await t.command.run(COACH_START)
  await w.settle()
  expect(w.store.get('firstRunDeclined')).toBe(true)
  const hintText = async () => {
    const ui = await t.ui.mount({ ...HINT, surface: 'terminal' })
    const text = (await ui.find({ type: 'Text' }))?.text
    await ui.unmount()
    return text
  }
  expect(await hintText()).toBe('? for shortcuts')
  await w.start() // a later session
  expect(await hintText()).toBe('? for shortcuts')
  opts.answer = 'Read now'
  await t.command.run(COACH_START)
  await w.settle()
  expect(w.store.get('firstRunDone')).toBe(true)
  expect(w.store.get('firstRunDeclined')).toBe(false)
})

test('a read stuck for over 10 minutes no longer blocks /coach start', async (t, on) => {
  const w = world(t, on, { answer: 'Read now', stored: stored60() })
  await w.start()
  w.hold() // the first read never finishes, as after an interruption
  const first = t.command.run(COACH_START)
  await w.settle()
  await w.clock.advance(9 * 60_000)
  expect((await t.command.run(COACH_START)).text).toBe('Already reading your history.')
  expect(w.asked.length).toBe(1)
  await w.clock.advance(2 * 60_000)
  const again = t.command.run(COACH_START)
  await w.settle()
  expect(w.asked.length).toBe(2)
  w.release()
  expect((await again).text).not.toBe('Already reading your history.')
  await first
  await w.settle()
  const ui = await t.ui.mount({ ...BAND, surface: 'terminal' })
  expect(await ui.find({ type: 'Text', text: RESULTS })).toBeDefined()
  await ui.unmount()
})

// ---- The brief shows once, then gets out of the way; /coach brief shows it again.

const typed = (t: Engine, text: string) => t.prompt.submit({ text, wait: false, origin: { kind: 'composer' } })
async function bandLines(t: Engine): Promise<string[]> {
  const ui = await t.ui.mount({ ...BAND, surface: 'terminal' })
  const lines = screen(await ui.drawn())
  await ui.unmount()
  return lines
}

test('Hide still closes the brief at once', async (t, on) => {
  const w = world(t, on, { answer: 'Read now', stored: stored60() })
  await w.start()
  await t.command.run(COACH_START)
  await w.settle()
  const ui = await t.ui.mount({ ...BAND, surface: 'terminal' })
  await t.ui.press({ plugin: 'yescoach', key: 'hide' })
  await ui.unmount()
  expect((await bandLines(t)).some(l => l.includes('yescoach'))).toBe(false)
})


// ---- Claude knows yescoach exists: one short system line, never any data.

test('the system prompt carries one short line about yescoach, with no scores or excerpts', async (t, on) => {
  on('prompt.compose', () => ({ sections: [{ id: 'intro', text: 'You are Claude.', scope: 'shared' as const }] }))
  const w = world(t, on, { answer: 'Read now', stored: stored60() })
  await w.start()
  await t.command.run(COACH_START)
  await w.settle()
  const base = { model: 'm', promptModel: 'm', surfaces: ['terminal' as const], tools: [], outputStyle: null, traits: [] }
  const { sections } = await t.prompt.compose(base)
  expect(sections[0]?.id).toBe('intro')
  const mine = sections.filter(s => s.id.startsWith('yescoach'))
  expect(mine.length).toBe(1)
  const s = mine[0]!
  expect(s.id).toBe('yescoach:about')
  expect(s.scope).toBe('session')
  expect(s.text).toContain('/coach start')
  expect(s.text).toContain('/coach today')
  expect(s.text).not.toContain('/coach tour')
  expect(s.text).toContain('printed in the chat')
  // ?? prompts never reach Claude; /coach why is the plugin's too.
  expect(s.text).toContain('??')
  expect(s.text).toContain('/coach why')
  expect(s.text).not.toMatch(/ctrl/i)
  expect(s.text.split(/\s+/).length).toBeLessThanOrEqual(100)
  // Nothing of the person's history or scores.
  expect(s.text).not.toMatch(/make the button|readme|tokens|\d|●|★/)
  // --bare keeps its one section.
  const bare = await t.prompt.compose({ ...base, traits: ['bare'] })
  expect(bare.sections.some(x => x.id.startsWith('yescoach'))).toBe(false)
})

// The live run: a plugin above (cc-plugin-sec-default, tier prepend) continued
// past prompt.compose, so the system line never reached Claude. The same fixed
// line then goes beside a prompt of the person's that mentions the coach.
const COMPOSE_SKIPPED = {
  name: 'cc-plugin-sec-default',
  tier: 'prepend',
  register(on: On) {
    on('prompt.compose', (_, e, next) => next.to(e, 'append'))
  },
} as const
const BASE = { model: 'm', promptModel: 'm', surfaces: ['terminal' as const], tools: [], outputStyle: null, traits: [] }

function contexts(on: On): (readonly string[] | undefined)[] {
  const seen: (readonly string[] | undefined)[] = []
  on('prompt.submit', (_, e) => { seen.push(e.context); return { text: e.text, ...(e.context ? { context: e.context } : {}) } })
  on('prompt.compose', () => ({ sections: [{ id: 'intro', text: 'You are Claude.', scope: 'shared' as const }] }))
  return seen
}

test('only an explicit mention of yescoach counts, never the word coach in the person\'s own work', () => {
  for (const text of ['what is YesCoach?', 'how do I use /coach', '/coach brief is empty', 'the coach plugin score looks off', 'why is the meter from coach so high'])
    expect([text, mentionsCoach(text)]).toEqual([text, true])
  for (const text of ['add a coach profile screen', 'fix the coachmark on onboarding', 'coaching flow for new users', 'the Coach tab crashes', 'add a coaches table', 'fix the login bug'])
    expect([text, mentionsCoach(text)]).toEqual([text, false])
})

test('with prompt.compose skipped, the first prompt that mentions yescoach carries the fixed line, once a session', { plugins: [COMPOSE_SKIPPED] }, async (t, on) => {
  const seen = contexts(on)
  const w = world(t, on, { answer: 'Read now', stored: stored60(), firstRunDone: true })
  await w.start()
  const { sections } = await t.prompt.compose(BASE)
  expect(sections.some(s => s.id.startsWith('yescoach'))).toBe(false)
  for (const text of ['add a coach profile screen', 'what is YesCoach?', 'how do I use /coach', 'fix the login bug']) await typed(t, text)
  await t.prompt.submit({ text: 'yescoach', wait: false, origin: { kind: 'composer' }, isMeta: true })
  await t.prompt.submit({ text: 'yescoach says hi', wait: false, origin: { kind: 'peer' } })
  await w.settle()
  // The context row stays in the transcript and goes with every request: once is enough.
  expect(seen).toEqual([undefined, [ABOUT], undefined, undefined, undefined, undefined])
  // Never the person's data: the line is the fixed text.
  expect(ABOUT).not.toMatch(/tokens|\d|●|★/)
})

test('told beside a prompt, the system prompt does not say it again', async (t, on) => {
  const seen = contexts(on)
  const w = world(t, on, { answer: 'Read now', stored: stored60(), firstRunDone: true })
  await w.start()
  await typed(t, 'what is yescoach?')
  await w.settle()
  expect(seen).toEqual([[ABOUT]])
  const { sections } = await t.prompt.compose(BASE)
  expect(sections.some(s => s.id.startsWith('yescoach'))).toBe(false)
})

test('a line already sent at prompt.compose is not sent again beside a prompt', async (t, on) => {
  const seen = contexts(on)
  const w = world(t, on, { answer: 'Read now', stored: stored60(), firstRunDone: true })
  await w.start()
  const { sections } = await t.prompt.compose(BASE)
  expect(sections.filter(s => s.id === 'yescoach:about').length).toBe(1)
  await typed(t, 'what is yescoach?')
  await w.settle()
  expect(seen).toEqual([undefined])
})

// ---- The one-time welcome.

const WELCOME = [
  'yescoach helps Claude get it right the first time, so you ask again less and spend fewer tokens (what you pay for).',
  'Type /coach start to begin; /coach today then shows how your day went',
  'End a prompt with ?? to check it first · /coach why: why so many tokens',
  'Closes after your next message [ Hide ]',
]
const hintText = async (t: Engine) => {
  const ui = await t.ui.mount({ ...HINT, surface: 'terminal' })
  const text = (await ui.find({ type: 'Text' }))?.text
  await ui.unmount()
  return text
}

test('the first session shows the welcome once, in place of the hint; it closes after the next message', async (t, on) => {
  on('prompt.submit', (_, e) => ({ text: e.text }))
  const w = world(t, on, { answer: 'Read now', fresh: true })
  await w.start()
  expect(await bandLines(t)).toEqual(WELCOME)
  // Four lines at most, and no keyboard chord.
  expect(WELCOME.length).toBeLessThanOrEqual(4)
  expect(WELCOME.join(' ')).not.toMatch(/ctrl/i)
  expect(await hintText(t)).toBe('? for shortcuts')
  expect(w.store.get('welcomeShown')).toBe(true)
  await typed(t, 'hello')
  await w.settle()
  expect(await bandLines(t)).toEqual([])
  // A later session: no welcome; the hint is back until consent or Not now.
  await w.start()
  expect(await bandLines(t)).toEqual([])
  expect(await hintText(t)).toBe('? for shortcuts · yescoach: type /coach start to read your history (free, local)')
})

test('the welcome closes on Hide', async (t, on) => {
  const w = world(t, on, { answer: 'Read now', fresh: true, stored: stored60() })
  await w.start()
  const ui = await t.ui.mount({ ...BAND, surface: 'terminal' })
  await t.ui.press({ plugin: 'yescoach', key: 'hide' })
  await ui.unmount()
  expect(await bandLines(t)).toEqual([])
})

test('/coach start takes the welcome\'s place', async (t, on) => {
  const w = world(t, on, { answer: 'Read now', fresh: true, stored: stored60() })
  await w.start()
  expect(await bandLines(t)).toEqual(WELCOME)
  await t.command.run(COACH_START)
  await w.settle()
  expect(await bandLines(t)).toEqual([`${RESULTS} [ Hide ]`])
})

test('someone who already agreed never sees the welcome', async (t, on) => {
  const w = world(t, on, { answer: 'Read now', fresh: true, firstRunDone: true, stored: stored60() })
  await w.start()
  await w.settle()
  expect(await bandLines(t)).toEqual([])
})


test('the welcome waits for an interactive session; a headless one does not use it up', async (t, on) => {
  const w = world(t, on, { answer: 'Read now', fresh: true })
  await t.session.start({ cwd: '/work/app', surface: 'desktop', isInteractive: false })
  await w.settle()
  expect(w.store.has('welcomeShown')).toBe(false)
  await w.start()
  expect(await bandLines(t)).toEqual(WELCOME)
  expect(w.store.get('welcomeShown')).toBe(true)
})

test('a prompt that is dropped does not count as telling Claude', async (t, on) => {
  const seen: (readonly string[] | undefined)[] = []
  let drop = true
  on('prompt.submit', (_, e) => {
    seen.push(e.context)
    return drop ? { drop: 'not now' } : { text: e.text, ...(e.context ? { context: e.context } : {}) }
  })
  on('prompt.compose', () => ({ sections: [{ id: 'intro', text: 'You are Claude.', scope: 'shared' as const }] }))
  const w = world(t, on, { answer: 'Read now', stored: stored60(), firstRunDone: true })
  await w.start()
  await typed(t, 'what is yescoach?')
  drop = false
  await typed(t, 'what is yescoach?')
  await w.settle()
  expect(seen).toEqual([[ABOUT], [ABOUT]])
})

// ---- The chat stays small: three lines after a read; the rest is the report.

const RESULTS = RESULTS_LINE
const START_PAGE = '/cfg/yescoach/start.html'
test('Read now: progress, then three lines in the chat; the story page written and opened; the band is one line', async (t, on) => {
  const w = world(t, on, { answer: 'Read now', stored: stored60() })
  await w.start()
  w.hold()
  const run = t.command.run(COACH_START)
  await w.settle()
  expect(w.logs).toContain('Reading your chats… this can take a minute or two. Your story will open in your browser when it is ready.')
  const reading = await t.ui.mount({ ...BAND, surface: 'terminal' })
  expect((await reading.find({ type: 'Progress' }))?.text).toBe('yescoach: reading your history Running…')
  await reading.unmount()
  w.release()
  const out = await run
  expect(out.isTextDisplayOnly).toBe(true)
  const lines = out.text!.split('\n')
  expect(lines.length).toBe(3)
  expect(lines[0]).toMatch(/^yescoach read 62 of your prompts \(last \d+ days\)\.$/)
  expect(lines[1]).toBe(`Your story: ${START_PAGE} (opening it now) · simple version`)
  expect(lines[2]).toBe(NEXT_LINE)
  // No words of the person's prompts in the chat.
  expect(out.text).not.toContain('make the button blue')
  expect(w.text(START_PAGE)).toMatch(/^<!DOCTYPE html>/)
  expect(w.text(START_PAGE)).toContain('id="data"')
  expect(w.text('/cfg/yescoach/report.html')).toBeUndefined()
  expect(w.ran).toEqual([['open', START_PAGE]])
  await w.settle()
  for (const surface of ['terminal', 'desktop'] as const) {
    const ui = await t.ui.mount({ ...BAND, surface })
    expect(screen(await ui.drawn())).toEqual([`${RESULTS} [ Hide ]`])
    await ui.unmount()
  }
})

for (const open of ['fail', 'hosted'] as const) {
  test(`where the browser cannot open (${open}), the reply gives a file link and the band says the story is ready`, async (t, on) => {
    const w = world(t, on, { answer: 'Read now', stored: stored60(), open })
    await w.start()
    const out = await t.command.run(COACH_START)
    expect(out.text!.split('\n')[1]).toBe(`Your story: file://${START_PAGE} (open it in your browser) · simple version`)
    await w.settle()
    expect(await bandLines(t)).toEqual([`${READY_LINE} [ Hide ]`])
    expect(w.ran.length).toBe(open === 'hosted' ? 0 : 1)
  })
}


test('an opener that is refused never fails the command', async (t, on) => {
  const w = world(t, on, { answer: 'Read now', stored: stored60(), open: 'deny' })
  await w.start()
  const out = await t.command.run(COACH_START)
  expect(out.text!.split('\n')[1]).toBe(`Your story: file://${START_PAGE} (open it in your browser) · simple version`)
})

test('5a: with fewer than 20 prompts, the story is the simple one and nothing is asked or sent', async (t, on) => {
  const w = world(t, on, { answer: 'Read now', story: 'Write it', reply: () => '{}' })
  await w.start()
  const out = await t.command.run(COACH_START)
  expect(out.text!.split('\n')).toEqual(['yescoach read 2 of your prompts (last 1 day).', `Your story: ${START_PAGE} (opening it now) · simple version`, NEXT_LINE])
  expect(w.modelCalls()).toBe(0)
  expect(w.asked.some(a => a.includes('Write your story'))).toBe(false)
  expect(w.text(START_PAGE)).toContain('"lessons":[]')
})

test('a failed first read says so in the chat and in the band', async (t, on) => {
  const w = world(t, on, { answer: 'Read now', failWrite: true })
  await w.start()
  const out = await t.command.run(COACH_START)
  expect(out.text).toBe("yescoach: couldn't read your history — type /coach start to try again")
})

test('the band line closes after the next prompt typed; a slash command does not close it', async (t, on) => {
  on('prompt.submit', (_, e) => ({ text: e.text }))
  const w = world(t, on, { answer: 'Read now', stored: stored60() })
  await w.start()
  await t.command.run(COACH_START)
  await w.settle()
  expect(await bandLines(t)).toEqual([`${RESULTS} [ Hide ]`])
  const ui = await t.ui.mount({ ...BAND, surface: 'terminal' })
  expect((await ui.find({ type: 'Text', text: RESULTS }))?.props.dimColor).toBe(true)
  await ui.unmount()
  await t.prompt.submit({ text: '/help', wait: false, origin: { kind: 'composer' }, command: { name: 'help', args: '' } })
  expect(await bandLines(t)).toEqual([`${RESULTS} [ Hide ]`])
  await typed(t, 'fix the login bug')
  await w.settle()
  expect(await bandLines(t)).toEqual([])
})

test('a prompt sent while reading does not close the band line that comes after it', async (t, on) => {
  on('prompt.submit', (_, e) => ({ text: e.text }))
  const w = world(t, on, { answer: 'Read now', stored: stored60() })
  await w.start()
  w.hold()
  const run = t.command.run(COACH_START)
  await w.settle()
  await typed(t, 'meanwhile, fix the login bug')
  w.release()
  await run
  await w.settle()
  expect(await bandLines(t)).toEqual([`${RESULTS} [ Hide ]`])
})

test('5a: /coach full, /coach tour and /coach brief point to what replaced them, and open nothing', async (t, on) => {
  const w = world(t, on, { answer: 'Read now', stored: stored60(), firstRunDone: true })
  await w.start()
  await w.settle()
  expect((await t.command.run(COACH('full'))).text).toBe('The full report is now /coach today (Day, Week, Month and All time).')
  for (const args of ['tour', 'brief']) expect((await t.command.run(COACH(args))).text).toBe('The tour is now part of /coach start.')
  expect(w.ran).toEqual([])
  expect(w.asked.length).toBe(0)
})




// The home folder (it names the person) is never printed in the chat: the
// path starts with ~. A clickable file link only where the row stays on
// this machine; under Remote Control the row is kept off it.
const HOME_START = '/Users/riya/.claude/yescoach/start.html'
test('the story path in the chat starts with ~, never the home folder', async (t, on) => {
  const w = world(t, on, { answer: 'Read now', stored: stored60(), home: true })
  await w.start()
  expect((await t.command.run(COACH_START)).text!.split('\n')[1]).toBe('Your story: ~/.claude/yescoach/start.html (opening it now) · simple version')
  expect(w.ran[0]).toEqual(['open', HOME_START])
})

test('where the browser cannot open: a file link on this machine; under Remote Control the ~ path alone', async (t, on) => {
  const local = world(t, on, { answer: 'Read now', stored: stored60(), home: true, open: 'fail' })
  await local.start()
  expect((await t.command.run(COACH_START)).text!.split('\n')[1]).toBe(`Your story: file://${HOME_START} (open it in your browser) · simple version`)
})

test('under Remote Control, where the browser cannot open, no home folder and no file link', async (t, on) => {
  const w = world(t, on, { answer: 'Read now', stored: stored60(), home: true, open: 'fail', remote: true })
  await w.start()
  const story = (await t.command.run(COACH_START)).text!
  expect(story.split('\n')[1]).toBe('Your story: ~/.claude/yescoach/start.html (open it in your browser) · simple version')
  expect(story).not.toContain('riya')
})

test('plain /coach, or a word it does not know, lists the commands', async (t, on) => {
  world(t, on, { answer: 'Read now' })
  for (const args of ['', 'help', 'stats']) {
    const out = await t.command.run(COACH(args))
    expect(out.text).toBe(HELP)
    expect(out.isTextDisplayOnly).toBe(true)
  }
  for (const c of ['/coach start', '/coach today', '/coach me', '/coach why', '??']) expect(HELP).toContain(c)
  // 5a: the tour is part of start; the full report is /coach today.
  expect(HELP).not.toContain('/coach tour')
  expect(HELP).not.toContain('/coach full')
  expect(RESULTS_LINE).toBe('yescoach: your story is open in your browser · /coach today for your day')
  expect(READY_LINE).toBe('yescoach: your story is ready · the chat says where to open it')
  // A question that ends in many question marks is caught too: how to send it.
  expect(HELP).toContain('This includes questions that end in many question marks, like “what???”. If that happens, press Use mine and it is sent as you typed it.')
  // UX review: one command per line, so it can be scanned.
  for (const l of HELP.split('\n').filter(l => l.startsWith('/coach'))) expect((l.match(/\/coach /g) ?? []).length).toBe(1)
  expect(HELP.split('\n').filter(l => l.startsWith('/coach')).length).toBeGreaterThanOrEqual(9)
})

test('a /coach reply of a few lines is drawn one line each', async (t, on) => {
  world(t, on, { answer: 'Read now' })
  const text = ['yescoach read 2 of your prompts (last 1 day).', '', 'Your full report: /x/report.html (opening it now)'].join('\n')
  for (const surface of ['terminal', 'desktop'] as const) {
    const ui = await t.ui.mount({ plugin: 'yescoach', component: 'CommandOutput', surface, props: { command: 'coach', args: 'start', text, isErrored: false } })
    expect(screen(await ui.drawn())).toEqual(['yescoach read 2 of your prompts (last 1 day).', ' ', 'Your full report: /x/report.html (opening it now)'])
    await ui.unmount()
  }
})

test('with Remote Control on, the chat still holds no words of your prompts', async (t, on) => {
  const w = world(t, on, { answer: 'Read now', stored: stored60(), remote: true })
  await w.start()
  const first = await t.command.run(COACH_START)
  const report = await t.command.run(COACH('today'))
  for (const out of [first, report]) expect(out.text).not.toContain('make the button blue')
})

test('a /coach start taken over by a newer one answers in one short line, not a second story', async (t, on) => {
  const w = world(t, on, { answer: 'Read now', stored: stored60() })
  await w.start()
  w.hold()
  const first = t.command.run(COACH_START)
  await w.settle()
  await w.clock.advance(11 * 60_000)
  const second = t.command.run(COACH_START)
  await w.settle()
  w.release()
  expect((await first).text).toBe('A newer /coach start is reading your chats; its reply will have your results.')
  expect((await second).text).toMatch(/^yescoach read \d+ of your prompts/)
})

// The band's row is drawn over what lies beneath it, never in its place: the
// engine's log said "answered ui.render without next()" for AbovePrompt.
test('the welcome and the band line each keep what lies beneath them', async (t, on) => {
  const w = world(t, on, { answer: 'Read now', fresh: true, failWrite: true })
  await w.start()
  const welcome = await t.ui.mount({ ...BAND, surface: 'terminal' })
  expect(await welcome.find({ type: 'Text', text: WELCOME[0] })).toBeDefined()
  expect(await welcome.keepsBeneath()).toBe(true)
  await welcome.unmount()
  await t.command.run(COACH_START)
  await w.settle()
  const failed = await t.ui.mount({ ...BAND, surface: 'terminal' })
  expect(await failed.find({ type: 'Text', text: /couldn't read/ })).toBeDefined()
  expect(await failed.keepsBeneath()).toBe(true)
  await failed.unmount()
})

// ---- Live typing hints v2: the one question before any draft leaves, and /coach hints.
const COACH_HINTS = (args: string) => ({ ...COACH_START, args })
const hintQuestions = (asked: string[]) => asked.filter(a => a.includes('Typing hints:'))

test('right after /coach start\'s read, typing hints ask once, in plain words; Yes is kept and no call goes out', async (t, on) => {
  const w = world(t, on, { answer: 'Read now', hintAnswer: 'Yes, send drafts', stored: stored60() })
  await w.start()
  await t.command.run(COACH_START)
  await w.settle()
  const q = hintQuestions(w.asked)
  expect(q.length).toBe(1)
  expect(q[0]).toContain("your unsent draft (secrets taken out), a few of your file names and past-prompt summaries, the last error line Claude saw, your last message in this chat, and the first line of Claude's last answer to Claude Haiku, a small model")
  expect(q[0]).toContain('a short rewrite of your prompt')
  expect(q[0]).toContain('It uses a little of your plan.')
  expect(w.store.get('hintConsent3')).toBe('yes')
  expect(w.modelCalls()).toBe(0)
  // Answered once: never asked again.
  await t.command.run(COACH_START)
  await w.settle()
  expect(hintQuestions(w.asked).length).toBe(1)
})

test('No is kept: local-only hints, never asked again; /coach hints on brings the model back', async (t, on) => {
  const w = world(t, on, { answer: 'Read now', hintAnswer: 'No, local hints only', stored: stored60() })
  await w.start()
  await t.command.run(COACH_START)
  await w.settle()
  expect(w.store.get('hintConsent3')).toBe('no')
  await t.command.run(COACH_START)
  await w.settle()
  expect(hintQuestions(w.asked).length).toBe(1)
  const out = await t.command.run(COACH_HINTS('hints on'))
  expect(out.text).toContain("your unsent draft (secrets taken out), a few of your file names and past-prompt summaries, the last error line Claude saw, your last message in this chat, and the first line of Claude's last answer go to haiku")
  expect(out.text).toContain('a short rewrite of your prompt')
  expect(w.store.get('hintConsent3')).toBe('yes')
  expect(w.store.get('hintsOff')).toBe(false)
})

test('with aiHints off the question is never asked', { options: { aiHints: false } }, async (t, on) => {
  const w = world(t, on, { answer: 'Read now', hintAnswer: 'Yes, send drafts', stored: stored60() })
  await w.start()
  await t.command.run(COACH_START)
  await w.settle()
  expect(hintQuestions(w.asked)).toEqual([])
})

test('/coach hints off and on; /coach quiet', async (t, on) => {
  const w = world(t, on, { answer: 'Read now' })
  await w.start()
  expect((await t.command.run(COACH_HINTS('hints off'))).text).toBe('Typing hints are off. /coach hints on brings them back.')
  expect(w.store.get('hintsOff')).toBe(true)
  expect((await t.command.run(COACH_HINTS('hints'))).text).toContain('Typing hints: off · /coach hints on')
  await t.command.run(COACH_HINTS('hints on'))
  expect(w.store.get('hintsOff')).toBe(false)
  expect((await t.command.run(COACH_HINTS('quiet'))).text).toBe('Quiet for today: no typing hints until tomorrow.')
  expect(w.store.get('quietDay')).toBeDefined()
})

test('/coach hints: the band with the last hints, a 👎 each (mutes that kind and ref, keeps the line), the week\'s lines', async (t, on) => {
  const w = world(t, on, { answer: 'Read now' })
  const row = (i: number, o: Record<string, unknown> = {}) => ({ id: `r${i}`, ts: NOW - 3_600_000 + i, sessionId: 's1', kind: 'where', lane: 'model', shown: true, lang: 'en', ref: 'src/features/verify/', line: '◆ coach: → add · Claude starts there instead of searching', outcome: 'accepted', tokensIn: 300, tokensCached: 600, tokensOut: 30, ...o })
  w.store.set('hintLog', [row(1), row(2, { kind: 'steps', ref: 'steps', line: '◆ → list them · your 3+ ask prompts: fix-up 2 in 3 (9)', outcome: 'ignored' }), row(3, { shown: false, heldBack: true, line: undefined })])
  w.store.set('hintConsent3', 'yes')
  await w.start()
  const out = await t.command.run(COACH_HINTS('hints'))
  expect(out.text).toContain('Typing hints: on · written by haiku from your draft · profile normal · /coach hints off')
  expect(out.text).toContain('refining: 2 shown · you took 1 · fix-up after: too few to tell yet · cost 3k tokens')
  for (const surface of ['terminal', 'desktop'] as const) {
    const ui = await t.ui.mount({ ...BAND, surface })
    const lines = screen(await ui.drawn()).join('\n')
    expect(lines).toContain('yescoach · your last typing hints')
    expect(lines).toContain('one step at a time')
    expect(lines).toContain('◆ → list them · your 3+ ask prompts: fix-up 2 in 3 (9)')
    await ui.unmount()
  }
  const ui = await t.ui.mount({ ...BAND, surface: 'terminal' })
  await ui.press({ key: 'hint-miss-r2' })
  await ui.unmount()
  expect(w.store.get('hintMutes')).toEqual([{ kind: 'steps', ref: 'steps' }])
  expect(w.store.get('hintMisses')).toEqual([{ ts: NOW, line: '◆ → list them · your 3+ ask prompts: fix-up 2 in 3 (9)' }])
  const after = await t.ui.mount({ ...BAND, surface: 'terminal' })
  expect(screen(await after.drawn()).join('\n')).not.toContain('→ list them')
  await after.press({ key: 'hints-close' })
  expect(screen(await after.drawn()).join('\n')).not.toContain('your last typing hints')
  await after.unmount()
})

test('the old hint-row tail is gone: the hint row shows only the engine\'s own words and the first-run line', async (t, on) => {
  const w = world(t, on, { answer: 'Read now', firstRunDone: true })
  await w.start()
  const ui = await t.ui.mount({ ...HINT, surface: 'terminal' })
  expect((await ui.find({ type: 'Text' }))?.text).toBe('? for shortcuts')
  await ui.unmount()
})

// ---- 4a: the daily page, its commands and the once-a-day recap.
const TODAY_PAGE = '/cfg/yescoach/today.html'
const WEEK_PAGE = '/cfg/yescoach/week.html'
// 4 asks yesterday (local noon), each its own session: none asked again.
function yesterday4(): Turn[] {
  const noon = new Date(NOW - DAY)
  noon.setHours(12, 0, 0, 0)
  return stored60().slice(0, 4).map((x, i) => ({ ...x, sessionId: `y${i}`, fixup: false, ts: new Date(noon.getTime() + i * 60_000).toISOString() }))
}

test('/coach today writes the daily page and says where; /coach week opens the week; /coach report is the day', async (t, on) => {
  const w = world(t, on, { answer: 'Read now', stored: stored60(), firstRunDone: true })
  await w.start()
  await w.settle()
  expect((await t.command.run(COACH('today'))).text).toBe(`Your day: ${TODAY_PAGE} (opening it now)`)
  expect(w.text(TODAY_PAGE)).toContain('<title>Coach · your report</title>')
  expect((await t.command.run(COACH('week'))).text).toBe(`Your week: ${WEEK_PAGE} (opening it now)`)
  expect(w.text(WEEK_PAGE)).toContain('"open":"week"')
  expect((await t.command.run(COACH('report'))).text).toBe(`Your day: ${TODAY_PAGE} (opening it now)`)
  expect(w.ran).toEqual([['open', TODAY_PAGE], ['open', WEEK_PAGE], ['open', TODAY_PAGE]])
})

test('/coach today before any read says to start first', async (t, on) => {
  const w = world(t, on, { answer: 'Read now' })
  await w.start()
  expect((await t.command.run(COACH('today'))).text).toBe('yescoach: no report yet — type /coach start first.')
  expect(w.ran).toEqual([])
})

test('the daily page is refreshed after the history read at session start', async (t, on) => {
  const w = world(t, on, { answer: 'Read now', stored: stored60(), firstRunDone: true })
  await w.start()
  await w.settle()
  expect(w.text(TODAY_PAGE)).toContain('<title>Coach · your report</title>')
  expect(w.ran).toEqual([])
})

test('the recap shows once a day after a day with asks; never on a quiet day; never for a new user', async (t, on) => {
  const toasts: string[] = []
  on('ui.toast', (_, e) => { toasts.push(e.text); return { value: undefined } })
  const w = world(t, on, { answer: 'Read now', stored: yesterday4(), firstRunDone: true })
  await w.start()
  await w.settle()
  expect(toasts).toEqual(['Yesterday Claude got 6 of 6 prompts right the first time · /coach today to see more'])
  await w.start()
  await w.settle()
  expect(toasts.length).toBe(1)
})

test('no recap on a quiet day or for a new user', async (t, on) => {
  const toasts: string[] = []
  on('ui.toast', (_, e) => { toasts.push(e.text); return { value: undefined } })
  const w = world(t, on, { answer: 'Read now', stored: yesterday4(), firstRunDone: true })
  const d = new Date(NOW)
  w.store.set('quietDay', `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`)
  await w.start()
  await w.settle()
  expect(toasts).toEqual([])
})


test('I5: a headless run (claude -p) neither refreshes the page nor uses up the recap', async (t, on) => {
  const toasts: string[] = []
  on('ui.toast', (_, e) => { toasts.push(e.text); return { value: undefined } })
  const w = world(t, on, { answer: 'Read now', stored: yesterday4(), firstRunDone: true })
  await t.session.start({ cwd: '/work/app', surface: 'desktop', isInteractive: false })
  await w.settle()
  expect(toasts).toEqual([])
  expect(w.text(TODAY_PAGE)).toBeUndefined()
  expect(w.store.get('recapDay')).toBeUndefined()
})

test('I4: the session ends at once; the page is not rebuilt in its way', async (t, on) => {
  on('session.end', () => ({ sessionId: 's1' }) as never)
  const w = world(t, on, { answer: 'Read now', stored: stored60(), firstRunDone: true })
  await w.start()
  await w.settle()
  w.files.delete(TODAY_PAGE)
  await t.session.end({ reason: 'exit' } as never)
  await w.settle()
  expect(w.text(TODAY_PAGE)).toBeUndefined()
})

// ---- 4d: /coach me — one lesson in the band, only when asked.
const ME = { ...COACH_START, args: 'me' }
// Many wide searches with no helper, and plan mode on 3 days (step 2): the
// lesson about helpers (subagents, step 3) is theirs.
function searches(): Turn[] {
  const at = (h: number) => new Date(Date.parse('2026-12-01T00:00:00.000Z') + h * 3_600_000).toISOString()
  return [
    ...Array.from({ length: 12 }, (_, i) => mk({ kind: 'research', toolCalls: 20, agents: 0, tools: ['Read', 'Grep'], ts: at(i * 2) })),
    ...[30, 60, 90].map(h => mk({ kind: 'feature', tools: ['ExitPlanMode', 'Edit'], ts: at(h) })),
  ]
}

test('5b: /coach me shows today\'s pick as a coach card: the move, what to try, and four buttons', { options: { hintProfile: 'test' } }, async (t, on) => {
  const w = world(t, on, { answer: 'Read now', stored: searches(), firstRunDone: true })
  await w.start()
  await w.settle()
  const out = await t.command.run(ME)
  expect(out.isTextDisplayOnly).toBe(true)
  const lines = await bandLines(t)
  expect(lines).toContain('[ Study it ] [ I\'ll try it ] [ Not for me ] [ Close ]')
  expect(lines.some(l => l.startsWith('▸ Try it'))).toBe(true)
  // Logged once: the id and the time, nothing else.
  const log = w.text('/cfg/yescoach/moves-2026-12.jsonl')!.trim().split('\n').map(l => JSON.parse(l))
  expect(log.length).toBe(1)
  expect(Object.keys(log[0]).sort()).toEqual(['at', 'id', 'shown'])
  expect(w.modelCalls()).toBe(0)
})

test('5b: Study it opens the study page at that move and keeps the card; I\'ll try it and Not for me are logged and close it', { options: { hintProfile: 'test' } }, async (t, on) => {
  const w = world(t, on, { answer: 'Read now', stored: searches(), firstRunDone: true })
  await w.start()
  await w.settle()
  await t.command.run(ME)
  const id = JSON.parse(w.text('/cfg/yescoach/moves-2026-12.jsonl')!.trim().split('\n')[0]!).id as string
  const ui = await t.ui.mount({ ...BAND, surface: 'terminal' })
  await t.ui.press({ plugin: 'yescoach', key: 'card-study' })
  await w.settle()
  expect(w.ran.at(-1)?.[1]).toMatch(new RegExp(`study\\.html#${id}$`))
  expect(w.text('/cfg/yescoach/study.html')).toMatch(/^<!DOCTYPE html>/)
  expect((await bandLines(t)).some(l => l.startsWith('[ Study it'))).toBe(true)
  await t.ui.press({ plugin: 'yescoach', key: 'card-try' })
  await w.settle()
  await ui.unmount()
  expect((await bandLines(t)).some(l => l.startsWith('[ Study it'))).toBe(false)
  const log = w.text('/cfg/yescoach/moves-2026-12.jsonl')!.trim().split('\n').map(l => JSON.parse(l))
  expect(log.at(-1)).toEqual({ at: NOW, id, said: 'try' })
  await t.command.run(ME)
  const ui2 = await t.ui.mount({ ...BAND, surface: 'terminal' })
  await t.ui.press({ plugin: 'yescoach', key: 'card-not' })
  await w.settle()
  await ui2.unmount()
  expect(w.text('/cfg/yescoach/moves-2026-12.jsonl')!.trim().split('\n').map(l => JSON.parse(l)).at(-1)).toMatchObject({ id, said: 'not-for-me' })
})

test('5b: /coach me before any read says how to start, and reads nothing', async (t, on) => {
  const w = world(t, on, { answer: 'Read now' })
  const out = await t.command.run(ME)
  expect(out.text).toBe('To get your daily pick, the coach first reads your chats. Type /coach start.')
  expect(w.asked.length).toBe(0)
  expect(w.text('/cfg/yescoach/moves-2026-12.jsonl')).toBeUndefined()
})

test('5b: the card is never empty — with every move shown lately, it still has a pick', { options: { hintProfile: 'test' } }, async (t, on) => {
  const w = world(t, on, { answer: 'Read now', stored: stored60(), firstRunDone: true })
  await w.start()
  await w.settle()
  w.put('/cfg/yescoach/moves-2026-12.jsonl', MOVES.map(m => JSON.stringify({ at: NOW - DAY, id: m.id, shown: true })).join('\n') + '\n')
  await t.command.run(ME)
  expect((await bandLines(t)).some(l => l.startsWith('[ Study it'))).toBe(true)
})

test('5b: your next message closes the card', { options: { hintProfile: 'test' } }, async (t, on) => {
  on('prompt.submit', (_, e) => ({ text: e.text }))
  const w = world(t, on, { answer: 'Read now', stored: searches(), firstRunDone: true })
  await w.start()
  await w.settle()
  await t.command.run(ME)
  expect((await bandLines(t)).some(l => l.startsWith('[ Study it'))).toBe(true)
  await typed(t, 'thanks')
  await w.settle()
  expect((await bandLines(t)).some(l => l.startsWith('[ Study it'))).toBe(false)
})

test('4d: help, the command hint and what Claude is told all name /coach me', async (t, on) => {
  world(t, on, { answer: 'Read now' })
  expect(HELP).toContain("/coach me: today's pro move or principle, made for you")
  expect(ABOUT).toContain('/coach me')
  expect(ABOUT).not.toMatch(/tokens|\d|●|★/)
})

test('final M1: a ?? review takes the band from the /coach me card; the two never stack', { options: { hintProfile: 'test' } }, async (t, on) => {
  const w = world(t, on, { answer: 'Read now', stored: searches(), firstRunDone: true })
  await w.start()
  await w.settle()
  await t.command.run(ME)
  expect((await bandLines(t)).some(l => l.startsWith('[ Study it'))).toBe(true)
  await typed(t, 'fix the login page so the error goes away ??')
  await w.settle()
  expect((await bandLines(t)).some(l => l.startsWith('[ Study it'))).toBe(false)
})

test('final UX: the recap says yesterday and the usual the same way', () => {
  expect(recapLine(9, 11, 0.7, 4)).toBe('Yesterday Claude got 9 of 11 prompts right the first time (usually about 8 of 11) · the coach helped 4 times · /coach today to see more')
  expect(recapLine(6, 6, null, 0)).toBe('Yesterday Claude got 6 of 6 prompts right the first time · /coach today to see more')
  expect(recapLine(3, 4, 0.5, 1)).toBe('Yesterday Claude got 3 of 4 prompts right the first time (usually about 2 of 4) · the coach helped 1 time · /coach today to see more')
})

// ---- 5a Task 1: one slot above the box.

test('5a: right after /coach start, /coach me shows the card alone — never the results line too (the "double")', { options: { hintProfile: 'test' } }, async (t, on) => {
  const w = world(t, on, { answer: 'Read now', stored: searches(), firstRunDone: true })
  await w.start()
  await t.command.run(COACH_START)
  await w.settle()
  await t.command.run(ME)
  await w.settle()
  const lines = await bandLines(t)
  expect(lines.some(l => l.startsWith('[ Study it'))).toBe(true)
  expect(lines.some(l => l.includes('yescoach:'))).toBe(false)
})

test('5a: any /coach command clears what shows above the box first, an unknown word too', { options: { hintProfile: 'test' } }, async (t, on) => {
  const w = world(t, on, { answer: 'Read now', stored: searches(), firstRunDone: true })
  await w.start()
  await w.settle()
  await t.command.run(ME)
  expect((await bandLines(t)).some(l => l.startsWith('[ Study it'))).toBe(true)
  await t.command.run(COACH('nonsense'))
  await w.settle()
  expect((await bandLines(t)).some(l => l.startsWith('[ Study it'))).toBe(false)
})

test('5a: /coach hints takes the slot from the card; the two never stack', { options: { hintProfile: 'test' } }, async (t, on) => {
  const w = world(t, on, { answer: 'Read now', stored: searches(), firstRunDone: true })
  await w.start()
  await w.settle()
  await t.command.run(ME)
  expect((await bandLines(t)).some(l => l.startsWith('[ Study it'))).toBe(true)
  await t.command.run(COACH('hints'))
  await w.settle()
  expect((await bandLines(t)).some(l => l.startsWith('[ Study it'))).toBe(false)
})


// ---- 5a Task 5: the story is written by the person's model, after asking.

// The model's reply: the template it was sent, with one line of its own.
const rewrite = (e: { prompt: unknown }) => {
  const tpl = JSON.parse(String(e.prompt).split('TEMPLATE:\n')[1]!) as { en: { s1: { beats: string[] } }; hi: unknown }
  tpl.en.s1.beats[0] = 'Hello from the model. Eyes up!'
  return JSON.stringify(tpl)
}

test('5a: Write it — one model call with the numbers and at most 7 short prompt lines; the page has its lines', async (t, on) => {
  const w = world(t, on, { answer: 'Read now', stored: stored60(), story: 'Write it', reply: rewrite })
  await w.start()
  const out = await t.command.run(COACH_START)
  expect(w.asked.some(a => a.includes(STORY_ASK.slice(0, 40)))).toBe(true)
  expect(w.modelCalls()).toBe(1)
  expect(w.requests[0]!.model).toBe('opus')
  const facts = JSON.parse(String(w.requests[0]!.prompt).split('\n')[1]!) as { examples: { text: string }[] }
  expect(facts.examples.length).toBeLessThanOrEqual(7)
  expect(facts.examples.every(e => e.text.length <= 160)).toBe(true)
  expect(out.text!.split('\n')[1]).toBe(`Your story: ${START_PAGE} (opening it now)`)
  expect(w.text(START_PAGE)).toContain('Hello from the model. Eyes up!')
})

for (const story of ['Simple version', '']) {
  test(`5a: ${story || 'the question dismissed'} — no model call, the template page`, async (t, on) => {
    const w = world(t, on, { answer: 'Read now', stored: stored60(), story, reply: rewrite })
    await w.start()
    const out = await t.command.run(COACH_START)
    expect(w.modelCalls()).toBe(0)
    expect(out.text!.split('\n')[1]).toContain('· simple version')
  })
}

for (const [name, reply] of [['fails', () => 'deny' as const], ['answers nonsense', () => 'not json at all']] as const) {
  test(`5a: the model ${name} — the simple version opens, nothing hangs`, async (t, on) => {
    const w = world(t, on, { answer: 'Read now', stored: stored60(), story: 'Write it', reply })
    await w.start()
    const out = await t.command.run(COACH_START)
    expect(out.text!.split('\n')[1]).toBe(`Your story: ${START_PAGE} (opening it now) · simple version`)
    expect(w.text(START_PAGE)).toMatch(/^<!DOCTYPE html>/)
  })
}

test('5a: the same story again is kept — no second question and no second call', async (t, on) => {
  const w = world(t, on, { answer: 'Read now', stored: stored60(), story: 'Write it', reply: rewrite })
  await w.start()
  await t.command.run(COACH_START)
  const asks = w.asked.filter(a => a.includes('Write your story')).length
  await t.command.run(COACH_START)
  expect(w.modelCalls()).toBe(1)
  expect(w.asked.filter(a => a.includes('Write your story')).length).toBe(asks)
  expect(w.text(START_PAGE)).toContain('Hello from the model. Eyes up!')
})

test('final I1: a story kept for old numbers is not reused when the numbers change', async (t, on) => {
  const w = world(t, on, { answer: 'Read now', stored: stored60(), story: 'Write it', reply: rewrite })
  await w.start()
  await t.command.run(COACH_START)
  // The same history, one more prompt: other numbers, so a new story is asked for.
  const saved = JSON.parse(w.text('/cfg/yescoach/start-script.json')!) as { hash: string }
  w.files.set('/cfg/yescoach/start-script.json', new TextEncoder().encode(JSON.stringify({ ...saved, hash: 'other' })))
  await t.command.run(COACH_START)
  expect(w.modelCalls()).toBe(2)
})

test('final I1: a kept story is checked again against today\'s shape before it is shown', async (t, on) => {
  const w = world(t, on, { answer: 'Read now', stored: stored60(), story: 'Write it', reply: rewrite })
  await w.start()
  await t.command.run(COACH_START)
  const saved = JSON.parse(w.text('/cfg/yescoach/start-script.json')!) as { hash: string; scripts: { en: { s2: { beats: string[] } } } }
  saved.scripts.en.s2.beats = []
  w.files.set('/cfg/yescoach/start-script.json', new TextEncoder().encode(JSON.stringify(saved)))
  await t.command.run(COACH_START)
  expect(w.modelCalls()).toBe(1)
  const data = JSON.parse(/<script type="application\/json" id="data">([\s\S]*?)<\/script>/.exec(w.text(START_PAGE)!)![1]!) as { scripts: { en: { s2: { beats: string[] } } } }
  expect(data.scripts.en.s2.beats.length).toBeGreaterThan(0)
})
