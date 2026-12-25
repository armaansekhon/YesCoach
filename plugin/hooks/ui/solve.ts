// How an asked task is worked out: what the person has, then a side model step
// by step, each step a lookup or the answer. No screen here (ui/ask draws it).
import type { EngineInterface } from 'claude-code'
import type { AskState } from '../../types'
import { type AskAnswer, buildAsk, checkSources, clipPage, type Facts, type Found, INDEX_URL, isClaudeSite, type Look, matchPlugins, MAX_LOOKUPS, mayOpen, pageText, parsePlugins, parseStep, readSearch, RULES, sayLook, shortIndex } from '../lib/ask'
import { attempt } from '../lib/compat'
import { costOf } from '../lib/hints/caps'
import { dirs } from '../lib/ingest'
import { scrub } from '../lib/scrub'
import type { Command } from '../lib/ways'

const DAY = 86_400_000
const MODEL_MS = 60_000
const SEARCH_MS = 30_000
const PAGE_MS = 12_000
const MAX_STEPS = 5
// After an answer to his question he may look a little more.
const MORE_LOOKUPS = 2

type Steps = NonNullable<AskState['steps']>
export type Problem = { question: string; web: boolean; app: boolean; answers: readonly { question: string; said: string }[]; found: readonly Found[]; model: string; signal: AbortSignal; onSteps: (s: Steps) => Promise<void> }
export type Solved = { answer: AskAnswer; found: Found[]; tokens: number }

// The list of doc pages: read once a day, and kept for a day without internet.
let index: { at: number; text: string } | undefined
async function docIndex($: EngineInterface): Promise<string> {
  const now = await $.clock.now()
  const path = `${(await dirs($)).data}/docs-index.json`
  if (!index) {
    const old = await attempt(() => $.fs.read(path))
    const v = old ? (await attempt(async () => JSON.parse(old) as { at?: unknown; text?: unknown })) : undefined
    if (typeof v?.at === 'number' && typeof v.text === 'string') index = { at: v.at, text: v.text }
  }
  if (index && now - index.at < DAY) return index.text
  const r = await attempt(() => $.http.fetch(INDEX_URL, { timeoutMs: PAGE_MS }))
  const text = r?.ok ? shortIndex(r.text) : ''
  if (text === '') return index?.text ?? ''
  index = { at: now, text }
  await attempt(() => $.fs.write(path, JSON.stringify(index)))
  return text
}

async function factsOf($: EngineInterface, q: Problem): Promise<Facts> {
  const { config } = await dirs($)
  const [commands, tools, list] = await Promise.all([
    attempt(() => $.command.list()),
    attempt(() => $.tool.list()),
    attempt(() => $.fs.read(`${config}/plugins/marketplaces/claude-plugins-official/.claude-plugin/marketplace.json`)),
  ])
  return {
    question: scrub(q.question),
    app: q.app,
    skills: ((commands ?? []) as readonly Command[]).filter(c => !/^built-?in$/.test(c.source) && !/^(coach|yescoach)/.test(c.name)).map(c => ({ name: c.name, description: c.description })),
    tools: (tools ?? []).map(t => t.name),
    plugins: matchPlugins(list ? parsePlugins(list) : [], q.question),
    web: q.web,
    answers: q.answers.map(a => ({ ...a, said: scrub(a.said) })),
  }
}

async function lookUp($: EngineInterface, look: Look, question: string, known: readonly string[], web: boolean): Promise<Found> {
  const failed = (text: string): Found => ({ look, ok: false, text, urls: [] })
  if (look.kind === 'web') {
    if (!web) return failed('the person allowed only the docs.')
    const query = scrub(look.query)
    const got = await Promise.race([
      attempt(() => $.tool.call({ tool: 'WebSearch', query } as never) as Promise<{ result?: unknown; deny?: string }>),
      $.clock.sleep(SEARCH_MS).then(() => undefined),
    ])
    if (!got || got.deny !== undefined || got.result === undefined) return failed(got?.deny !== undefined ? 'web search is not allowed here.' : 'the search did not answer.')
    const { text, urls } = readSearch(got.result)
    return urls.length ? { look: { ...look, query }, ok: true, text, urls } : failed('the search found nothing.')
  }
  if (!mayOpen(look.url, known, web)) return failed('this page may not be opened.')
  // The docs answer in plain text at `.md`.
  const url = isClaudeSite(look.url) && /\/docs\//.test(look.url) ? `${look.url.replace(/[?#].*$/, '').replace(/\.md$/, '')}.md` : look.url
  const r = await attempt(() => $.http.fetch(url, { timeoutMs: PAGE_MS }))
  if (!r) return failed('no answer from the internet.')
  if (!r.ok) return failed(`the page answered ${r.status}.`)
  const text = clipPage(pageText(r.text), `${look.about} ${question}`)
  return text.length > 80 ? { look, ok: true, text, urls: [look.url] } : failed('the page was empty.')
}

// The answer, or null when there is none (it failed, or was stopped).
export async function solve($: EngineInterface, q: Problem): Promise<Solved | null> {
  const [docs, facts] = await Promise.all([docIndex($), factsOf($, q)])
  const found: Found[] = [...q.found]
  const homes = facts.plugins.map(p => p.home).filter(Boolean)
  let tokens = 0
  let left = q.answers.length ? MORE_LOOKUPS : MAX_LOOKUPS
  let steps: Steps = [{ text: 'Checking the tools you have', ok: true }]
  await q.onSteps(steps)
  const system = [{ text: `${RULES}\n\nDOC INDEX (page name: what it is about):\n${docs || 'could not be read'}`, cache: true as const }]
  let misses = 0
  for (let n = 0; n < MAX_STEPS && !q.signal.aborted; n++) {
    const r = await $.model.complete({ model: q.model, system, prompt: buildAsk(facts, found, left), maxTokens: 1500, effort: 'low', timeoutMs: MODEL_MS }, { signal: q.signal })
    tokens += costOf(r.usage)
    const step = r.isAnswered ? parseStep(r.text, Math.max(0, left)) : null
    if (!step) {
      $.ui.log(`yescoach ask: ${r.isAnswered ? `unreadable answer: ${r.text.slice(0, 300)}` : r.reason}`, { to: 'debug' })
      // One more try for an answer that could not be read; none for a call that failed.
      if (r.isAnswered && misses++ < 1) continue
      return null
    }
    if ('answer' in step) return { answer: checkSources(step.answer, [...found.filter(f => f.ok).flatMap(f => f.urls), ...homes], found.filter(f => f.ok && f.look.kind === 'page').flatMap(f => f.urls)), found, tokens }
    left -= step.look.length
    const known = [...found.flatMap(f => f.urls), ...homes]
    const done = steps
    const now: Steps = step.look.map(l => ({ text: sayLook(l.kind === 'web' ? { ...l, query: scrub(l.query) } : l) }))
    steps = [...done, ...now]
    await q.onSteps(steps)
    const got = await Promise.all(step.look.map(l => lookUp($, l, q.question, known, q.web)))
    found.push(...got)
    steps = [...done, ...now.map((s, i) => ({ ...s, ok: got[i]!.ok }))]
    await q.onSteps(steps)
  }
  return null
}
