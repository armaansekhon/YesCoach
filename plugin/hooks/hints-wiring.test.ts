// Plan 2d fix wave I9: the wiring in ui/hints.tsx, driven through a small
// fake engine (a clock whose timers the test fires, a store, the box, the
// model). Edit → pause → answer → →/Ctrl+→ → change → send, as the engine
// raises them, checked by what is painted, filled, stored and called.
import { expect, test } from 'claude-code/testing'
import type { EngineInterface, ModelCompleteResult, PromptChangeInput, PromptEditInput, UiKeyInput } from 'claude-code'
import { configureHints, hintChange, hintEdit, hintKey, hintSubmit, resetHints, sameDraft } from './ui/hints'

const NOW = Date.parse('2026-12-18T10:00:00.000Z')
const DRAFT = 'fix the verify badge not showing after rating'
const ADD = ' — done when the badge shows after rating'
const BEST = 'Fix the verify badge not showing after rating. Check iOS and Android. Done when it shows right after a rating.'
const USAGE = { input_tokens: 300, output_tokens: 700, cache_read_input_tokens: 1200, cache_creation_input_tokens: 0 }
const answer = (o: { add?: string; best?: string } = {}): ModelCompleteResult => ({
  isAnswered: true,
  text: JSON.stringify({ k: 'done', add: o.add ?? ADD, best: o.best ?? BEST, adds: ['platform', 'done'], why: 'Claude knows when to stop', gain: 3 }),
  usage: USAGE,
})

type Complete = (req: { prompt?: string }, o: { signal: AbortSignal }) => Promise<ModelCompleteResult>

function world(o: { consent?: Record<string, unknown>; store?: Record<string, unknown>; planUsed?: number } = {}) {
  resetHints()
  configureHints({ liveHints: true, aiHints: true, hintModel: 'haiku', dailyCalls: 150, trigger: '??', profile: 'test' })
  let now = NOW
  const timers: { at: number; fn: () => void; off: boolean }[] = []
  const store = new Map<string, unknown>(Object.entries({ hintConsent3: 'yes', ...o.consent, ...o.store }))
  const box = { text: '', cursor: 0 }
  const paints: string[] = []
  const fills: { text: string; mode?: string }[] = []
  const asked: string[] = []
  const logs: string[] = []
  const prompts: string[] = []
  let complete: Complete = async () => answer()
  const $ = {
    ui: {
      log: (text: string) => { logs.push(text) },
      ask: async (q: string) => { asked.push(q); return 'Yes, send drafts' },
    },
    store: {
      get: async (k: string) => store.get(k),
      set: async (k: string, v: unknown) => { store.set(k, JSON.parse(JSON.stringify(v))) },
    },
    state: { get: async () => ({ value: undefined, version: 0 }), set: async () => ({ isSet: true, version: 1 }) },
    clock: {
      now: async () => now,
      after: (ms: number, fn: () => void) => {
        const t = { at: now + ms, fn, off: false }
        timers.push(t)
        return { cancel: () => { t.off = true } }
      },
    },
    session: {
      id: async () => 's1',
      cwd: async () => '/w',
      info: async () => ({ dataRules: [], isScreenReader: false, isWorkspaceRemote: false, state: { status: 'idle' } }),
      usage: async () => ({ context: { percent: 10, breakdown: { isPersistedOffBox: false } }, rateLimits: o.planUsed === undefined ? [] : [{ kind: 'five_hour', percentUsed: o.planUsed }] }),
      messages: async () => [],
    },
    prompt: {
      read: async () => ({ ...box }),
      paint: async (p: { decorations?: { virtualText?: string }[] }) => {
        paints.push((p.decorations ?? []).map(d => d.virtualText ?? '').join(''))
        return { isPainted: true }
      },
      fill: async (f: { text: string; mode?: string }) => { fills.push(f); return { isFilled: true } },
    },
    fs: { exists: async () => true, read: async () => '', list: async () => [] },
    vcs: { status: async () => ({ changes: [] }) },
    model: { complete: (req: { prompt?: string }, opt: { signal: AbortSignal }) => { prompts.push(req.prompt ?? ''); return complete(req, opt) } },
  } as unknown as EngineInterface
  const flush = async () => { for (let i = 0; i < 400; i++) await Promise.resolve() }
  return {
    $, store, box, paints, fills, asked, logs, prompts,
    model(fn: Complete) { complete = fn },
    // Typing: the box takes `input` at its end.
    async type(input: string) {
      const before = box.text
      box.text = before + input
      box.cursor = box.text.length
      const e = { text: before, cursor: before.length, start: before.length, end: before.length, inputText: input, origin: { kind: 'key' } } as unknown as PromptEditInput
      const deco = await hintEdit($, e, { text: box.text, cursor: box.cursor })
      await flush()
      return deco.map(d => d.virtualText ?? '').join('')
    },
    // Backspace until the box is empty.
    async erase() {
      const before = box.text
      box.text = ''
      box.cursor = 0
      const e = { text: before, cursor: before.length, start: 0, end: before.length, inputText: '', origin: { kind: 'key' } } as unknown as PromptEditInput
      await hintEdit($, e, { text: '', cursor: 0 })
      await flush()
    },
    // The pause: time passes and the timers due fire.
    async pause(ms = 800) {
      now += ms
      for (const t of timers.filter(x => !x.off && x.at <= now)) {
        t.off = true
        t.fn()
      }
      await flush()
    },
    key(k: Partial<UiKeyInput>) {
      return hintKey($, { key: 'right', ctrl: false, shift: false, meta: false, ...k } as UiKeyInput, (() => 'next') as never)
    },
    // The box took a fill (ours) or another change.
    async change(text: string, origin: PromptChangeInput['origin']) {
      box.text = text
      box.cursor = text.length
      await hintChange($, { text, cursor: text.length, origin })
      await flush()
    },
    async send() {
      const text = box.text
      await hintSubmit($, text)
      box.text = ''
      box.cursor = 0
      await flush()
    },
  }
}
const OURS = { kind: 'plugin', name: 'yescoach' } as unknown as PromptChangeInput['origin']

