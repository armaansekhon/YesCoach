// Hint audit 2026-12-18: replays of drafts the author really types, through
// the whole live-hints wiring (normal profile, as shipped), each with an
// imperfect Haiku answer. What a person should see: a useful suggestion for
// a draft that lacks something, nothing for one that is fine, never the same
// hint twice on screen, never a hint left over from an old draft.
import { expect, test } from 'claude-code/testing'
import type { EngineInterface, ModelCompleteResult, PromptEditInput } from 'claude-code'
import { configureHints, hintEdit, hintSubmit, primeHints, resetHints } from './ui/hints'
import { bestBlock } from './lib/hints/teach'
import type { Pack } from './lib/hints/pack'
import { validateBest } from './lib/hints/validate'

const NOW = Date.parse('2026-12-18T10:00:00.000Z')
const USAGE = { input_tokens: 300, output_tokens: 700, cache_read_input_tokens: 1200, cache_creation_input_tokens: 0 }
type A = { k?: string; add?: string; best?: string; adds?: string[]; why?: string; gain?: number }
const answer = (a: A): ModelCompleteResult => ({
  isAnswered: true,
  text: JSON.stringify({ k: a.k ?? 'shape', add: a.add ?? '', best: a.best ?? '', adds: a.adds ?? [], why: a.why ?? 'saves a follow-up', gain: a.gain ?? 2 }),
  usage: USAGE,
})
const TITLE = '✦ Suggested prompt'
const SETTINGS = { style: 'complete' as const, liveHints: true, aiHints: true, hintModel: 'haiku', dailyCalls: 150, trigger: '??', profile: 'normal' as const }

type Model = (draft: string) => ModelCompleteResult | Promise<ModelCompleteResult>

function world(o: { planUsed?: number; files?: string[]; gone?: string[]; store?: Record<string, unknown>; replies?: boolean } = {}) {
  resetHints()
  configureHints(SETTINGS)
  let now = NOW
  const timers: { at: number; fn: () => void; off: boolean }[] = []
  const store = new Map<string, unknown>(Object.entries({ hintConsent5: 'yes', hintFirstOnAt: NOW - 30 * 86_400_000, ...o.store }))
  const box = { text: '', cursor: 0 }
  const logs: string[] = []
  const prompts: string[] = []
  // What is on screen: the last paint, plus what the last edit answered.
  let painted = ''
  let edited = ''
  let model: Model = () => answer({ k: 'none' })
  const files = o.files ?? []
  const list = (dir: string) => {
    const rel = dir === '/w' ? '' : dir.slice(3)
    const seen = new Map<string, 'dir' | 'file'>()
    for (const f of files) {
      if (rel && !f.startsWith(`${rel}/`)) continue
      const rest = rel ? f.slice(rel.length + 1) : f
      const [head, ...more] = rest.split('/')
      seen.set(head!, more.length ? 'dir' : 'file')
    }
    return [...seen].map(([name, kind]) => ({ name, kind }))
  }
  const $ = {
    ui: { log: (text: string) => { logs.push(text) }, ask: async () => 'Yes, send drafts' },
    store: { get: async (k: string) => store.get(k), set: async (k: string, v: unknown) => { store.set(k, JSON.parse(JSON.stringify(v))) } },
    state: { get: async () => ({ value: undefined, version: 0 }), set: async () => ({ isSet: true, version: 1 }) },
    clock: {
      now: async () => now,
      after: (ms: number, fn: () => void) => {
        const t = { at: now + ms, fn, off: false }
        timers.push(t)
        return { cancel: () => { t.off = true } }
      },
    },
    session: {
      id: async () => 's1',
      cwd: async () => '/w',
      info: async () => ({ dataRules: [], isScreenReader: false, isWorkspaceRemote: false, state: { status: 'idle' } }),
      usage: async () => ({ context: { percent: 10, breakdown: { isPersistedOffBox: false } }, rateLimits: o.planUsed === undefined ? [] : [{ kind: 'five_hour', percentUsed: o.planUsed }] }),
      messages: async () => (o.replies ? [{ role: 'assistant', text: 'Done.', toolUses: [] }] : []),
    },
    prompt: {
      read: async () => ({ ...box }),
      paint: async (p: { decorations?: { virtualText?: string }[] }) => {
        painted = (p.decorations ?? []).map(d => d.virtualText ?? '').join('')
        return { isPainted: true }
      },
      fill: async () => ({ isFilled: true }),
    },
    fs: { exists: async (p: string) => !(o.gone ?? []).some(g => p.endsWith(g)), read: async () => '', list: async (d: string) => list(d) },
    vcs: { status: async () => ({ changes: [] }) },
    model: {
      complete: async (req: { prompt?: string }) => {
        prompts.push(req.prompt ?? '')
        const draft = /DRAFT «([^»]*)»/.exec(req.prompt ?? '')?.[1] ?? ''
        return model(draft)
      },
    },
  } as unknown as EngineInterface
  const flush = async () => { for (let i = 0; i < 400; i++) await Promise.resolve() }
  const screen = () => [painted, edited].filter(Boolean).join('\n')
  return {
    $, store, box, logs, prompts, screen,
    model(fn: Model) { model = fn },
    async prime() { await primeHints($, '/w'); await flush() },
    async type(input: string) {
      const before = box.text
      box.text = before + input
      box.cursor = box.text.length
      const e = { text: before, cursor: before.length, start: before.length, end: before.length, inputText: input, origin: { kind: 'key' } } as unknown as PromptEditInput
      const deco = await hintEdit($, e, { text: box.text, cursor: box.cursor })
      edited = deco.map(d => d.virtualText ?? '').join('')
      await flush()
    },
    // Backspace `n` characters (all of them by default).
    async back(n = box.text.length) {
      const before = box.text
      box.text = before.slice(0, Math.max(0, before.length - n))
      box.cursor = box.text.length
      const e = { text: before, cursor: before.length, start: box.text.length, end: before.length, inputText: '', origin: { kind: 'key' } } as unknown as PromptEditInput
      const deco = await hintEdit($, e, { text: box.text, cursor: box.cursor })
      edited = deco.map(d => d.virtualText ?? '').join('')
      await flush()
    },
    async pause(ms = 12_000) {
      now += ms
      for (const t of timers.filter(x => !x.off && x.at <= now)) {
        t.off = true
        t.fn()
      }
      await flush()
    },
    async send() {
      await hintSubmit($, box.text)
      box.text = ''
      box.cursor = 0
      edited = ''
      await flush()
    },
    later(ms: number) { now += ms },
  }
}
type W = ReturnType<typeof world>

