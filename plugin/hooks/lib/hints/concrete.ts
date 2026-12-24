// "Concrete, or ask, or stay quiet" (author, 2026-12-17). A suggestion must
// add a real fact; a finish line must name something you can see or check;
// a draft that says "isko"/"it" when nothing tells what it is gets a natural
// question with the consequence, not a fake rewrite. Pure.
import { POINTER, wordsOf } from './text'
import type { Lang } from './lang'

// Words that carry no checkable fact in a finish line.
const FILLER = new Set([
  'done', 'when', 'until', 'it', 'its', 'this', 'that', 'is', 'are', 'be', 'the', 'a', 'an', 'and', 'so', 'then', 'now', 'just',
  'works', 'work', 'working', 'properly', 'correctly', 'fine', 'right', 'expected', 'as', 'good', 'ok', 'okay', 'fixed', 'all', 'everything',
  'jab', 'tab', 'tak', 'hai', 'ho', 'jaye', 'jaaye', 'yeh', 'ye', 'woh', 'wo', 'se', 'sahi', 'theek', 'thik', 'chale', 'chalne', 'lage', 'karo', 'kaam', 'kare', 'abhi',
])
const FINISH_AT = /\b(done when|done tab|done means|until|jab)\b/i

// True when the text has a finish line and nothing in it is checkable.
export function vagueFinish(text: string): boolean {
  const m = FINISH_AT.exec(text)
  if (!m) return false
  if (/\{[FPE]\d\}/.test(text)) return false
  const tail = text.slice(m.index)
  return wordsOf(tail).every(w => FILLER.has(w))
}

const PLATFORM = /\b(ios|android|web|mobile|both (phones|platforms))\b/gi
const TEST = /\b(tests?|passes|spec)\b/i
const SHAPE = /\b(in \d+ lines?|one line|list (each|them|it)|bullets?|just the (file )?paths)\b/i
const PLAN = /\b(plan first|short plan|wait for my ok)\b/i
const STEP = /(^|\s)1[.)]\s/

// How many real facts the best version brings that the draft did not have:
// each slot once, and a file slot only when `fileOk` holds it a strong match
// (a guessed file is no fact).
export function concreteAdds(best: string, draft: string, fileOk: (id: string) => boolean = () => true): number {
  const d = draft.toLowerCase()
  let n = [...new Set(best.match(/\{[FPE]\d\}/g) ?? [])].filter(s => !s.startsWith('{F') || fileOk(s.slice(1, -1))).length
  const plats = new Set((best.match(PLATFORM) ?? []).map(x => x.toLowerCase()).filter(x => !d.includes(x)))
  if (plats.size > 0) n++
  for (const re of [TEST, SHAPE, PLAN, STEP]) if (re.test(best) && !re.test(draft)) n++
  // A checkable finish line the draft did not have.
  if (FINISH_AT.test(best) && !FINISH_AT.test(draft) && !vagueFinish(best)) n++
  return n
}

// A thing named before the pronoun: a content word of 4+ letters that is not
// a verb, filler or Hinglish helper.
const NOT_A_THING = new Set(['please', 'pls', 'check', 'update', 'change', 'remove', 'delete', 'make', 'build', 'create', 'write', 'improve', 'just', 'also', 'then', 'first', 'okay', 'need', 'want', 'should', 'could', 'would', 'theek', 'karo', 'kardo', 'abhi', 'thoda', 'jaldi', 'phir', 'bhai', 'yaar', 'that', 'there', 'here', 'what', 'when', 'where', 'which', 'with', 'from', 'into', 'have', 'does', 'done', 'again', 'still', 'look', 'help'])
export function namedBefore(head: string): boolean {
  return wordsOf(head).some(w => Array.from(w).length >= 4 && !NOT_A_THING.has(w.toLowerCase()))
}