test('I2: typing past the ghost drops the best version; Ctrl+→ never puts a best version written for the draft before', async () => {
  const w = world()
  await w.type(DRAFT)
  await w.pause()
  expect(w.paints.some(p => p.includes('✦ Suggested prompt') && p.includes('Fix the verify badge'))).toBe(true)
  const drawn = await w.type(' on iOS')
  expect(drawn).not.toContain('✦ Suggested prompt')
  expect(drawn).toContain('→ add')
  w.key({ ctrl: true })
  await Promise.resolve()
  expect(w.fills.some(f => f.mode === 'replace')).toBe(false)
})

test('I2: Ctrl+→ on the draft it was written for puts the best version in; the fill settles it and the send counts it as accepted, not written', async () => {
  const w = world()
  await w.type(DRAFT)
  await w.pause()
  w.key({ ctrl: true })
  await Promise.resolve()
  expect(w.fills).toEqual([{ text: BEST, mode: 'replace' }])
  await w.change(BEST, OURS)
  await w.send()
  const t = w.store.get('hintTeach') as { recent: string[][]; accepted: Record<string, number> }
  expect(t.accepted).toEqual({ platform: 1, done: 1 })
  expect(t.recent.at(-1)).toEqual([])
})

test('I2: a cache hit for a shorter draft gives no best version', async () => {
  const w = world()
  await w.type(DRAFT)
  await w.pause()
  await w.send()
  await w.type(`${DRAFT} quickly please`)
  await w.pause()
  expect(w.prompts.length).toBe(1)
  expect(w.logs.some(l => l.includes('cache: prefix hit'))).toBe(true)
  expect(w.logs.some(l => l.includes('best held back: B-other-draft'))).toBe(true)
  expect(w.paints.slice(1).some(p => p.includes('✦ Suggested prompt'))).toBe(false)
})

test('I3: a draft with a paste gets no best version (the paste would be lost); the paste never leaves', async () => {
  const w = world()
  await w.type(`${DRAFT}, the log: `)
  await w.type('TypeError: x is undefined\n  at a (VerifyCard.tsx:12)\n  at b (Rating.tsx:40)\n  at c (App.tsx:3)\n')
  await w.pause()
  expect(w.prompts.length).toBe(1)
  expect(w.prompts[0]).not.toContain('TypeError')
  expect(w.logs.some(l => l.includes('best held back: B-paste'))).toBe(true)
  expect(w.paints.some(p => p.includes('✦ Suggested prompt'))).toBe(false)
})

