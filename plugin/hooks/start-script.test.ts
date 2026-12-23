// 5a Task 3: the story script — the template, the model request, the checks.
import { expect, test } from 'claude-code/testing'
import { startFacts, type StartFacts } from './lib/start-facts'
import { finalScripts, parseScripts, scriptRequest, validateScript, type Script } from './lib/start-script'
import { templateScript } from './lib/start-template'
import { factsHash } from './ui/start'

// Synthetic facts (no real prompts).
export const FULL: StartFacts = {
  period_days: 30, chats: 22, prompts: 1_284, prompts_per_day: 43, tokens: 41_234_567, pages: 82_469, tokens_per_page: 500,
  waste: { tokens: 13_600_000, pct: 33, rereads: 9_100_000, ask_agains: 3_200_000, pastes: 1_300_000 },
  longest_chat: { messages: 612 }, short_in_long: { count: 141 },
  prompt_cost: { fresh: 12_000, long: 480_000, x: 40 },
  file_refs: { reask_with_pct: 6, reask_without_pct: 21 },
  task_cost: { vague: 210_000, clear: 62_000 },
  multi_ask: { count: 64, followups: 2.4, followups_single: 0.8 },
  pastes: { count: 9, avg_tokens: 38_000 },
  build_checks: 23, big_changes_no_plan: 51,
  used: ['subagents', 'worktrees', 'skills'], never: ['/clear', 'plan mode', '/loop and /schedule', 'MCP'],
  product: { hints_on: true, guards_on: true, trigger: '??', sample: { stars: 4, cheaper_pct: 70 } },
  examples: [
    { id: 'e1', kind: 'short_in_long', text: 'ok continue', msg_index: 412, chat_tokens: 480_000, pages: 960 },
    { id: 'e2', kind: 'repeat', text: 'is the build green yet?', times: 23 },
    { id: 'e3', kind: 'paste', text: 'here is the log see the error', tokens: 38_000 },
    { id: 'e4', kind: 'multi', text: 'make the dashboard nicer and also add dark mode' },
    { id: 'e5', kind: 'vague', text: 'the login page is broken again fix it same as before' },
    { id: 'e6', kind: 'good_file', text: 'fix the null check in @auth/session.ts' },
  ],
}
const EMPTY = startFacts([], null, { hints: true, guards: false, trigger: '??' }, Date.now())
const clone = <T>(x: T): T => JSON.parse(JSON.stringify(x)) as T
const strings = (o: unknown): string[] => (typeof o === 'string' ? [o] : Array.isArray(o) ? o.flatMap(strings) : o && typeof o === 'object' ? Object.values(o).flatMap(strings) : [])

test('5a script: the template passes its own checks in both languages, full history and none', () => {
  for (const f of [FULL, EMPTY]) {
    for (const lang of ['en', 'hi'] as const) {
      const s = templateScript(f, lang)
      const v = validateScript(s, f, lang)
      expect(v).toEqual({ ok: true, script: s })
      expect(strings(s).join('\n')).not.toMatch(/NaN|undefined|null|Infinity/)
    }
  }
})

test('5a script: the template teaches the lessons the facts back, prompting first, and none without facts', () => {
  const s = templateScript(FULL, 'en')
  expect(s.s5.lessons.map(l => l.id)).toEqual(['done', 'one-job', 'new-chat', 'loop'])
  expect(s.s5.lessons.map(l => l.ex)).toEqual(['e5', 'e4', 'e1', 'e2'])
  expect(templateScript(EMPTY, 'en').s5.lessons).toEqual([])
  // The person's own numbers are in it.
  const text = strings(s).join('\n')
  expect(text).toContain('1,284')
  expect(text).toContain('33%')
  expect(text).toContain('480k → 12k')
})

