// Plan 4b: the check-up. The coach checks itself on this computer, with no
// model call: is the history read fresh, are its files a safe size, are
// prompts matched to their help, do hints still show, does the fair test
// still hold some back, do the day cards add up, is nothing private kept,
// and does a quick self-test of its own rules pass. Pure; the facts are
// gathered by ui/checkup.tsx.
import { hasFinishLine } from './ideas'
import { errorCarry, retryLine } from './hints/local'
import { taskTypeOf } from './hints/tasks'
import { habitsIn } from './hints/teach'
import { textHash } from './ledger'
import type { CheckStatus } from './profile'
import { excerpt, scrub } from './scrub'

export type CheckFacts = {
  now: number
  newestTurnAt?: number
  // Chats last written over a day ago that the history read has not caught up with.
  staleChats: number
  storeBytes: number
  turnFileBytes: number[]
  // Ledger lines of closed days still kept, and how many found their stored prompt.
  promptLines: number
  linkedLines: number
  hintsOn: boolean
  typed3d: number
  shown3d: number
  callsToday: number
  callCap: number
  shown7d: number
  held7d: number
  holdBackOn: boolean
  rowsFound: number
  rowsMissing: number
  cardsOff: string[]
  longExcerpts: number
  secrets: number
  selfTest: string[]
}
export type CheckRow = { id: string; status: 'ok' | 'amber' | 'red'; say: string; fix?: string }

const MiB = 1024 * 1024
const BIG = 3 * MiB
const tenths = (r: number) => `about ${Math.round(r * 10)} in every 10`

export function checkRows(f: CheckFacts): CheckRow[] {
  const rows: CheckRow[] = []
  const add = (id: string, problem: false | 'amber' | 'red', ok: string, say: string, fix: string) =>
    rows.push(problem ? { id, status: problem, say, fix } : { id, status: 'ok', say: ok })
  add('history', f.staleChats > 0 && 'amber', 'Your chat history is up to date.',
    `${f.staleChats === 1 ? 'One chat has' : `${f.staleChats} chats have`} not been read yet, though written over a day ago.`,
    'Close and reopen Claude Code. If this stays, type /coach start again.')
  add('store', f.storeBytes > BIG && 'red', "The coach's small notes file has room.",
    "The coach's small notes file is almost full.",
    'Nothing is lost yet. Please tell the yescoach author.')
  add('turns', f.turnFileBytes.some(b => b > BIG) && 'red', 'Your saved history files are a safe size.',
    'One month of saved history is too big to read.',
    'Lower "retentionDays" in the plugin settings, or tell the yescoach author.')
  const linked = f.promptLines >= 20 && f.linkedLines / f.promptLines < 0.9
  add('links', linked && 'amber', 'Your prompts are matched to the help they got.',
    `Only ${tenths(f.linkedLines / Math.max(1, f.promptLines))} prompts could be matched to the help they got, so some help is not counted.`,
    'Nothing to do now. If it stays for a week, tell the yescoach author.')
  add('hints', f.hintsOn && f.typed3d >= 20 && f.shown3d === 0 && 'amber', 'Typing hints are working.',
    'No typing hint showed in the last 3 days. That is fine if your prompts were already clear.',
    'Type /coach hints to see what the hints have been doing.')
  add('calls', f.callsToday >= f.callCap && 'amber', "Typing hints are within today's limit.",
    "Typing hints used up today's limit.",
    'They come back tomorrow. You can raise "hintDailyCalls" in the plugin settings.')
  add('holdback', f.holdBackOn && f.shown7d >= 20 && f.held7d === 0 && 'amber', 'The fair test is running (a few hints are held back on purpose).',
    'The fair test has stopped: no hint was held back this week.',
    'Nothing to do now. Please tell the yescoach author.')
  const rows10 = f.rowsFound + f.rowsMissing
  add('scores', rows10 >= 10 && f.rowsMissing / rows10 > 0.2 && 'amber', 'Each score shows next to your message.',
    'Some scores could not show next to your message, so they showed under Claude’s answer instead.',
    'Nothing to do: the score still shows on the line under the answer.')
  add('cards', f.cardsOff.length > 0 && 'amber', 'Your day pages match your history.',
    `Some day pages do not match your history (${f.cardsOff.slice(0, 3).join(', ')}).`,
    'They fix themselves at the next start. If not, tell the yescoach author.')
  add('privacy', (f.longExcerpts > 0 || f.secrets > 0) && 'red', 'Nothing private is kept: only short, cleaned bits of your prompts.',
    'Something saved looks private (a secret, or a longer bit of a prompt than the coach keeps).',
    'Tell the yescoach author. To clear it now, delete the turns-*.jsonl files in ~/.claude/yescoach.')
  add('selftest', f.selfTest.length > 0 && 'red', "The coach's own quick test passed.",
    `The coach's own quick test failed (${f.selfTest.join(', ')}).`,
    'Update the plugin. If it stays, tell the yescoach author.')
  return rows
}