// What a person sees, by kind.
const best = (s: string) => s.includes(TITLE)
const line = (s: string) => s.includes('→ add')
const something = (s: string) => /[◆✦]/.test(s)
// Never twice on screen: one title, one ◆ line at most.
const once = (s: string) => (s.split(TITLE).length - 1) <= 1 && (s.split('◆').length - 1) <= 1

// On a miss, the hint log is the message (what happened, step by step).
function see(w: W, ok: boolean) {
  if (!ok) throw new Error(`not as expected:\n${w.logs.map(l => l.replace('yescoach:hint ', '')).join('\n')}\nSCREEN ${JSON.stringify(w.screen())}`)
}

// Type a draft in chunks, with a short mid-sentence pause between (shorter
// than the 800 ms pause, as a person who is still thinking).
async function typeIn(w: W, chunks: string[]) {
  for (const [i, c] of chunks.entries()) {
    await w.type(c)
    if (i < chunks.length - 1) await w.pause(300)
  }
  await w.pause()
}

test('R1 question: a best version with a wrong "done when" and a 10-word why gets its best version, never the generic line', async () => {
  const w = world()
  w.model(() => answer({ add: ' — check the KB and list each one with its status', best: 'What backend tasks are left to do? Check the KB and list each one with its status. Done when every open task is listed.', adds: ['source', 'format'], why: 'so nothing is made up and you get every task', gain: 2 }))
  await typeIn(w, ['what are the backend', ' tasks left to do ?'])
  see(w, best(w.screen()))
  expect(w.screen()).toContain('Check the KB and list each one')
  expect(w.screen()).not.toContain('Done when')
  expect(once(w.screen())).toBe(true)
})

test('R2 DSR: capitalised list items (Done, In progress, Blockers) are not invented names', async () => {
  const w = world()
  w.model(() => answer({ add: ' for the team, as bullets: Done, In progress, Blockers', best: 'Create a short brief DSR for today for the team, as bullets: Done, In progress, Blockers. Take the facts from today\'s git commits.', adds: ['audience', 'format', 'source'], gain: 2 }))
  await typeIn(w, ['create a short brief', ' DSR for today'])
  see(w, best(w.screen()))
})

test('R3 "fix this issue": the ask line (what is "this"?), not silence', async () => {
  const w = world()
  await typeIn(w, ['fix this issue'])
  expect(w.screen()).toContain('"this" = ?')
})

test('R4 "in this module fix the entire flow": asks what "this" is', async () => {
  const w = world()
  await typeIn(w, ['in this module', ' fix the entire flow'])
  see(w, something(w.screen()))
})

