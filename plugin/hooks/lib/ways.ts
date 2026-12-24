// A better way to do what the draft asks: one of the person's own skills, or a
// feature of Claude Code. A short list is made here, on the computer; the model
// already asked about the draft picks one or none; an id not on the list is
// dropped. Pure.
import { contentWords } from './hints/text'
import type { Feedback } from './feedback'
import { knows, wasWrong } from './feedback'
import { cleanText } from './clean'
import { newerThan } from './pick'

// command: put in the box before their words. add: a line under their words.
// chat: done to the chat, their words kept in the box. tell: only they can do it.
export type WayAct = { kind: 'command'; text: string } | { kind: 'add'; text: string } | { kind: 'chat'; what: 'clear' | 'compact' } | { kind: 'tell'; app: string; terminal: string }
export type Way = { id: string; title: string; what: string; act: WayAct; button: string }
export type WayShown = Way & { why: string }
// `model`, `small`: the model in use, and whether this chat is still small enough
// that another model costs nothing extra (the cache is each model's own).
type Facts = { draft: string; fill?: number; model?: string; small?: boolean }
type Feature = Way & { fits: (f: Facts) => boolean; from?: string }

const many = (d: string): number => new Set(d.toLowerCase().match(/\b(app|apps|web|site|website|server|backend|frontend|api|database|db|admin|mobile|ios|android|dashboard)\b/g) ?? []).size
const FEATURES: readonly Feature[] = [
  { id: 'sonnet', title: 'Sonnet is enough for this', what: 'a smaller model, Sonnet: quick lookups, small clear edits, git and docs work, for less of the plan', button: 'Show me how',
    act: { kind: 'tell', app: 'Pick Sonnet in the model menu under your message.', terminal: 'Type /model sonnet first.' }, fits: f => f.small === true && /opus|fable/i.test(f.model ?? '') && f.draft.length < 200 },
  { id: 'opus', title: 'Use Opus for this one', what: 'the strongest model, Opus: hard bugs, big designs and changes over many parts', button: 'Show me how',
    act: { kind: 'tell', app: 'Pick Opus in the model menu under your message.', terminal: 'Type /model opus first.' }, fits: f => f.small === true && /sonnet|haiku/i.test(f.model ?? '') && (many(f.draft) >= 2 || /\b(architect\w*|design the|hard|complex|race condition|memory leak|refactor|migrat\w*|from scratch)\b/i.test(f.draft)) },
  { id: 'plan', title: 'Plan this one first', what: 'plan mode: Claude reads the code and shows a plan before it changes anything; for big or risky changes over many files', button: 'Show me how',
    act: { kind: 'tell', app: 'Click the mode menu under your message and choose Plan.', terminal: 'Press Shift+Tab until it says plan mode.' },
    fits: f => many(f.draft) >= 2 || /\b(refactor|migrat\w*|redesign|rewrite|restructure|architect\w*|integrat\w*|whole|entire|everywhere|from scratch|pura|poora)\b/i.test(f.draft) },
  { id: 'fresh', title: 'Start a fresh chat for this', what: 'a fresh chat: for work that has nothing to do with this chat, so it stops paying for the old one', button: 'Start fresh', act: { kind: 'chat', what: 'clear' }, fits: f => (f.fill ?? 0) >= 35 },
  { id: 'compact', title: 'Shorten this chat first', what: 'compact: swaps a long chat for a short summary, for more of the same work in a nearly full chat', button: 'Shorten it', act: { kind: 'chat', what: 'compact' }, fits: f => (f.fill ?? 0) >= 60 },
  { id: 'helper', title: 'Let a helper do the search', what: 'a subagent: searches many files or web pages in its own space and brings back a short answer', button: 'Add it to my prompt',
    act: { kind: 'add', text: 'Use a subagent for the searching, and bring back only what matters.' }, fits: f => /\b(find|search|look for|where|every|all the|explore|research|investigat\w*|audit|dhund\w*|across)\b/i.test(f.draft) },
  { id: 'parallel', title: 'Do these at the same time', what: 'several subagents at once: for separate jobs that do not depend on each other', button: 'Add it to my prompt',
    act: { kind: 'add', text: 'These do not depend on each other: use a subagent for each, at the same time.' }, fits: f => (f.draft.match(/\b(also|and|aur)\b|,|\n/gi) ?? []).length >= 4 },
  { id: 'background', title: 'Run it in the background', what: 'a background command: a server, a long build or long tests run while the chat goes on', button: 'Add it to my prompt',
    act: { kind: 'add', text: 'Run it in the background, and tell me when it is done.' }, fits: f => /\b(server|build|watch|deploy|test suite|all tests|start the|run the)\b/i.test(f.draft) },
  { id: 'loop', title: 'Let Claude repeat it for you', what: '/loop: runs a prompt again and again, to watch or check something', button: 'Use /loop', from: '2.1.71', act: { kind: 'command', text: '/loop' }, fits: f => /\b(every (\d+ )?(min\w*|hour\w*)|keep (checking|trying|watching)|until it|again and again|monitor|baar baar)\b/i.test(f.draft) },
  { id: 'review', title: 'Use the code review', what: '/code-review: looks for bugs in the changes made so far', button: 'Use /code-review', act: { kind: 'command', text: '/code-review' }, fits: f => /\b(review|check (my|the|our) (code|changes)|bugs? in)\b/i.test(f.draft) },
  { id: 'security', title: 'Use the security review', what: '/security-review: looks for security holes in the changes', button: 'Use /security-review', act: { kind: 'command', text: '/security-review' }, fits: f => /\b(secur\w*|vulnerab\w*|injection|hack\w*|attack\w*)\b/i.test(f.draft) },
  { id: 'rewind', title: 'Undo instead of patching', what: 'rewind: goes back to before Claude\'s last changes, when a fix made things worse', button: 'Show me how',
    act: { kind: 'tell', app: 'Type /rewind in an empty message box and pick the point to go back to.', terminal: 'Press Esc twice in an empty box, or type /rewind.' }, fits: f => /\b(undo|revert|go back|worse|broke|before (this|that)|wapas)\b/i.test(f.draft) },
  { id: 'remember', title: 'Save this as a rule', what: 'CLAUDE.md: keeps a rule for every chat in this project, when the person repeats one', button: 'Add it to my prompt',
    act: { kind: 'add', text: 'Save this as a rule in CLAUDE.md, so I do not have to say it again.' }, fits: f => /\b(always|never|every time|from now on|remember|hamesha|again i|i told you|as i said)\b/i.test(f.draft) },
  { id: 'goal', title: 'Let Claude work until it is true', what: '/goal: Claude keeps going until a condition a test or a command can prove is met', button: 'Use /goal', from: '2.1.139', act: { kind: 'command', text: '/goal' }, fits: f => /\b(until|keep going|all (the )?tests pass|every test|do not stop|don.?t stop|no errors|jab tak)\b/i.test(f.draft) },
  { id: 'batch', title: 'Change them all in parallel', what: '/batch: one change over very many files, split into parallel jobs after you approve the plan', button: 'Use /batch', from: '2.1.63', act: { kind: 'command', text: '/batch' }, fits: f => /\b(replace|rename|convert|migrate|update)\b.*\b(all|every|across|everywhere)\b/i.test(f.draft) },
  { id: 'deep-research', title: 'Use deep research', what: '/deep-research: a hard question answered from many sources, each claim checked', button: 'Use /deep-research', act: { kind: 'command', text: '/deep-research' }, fits: f => /\b(research|compare|best (way|practice|library|tool)|latest|competitors?|market|sources?)\b/i.test(f.draft) },
  { id: 'interview', title: 'Let Claude ask you first', what: 'an interview: for a big idea that is still vague, Claude asks questions and writes the plan down before any code', button: 'Add it to my prompt',
    act: { kind: 'add', text: 'Interview me with questions until you are sure what I want, then write the plan. No code yet.' }, fits: f => /\b(build|create|new (app|feature|product|system)|idea|i want (to|a)|something like|not sure|naya)\b/i.test(f.draft) },
  { id: 'tests-first', title: 'Write the test first', what: 'tests first: a failing test before the fix, so "done" can be proved; for a bug that came back or logic with clear rules', button: 'Add it to my prompt',
    act: { kind: 'add', text: 'First write a test that fails because of this and show me, then fix it without changing the test.' }, fits: f => /\b(again|still|came back|bug|calculat\w*|wrong (result|value|price|total|date)|regression|phir se)\b/i.test(f.draft) },
  { id: 'watch-logs', title: 'Let Claude watch the logs', what: 'monitor: Claude runs the server and watches its output, and acts when an error shows', button: 'Add it to my prompt', from: '2.1.98',
    act: { kind: 'add', text: 'Start the server in the background and monitor its output. When an error shows, tell me and find the cause.' }, fits: f => /\b(logs?|server|crash\w*|console|random(ly)?|sometimes|kabhi kabhi)\b/i.test(f.draft) },
  { id: 'branch', title: 'Try it on a copy of this chat', what: '/branch: tries another approach without losing the one in this chat', button: 'Use /branch', from: '2.1.77', act: { kind: 'command', text: '/branch' }, fits: f => /\b(another (way|approach)|different (way|approach)|alternative|try (it )?(with|using)|instead of|experiment)\b/i.test(f.draft) },
  { id: 'picture', title: 'Show it a picture', what: 'a screenshot: for how something looks, or an error on a screen', button: 'Show me how',
    act: { kind: 'tell', app: 'Drag a screenshot into the message box, or paste it.', terminal: 'Paste a screenshot with Ctrl+V.' }, fits: f => /\b(looks?|align\w*|spacing|colou?r|overlap\w*|layout|design|ui|screen)\b/i.test(f.draft) },
]
const MAX_FEATURES = 7
const MAX_SKILLS = 6
const WHAT_CHARS = 140