test('I6: timeouts are failures: they count toward the day and three in a row pause the calls', async () => {
  const w = world()
  w.model(async () => ({ isAnswered: false, reason: 'aborted' }) as unknown as ModelCompleteResult)
  for (const screen of ['home', 'settings', 'profile']) {
    await w.type(`${DRAFT} on the ${screen} screen`)
    await w.pause()
    await w.send()
  }
  expect(w.prompts.length).toBe(3)
  expect((w.store.get('hintDay') as { calls: number }).calls).toBe(3)
  await w.type(`${DRAFT} on the login screen`)
  await w.pause()
  expect(w.prompts.length).toBe(3)
  expect(w.logs.some(l => l.includes('call cap: failures'))).toBe(true)
})

test('I6: a failed call\'s usage is spent; the day\'s tokens weigh cached reads at a tenth', async () => {
  const w = world()
  w.model(async () => ({ isAnswered: false, reason: 'empty-reply', usage: USAGE }) as unknown as ModelCompleteResult)
  await w.type(DRAFT)
  await w.pause()
  expect(w.store.get('hintDay')).toEqual({ day: '2026-12-18', calls: 1, tokens: 300 + 120 + 700 })
})

test('I6 (revised live run 2026-12-18; hint study): bursts of typing: quick cuts are free up to 10 a draft, then the cap holds (6 for a draft written on past its hints)', async () => {
  const w = world()
  w.model((_, o) => new Promise(res => o.signal.addEventListener('abort', () => res({ isAnswered: false, reason: 'aborted' } as unknown as ModelCompleteResult))))
  await w.type(DRAFT)
  for (let i = 0; i < 20; i++) {
    await w.pause()
    await w.type(` w${i}`)
  }
  await w.pause()
  expect(w.prompts.length).toBe(16)
  expect(w.logs.some(l => l.includes('6 calls started on this draft'))).toBe(true)
  expect(w.store.get('hintDay')).toMatchObject({ calls: 0 })
})

test('I8: an addition taken with → is not counted as the person\'s own habit', async () => {
  const w = world()
  await w.type(DRAFT)
  await w.pause()
  w.key({})
  await Promise.resolve()
  expect(w.fills).toEqual([{ text: ADD, mode: 'append' }])
  await w.change(DRAFT + ADD, OURS)
  await w.send()
  expect((w.store.get('hintTeach') as { recent: string[][] }).recent).toEqual([[]])
})

test('I8: a send before the teaching state was read never writes over it', async () => {
  const stored = { recent: [['done'], ['done'], ['done'], ['done']], accepted: { scope: 2 } }
  const w = world({ store: { hintTeach: stored } })
  await w.type('fix the badge, done when it shows')
  await w.send()
  expect(w.store.get('hintTeach')).toEqual({ recent: [['done'], ['done'], ['done'], ['done'], ['done']], accepted: { scope: 2 } })
})

test('I1: a yes to the earlier, narrower question does not count: asked once more, with what is sent now', async () => {
  const w = world({ consent: { hintConsent3: undefined, hintConsent2: 'yes' } })
  w.store.delete('hintConsent3')
  await w.type(DRAFT)
  await w.pause()
  // Live run 2026-12-18: the yes runs the draft already in the box (it used to wait for a keystroke).
  expect(w.prompts.length).toBe(1)
  expect(w.logs.some(l => l.includes('consent: yes, running the draft in the box'))).toBe(true)
  expect(w.asked.length).toBe(1)
  expect(w.asked[0]).toContain("the first line of Claude's last answer")
  expect(w.asked[0]).toContain('your last message in this chat')
  expect(w.asked[0]).toContain('a short rewrite of your prompt')
  expect(w.store.get('hintConsent3')).toBe('yes')
  // Asked once a session.
  await w.send()
  await w.type(`${DRAFT} on the home screen`)
  await w.pause()
  expect(w.asked.length).toBe(1)
})

test('a clear while a call runs cuts it; nothing is painted for the old draft', async () => {
  const w = world()
  let release: (r: ModelCompleteResult) => void = () => {}
  w.model(() => new Promise(res => { release = res }))
  await w.type(DRAFT)
  await w.pause()
  await w.change('', { kind: 'clear' } as unknown as PromptChangeInput['origin'])
  release(answer())
  await w.pause(10)
  expect(w.paints.some(p => p.includes('→') || p.includes('◆'))).toBe(false)
  expect(w.logs.some(l => l.includes('call aborted: prompt.change'))).toBe(true)
})