test('R5 debug: a best version that adds steps and expected vs actual (gain 2) is shown; a 16-word line is cut, not dropped', async () => {
  const w = world()
  w.model(() => answer({ k: 'shape', add: ' — when I tap it nothing happens, it should open the home screen right away', best: 'The login button is not working on Android after the last update. When I tap it nothing happens; it should open the home screen. Paste the exact error if there is one.', adds: ['repro', 'expected'], gain: 2 }))
  await typeIn(w, ['the login button is not working', ' on android after the last update'])
  see(w, best(w.screen()))
})

test('R6 Hinglish: "login page pe error aa raha hai isko theek karo" — the page is named, so no "isko = ?"; the best version shows', async () => {
  const w = world()
  w.model(() => answer({ k: 'shape', add: ' — kya error aata hai woh bhi paste karta hoon', best: 'Login page pe error aa raha hai, isko theek karo. Exact error neeche paste kiya hai; theek hone ke baad login page bina error ke khulna chahiye.', adds: ['error', 'expected'], why: 'Claude asli error dekhega', gain: 2 }))
  await typeIn(w, ['login page pe error', ' aa raha hai isko theek karo'])
  expect(w.screen()).not.toContain('= ?')
  see(w, something(w.screen()))
})

test('R7 ui: a gain-2 best version with a finish line and platforms is shown', async () => {
  const w = world()
  w.model(() => answer({ k: 'done', add: ' — done when tapping it signs out and shows the login screen', best: 'Add a logout button to the settings screen. Done when tapping it signs out and returns to the login screen on iOS and Android.', adds: ['done', 'platform'], gain: 2 }))
  await typeIn(w, ['add a logout button', ' to the settings screen'])
  see(w, best(w.screen()))
})

test('R8 ops: "deploy the backend to staging" gets the safety step', async () => {
  const w = world()
  w.model(() => answer({ k: 'shape', add: ' — show me the commands first and wait for my ok', best: 'Deploy the backend to staging. Show me the commands first and wait for my ok. Done when the health check passes on staging.', adds: ['safety', 'done'], gain: 3 }))
  await typeIn(w, ['deploy the backend to staging'])
  see(w, best(w.screen()) || line(w.screen()))
})

test('R9 review: focus and format added', async () => {
  const w = world()
  w.model(() => answer({ k: 'shape', add: ' — focus on bugs and security, list issues by file', best: 'Review my changes in the payments module. Focus on bugs and security, and list each issue by file with a one-line fix.', adds: ['focus', 'format'], gain: 2 }))
  await typeIn(w, ['review my changes', ' in the payments module'])
  see(w, best(w.screen()))
})

test('R10 data: source and output added', async () => {
  const w = world()
  w.model(() => answer({ k: 'shape', add: ' — from the users table, one number per day', best: 'How many users signed up last week? Use the users table and give one number per day as a table.', adds: ['source', 'output'], gain: 2 }))
  await typeIn(w, ['how many users signed up', ' last week'])
  see(w, best(w.screen()))
})

test('R11 a fine code draft (file and finish line) shows nothing', async () => {
  const w = world()
  await typeIn(w, ['fix the crash in @src/app/Login.tsx when tapping submit,', ' done when submit opens home'])
  expect(w.screen()).toBe('')
  expect(w.prompts.length).toBe(0)
})

test('R12 a fine question the model calls fine shows nothing', async () => {
  const w = world()
  w.model(() => answer({ k: 'none' }))
  await typeIn(w, ['explain in detail how the cache works', ' in the hints pipeline, as a table from the code'])
  expect(w.screen()).toBe('')
})

test('R13 writing: a message to the client gets length and tone', async () => {
  const w = world()
  w.model(() => answer({ k: 'shape', add: ', short and polite, with the new date', best: 'Write a short, polite message to the client about the delay: say sorry, give the reason in one line, and the new date.', adds: ['length', 'tone'], gain: 2 }))
  await typeIn(w, ['write a message to the client', ' about the delay'])
  see(w, best(w.screen()))
})

test('R14 planning: "2-3 options" (the example the model is given) is not a typed fact', async () => {
  const w = world()
  w.model(() => answer({ k: 'plan', add: ' — give 2-3 options with trade-offs', best: 'How should we structure the notifications service? Give 2-3 options with trade-offs, then recommend one.', adds: ['options'], gain: 2 }))
  await typeIn(w, ['how should we structure', ' the notifications service'])
  see(w, best(w.screen()) || line(w.screen()))
})

