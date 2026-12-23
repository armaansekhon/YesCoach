// 5a: the story script built from FACTS by code — what the page shows when the
// person picks the simple version, when the model fails, and, line by line,
// where a model line fails its checks. The model is asked to rewrite these
// lines in the coach's voice, keeping the shape (lib/start-script).
// Voice: fun but strict, plain words, one line per beat (≤ 15 words; Hinglish
// ≤ 18), every number from FACTS. Hinglish is written fresh, not translated.
import type { StartFacts } from './start-facts'
import type { Card, Lang, Lesson, Lock, Script } from './start-script'

const n = (v: number): string => v.toLocaleString('en')
// 480000 → 480k, 41234567 → 41.2M, 950 → 950.
export const short = (v: number): string =>
  v >= 1_000_000 ? `${(Math.round(v / 100_000) / 10).toString()}M` : v >= 10_000 ? `${Math.round(v / 1000)}k` : n(v)

const ex = (f: StartFacts, kind: string) => f.examples.find(e => e.kind === kind)
const T = (lang: Lang, en: string, hi: string): string => (lang === 'en' ? en : hi)

// A lesson or a card is shown only when the person's own numbers back it.
const filesHelp = (f: StartFacts) => !!f.file_refs && f.file_refs.reask_without_pct >= f.file_refs.reask_with_pct + 2
const clearCheaper = (f: StartFacts) => !!f.task_cost && f.task_cost.vague >= 1.2 * f.task_cost.clear
const multiCosts = (f: StartFacts) => !!f.multi_ask && f.multi_ask.followups >= 0.5 && f.multi_ask.followups >= 1.3 * f.multi_ask.followups_single

function cards(f: StartFacts, lang: Lang): { cards: Card[]; beats: string[] } {
  const cards: Card[] = []
  const beats: string[] = []
  if (f.file_refs && filesHelp(f)) {
    cards.push({ kind: 'file_refs', tag: T(lang, 'Good', 'Achha'), line: T(lang, 'needed asking again — when you named the file', 'dobara poochna pada — jab file ka naam diya') })
    beats.push(T(lang, `You name the file, Claude gets it right. Only **${f.file_refs.reask_with_pct}%** asked again. Keep this!`, `File ka naam diya, Claude ne seedha sahi kiya. Sirf **${f.file_refs.reask_with_pct}%** dobara. Yahi karte raho!`))
  } else if (f.used.length) {
    cards.push({ kind: 'used', tag: T(lang, 'Good', 'Achha'), line: T(lang, 'Claude Code tools you already use', 'Claude Code tools jo tum already use karte ho') })
    beats.push(T(lang, `You already use **${f.used[0]}**. Good. Keep going.`, `Tum **${f.used[0]}** use karte ho. Badhiya. Aise hi chalo.`))
  }
  if (f.longest_chat && f.longest_chat.messages >= 50) {
    cards.push({ kind: 'longest_chat', tag: 'Problem', line: T(lang, 'messages in one chat', 'messages ek hi chat mein') })
    beats.push(T(lang, `**${n(f.longest_chat.messages)}** messages in one chat! Even I got tired. Stop doing this.`, `Bhai, **${n(f.longest_chat.messages)}** messages ek hi chat mein? Claude bhi thak gaya hoga. Bas karo.`))
  }
  if (f.short_in_long && f.short_in_long.count >= 5) {
    cards.push({ kind: 'short_in_long', tag: 'Problem', line: T(lang, 'tiny replies in a huge chat', 'chhote replies, badi chat mein') })
    beats.push(T(lang, `Two words from you. Claude read the whole chat. **${n(f.short_in_long.count)}** times. Poor Claude.`, `Tumne do words likhe. Claude ne poori chat phir padhi. **${n(f.short_in_long.count)}** baar. Bechara Claude.`))
  }
  if (cards.length < 3 && f.multi_ask && multiCosts(f)) {
    cards.push({ kind: 'multi_ask', tag: 'Problem', line: T(lang, 'messages with many jobs at once', 'messages jisme kai kaam ek saath') })
    beats.push(T(lang, `**${n(f.multi_ask.count)}** messages asked for many things at once. Too much.`, `**${n(f.multi_ask.count)}** messages mein kai kaam ek saath. Bahut zyada hai, bhai.`))
  }
  return { cards, beats }
}

