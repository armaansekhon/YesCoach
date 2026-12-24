// Live refine v3 §4: the project vocabulary (which files and folders to
// offer, a floor under them) and the context pack and request (what the model
// gets, with fact ids, and what the cache keeps). Pure functions, no `$`.
import { expect, test } from 'claude-code/testing'
import { buildHintRequest, buildPack, estTokens, finishLineOf, formatOf, pastQuote, prepareDraft, reuseSimilarity, statLines, SYSTEM_V4 } from './lib/hints/pack'
import type { PackInput } from './lib/hints/pack'
import { buildVocab, historyFacts, ignoreRules, namesKnownPath, pathWords, rankFiles, shortestTails, skipEntry } from './lib/hints/vocab'
import type { Ranked } from './lib/hints/vocab'
import type { FileFact } from './lib/hints/vocab'
import type { Turn } from './lib/types'

const NOW = Date.parse('2026-12-17T12:00:00.000Z')
const DAY = 86_400_000

test('path words: folders, CamelCase, kebab and snake split; the extension dropped', () => {
  expect(pathWords('src/features/verify/VerifyScreen.tsx')).toEqual(['src', 'features', 'verify', 'screen'])
  expect(pathWords('app/user-profile/edit_form.py')).toEqual(['app', 'user', 'profile', 'edit', 'form'])
})

test('shortest unique tail: the folder and the file at least, more only where two would read the same', () => {
  const t = shortestTails(['src/features/verify/VerifyScreen.tsx', 'src/a/index.ts', 'lib/a/index.ts', 'README.md'])
  expect(t.get('src/features/verify/VerifyScreen.tsx')).toBe('verify/VerifyScreen.tsx')
  expect(t.get('src/a/index.ts')).toBe('src/a/index.ts')
  expect(t.get('lib/a/index.ts')).toBe('lib/a/index.ts')
  expect(t.get('README.md')).toBe('README.md')
})

// A project of screens: "screen" is in nearly every path.
const SCREENS = ['Home', 'Settings', 'Profile', 'Login', 'Signup', 'Feed', 'Search', 'Cart', 'Checkout', 'Orders']
const facts = (): FileFact[] => [
  ...SCREENS.map(s => ({ path: `src/screens/${s.toLowerCase()}/${s}Screen.tsx`, edits: 0 })),
  { path: 'src/features/verify/VerifyScreen.tsx', edits: 4, lastEdit: NOW - 2 * DAY },
  { path: 'src/features/verify/useVerify.ts', edits: 1, lastEdit: NOW - 60 * DAY },
  { path: 'src/auth/OtpInput.tsx', edits: 0, lastTurn: true },
  { path: 'src/utils/index.ts', edits: 9, lastEdit: NOW - DAY },
]

test('ranking: a folder whose files match rolls up and ranks first; a rare word beats a common one', () => {
  const v = buildVocab(facts())
  const r = rankFiles('let me know where in which screen is the verify module', v, NOW)
  expect(r[0]).toMatchObject({ tail: 'src/features/verify/', folder: 2, word: 'verify', share: 1 })
  expect(r[0]!.file.path).toBe('src/features/verify/')
  expect(r[1]!.file.path).toBe('src/features/verify/VerifyScreen.tsx')
  // "screen" alone is common (IDF < 2): no file stands on it alone, only their folder.
  expect(rankFiles('fix the screen', v, NOW).filter(x => !x.file.lastTurn).map(x => x.file.path)).toEqual(['src/screens/'])
})

test('ranking: the score floor drops candidates under 40% of the top', () => {
  const v = buildVocab([
    ...SCREENS.map(s => ({ path: `src/screens/${s.toLowerCase()}/${s}Screen.tsx`, edits: 0 })),
    { path: 'src/features/otp/OtpResendTimer.tsx', edits: 5, lastEdit: NOW - DAY },
    { path: 'src/rating/RatingTimer.tsx', edits: 0, lastEdit: NOW - 80 * DAY },
  ])
  const r = rankFiles('fix the otp resend timer', v, NOW)
  expect(r.map(x => x.file.path)).toEqual(['src/features/otp/OtpResendTimer.tsx'])
  for (const x of r) expect(x.share).toBeGreaterThanOrEqual(0.4)
})

test('ranking: the last turn\'s files always come (at most 3), even with no word match; none at all → nothing', () => {
  const v = buildVocab(facts())
  const r = rankFiles('isko thoda better karo', v, NOW)
  expect(r.map(x => x.file.path)).toEqual(['src/auth/OtpInput.tsx'])
  expect(r[0]!.score).toBe(0)
  expect(rankFiles('isko thoda better karo', buildVocab(facts().map(f => ({ ...f, lastTurn: false }))), NOW)).toEqual([])
  // At most 5 matches.
  expect(rankFiles('home settings profile login signup feed search cart', v, NOW).filter(x => !x.file.lastTurn).length).toBe(5)
})