test('live run 2026-12-18: a timed-out call leaves the free checklist line for the task type, not nothing', async () => {
  const w = world()
  w.model(async () => ({ isAnswered: false, reason: 'aborted' }) as unknown as ModelCompleteResult)
  await w.type('create a short brief DSR for today')
  await w.pause()
  expect(w.logs.some(l => l.includes('local: checklist after timeout'))).toBe(true)
})

test('live run 2026-12-18: a space typed after the best version shows does not drop it', () => {
  expect(sameDraft('what to do here ', 'what to do here')).toBe(true)
  expect(sameDraft('what to do here now', 'what to do here')).toBe(false)
})

test('live run 2026-12-18: Tab puts the best version in; Tab while an @-file is being typed is left to the box', async () => {
  const w = world()
  await w.type(DRAFT)
  await w.pause()
  w.key({ key: 'tab' })
  await Promise.resolve()
  expect(w.fills).toEqual([{ text: BEST, mode: 'replace' }])
  const w2 = world()
  await w2.type(DRAFT)
  await w2.pause()
  await w2.type(' @src/rat')
  expect(w2.key({ key: 'tab' })).toBe('next')
})

test('Tab adds the hint where there is no best version; shift+Tab, an @-file and no hint are left to the box', async () => {
  const noBest = async () => {
    const w = world()
    w.model(async () => answer({ best: '' }))
    await w.type(DRAFT)
    await w.pause()
    return w
  }
  const right = await noBest()
  expect(right.key({ key: 'right' })).toEqual({})
  expect(right.fills).toEqual([{ text: ADD, mode: 'append' }])
  // world() starts the hints afresh, so the Tab run gets its own.
  const tab = await noBest()
  expect(tab.key({ key: 'tab' })).toEqual({})
  expect(tab.fills).toEqual([{ text: ADD, mode: 'append' }])
  const shifted = await noBest()
  expect(shifted.key({ key: 'tab', shift: true })).toBe('next')
  const at = await noBest()
  await at.type(' @src/rat')
  expect(at.key({ key: 'tab' })).toBe('next')
  const bare = world()
  expect(bare.key({ key: 'tab' })).toBe('next')
})

test('live run 2026-12-18: changing the draft (not erasing it) gets a fresh look after the next pause', async () => {
  const w = world()
  await w.type(DRAFT)
  await w.pause()
  const calls = w.prompts.length
  await w.type(' and also the rating stars on the profile screen look wrong on android')
  await w.pause()
  expect(w.prompts.length).toBe(calls + 1)
})

test('live run 2026-12-18: emptying the box wipes the painted hint, so it never comes back on the next draft', async () => {
  const w = world()
  await w.type(DRAFT)
  await w.pause()
  expect(w.paints.at(-1)).toContain('✦ Suggested prompt')
  await w.erase()
  expect(w.paints.at(-1)).toBe('')
})

test('live run 2026-12-18 (2): with the plan 85%+ used, no AI call, but the free checklist line shows and says why', async () => {
  const w = world({ planUsed: 88 })
  await w.type('create a short brief DSR for today')
  await w.pause()
  expect(w.prompts).toEqual([])
  expect(w.paints.at(-1)).toContain('AI hints paused: your Claude plan is 88% used')
})

test('live run 2026-12-18 (3): typing after a hint shows draws it once — the earlier paint is cleared, the edit answer carries it', async () => {
  const w = world()
  await w.type(DRAFT)
  await w.pause()
  expect(w.paints.at(-1)).not.toBe('')
  const drawn = await w.type(' ')
  expect(drawn).not.toBe('')
  expect(w.paints.at(-1)).toBe('')
})