export function statusOf(rows: readonly CheckRow[], today: string): CheckStatus {
  const problems = rows.filter(r => r.status !== 'ok').map(r => ({ id: r.id, status: r.status as 'amber' | 'red', say: r.say }))
  const status = problems.some(p => p.status === 'red') ? 'red' : problems.length ? 'amber' : 'green'
  return { at: today, status, problems }
}

// /coach checkup's text: every check, a mark each (✓ fine, ! a look, ✗ broken), and a plain fix.
const MARK: Record<CheckRow['status'], string> = { ok: '✓', amber: '!', red: '✗' }
export function checkupText(rows: readonly CheckRow[]): string {
  const bad = rows.filter(r => r.status !== 'ok').length
  const head = bad === 0 ? 'yescoach check-up: all fine. Checked on this computer, no AI used.' : `yescoach check-up: ${bad === 1 ? '1 thing needs' : `${bad} things need`} a look. Checked on this computer, no AI used.`
  return [head, ...rows.flatMap(r => [`${MARK[r.status]} ${r.say}`, ...(r.fix ? [`   Fix: ${r.fix}`] : [])])].join('\n')
}

// A quick test of the coach's own rules on built-in made-up prompts (never
// the person's): the names of the cases that failed.
const E1 = "TypeError: Cannot read 'verified' of undefined (VerifyCard.tsx:42)"
const ctx = { lang: 'en' as const, prefix: '', room: 96 }
const CASES: [string, () => boolean][] = [
  ['habits', () => { const h = habitsIn('add a logout button in src/auth/Login.tsx, done when it shows on settings') as string[]; return h.includes('where') && h.includes('done') }],
  ['no habits', () => habitsIn('make it nicer').length === 0],
  ['finish line', () => hasFinishLine('fix the badge, done when it shows after rating')],
  ['task type', () => taskTypeOf('the app crashes when I tap save', false) === 'debug'],
  ['secret', () => !scrub('my key is sk-abcdefghijklmnopqrstuvwxyz123456').includes('sk-abcdefghij')],
  ['email', () => !scrub('mail riya@example.com the build').includes('riya@')],
  ['short bits', () => Array.from(excerpt('word '.repeat(200))).length <= 160],
  ['hash', () => { const long = 'fix the login '.repeat(30); return textHash(long) === textHash(excerpt(long)) && /^[0-9a-f]{8}$/.test(textHash(long)) }],
  ['error hint', () => errorCarry({ ...ctx, typed: 'still not working', error: E1, hasPaste: false, streak: 0 })?.kind === 'error'],
  ['no error hint', () => errorCarry({ ...ctx, typed: 'now add the settings page', error: E1, hasPaste: false, streak: 0 }) === null],
  ['retry hint', () => retryLine({ ...ctx, typed: 'still not working', streak: 2, busy: false, hasPaste: false })?.kind === 'retry'],
]
export function selfTest(): string[] {
  return CASES.filter(([, ok]) => { try { return !ok() } catch { return true } }).map(([name]) => name)
}