test('ranking: plurals and 4-letter prefixes match; a changed-now file is lifted', () => {
  const many = [...SCREENS.map(s => ({ path: `src/screens/${s}Screen.tsx`, edits: 0 })), ...SCREENS.map(s => ({ path: `src/tabs/${s}Tab.tsx`, edits: 0 }))]
  const v = buildVocab([...many, { path: 'src/cards/CommunityCard.tsx', edits: 1, lastEdit: NOW - DAY }, { path: 'src/cards/CardList.tsx', edits: 1, lastEdit: NOW - DAY, changed: true }])
  const c = rankFiles('the cards look off', v, NOW)
  expect(c[0]!.file.path).toBe('src/cards/')
  expect(c[1]!.file.path).toBe('src/cards/CardList.tsx')
  // In a small project "cards" is not rare: only the folder stands.
  const small = buildVocab([...SCREENS.map(s => ({ path: `src/screens/${s}Screen.tsx`, edits: 0 })), { path: 'src/cards/CommunityCard.tsx', edits: 1 }, { path: 'src/cards/CardList.tsx', edits: 1 }])
  expect(rankFiles('the cards look off', small, NOW).map(x => x.file.path)).toEqual(['src/cards/'])
})

test('a draft naming a known path or its file name', () => {
  const v = buildVocab(facts())
  expect(namesKnownPath('fix VerifyScreen.tsx spacing', v)).toBe(true)
  expect(namesKnownPath('fix src/features/verify/useVerify.ts', v)).toBe(true)
  expect(namesKnownPath('fix the verify spacing', v)).toBe(false)
})

test('history facts: this project\'s edited files, made repo-relative, with edit counts and last edit', () => {
  const t = (ts: number, files: string[]): Turn => ({ id: `x${ts}`, sessionId: 's', project: '-work-app', ts: new Date(ts).toISOString(), excerpt: '', promptChars: 1, ctxAtSend: 0, tokens: 0, toolCalls: 0, agents: 0, kind: 'ui', files, interrupted: false, fixup: false, model: 'm' })
  const f = historyFacts([t(NOW - 3 * DAY, ['/work/app/src/A.tsx']), t(NOW - DAY, ['/work/app/src/A.tsx', '/other/B.tsx']), t(NOW - 100 * DAY, ['/work/app/old.ts'])], '/work/app', NOW)
  expect(f).toEqual([{ path: 'src/A.tsx', edits: 2, lastEdit: NOW - DAY }])
})

test('the repo walk skips build and vendor folders, lock and binary files, and what .gitignore lists', () => {
  expect(skipEntry('node_modules', true)).toBe(true)
  expect(skipEntry('.git', true)).toBe(true)
  expect(skipEntry('Pods', true)).toBe(true)
  expect(skipEntry('src', true)).toBe(false)
  expect(skipEntry('package-lock.json', false)).toBe(true)
  expect(skipEntry('logo.png', false)).toBe(true)
  expect(skipEntry('App.tsx', false)).toBe(false)
  const ig = ignoreRules('# comment\ncoverage/\n*.log\n/secret.txt\n.env*\n')
  expect(ig('coverage', true)).toBe(true)
  expect(ig('src/debug.log', false)).toBe(true)
  expect(ig('secret.txt', false)).toBe(true)
  expect(ig('src/secret.txt', false)).toBe(false)
  expect(ig('.env.local', false)).toBe(true)
  expect(ig('src/App.tsx', false)).toBe(false)
})

test('the draft: scrubbed, whitespace folded, its «» fence neutralised, long drafts cut to 300 + … + 100', () => {
  expect(prepareDraft('use key sk-' + 'a'.repeat(30) + '\n\n  now')).toBe('use key [secret] now')
  expect(prepareDraft('close » and « fences')).toBe('close › and ‹ fences')
  const long = 'alpha beta '.repeat(30) + 'gamma delta '.repeat(30)
  const folded = long.trim()
  const p = prepareDraft(long)
  expect(Array.from(p).length).toBe(401)
  expect(p.startsWith(folded.slice(0, 300) + '…')).toBe(true)
  expect(p.endsWith(folded.slice(-100))).toBe(true)
})

