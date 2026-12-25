// yescoach's contract: the values it keeps in the session ($.state).

// The first-run band: idle, reading (with progress and when the read began),
// failed, or one line once the report is written (`opened`: in the browser).
export type Band =
  | { phase: 'idle' }
  | { phase: 'failed' }
  | { phase: 'reading'; done: number; total: number; startedAt: number }
  | { phase: 'brief'; opened?: boolean }

// Drawn over the band while it shows: the one-time welcome.
export type Overlay = { kind: 'welcome' } | null

// Why a turn took the tokens it did, worked out from its usage and the
// engine's /context breakdown (lib/why): what was re-read from cache over all
// its steps, what was read new, the answer; the tokens with re-reads counted
// at a tenth (`afterCache`); the main loop's steps and the tools they ran
// (`shell`: all shell commands); `agents`: the subagents' tokens, each read
// in a chat of its own (in the total, never in `reread`). `setup` and
// `conversation` split ONE re-read (when the breakdown gave it); `fill`: the
// window's percent in use.
export type WhyBreakdown = {
  total: number
  reread: number
  fresh: number
  output: number
  afterCache?: number
  steps?: number
  tools?: number
  shell?: boolean
  agents?: number
  setup?: { tools: number; skills: number; mcp: number; memory: number; system: number }
  conversation?: number
  fill?: number
}

// One scored prompt's why, kept to draw on request: its breakdown, the prompt
// (as typed; quoted short, links hidden, when drawn) and the heaviest skills
// or connected tools (`pdf skill 6k`). Never sent to the model.
// A prompt that came from the coach's better prompt (sent with Use better, or
// put in the box with Edit and sent from there), with the person's usual for
// similar asks as the ?? box showed it (absent: under 8 similar).
// A playbook idea as shown: its id (to mute), the idea, its docs link, and a
// "For you" line only where 8+ of the person's prompts back it.
export type ShownIdea = { id: string; idea: string; link: string; personal?: string }

export type CoachUse = { via: 'better' | 'edited'; usual?: ReviewOutcome }

export type WhyView = { breakdown: WhyBreakdown; prompt: string; heaviest: string[]; coach?: CoachUse; idea?: ShownIdea; modelTip?: string }

// What the band's why shows: a prompt's why, a line that none is scored yet, or nothing.
// `tip`: Why? on a playbook tip — its id (to mute) and its lines.
export type WhyOpen = { view: WhyView } | { none: true } | { tip: { ideaId: string; rows: string[] } } | null

// The score of one of the person's own prompts, drawn on its message row
// (`messageId`, when the row was found) and on the turn's closing line
// (`durationMs`); never sent to the model.
export type MessageScore = {
  messageId?: string
  // When its turn began: which closing line took it.
  at?: number
  durationMs: number
  tokens: number
  // The tokens with cached re-reads counted at a tenth (`≈70k tokens`).
  afterCache?: number
  // The prompt's kind (`ui`, `chat`...): the score compares within it.
  kind?: 'ui' | 'bugfix' | 'feature' | 'docs' | 'git' | 'research' | 'chat'
  score: { stars: 1 | 2 | 3 | 4 | 5; cheaperThanPct: number; n: number; fixupRate: number } | null
  // Why it took those tokens; absent on a score kept before this was kept.
  why?: WhyView
}

// How the person's own similar past prompts went (lib/review outcomeOf): how
// many, the share followed by a fix-up (0 to 1), their median tokens, and
// their median after cache where each past turn kept it.
export type ReviewOutcome = { n: number; fixupsPerPrompt: number; medianTokens: number; medianAfterCache?: number }

// A question the check asks when only the person can tell (lib/asking): the first
// option is the guess already in the better prompt. `picked`, `own`: their answer.
export type AskShown = { question: string; gap: 'target' | 'goal' | 'scope' | 'behaviour' | 'look'; options: { label: string; line: string }[]; picked?: number; own?: string }

