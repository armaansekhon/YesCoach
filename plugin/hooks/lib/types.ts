export type Usage = { input: number; output: number; cacheRead: number; cacheCreate: number }

export type TranscriptEvent =
  | { kind: 'prompt'; ts: string; sessionId: string; text: string }
  // One assistant line. Claude Code writes each content block of a response as
  // its own line, all with the response's id and usage: count it once per id.
  | { kind: 'reply'; ts: string; sessionId: string; usage: Usage; model: string; messageId?: string; requestId?: string }
  | { kind: 'tool'; ts: string; sessionId: string; name: string; input: Record<string, unknown> }
  | { kind: 'interrupt'; ts: string; sessionId: string }
  | { kind: 'compact'; ts: string; sessionId: string }
  // 4d: a name the ladder reads (lib/parse marks): a slash command, a pasted
  // picture, plan mode, a worktree, a CLAUDE.md read. Never words. `ts` is ''
  // where the line has no time (it is then for the whole chat).
  | { kind: 'mark'; ts: string; sessionId: string; name: string }

export type Kind = 'ui' | 'bugfix' | 'feature' | 'docs' | 'git' | 'research' | 'chat'

export type Turn = {
  id: string
  sessionId: string
  project: string
  ts: string
  excerpt: string
  promptChars: number
  ctxAtSend: number
  tokens: number
  toolCalls: number
  agents: number
  kind: Kind
  files: string[]
  interrupted: boolean
  fixup: boolean
  model: string
  // The tools its steps ran, by name, once each; 'Bash:bg' for a command run in
  // the background, 'Bash:test' for a test run (lib/ideas: what is new to
  // them). Absent on a turn stored before.
  tools?: string[]
  // 4d: names the ladder reads, once each, sorted (lib/parse marks): built-in
  // slash commands by name, `/custom` for any other, `image`, `plan`,
  // `worktree`, `claude-md`. Absent when none, or on a turn stored before.
  marks?: string[]
  // What it cost, in relative units (lib/why costOf: cache reads weighted
  // 0.1); absent on a turn stored before costs were kept.
  cost?: number
  // Its tokens with cached re-reads counted at a tenth (lib/why
  // afterCacheOf), as the score says them; absent on a turn stored before.
  afterCache?: number
  // The transcript files (`project/fileId`) that hold this prompt: a resumed or
  // forked session copies earlier lines into another file. Unset means the
  // file named by its own project and session.
  srcs?: string[]
}

export type Estimate = { n: number; p10: number; median: number; p90: number }
export type Score = { stars: 1 | 2 | 3 | 4 | 5; cheaperThanPct: number; n: number; fixupRate: number }

// Check before you send (`??`): how the person's own similar past prompts went
// (n of them, the share followed by a fix-up, their median tokens, and after
// cache where each kept it), and the side model's review of the draft.
export type ReviewOutcome = { n: number; fixupsPerPrompt: number; medianTokens: number; medianAfterCache?: number }
// `kept`: a long draft's review, and how much of `better` is rewritten (lib/review LongReview).
export type Review = { good: string; add: string; better: string; kept?: 'rewrite' | 'top' | 'extra' | 'none'; yours?: ReviewOutcome; wentOk?: ReviewOutcome }