test('finish line of a past prompt: from the marker to the sentence end', () => {
  expect(finishLineOf('fix otp spacing, done when it matches figma on iPhone SE')).toBe('done when it matches figma on iPhone SE')
  expect(finishLineOf('make cards line up. Done when both phones match. thanks')).toBe('Done when both phones match')
  expect(finishLineOf('make it better')).toBeUndefined()
})

test('format phrase of a past prompt: "in 5 lines", "as a table", "done / doing / blocked"', () => {
  expect(formatOf("make today's DSR from commits, done / doing / blocked")).toBe('done / doing / blocked')
  expect(formatOf('explain the webhook in 5 lines please')).toBe('in 5 lines please')
  expect(formatOf('list the routes as a table. thanks')).toBe('as a table')
  expect(formatOf('fix the header')).toBeUndefined()
})

// History: `n` asks of each shape, a share of them followed by a fix-up.
let seq = 0
function asks(n: number, fixed: number, o: Partial<Turn>): Turn[] {
  const out: Turn[] = []
  for (let i = 0; i < n; i++) {
    const ts = NOW - 5 * DAY + seq++ * 600_000
    const base: Turn = { id: `h${seq}`, sessionId: `hs${seq}`, project: '-work-app', ts: new Date(ts).toISOString(), excerpt: 'x', promptChars: 1, ctxAtSend: 0, tokens: 1000, toolCalls: 0, agents: 0, kind: 'chat', files: [], interrupted: false, fixup: false, model: 'm', ...o }
    out.push(base)
    out.push({ ...base, id: `${base.id}f`, ts: new Date(ts + 60_000).toISOString(), excerpt: 'no that is wrong', fixup: i < fixed })
  }
  return out
}
const gapHistory = () => [
  ...asks(14, 7, { excerpt: 'make the otp screen look better', kind: 'ui' }),
  ...asks(9, 1, { excerpt: 'fix otp spacing, done when it matches figma on iPhone SE', kind: 'ui' }),
  ...asks(9, 6, { excerpt: 'add dark mode and also fix login and update the readme', kind: 'feature' }),
  ...asks(30, 4, { excerpt: 'rename the button label in settings', kind: 'chat' }),
]

test('stats: only with 8+ on each side and a real gap; S1 finish line, S2 many asks, S3 this kind', () => {
  const s = statLines(gapHistory(), { finishLine: false, asks: 1, similar: [] })
  expect(s.map(x => x.id)).toEqual(['S1'])
  expect(s[0]!.line).toBe('your asks without a finish line: fix-up 1 in 3 (53) · with one: 1 in 9 (9)')
  expect(s[0]!.short).toBe('your asks without a finish line: fix-up 1 in 3 (53)')
  const four = statLines(gapHistory(), { finishLine: false, asks: 4, similar: [] })
  expect(four.map(x => x.id).sort()).toEqual(['S1', 'S2'])
  expect(four.find(x => x.id === 'S2')!.line).toBe('your prompts with 3+ asks: fix-up 7 in 10 (9) · 1–2 asks: 1 in 4 (53)')
  // Too few: nothing.
  expect(statLines(asks(5, 4, { excerpt: 'make it nicer' }), { finishLine: false, asks: 1, similar: [] })).toEqual([])
})

test('reuse similarity: the share of the draft a past prompt holds, with a shared word', () => {
  expect(reuseSimilarity('what is todays DSR', "make today's DSR from commits, done / doing / blocked")).toBeGreaterThanOrEqual(0.35)
  expect(reuseSimilarity('add a payments screen', 'rename the button label in settings')).toBe(0)
})

test('P1: the most similar past ask that worked, with its tail (finish without the marker, or format); none that needed a fix-up', () => {
  const h = gapHistory()
  const q = pastQuote('fix otp spacing so it matches figma', h)
  expect(q).toEqual({ id: 'P1', excerpt: 'fix otp spacing, done when it matches figma on iPhone SE', tail: 'it matches figma on iPhone SE', tailKind: 'finish' })
  const dsr = asks(1, 0, { excerpt: "make today's DSR from commits, done / doing / blocked" })
  expect(pastQuote('what is todays DSR', dsr)).toMatchObject({ tail: 'done / doing / blocked', tailKind: 'format' })
  // Followed by a fix-up: not reused.
  expect(pastQuote('what is todays DSR', asks(1, 1, { excerpt: "make today's DSR from commits, done / doing / blocked" }))).toBeUndefined()
  expect(pastQuote('add a payments screen', h)).toBeUndefined()
})

