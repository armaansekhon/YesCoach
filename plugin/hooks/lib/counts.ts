// A size the model made up ("3 points", "in 5 lines", "2-3 options", "five
// ideas") reads as the person's own demand, and Claude then pads or cuts to
// it. A count the draft does not hold is said without the number; one the
// person wrote stays. Pure.
const WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten']
const HINDI: Record<string, number> = { do: 2, teen: 3, char: 4, chaar: 4, paanch: 5, panch: 5 }
const N = `(?:\\d+|${WORDS.slice(2).join('|')})`
const NOUN = '(?:options|ways|approaches|ideas|bullets|bullet points|points|lines|steps|sentences|items|examples|words|paragraphs|sections|suggestions|improvements|reasons|questions|takeaways)'
const COUNT = new RegExp(`(\\b(?:the|these|those|top|first|last|main|your|my)\\s+)?(?<![\\w.#/-])(${N})(?:(\\s*[-–]\\s*|\\s+(?:to|or)\\s+)(${N}))?(\\s+(?:(?:short|quick|simple|clear|key|main|brief|small|different|concrete|specific)\\s+){0,2}${NOUN})\\b(\\s+or\\s+(?:fewer|less))?`, 'giu')
const valueOf = (w: string): number => (/^\d+$/.test(w) ? Number(w) : WORDS.indexOf(w.toLowerCase()))

// Every number the text says, in digits or words.
function numbersIn(text: string): Set<number> {
  const out = new Set<number>()
  for (const w of text.toLowerCase().match(/\d+|\p{L}+/gu) ?? []) {
    const n = /^\d+$/.test(w) ? Number(w) : WORDS.indexOf(w)
    if (n >= 0) out.add(n)
    else if (Object.hasOwn(HINDI, w)) out.add(HINDI[w]!)
  }
  return out
}

export function plainCounts(text: string, draft: string): string {
  const mine = numbersIn(draft)
  return text.replace(COUNT, (all: string, lead: string | undefined, a: string, _: string | undefined, b: string | undefined, rest: string) => {
    // "1 line" is a plain way to say short.
    if ([a, ...(b ? [b] : [])].every(x => mine.has(valueOf(x)) || valueOf(x) === 1)) return all
    if (lead) return `${lead.trimEnd()}${rest}`
    return `${/^\p{Lu}/u.test(a) ? 'A' : 'a'} few${rest}`
  })
}