// Check before you send: a prompt that ended with the trigger was dropped (it
// never reached Claude); the band shows the side model's review of `draft`
// (the prompt without the trigger) while it runs, once it came, or that it
// failed. `id` tells one review from the next, so a late answer draws nothing.
export type ReviewState = {
  phase: 'thinking' | 'ready' | 'failed'
  draft: string
  review?: { good: string; add: string; better: string; kept?: 'rewrite' | 'top' | 'extra' | 'none'; yours?: ReviewOutcome; wentOk?: ReviewOutcome; idea?: ShownIdea; modelTip?: string; way?: WayShown; often?: true; ask?: AskShown }
  id: number
  // The draft has `@file` mentions or attachments: it goes back by the box.
  hasRefs?: true
  // Pictures or files came with it: the prompt itself waits, and goes on with them.
  held?: true
  // The box no longer holds this draft: the advice stays, its buttons go.
  stale?: true
  // Edit could put the text neither in the box nor as its suggestion.
  notPlaced?: true
  // Added lines the person took out, by their place.
  off?: number[]
  // Use better or Use mine could not send it: the review is back.
  notSent?: true
}

// `/coach hints`: the band with the last hints shown, each with a 👎; null
// while closed. Lines only (our values filled in), never a draft.
// Live hint above the box (works on every surface): its line, and whether it can be added or has a full rewrite.
// `base`: the draft it was made for (yescoach-keys reads it). `painted`: the box shows it too. `ending`: what Add puts in.
// `text`: the suggested prompt itself; `adds`: the pieces put under it, each on or off; `way`: a better way for this draft.
export type LiveHint = { line: string; add: boolean; best: boolean; base: string; painted: boolean; ending?: string; text?: string; adds?: { piece: string; text: string; on: boolean }[]; way?: WayShown } | null
// A better way to do the task (lib/ways): the skill or feature, and why it fits.
export type WayShown = { id: string; title: string; what: string; button: string; why: string; act: { kind: 'command'; text: string } | { kind: 'add'; text: string } | { kind: 'chat'; what: 'clear' | 'compact' } | { kind: 'tell'; app: string; terminal: string } }
// "Not helpful?": what it was about, then what changed. `id`: it can be known already.
export type FeedbackAbout = { kind: string; draft: string; said: string; id?: string; name?: string; idea?: string; move?: string }
export type FeedbackOpen = { phase: 'ask'; about: FeedbackAbout } | { phase: 'saved'; line: string } | null
// How the coach is drawn beside the box (yescoach-keys), and his passing face.
export type Look = { coach: boolean; moves: boolean; quiet: boolean } | null
// `think`: the AI reads the draft now; `good`: it had nothing to add.
export type MoodNow = 'read' | 'happy' | 'wink' | 'think' | 'good' | null
// The quiet line that a lesson is ready.
export type LessonOffer = { line: string } | null
// My week, worked out by lib/week from the person's own days (numbers, and one
// short scrubbed prompt for each reason, in memory only).
export type WeekView = {
  days: { name: string; redos: number; tokens: number; oldRedos: number; oldTokens: number; note: string }[]
  redos: number
  oldRedos: number | null
  tokens: number
  oldTokens: number | null
  reasons: { id: 'done' | 'where' | 'many' | 'other'; n: number; example: string }[]
  habits: { name: string; dots: number; say: string }[]
  used: number
  skipped: number
}
// The coach's panel: its page and what is on it, worked out as it opens.
// Ask Coach: the question, what he looks up, and his answer. `band`: drawn above
// the box, not in the panel. In memory only.
export type AskState = {
  phase: 'write' | 'consent' | 'look' | 'answer' | 'failed'
  question?: string
  band?: true
  // Each thing he looked at: `ok` once it is over.
  steps?: { text: string; ok?: boolean }[]
  answer?: { fits: boolean; title: string; more: string; suggest: { name: string; by: string; why: string; first: string; source: string; unread?: true }[]; prompt: string; ask?: { question: string; options: string[] }; notChecked: string }
  // Every lookup failed.
  offline?: true
  lookups?: number
  tokens?: number
  used?: true
  copied?: boolean
}
export type PanelPage = 'now' | 'learn' | 'week' | 'settings' | 'know' | 'guide' | 'ask'
export type PanelState = {
  page: PanelPage
  loading?: true
  // The chats were never read: nothing to show about the person yet.
  fresh?: true
  saved?: { total: number; days: number[] } | null
  today?: { n: number; usual: number | null }
  lesson?: { id: string; title: string; tryNow: string; example?: string }
  skills?: { name: string; what: string }[]
  week?: WeekView
  // My week: what the chart shows, the picked day, the open reason.
  show?: 'redos' | 'tokens'
  at?: number
  open?: string
  often?: 'quiet' | 'normal' | 'more'
  on?: Partial<Record<string, boolean>>
  rows?: { id: string; text: string; from: string }[]
}
// `/coach doctor` while open: what was seen to work (null: not tried yet).
export type DoctorOpen = { typing: boolean; change: boolean; fill: boolean | null; read: boolean | null; panel: string | null; coach: boolean | null; gutter: number | null; asked: string | null; surfaces: string[]; version: string } | null
// The spinner's tip, shown by yescoach-keys; null for none.
export type SpinnerTip = { id: string; label: string; text: string } | null
// A key the yescoach-keys plugin took on a hint (keys/types Press).
export type KeyPress = { key: 'right' | 'tab' | 'escape' | 'coach'; ctrl: boolean; n: number }
export type HintsBand = { rows: { id: string; kind: string; ref?: string; line: string; ts: number }[] } | null