const LOCKS: { id: Lock['id']; name: string }[] = [
  { id: 'clear', name: '/clear' }, { id: 'plan', name: 'plan mode' }, { id: 'loop', name: '/loop and /schedule' },
  { id: 'subagents', name: 'subagents' }, { id: 'worktrees', name: 'worktrees' },
]

function locks(f: StartFacts, lang: Lang): { locks: Lock[]; beats: string[] } {
  const out: Lock[] = []
  const beats: string[] = []
  for (const { id, name } of LOCKS) {
    if (out.length >= 3 || !f.never.includes(name)) continue
    if (id === 'clear') {
      out.push({ id, what: T(lang, 'fresh start for a new job', 'naye kaam ke liye fresh start'), why: T(lang, 'never used', 'kabhi nahi') })
      beats.push(T(lang, '**/clear**: never. Not one time. This one we fix first.', '**/clear**: kabhi nahi. Ek baar bhi nahi. Pehle yahi theek karenge.'))
    } else if (id === 'plan') {
      const big = f.big_changes_no_plan
      out.push({ id, what: T(lang, 'see the plan before changes', 'change se pehle plan dekho'), why: big ? T(lang, `never · ${n(big)} big changes`, `kabhi nahi · ${n(big)} bade changes`) : T(lang, 'never used', 'kabhi nahi') })
      beats.push(big ? T(lang, `**Plan mode**: never. With **${n(big)}** big changes? Too risky. Plan first.`, `**Plan mode**: kabhi nahi. Aur **${n(big)}** bade changes? Risky hai bhai. Pehle plan.`) : T(lang, '**Plan mode**: never. Big change? Plan first.', '**Plan mode**: kabhi nahi. Bada change? Pehle plan.'))
    } else if (id === 'loop') {
      const c = f.build_checks
      out.push({ id, what: T(lang, 'Claude checks again by itself', 'Claude khud baar baar check kare'), why: c ? T(lang, `never · you asked ${n(c)} times`, `kabhi nahi · tumne ${n(c)} baar poocha`) : T(lang, 'never used', 'kabhi nahi') })
      beats.push(c ? T(lang, `**/loop**: never. You checked by hand **${n(c)}** times. Let Claude check.`, `**/loop**: kabhi nahi. **${n(c)}** baar khud check kiya. Claude se karwao.`) : T(lang, '**/loop**: never. Let Claude do the waiting.', '**/loop**: kabhi nahi. Wait Claude ko karne do.'))
    } else {
      out.push({ id, what: id === 'subagents' ? T(lang, 'helpers that search for you', 'helpers jo tumhare liye search karein') : T(lang, 'two jobs side by side', 'do kaam ek saath, alag alag'), why: T(lang, 'never used', 'kabhi nahi') })
      beats.push(id === 'subagents' ? T(lang, '**Subagents**: never. Let a helper do the searching.', '**Subagents**: kabhi nahi. Search helper ko do.') : T(lang, '**Worktrees**: never. Two jobs can run side by side.', '**Worktrees**: kabhi nahi. Do kaam ek saath chal sakte hain.'))
    }
  }
  return { locks: out, beats }
}

