import { expect, test } from 'claude-code/testing'
import type { Engine } from 'claude-code/testing'
import type { ModelCompleteInput, On } from 'claude-code'
import { nbWorld } from './nb.fixture'
import { buildAsk, checkSources, clipPage, connectors, docUrl, isHearsay, matchPlugins, mayOpen, pageText, parsePlugins, parseStep, readSearch, sayLook, shortIndex, type AskAnswer } from './lib/ask'
import { parseSettings } from './lib/settings'

const LLMS = `# Docs
- [Memory](https://code.claude.com/docs/en/memory.md): How Claude remembers your project
- [Agents](https://code.claude.com/docs/en/agent-sdk/x.md): left out
- [Chrome](https://code.claude.com/docs/en/chrome.md): Use your browser`
const MARKET = JSON.stringify({ plugins: [
  { name: 'stripe', description: 'Stripe development plugin for Claude', homepage: 'https://github.com/stripe/ai' },
  { name: 'sentry', description: 'Error monitoring', homepage: 'https://github.com/getsentry/plugin-claude' },
] })
const ANSWER = { fits: true, title: 'Yes, with a CLAUDE.md file.', more: '', suggest: [{ name: 'CLAUDE.md', by: 'Part of Claude Code', why: 'Claude reads it at the start.', first: 'Open your project.', source: 'https://code.claude.com/docs/en/memory' }], prompt: 'Create a CLAUDE.md.\nShow it to me first.', ask: null, notChecked: '' }
const answer = (o: Partial<AskAnswer> = {}): AskAnswer => ({ fits: true, title: 'T', more: '', suggest: [], prompt: '', notChecked: '', ...o })

test('index: one short line for each page, without the SDK pages', () => {
  expect(shortIndex(LLMS).split('\n')).toEqual(['memory: Memory. How Claude remembers your project', 'chrome: Chrome. Use your browser'])
})

test('connectors: a server with only its sign-in waits for the person', () => {
  expect(connectors(['Read', 'mcp__claude_ai_Figma__get_file', 'mcp__claude_ai_Gmail__authenticate', 'mcp__claude_ai_Gmail__complete_authentication'])).toEqual({ ready: ['Figma'], signIn: ['Gmail'] })
})

test('plugins: matched by the name of the product in the task, not by common words', () => {
  const list = parsePlugins(MARKET)
  expect(matchPlugins(list, 'look at failed payments in my Stripe account').map(p => p.name)).toEqual(['stripe'])
  expect(matchPlugins(list, 'help me use claude code for my project')).toEqual([])
  expect(parsePlugins('not json')).toEqual([])
})

test('what may be opened: the docs always; a page a search named only with a yes', () => {
  expect(docUrl('memory')).toBe('https://code.claude.com/docs/en/memory')
  expect(mayOpen('https://code.claude.com/docs/en/memory', [], false)).toBe(true)
  expect(mayOpen('https://docs.stripe.com/mcp', ['https://docs.stripe.com/mcp'], true)).toBe(true)
  expect(mayOpen('https://docs.stripe.com/mcp', ['https://docs.stripe.com/mcp'], false)).toBe(false)
  for (const u of ['https://evil.example.com/?q=secret', 'http://code.claude.com/docs/en/x', 'http://localhost:3000', 'https://127.0.0.1/x', 'file:///etc/passwd', 'https://code.claude.com.evil.com/docs/']) expect(mayOpen(u, [], true)).toBe(false)
})