export type Command = { name: string; description: string; source: string }
// Built-in commands are covered above; these are the ones they or their plugins added.
const OWN = (c: Command): boolean => c.source !== 'builtin' && c.source !== 'built-in' && !/^(coach|yescoach)/.test(c.name) && c.description.trim() !== ''
const root = (w: string): string => w.replace(/(ing|ed|es|s)$/, '')
// Words nearly every skill's description has: they match everything and mean nothing.
const COMMON = new Set('use user using used any all make made change check need help work thing run best better show like also want way real new current existing create build improve add get give start stop good time issue project code file app claude agent task prompt skill plugin session request ask answer question before after when first last whole complete complet proper live word text type step plan point part case feature tool idea set take user person people easy fast main right left also once etc one two three'.split(' ').map(root))
const NEED = 2

export function shortlist(o: Facts & { commands: readonly Command[]; feedback: Feedback; version: string | null }): Way[] {
  const allowed = (id: string) => !knows(o.feedback, `way:${id}`) && !wasWrong(o.feedback, `way:${id}`, o.draft)
  const names = new Set(o.commands.map(c => c.name))
  const features = FEATURES.filter(f => f.fits(o) && allowed(f.id) && !(f.from && o.version && newerThan(f.from, o.version))
    && !(f.act.kind === 'command' && o.commands.length > 0 && !names.has(f.act.text.slice(1)))).slice(0, MAX_FEATURES)
  const mine = new Set(contentWords(o.draft).map(root).filter(w => w.length > 2 && !COMMON.has(w)))
  const taken = new Set(features.flatMap(f => (f.act.kind === 'command' ? [f.act.text.slice(1)] : [])))
  const skills = o.commands.filter(c => OWN(c) && !taken.has(c.name) && allowed(c.name)).map(c => {
    const named = new Set(contentWords(c.name.replace(/[:_-]/g, ' ')).map(root))
    const said = new Set(contentWords(c.description).map(root))
    const score = [...mine].reduce((n, w) => n + (named.has(w) ? 3 : said.has(w) ? 1 : 0), 0)
    return { c, score }
  }).filter(x => x.score >= NEED).sort((a, b) => b.score - a.score).slice(0, MAX_SKILLS)
  return [
    ...skills.map(({ c }): Way => ({ id: c.name, title: `Use your ${c.name.split(':').pop()!.replace(/[-_]/g, ' ')} skill`, what: cleanText(c.description).replace(/\s+/g, ' ').slice(0, WHAT_CHARS), button: 'Use the skill', act: { kind: 'command', text: `/${c.name}` } })),
    ...features.map(({ fits: _, from: __, ...w }) => w),
  ]
}