function lessons(f: StartFacts, lang: Lang): Lesson[] {
  const out: Lesson[] = []
  const vague = ex(f, 'vague')
  if (vague && (clearCheaper(f) || filesHelp(f))) {
    const tc = clearCheaper(f) ? f.task_cost : null
    const fr = f.file_refs
    out.push({
      id: 'done', ex: vague.id, tab: T(lang, 'Say what “done” means', '“Done” ka matlab batao'),
      guess_title: T(lang, 'Claude had to guess:', 'Claude ko guess karna pada:'),
      guesses: T(lang, 'which page?|broken how?|which file?|when is it fixed?', 'kaunsa page?|kaise broken?|kaunsi file?|fix kab maane?').split('|'),
      knows: T(lang, '✓ page|✓ problem|✓ file|✓ when done', '✓ page|✓ problem|✓ file|✓ kab done').split('|'),
      effect: tc ? T(lang, 'Tokens for one task', 'Ek task ke tokens') : T(lang, 'Asked again', 'Dobara poochna pada'),
      before: tc ? tc.vague : fr!.reask_without_pct, after: tc ? tc.clear : fr!.reask_with_pct, fmt: tc ? 'tok' : 'pct',
      more: T(lang, "Claude can't see your screen. Every missing word is a guess.", 'Claude tumhari screen nahi dekh sakta. Har missing word ek guess hai.'),
      beats: [
        T(lang, `Your prompt: “${vague.text}”`, `Tumhara prompt: “${vague.text}”`),
        T(lang, 'Claude had to guess four things. Guessing costs.', 'Claude ko chaar cheezon ka andaaza lagana pada. Andaaza mehnga padta hai.'),
        T(lang, 'Telling a taxi “take me there”? Where?! Say the address.', 'Taxi wale ko “wahan le chalo” bologe? Kahan?! Address do.'),
        T(lang, 'Page, problem, file, when it is done. This is how you ask.', 'Page, problem, file, kab done. Aise poochte hain.'),
        tc ? T(lang, `**${short(tc.vague)} → ${short(tc.clear)}** tokens. Same work. Do this every time.`, `**${short(tc.vague)} → ${short(tc.clear)}** tokens. Kaam same. Har baar aise hi likho.`)
          : T(lang, `Asked again: **${fr!.reask_without_pct}% → ${fr!.reask_with_pct}%**. Do this every time.`, `Dobara poochna: **${fr!.reask_without_pct}% → ${fr!.reask_with_pct}%**. Har baar aise hi likho.`),
      ],
    })
  }
  const multi = ex(f, 'multi')
  if (multi && f.multi_ask && multiCosts(f)) {
    const m = f.multi_ask
    out.push({
      id: 'one-job', ex: multi.id, tab: T(lang, 'One job at a time', 'Ek time pe ek kaam'),
      guess_title: T(lang, 'Claude had to guess:', 'Claude ko guess karna pada:'),
      guesses: T(lang, 'which one first?|better how?|one change or many?', 'pehle kaunsa?|better matlab?|ek change ya kai?').split('|'),
      knows: T(lang, '✓ one goal|✓ one finish|✓ you check each', '✓ ek goal|✓ ek finish|✓ har step check').split('|'),
      effect: T(lang, 'Extra messages needed', 'Kitne extra messages lage'), before: m.followups, after: m.followups_single, fmt: 'num',
      more: T(lang, 'One job means one clear finish. You check one thing at a time.', 'Ek kaam = ek clear finish. Tum ek baar mein ek cheez check karo.'),
      beats: [
        T(lang, `Your prompt: “${multi.text}”`, `Tumhara prompt: “${multi.text}”`),
        T(lang, `Many jobs at once. Each needed **${m.followups}** more messages.`, `Kai kaam ek saath. Har baar **${m.followups}** extra messages lage.`),
        T(lang, 'Three dishes in one breath? The waiter gets confused. So does Claude.', 'Waiter ko ek saans mein teen dish? Woh bhi confuse, Claude bhi.'),
        T(lang, 'One job. Check it. Then the next. That is the rule.', 'Ek kaam. Check karo. Phir agla. Yahi rule hai.'),
        T(lang, `**${m.followups} → ${m.followups_single}** extra messages. See? Rules work.`, `**${m.followups} → ${m.followups_single}** extra messages. Dekha? Rule kaam karta hai.`),
      ],
    })
  }
  const sil = ex(f, 'short_in_long')
  if (sil && f.prompt_cost && f.prompt_cost.x >= 2) {
    const pc = f.prompt_cost
    out.push({
      id: 'new-chat', ex: sil.id, tab: T(lang, 'New job, new chat', 'Naya kaam, nayi chat'),
      guess_title: T(lang, 'Before answering, Claude read:', 'Jawab se pehle Claude ne padha:'),
      guesses: sil.pages ? T(lang, `the whole chat|≈ ${n(sil.pages)} pages|for two words`, `poori chat|≈ ${n(sil.pages)} pages|sirf do words ke liye`).split('|') : T(lang, 'the whole chat|for two words', 'poori chat|sirf do words ke liye').split('|'),
      knows: T(lang, '✓ empty chat|✓ one-line brief|✓ old chat is safe: /resume', '✓ khaali chat|✓ ek line ka brief|✓ purani chat safe: /resume').split('|'),
      effect: T(lang, 'Tokens Claude reads per message', 'Har message pe Claude kitna padhta hai'), before: pc.long, after: pc.fresh, fmt: 'tok',
      more: T(lang, 'Claude does not remember. It reads the whole chat before every answer. Short chat = cheap.', 'Claude yaad nahi rakhta. Har jawab se pehle poori chat padhta hai. Chhoti chat = sasta.'),
      beats: [
        sil.msg_index ? T(lang, `Message **${n(sil.msg_index)}**: “${sil.text}”`, `Message **${n(sil.msg_index)}**: “${sil.text}”`) : T(lang, `Your prompt: “${sil.text}”`, `Tumhara prompt: “${sil.text}”`),
        sil.pages ? T(lang, `Claude read **${n(sil.pages)} pages** first. For that. Every time!`, `Par Claude ne pehle **${n(sil.pages)} pages** padhe. Iske liye. Har baar!`) : T(lang, 'Claude read the whole chat first. Every time!', 'Claude ne pehle poori chat padhi. Har baar!'),
        T(lang, 'Reading the whole book again, just to hear “ok”? Crazy.', 'Sirf “ok” sunne ke liye poori kitaab dobara? Pagalpan hai.'),
        T(lang, "Job done? **/clear**. One line: what's next. Do it.", 'Kaam khatam? **/clear** likho. Ek line: aage kya. Pakka?'),
        T(lang, `**${short(pc.long)} → ${short(pc.fresh)}** tokens. **${n(pc.x)}** times cheaper. No excuses now.`, `**${short(pc.long)} → ${short(pc.fresh)}** tokens. **${n(pc.x)}** guna sasta. Ab koi bahana nahi.`),
      ],
    })
  }
  const rep = ex(f, 'repeat')
  if (rep && f.build_checks >= 3) {
    const c = f.build_checks
    out.push({
      id: 'loop', ex: rep.id, tab: T(lang, 'Night shift (pro)', 'Night shift (pro)'),
      guess_title: T(lang, 'What it cost you:', 'Isme kya gaya:'),
      guesses: T(lang, `${n(c)} messages|waiting every time`, `${n(c)} messages|har baar wait`).split('|'),
      knows: T(lang, '✓ checks by itself|✓ fixes and tells you|✓ works at night: /schedule', '✓ khud check|✓ fix karke batata hai|✓ raat ko bhi: /schedule').split('|'),
      effect: T(lang, 'Times you checked by hand', 'Tumne kitni baar khud check kiya'), before: c, after: 0, fmt: 'num',
      more: T(lang, '/loop repeats while this chat is open. /schedule runs in the cloud on a timer, even when your laptop is closed.', '/loop is chat mein baar baar chalta hai. /schedule cloud mein timer pe chalta hai, laptop band ho tab bhi.'),
      beats: [
        T(lang, `Your prompt: “${rep.text}”`, `Tumhara prompt: “${rep.text}”`),
        T(lang, `You checked by hand **${n(c)}** times. You are not an alarm clock.`, `**${n(c)}** baar khud check kiya. Tum alarm clock nahi ho, bhai.`),
        T(lang, 'Hire a night guard. He checks again and again. You rest.', 'Ek chowkidaar rakh lo. Woh baar baar check karega. Tum aaram karo.'),
        T(lang, 'Tell Claude once with **/loop**. It checks, fixes, and tells you.', 'Claude ko ek baar **/loop** se bolo. Woh check karega, fix karega, batayega.'),
        T(lang, `**${n(c)} → 0**. Go eat lunch. Coach's orders.`, `**${n(c)} → 0**. Jao lunch karo. Coach ka order hai.`),
      ],
    })
  }
  return out
}

