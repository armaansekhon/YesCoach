import { expect, test } from 'claude-code/testing'
import { MIN_N } from './lib/stats'
import { buildRequest, clipWords, isReviewRequest, outcomeOf, outcomeText, parseReview, shortLines, similarPast, wrapWords, parseLong, safeExtra, safeBetter } from './lib/review'
import { similarity } from './lib/turns'
import type { Turn } from './lib/types'

// Synthetic turns only.
let seq = 0
const mk = (o: Partial<Turn> = {}): Turn => {
  const i = seq++
  return {
    id: `r${i}`, sessionId: `rs${i}`, project: 'p', ts: new Date(Date.parse('2026-01-01T00:00:00Z') + i * 60_000).toISOString(),
    excerpt: '', promptChars: 10, ctxAtSend: 1000, tokens: 100, toolCalls: 0, agents: 0, kind: 'ui',
    files: [], interrupted: false, fixup: false, model: 'm', ...o,
  }
}
// A turn and, when `fix`, a fix-up right after it in the same chat.
const task = (excerpt: string, tokens: number, fix: boolean): Turn[] => {
  const t = mk({ excerpt, tokens })
  if (!fix) return [t]
  return [t, mk({ sessionId: t.sessionId, ts: new Date(Date.parse(t.ts) + 30_000).toISOString(), excerpt: 'no, put it back', fixup: true })]
}

// isReviewRequest

test('isReviewRequest: trigger at the end → draft without it', () => {
  expect(isReviewRequest('fix the cards??', '??')).toBe('fix the cards')
})
test('isReviewRequest: trigger inside the prompt → null', () => {
  expect(isReviewRequest('what does a ?? b do', '??')).toBe(null)
})
test('isReviewRequest: trigger alone → null', () => {
  expect(isReviewRequest('??', '??')).toBe(null)
  expect(isReviewRequest('   ??  ', '??')).toBe(null)
})
test('isReviewRequest: Hindi draft, trailing spaces', () => {
  expect(isReviewRequest('इस बटन को ठीक करो ??  ', '??')).toBe('इस बटन को ठीक करो')
})
test('isReviewRequest: Hinglish draft', () => {
  expect(isReviewRequest('community screen ke cards theek karo??', '??')).toBe('community screen ke cards theek karo')
})
test('isReviewRequest: no trigger → null; other trigger works', () => {
  expect(isReviewRequest('fix the cards', '??')).toBe(null)
  expect(isReviewRequest('fix the cards?', '??')).toBe(null)
  expect(isReviewRequest('fix the cards !check', '!check')).toBe('fix the cards')
  expect(isReviewRequest('fix the cards??', '')).toBe(null)
})

// similarPast

const DRAFT = 'fix the cards on the community screen'
const hist = (): Turn[] => [
  mk({ excerpt: 'fix the cards on the community screen please' }),
  mk({ excerpt: 'fix the cards on the profile screen' }),
  mk({ excerpt: 'fix the community screen cards layout' }),
  mk({ excerpt: 'fix the cards on the community page' }),
  mk({ excerpt: 'fix the cards' }),
  mk({ excerpt: 'commit the settings work on a new branch' }),
  mk({ excerpt: 'explain how the token refresh works' }),
]

test('similarPast: at most 3, ordered by score, none below 0.2', () => {
  const h = hist()
  const got = similarPast(DRAFT, h)
  expect(got.length).toBe(3)
  const scores = got.map(t => similarity(DRAFT, t.excerpt))
  for (let i = 1; i < scores.length; i++) expect(scores[i - 1]! >= scores[i]!).toBe(true)
  for (const s of scores) expect(s >= 0.2).toBe(true)
  // The top 3 are the best 3 of all.
  const best = h.map(t => similarity(DRAFT, t.excerpt)).sort((a, b) => b - a).slice(0, 3)
  expect(scores).toEqual(best)
})
test('similarPast: k and nothing similar', () => {
  const h = hist()
  expect(similarPast(DRAFT, h, 1).length).toBe(1)
  const all = similarPast(DRAFT, h, Infinity)
  expect(all.length).toBe(h.filter(t => similarity(DRAFT, t.excerpt) >= 0.2).length)
  expect(similarPast('मौसम कैसा है', h).length).toBe(0)
  expect(similarPast(DRAFT, []).length).toBe(0)
})
test('similarPast: Hindi draft finds Hindi past', () => {
  const h = [mk({ excerpt: 'इस बटन को ठीक करो, मोबाइल पर' }), mk({ excerpt: 'fix the cards' })]
  const got = similarPast('इस बटन को ठीक करो', h)
  expect(got.length).toBe(1)
  expect(got[0]!.excerpt).toBe('इस बटन को ठीक करो, मोबाइल पर')
})