export const wayLines = (ways: readonly Way[]): string[] => (ways.length ? ['WAYS (their own skills first, then features of Claude Code):', ...ways.map(w => `- ${w.id}: ${w.what}`)] : [])
// The rule both models get; the list itself comes with the draft.
export const WAY_RULE = '"way": the id of the one item in WAYS that would clearly get this task done better or cheaper than just sending the message, else "". "fit": 0 none, 1 maybe, 2 good, 3 made for exactly this. "wayWhy": why, for this task, at most 14 plain words in their language. Look at each item: if a person who knew it well would reach for it here, name it with 2 or 3, even when they did not mention it. Small clear asks, go-aheads and plain questions get "" and 0, and so does an item they already use or name in the message. With no WAYS, "" and 0.'

export function parseWay(o: { way?: unknown; fit?: unknown; wayWhy?: unknown }, ways: readonly Way[], need: number): WayShown | undefined {
  const w = ways.find(x => x.id === o.way || `/${x.id}` === o.way)
  const fit = Number(o.fit)
  if (!w || !(fit >= need)) return undefined
  const why = typeof o.wayWhy === 'string' ? cleanText(o.wayWhy).replace(/\s+/g, ' ').trim().slice(0, 140) : ''
  return { ...w, why }
}
const HOW = (a: WayAct, app: boolean): string =>
  a.kind === 'tell' ? (app ? a.app : a.terminal) : app ? '' : a.kind === 'command' ? `Start your prompt with ${a.text}.` : a.kind === 'add' ? `Add: “${a.text}”` : `Type /${a.what} first.`
