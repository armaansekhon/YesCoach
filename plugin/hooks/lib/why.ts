// "Why so many tokens?": a turn's tokens split the way they were spent.
// Worked out here from the turn's own usage and the engine's /context
// breakdown; nothing asks a model.
import type { SessionContextBreakdown } from 'claude-code'
import type { CoachUse, ShownIdea, WhyBreakdown } from '../../types'
import { ideaOf } from './playbook'
import { fmtTokens } from './stats'
import type { Usage } from './types'
import { oneIn, quote, tokensOf } from './words'

export type { WhyBreakdown }

// What a turn read and wrote, summed over its steps; how many main-loop steps
// it took (each re-reads the whole chat once) and the tools those steps ran
// (`shellTools`: of them, shell commands). `agent`: of the sums, what the
// turn's subagents read and wrote, each in a chat of its own.
export type LiveTurnUsage = Usage & { mainSteps: number; mainTools: number; shellTools: number; agent?: Usage }

// What the score compares, in relative units: a cache read costs about a
// tenth of fresh input, a cache write a quarter more, an answer's token five
// times. Never shown as a figure.
export const costOf = (u: Usage): number => u.input + u.output * 5 + u.cacheRead * 0.1 + u.cacheCreate * 1.25

// The tokens with each cached re-read counted at a tenth: `≈70k tokens`.
export const afterCacheOf = (u: Usage): number => u.input + u.output + u.cacheCreate + u.cacheRead * 0.1

type Setup = NonNullable<WhyBreakdown['setup']>
// Which part of the fixed setup each of the engine's breakdown rows is; rows
// not named here (the conversation, free space, buffers) are not setup.
const PART: Partial<Record<NonNullable<SessionContextBreakdown['categories'][number]['id']>, keyof Setup>> = {
  system_tools: 'tools',
  custom_agents: 'tools',
  skills: 'skills',
  mcp_tools: 'mcp',
  mcp_instructions: 'mcp',
  memory_files: 'memory',
  system_prompt: 'system',
}

// The setup of one read, from the breakdown's rows in the window; null where it names none.
function setupOf(ctx: SessionContextBreakdown): Setup | null {
  const s: Setup = { tools: 0, skills: 0, mcp: 0, memory: 0, system: 0 }
  let any = false
  for (const c of ctx.categories) {
    const part = c.id === undefined ? undefined : PART[c.id]
    if (part === undefined || c.kind !== 'used' || !(c.tokens > 0)) continue
    s[part] += c.tokens
    any = true
  }
  return any ? s : null
}

const sum = (s: Setup): number => s.tools + s.skills + s.mcp + s.memory + s.system

// Re-read: what the main loop took from the cache, over its steps. New: its
// fresh input and cache writes. A subagent reads its own chat, never this
// one: its tokens are a figure of their own (`agents`), in the total and the
// after-cache figure but never in a re-read. One re-read (the re-read over the
// main steps) is split into the setup, as the breakdown gives it for ONE read,
// and the chat. No breakdown, or one re-read smaller than the setup (a cold
// cache): no split, rather than a guess.
export function buildWhy(turn: LiveTurnUsage, ctx: SessionContextBreakdown | null): WhyBreakdown {
  const steps = Math.max(1, turn.mainSteps)
  const a = turn.agent ?? { input: 0, output: 0, cacheRead: 0, cacheCreate: 0 }
  const agents = a.input + a.output + a.cacheRead + a.cacheCreate
  const reread = turn.cacheRead - a.cacheRead
  const b: WhyBreakdown = {
    total: turn.input + turn.output + turn.cacheRead + turn.cacheCreate,
    reread,
    fresh: turn.input - a.input + turn.cacheCreate - a.cacheCreate,
    output: turn.output - a.output,
    afterCache: afterCacheOf(turn),
    steps,
    tools: turn.mainTools,
    shell: turn.mainTools > 0 && turn.shellTools === turn.mainTools,
    ...(agents > 0 ? { agents } : {}),
  }
  if (!ctx) return b
  const withFill = { ...b, fill: ctx.percentage }
  const once = setupOf(ctx)
  const perRead = reread / steps
  if (!once || sum(once) > perRead) return withFill
  return { ...withFill, setup: once, conversation: perRead - sum(once) }
}

// An item is named alone only at this size or more; the rest of its kind go
// together, with their count.
const NAMED = 2_000
// A size as the list says it: never a bare number under 1k.
const sizeOf = (n: number): string => (n < 1_000 ? '<1k' : fmtTokens(n))