test('sources: only pages he saw, never a forum; a suggestion with none goes when another has one', () => {
  for (const u of ['https://eu.community.samsung.com/t5/x', 'https://www.reddit.com/r/x', 'https://dev.to/a', 'https://visualping.io/blog/best', 'https://stackoverflow.com/questions/1']) expect(isHearsay(u)).toBe(true)
  for (const u of ['https://docs.stripe.com/mcp', 'https://github.com/getsentry/plugin-claude', 'https://support.google.com/pixelphone/answer/2819577?hl=en']) expect(isHearsay(u)).toBe(false)
  const s = (name: string, source: string) => ({ name, by: '', why: 'w', first: '', source })
  const known = ['https://docs.stripe.com/mcp', 'https://www.reddit.com/r/x']
  expect(checkSources(answer({ suggest: [s('a', 'https://made.up/x'), s('b', 'https://docs.stripe.com/mcp/')] }), known).suggest.map(x => x.name)).toEqual(['b'])
  // Found in a search but never opened: said so.
  expect(checkSources(answer({ suggest: [s('b', 'https://docs.stripe.com/mcp')] }), known, []).suggest[0]!.unread).toBe(true)
  expect(checkSources(answer({ suggest: [s('b', 'https://docs.stripe.com/mcp')] }), known, known).suggest[0]!.unread).toBeUndefined()
  expect(checkSources(answer({ suggest: [s('a', 'https://www.reddit.com/r/x')] }), known).suggest).toEqual([s('a', '')])
})

test('a step: a lookup, an answer, or nothing readable', () => {
  expect(parseStep('{"look":[{"kind":"page","url":"memory","about":"x"},{"kind":"web","query":"stripe mcp"}]}', 1)).toEqual({ look: [{ kind: 'page', url: 'https://code.claude.com/docs/en/memory', about: 'x' }] })
  expect(parseStep('{"look":[{"kind":"web","query":"x"}]}', 0)).toBeNull()
  const a = parseStep(`Here it is:\n${JSON.stringify(ANSWER)}`, 0)
  expect(a && 'answer' in a ? a.answer.title : '').toBe('Yes, with a CLAUDE.md file.')
  expect(parseStep('hello', 3)).toBeNull()
  const m = parseStep(JSON.stringify({ ...ANSWER, suggest: [{ ...ANSWER.suggest[0], first: 'Open [the page](https://a.co/x.md), then `/init`.' }] }), 0)
  expect(m && 'answer' in m ? m.answer.suggest[0]!.first : '').toBe('Open the page, then /init.')
  // A shell line never reaches the box; one of their skills may.
  const p = (prompt: string) => { const r = parseStep(JSON.stringify({ ...ANSWER, prompt }), 0); return r && 'answer' in r ? r.answer.prompt : null }
  expect(p('!rm -rf x')).toBe('')
  expect(p('/loop 5m check it')).toBe('/loop 5m check it')
})

test('pages: a long one keeps the parts asked about, HTML becomes text; Hinglish stays', () => {
  const long = `# Top\nintro\n${['Alpha', 'Schedule', 'Beta'].map(h => `## ${h}\n${`${h} words here. `.repeat(400)}`).join('\n')}`
  const c = clipPage(long, 'schedule a task', 7000)
  expect(c.length).toBeLessThan(7100)
  expect(c).toContain('## Schedule')
  expect(pageText('<!doctype html><html><script>bad()</script><h2>Setup</h2><p>Run &amp; go</p></html>')).toBe('## Setup\nRun & go')
  expect(buildAsk({ question: 'roz subah site check karni hai', app: true, skills: [], tools: [], plugins: [], web: false, answers: [] }, [], 0)).toContain('roz subah site check karni hai')
})

test('search results: links, and a written summary', () => {
  expect(readSearch({ results: [{ content: [{ title: 'Stripe', url: 'https://docs.stripe.com/mcp' }, { title: 'bad', url: 'javascript:1' }] }, 'Summary.'] })).toEqual({ text: '- Stripe: https://docs.stripe.com/mcp\nSummary.', urls: ['https://docs.stripe.com/mcp'] })
  expect(readSearch(undefined)).toEqual({ text: '', urls: [] })
  expect(sayLook({ kind: 'page', url: 'https://code.claude.com/docs/en/desktop-scheduled-tasks', about: '' })).toBe('Reading Claude’s docs: desktop scheduled tasks')
})

test('settings: not asked yet is neither yes nor no', () => {
  expect('online' in parseSettings({})).toBe(false)
  expect(parseSettings({ online: false }).online).toBe(false)
})