// "isko = ?": a pointer word, no path, nothing known that it refers to.
export function askWhat(o: { typed: string; lang: Lang; hasPath: boolean; known: boolean; recent: readonly string[]; question?: boolean }): string | null {
  const m = POINTER.exec(o.typed)
  if (!m || o.hasPath || o.known) return null
  const word = m[2]!.toLowerCase()
  // Live run 2026-12-18: real drafts run on ("ok so … also … first …"); a
  // long one is the AI's to judge, and a pronoun after the thing it stands
  // for ("the subscription … research about it") is already resolved.
  if (wordsOf(o.typed).length >= 15) return null
  if (word !== 'this' && namedBefore(o.typed.slice(0, m.index + m[1]!.length))) return null
  // Live run 2026-12-18: full paths wrapped over three rows. The file name
  // only, and never a helper agent's worktree copy.
  const names = [...new Set(o.recent.filter(p => !p.includes('/.claude/worktrees/')).map(p => p.split('/').pop() ?? p))].slice(0, 2)
  const recent = names.length ? `\n    recent: ${names.join(' · ')}` : ''
  if (o.lang === 'hinglish') return `◆ ${word} = ? screen ya file ka naam do (@ se chuno) — warna Claude andaza lagayega aur galat jagah badal sakta hai${recent}`
  // A question changes nothing: the risk is looking in the wrong place.
  if (o.question) return `◆ "${word}" = ? name the screen or file (type @) — otherwise Claude may look in the wrong place${recent}`
  return `◆ "${word}" = ? name the screen or file (type @) — otherwise Claude guesses and may change the wrong thing${recent}`
}

// A go-ahead ("continue", "yes", "kar do") is fine on its own; it is worth a
// line only when the chat is long (each one re-reads all of it — the costliest
// habit) or Claude just asked a question (say which, so it doesn't guess).
const LONG = 50
export function goAheadLine(o: { typed: string; lang: Lang; fill: number | undefined; lastReply: string | undefined; fresh?: boolean }): string | null {
  const said = o.typed.trim()
  // A new chat: nothing to go on with yet — Claude would guess.
  if (o.fresh) {
    return o.lang === 'hinglish'
      ? `◆ naya chat hai — "${said}" ke liye abhi kuch nahi hai · batao kis kaam pe aage badhna hai, warna Claude andaza lagayega`
      : `◆ new chat — there's nothing to "${said}" yet · say what to work on, or Claude will guess`
  }
  if (o.fill !== undefined && o.fill >= LONG) {
    const pct = Math.round(o.fill)
    return o.lang === 'hinglish'
      ? `◆ chat ${pct}% bhar chuka hai — "${said}" pura chat dobara padhega · pehle /compact, ya naye kaam ke liye fresh chat`
      : `◆ chat is ${pct}% full — "${said}" re-reads all of it · /compact first, or start fresh for new work`
  }
  const q = o.lastReply?.trim()
  if (q && q.endsWith('?')) {
    const clip = Array.from(q).length > 90 ? `${Array.from(q).slice(0, 89).join('')}…` : q
    return o.lang === 'hinglish' ? `◆ Claude ne poocha: "${clip}" — saaf batao kaunsa, warna woh andaza lagayega` : `◆ Claude asked: "${clip}" — say which, so it doesn't guess`
  }
  return null
}

// A draft too long for a live rewrite: one free line, once, to the ?? check.
export function longLine(trigger: string, lang: Lang): string {
  if (lang === 'hinglish') return `Lamba prompt: pura likh lo, phir end mein ${trigger} lagao, main bhejne se pehle ise behtar kar dunga`
  return `Long prompt: finish writing, then end it with ${trigger} and I'll improve it before it is sent`
}

// A 2–3 word draft that is not a go-ahead ("kb check karna", "fix login"): one
// free, local nudge to say what and where. A single word gets none.
export function shortLine(typed: string, lang: Lang): string | null {
  if (typed.trim().split(/\s+/).filter(Boolean).length < 2) return null
  if (lang === 'hinglish') return 'Thoda aur batao: kya check karna hai, aur kahan (file ya page)?'
  if (lang === 'hi') return 'थोड़ा और बताओ: क्या, और कहाँ (फ़ाइल या पेज)?'
  return 'Say a bit more: what exactly, and where (a file or page)?'
}