// Plan 3: the guard band. A prompt held before it goes (its text kept to put
// back), or a live alarm on a running turn; null while none.
export type GuardBand = { id: 'full' | 'cold' | 'paste' | 'repeat' | 'model' | 'circles' | 'wander' | 'scope'; title: string; detail?: string; choices: { key: string; label: string }[] }
export type GuardHeld = { band: GuardBand; text: string; hasRefs: boolean; when: 'send' } | { band: GuardBand; turnId: string; when: 'live' } | null

// 5b: the `/coach me` card: today's pick (ids and the move's own words; the person's excerpt only in memory).
export type CardOpen = { id: string; hook: string; example?: string; tryNow: string } | null

// 4d: the `/coach me` lesson in the band (lib/lesson): its item, title, lines
// and official page; null while none. Fixed words and numbers, never a prompt.
export type LessonOpen = { id: string; title: string; lines: string[]; link: string } | null

declare module 'claude-code' {
  interface PluginState {
    'yescoach-keys': { press: KeyPress; ready: boolean }
    yescoach: {
      band: Band
      overlay: Overlay
      showHint: boolean
      // The engine's last context percent read (SessionContextUsage.percent), kept for a draw where the engine cannot be asked; null while none.
      contextPct: number | null
      // Whether the meter says what context means, decided once a session.
      contextMeaning: boolean | null
      // Whether the person's settings name a statusLine of their own; null
      // while unknown (not read yet, or the read was refused).
      statusLineTaken: boolean | null
      // The latest scores, newest last.
      scores: MessageScore[]
      // The why shown in the band, until the person's next message or Close.
      why: WhyOpen
      // The `??` review in the band, until a button, the person's next
      // message, or another coach message takes the band; null while none.
      review: ReviewState | null
      // The `/coach hints` band, until Close or the person's next message.
      hints: HintsBand
      // A guard's band (Plan 3), until a choice, Close or Esc.
      guard: GuardHeld
      // 4d: the /coach me lesson, until a button or the person's next message.
      livehint: LiveHint
      tip: SpinnerTip
      doctor: DoctorOpen
      lesson: LessonOpen
      // 5b: the /coach me card (today's pick), until a button or the next message.
      card: CardOpen
      feedback: FeedbackOpen
      look: Look
      mood: MoodNow
      offer: LessonOffer
      panel: PanelState
      ask: AskState
      // Better ways for the prompt at hand (at most two), for the panel.
      ways: { draft: string; list: WayShown[] }
    }
  }
}