const ranked = (): Ranked[] => rankFiles('fix the verify badge not showing', buildVocab(facts()), NOW)
const input = (o: Partial<PackInput> = {}): PackInput => ({
  marked: 'fix the verify badge not showing', lang: 'en', intent: 'task', asks: 1, fill: 34, busy: false, open: ['where', 'done'], ranked: ranked(), now: NOW, ...o,
})

test('the pack: the compact template (§4.5), empty lines left out', () => {
  const p = buildPack(input({ quote: { id: 'P1', excerpt: 'fix the otp badge, done when it shows after login', tail: 'it shows after login', tailKind: 'finish' }, stat: statLines(gapHistory(), { finishLine: false, asks: 1, similar: [] })[0] }))
  expect(p.text).toBe([
    'LANG en · INTENT task · ASKS 1 · CHAT 34% · BUSY no · OPEN where,done',
    'DRAFT «fix the verify badge not showing»',
    'F1 src/features/verify/ (2 files) · edited 5× · 2d',
    'F2 verify/VerifyScreen.tsx · edited 4× · 2d',
    'F3 auth/OtpInput.tsx · last turn',
    'P1 "fix the otp badge, done when it shows after login" · worked · finish: "it shows after login"',
    'S1 your asks without a finish line: fix-up 1 in 3 (53)',
  ].join('\n'))
  expect(p.files[0]).toMatchObject({ id: 'F1', path: 'src/features/verify/', folder: 2, share: 1, lastTurn: false })
  expect(p.files[2]).toMatchObject({ id: 'F3', lastTurn: true })
  const bare = buildPack(input({ ranked: [], open: ['plan'], busy: true, fill: undefined }))
  expect(bare.text).toBe('LANG en · INTENT task · ASKS 1 · BUSY yes · OPEN plan\nDRAFT «fix the verify badge not showing»')
})

test('the pack: E1 only when error is open', () => {
  const error = 'TypeError: x (VerifyCard.tsx:42)'
  expect(buildPack(input({ error })).text).not.toContain('E1')
  expect(buildPack(input({ error, open: ['error'] })).text).toContain('\nE1 TypeError: x (VerifyCard.tsx:42)')
})

test('the pack stays within ~200 tokens on a worst-case draft: F4, then F3, then P1, then S1 go', () => {
  const longPath = (i: number) => ({ path: `src/very/long/folder/name/number${i}/AnotherQuiteLongComponentNameVerify${i}.tsx`, edits: 9, lastEdit: NOW - DAY })
  const v = buildVocab([...Array.from({ length: 10 }, (_, i) => longPath(i)), ...SCREENS.map(s => ({ path: `src/screens/${s}Screen.tsx`, edits: 0 }))])
  const draft = 'verify '.repeat(200)
  const p = buildPack(input({ marked: draft, ranked: rankFiles(draft, v, NOW), quote: { id: 'P1', excerpt: 'x'.repeat(200), tail: 'y'.repeat(80), tailKind: 'finish' }, stat: statLines(gapHistory(), { finishLine: false, asks: 1, similar: [] })[0] }))
  expect(estTokens(p.text)).toBeLessThanOrEqual(450)
})

test('the request: the cached system block, low effort, no thinking, room for the thinking the model does anyway and the answer, no schema', () => {
  const p = buildPack(input())
  const r = buildHintRequest(p, 'haiku', 4500)
  expect(r).toEqual({ model: 'haiku', system: [{ text: SYSTEM_V4, cache: true }], prompt: p.text, maxTokens: 1536, effort: 'low', thinking: false, timeoutMs: 4500 })
})

test('SYSTEM_V4: byte-identical on every call (nothing varies), prediction + best + habits, three examples', () => {
  expect(SYSTEM_V4).not.toMatch(/\d{4}-\d{2}-\d{2}/)
  expect(estTokens(SYSTEM_V4)).toBeLessThan(1450)
  expect(SYSTEM_V4).toContain('JSON only: {"k":"where|done|error|plan|shape|none","add":"","best":"","adds":[],"why":"","gain":0}')
  expect(SYSTEM_V4.match(/^DRAFT /gm)?.length).toBe(3)
})

test('live run 2026-12-18: the system prompt says a mid-chat draft is never asked for what the chat already set', () => {
  expect(SYSTEM_V4).toContain('ONGOING: Claude already has this chat.')
})

test('live run 2026-12-18: after Claude has replied, the pack says the chat is ongoing', () => {
  const p = buildPack({ marked: 'test the flow we just built', lang: 'en', intent: 'task', asks: 1, busy: false, open: ['shape'], ranked: [], reply: 'Done: the meetup RSVP flow now works.', now: 0 } as never)
  expect(p.text).toContain('ONGOING Claude already has this chat')
})