test('5a script: an invented number fails, naming where; a number from FACTS passes, rounded or not', () => {
  const s = templateScript(FULL, 'en')
  const bad = clone(s)
  bad.s2.beats[0] = '**99,999** prompts. Wow.'
  const v = validateScript(bad, FULL, 'en')
  expect(v.ok).toBe(false)
  expect(!v.ok && v.why.join(' ')).toContain('s2.beats.0')
  const round = clone(s)
  round.s2.beats[1] = 'Claude read **41.2M** tokens for you.'
  expect(validateScript(round, FULL, 'en').ok).toBe(true)
  round.s2.beats[1] = 'Claude read **42M** tokens for you.'
  expect(validateScript(round, FULL, 'en').ok).toBe(false)
})

test('5a script: lines too long, too many highlights, or markup fail; Hinglish may run to 18 words', () => {
  const s = templateScript(FULL, 'en')
  const long = clone(s)
  long.s1.beats[0] = 'one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen'
  expect(validateScript(long, FULL, 'en').ok).toBe(false)
  const marks = clone(s)
  marks.s1.beats[0] = '**a** and **b** and **c**'
  expect(validateScript(marks, FULL, 'en').ok).toBe(false)
  const html = clone(s)
  html.s1.beats[0] = 'Hi <img src=x onerror=alert(1)>'
  expect(validateScript(html, FULL, 'en').ok).toBe(false)
  const hi = templateScript(FULL, 'hi')
  hi.s1.beats[0] = 'ek do teen char paanch chhe saat aath nau das gyarah barah terah chaudah pandrah solah satrah'
  expect(validateScript(hi, FULL, 'hi').ok).toBe(true)
})

test('5a script: the quoted prompt in a lesson is the person\'s own words, never rewritten', () => {
  const s = templateScript(FULL, 'en')
  const bad = clone(s)
  bad.s5.lessons[0]!.beats[0] = 'Your prompt: “fix the login page please.” Same as what?'
  expect(validateScript(bad, FULL, 'en').ok).toBe(false)
  const bad2 = clone(s)
  bad2.s5.lessons[0]!.ex = 'e99'
  expect(validateScript(bad2, FULL, 'en').ok).toBe(false)
})

test('5a script: a bad line falls back to its template line; a bad shape falls back to the whole template', () => {
  const en = clone(templateScript(FULL, 'en'))
  en.s1.beats[0] = 'Hi. I am your coach now.'
  en.s2.beats[0] = '**99,999** prompts.'
  const hi = clone(templateScript(FULL, 'hi'))
  const got = finalScripts(JSON.stringify({ en, hi }), FULL)
  expect(got.source).toEqual({ en: 'model', hi: 'model' })
  expect(got.en.s1.beats[0]).toBe('Hi. I am your coach now.')
  expect(got.en.s2.beats[0]).toBe(templateScript(FULL, 'en').s2.beats[0])
  // A beat removed: the page binds pictures to beats, so the whole language goes back.
  const short = clone(en)
  short.s2.beats.pop()
  const got2 = finalScripts(JSON.stringify({ en: short, hi }), FULL)
  expect(got2.source).toEqual({ en: 'template', hi: 'model' })
  expect(got2.en).toEqual(templateScript(FULL, 'en'))
})

test('5a script: no answer or broken JSON: both languages are the template', () => {
  for (const text of [null, 'not json', '{"en": 3}']) {
    const got = finalScripts(text, FULL)
    expect(got.source).toEqual({ en: 'template', hi: 'template' })
    expect(got.hi).toEqual(templateScript(FULL, 'hi'))
  }
  expect(parseScripts('```json\n{"en":{},"hi":{}}\n```')).toEqual({ en: {}, hi: {} })
})

test('5a script: the request sends FACTS and the template, at high effort, with a 2-minute limit', () => {
  const r = scriptRequest(FULL, 'opus')
  expect(r).toMatchObject({ model: 'opus', effort: 'high', timeoutMs: 120_000 })
  const p = String(r.prompt)
  expect(p).toContain('"prompts":1284')
  expect(p).toContain('ok continue')
  expect(String(r.system)).toContain('Hinglish')
  expect(String(r.system)).toContain('NEVER invent a number')
})

export type { Script }