const end = (t: string): string => (t === '' || /[.!?।]$/.test(t) ? t : `${t}.`)
export const wayText = (w: WayShown, app: boolean): string => [end(w.why), HOW(w.act, app)].filter(Boolean).join(' ')

// Skills of theirs that fit what they often ask, for the panel's Learn: two at most.
export function rareSkills(commands: readonly Command[], asks: readonly string[], feedback: Feedback): { name: string; what: string }[] {
  const said = asks.map(a => new Set(contentWords(a).map(root).filter(w => w.length > 2 && !COMMON.has(w))))
  const typed = new Set(asks.flatMap(a => a.match(/(?<=^|\s)\/[\w:-]+/g) ?? []).map(x => x.slice(1)))
  // Some descriptions are orders to the model, not words for a person.
  const forModel = (d: string) => /^(read this|you must|always|invoke|call this|trigger|load)\b/i.test(d.trim())
  return commands.filter(c => OWN(c) && !forModel(c.description) && !typed.has(c.name) && !knows(feedback, `way:${c.name}`)).map(c => {
    const own = new Set(contentWords(`${c.name.replace(/[:_-]/g, ' ')} ${c.description}`).map(root).filter(w => !COMMON.has(w)))
    return { c, n: said.filter(s => [...s].filter(w => own.has(w)).length >= 2).length }
  }).filter(x => x.n >= 2).sort((a, b) => b.n - a.n).slice(0, 2).map(({ c }) => ({ name: c.name, what: cleanText(c.description).replace(/\s+/g, ' ').replace(/^(use (this skill )?when(ever)?|use for) /i, 'For ').split(/(?<=[.!?])\s/)[0]!.slice(0, 90) }))
}