// outcomeOf

test('outcomeOf: fewer than MIN_N → undefined (new user: no numbers)', () => {
  const h = Array.from({ length: MIN_N - 1 }, () => task('fix the cards', 100, false)).flat()
  expect(outcomeOf(h.filter(t => !t.fixup), h)).toBe(undefined)
  expect(outcomeOf([], h)).toBe(undefined)
})
test('outcomeOf: 10 turns → n, fix-ups per prompt, median tokens', () => {
  const h: Turn[] = []
  for (let i = 0; i < 10; i++) h.push(...task('fix the cards', (i + 1) * 1000, i < 4))
  const sim = h.filter(t => !t.fixup)
  const o = outcomeOf(sim, h)!
  expect(o.n).toBe(10)
  expect(o.fixupsPerPrompt).toBe(0.4)
  expect(o.medianTokens).toBe(5500)
  // "Went OK": the ones not followed by a fix-up; 6 < MIN_N → no line.
  expect(outcomeOf(sim.slice(4), h)).toBe(undefined)
})
test('outcomeOf: the median after cache, where every turn kept one', () => {
  const h: Turn[] = []
  for (let i = 0; i < 10; i++) h.push(...task('fix the cards', (i + 1) * 1000, false))
  const kept = h.map(t => ({ ...t, afterCache: t.tokens / 10 }))
  expect(outcomeOf(kept, kept)!.medianAfterCache).toBe(550)
  // One stored before it was kept: no after-cache median, the tokens alone.
  expect(outcomeOf([{ ...kept[0]!, afterCache: undefined }, ...kept.slice(1)], kept)!.medianAfterCache).toBeUndefined()
})
test('outcomeOf: went-OK subset with n ≥ MIN_N has no fix-ups', () => {
  const h: Turn[] = []
  for (let i = 0; i < 12; i++) h.push(...task('fix the cards', 1000, i < 2))
  const ok = h.filter(t => !t.fixup).slice(2)
  const o = outcomeOf(ok, h)!
  expect(o.n).toBe(10)
  expect(o.fixupsPerPrompt).toBe(0)
})

// buildRequest

test('buildRequest: draft + up to 3 examples, language rule, short excerpts', () => {
  const long = 'x'.repeat(400)
  const ex = [
    ...task('fix the cards on the community screen please', 4_100_000, true),
    mk({ excerpt: 'fix the community screen cards layout', tokens: 900_000 }),
    mk({ excerpt: long }),
    mk({ excerpt: 'fix the cards on the community page' }),
  ]
  const examples = [ex[0]!, ex[2]!, ex[3]!, ex[4]!]
  const r = buildRequest(DRAFT, examples, ex)
  expect(typeof r.model).toBe('string')
  expect(r.maxTokens).toBe(1536)
  const sys = r.system as string
  const user = r.prompt as string
  expect(sys.includes('same language as the draft')).toBe(true)
  expect(sys.includes('"good"') && sys.includes('"add"') && sys.includes('"better"')).toBe(true)
  expect(user.includes(DRAFT)).toBe(true)
  const lines = user.split('\n').filter(l => l.includes(' → '))
  expect(lines.length).toBe(3)
  expect(lines[0]!.includes('fix-up after: yes')).toBe(true)
  expect(lines[0]!.includes('4.1M tokens')).toBe(true)
  expect(lines[1]!.includes('fix-up after: no')).toBe(true)
  for (const l of lines) {
    const quoted = /^"(.*)" → /u.exec(l)![1]!
    expect(Array.from(quoted).length <= 160).toBe(true)
  }
  expect(user.includes('fix the cards on the community page')).toBe(false)
})
test('buildRequest: no examples, Hindi draft, scrubbed excerpts', () => {
  const r = buildRequest('इस बटन को ठीक करो', [], [])
  expect((r.prompt as string).includes('इस बटन को ठीक करो')).toBe(true)
  expect((r.prompt as string).includes(' → ')).toBe(false)
  const secret = 'sk-ant-' + 'a'.repeat(50)
  const t = mk({ excerpt: `use key ${secret} here` })
  const r2 = buildRequest(DRAFT, [t], [t])
  expect((r2.prompt as string).includes(secret)).toBe(false)
})
test('buildRequest: model is configurable', () => {
  expect(buildRequest(DRAFT, [], [], 'haiku').model).toBe('haiku')
})

