// Security (audit H1): text from a model or from history is drawn, put in the
// box or sent only after this. It removes terminal escapes (colour, OSC links,
// titles), control characters, and the characters a person cannot see but a
// model reads: zero-width, bidi overrides and isolates, variation selectors,
// and Unicode tag characters (hidden "ASCII smuggling").
const ESC = /\u001b(?:\[[0-?]*[ -/]*[@-~]|\][^\u0007\u001b]*(?:\u0007|\u001b\\)|[@-Z\\-_])|\u009b[0-?]*[ -/]*[@-~]/g
const HIDDEN = /[\u0000-\u0008\u000B-\u001F\u007F-\u009F\u00AD\u034F\u061C\u115F\u1160\u17B4\u17B5\u180B-\u180F\u200B-\u200F\u202A-\u202E\u2060-\u206F\u3164\uFE00-\uFE0F\uFEFF\uFFA0\uFFF9-\uFFFB]|[\u{E0000}-\u{E007F}\u{E0100}-\u{E01EF}]/gu

export const cleanText = (s: string): string => s.replace(ESC, '').replace(HIDDEN, '')

// A line that would run as a command in the box (`/…`, `!…` shell, `#…` memory),
// also behind look-alikes (／ ！ ＃) or a hidden first character.
export const isCommandLike = (s: string): boolean => /^\s*[/!#]/.test(cleanText(s).normalize('NFKC'))
