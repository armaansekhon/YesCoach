// Plan 3: the alarms while Claude works. One state per turn, fed by each tool
// call and its result; check() says whether an alarm is due. Pure.
import { fmtTokens } from '../stats'
import type { Band } from './send'

export type Live = {
  edits: Map<string, number>
  runs: Map<string, number>
  fails: Map<string, number>
  reads: number
  edited: Set<string>
  tokens: number
  // Alarms already shown or silenced ("Keep going") this turn.
  done: Set<string>
}
export const newLive = (): Live => ({ edits: new Map(), runs: new Map(), fails: new Map(), reads: 0, edited: new Set(), tokens: 0, done: new Set() })

export type Limits = { tokensP90: number; filesMedian: number }
export const DEFAULT_LIMITS: Limits = { tokensP90: 2_000_000, filesMedian: 3 }
// Final review I5: one Edit is one hunk; six on one file is normal refactoring.
export const EDIT_TIMES = 12
export const FAIL_TIMES = 3
export const RUN_TIMES = 4
export const READS = 25
const EDIT = /^(Edit|Write|MultiEdit|NotebookEdit)$/
const READ = /^(Read|Grep|Glob|LS)$/
const TEST = /\b(test|tests|jest|vitest|pytest|go test|cargo test|bun test|xcodebuild|spec)\b/i

const inc = (m: Map<string, number>, k: string) => m.set(k, (m.get(k) ?? 0) + 1)
const str = (v: unknown) => (typeof v === 'string' ? v : '')
// A command as a key: whitespace folded, at most 200 chars.
const cmdKey = (c: string) => c.replace(/\s+/g, ' ').trim().slice(0, 200)

export function noteCall(s: Live, name: string, input: unknown): void {
  const i = (input ?? {}) as Record<string, unknown>
  if (EDIT.test(name)) {
    const f = str(i.file_path) || str(i.notebook_path) || str(i.path)
    if (f) { inc(s.edits, f); s.edited.add(f) }
  } else if (READ.test(name)) s.reads++
  else if (name === 'Bash') { const c = cmdKey(str(i.command)); if (c) inc(s.runs, c) }
}

export function noteResult(s: Live, name: string, input: unknown, failed: boolean): void {
  if (name !== 'Bash' || !failed) return
  const c = cmdKey(str(((input ?? {}) as Record<string, unknown>).command))
  if (c) inc(s.fails, c)
}

const short = (c: string) => (c.length > 40 ? `${c.slice(0, 39)}…` : c)
const base = (f: string) => f.split('/').pop() ?? f
const folder = (f: string) => f.split('/').slice(0, -1).join('/')
const STOP = { key: 'keep', label: 'Keep going' }

// The first alarm due, never one already shown or silenced this turn.
export function check(s: Live, lim: Limits, named: readonly string[]): Band | null {
  const so = `${fmtTokens(s.tokens)} tokens so far`
  if (!s.done.has('circles')) {
    const fail = [...s.fails].find(([, n]) => n >= FAIL_TIMES)
    const edit = [...s.edits].find(([, n]) => n >= EDIT_TIMES)
    const run = [...s.runs].find(([, n]) => n >= RUN_TIMES)
    const why = fail ? `${TEST.test(fail[0]) ? 'the same test' : `\`${short(fail[0])}\``} failed ${fail[1]}×`
      : edit ? `${base(edit[0])} edited ${edit[1]}×`
      : run ? `\`${short(run[0])}\` run ${run[1]}×` : null
    if (why) return { id: 'circles', title: `Claude may be going in circles · ${why} · ${so}`, choices: [STOP, { key: 'stop', label: 'Stop & rethink' }] }
  }
  if (!s.done.has('wander') && s.reads >= READS && s.edited.size === 0 && s.tokens >= lim.tokensP90) {
    return { id: 'wander', title: `It has read ${s.reads} files and changed none · ${so}`, choices: [STOP, { key: 'stop', label: 'Stop & point it to the file' }] }
  }
  if (!s.done.has('scope')) {
    const outside = [...s.edited].filter(f => !named.some(n => f.endsWith(n) || f.includes(`/${n}/`) || base(f) === base(n)))
    const many = Math.max(8, lim.filesMedian * 3)
    if (s.edited.size >= many && outside.length >= Math.ceil(s.edited.size / 2)) {
      const folders = new Set([...s.edited].map(folder)).size
      return { id: 'scope', title: `It has changed ${s.edited.size} files across ${folders} folders · you named ${named.length || 'none'}`, choices: [STOP, { key: 'stop', label: 'Stop & review' }] }
    }
  }
  return null
}

// What goes in the box after "Stop": a next-prompt starter, editable.
export function stopStarter(b: Band, s: Live): string {
  if (b.id === 'circles') {
    const fail = [...s.fails].sort((a, c) => c[1] - a[1])[0]
    return fail
      ? `You kept failing on \`${short(fail[0])}\`. Before changing more: show me the exact error and your plan to fix it.`
      : 'Stop and step back: what have you tried, what failed, and what is your plan now? Wait for my ok.'
  }
  if (b.id === 'wander') return 'Stop searching. The code is in @ — read only that, then tell me your plan.'
  return 'Stop. List every file you changed and why, and which ones the task actually needed. Wait for my ok.'
}