test('R15 erase and retype: the old hint is gone, the new draft gets its own', async () => {
  const w = world()
  w.model(d => (d.startsWith('add a logout')
    ? answer({ k: 'done', add: ' — done when tapping it signs out', best: 'Add a logout button to the settings screen. Done when tapping it signs out on iOS and Android.', adds: ['done', 'platform'], gain: 3 })
    : answer({ k: 'shape', add: ' — overview first, from the code', best: 'What does the session refresh do? Give an overview from the code, in 5 lines.', adds: ['depth', 'source'], gain: 2 })))
  await typeIn(w, ['add a logout button', ' to the settings screen'])
  see(w, something(w.screen()))
  await w.back()
  expect(w.screen()).toBe('')
  await typeIn(w, ['what does the session', ' refresh do'])
  expect(w.screen()).not.toContain('logout')
  see(w, best(w.screen()))
})

test('R16 send with the hint standing, twice: the next new drafts are never silent', async () => {
  const w = world()
  w.model(d => answer({ k: 'shape', add: ' — check the KB, list each one', best: `${d.replace(/\?$/, '').trim()}? Check the KB and list each one in one line.`, adds: ['source', 'format'], gain: 2 }))
  for (const q of ['what are the backend tasks left', 'what are the open bugs in billing', 'which screens still use the old header']) {
    await typeIn(w, [q])
    see(w, something(w.screen()))
    await w.send()
    w.later(60_000)
  }
})

test('R17 typing on past a hint mid-sentence: the longer draft gets a hint again', async () => {
  const w = world()
  w.model(d => answer({ k: 'done', add: ' — done when it follows the system setting', best: `${d.charAt(0).toUpperCase()}${d.slice(1)}. Done when it follows the system setting on iOS and Android.`, adds: ['done', 'platform'], gain: 3 }))
  await w.type('add dark mode to the')
  // Stopped after "the": still writing, so the longer pause.
  await w.pause(4100)
  see(w, something(w.screen()))
  await w.type(' settings screen please')
  await w.pause()
  see(w, something(w.screen()))
  expect(w.screen()).not.toContain('to the.')
})

test('R18 Hinglish DSR', async () => {
  const w = world()
  w.model(() => answer({ k: 'shape', add: ' — team ke liye, bullets mein: done, in progress, blockers', best: 'Aaj ka DSR short mein bana do, team ke liye, bullets mein: done, in progress, blockers. Git commits se facts lo.', adds: ['audience', 'format', 'source'], why: 'seedha bhejne layak', gain: 2 }))
  await typeIn(w, ['aaj ka dsr bana do', ' short mein'])
  see(w, best(w.screen()))
})

test('R19 a code draft with a real file slot (gain 3) gets the file in its best version', async () => {
  const w = world({ files: ['src/features/verify/VerifyBadge.tsx', 'src/app/App.tsx', 'README.md'] })
  await w.prime()
  w.model(() => answer({ k: 'where', add: ' in {F1}, done when it updates right after a rating', best: 'Fix the verify badge in {F1}: it does not update after rating. Done when it updates right after a rating on iOS and Android.', adds: ['where', 'done', 'platform'], gain: 3 }))
  await typeIn(w, ['fix the verify badge', ' not updating after rating'])
  see(w, best(w.screen()))
  expect(w.screen()).toContain('VerifyBadge.tsx')
})

test('R20 a best version with one invented file in an extra sentence: that sentence is cut, the rest shows', async () => {
  const w = world()
  w.model(() => answer({ k: 'done', add: ' — done when a bad email shows an error under the field', best: 'Fix the signup form validation. Check SignupForm.tsx first. Done when a bad email shows an error under the field on iOS and Android.', adds: ['done', 'platform'], gain: 3 }))
  await typeIn(w, ['fix the signup form', ' validation'])
  see(w, best(w.screen()))
  expect(w.screen()).not.toContain('SignupForm.tsx')
})

test('R21 an addition with no leading space is repaired (a space), not dropped', async () => {
  const w = world()
  w.model(() => answer({ k: 'done', add: 'done when the list loads in under a second', best: '', gain: 2 }))
  await typeIn(w, ['speed up the orders list', ' on the home page'])
  see(w, line(w.screen()))
})

test('R22 a question the model kinds as "plan" (not open) still gets its line', async () => {
  const w = world()
  w.model(() => answer({ k: 'plan', add: ' — give an overview first, then the details', best: '', gain: 2 }))
  await typeIn(w, ['how does the payment retry', ' logic work'])
  see(w, something(w.screen()))
})