type Reply = (e: ModelCompleteInput, n: number) => unknown
const VIEW = { columns: 120, rows: 40, isFullscreen: true }
async function world(t: Engine, on: On, o: { app?: boolean; store?: Record<string, unknown>; replies: Reply; offline?: boolean; search?: unknown }) {
  const w = nbWorld(t, on, { ownModel: true, now: Date.UTC(2026, 11, 25, 10), ...(o.store ? { store: o.store } : {}), files: { '/cfg/plugins/marketplaces/claude-plugins-official/.claude-plugin/marketplace.json': MARKET } })
  const asked: ModelCompleteInput[] = [], fetched: string[] = [], searched: string[] = [], filled: string[] = []
  const box = { text: '' }
  on('session.surfaces', () => ({ value: [o.app ? 'desktop' : 'terminal'] }) as never)
  on('command.list', () => ({ value: [{ name: 'pdf', description: 'Work with PDF files', source: 'plugin' }] }) as never)
  on('tool.list', () => ({ value: [{ name: 'mcp__claude_ai_Figma__get_file' }] }) as never)
  on('http.fetch', (_, e) => {
    fetched.push(e.url)
    if (o.offline) return { deny: 'offline' }
    const text = e.url.endsWith('llms.txt') ? LLMS : `# Memory\n${'Claude reads CLAUDE.md at the start of each session. '.repeat(5)}`
    return { value: { status: 200, ok: true, headers: {}, text } } as never
  })
  on('tool.call', { tool: 'WebSearch' }, (_, e) => {
    searched.push(String((e as { query?: string }).query))
    return (o.search ?? { result: { results: [{ content: [{ title: 'Stripe MCP', url: 'https://docs.stripe.com/mcp' }] }] } }) as never
  })
  on('model.complete', async (_, e) => {
    asked.push(e)
    const r = await o.replies(e, asked.length)
    if (r === 'deny') return { deny: 'no' }
    return { value: { isAnswered: true, text: typeof r === 'string' ? r : JSON.stringify(r), usage: { input_tokens: 1000, output_tokens: 100, cache_read_input_tokens: 0, cache_creation_input_tokens: 0 } } } as never
  })
  on('prompt.read', () => ({ value: { text: box.text, cursor: 0 } }) as never)
  on('prompt.fill', (_, e) => { filled.push(e.text); box.text = e.text; return { isFilled: true } as never })
  on('ui.open', () => ({ value: { isPlaced: o.app === true } }) as never)
  on('ui.render', { component: 'Pane' }, () => null as never)
  on('ui.render', { component: 'AbovePrompt' }, () => null as never)
  await t.session.start({ cwd: '/work/app', surface: o.app ? 'desktop' : 'terminal', isInteractive: true })
  const settle = async () => { for (let i = 0; i < 40; i++) await w.clock.settle() }
  await settle()
  const mount = () => t.ui.mount((o.app
    ? { plugin: 'yescoach', component: 'Pane', requestId: 'coach', surface: 'desktop', viewport: VIEW, props: {} }
    : { plugin: 'yescoach', component: 'AbovePrompt', requestId: 'above', surface: 'terminal', viewport: VIEW, props: { hasSurvey: false } }) as never)
  const see = async (text: RegExp) => { const v = await mount(); const f = await v.find({ type: 'Text', text }); await v.unmount(); return f !== undefined }
  const press = async (key: string) => { const v = await mount(); await v.press({ key }); await settle(); await v.unmount() }
  const run = async (args: string) => { const r = await t.command.run({ command: 'coach', args, origin: { kind: 'composer' }, presentation: { isFullscreen: true, columns: 120 } }); await settle(); return r }
  return { ...w, asked, fetched, searched, filled, box, settle, see, press, run }
}
const YES = { coachSettings: { online: true } }

test('first time: he asks before anything goes out, then never again', async (t, on) => {
  const w = await world(t, on, { app: true, replies: (_, n) => (n % 2 ? { look: [{ kind: 'page', url: 'memory', about: 'x' }] } : ANSWER) })
  await w.run('ask stop explaining My Project')
  expect(await w.see(/Can I look things up online/)).toBe(true)
  expect([w.asked.length, w.fetched.length]).toEqual([0, 0])
  await w.press('ask-yes')
  expect(await w.see(/Yes, with a CLAUDE.md file/)).toBe(true)
  expect(await w.see(/1 lookup, about 2k tokens/)).toBe(true)
  // The question keeps its capitals; only what the names of their tools are goes with it.
  expect(w.asked[0]!.prompt).toContain('TASK: stop explaining My Project')
  expect(w.asked[0]!.prompt).toContain('CONNECTED: Figma')
  expect(w.fetched).toContain('https://code.claude.com/docs/en/memory.md')
  await w.press('ask-new')
  await w.run('ask again')
  expect(await w.see(/Can I look things up online/)).toBe(false)
})

