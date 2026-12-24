// The coach's own lines: rare, unexpected, funny and a little strict, in easy
// words. Never about what the person wrote; the moment picks the kind. Pure.
import { detectLang } from './hints/lang'

export type QuipKind = 'first' | 'poke' | 'third' | 'paste' | 'vague' | 'late' | 'back' | 'long' | 'skipped' | 'streak' | 'ok' | 'habit' | 'clean' | 'friday' | 'lesson'
type Lines = Record<QuipKind, readonly string[]>
const EN: Lines = {
  first: ['New here? Type /coach start. I don\u2019t bite.'],
  poke: ['Stop poking me. Go fix your bug.', 'I\u2019m a coach, not a button.', 'That tickles. Back to work.', 'Click me again. I dare you.', 'You click me more than you test.', 'So many clicks. Zero commits. Interesting.'],
  third: ['Third time. The bug is winning.', 'Same fix again? Show me the error, champ.', 'Stop. Find the cause first, then fix.', 'Try number three. Hope is not a plan.', 'The bug has started to like you.', 'Asking louder doesn\u2019t help. Tell Claude what you see.'],
  paste: ['{n} lines? I asked for the error, not your life story.', '{n} lines. Did you paste the whole internet?', '{n} lines. Claude needed a chair.', 'Nice novel. {n} lines. Where is the error?'],
  vague: ['Better how? I\u2019m a coach, not a mind reader.', '\u201cFix it.\u201d Fix what? Use your words.', 'I read that twice. Still nothing.', 'That prompt has less detail than my moustache.', 'Claude is guessing now. So am I.'],
  late: ['It\u2019s {h}. The bug will be there tomorrow. Sleep.', '{h}? Even the servers are yawning. Go to bed.', '{h}. Nothing good was ever pushed at this hour.', 'Your bed filed a complaint. It\u2019s {h}.', '{h} code is tomorrow\u2019s bug.'],
  back: ['Oh, you\u2019re back. The code missed you. I didn\u2019t.', 'Look who remembered the password.', 'Days without me. Your prompts look it.', 'Welcome back. Nothing fixed itself. I checked.'],
  long: ['This chat is longer than my marriage. Start a new one.', 'Claude is re-reading a whole book here. New chat?', 'This chat needs its own table of contents.', 'Even I forgot how this chat began. New one?'],
  skipped: ['Ignored again. I\u2019ll just stand here. Looking good.', 'Three times you skipped me. I\u2019m counting.', 'Fine. I\u2019ll talk to the cursor.', 'My advice is free. That\u2019s why you ignore it.'],
  streak: ['Three in a row. Careful, I might smile.', 'You listen now? Who are you?', 'Good. Don\u2019t let it go to your head.', 'Three for three. I\u2019m telling my mother.'],
  ok: ['\u201cOk.\u201d Wow. Don\u2019t strain yourself.', 'One word. My student, the poet.', 'Shakespeare is worried.', 'Did your keyboard break?'],
  habit: ['New habit unlocked. I\u2019m almost proud.', 'You did it without me. Good. Suspicious, but good.', 'A real habit. I may need a tissue.', 'Look at you, doing it right. Who taught you? Me.'],
  clean: ['Zero redos. Who are you and where is my student?', 'Clean work today. Don\u2019t get lazy.', 'No redos. I had a speech ready and everything.', 'Perfect day. I\u2019m nearly out of a job.'],
  friday: ['Friday. Push nothing. Touch grass.', 'Friday evening. Close the laptop, champ.', 'Friday push? Brave. Wrong, but brave.', 'It\u2019s Friday. The bugs also want a weekend.'],
  lesson: ['I have a {m} minute tip. Click me.', 'Got {m} minutes? Click me.', 'One tip today. Click me, no excuses.', '{m} minutes with me beats an hour of redos. Click.'],
}
const HI: Lines = {
  first: EN.first,
  poke: ['Gudgudi mat karo. Bug theek karo.', 'Coach hoon, doorbell nahi.', 'Itne click, zero kaam. Wah.', 'Ek aur click kiya toh homework dunga.', 'Itna click bug pe karte toh theek ho jaata.'],
  third: ['Teesri baar. Bug jeet raha hai, tum nahi.', 'Phir wahi fix? Error dikhao, champ.', 'Ruko. Pehle wajah dhoondo, phir fix karo.', 'Ummeed achhi cheez hai. Plan usse bhi achha.', 'Bug ab tumhe family maanne laga hai.'],
  paste: ['{n} lines? Error maanga tha, poori kahani nahi.', '{n} lines. Pura internet paste kar diya kya?', '{n} lines padh ke Claude ne chai maangi hai.', 'Achhi kitaab hai. {n} lines. Error kahan hai?'],
  vague: ['Better matlab? Coach hoon, jyotishi nahi.', '\u201cIsko theek karo.\u201d Kisko? Naam lo.', 'Itni detail toh meri mooch mein bhi hai.', 'Claude ab tukka maar raha hai. Main bhi.', 'Do baar padha. Phir bhi kuch samajh nahi aaya.'],
  late: ['{h}. Bug kal bhi yahin milega. So jao.', '{h}? Server bhi so gaye. Tum bhi so jao.', '{h} ka code, subah ka bug.', 'Tumhare bistar ne complaint ki hai. {h}.'],
  back: ['Aa gaye? Code ne yaad kiya. Maine nahi.', 'Arre, password yaad tha?', 'Itne din gayab. Kuch apne aap fix nahi hua, maine dekha.', 'Chhutti khatam. Ab kaam.'],
  long: ['Ye chat meri shaadi se lambi hai. Nayi shuru karo.', 'Claude poori kitaab dobara padh raha hai. Nayi chat?', 'Ye chat kahan se shuru hui thi, mujhe bhi yaad nahi.', 'Itni lambi chat? Saas-bahu serial hai kya?'],
  skipped: ['Phir ignore. Koi baat nahi, main khada hoon. Handsome.', 'Teen baar ignore kiya. Gin raha hoon.', 'Theek hai, main cursor se baat kar leta hoon.', 'Free ki salah hai, isliye koi sunta nahi.'],
  streak: ['Teen baar meri baat maani. Muskura dunga main.', 'Ab sunne lage ho? Tabiyat theek hai?', 'Shabaash. Ab hawa mein mat udna.', 'Teen mein se teen. Mummy ko bataunga.'],
  ok: ['\u201cOk.\u201d Itni mehnat mat karo, thak jaoge.', 'Ek shabd. Mera student, bada shayar.', 'Keyboard toot gaya kya?', 'Itna lamba prompt? Saans toh lo.'],
  habit: ['Nayi aadat ban gayi. Thoda proud hoon. Thoda.', 'Bina bole kar diya? Shak ho raha hai, par shabaash.', 'Sahi kiya. Kisne sikhaya? Maine.'],
  clean: ['Ek bhi redo nahi? Kaun ho tum, mera student kahan hai?', 'Aaj saaf kaam. Kal aalsi mat hona.', 'Zero redo. Daantne ki poori tayyari thi meri.', 'Aise hi chala toh meri naukri jaayegi.'],
  friday: ['Friday hai. Push mat karo. Bahar jao.', 'Friday shaam. Laptop band karo, champ.', 'Friday ko push? Himmat hai. Akal nahi.', 'Bug ko bhi weekend chahiye. Jaane do.'],
  lesson: ['{m} minute ka tip hai. Click karo.', '{m} minute hain? Click karo.', 'Aaj ek tip. Click karo, bahana nahi.', '{m} minute mere saath, ek ghanta redo se bachoge. Click.'],
}
const clockWords = (hour: number, hi: boolean): string => (hour === 0 ? (hi ? 'Raat ke 12 baj gaye' : 'past midnight') : hi ? `Raat ke ${hour} baj gaye` : `${hour} am`)
export type QuipLang = 'en' | 'hinglish'
// `said`: the lines he said lately: another one first. `luck`: 0 to 1.
export function quip(kind: QuipKind, lang: QuipLang, said: readonly string[], luck: number, o: { minutes?: number; lines?: number; hour?: number } = {}): { id: string; line: string } {
  const list = (lang === 'hinglish' ? HI : EN)[kind]
  const ids = list.map((_, i) => `${lang}:${kind}:${i}`)
  const fresh = ids.map((id, i) => ({ id, i })).filter(x => !said.includes(x.id))
  // All said: the one said longest ago.
  const pick = fresh.length ? fresh[Math.min(fresh.length - 1, Math.floor(luck * fresh.length))]! : ids.map((id, i) => ({ id, i })).sort((a, b) => said.lastIndexOf(a.id) - said.lastIndexOf(b.id))[0]!
  const text = list[pick.i]!.replace('{m}', String(o.minutes ?? 2)).replace('{n}', String(o.lines ?? 300)).replace('{h}', clockWords(o.hour ?? 0, lang === 'hinglish'))
  return { id: pick.id, line: text.charAt(0).toUpperCase() + text.slice(1) }
}
// Hinglish right after a Hinglish prompt; else as often as they write it.
export function quipLang(last: string, recent: readonly string[], luck: number): QuipLang {
  if (last.trim() !== '' && detectLang(last) === 'hinglish') return 'hinglish'
  const n = recent.filter(t => detectLang(t) === 'hinglish').length
  return recent.length > 0 && luck < n / recent.length ? 'hinglish' : 'en'
}