// parseReview

test('parseReview: fenced JSON → Review', () => {
  const text = '```json\n{"good":"clear goal","add":"which phones","better":"Fix the CommunityCard layout only."}\n```'
  expect(parseReview(text)).toEqual({ good: 'clear goal', add: 'which phones', better: 'Fix the CommunityCard layout only.' })
})
test('parseReview: bare JSON, surrounding whitespace', () => {
  expect(parseReview('  {"good":"a","add":"b","better":"c"}  ')).toEqual({ good: 'a', add: 'b', better: 'c' })
})
test('parseReview: missing / empty / long / non-string fields → null', () => {
  expect(parseReview('{"good":"x"}')).toBe(null)
  expect(parseReview('{"good":"","add":"b","better":"c"}')).toBe(null)
  expect(parseReview('{"good":"  ","add":"b","better":"c"}')).toBe(null)
  expect(parseReview(JSON.stringify({ good: 'a', add: 'b', better: 'c'.repeat(1601) }))).toBe(null)
  expect(parseReview('{"good":1,"add":"b","better":"c"}')).toBe(null)
  expect(parseReview('not json')).toBe(null)
  expect(parseReview('[]')).toBe(null)
  expect(parseReview('null')).toBe(null)
  expect(parseReview('')).toBe(null)
})
test('parseReview: Devanagari fields → Review', () => {
  const r = { good: 'लक्ष्य साफ़ है', add: 'कौन से फ़ोन', better: 'सिर्फ़ CommunityCard का layout ठीक करो। iOS और Android दोनों पर देखो।' }
  expect(parseReview('```json\n' + JSON.stringify(r) + '\n```')).toEqual(r)
  // The limit counts characters, not bytes.
  const long = { ...r, better: 'क'.repeat(1200) }
  expect(parseReview(JSON.stringify(long))).toEqual(long)
})

// The band's short fields: Good and Add one line each, Better three short lines.

