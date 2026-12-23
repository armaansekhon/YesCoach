// Plan 2e: task-aware hints (author, 2026-12-18: "be more vast"). Each kind
// of task has its own checklist of what a good prompt says; the coach finds
// the type, sees what the draft already has, and helps only with what is
// missing. One table: a new type or piece is one line. Pure; EN + Hinglish cues.
import { hasFinishLine } from '../ideas'
import { POINTER } from './text'

export type TaskType = 'code' | 'debug' | 'writing' | 'question' | 'review' | 'data' | 'planning' | 'testing' | 'ops' | 'ui' | 'general'
export type Piece =
  | 'where' | 'done' | 'platform' | 'scope' | 'error' | 'repro' | 'expected' | 'audience' | 'format' | 'length' | 'tone' | 'source'
  | 'depth' | 'focus' | 'output' | 'range' | 'options' | 'constraints' | 'criteria' | 'env' | 'safety' | 'reference' | 'states' | 'goal'

// What each type of task needs, most important first.
export const CHECKLIST: Record<TaskType, readonly Piece[]> = {
  code: ['where', 'done', 'scope', 'platform'],
  // Hint study 2026-12-18: real bug reports are often one platform's ("in android i am not receiving them").
  debug: ['error', 'where', 'repro', 'expected', 'platform'],
  writing: ['format', 'length', 'audience', 'source', 'tone'],
  question: ['depth', 'source', 'format'],
  review: ['where', 'focus', 'format'],
  data: ['source', 'range', 'output'],
  planning: ['goal', 'constraints', 'options'],
  testing: ['where', 'criteria', 'platform'],
  ops: ['env', 'safety', 'done'],
  ui: ['where', 'reference', 'platform', 'states', 'done'],
  general: ['goal', 'scope', 'output', 'done'],
}

// Plain words for each piece: the teaching label and the one-line lesson.
export const PIECE: Record<Piece, { label: string; lesson: string }> = {
  where: { label: '+ file or screen', lesson: 'name the file or screen, so Claude reads it first instead of searching' },
  done: { label: '+ finish line', lesson: 'say what "done" looks like, so Claude knows when to stop' },
  platform: { label: '+ platforms', lesson: 'say which platforms, so it is checked on all of them the first time' },
  scope: { label: '+ scope', lesson: 'say what to change and what to leave alone' },
  error: { label: '+ the error', lesson: 'paste the exact error, so Claude fixes the real cause' },
  repro: { label: '+ steps to reproduce', lesson: 'say how to make it happen, so Claude can check the fix' },
  expected: { label: '+ expected vs actual', lesson: 'say what should happen and what happens instead' },
  audience: { label: '+ audience', lesson: 'say who will read it, so the words fit them' },
  format: { label: '+ format', lesson: 'say the format (sections, bullets, table), so it comes out ready to use' },
  length: { label: '+ length', lesson: 'say how long, so you get exactly as much as you need' },
  tone: { label: '+ tone', lesson: 'say the tone (formal, friendly, simple), so it sounds right' },
  source: { label: '+ source', lesson: 'say where the facts come from (KB, git, logs), so nothing is made up' },
  depth: { label: '+ depth', lesson: 'say how deep (overview or in detail), so the answer fits' },
  focus: { label: '+ what to focus on', lesson: 'say what to check (bugs, security, speed), so the review is useful' },
  output: { label: '+ output', lesson: 'say the output you want (table, list, number)' },
  range: { label: '+ time range', lesson: 'say the time range, so the numbers cover the right period' },
  options: { label: '+ how many options', lesson: 'ask for a few options with trade-offs, so you can choose' },
  constraints: { label: '+ constraints', lesson: 'say the limits (must keep, must not change), so the plan fits' },
  criteria: { label: '+ pass criteria', lesson: 'say what must pass, so "tested" means something' },
  env: { label: '+ environment', lesson: 'say which environment (staging, prod, branch), so nothing runs in the wrong place' },
  safety: { label: '+ safety', lesson: 'ask for a dry run or to confirm first, so nothing risky runs by surprise' },
  reference: { label: '+ reference', lesson: 'paste a screenshot or say "same as …", so the look is clear' },
  states: { label: '+ states', lesson: 'mention empty, loading and error states, so none is forgotten' },
  goal: { label: '+ goal', lesson: 'say the goal in one line, so Claude aims at the right thing' },
}

