// What the person turned on or off for the coach, and how often he speaks up.
// Live suggestions and warnings keep their older switches (`/coach hints`,
// `/coach guards`), so both ways change the same thing. Pure.
export type Often = 'quiet' | 'normal' | 'more'
export type Settings = { often: Often; review: boolean; questions: boolean; ways: boolean; lessons: boolean; score: boolean; coach: boolean; moves: boolean; evening?: boolean; online?: boolean }
export const DEFAULTS: Settings = { often: 'normal', review: true, questions: true, ways: true, lessons: true, score: true, coach: true, moves: true }

export type SwitchId = 'live' | 'warnings' | 'review' | 'questions' | 'ways' | 'lessons' | 'score' | 'evening' | 'coach' | 'moves' | 'online'
export const SWITCHES: readonly { id: SwitchId; name: string; what: string }[] = [
  { id: 'live', name: 'Live suggestions', what: 'While you type' },
  { id: 'review', name: 'Full check', what: '?? and the button' },
  { id: 'questions', name: 'Questions', what: 'Only when ?? cannot tell what you want' },
  { id: 'ways', name: 'Better ways', what: 'Skills and features' },
  { id: 'online', name: 'Search the web', what: 'Off: Ask Coach reads only Claude’s docs' },
  { id: 'lessons', name: 'Lessons', what: 'At most one a day' },
  { id: 'warnings', name: 'Warnings', what: 'Full chat, big paste' },
  { id: 'score', name: 'Score', what: 'Under your messages' },
  { id: 'evening', name: 'Evening report', what: 'One line a day' },
  { id: 'coach', name: 'Coach picture', what: 'Beside the message box' },
  { id: 'moves', name: 'Coach moves', what: 'Blinks and expressions' },
]
export const OFTEN: readonly Often[] = ['quiet', 'normal', 'more']

export function parseSettings(v: unknown): Settings {
  const o = v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : {}
  const flag = (k: keyof Settings): boolean => (typeof o[k] === 'boolean' ? (o[k] as boolean) : (DEFAULTS[k] as boolean))
  return {
    often: OFTEN.includes(o.often as Often) ? (o.often as Often) : DEFAULTS.often,
    review: flag('review'), questions: flag('questions'), ways: flag('ways'), lessons: flag('lessons'), score: flag('score'), coach: flag('coach'), moves: flag('moves'),
    ...(typeof o.evening === 'boolean' ? { evening: o.evening } : {}),
    // Not set: he asks before the first time.
    ...(typeof o.online === 'boolean' ? { online: o.online } : {}),
  }
}

export const lessOften = (o: Often): Often => (o === 'more' ? 'normal' : 'quiet')
// How long he waits after typing stops, how many suggestions a chat may show,
// and how sure the model must be of a better way (live, full check).
export const PACE: Record<Often, { pause: number; shown: number; fitLive: number; fitCheck: number }> = {
  quiet: { pause: 1.5, shown: 5, fitLive: 3, fitCheck: 3 },
  normal: { pause: 1, shown: 15, fitLive: 2, fitCheck: 2 },
  more: { pause: 1, shown: 30, fitLive: 2, fitCheck: 2 },
}