test('the side call is asked for Good and Add of 12 words at most, Better of 7 short lines', () => {
  const sys = buildRequest(DRAFT, [], []).system as string
  expect(sys).toContain('"good": what the draft already does well, one line of at most 12 words')
  expect(sys).toContain('as a habit for next time')
  expect(sys).toContain('the 2 to 4 lines that turn it into a strong prompt')
  expect(sys).toContain('At most 8 lines')
})
test('clipWords: at most 12 words, cut at a word with …; short text and spacing as they are', () => {
  expect(clipWords('Clear question: you want to know what changed.')).toBe('Clear question: you want to know what changed.')
  expect(clipWords('Say which update you mean, and how short the answer should be, and by when please'))
    .toBe('Say which update you mean, and how short the answer should be…')
  expect(clipWords('two\nlines  here')).toBe('two lines here')
  // Hindi: words are cut whole, never inside a letter.
  const hi = 'साफ़ सवाल है कि आप जानना चाहते हैं क्या बदला है और कब तक बदलेगा'
  expect(clipWords(hi)).toBe('साफ़ सवाल है कि आप जानना चाहते हैं क्या बदला है और…')
  // One very long run with no spaces is cut at 80 characters.
  expect(Array.from(clipWords('क'.repeat(120))).length).toBe(81)
})
test('parseReview keeps Good and Add to one short line and Better to 7 lines', () => {
  const long = 'one two three four five six seven eight nine ten eleven twelve thirteen fourteen'
  const r = parseReview(JSON.stringify({ good: long, add: 'which part', better: 'a\nb\n\nc\nd' }))!
  expect(r.good).toBe('one two three four five six seven eight nine ten eleven twelve…')
  expect(r.add).toBe('which part')
  expect(r.better).toBe('a\nb\nc\nd')
})
test('shortLines: blank lines go; a line past the limit joins the last so nothing is lost', () => {
  expect(shortLines('a\n\nb')).toBe('a\nb')
  expect(shortLines('a\nb\nc\nd\ne', 3)).toBe('a\nb\nc d e')
})
test('wrapWords: at word boundaries in code points; a word wider than the room stands alone', () => {
  expect(wrapWords('What is the update on the task you mean?', 16)).toEqual(['What is the', 'update on the', 'task you mean?'])
  expect(wrapWords('short', 16)).toEqual(['short'])
  expect(wrapWords('a verylongwordindeed b', 8)).toEqual(['a', 'verylongwordindeed', 'b'])
  expect(wrapWords('सिर्फ़ CommunityCard का layout ठीक करो', 14)).toEqual(['सिर्फ़', 'CommunityCard', 'का layout ठीक', 'करो'])
})
test('outcomeText: your similar prompts in one line; Went OK only when it differs enough', () => {
  const yours = { n: 27, fixupsPerPrompt: 1 / 14, medianTokens: 482_000 }
  expect(outcomeText(yours, { n: 25, fixupsPerPrompt: 0, medianTokens: 470_000 })).toEqual([
    'Your 27 similar prompts: 1 in 14 needed a fix-up · usually 482k tokens',
  ])
  // Its median 25% or more away, or its count 20% or more smaller: shown.
  expect(outcomeText(yours, { n: 25, fixupsPerPrompt: 0, medianTokens: 300_000 })[1]).toBe('Went OK: 25 of those 27 · usually 300k tokens')
  expect(outcomeText(yours, { n: 21, fixupsPerPrompt: 0, medianTokens: 470_000 })).toHaveLength(2)
  expect(outcomeText(yours, { n: 22, fixupsPerPrompt: 0, medianTokens: 470_000 })).toHaveLength(1)
  expect(outcomeText({ ...yours, fixupsPerPrompt: 0 })).toEqual(['Your 27 similar prompts: none needed a fix-up · usually 482k tokens'])
  expect(outcomeText(undefined)).toEqual([])
})
// The same count as the score line: after cache (≈) where caching made a
// real difference; else the one number.
test('outcomeText: usually ≈ the after-cache tokens, as the score says them', () => {
  const yours = { n: 27, fixupsPerPrompt: 1 / 14, medianTokens: 9_000_000, medianAfterCache: 67_000 }
  expect(outcomeText(yours, { n: 20, fixupsPerPrompt: 0, medianTokens: 4_000_000, medianAfterCache: 40_000 })).toEqual([
    'Your 27 similar prompts: 1 in 14 needed a fix-up · usually ≈67k tokens',
    'Went OK: 20 of those 27 · usually ≈40k tokens',
  ])
  expect(outcomeText({ ...yours, medianAfterCache: 8_500_000 })).toEqual(['Your 27 similar prompts: 1 in 14 needed a fix-up · usually 9M tokens'])
})

test('Plan 2e: ?? knows the task type: a DSR is told what writing needs, never a done-when', () => {
  const r = buildRequest('create a short brief DSR', [], [])
  expect(r.prompt).toContain('Task type: writing · usually needed, missing here: format, audience, source, tone')
  expect(buildRequest('the login crashes after otp', [], []).prompt).toContain('Task type: debug')
})