test('5a script: a lesson shows only when the person\'s own numbers back it', () => {
  // Clear asks cost more here (bigger jobs), asked-again is no better with files, and many asks needed no more messages.
  const f: StartFacts = { ...FULL, task_cost: { vague: 3_000_000, clear: 6_000_000 }, file_refs: { reask_with_pct: 6, reask_without_pct: 6 }, multi_ask: { count: 150, followups: 0, followups_single: 0.1 } }
  const ids = templateScript(f, 'en').s5.lessons.map(l => l.id)
  expect(ids).not.toContain('done')
  expect(ids).not.toContain('one-job')
  expect(ids).toContain('new-chat')
  // When file names do help, the lesson says that instead of tokens.
  const g: StartFacts = { ...f, file_refs: { reask_with_pct: 4, reask_without_pct: 9 } }
  const done = templateScript(g, 'en').s5.lessons.find(l => l.id === 'done')!
  expect(done).toMatchObject({ fmt: 'pct', before: 9, after: 4 })
  // A good card only when it is really better.
  expect(templateScript(f, 'en').s3.cards.map(c => c.kind)).not.toContain('file_refs')
})

test('5a script: a changed id or number is put back; the model\'s lines are kept', () => {
  const en = clone(templateScript(FULL, 'en'))
  en.s1.beats[0] = 'Hi. I am your coach now.'
  en.s5.lessons[0]!.after = 1
  const got = finalScripts(JSON.stringify({ en, hi: templateScript(FULL, 'hi') }), FULL)
  expect(got.source.en).toBe('model')
  expect(got.en.s1.beats[0]).toBe('Hi. I am your coach now.')
  expect(got.en.s5.lessons[0]!.after).toBe(templateScript(FULL, 'en').s5.lessons[0]!.after)
})

test('final I2: items the model put in another order come back whole from the template; its other lines stay', () => {
  const en = clone(templateScript(FULL, 'en'))
  en.s1.beats[0] = 'Hi. I am your coach now.'
  const [a, b] = [en.s6.steps[0]!, en.s6.steps[1]!]
  en.s6.steps[0] = b
  en.s6.steps[1] = a
  const got = finalScripts(JSON.stringify({ en, hi: templateScript(FULL, 'hi') }), FULL)
  expect(got.source.en).toBe('model')
  expect(got.en.s1.beats[0]).toBe('Hi. I am your coach now.')
  expect(got.en.s6.steps).toEqual(templateScript(FULL, 'en').s6.steps)
})

test('final I3: a small number counts as a counting word only, never as a % or a × that is not in FACTS', () => {
  const s = templateScript(FULL, 'en')
  for (const line of ['**10%** was wasted. Not okay.', 'That is **3×** cheaper.', 'It cost **5x** more.']) {
    const bad = clone(s)
    bad.s2.beats[0] = line
    expect(validateScript(bad, FULL, 'en').ok).toBe(false)
  }
  const ok = clone(s)
  ok.s2.beats[0] = 'Three things to fix. **2** of them today.'
  expect(validateScript(ok, FULL, 'en').ok).toBe(true)
})

test('final I4: only the leaks there are; little waste is never "not okay"', () => {
  const one: StartFacts = { ...FULL, waste: { tokens: 3_200_000, pct: 8, rereads: 0, ask_agains: 3_200_000, pastes: 0 } }
  const text = templateScript(one, 'en').s2.beats.join(' ')
  expect(text).not.toMatch(/Three leaks/)
  expect(text).toMatch(/One leak/)
  const tiny: StartFacts = { ...FULL, waste: { tokens: 100, pct: 0, rereads: 100, ask_agains: 0, pastes: 0 } }
  expect(templateScript(tiny, 'en').s2.beats.join(' ')).not.toMatch(/Not okay/)
})

test('final I1: the saved story\'s key changes with any number in FACTS', () => {
  expect(factsHash(FULL)).not.toBe(factsHash({ ...FULL, tokens: FULL.tokens + 1 }))
  expect(factsHash(FULL)).not.toBe(factsHash({ ...FULL, examples: FULL.examples.slice(1) }))
})