// What the draft already says, per piece (EN + Hinglish). Each needs the real
// thing, not a word that often sits near it (2e review #2): a false "has it"
// hides help, and in teaching counts a habit the person never wrote.
// CamelCase words that are products or platforms, not a file or screen.
const NOT_A_NAME = /^(GitHub|GitLab|YouTube|JavaScript|TypeScript|PostgreSQL|MySQL|MongoDB|GraphQL|WhatsApp|LinkedIn|PowerPoint|OpenAI|ChatGPT|FastAPI|NextJS|NodeJS|DeepSeek|MacBook|PayPal|FaceTime|TikTok|PlayStation|AppStore|PlayStore|TestFlight|DynamoDB|BigQuery|SendGrid|CloudFlare|DigitalOcean|WordPress|VSCode|XCode|SwiftUI|RxJS)$/
const NOT_A_PLACE = /^(the|a|an|this|that|my|our|your|every|each|any|some|main|same|whole|next|other|new|one|first|last|blank|white|black|which|what|its|their)$/i
const NAMED_PLACE = /\b(\w+) (screen|page|module|component|service|api|endpoint|table|folder)\b/gi
function hasWhere(t: string): boolean {
  if ((t.match(/\b[A-Z][a-z]+[A-Z]\w*\b/g) ?? []).some(w => !NOT_A_NAME.test(w))) return true
  // An @path, a file, or a path (two slashes, or a known root): "iOS/Android" is not one.
  if (/@\S|[\w-]+\.(tsx?|jsx?|py|md|json|css|swift|kt|go|rs|sql)\b|(^|\s)\.{0,2}\/?[\w.-]+\/[\w.-]+\/[\w./-]*|\b(src|app|lib|components?|pages|screens|server|api|hooks|utils|tests?|packages|scripts|docs)\/[\w.-]+/i.test(t)) return true
  return [...t.matchAll(NAMED_PLACE)].some(m => !NOT_A_PLACE.test(m[1]!))
}
const HAS: Record<Piece, (t: string) => boolean> = {
  where: hasWhere,
  done: t => hasFinishLine(t),
  // "mobiel", "moblie": a typo still names it (live run 2026-12-18).
  platform: t => /\b(ios|android|web|mobi\w*|mobl\w*|desktop|both (phones|platforms))\b/i.test(t),
  // What is in or out; "just" and "bas" are filler.
  scope: t => /\b(only|without|sirf)\b|\b(don'?t|do not|never) (touch|change|modify|edit)\b|\bleave (\S+ ){1,4}(alone|as is|untouched)\b|\bmat (chhedo|chhuo|badlo|chhed)\b/i.test(t),
  // The error pasted, not described: code, "Error: …", a stack line, a known
  // error name, or what it says in quotes.
  error: t => /`[^`]+`|\b\w*(error|exception):\s*\S.{3,}|^\s*at \S+ \(?\S+:\d+|\b(TypeError|ReferenceError|SyntaxError|RangeError|NullPointerException|ENOENT|ECONNREFUSED|EADDRINUSE|segmentation fault|undefined is not|cannot read propert(y|ies)|is not a function|is not defined|panic:)|\b(says|shows|showing|saying|throws|gives|aa raha|dikha raha)\s*:?\s*["“'][^"”']{3,}["”']/im.test(t),
  repro: t => /\b(steps?|when i|after i|reproduce|jab (main|mai|hum)|click(ing)?|tap(ping)?)\b/i.test(t),
  expected: t => /\b(expected|should (show|be|open|go|return)|instead of|but it|but instead|chahiye tha)\b/i.test(t),
  audience: t => /\bfor (the |my |our )?(\w+ )?(team|client|manager|boss|users?|backend|frontend|qa|lead|ceo|hr|stakeholders?)\b|\bto (the |my |our )?(\w+ )?(team|client|manager|boss|lead|ceo|hr|stakeholders?)\b|\b(team|client|manager|boss|lead|ceo|hr|sir|stakeholders?|qa) (ke liye|ko)\b/i.test(t),
  format: t => /\b(bullets?|bullet points|bulleted|headings?|markdown|numbered list|point-?wise|one-pager)\b|\b(as|in|into) (a |an )?(table|list|sections?|points|steps)\b|\bformat(ted)? (as|it|in)\b|\blist (each|every|all|them|it|the \w+ as)\b|\b(table|points|bullets|list) (mein|me)\b/i.test(t),
  // "a short plan" is not a length.
  length: t => /\b(short|brief|chhota)\b(?! plan)|\b(\d+ (lines?|words?|points?|bullets?)|one line|paragraph|tl;?dr)\b/i.test(t),
  tone: t => /\b(formal|casual|friendly|professional|polite)\b|\bsimple (words|language|rakh\w*|bhasha|tone)\b|\b(seedhi|seedha|asaan|aasan) (bhasha|shabd|words)\b/i.test(t),
  source: t => /\b(from (the )?(kb|docs?|git|logs?|notes|slack|jira|readme|code|commits?|knowledge base)|based on|using (the )?(kb|docs|logs))\b|\b(kb|docs?|git|logs?|notes|slack|jira|commits?|code|readme|data) (se|mein se|ke basis pe)\b/i.test(t),
  depth: t => /\b(in detail|overview|high[- ]level|briefly|deep|step by step|summary)\b/i.test(t),
  focus: t => /\b(focus on|check for|security|performance|bugs?|edge cases?|readability)\b/i.test(t),
  output: t => /\b(table|chart|csv|json|list|count|sum|number|graph)\b/i.test(t),
  // "since" meaning because, and "space between", are not a range.
  range: t => /\b(today|yesterday|last (week|month|year|quarter|\d+ (days|weeks|months|hours))|past \d+ (days|weeks|months|hours)|this (week|month|quarter|year)|aaj|kal|pichle (hafte|mahine)|q[1-4])\b|\b(since|between) (monday|tuesday|wednesday|thursday|friday|saturday|sunday|yesterday|last|jan\w*|feb\w*|mar\w*|apr\w*|may|jun\w*|jul\w*|aug\w*|sep\w*|oct\w*|nov\w*|dec\w*|\d)/i.test(t),
  options: t => /\b(\d+ (options|ways|approaches)|alternatives|pros and cons|compare|trade-?offs?)\b/i.test(t),
  constraints: t => /\b(must|without|budget|deadline|keep|don'?t change|no new|within)\b/i.test(t),
  criteria: t => /\b((tests?|it|they|ci|build|suite|everything) (should |must |to )?pass(es)?|passing tests|all (tests )?green|(is|are|goes|turns|stays?) green|assert\w*|coverage)\b|expect\(/i.test(t),
  // Staging, prod, a dev server or a branch by name; not bare "main" or "local".
  env: t => /\b(staging|prod(uction)?|preprod|uat|dev (server|env\w*)|on dev|to dev)\b|\b(on|to|into|from) (main|master|develop)\b|\b(main|master|develop) branch\b|\bbranch [\w.]+[-/][\w./-]+|\b(feature|fix|release|hotfix)\/[\w.-]+/i.test(t),
  safety: t => /\b(dry[- ]run|confirm|ask (me )?before|backup|no force|careful)\b/i.test(t),
  reference: t => /\b(screenshot|figma|mock(up)?|like the|same as|similar to|reference)\b/i.test(t),
  states: t => /\b(empty|loading|error|zero|offline) states?\b|\b(loading|offline|dark mode|skeleton|spinner|no data)\b/i.test(t),
  goal: t => t.trim().split(/\s+/).length >= 8,
}

// The type of task, from the draft (2e review #1). A noun alone is weak:
// "post", "reply", "summary", "message" are often code or UI ("a POST
// endpoint", "a reply button"). Writing needs a writing verb with a writing
// noun, or a noun that is only ever writing (a DSR). When unsure it is code,
// which keeps the file and finish-line help.
const WRITE_NOUN = /\b(dsr|e-?mail|mail|message|msg|document|summary|brief|notes?|docs|documentation|post|reply|letter|announcement|report|changelog|readme|update|description|blog|article|proposal|memo|standup|recap|tweet|caption|minutes|faq)\b(\s+[\w-]+)?/gi
// The word after a writing noun that makes it a thing in the app.
const APP_THING = /^\s+(buttons?|cards?|screens?|pages?|endpoints?|api|routes?|text|toasts?|modals?|fields?|inputs?|forms?|handlers?|components?|templates?|notifications?|service|validation|functions?|requests?|queue|ids?|tables?|schema|models?|links?|icons?|views?|box|sections?|bar|banners?|popups?|dialogs?|lists?|feed|counter|badges?|tabs?|parser|sender|flow|logic|feature|system|login|signup|verification|state)$/i
const writingNoun = (t: string): boolean => [...t.matchAll(WRITE_NOUN)].some(m => !APP_THING.test(m[2] ?? ''))
// A writing verb leading the ask (fillers before it); Hinglish puts "likho",
// "bana do", "bhejo" after the noun.
const WRITE_LEAD = /^\s*(?:(?:please|pls|plz|can you|could you|now|also|and|ok|okay|so|hey|quickly|i want|i need|we need|need)[\s,]+)*(?:write(?: up)?|draft|compose|prepare|send|create|make|generate|give me|do|a|an)\b(.*)$/i
function writingAsk(t: string): boolean {
  const m = WRITE_LEAD.exec(t)
  if (m && writingNoun(m[1]!.trim().split(/\s+/).slice(0, 6).join(' '))) return true
  const hi = /^(.*)\b(likh\w*|bana\w*|bhej\w*)\b/i.exec(t)
  if (hi && writingNoun(hi[1]!)) return true
  return /\bsummari[sz]e\b/i.test(t)
}
// Nouns that are only ever writing.
const WRITING_ONLY = /\b(dsr|changelog|pr description|release notes|announcement|cover letter|status update|standup update|(e-?mail|mail|message|reply|letter) to (the |my |our )?(\w+ )?(client|team|manager|boss|lead|hr|ceo|customer|qa))\b/i
// "error handling" or "error state" is a feature, not a failure.
// Hint study 2026-12-18: people describe a bug by what they see ("not
// getting the push", "it says something went wrong", "the card breaks",
// "still says 40%"), rarely by "bug"; "no issue" is none.
const DEBUG = /\b(crash(es|ed|ing)?|bugs?|buggy|fails?|failing|failed|exception|not working|doesn'?t work|isn'?t working|stopped working|broken|breaks|breaking|blank screen|white screen|nahi chal|chal nahi|kaam nahi|nahi ho raha|issues?|(went|goes|going|gone) wrong|(is|are|looks?) wrong|it says|(it'?s|its|it is|it|still) (saying|showing|says|shows)|not (showing|loading|moving|opening|getting|receiving|recieving|seeing|appearing|updating|saving|reaching|clickable|visible|selected|triggering|firing|syncing)|(isn'?t|aren'?t|wasn'?t|doesn'?t|didn'?t|don'?t|can'?t|cant|dont|didnt) (show|load|open|get|see|appear|update|save|receive|recieve|go|work|fire)\w*)\b|\berrors?\b(?! (handling|handler|states?|messages?|pages?|boundar(y|ies)|toasts?|logging|codes?))/i
const NO_BUG = /\b(no|without( any)?|not an?) (issues?|bugs?|errors?|problems?)\b/gi
// Most specific first.
const RULES: [TaskType, (t: string) => boolean][] = [
  ['writing', writingAsk],
  // Reading logs is data, even when it looks for errors.
  ['data', t => /\b(check|read|look at|go through|analy[sz]e|grep|search) (the |our )?(server |error |app )?logs?\b/i.test(t)],
  ['debug', t => DEBUG.test(t.replace(NO_BUG, ' '))],
  ['review', t => /\b(code review|look at (my|the|this) (pr|changes|code))\b|\breview\b(?! (buttons?|cards?|screens?|pages?|sections?|stars?|ratings?|forms?|modals?))/i.test(t)],
  ['testing', t => /\b(write (a |the |some )?(unit |e2e |integration )?tests?|unit tests?|e2e|integration tests?|coverage|test (the|this|it)|tests? likh\w*)\b/i.test(t)],
  ['writing', t => WRITING_ONLY.test(t)],
  ['data', t => /\b(sql|quer(y|ies)|metrics?|analytics|how many|kitne|kitna|csv|stats|report numbers)\b|\b(in|from) (the |our )?(server |error |app )?logs?\b/i.test(t)],
  ['ops', t => /\b(deploy\w*|rebase|ci|pipeline|docker|kubernetes|k8s|staging|rollback|roll back|git push|cherry-pick)\b|\bpush(?! notifications?)( \w+){0,2} (to|changes|commits?|branch)\b|\bmerge (\w+ ){0,3}(branch|pr|into)\b|\b(create|new|switch|checkout)( a)? branch\b|\b(run|apply) (the )?migrations?\b|\brelease\b(?! notes)|\bprod(uction)?\b|\b(ota|apk|testflight|eas build|app store|play store)\b|\b(shareable|staging|release|dev(elopment)?|preview) (android |ios )?builds?\b|\binstall (the )?(\w+ )?builds?\b/i.test(t)],
  ['ui', t => /\b(ui|screens?|buttons?|layout|css|style|styling|padding|margin|spacing|align\w*|colou?rs?|cards?|modal|page|animation|font|icons?|toast|theme|navbar|header|footer|tab bar|dark mode)\b/i.test(t)],
  // Live run 2026-12-18: "first we need to research how we can integrate" is planning, not code.
  ['planning', t => /\b(plan|design|architecture|approach|strategy|how should (i|we)|best way|research\w*|reas[ea]+ch\w*|re\w{0,3}s\w{0,3}r?ch\w*|investigate|explore (how|the|options)|how (we|i) can|kaise (integrate|karein|kare|banaye))\b/i.test(t)],
  // Typo'd verbs still ask for a change ("impliment", "implmwnt", "intergrate").
  ['code', t => /\bimpl[a-z]*m[a-z]*t\w*|\bint[a-z]*gr[a-z]*t\w*/i.test(t) || /\b(fix|add|implement|refactor|build|create|change|update|remove|delete|rename|merge|extract|move|split|combine|replace|convert|integrate|support|handle|write|make|banao|karo|theek)\b/i.test(t)],
]

// Hint audit 2026-12-18: "what is left in the backend to make it ready" is
// a question, not a code change — "make" alone is no ask to change code. A
// question that only the catch-all code rule matched stays a question.
const WH_START = /^\s*(what|whats|what's|where|which|why|how|who|when|kya|kaise|kahan|kahaan|kyun|kyu|kyon|kaun|kab|kitna|kitne)\b/i
// Hint study 2026-12-18: a question about code, a screen or a deploy
// ("is this a big change?", "are we ready to merge?") asks for an answer,
// not a change: its checklist is a question's. (A polite ask, "can we make
// the tab glassy?", is a task and never reaches here as a question.)
const ANSWER_ONLY: ReadonlySet<TaskType> = new Set(['code', 'ui', 'ops', 'testing'])
export function taskTypeOf(draft: string, isQuestion: boolean): TaskType {
  for (const [type, is] of RULES) {
    if (!is(draft)) continue
    if (type === 'code' && isQuestion && WH_START.test(draft)) return 'question'
    if (isQuestion && ANSWER_ONLY.has(type)) return 'question'
    return type
  }
  return isQuestion ? 'question' : 'general'
}

// The draft names a file, a path or a place ("login page", "payments module").
export const namesPlace = (t: string): boolean => hasWhere(t)

// What the draft is missing, for its type, in order of importance.
export function missingPieces(draft: string, type: TaskType): Piece[] {
  return CHECKLIST[type].filter(p => !HAS[p](draft))
}

export const TASK_TYPES = Object.keys(CHECKLIST) as TaskType[]

// Live run 2026-12-18: mid-chat, "the flow we recently implemented" points at
// the work the chat just did: Claude has it, so no file or screen is asked for.
const BACK = /\b(recent(ly)?|just (did|made|built|added|changed|fixed|implemented|wrote)|current (flow|feature|change|work)|that we|we (did|made|built|added|changed|implemented|wrote)|implement\w*|above|earlier|same (flow|thing|one|as above)|previous|last (change|one|step)|abhi jo|jo (humne|maine|abhi)|wahi|upar wala)\b/i
export const refersBack = (t: string): boolean => BACK.test(t)

// What the draft misses for its type, mid-chat or not. Hint study
// 2026-12-18: 98% of real prompts are sent mid-chat, and half say "it",
// "this", "that" or "them" for what the chat is about; Claude has that
// context, so no file or screen is asked for.
export function missingFor(draft: string, type: TaskType, midChat: boolean): Piece[] {
  const chatHasIt = midChat && (refersBack(draft) || POINTER.test(draft) || /\b(that|these|those|them)\b/i.test(draft))
  return missingPieces(draft, type).filter(p => !(p === 'where' && chatHasIt))
}

// How each piece is asked for in the model's answer (its kind): the slot
// kinds keep their own; every other missing detail is a "shape" (a detail of
// what the ask should produce or cover).
export type PieceKind = 'where' | 'done' | 'error' | 'plan' | 'shape'
export const KIND_OF: Record<Piece, PieceKind> = {
  where: 'where', done: 'done', error: 'error', options: 'plan', constraints: 'plan', goal: 'plan',
  platform: 'shape', scope: 'shape', repro: 'shape', expected: 'shape', audience: 'shape', format: 'shape', length: 'shape', tone: 'shape',
  source: 'shape', depth: 'shape', focus: 'shape', output: 'shape', range: 'shape', criteria: 'shape', env: 'shape', safety: 'shape',
  reference: 'shape', states: 'shape',
}

// Types where "done when …" never fits (the answer is text, not a change).
export const NO_DONE: ReadonlySet<TaskType> = new Set(['writing', 'question', 'data', 'review', 'planning'])

// The pieces a text has (the person's own writing, for teaching).
export function piecesIn(text: string): Piece[] {
  return (Object.keys(HAS) as Piece[]).filter(p => p !== 'goal' && HAS[p](text))
}

// The free fallback line (0 tokens) when the model's answer is held back or
// late: what this type of task usually needs, from what the draft misses.
const TYPE_NAME: Record<TaskType, [string, string]> = {
  code: ['a code change', 'code change'], debug: ['a bug', 'bug'], writing: ['writing', 'likhne'], question: ['a question', 'sawaal'],
  review: ['a review', 'review'], data: ['data', 'data'], planning: ['planning', 'planning'], testing: ['tests', 'tests'],
  ops: ['deploy or git', 'deploy/git'], ui: ['UI', 'UI'], general: ['this', 'iske'],
}
// Live run 2026-12-18: "depth · source · format" read as jargon. What to add,
// in plain words, the piece that keeps facts true first.
const ASK: Partial<Record<Piece, string>> = {
  source: 'where to look (KB, code, git)', depth: 'overview or detail', format: 'list, table or short answer',
  where: 'the file or screen (@)', done: 'what "done" looks like', platform: 'which platforms', scope: 'what to leave alone',
  error: 'the exact error', repro: 'steps to reproduce', expected: 'what should happen instead', audience: 'who will read it',
  length: 'how long', tone: 'the tone', focus: 'what to check (bugs, security, speed)', output: 'the output (table, list, number)',
  range: 'the time range', options: 'a few options with trade-offs', constraints: 'what must not change', criteria: 'what must pass',
  env: 'which environment (staging, prod)', safety: 'dry run or confirm first', reference: 'a screenshot or "same as …"', states: 'empty, loading and error states',
}
const FIRST: readonly Piece[] = ['source', 'error', 'where', 'repro']
export function checklistLine(type: TaskType, missing: readonly Piece[], lang: string, prefix = ''): string | null {
  const ranked = [...missing.filter(p => FIRST.includes(p)).sort((a, b) => FIRST.indexOf(a) - FIRST.indexOf(b)), ...missing.filter(p => !FIRST.includes(p))]
  const top = ranked.filter(p => p !== 'goal').slice(0, 3)
  if (top.length < 1) return null
  const names = top.map(p => ASK[p] ?? PIECE[p].label.replace(/^\+ /, '')).join(' · ')
  return lang === 'hinglish'
    ? `◆ ${prefix}behtar jawab ke liye add karo: ${names}`
    : `◆ ${prefix}for a better ${type === 'question' || type === 'data' ? 'answer' : 'result'}, add: ${names}`
}

// A best version for a task with no files (writing, a question, data…) is
// strong when it adds at least two checklist pieces the draft lacked.
export function piecesAdded(best: string, draft: string): number {
  const had = new Set(piecesIn(draft))
  return piecesIn(best).filter(p => !had.has(p) && p !== 'where').length
}

// Types whose checklist has no file or screen: never offer a file.
export const NO_WHERE: ReadonlySet<TaskType> = new Set(TASK_TYPES_ALL().filter(t => !CHECKLIST[t].includes('where')))
function TASK_TYPES_ALL(): TaskType[] { return Object.keys(CHECKLIST) as TaskType[] }
