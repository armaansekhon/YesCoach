// The coach. FACE: his picture, for the card and the panel (docs/coach.svg, the
// face alone, nothing hidden or moving). BLOCKS: drawn in cells for beside the
// message box, where no picture may go: two square dots in each character
// (`▀`: its color above, its background below).
export const FACE = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="40 18 160 152"><ellipse cx="110" cy="312" rx="62" ry="8" fill="#000" opacity=".15" /><g><g><rect x="82" y="246" width="24" height="54" rx="10" fill="#2b3142" /><path d="M68 304 Q70 292 94 292 Q108 292 108 304 Z" fill="#f7f2ea" /><path d="M76 299 h24" stroke="#e8743f" stroke-width="3" /></g><g><rect x="114" y="246" width="24" height="54" rx="10" fill="#2b3142" /><path d="M112 304 Q112 292 126 292 Q150 292 152 304 Z" fill="#f7f2ea" /><path d="M120 299 h24" stroke="#e8743f" stroke-width="3" /></g><path d="M64 168 Q68 148 92 146 L128 146 Q152 148 156 168 L170 244 Q110 274 50 244 Z" fill="#e8743f" /><path d="M60 236 Q110 262 160 236" stroke="#b9552a" stroke-width="5" fill="none" opacity=".6" /><path d="M110 150 L110 258" stroke="#b9552a" stroke-width="3" /><path d="M66 170 L56 238" stroke="#f7f2ea" stroke-width="5" /><path d="M154 170 L164 238" stroke="#f7f2ea" stroke-width="5" /><path d="M92 146 L110 166 L128 146 Z" fill="#f7f2ea" /><g><path d="M95 150 L110 186 L125 150" fill="none" stroke="#f7f2ea" stroke-width="2.2" /><rect x="103" y="183" width="22" height="11" rx="4" fill="#cfd5dc" /><circle cx="106" cy="189" r="7" fill="#cfd5dc" /><circle cx="106" cy="189" r="2.5" fill="#8a929c" /></g><g><path d="M72 170 Q48 192 58 220" stroke="#e8743f" stroke-width="21" stroke-linecap="round" fill="none" /><g transform="rotate(-9 52 222)"><rect x="26" y="194" width="48" height="60" rx="5" fill="#8a5a35" /><rect x="31" y="202" width="38" height="47" rx="2" fill="#fbf6ee" /><path d="M36 212h26M36 220h20M36 228h26M36 236h14" stroke="#b0a696" stroke-width="2.6" stroke-linecap="round" /><path d="M52 238 l4 4 8-10" stroke="#e8743f" stroke-width="3" fill="none" stroke-linecap="round" /><rect x="41" y="189" width="18" height="9" rx="3" fill="#cfd5dc" /></g><circle cx="62" cy="222" r="10" fill="#f3c9a2" /></g><g><circle cx="52" cy="100" r="12" fill="#e6ae86" /><circle cx="168" cy="100" r="12" fill="#e6ae86" /><ellipse cx="110" cy="98" rx="58" ry="60" fill="#f3c9a2" /><path d="M60 112 Q66 158 110 160 Q154 158 160 112 Q150 146 110 148 Q70 146 60 112Z" fill="#d9a47f" opacity=".55" /><path d="M50 88 Q48 30 110 28 Q172 30 170 88 Q110 72 50 88Z" fill="#24211d" /><path d="M51 85 Q110 70 169 85" stroke="#e8743f" stroke-width="6" fill="none" /><path d="M106 80 Q158 66 198 82 Q192 95 152 93 Q126 91 106 88Z" fill="#171512" /><circle cx="110" cy="29" r="5" fill="#e8743f" /><text x="99" y="63" font-family="Georgia,serif" font-weight="700" font-size="22" fill="#e8743f">C</text><circle cx="74" cy="122" r="8" fill="#f2a98c" opacity=".45" /><circle cx="146" cy="122" r="8" fill="#f2a98c" opacity=".45" /><g><ellipse cx="88" cy="98" rx="12" ry="13" fill="#fff" /><ellipse cx="132" cy="98" rx="12" ry="13" fill="#fff" /><circle cx="91" cy="100" r="6.5" fill="#1d1a15" /><circle cx="135" cy="100" r="6.5" fill="#1d1a15" /><circle cx="93" cy="97" r="2" fill="#fff" /><circle cx="137" cy="97" r="2" fill="#fff" /></g><path d="M73 78 Q87 70 101 76" stroke="#3a2718" stroke-width="9" stroke-linecap="round" fill="none" /><path d="M119 76 Q133 70 147 78" stroke="#3a2718" stroke-width="9" stroke-linecap="round" fill="none" /><ellipse cx="114" cy="118" rx="15" ry="12" fill="#e79c78" /><ellipse cx="109" cy="114" rx="4" ry="3" fill="#fff" opacity=".5" /><path d="M78 134 Q94 120 110 130 Q126 120 142 134 Q134 142 110 136 Q86 142 78 134Z" fill="#5b3a22" /><path d="M96 146 Q110 157 124 146" stroke="#7a3322" stroke-width="4.5" fill="none" stroke-linecap="round" /></g></g></svg>'

const K = '#45403a', O = '#e8743f', S = '#f3c9a2', E = '#d9a47f', M = '#5b3a22', W = '#ffffff', B = '#1d1a15', N = '#e79c78', C = '#f7f2ea', L = '#7a3322'
const INK: Record<string, string> = { K, O, S, E, M, W, B, N, C, L }
export type Mood = 'calm' | 'happy' | 'think'
const TOP = [
  '......KKOKK.....',
  '....KKKKKKKKK...',
  '...KKKKOOKKKKK..',
  '...KKKKOKKKKKK..',
  '...OOOOOOOOOOO..',
  '...KKKKKKKKKKKKK',
  '..ESSSSSSSSSSSE.',
]
const EYES: Record<Mood, string[]> = {
  calm: ['..ESSWBSSSWBSSE.', '..ESSWBSSSWBSSE.'],
  happy: ['..ESSBBSSSBBSSE.', '..ESBSSBSBSSBSE.'],
  think: ['..ESSBWSSSBWSSE.', '..ESSWWSSSWWSSE.'],
}
const LOW = [
  '...SSSSNNNSSSS..',
  '...SMMMMMMMMMS..',
  '...MMSSSSSSSMM..',
  '....SSSLLLSSS...',
  '....OCCSSSCCO...',
  '..OOOOOCCCOOOOO.',
  '.OOOOOOOCOOOOOOO',
]
// The rows of cells: each a run of [text, color above, color below].
export type Cell = { fg?: string; bg?: string; ch: '▀' | '▄' | ' ' }
export function blocks(mood: Mood): Cell[][] {
  const px = [...TOP, ...EYES[mood], ...LOW]
  const out: Cell[][] = []
  for (let y = 0; y < px.length; y += 2) {
    const a = px[y]!, b = px[y + 1] ?? '.'.repeat(a.length)
    out.push([...a].map((t, x): Cell => {
      const up = INK[t], down = INK[b[x]!]
      if (up && down) return { ch: '▀', fg: up, bg: down }
      return up ? { ch: '▀', fg: up } : down ? { ch: '▄', fg: down } : { ch: ' ' }
    }))
  }
  return out
}
