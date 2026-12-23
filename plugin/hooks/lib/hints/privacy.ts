// Live hints v2 §7.1: when AI hints are off. Checked before every call from
// values read just then (data rules can change mid-session). Pure.

export type HintMode = { mode: 'ai' } | { mode: 'ask' } | { mode: 'local' | 'off'; reason: string }

export type PrivacyInput = {
  liveHints: boolean
  aiHints: boolean
  screenReader?: boolean
  // This process is a client of a session elsewhere: virtual text is not drawn.
  remote?: boolean
  // SessionInfo.dataRules: only `[]` allows a call.
  dataRules?: readonly string[]
  // The context breakdown's isPersistedOffBox: only `false` allows a call.
  offBox?: boolean
  quietToday: boolean
  hintsOff: boolean
  // The person's one answer to "send unsent drafts to the small model?".
  consent?: 'yes' | 'no'
}

export function hintMode(i: PrivacyInput): HintMode {
  if (!i.liveHints) return { mode: 'off', reason: 'liveHints off' }
  if (i.hintsOff) return { mode: 'off', reason: '/coach hints off' }
  if (i.quietToday) return { mode: 'off', reason: '/coach quiet' }
  if (i.screenReader) return { mode: 'off', reason: 'screen reader' }
  if (i.remote) return { mode: 'off', reason: 'remote host' }
  if (!i.aiHints) return { mode: 'local', reason: 'aiHints off' }
  if (i.dataRules === undefined) return { mode: 'local', reason: 'data rules unknown' }
  if (i.dataRules.length > 0) return { mode: 'local', reason: `data rules: ${i.dataRules.join(',')}` }
  if (i.offBox !== false) return { mode: 'local', reason: 'remote control' }
  if (i.consent === 'no') return { mode: 'local', reason: 'said no to sending drafts' }
  if (i.consent !== 'yes') return { mode: 'ask' }
  return { mode: 'ai' }
}