test('docs only: a search is never made', async (t, on) => {
  const w = await world(t, on, { app: true, replies: (_, n) => (n === 1 ? { look: [{ kind: 'web', query: 'x' }] } : ANSWER) })
  await w.run('ask x')
  await w.press('ask-docs')
  expect(w.searched).toEqual([])
  expect(w.asked[0]!.prompt).toContain('WEB SEARCH: off')
})

test('in a terminal: above the box; keys and emails never leave; the prompt goes under what is typed', async (t, on) => {
  const w = await world(t, on, { store: YES, replies: (_, n) => (n === 1 ? { look: [{ kind: 'web', query: 'stripe for bob@corp.com' }] } : { ...ANSWER, suggest: [{ ...ANSWER.suggest[0], name: 'Stripe', source: 'https://docs.stripe.com/mcp' }] }) })
  await w.run('ask read Stripe payments, my key is sk_live_abcdefghijklmnop1234')
  expect(w.asked[0]!.prompt).toContain('Claude Code in a terminal')
  expect(w.searched).toEqual(['stripe for [email]'])
  expect(w.asked.map(a => a.prompt).join()).not.toContain('abcdefghijklmnop')
  expect(await w.see(/^Stripe$/)).toBe(true)
  w.box.text = 'my words'
  await w.press('ask-use')
  expect(w.filled).toEqual(['my words\n\nCreate a CLAUDE.md.\nShow it to me first.'])
  expect(await w.see(/Stripe/)).toBe(false)
})

test('no internet: he says so and what he could not check', async (t, on) => {
  const w = await world(t, on, { app: true, store: YES, offline: true, search: { deny: 'offline' }, replies: (_, n) => (n === 1 ? { look: [{ kind: 'page', url: 'memory', about: '' }, { kind: 'web', query: 'y' }] } : { ...ANSWER, notChecked: 'the menu names' }) })
  await w.run('ask errors from Sentry')
  for (const x of [/lookups didn’t work/, /Not checked: the menu names/, /no official page/, /Lookups failed/]) expect(await w.see(x)).toBe(true)
})

test('at most three lookups, and an answer that never comes ends in Try again', async (t, on) => {
  const w = await world(t, on, { app: true, store: YES, replies: () => ({ look: [{ kind: 'web', query: 'a' }, { kind: 'web', query: 'b' }] }) })
  await w.run('ask x')
  expect(w.searched.length).toBe(3)
  expect(await w.see(/could not work that out/)).toBe(true)
})

test('his question: the answer goes back with what was already found', async (t, on) => {
  const w = await world(t, on, { app: true, store: YES, replies: (_, n) => (n === 1 ? { look: [{ kind: 'page', url: 'memory', about: '' }] } : n === 2 ? { ...ANSWER, ask: { question: 'Which phone?', options: ['Pixel', 'Samsung'] } } : { ...ANSWER, title: 'For a Samsung.' }) })
  await w.run('ask phone')
  await w.press('ask-pick-1')
  expect(w.asked[2]!.prompt).toContain('THEY SAID: Samsung')
  expect(w.asked[2]!.prompt).toContain('Claude reads CLAUDE.md')
  expect(await w.see(/For a Samsung/)).toBe(true)
})

test('Stop: a late answer draws nothing', async (t, on) => {
  let go = () => {}
  const w = await world(t, on, { app: true, store: YES, replies: () => new Promise(r => { go = () => r(ANSWER) }) })
  await w.run('ask x')
  expect(await w.see(/Checking the tools you have/)).toBe(true)
  await w.press('ask-stop')
  go()
  await w.settle()
  expect(await w.see(/CLAUDE.md file/)).toBe(false)
  expect(await w.see(/What do you want to do/)).toBe(true)
})