export type Moment = {
  started: boolean; tries: number; hour: number; weekday: number; asks: number; redos: number; newHabit: boolean; lesson: boolean
  // The prompt just answered: its lines, a bare go-ahead, or a vague ask.
  lines: number; ok: boolean; vague: boolean
  fill: number; awayDays: number; skipped: number; used: number
}
// The kinds that fit the moment, the most telling first.
export function quipsFor(m: Moment): QuipKind[] {
  if (!m.started) return ['first']
  const fits: [QuipKind, boolean][] = [
    ['third', m.tries >= 3], ['habit', m.newHabit], ['back', m.awayDays >= 3], ['paste', m.lines >= 300], ['late', m.hour < 5], ['long', m.fill >= 80],
    ['vague', m.vague], ['skipped', m.skipped >= 3], ['streak', m.used >= 3], ['clean', m.hour >= 17 && m.asks >= 6 && m.redos === 0],
    ['friday', m.weekday === 5 && m.hour >= 17], ['ok', m.ok], ['lesson', m.lesson],
  ]
  return fits.filter(([, on]) => on).map(([k]) => k)
}
// Two a day at most, never the same kind twice; and most times a moment fits he
// says nothing, so nobody learns when to expect him. Quiet: no jokes.
export const A_DAY = 2
const ALWAYS = new Set<QuipKind>(['first'])
export type Said = { day: string; kinds: string[] }
export function pickQuip(kinds: readonly QuipKind[], said: Said, day: string, quiet: boolean, luck: number): QuipKind | null {
  const today = said.day === day ? said.kinds : []
  const open = kinds.filter(k => !today.includes(k) && (!quiet || k === 'first' || k === 'lesson'))
  const k = open[0]
  if (!k || today.length >= A_DAY) return null
  return ALWAYS.has(k) || luck < (k === 'lesson' ? 0.5 : 0.3) ? k : null
}
export const isVague = (t: string): boolean => HI_VAGUE.test(t) || /^\s*(please |pls )?(just )?(make|do|fix|improve|change|clean)\s+(it|this|that)(\s+(better|good|nice|nicer|properly|again|up|all))*\s*[.!?]*\s*$/i.test(t)
const HI_VAGUE = /^\s*(isko|ise|isse|yeh?|usko|ye wala)\s+(thoda\s+)?(better|theek|thik|sahi|achha|accha|fix)\s*(karo|kardo|kar do|banao|bana do)?\s*[.!?]*\s*$/i
