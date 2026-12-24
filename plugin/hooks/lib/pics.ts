// Small pictures for the app's cards and panel, as SVG. Mid tones that read on
// a light and on a dark app. Pure; nothing the person wrote goes in one.
export const INK = { orange: '#d9632f', amber: '#d29a2a', blue: '#5a8fc4', green: '#2e9e5b', red: '#d14b3d', grey: '#8d8d88' } as const
const n1 = (n: number): string => String(Math.round(n * 10) / 10)
const svg = (w: number, h: number, body: string): string => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">${body}</svg>`

// One bar in parts, as wide as their share; a tiny one still shows.
export function bar(parts: readonly { n: number; color: string }[], w = 420, h = 14): string {
  const all = parts.filter(p => p.n > 0)
  const total = all.reduce((s, p) => s + p.n, 0)
  if (total <= 0) return svg(w, h, `<rect width="${w}" height="${h}" rx="${h / 2}" fill="${INK.grey}" opacity=".3"/>`)
  const wide = all.map(p => Math.max(6, (p.n / total) * w))
  const fit = w / wide.reduce((s, x) => s + x, 0)
  let x = 0
  const rects = all.map((p, i) => {
    const r = `<rect x="${n1(x)}" width="${n1(Math.max(1, wide[i]! * fit - 2))}" height="${h}" fill="${p.color}"/>`
    x += wide[i]! * fit
    return r
  }).join('')
  return svg(w, h, `<clipPath id="r"><rect width="${w}" height="${h}" rx="${h / 2}"/></clipPath><g clip-path="url(#r)">${rects}</g>`)
}

export const levelColor = (left: number): string => (left > 40 ? INK.green : left > 20 ? INK.amber : INK.red)
export function battery(left: number, w = 190): string {
  const v = Math.max(0, Math.min(100, left))
  return svg(w + 6, 22, `<rect x="1" y="1" width="${w - 2}" height="20" rx="6" fill="none" stroke="${INK.grey}" stroke-width="2"/><rect x="${w + 1}" y="7" width="3" height="8" rx="1.5" fill="${INK.grey}"/><rect x="4" y="4" width="${n1(Math.max(2, ((w - 8) * v) / 100))}" height="14" rx="3" fill="${levelColor(v)}"/>`)
}

// How much of a usual day is used: green under it, amber past it, red far past.
export function meter(share: number, w = 190): string {
  const v = Math.max(0, Math.min(1, share))
  return svg(w, 22, `<rect x="0" y="5" width="${w}" height="12" rx="6" fill="${INK.grey}" opacity=".28"/><rect x="0" y="5" width="${n1(Math.max(v > 0 ? 6 : 0, w * v))}" height="12" rx="6" fill="${share <= 1 ? INK.green : share <= 1.5 ? INK.amber : INK.red}"/>`)
}

// Last bar solid, the ones before it pale.
export function spark(values: readonly number[], h = 38): string {
  const max = Math.max(1, ...values)
  return svg(values.length * 15, h, values.map((v, i) => { const t = Math.max(3, (v / max) * h); return `<rect x="${i * 15}" y="${n1(h - t)}" width="11" height="${n1(t)}" rx="3" fill="${INK.orange}" opacity="${i === values.length - 1 ? 1 : 0.35}"/>` }).join(''))
}

export const dots = (n: number): string => svg(86, 15, [0, 1, 2, 3, 4].map(i => `<circle cx="${8 + i * 17.5}" cy="7.5" r="5.5" fill="${i < n ? INK.orange : 'none'}" stroke="${INK.orange}" stroke-width="2"/>`).join(''))

// This week as a line over its shade, last week dashed, the picked day marked.
export function chart(now: readonly number[], old: readonly number[], at: number, w = 336, h = 118): string {
  const max = Math.max(1, ...now, ...old)
  const X = (i: number) => 14 + (i * (w - 28)) / Math.max(1, now.length - 1)
  const Y = (v: number) => h - 8 - (v / max) * (h - 26)
  const path = (a: readonly number[]) => a.map((v, i) => `${i ? 'L' : 'M'}${n1(X(i))} ${n1(Y(v))}`).join('')
  return svg(w, h, `<path d="${path(now)}L${n1(X(now.length - 1))} ${h - 8}L${n1(X(0))} ${h - 8}Z" fill="${INK.orange}" opacity=".16"/><path d="${path(old)}" fill="none" stroke="${INK.grey}" stroke-width="1.6" stroke-dasharray="3 4"/><path d="${path(now)}" fill="none" stroke="${INK.orange}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/><line x1="${n1(X(at))}" x2="${n1(X(at))}" y1="8" y2="${h - 8}" stroke="${INK.grey}" opacity=".5"/><circle cx="${n1(X(at))}" cy="${n1(Y(now[at] ?? 0))}" r="6" fill="${INK.orange}" stroke="#ffffff" stroke-width="2.5"/>`)
}
