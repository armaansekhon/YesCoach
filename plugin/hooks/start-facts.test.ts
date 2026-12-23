// 5a Task 2: FACTS for /coach start, from synthetic turns only.
import { expect, test } from 'claude-code/testing'
import { allowedNumbers, startFacts } from './lib/start-facts'
import type { Turn } from './lib/types'

const DAY = 86_400_000
const T0 = new Date(2026, 11, 10, 10, 0).getTime()
const NOW = new Date(2026, 11, 22, 18, 0).getTime()
const ON = { hints: true, guards: true, trigger: '??' }
let n = 0
// Session `s` on day s, turn i a minute apart.
const mk = (s: number, i: number, more: Partial<Turn> = {}): Turn => ({
  id: `f${n++}`, sessionId: `s${s}`, project: 'p', ts: new Date(T0 + s * DAY + i * 60_000).toISOString(),
  excerpt: `please change the thing number ${s}-${i} in the app`, promptChars: 100, ctxAtSend: 50_000, tokens: 10_000, toolCalls: 2, agents: 0,
  kind: 'feature', files: [], interrupted: false, fixup: false, model: 'claude-opus-5-5', tools: [], ...more,
})

// 40 turns: one long chat (s0) and five short ones.
function core(): Turn[] {
  const out: Turn[] = []
  for (let i = 0; i < 10; i++) {
    if (i < 3) out.push(mk(0, i, { ctxAtSend: 10_000, tokens: 12_000, files: ['src/a.ts'], excerpt: `tidy up src/a.ts part ${i}` }))
    else if (i < 8) out.push(mk(0, i, { ctxAtSend: 200_000, tokens: 210_000, excerpt: 'ok continue', promptChars: 11 }))
    else out.push(mk(0, i, { ctxAtSend: 220_000, tokens: 230_000, promptChars: 300 }))
  }
  for (let s = 1; s <= 5; s++) {
    for (let i = 0; i < 6; i++) {
      const more: Partial<Turn> = { ctxAtSend: i < 3 ? 10_000 : 50_000 }
      if (i === 1) Object.assign(more, { fixup: true, tokens: 20_000 })
      if (s === 1 && i === 4) Object.assign(more, { promptChars: 8_000, excerpt: 'here is the log, see the error' })
      out.push(mk(s, i, more))
    }
  }
  return out
}

test('5a facts: volume, waste and chat cost from a 40-prompt history', () => {
  const f = startFacts(core(), null, ON, NOW)
  expect(f.period_days).toBe(6)
  expect(f.chats).toBe(6)
  expect(f.prompts).toBe(40)
  expect(f.prompts_per_day).toBe(7)
  expect(f.tokens).toBe(1_896_000)
  expect(f.pages).toBe(3_792)
  expect(f.tokens_per_page).toBe(500)
  expect(f.prompt_cost).toEqual({ fresh: 10_000, long: 200_000, x: 20 })
  expect(f.short_in_long).toEqual({ count: 5 })
  expect(f.longest_chat).toEqual({ messages: 10 })
  // rereads 5 × (200k − 10k); ask-agains 5 × 20k; one paste of 8,000 chars ≈ 2,000 tokens.
  expect(f.waste).toEqual({ tokens: 1_052_000, pct: 55, rereads: 950_000, ask_agains: 100_000, pastes: 2_000 })
  expect(f.pastes).toEqual({ count: 1, avg_tokens: 2_000 })
  // Too few to compare: never filled.
  expect(f.file_refs).toBeNull()
  expect(f.task_cost).toBeNull()
  expect(f.multi_ask).toBeNull()
})

test('5a facts: examples are the stored excerpts, one per kind, with their own numbers', () => {
  const f = startFacts(core(), null, ON, NOW)
  const sil = f.examples.find(e => e.kind === 'short_in_long')!
  expect(sil).toMatchObject({ text: 'ok continue', msg_index: 4, chat_tokens: 200_000, pages: 400 })
  const paste = f.examples.find(e => e.kind === 'paste')!
  expect(paste).toMatchObject({ text: 'here is the log, see the error', tokens: 2_000 })
  expect(f.examples.length).toBeLessThanOrEqual(7)
  expect(new Set(f.examples.map(e => e.kind)).size).toBe(f.examples.length)
  expect(new Set(f.examples.map(e => e.text)).size).toBe(f.examples.length)
  expect(f.examples.map(e => e.id)).toEqual(f.examples.map((_, i) => `e${i + 1}`))
  expect(f.examples.every(e => e.text.length <= 160)).toBe(true)
})