// The three heaviest things the person could turn off, each its size in one
// read: a connected tool's server (its loaded tools together), or a skill.
// Named alone only at 2k or more (`pdf skill 6k`, `linear tools 4k`); the
// rest of each kind together with their count (`skills 10k (about 14
// skills, each under 1k)`), so many small skills read as the size they add
// up to. The three biggest; those named alone first.
export function heaviestOf(ctx: SessionContextBreakdown | null): string[] {
  if (!ctx) return []
  type Item = { name: string; kind: 'tools' | 'skills'; n: number; count: number; biggest: number }
  const items = new Map<string, Item>()
  const add = (name: string, kind: Item['kind'], n: number) => {
    const it = items.get(name) ?? { name, kind, n: 0, count: 0, biggest: 0 }
    items.set(name, { ...it, n: it.n + n, count: it.count + 1, biggest: Math.max(it.biggest, n) })
  }
  for (const t of ctx.mcpTools ?? []) if (t.isLoaded && t.tokens > 0) add(`${t.serverName} tools`, 'tools', t.tokens)
  for (const s of ctx.skills?.skillFrontmatter ?? []) if (s.tokens > 0) add(`${s.name} skill`, 'skills', s.tokens)
  const all = [...items.values()]
  const out = all.filter(i => i.n >= NAMED).map(i => ({ n: i.n, text: `${i.name} ${fmtTokens(i.n)}`, named: true }))
  for (const kind of ['skills', 'tools'] as const) {
    const rest = all.filter(i => i.kind === kind && i.n < NAMED)
    const n = rest.reduce((x, i) => x + i.n, 0)
    if (rest.length === 0) continue
    if (rest.length === 1 && rest[0]!.count === 1) {
      out.push({ n, text: `${rest[0]!.name} ${sizeOf(n)}`, named: true })
      continue
    }
    // Skills are counted one by one; connected tools by their server (an app).
    const other = all.some(i => i.kind === kind && i.n >= NAMED) ? 'other ' : ''
    const count = kind === 'skills' ? `${rest.reduce((x, i) => x + i.count, 0)} skills` : `${rest.length} apps`
    const each = (kind === 'skills' ? Math.max(...rest.map(i => i.biggest)) : Math.max(...rest.map(i => i.n))) < 1_000 ? '1k' : '2k'
    out.push({ n, text: `${other}${kind === 'skills' ? 'skills' : 'connected tools'} ${sizeOf(n)} (about ${count}, each under ${each})`, named: false })
  }
  const top = out.sort((a, b) => b.n - a.n).slice(0, 3)
  return [...top.filter(x => x.named), ...top.filter(x => !x.named)].map(x => x.text)
}

// One row of the band: its text after `pad` cells; `mark` (✓) sits three
// cells before the text. `tone` says how it is drawn.
export type WhyRow = { pad: number; text: string; mark?: '✓'; tone?: 'title' | 'rule' | 'head' }

// The band's layout, as the ?? box's: prose 1 cell in, the figures 4, the
// tips' text 5 (✓ at 2). Prose and tips wrap at 62 cells at most; the
// lists (setup parts, biggest) at the band's width, between items.
const PROSE = 62
const FIG = 4
const TIP = 5

