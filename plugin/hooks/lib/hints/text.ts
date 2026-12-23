// Live hints v2: the word tools every step shares. Pure.

// Words as people read them: letters and digits in any script, lower case.
export const wordsOf = (s: string): string[] => (s.toLowerCase().match(/[\p{L}\p{N}][\p{L}\p{N}\p{M}'’]*/gu) ?? [])

// English and Hinglish words that say nothing about the work.
export const STOP = new Set([
  'the', 'a', 'an', 'and', 'or', 'but', 'of', 'to', 'in', 'on', 'at', 'for', 'with', 'from', 'by', 'as', 'is', 'are', 'was', 'were',
  'be', 'been', 'it', 'its', 'this', 'that', 'these', 'those', 'there', 'here', 'what', 'which', 'who', 'where', 'when', 'why', 'how',
  'can', 'could', 'should', 'would', 'will', 'shall', 'may', 'might', 'must', 'do', 'does', 'did', 'done', 'have', 'has', 'had',
  'you', 'your', 'me', 'my', 'we', 'our', 'i', 'they', 'them', 'their', 'he', 'she', 'his', 'her', 'let', 'lets', "let's", 'please',
  'now', 'then', 'also', 'just', 'some', 'any', 'all', 'more', 'very', 'so', 'not', 'no', 'yes', 'ok', 'okay', 'into', 'out', 'up',
  'about', 'like', 'make', 'get', 'got', 'know', 'want', 'need', 'thing', 'things', 'stuff', 'one', 'same', 'again', 'still',
  'hai', 'hain', 'ko', 'ki', 'ka', 'ke', 'se', 'me', 'mein', 'pe', 'par', 'aur', 'ya', 'bhi', 'to', 'toh', 'na', 'nahi', 'kya',
  'karo', 'kar', 'do', 'de', 'isko', 'usko', 'ye', 'yeh', 'wo', 'woh', 'thoda', 'abhi', 'phir', 'jab', 'tak',
])

// Words of at least `min` letters that carry meaning (not stop words).
export const contentWords = (s: string, min = 3): string[] => wordsOf(s).filter(w => Array.from(w).length >= min && !STOP.has(w))

// About 150 Hinglish words: two or more in a Latin-script draft make it Hinglish.
export const HINGLISH = new Set([
  'karo', 'kar', 'kardo', 'hai', 'hain', 'nahi', 'nahin', 'kya', 'isko', 'usko', 'thoda', 'acha', 'accha', 'achha', 'theek', 'thik',
  'wala', 'wali', 'wale', 'mein', 'pe', 'ko', 'se', 'jab', 'tak', 'chahiye', 'abhi', 'phir', 'kaise', 'kahan', 'kahaan', 'batao',
  'bata', 'dekho', 'dekh', 'banao', 'bana', 'hatao', 'hata', 'likho', 'likh', 'chalo', 'chal', 'raha', 'rahi', 'rahe', 'gaya',
  'gayi', 'gaye', 'hua', 'hui', 'hue', 'ho', 'hoga', 'hogi', 'kyun', 'kyu', 'kyon', 'kaun', 'kab', 'kitna', 'kitne', 'kuch',
  'sab', 'sabhi', 'bahut', 'zyada', 'jyada', 'kam', 'aur', 'ya', 'bhi', 'toh', 'yeh', 'ye', 'woh', 'wo', 'iska', 'uska', 'iske',
  'uske', 'apna', 'apne', 'mera', 'meri', 'mere', 'tera', 'tum', 'aap', 'hum', 'mai', 'haan', 'nai', 'sahi',
  'galat', 'pehle', 'baad', 'baar', 'dobara', 'fir', 'wahi', 'vahi', 'yahi', 'yahan', 'wahan', 'idhar', 'udhar', 'jaise', 'waise',
  'aise', 'waisa', 'jaisa', 'aisa', 'karna', 'karne', 'karke', 'kiya', 'kiye', 'diya', 'diye', 'dena', 'lena', 'liya', 'chahte',
  'samjho', 'samjha', 'samajh', 'lagao', 'laga', 'lagta', 'lagti', 'dikhao', 'dikha', 'dikhta', 'chalta', 'chalti', 'bhai',
  'yaar', 'matlab', 'koi', 'kisi', 'agar', 'lekin', 'magar', 'kyunki', 'isliye', 'saath', 'bina', 'upar', 'neeche', 'andar',
  'bahar', 'naya', 'nayi', 'purana', 'puri', 'pura', 'poora', 'ek', 'badho', 'aage', 'peeche', 'jao', 'aaya',
])

// A go-ahead: five words or fewer, all from the list.
const GO = [
  'continue', 'yes', 'yeah', 'yep', 'ok', 'okay', 'go on', 'go ahead', 'go', 'do it', 'proceed', 'sure', 'next', 'please', 'thanks',
  'haan', 'ha', 'han', 'kar do', 'kardo', 'karo', 'theek hai', 'thik hai', 'chalo', 'aage badho', 'sahi hai', 'done', 'cool', 'great',
  'fine', 'alright', 'right', 'good', 'nice', 'perfect', 'carry on', 'keep going', 'lgtm', 'ship it',
]
export function isGoAhead(draft: string): boolean {
  let rest = ` ${wordsOf(draft).join(' ')} `
  if (rest.trim() === '' || wordsOf(draft).length > 5) return false
  for (const g of [...GO].sort((a, b) => b.length - a.length)) rest = rest.split(` ${g} `).join(' ')
  return rest.trim() === ''
}

// Words that say "the last try did not work".
export const RETRY_WORDS = /\b(still|again|not working|doesn'?t work|didn'?t work|same error|same issue|same problem|abhi bhi|phir se|fir se|nahi chal raha|nahi chal rahi|nahi hua|wahi error|wahi problem)\b/i

// An `@path` mention at the start of a word (an email's @ is inside one).
export const hasAtPath = (s: string): boolean => /(^|\s)@\S/.test(s)

// File extensions that make a word look like a path.
export const CODE_EXT = /\b[\w-]+\.(tsx?|jsx?|mjs|cjs|py|md|json|css|scss|sass|less|html?|swift|kt|kts|java|go|rs|rb|php|ya?ml|toml|vue|svelte|c|cc|cpp|h|hpp|cs|sh|sql|xml|gradle|dart|lua|ex|exs|txt)\b/i

export const TASK_VERBS = new Set([
  'add', 'fix', 'update', 'make', 'change', 'remove', 'delete', 'create', 'build', 'write', 'refactor', 'rename', 'move', 'implement',
  'speed', 'improve', 'test', 'run', 'deploy', 'check', 'clean', 'migrate', 'replace', 'set', 'show', 'hide', 'support', 'convert',
  'debug', 'optimize', 'optimise', 'document', 'upgrade', 'install', 'edit', 'style', 'redesign', 'investigate', 'review', 'merge',
  'commit', 'push', 'revert', 'translate', 'design', 'setup', 'configure', 'enable', 'disable', 'drop', 'bump', 'resize', 'align',
])
export const HINGLISH_TASK = /\b(karo|kar do|kardo|banao|hatao|likho|lagao|dikhao|badlo|chalao)\b/i

// The separate asks of a draft, each in the person's own words with the
// joining words ("and also", "aur", "phir") left out: split at "and also",
// "also", ";", list lines, and at and / aur / phir / then where a task verb
// starts the next part. A lead-in ending in a colon ("do these:") is no ask.
export function splitAsks(draft: string): string[] {
  const parts = draft
    .split(/\band also\b|\balso\b|;|\n\s*(?:[-*•]|\d+[.)])\s+/i)
    .map(p => p.trim())
    .filter(p => wordsOf(p).length > 0)
  const asks = parts.filter((p, i) => !(i === 0 && /:\s*$/.test(p) && parts.length > 1))
  const out: string[] = []
  for (const p of asks) {
    const chunks = p.split(/\b(and|aur|phir|then)\b/i)
    let cur = chunks[0]!
    for (let i = 1; i + 1 < chunks.length; i += 2) {
      const joiner = chunks[i]!
      const c = chunks[i + 1]!
      const w = wordsOf(c)
      const lead = w[0] === 'the' || w[0] === 'then' ? w[1] : w[0]
      if ((lead !== undefined && TASK_VERBS.has(lead)) || HINGLISH_TASK.test(c)) {
        out.push(cur)
        cur = c.replace(/^\s*then\b/i, '')
      } else cur += joiner + c
    }
    out.push(cur)
  }
  const tidy = (a: string) => a.replace(/\s+/g, ' ').replace(/^[\s,.;:-]+|[\s,.;:-]+$/g, '').replace(/(\s+(and|aur|phir|then))+$/i, '').replace(/^((and|aur|phir|then)\s+)+/i, '').trim()
  return out.map(tidy).filter(a => wordsOf(a).length > 0)
}

// How many separate asks a draft holds (splitAsks), at least 1.
export function countAsks(draft: string): number {
  return Math.max(1, splitAsks(draft).length)
}

// Words that point at something the draft never names: "it", "this", "isko".
// Live run 2026-12-18: "this week" is a time, not a thing to name.
export const POINTER = /(^|[^\p{L}\p{N}@/])(it|this|isko|iska|ise|usko|ye|yeh|wahi|vahi)(?![\p{L}\p{N}'’])(?!\s+(?:week|weekend|month|year|morning|evening|afternoon|night|time|sprint|quarter|session|chat|conversation|hafte|mahine|saal|baar|kb|repo|repository|project|codebase|workspace|folder|branch|app)\b)/iu