test('5a facts: @file asks against plain ones, vague against clear, and many asks in one', () => {
  const out: Turn[] = []
  // One ask per chat, then a fix-up only where it went wrong.
  // 20 with files (2 followed by a fix-up) and 20 without (6 followed by one).
  for (let i = 0; i < 20; i++) {
    out.push(mk(100 + i, 0, { files: ['src/x.ts'], excerpt: `fix the date bug in @src/x.ts ${i}`, promptChars: 90, tokens: 40_000 }))
    if (i < 2) out.push(mk(100 + i, 1, { fixup: true }))
  }
  for (let i = 0; i < 20; i++) {
    const multi = i < 4
    out.push(mk(200 + i, 0, { promptChars: 30, tokens: 120_000, excerpt: multi ? `make it look better and also add dark mode ${i}` : `fix it ${i}` }))
    if (i < 6) out.push(mk(200 + i, 1, { fixup: true }))
    if (i < 2) out.push(mk(200 + i, 2, { fixup: true }))
  }
  const f = startFacts(out, null, ON, NOW)
  expect(f.file_refs).toEqual({ reask_with_pct: 10, reask_without_pct: 30 })
  expect(f.task_cost).toEqual({ vague: 120_000, clear: 40_000 })
  // 4 multi asks: two followed by 2 fix-ups, two by 1 → 1.5; single asks: 4 fix-ups after 36 → 0.1.
  expect(f.multi_ask).toEqual({ count: 4, followups: 1.5, followups_single: 0.1 })
})

test('5a facts: repeat checks, big changes without a plan, and the powers used and never', () => {
  const out: Turn[] = [
    mk(300, 0, { excerpt: 'is the build green yet?', promptChars: 23 }),
    mk(300, 1, { excerpt: 'is the build green yet??', promptChars: 24 }),
    mk(300, 2, { excerpt: 'is the build green yet? check', promptChars: 29 }),
    mk(301, 0, { toolCalls: 25 }),
    mk(301, 1, { toolCalls: 30, tools: ['ExitPlanMode'] }),
    mk(301, 2, { tools: ['Agent'] }),
  ]
  const f = startFacts(out, null, ON, NOW)
  expect(f.build_checks).toBe(2)
  expect(f.big_changes_no_plan).toBe(1)
  expect(f.used).toEqual(expect.arrayContaining(['subagents', 'plan mode']))
  expect(f.never).toContain('worktrees')
  expect(f.never).not.toContain('subagents')
  expect(f.examples.find(e => e.kind === 'repeat')).toMatchObject({ text: 'is the build green yet?', times: 3 })
})

test('5a facts: no history at all — every comparison is null, no examples, no NaN', () => {
  const f = startFacts([], null, ON, NOW)
  expect(f).toMatchObject({ prompts: 0, chats: 0, tokens: 0, waste: null, longest_chat: null, short_in_long: null, prompt_cost: null, file_refs: null, task_cost: null, multi_ask: null, pastes: null, examples: [] })
  expect(JSON.stringify(f)).not.toMatch(/NaN|null,"x"|Infinity/)
  expect(f.product).toMatchObject({ hints_on: true, guards_on: true, trigger: '??' })
})

test('5a facts: the allowed numbers are every number in FACTS, plus counting words to 12', () => {
  const f = startFacts(core(), null, ON, NOW)
  const ok = allowedNumbers(f)
  for (const v of [40, 1_896_000, 950_000, 55, 20, 200_000, 400, 3_792, 500, 0, 7, 12]) expect(ok.has(v)).toBe(true)
  expect(ok.has(41_200_000)).toBe(false)
})

test('5a facts: short repeats like "ok" are not checks; only check-like asks count', () => {
  const out: Turn[] = [
    mk(400, 0, { excerpt: 'ok', promptChars: 2 }), mk(400, 1, { excerpt: 'ok', promptChars: 2 }), mk(400, 2, { excerpt: 'ok', promptChars: 2 }),
    mk(401, 0, { excerpt: 'yes go ahead', promptChars: 12 }), mk(401, 1, { excerpt: 'yes go ahead', promptChars: 12 }),
  ]
  const f = startFacts(out, null, ON, NOW)
  expect(f.build_checks).toBe(0)
  expect(f.examples.find(e => e.kind === 'repeat')).toBeUndefined()
})

test('5a facts: "named the file" means the prompt names one; a file Claude edited does not count', () => {
  const out: Turn[] = []
  for (let i = 0; i < 20; i++) out.push(mk(500 + i, 0, { files: ['src/y.ts'], excerpt: `make it work again ${i}` }))
  for (let i = 0; i < 20; i++) out.push(mk(600 + i, 0, { excerpt: `fix the crash in @lib/pay.ts ${i}` }))
  const f = startFacts(out, null, ON, NOW)
  expect(f.examples.find(e => e.kind === 'good_file')?.text).toMatch(/@lib\/pay\.ts/)
  // Both groups are 20 strong: with = the 20 that name a file.
  expect(f.file_refs).toEqual({ reask_with_pct: 0, reask_without_pct: 0 })
  expect(f.examples.find(e => e.kind === 'vague')?.text ?? '').not.toMatch(/@lib/)
})

test('5a facts: a web address is not a file name', () => {
  const f = startFacts([mk(700, 0, { excerpt: 'copy the text from example.com/about.html please' })], null, ON, NOW)
  expect(f.examples.find(e => e.kind === 'good_file')).toBeUndefined()
})