const cells = (s: string): number => Array.from(s).length
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`

// Words wrapped to `width` cells (a word longer than that stands alone).
function wrap(text: string, width: number, sep = ' '): string[] {
  const out: string[] = []
  let cur = ''
  for (const w of text.split(sep).filter(x => x !== '')) {
    const next = cur === '' ? w : `${cur}${sep}${w}`
    if (cur === '' || cells(next) <= width) cur = next
    else {
      out.push(cur)
      cur = w
    }
  }
  return cur === '' ? out : [...out, cur]
}

const LABELS: [keyof Setup, string][] = [['tools', 'tools'], ['skills', 'skills'], ['mcp', 'connected tools'], ['memory', 'notes'], ['system', 'instructions']]

export const WHY_HEAD = 'To make it smaller'
const TIPS = {
  setup: "Turn off skills or tools you don't use: cuts every step.",
  steps: 'Ask for one thing at a time: fewer steps, fewer re-reads.',
  fresh: 'Start a fresh chat for new work once the chat gets long.',
}

// The band's rows for `columns` cells: the approved layout with this turn's numbers.
export function whyRows(b: WhyBreakdown, excerpt: string, heaviest: readonly string[], columns: number, coach?: CoachUse, extra: { idea?: ShownIdea; modelTip?: string } = {}): WhyRow[] {
  const cols = Math.max(24, columns)
  const prose = Math.min(cols, PROSE)
  const steps = Math.max(1, b.steps ?? 1)
  const tools = b.tools ?? 0
  const after = b.afterCache ?? b.total - 0.9 * b.reread
  const per = fmtTokens(b.reread / steps)
  const rows: WhyRow[] = []
  const blank = () => rows.push({ pad: 0, text: '' })
  const para = (text: string, pad = 1, width = prose) => { for (const l of wrap(text, width - pad)) rows.push({ pad, text: l }) }
  // A list wrapped at its ` · `, so no item breaks where it fits on a line;
  // one wider than the band wraps at its spaces.
  const list = (text: string, pad: number) => {
    for (const l of wrap(text, cols - pad, ' · ')) for (const part of cells(l) > cols - pad ? wrap(l, cols - pad) : [l]) rows.push({ pad, text: part })
  }

  // The title says the score's own number: after cache, with the count
  // before cache where caching made a real difference (that part goes at 40
  // cells or fewer: the next lines say it); else the one number.
  const t = tokensOf(b.total, after)
  const full = t.raw ? `yescoach · why ${t.lead} ${t.raw}?` : ''
  rows.push({ pad: 0, text: full && cols > 40 && cells(full) <= cols ? full : `yescoach · why ${t.lead}?`, tone: 'title' })
  rows.push({ pad: 0, text: '─'.repeat(Math.min(PROSE - 1, cols)), tone: 'rule' })
  // A prompt from the coach's better prompt: what it did against the
  // person's usual for similar asks (honest: the original never ran, so the
  // usual is the comparison; nothing under 8 similar). No tips list: the
  // coach does not criticise its own advice; one line on the fixed setup.
  if (coach) {
    rows.push({ pad: 1, text: coach.via === 'better' ? "You used the coach's better prompt:" : "You used the coach's better prompt, edited:" })
    if (excerpt.trim()) {
      const q = quote(excerpt)
      rows.push({ pad: 1, text: cells(q) <= cols - 1 ? q : `${Array.from(q).slice(0, cols - 3).join('')}…"` })
    }
    blank()
    // Label column 13 cells wide; a wrapped line hangs under its text.
    const fig = (label: string, text: string) => {
      const [first = '', ...more] = wrap(text, Math.max(12, cols - 1 - 13))
      rows.push({ pad: 1, text: `${label.padEnd(13)}${first}` })
      for (const m of more) rows.push({ pad: 14, text: m })
    }
    fig('This one', `${t.lead} · ${plural(steps, 'step', 'steps')}`)
    const u = coach.usual
    if (u) {
      const fix = u.fixupsPerPrompt > 0 ? `${oneIn(u.fixupsPerPrompt)} needed a fix-up` : 'none needed a fix-up'
      fig('Your usual', `${tokensOf(u.medianTokens, u.medianAfterCache).lead} for ${u.n} similar asks (${fix})`)
      const mine = t.raw ? after : b.total
      const ratio = (u.medianAfterCache ?? u.medianTokens) / Math.max(1, mine)
      const times = (x: number) => (x >= 2 ? `${Math.round(x)}` : `${Math.round(x * 10) / 10}`)
      para((ratio >= 1.25 ? `→ about ${times(ratio)}× less than your usual for this kind of ask`
        : ratio <= 0.8 ? `→ about ${times(1 / ratio)}× more than your usual; asks like this can still vary`
        : '→ about the same as your usual'), 1, cols)
    } else {
      para('Not enough of your similar prompts yet to compare.')
    }
    const s = b.setup
    const conv = b.conversation
    if (s && conv !== undefined && b.reread > 0) {
      blank()
      const setup = sum(s)
      para(setup >= (setup + conv) / 2
        ? `Most of the ${t.lead.replace(/ tokens$/, '')} is fixed setup (~${fmtTokens(setup)} of each ~${per} re-read) that any prompt pays. Only removing unused skills or tools makes that part smaller.`
        : 'Most of it is re-reading this chat. A fresh chat for new work keeps that part small.')
    }
    return rows
  }
  if (excerpt.trim()) {
    const q = quote(excerpt)
    rows.push({ pad: 1, text: cells(q) <= cols - 1 ? q : `${Array.from(q).slice(0, cols - 3).join('')}…"` })
  }
  blank()

  // What happened, in words.
  const ran = tools === 0 ? '' : b.shell ? ` (it ran ${plural(tools, 'command', 'commands')})` : ` (it used ${plural(tools, 'tool', 'tools')})`
  if (steps > 1) {
    para(`Claude worked in ${steps} steps${ran}.`)
    if (b.reread > 0) {
      const share = b.reread >= b.total / 2 ? 'most of' : `${fmtTokens(b.reread)} of`
      para(`Before each step it re-read the whole chat (~${per}), so ${share} the ${fmtTokens(b.total)} is the same text read ${steps} times. Claude keeps a saved copy of text it already read, so each re-read counts as about 1/10.`)
    }
  } else {
    para(b.reread > 0 ? `Claude answered in one step${ran}. It first re-read the whole chat (~${per}). It keeps a saved copy of text it already read, so that re-read counts as about 1/10.` : `Claude answered in one step${ran}.`)
  }
  blank()

  // The figures, right-aligned, each label two cells after.
  const newText = tools === 0 ? 'new text it read' : b.shell ? 'new text: command results it read' : 'new text: tool results it read'
  const figs: [string, string][] = []
  if (b.reread > 0) figs.push([fmtTokens(b.reread), steps > 1 ? `re-reading the chat (${steps} × ~${per}, cached)` : 're-reading the chat (cached)'])
  figs.push([fmtTokens(b.fresh), newText], [fmtTokens(b.output), "Claude's answer"])
  if ((b.agents ?? 0) > 0) figs.push([fmtTokens(b.agents!), 'subagents (their own chats)'])
  // The after-cache row only where the title says ≈ too (caching made a real difference).
  if (b.reread > 0 && t.raw) figs.push([`≈${fmtTokens(after)}`, 'after cache: re-reading the same chat counts at about 1/10'])
  const w = Math.max(...figs.map(([n]) => cells(n)))
  for (const [n, label] of figs) {
    const lead = `${' '.repeat(w - cells(n))}${n}  `
    const [first = '', ...more] = wrap(label, Math.max(12, cols - FIG - cells(lead)))
    rows.push({ pad: FIG, text: `${lead}${first}` })
    for (const m of more) rows.push({ pad: FIG + cells(lead), text: m })
  }

  // One re-read, split: the setup (once) and the chat.
  const s = b.setup
  const conv = b.conversation
  const setupShare = s && conv !== undefined ? sum(s) / (sum(s) + conv) : undefined
  if (s && conv !== undefined) {
    blank()
    const which = steps > 1 ? `Each re-read (~${per})` : `The re-read (~${per})`
    para(`${which} is ${setupShare! >= 0.5 ? 'mostly fixed setup' : 'fixed setup and chat'}:`, FIG, cols)
    const parts = [...LABELS.filter(([k]) => s[k] > 0).map(([k, label]) => `${label} ${fmtTokens(s[k])}`), ...(conv > 0 ? [`chat ${fmtTokens(conv)}`] : [])]
    list(parts.join(' · '), FIG)
  }
  blank()

  // The tips that fit this turn; at least one.
  rows.push({ pad: 1, text: WHY_HEAD, tone: 'head' })
  const tip = (text: string) => wrap(text, prose - TIP).forEach((l, i) => rows.push({ pad: TIP, text: l, ...(i === 0 ? { mark: '✓' as const } : {}) }))
  let tips = 0
  if (setupShare !== undefined && setupShare >= 0.5) {
    tip(TIPS.setup)
    if (heaviest.length > 0) list(`Biggest: ${heaviest.join(' · ')}`, TIP)
    tips++
  }
  if (steps >= 3) {
    tip(TIPS.steps)
    tips++
  }
  const long = (conv !== undefined && conv >= 0.3 * (b.reread / steps)) || (b.fill ?? 0) >= 50
  if (long || (tips === 0 && !extra.modelTip)) tip(TIPS.fresh)
  // From Claude's docs: the one idea this person's history backs; and the
  // helper agents' model, where they took half or more on the largest model.
  const docLines = (text: string): WhyRow[] => wrap(`From Claude's docs: ${text}`, prose - TIP).map(l => ({ pad: TIP, text: l }))
  const docs = (text: string) => rows.push(...docLines(text))
  if (extra.idea) {
    // Under the tip it backs (setup → the setup tip; fresh/compact → the
    // fresh-chat tip), else after the tips.
    const lines = [...docLines(extra.idea.idea), ...(extra.idea.personal ? wrap(extra.idea.personal, prose - TIP).map(l => ({ pad: TIP, text: l })) : [])]
    const under = extra.idea.id === 'mcp-off' ? TIPS.setup : extra.idea.id === 'clear' || extra.idea.id === 'compact' ? TIPS.fresh : undefined
    const at = under ? rows.findIndex(r => r.mark === '✓' && under.startsWith(r.text)) : -1
    if (at < 0) rows.push(...lines)
    else {
      let end = at + 1
      while (end < rows.length && rows[end]!.pad === TIP && !rows[end]!.mark) end++
      rows.splice(end, 0, ...lines)
    }
  }
  if (extra.modelTip) {
    tip(extra.modelTip)
    const m = ideaOf('subagent-model')
    if (m) docs(m.idea)
  }
  return rows
}

// A row as plain text: what the terminal shows, cell for cell.
export const rowText = (r: WhyRow): string => (r.mark ? `${' '.repeat(r.pad - 3)}${r.mark}  ${r.text}` : `${' '.repeat(r.pad)}${r.text}`)

export const whyText = (b: WhyBreakdown, excerpt: string, heaviest: readonly string[], columns: number, coach?: CoachUse, extra: { idea?: ShownIdea; modelTip?: string } = {}): string[] => whyRows(b, excerpt, heaviest, columns, coach, extra).map(rowText)