test('R23 a slash in plain words ("KB/git", "and/or") and a past quote\'s words are not invented facts', async () => {
  const w = world()
  w.model(() => answer({ k: 'shape', add: ' — check KB/git, list each with status', best: 'Which backend tasks are still open? Check the KB/git history and list each one with its owner and status, as a short list.', adds: ['source', 'format'], gain: 2 }))
  await typeIn(w, ['which backend tasks are still open', ' for this sprint'])
  see(w, best(w.screen()))
})

test('R24 plan window 90% used: no call, the plain checklist line says why', async () => {
  const w = world({ planUsed: 90 })
  await typeIn(w, ['what are the open PRs', ' on the repo'])
  expect(w.prompts.length).toBe(0)
  expect(w.screen()).toContain('AI hints paused')
  expect(w.screen()).toContain('where to look')
})

test('R25 150 calls used today: no call, the free line still shows', async () => {
  const w = world({ store: { hintDay: { day: '2026-12-18', calls: 150, tokens: 1000 } } })
  await typeIn(w, ['create a short brief', ' DSR for today'])
  expect(w.prompts.length).toBe(0)
  see(w, something(w.screen()))
})

test('R26 a timed-out call leaves the free line', async () => {
  const w = world()
  w.model(() => ({ isAnswered: false, reason: 'timeout' }) as unknown as ModelCompleteResult)
  await typeIn(w, ['what changed in the auth flow', ' since last week'])
  see(w, something(w.screen()))
})

test('R27 a go-ahead in a running chat shows nothing', async () => {
  const w = world({ replies: true })
  await typeIn(w, ['fix this issue'])
  await w.send()
  await typeIn(w, ['ok continue'])
  expect(w.screen()).toBe('')
})

test('R28 after a send, nothing from the sent draft stays on screen', async () => {
  const w = world()
  w.model(() => answer({ k: 'shape', add: ' — from the code, in 5 lines', best: 'How does the cache work? Explain from the code, in 5 lines.', adds: ['source', 'shape'], gain: 2 }))
  await typeIn(w, ['how does the cache work', ' here'])
  see(w, something(w.screen()))
  await w.send()
  expect(w.screen()).toBe('')
})

test('R29 eight questions in a row, each sent with its hint standing: every new one still gets help (a kind goes quiet only after 5 no\'s, and the free line stands in)', async () => {
  const w = world()
  w.model(d => answer({ k: 'shape', add: ' — list each in one line', best: `${d.replace(/\?$/, '').trim()}? Check the code and list each one in one line.`, adds: ['source', 'format'], gain: 2 }))
  const topics = ['billing', 'auth', 'search', 'upload', 'chat', 'profile', 'settings', 'feed']
  let silent = 0
  for (const t of topics) {
    await typeIn(w, [`what are the open bugs in ${t}`])
    if (!something(w.screen())) silent++
    await w.send()
    w.later(60_000)
  }
  expect(silent).toBe(0)
})

test('R30 a question with a weak file (gain 2) and a best version: the best block, not the generic line', async () => {
  const w = world({ files: ['docs/backend-tasks.md', 'src/api/tasks.ts', 'src/app/App.tsx'] })
  await w.prime()
  w.model(() => answer({ k: 'where', add: ' — see {F1}', best: 'What backend tasks are left to do in the api? Start from {F1}. Check the KB and list each one with its status.', adds: ['source', 'format'], gain: 2 }))
  await typeIn(w, ['what backend tasks are left', ' to do in the api'])
  see(w, best(w.screen()))
})

test('R31 "how do we make the hints faster for long chats" is a question, not a code change: its line is a question\'s', async () => {
  const w = world({ planUsed: 95 })
  await typeIn(w, ['how do we make the hints', ' faster for long chats'])
  expect(w.screen()).not.toContain('what "done" looks like')
  see(w, something(w.screen()))
})

test('R32 after two suggested prompts sent past, the next new draft still gets its suggested prompt — not the generic line', async () => {
  const w = world()
  w.model(d => answer({ k: 'shape', add: ` — list each with its status (${d.split(' ').pop()})`, best: `${d.charAt(0).toUpperCase()}${d.slice(1)}? Check the KB and list each one with its status.`, adds: ['source', 'format'], gain: 2 }))
  for (const q of ['what are the open bugs in billing', 'what are the open bugs in search', 'what are the open bugs in upload']) {
    await typeIn(w, [q])
    see(w, best(w.screen()))
    await w.send()
    w.later(60_000)
  }
})

