// 5b: the study page — every move and principle, studied offline. Data only in its JSON block.
import { expect, test } from 'claude-code/testing'
import type { Move } from './lib/moves'
import { MOVES } from './lib/moves-data'
import { STUDY_JS } from './lib/report-js'
import { buildStudyPage } from './lib/study-page'

type Item = { id: string; track: string; category: string; study: { go_deeper: { url: string }[] } }
const dataOf = (html: string): string => {
  const m = /<script type="application\/json" id="data">([\s\S]*?)<\/script>/.exec(html)
  if (!m) throw new Error('no data block')
  return m[1]!
}
const outside = (html: string): string => html.replace(/<script type="application\/json" id="data">[\s\S]*?<\/script>/, '')

test('5b study page: every move id is in the data, each with its study', () => {
  const html = buildStudyPage(MOVES, null)
  const d = JSON.parse(dataOf(html)) as { items: Item[]; highlight: string | null }
  expect(d.items.map(i => i.id).sort()).toEqual(MOVES.map(m => m.id).sort())
  expect(d.highlight).toBe(null)
  expect(html).not.toMatch(/NaN|undefined/)
})

test('5b study page: the highlighted pick comes first; the rest keep features before principles', () => {
  const p = MOVES.find(m => m.track === 'principle')!
  const d = JSON.parse(dataOf(buildStudyPage(MOVES, p.id))) as { items: Item[]; highlight: string }
  expect(d.items[0]!.id).toBe(p.id)
  expect(d.highlight).toBe(p.id)
  const rest = d.items.slice(1).map(i => i.track)
  expect(rest.indexOf('principle')).toBeGreaterThan(rest.lastIndexOf('feature'))
  // An unknown highlight is ignored.
  expect(JSON.parse(dataOf(buildStudyPage(MOVES, 'nope'))).highlight).toBe(null)
})

test('5b study page: links are plain https hrefs opened by a click, and nothing is fetched', () => {
  const html = buildStudyPage(MOVES, 'goal')
  const d = JSON.parse(dataOf(html)) as { items: Item[] }
  for (const i of d.items) for (const g of i.study.go_deeper) expect(g.url).toMatch(/^https?:\/\//)
  for (const bad of ['src="http', 'src=http', 'url(http', '@import', '<link', '<iframe', 'fetch(', 'XMLHttpRequest', 'eval(', 'new Function', 'window.open', 'sendBeacon'])
    expect(outside(html)).not.toContain(bad)
  // The list links are in-page anchors (#id); outside links get a new tab and no opener.
  expect(STUDY_JS).toMatch(/href = ["']#["'] \+ /)
  expect(STUDY_JS).toMatch(/rel = ["']noopener noreferrer["']/)
  expect(STUDY_JS).toMatch(/target = ["']_blank["']/)
  expect(STUDY_JS).toContain('hashchange')
})

test('5b study page: text with markup stays escaped in the JSON block', () => {
  const evil: Move = { ...MOVES[0]!, id: 'evil', name: '</script><img src=x onerror=1>', study_hi: 'a & b \u2028' }
  const html = buildStudyPage([evil, ...MOVES.slice(1)], 'evil')
  expect(html).not.toContain('</script><img')
  expect(html).not.toContain('<img src=x')
  const data = dataOf(html)
  expect(data).not.toMatch(/[<>&\u2028\u2029]/)
  expect((JSON.parse(data) as { items: { name: string }[] }).items[0]!.name).toBe(evil.name)
  expect(html.match(/<script/g)!.length).toBe(2)
  expect(STUDY_JS.startsWith('(function studyPage(')).toBe(true)
  expect(STUDY_JS).not.toContain('</script')
  const writes = STUDY_JS.split('\n').filter(l => /innerHTML|outerHTML|insertAdjacentHTML|document\.write/.test(l))
  expect(writes.every(l => l.includes('COACH_SVG'))).toBe(true)
})
