// 5a: the /coach start story page — one self-contained page, data only in its JSON block.
import { expect, test } from 'claude-code/testing'
import { startFacts, type StartFacts } from './lib/start-facts'
import { START_JS } from './lib/start-js'
import { buildStartPage } from './lib/start-page'
import { finalScripts } from './lib/start-script'

// Synthetic facts (no real prompts).
const FULL: StartFacts = {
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

const EVIL = '</script><img src=x onerror=alert(1)>'
const withEvil = (): StartFacts => ({ ...FULL, examples: FULL.examples.map(e => (e.kind === 'vague' ? { ...e, text: EVIL } : e)) })
const dataOf = (html: string): string => {
  const m = /<script type="application\/json" id="data">([\s\S]*?)<\/script>/.exec(html)
  if (!m) throw new Error('no data block')
  return m[1]!
}
const outside = (html: string): string => html.replace(/<script type="application\/json" id="data">[\s\S]*?<\/script>/, '')

test('5a page: an example with markup sits only in the JSON block, escaped', () => {
  const f = withEvil()
  const html = buildStartPage(f, finalScripts(null, f))
  expect(html).not.toContain('</script><img')
  expect(html).not.toContain('<img src=x')
  const data = dataOf(html)
  expect(data).toContain('\\u003c/script\\u003e\\u003cimg src=x onerror=alert(1)\\u003e')
  expect(data).not.toMatch(/[<>]/)
  // It reads back to the very text.
  const back = JSON.parse(data) as { facts: StartFacts }
  expect(back.facts.examples.find(e => e.kind === 'vague')!.text).toBe(EVIL)
  // No person's prompt anywhere outside the data.
  for (const e of FULL.examples) expect(outside(html)).not.toContain(e.text)
  expect(html.match(/<script/g)!.length).toBe(2)
})

test('5a page: nothing is fetched from the network; a real document', () => {
  const html = buildStartPage(FULL, finalScripts(null, FULL))
  expect(html.startsWith('<!DOCTYPE html>')).toBe(true)
  for (const bad of ['src="http', "src='http", 'href="http', 'url(http', '@import', '<link', '<iframe', 'fetch(', 'XMLHttpRequest', 'eval(']) expect(html).not.toContain(bad)
})

test('5a page: both languages are in the data, with the language chooser and toggle', () => {
  const s = finalScripts(null, FULL)
  const html = buildStartPage(FULL, s)
  const data = JSON.parse(dataOf(html)) as { scripts: typeof s }
  expect(data.scripts.en.s1.headline).toBe(s.en.s1.headline)
  expect(data.scripts.hi.s1.headline).toBe(s.hi.s1.headline)
  expect(html).toContain('data-pick="en"')
  expect(html).toContain('data-pick="hi"')
  expect(html).toContain('data-lang="hi"')
})

test('5a page: a thin history builds, with no lessons and no NaN or undefined', () => {
  const thin = startFacts([], null, { hints: true, guards: false, trigger: '??' }, Date.now())
  const html = buildStartPage(thin, finalScripts(null, thin))
  expect(html).not.toMatch(/NaN|undefined/)
  const data = JSON.parse(dataOf(html)) as { scripts: { en: { s5: { lessons: unknown[] } } } }
  expect(data.scripts.en.s5.lessons).toEqual([])
})

// The engine forbids new Function, so the parse itself is checked by running the
// built page in a browser (see the 5a report); here: its shape, and that it is ours.
test('5a page: the player is one self-calling function, with no way out of its script tag', () => {
  expect(START_JS.startsWith('(function startPlayer(')).toBe(true)
  expect(START_JS.trimEnd().endsWith(')(document, window);')).toBe(true)
  expect(START_JS).not.toContain('</script')
  // Its only markup is its own coach drawing.
  const writes = START_JS.split('\n').filter(l => /innerHTML|outerHTML|insertAdjacentHTML|document\.write/.test(l))
  expect(writes.length).toBe(1)
  expect(writes[0]).toContain('COACH_SVG')
})