test('R33 (live run 2026-12-18) no comparison group as shipped: 40 drafts in a row, none held back', async () => {
  const w = world()
  w.model(d => answer({ k: 'done', add: ` — done when the total updates for item ${d.split(' ').pop()}`, best: '', gain: 2 }))
  for (let i = 0; i < 40; i++) {
    const mark = w.logs.length
    await typeIn(w, [`update the cart total after removing item ${i}`])
    expect(w.logs.slice(mark).some(l => l.includes('held back: done'))).toBe(false)
    await w.back()
    w.later(60_000)
  }
})

test('R34 (live log 3da60fc4): a question\'s best version that uses the pack\'s own facts (a past line, a file it names) is not "typed facts"', () => {
  const pack = {
    text: '', draft: '', lossy: false, lang: 'en', intent: 'question', asks: 1, open: ['shape'],
    files: [{ id: 'F1', path: 'docs/backend-tasks.md', tail: 'docs/backend-tasks.md', why: '', share: 0.5, lastTurn: false }],
    quote: { id: 'P1', excerpt: 'list tasks', tail: 'as a table: task / owner / status, top 10', tailKind: 'format' },
  } as unknown as Pack
  const ctx = { draft: 'what are the backend tasks left to do now', lang: 'en' as const, pack, gain: 2, existing: new Set(['F1']), muted: { kinds: new Set<string>(), pairs: new Set<string>(), wordFile: new Set<string>() }, taskType: 'question' as const }
  // The past line's words (a slash, a number) and plain "KB/git" are grounded.
  expect(validateBest('What backend tasks are left to do now? Check the KB/git history and answer as a table: task / owner / status, top 10.', ctx)).toMatchObject({ ok: expect.stringContaining('top 10') })
  // A weak file typed out goes into its slot and that sentence is cut; the rest stands.
  expect(validateBest('What backend tasks are left to do now? Read docs/backend-tasks.md first. List each one with its status.', ctx)).toEqual({ ok: 'What backend tasks are left to do now? List each one with its status.', cut: ['B-weak-file'] })
})

test('R35 the "Added" row reads as plain words', () => {
  const b = bestBlock({ best: 'What is left? Check the KB and list each one.', adds: ['source', 'format', 'depth'], lesson: null, ghost: false, width: 100 })!
  expect(b).toContain('Added  where to look · the format · how deep')
  expect(b).not.toContain('Added  source')
})

// ---- Live run 2026-12-18 (later): the author's real run-on drafts, typed in
// bursts with mid-sentence pauses long enough to start a call each time.
async function bursty(w: W, chunks: string[]) {
  // Breaths between the bursts, then a real stop at the end.
  for (const [i, c] of chunks.entries()) {
    await w.type(c)
    await w.pause(i < chunks.length - 1 ? 1500 : undefined)
  }
}
const SUB = ['ok so we need to integrate', ' the subscription in the app', ' but first we need to check the kb', ' as well also we need research', ' about it first how we are going', ' to impliment it']
const SUB_BEST = 'Before we integrate subscriptions in the app: check the KB for what is already decided, then research 2-3 ways to implement it with trade-offs. Do not write code yet.'

test('R40 the run-on subscription draft, typed in six bursts: the finished draft gets a suggested prompt, not "it" = ? or the generic line', async () => {
  const w = world({ replies: true })
  w.model(d => answer({ k: 'shape', add: ' — 2-3 options with trade-offs, no code yet', best: d.length > 150 ? SUB_BEST : '', adds: ['options', 'constraints'], gain: 2 }))
  await bursty(w, SUB)
  see(w, best(w.screen()))
  expect(w.screen()).toContain('research a few ways')
  expect(w.screen()).not.toContain('= ?')
})

test('R41 the payment research draft in bursts: planning, never asked for a file', async () => {
  const w = world({ replies: true })
  w.model(d => answer({ k: 'shape', best: d.length > 100 ? 'Research how we can integrate the payment process in the app: give 2-3 options with trade-offs and what each needs. No code yet.' : '', adds: ['options'], gain: 2 }))
  await bursty(w, ['ok so now we need to impliment', ' the payemnt integration first', ' we need to do the reaseach', ' how we can integrate the payemwnt process in the app'])
  see(w, best(w.screen()))
  expect(w.screen()).not.toContain('file or screen')
})