// Only the leaks there are: old chats read again, asks again, long pastes.
function leakLine(w: NonNullable<StartFacts['waste']>, lang: Lang): string {
  const en = [w.rereads > 0 && 'old chats read again', w.ask_agains > 0 && 'asks again', w.pastes > 0 && 'long pastes'].filter(Boolean) as string[]
  const hi = [w.rereads > 0 && 'purani chats dobara', w.ask_agains > 0 && 'same sawaal dobara', w.pastes > 0 && 'lambe paste'].filter(Boolean) as string[]
  const countEn = ['', 'One leak', 'Two leaks', 'Three leaks'][en.length]!
  const countHi = ['', 'Ek leak', 'Do leaks', 'Teen leaks'][hi.length]!
  const cap = (x: string) => x.charAt(0).toUpperCase() + x.slice(1)
  return T(lang, `${countEn}. ${en.map(cap).join(', ')}.`, `${countHi}. ${hi.map(cap).join(', ')}.`)
}

export function templateScript(f: StartFacts, lang: Lang): Script {
  const thin = f.prompts < 20
  const c = thin ? { cards: [], beats: [] } : cards(f, lang)
  const l = thin ? { locks: [], beats: [] } : locks(f, lang)
  const w = f.waste
  const s2beats = thin
    ? [T(lang, `**${n(f.prompts)}** prompts so far. Too few to judge. Work more, then ask me again.`, `Abhi tak **${n(f.prompts)}** prompts. Judge karne ke liye kam hain. Thoda aur kaam karo.`)]
    : [
        T(lang, `**${n(f.prompts)}** prompts. **${n(f.prompts_per_day)}** every day. You work hard. Good.`, `**${n(f.prompts)}** prompts. Roz ke **${n(f.prompts_per_day)}**. Mehnat toh ki hai. Shabaash.`),
        T(lang, `Claude read **${n(f.pages)} pages** for you. That is a LOT.`, `Claude ne tumhare liye **${n(f.pages)} pages** padhe. Baap re.`),
        ...(w && w.pct >= 5
          ? [
              T(lang, `Now the orange part. **${w.pct}%** was wasted. Not okay.`, `Ab orange dekho. **${w.pct}%** bekaar gaya. Yeh nahi chalega.`),
              leakLine(w, lang),
              T(lang, 'The good news? You can fix this. Starting today.', 'Achhi baat? Yeh fix ho sakta hai. Aaj se.'),
            ]
          : [T(lang, 'Very little waste. Good. Now let us make it better.', 'Waste bahut kam hai. Badhiya. Ab aur better karte hain.')]),
      ]
  const pc = f.prompt_cost
  const tag = (en: string, hi: string) => T(lang, en, hi)
  return {
    s0: { beats: [T(lang, "Hi! I'm Coach. English or Hinglish? Pick one. Then we work.", 'Hi! Main Coach hoon. Pehle language chuno, phir kaam.')] },
    s1: {
      label: T(lang, 'Hello', 'Hello'), headline: T(lang, "Hi. I'm **Coach.**", 'Hi. Main **Coach** hoon.'), stats: T(lang, 'days|chats|prompts', 'din|chats|prompts').split('|'),
      beats: [
        T(lang, '**TWEEET!** Eyes up! I read all your chats.', '**TWEEET!** Idhar dekho! Maine tumhari saari chats padh li.'),
        T(lang, `**${n(f.prompts)}** prompts in **${n(f.period_days)}** days. I read every single one.`, `**${n(f.period_days)}** din mein **${n(f.prompts)}** prompts. Ek-ek padha hai maine.`),
        T(lang, "Some were great. Some were… not. Let's check. Press **Next**.", 'Kuch prompts mast the. Kuch… chhodo. Chalo dekhte hain. **Next** dabao.'),
      ],
    },
    s2: {
      label: T(lang, 'Your numbers', 'Tumhare numbers'),
      l_prompts: T(lang, `prompts · ${n(f.prompts_per_day)} a day`, `prompts · roz ${n(f.prompts_per_day)}`),
      l_tokens: T(lang, 'tokens = words Claude read', 'tokens = jo Claude ne padha'),
      l_waste: T(lang, 'wasted', 'bekaar gaya'), l_page: T(lang, '500 tokens ≈ 1 page', '500 tokens ≈ 1 page'),
      bk: T(lang, 'Reading old chats again|Asking the same thing again|Pasting long logs', 'Purani chats dobara padhna|Same cheez dobara poochna|Lambe logs paste karna').split('|'),
      show: thin ? ['prompts'] : ['prompts', 'tokens', ...(w && w.pct >= 5 ? ['waste', 'split', 'verdict'] : ['verdict'])],
      beats: s2beats,
    },
    s3: { label: T(lang, 'Good and bad', 'Achha aur bura'), cards: c.cards, beats: c.beats },
    s4: {
      label: T(lang, 'Your tools', 'Tumhare tools'), l_score: T(lang, 'Claude Code tools you use', 'Claude Code tools jo tum use karte ho'), locks: l.locks,
      beats: thin ? [] : [f.used.length ? T(lang, `You use **${f.used.slice(0, 3).join(', ')}**. Respect.`, `Tum **${f.used.slice(0, 3).join(', ')}** chalate ho. Respect.`) : T(lang, 'Claude Code has big tools. You use none yet.', 'Claude Code mein bade tools hain. Abhi tum koi use nahi karte.'), ...l.beats],
    },
    s5: {
      label: T(lang, 'Lessons', 'Lessons'), h_today: T(lang, 'You, today', 'Tum, aaj'), h_with: T(lang, 'You, with this', 'Tum, iske saath'),
      today: T(lang, 'today', 'aaj'), withit: T(lang, 'with it', 'iske saath'), more_btn: T(lang, 'Why does this work?', 'Yeh kaam kyun karta hai?'),
      lessons: thin ? [] : lessons(f, lang),
    },
    s6: {
      label: T(lang, 'How I help, inside Claude Code', 'Claude Code ke andar main kaise help karta hoon'),
      steps: [
        { id: 'hint', t: tag('Hints while typing', 'Typing mein hints'), tag: tag('INSIDE THE BOX', 'BOX KE ANDAR'), beats: [T(lang, 'You type like normal. I watch. Quietly.', 'Tum normal type karo. Main chupchaap dekhta hoon.'), T(lang, 'I show a better prompt in grey, inside the box.', 'Main box ke andar grey mein better prompt dikhata hoon.'), T(lang, 'Like it? Press **Tab**. Done.', 'Pasand aaya? **Tab** dabao. Ho gaya.')] },
        { id: 'review', t: tag(`${f.product.trigger} check`, `${f.product.trigger} check`), tag: tag('ABOVE THE BOX', 'BOX KE UPAR'), beats: [T(lang, `Not sure? Add **${f.product.trigger}** at the end. Press Enter.`, `Doubt hai? End mein **${f.product.trigger}** lagao. Enter dabao.`), T(lang, 'Nothing is sent. I check it first.', 'Kuch send nahi hota. Main pehle check karta hoon.'), T(lang, 'Click **Use better**. Better prompt, sent.', '**Use better** dabao. Better prompt chala gaya.')] },
        { id: 'guard', t: tag('Guards', 'Guards'), tag: tag('ABOVE THE BOX', 'BOX KE UPAR'), beats: [f.pastes ? T(lang, `A **${short(f.pastes.avg_tokens)}** token paste? Stop. I check first.`, `**${short(f.pastes.avg_tokens)}** tokens ka paste? Ruko. Pehle main check karunga.`) : T(lang, 'A huge paste? Stop. I check first.', 'Bahut bada paste? Ruko. Pehle main check karunga.'), T(lang, 'You choose. Send it, or keep only the error.', 'Tum decide karo. Bhejo, ya sirf error rakho.')] },
        { id: 'score', t: tag('Score + /coach why', 'Score + /coach why'), tag: tag('UNDER THE REPLY', 'REPLY KE NEECHE'), beats: [T(lang, 'After each reply: a small score line.', 'Har reply ke baad: ek chhoti score line.'), T(lang, 'Big number? Type **/coach why**. No guessing.', 'Number bada? **/coach why** likho. Andaaza mat lagao.')] },
        { id: 'me', t: tag('/coach me', '/coach me'), tag: tag('ABOVE THE BOX', 'BOX KE UPAR'), beats: [T(lang, 'Want practice? Type **/coach me**. One habit, your own example.', 'Practice chahiye? **/coach me** likho. Ek habit, tumhare example se.')] },
        { id: 'today', t: tag('/coach today', '/coach today'), tag: tag('IN YOUR BROWSER', 'BROWSER MEIN'), beats: [T(lang, 'Type **/coach today**. Your full report for the day.', '**/coach today** likho. Aaj ki poori report.')] },
      ],
    },
    s7: {
      label: T(lang, 'I get better too', 'Main bhi seekhta hoon'),
      cards: T(lang, 'I keep what helps you|I check myself daily|Bigger lessons later', 'Jo help kare, wahi rakhta hoon|Roz khud ko check karta hoon|Aage bade lessons').split('|'),
      tips: T(lang, 'Name the file|One job at a time|Add a screenshot', 'File ka naam do|Ek time pe ek kaam|Screenshot lagao').split('|'),
      kept: T(lang, 'kept', 'rakha'), removed: T(lang, '👎 removed', '👎 hataya'),
      checks: T(lang, 'hints are fast|guards help|tips work', 'hints fast hain|guards kaam ke|tips kaam kar rahe').split('|'),
      ladder: T(lang, 'Clear prompts|Tidy chats|Helpers|Your own tools|Many jobs at once', 'Clear prompts|Saaf chats|Helpers|Apne tools|Ek saath kai kaam').split('|'),
      beats: [
        T(lang, 'Tip not useful? Press 👎. I drop it. No drama.', 'Tip kaam ki nahi? 👎 dabao. Main hata dunga. No drama.'),
        T(lang, 'Every day I check myself too. Coaches need practice.', 'Roz main khud ko bhi check karta hoon. Coach ko bhi practice chahiye.'),
        T(lang, 'Learn the basics first. Then I teach the big tricks.', 'Pehle basics. Phir bade tricks. Kamaane padenge.'),
      ],
    },
    s8: {
      headline: T(lang, 'Job done? Type **/clear.**', 'Kaam khatam? **/clear** likho.'),
      reward_line: pc ? T(lang, `✓ That was your first /clear. Your next prompt read ${short(pc.fresh)} instead of ${short(pc.long)}.`, `✓ Yeh tumhara pehla /clear tha. Agla prompt ${short(pc.long)} ki jagah ${short(pc.fresh)} padha.`) : T(lang, '✓ That was your first /clear. Nice.', '✓ Yeh tumhara pehla /clear tha. Badhiya.'),
      road: [[T(lang, 'Today', 'Aaj'), T(lang, 'hints are on', 'hints on')], [T(lang, 'Day 7', 'Din 7'), T(lang, 'your week', 'tumhara hafta')], [T(lang, 'Day 30', 'Din 30'), T(lang, 'before vs now', 'pehle vs ab')]],
      beats: [
        T(lang, 'Your first move: finish a job, type **/clear**. Today.', 'Pehla move: kaam khatam, **/clear** likho. Aaj hi.'),
        T(lang, "Do it once, and I'll notice. Promise.", 'Ek baar karo, mujhe pata chal jayega. Promise.'),
        T(lang, "Now go. I'm watching. Nicely. Mostly.", 'Ab jao. Main dekh raha hoon. Pyaar se. Zyada tar.'),
      ],
    },
  }
}