// 2026-12-24: a long draft is really rewritten, and never loses a detail.
const LONG = `ok so the booking flow is bad, when the user picks a date and goes back the date is lost. also the price on the summary screen does not update when guests change. ${'it is very annoying for people. '.repeat(8)} dont change the payment api and check src/booking/Summary.tsx on android 14`
const GOOD = 'Fix the booking flow:\n1. Keep the picked date when the user goes back.\n2. Update the price on the summary screen when guests change (src/booking/Summary.tsx).\n\nDo not change the payment API.\nDone when both work on Android 14.'
const reply = (better: string, extra = 'Done when both work.') => JSON.stringify({ good: 'clear', add: 'steps', better, extra })
test('a long draft asks for a full rewrite with room; a very long one is read at both ends', () => {
  const r = buildRequest(LONG, [], [])
  expect(r.system as string).toContain('keep every ask')
  expect(r.maxTokens!).toBeGreaterThan(LONG.length)
  const log = buildRequest(`why does this fail\n${'x'.repeat(50_000)}\nTHE END`, [], []).prompt as string
  expect(log.length).toBeLessThan(9_000)
  expect(log).toContain('why does this fail')
  expect(log).toContain('THE END')
})
test('a long rewrite that keeps everything is used, its lines whole', () => {
  expect(parseLong(reply(GOOD), LONG)).toMatchObject({ better: GOOD, kept: 'rewrite' })
})
test('a long rewrite that loses a limit, a file or a number gives way to their own words with the lines under them', () => {
  for (const [bad, why] of [[GOOD.replace('Do not change the payment API.\n', ''), 'dont change'], [GOOD.replace(' (src/booking/Summary.tsx)', ''), 'summary.tsx'], [GOOD.replace(' 14', ''), '14']] as const) {
    const r = parseLong(reply(bad), LONG)!
    expect(r).toMatchObject({ kept: 'extra', better: `${LONG}\n\nDone when both work.` })
    expect(r.why).toContain(why)
  }
  expect(parseLong(reply(`${GOOD}\nThen push it.`), LONG)!.why).toContain('push')
  // A value taken out before the call never comes back masked.
  expect(parseLong(reply(`${GOOD} Use [secret].`), LONG)!.kept).toBe('extra')
  expect(parseLong(reply('', ''), LONG)).toMatchObject({ kept: 'none', better: '' })
})
test('a long rewrite may count its items, move a field, and say a limit again; doing what the draft forbids is refused', () => {
  const draft = `${LONG} and dont push anything. the coupon field should come before the button`
  const ok = `${GOOD.replace('Fix the booking flow:', 'Fix 2 state/price bugs in the booking flow, and move the coupon field before the button:')}\nDo not push anything.`
  expect(parseLong(reply(ok), draft)).toMatchObject({ kept: 'rewrite', better: ok })
  expect(parseLong(reply(`${ok}\nPush it when done.`), draft)!.kept).toBe('extra')
  expect(parseLong(reply(`${ok}\nSee src/coupon.`), draft)!.kept).toBe('extra')
  expect(safeExtra('Which phone is it?\nDone when it works.', draft)).toBe('Done when it works.')
})
test('a huge draft (a pasted log): a clear request on top, the whole message under it', () => {
  const huge = `the build fails, find out why\n${'log line ok\n'.repeat(900)}`
  expect(parseLong(reply('Find out why the build fails, from the log below.'), huge)).toMatchObject({ kept: 'top', better: `Find out why the build fails, from the log below.\n\n---\n\n${huge}` })
  // A line with a number of its own goes; the rest stands.
  expect(parseLong(reply('Find out why the build fails.\nAll 4321 modules are fine.'), huge)!.better).toBe(`Find out why the build fails.\n\n---\n\n${huge}`)
})
test('safeExtra: an unsafe line goes, the rest stands', () => {
  expect(safeExtra('Done when the price updates at once.\nThen push it.\n/clear', 'fix the price')).toBe('Done when the price updates at once.')
})

test('safeBetter: one bad line goes, the rest stands; a rewrite that lost the ask gives way to the draft with the good lines', () => {
  const d = 'fix the login badge that is not showing'
  expect(safeBetter('Fix the login badge that is not showing.\nExpected: it shows on [screen].\nDone when it shows after login.', d)).toEqual({ text: 'Fix the login badge that is not showing.\nDone when it shows after login.' })
  const limit = 'fix the login badge and dont touch the payment api'
  expect(safeBetter('Fix the login badge.\nDone when it shows after login.', limit)).toEqual({ text: `${limit}\nDone when it shows after login.`, kept: 'extra' })
  expect(safeBetter('Push it.', d)).toBe(null)
})

test('a long rewrite may put their own word in backticks or after a slash, and point at its own list; a new one is still refused', () => {
  const draft = `${'the start and the tour feel the same and i cant read them, make each one do its own job please. '.repeat(5)}dont make any other command`
  const ok = (better: string) => parseLong(JSON.stringify({ good: 'g', add: 'a', better, extra: '' }), draft)
  const good = 'Goal: give the start and the tour their own jobs.\n1. `start` and /tour feel the same and I can\'t read them; make each do its own job please.\n2. Do not make any other command.\nFor 1, tell me first.'
  expect(ok(good)?.kept).toBe('rewrite')
  expect(ok(good.replace('/tour feel', '/deploy-all and the tour feel'))?.kept).not.toBe('rewrite')
  expect(ok(good.replace('`start`', '`src/start.ts` and start'))?.kept).not.toBe('rewrite')
})