test('R42 (live log 88a0d249) the pack offers only files that exist here, so a good best version is never dropped as B-file', async () => {
  const w = world({ replies: true, files: ['docs/subscription-plan.md', 'src/app.ts'], gone: ['docs/subscription-plan.md'] })
  await w.prime()
  let offered = false
  w.model(() => answer({ k: 'shape', best: 'Research the subscription plan properly before we implement it. Give 2–3 options with trade-offs. First show a short plan and wait for my ok.', adds: ['options'], gain: 2 }))
  await bursty(w, ['we need to impllimen', 't the subscription plan and but first', ' we need to reasearch about it properly'])
  offered = w.prompts.some(p => p.includes('subscription-plan.md'))
  expect(offered).toBe(false)
  see(w, best(w.screen()))
})

test('R43 natural pauses: stopping mid-phrase ("… and", "… we need to") waits longer before asking; a finished thought is asked at once', async () => {
  const w = world({ replies: true })
  w.model(() => answer({ k: 'shape', best: '', gain: 2 }))
  await w.type('we need to implement the subscription plan and')
  await w.pause(2500)
  expect(w.prompts.length).toBe(0)
  await w.pause(1600)
  expect(w.prompts.length).toBe(1)
})

// ---- Hint study 2026-12-18: the cases real run-on drafts hit, known up front.
test('R44 (live log 9940d0a2) one weak file in a good suggested prompt is cut at its clause — for the best version and the ending — never the whole answer', async () => {
  const w = world({ replies: true, files: ['src/checkout/CheckoutScreen.tsx', 'src/plans/PlanCard.tsx', 'src/hooks/useFirstRun.ts'] })
  await w.prime()
  w.model(() => answer({
    k: 'plan', add: ', using {F2} as reference; list 2–3 options with trade-offs', gain: 2, adds: ['options', 'constraints'],
    best: 'We have to implement the checkout and plans flow, but research it well first, using {F2} as reference. Give 2–3 options with trade-offs and the limits they hit. Show a short plan and wait for my ok before coding.',
  }))
  await bursty(w, ['we have to implemnt the checkout and plans flow', ' but should reserch it well first'])
  see(w, best(w.screen()))
  expect(w.screen().replace(/\s+/g, ' ')).toContain('research it well first. Give a few options')
  expect(w.screen()).not.toContain('{F')
  expect(w.screen()).not.toContain('for a better result')
})

test('R45 a venting bug report with typos, typed in bursts mid-chat: its suggested prompt shows (no "lost intent", no "lost not")', async () => {
  const w = world({ replies: true })
  w.model(d => answer({ k: 'shape', best: d.includes('android') ? 'On Android, the OTP sheet goes under the keyboard when I tap a field. Expected: the sheet stays above the keyboard.' : '', adds: ['platform', 'expected'], gain: 2 }))
  await bursty(w, ['there is a problem that needs a fast fix', ' the otp sheet goes under the keyboard', ' i ddid not expect such silly bugs on android'])
  see(w, best(w.screen()))
  expect(w.screen()).not.toContain('for a better result')
})

test('R46 "… ok tomerge into develop ?" — a glued word is still the draft\'s own action; the question gets its suggested prompt', async () => {
  const w = world({ replies: true })
  w.model(() => answer({ k: 'shape', best: 'Is the cache branch ok to merge into develop? Give a short answer: yes or no, and the main risks.', adds: ['format'], gain: 2 }))
  await bursty(w, ['is the cache branch', ' ok tomerge into develop ?'])
  see(w, best(w.screen()))
})

test('R47 "dont we have a light haptic for …" asks for one: the suggested prompt is no lost "not"', async () => {
  const w = world({ replies: true })
  w.model(() => answer({ k: 'plan', best: 'Add a light haptic for likes: tap, double tap and long press. Show a short plan first and wait for my ok.', adds: ['plan'], gain: 2 }))
  await bursty(w, ['dont we have a light haptic for likes', ' like tap , double tap , long press'])
  see(w, best(w.screen()))
})

test('R48 "ok so tell me as per hte readme whats …" is a question (not a follow-up), and its rewrite keeps the ask', async () => {
  const w = world({ replies: true })
  w.model(() => answer({ k: 'shape', best: 'Explain from the readme the difference between quick and full sync, in short bullets.', adds: ['source', 'format'], gain: 2 }))
  await bursty(w, ['ok so tell me as per hte readme', ' whats the difference between quick and full sync'])
  see(w, best(w.screen()))
  expect(w.prompts.at(-1)).toContain('INTENT question')
})