test('live run 2026-12-18 (4): after a hint shows, clearing the box and typing a new draft may show the next one (normal profile)', async () => {
  configureHints({ liveHints: true, aiHints: true, hintModel: 'haiku', dailyCalls: 150, trigger: '??', profile: 'normal' })
  const w = world()
  configureHints({ liveHints: true, aiHints: true, hintModel: 'haiku', dailyCalls: 150, trigger: '??', profile: 'normal' })
  await w.type('fix it now please')
  await w.pause()
  const first = w.logs.filter(l => l.includes('shown:')).length
  expect(first).toBeGreaterThan(0)
  // Sent with the hint standing (ignored): the gap grows to one sent prompt.
  await w.send()
  await w.erase()
  const mark = w.logs.length
  await w.type('fix this issue')
  await w.pause()
  expect(w.logs.slice(mark).some(l => l.includes('show cap: gap'))).toBe(false)
  expect(w.logs.filter(l => l.includes('shown:')).length).toBeGreaterThan(first)
})

test('live run 2026-12-18 (5): writing on past a hint mid-sentence is not ignoring it — the longer draft gets its own hint', async () => {
  configureHints({ liveHints: true, aiHints: true, hintModel: 'haiku', dailyCalls: 150, trigger: '??', profile: 'normal' })
  const w = world({ planUsed: 100 })
  configureHints({ liveHints: true, aiHints: true, hintModel: 'haiku', dailyCalls: 150, trigger: '??', profile: 'normal' })
  await w.type('how much work is left')
  await w.pause()
  expect(w.logs.some(l => l.includes('shown: checklist'))).toBe(true)
  const mark = w.logs.length
  await w.type(' for the backend team this week')
  await w.pause()
  const after = w.logs.slice(mark)
  expect(after.some(l => l.includes('ignored:'))).toBe(false)
  expect(after.some(l => l.includes('show cap: gap'))).toBe(false)
  expect(after.some(l => l.includes('shown: checklist'))).toBe(true)
})

test('live run 2026-12-18 (6): a question gets its suggested prompt — not the generic checklist — when the AI adds what it lacked', async () => {
  configureHints({ liveHints: true, aiHints: true, hintModel: 'haiku', dailyCalls: 150, trigger: '??', profile: 'normal' })
  const w = world()
  configureHints({ liveHints: true, aiHints: true, hintModel: 'haiku', dailyCalls: 150, trigger: '??', profile: 'normal' })
  w.model(async () => ({ isAnswered: true, usage: USAGE, text: JSON.stringify({ k: 'shape', add: ' — check the KB', best: 'What backend tasks are left to do? Check the KB and list each one with its status.', adds: ['source'], why: 'nothing made up', gain: 2 }) }) as ModelCompleteResult)
  await w.type('what are the backend tasks left to do ?')
  await w.pause()
  expect(w.paints.at(-1)).toContain('✦ Suggested prompt')
  expect(w.paints.at(-1)).toContain('Check the KB and list each one with')
})

test('live run 2026-12-18 (7): calls cut by typing within a second do not use up the draft — the finished draft is still asked', async () => {
  const w = world()
  let n = 0
  w.model((_, o) => { n++; return n <= 3 ? new Promise(res => o.signal.addEventListener('abort', () => res({ isAnswered: false, reason: 'aborted' } as unknown as ModelCompleteResult))) : Promise.resolve(answer()) })
  await w.type('fix the verify badge')
  for (const more of [' not showing', ' after', ' rating']) {
    await w.pause()
    await w.type(more)
  }
  await w.pause()
  expect(w.logs.some(l => l.includes('calls started on this draft'))).toBe(false)
  expect(n).toBe(4)
})

test('live hints know this chat: the last ask goes with a draft that goes on with it, not with a new topic', async () => {
  const w = world()
  await w.type('add the rsvp button to the event screen')
  await w.send()
  await w.erase()
  await w.type('now test the flow we just built on android')
  await w.pause()
  expect(w.prompts.at(-1)).toContain('L0 you last asked: "add the rsvp button to the event screen"')
  await w.erase()
  await w.type('write a short DSR for today from the git logs')
  await w.pause()
  expect(w.prompts.at(-1)).not.toContain('L0 you last asked')
})

// ---- 4b: the brain keeps a paused hint kind quiet.
test('4b: a hint kind the brain paused is not offered', async () => {
  const w = world({ store: { brain: { hints: ['done'], ideas: [], guards: [], habits: [] } } })
  await w.type(DRAFT)
  await w.pause()
  w.key({})
  await Promise.resolve()
  expect(w.fills.some(f => f.text === ADD)).toBe(false)
})