test('R49 mid-chat "can we make it feel smoother …": a polite ask is a task, "it" is the chat\'s — no file is sent or asked for', async () => {
  const w = world({ replies: true, files: ['src/scroll/ScrollList.tsx', 'src/scroll/ScrollSync.tsx', 'src/anim/bounce.ts'] })
  await w.prime()
  await w.type('run the app on the simulator')
  await w.send()
  w.model(() => answer({ k: 'shape', best: 'Make it feel smoother: a gentle bounce, kept in step with the scroll. Check iOS and Android.', adds: ['platform'], gain: 2 }))
  await bursty(w, ['can we make it feel smoother', ' like a gentle bounce and keep it in step with the scroll'])
  expect(w.prompts.at(-1)).toContain('INTENT task')
  expect(w.prompts.at(-1)).not.toMatch(/\nF1 /)
  expect(w.screen()).not.toContain('file or screen')
  expect(w.screen()).not.toContain('= ?')
})

test('R50 writing on past a suggested prompt: a pause a word later shows nothing (no generic line mid-sentence); the finished draft gets its own', async () => {
  const w = world({ replies: true })
  w.model(d => answer({ k: 'shape', best: d.split(' ').length > 14 ? 'Plan the checkout and plans flow first: research how others do it, give 2–3 options with trade-offs. Show a short plan and wait for my ok.' : 'Plan the checkout flow: give 2–3 options with trade-offs and what each needs.', adds: ['options'], gain: 2 }))
  await bursty(w, ['ok so we need to plan the checkout flow'])
  see(w, best(w.screen()))
  await w.type(' and')
  await w.pause(2300)
  see(w, !something(w.screen()))
  await bursty(w, [' the plans flow but first research how others do it properly'])
  see(w, best(w.screen()))
  expect(w.screen()).toContain('research how others do it')
})

test('R51 a code draft whose suggested prompt adds one real thing (a short plan first) and whose ending is held back: the suggested prompt, not the generic line', async () => {
  const w = world({ replies: true })
  w.model(() => answer({ k: 'where', add: ' in {F7}', best: 'Implement option B yourself, no subagents needed, and do it quickly. First show a short plan and wait for my ok.', adds: ['plan'], gain: 2 }))
  await bursty(w, ['option b is fine implmnt it', ' no subagents just do it yourself quickly'])
  see(w, best(w.screen()))
  expect(w.screen()).not.toContain('for a better result')
})

// ---- 2026-12-24: the author's report: hints ran many times while still typing, and long prompts got nothing.
test('R60 a draft typed in six bursts asks the model once, at the end, never in between', async () => {
  const w = world({ replies: true })
  w.model(() => answer({ k: 'shape', best: SUB_BEST, adds: ['options'], gain: 2 }))
  for (const c of SUB.slice(0, -1)) {
    await w.type(c)
    await w.pause(1500)
    expect(w.prompts.length).toBe(0)
    expect(w.screen()).toBe('')
  }
  await w.type(SUB.at(-1)!)
  await w.pause()
  expect(w.prompts.length).toBe(1)
  expect(best(w.screen())).toBe(true)
})

test('R61 typing on past a hint makes the next wait longer', async () => {
  const w = world({ replies: true })
  w.model(() => answer({ k: 'shape', best: SUB_BEST, adds: ['options'], gain: 2 }))
  await w.type(SUB.slice(0, 3).join(''))
  await w.pause(2100)
  expect(w.prompts.length).toBe(1)
  await w.type(' and the team wants to know how much work it takes for both phones')
  await w.pause(2100)
  expect(w.prompts.length).toBe(1)
  await w.pause(2000)
  expect(w.prompts.length).toBe(2)
})

test('R62 a prompt over 400 characters: no model call, one line pointing to ??, once', async () => {
  const w = world({ replies: true })
  // Typed, not one big edit (that is a paste).
  for (let i = 0; i < 8; i++) await w.type(`${i ? ' ' : ''}the date is lost when the user goes back and the price stays old`)
  await w.pause()
  expect(w.prompts.length).toBe(0)
  expect(w.screen()).toContain('end it with ??')
  await w.type(' and one more thing about the coupon field on the summary')
  await w.pause()
  expect(w.prompts.length).toBe(0)
  expect(w.screen()).not.toContain('end it with ??')
})

test('R63 (Desktop run) an empty heading and "the platforms I use" are cut from a suggested prompt', async () => {
  const w = world()
  w.model(() => answer({ k: 'error', best: 'Fix the login box that is not showing. Steps to reproduce. Expected: the box shows on load. Check the platforms I use.', adds: ['expected'], gain: 3 }))
  await w.type('fix the login box that is not showing')
  await w.pause()
  const text = w.screen().replace(/\s+/g, ' ')
  expect(text).toContain('Expected: the box shows on load.')
  expect(text).not.toContain('Steps to reproduce.')
  expect(text).not.toContain('platforms I use')
})
