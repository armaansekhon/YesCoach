// 5b: the report page — safe, offline, opens on the asked tab. Synthetic data only.
import { expect, test } from 'claude-code/testing'
import { MOVES } from './lib/moves-data'
import { buildReportPage, type DayRow } from './lib/report-page'

const row = (d: string, asks: number, first: number): DayRow => ({ d, asks, first, help: 1, ac: 2_000_000, fx: asks - first, fxc: 50_000, used: [], firsts: [] })
const input = (open: 'day' | 'week' | 'month') => ({
  days: [row('2026-12-20', 40, 36), row('2026-12-21', 50, 47)], today: '2026-12-21', open, ladder: {}, names: { x: '</script><img src=x onerror=1>' },
  pick: MOVES[0]!, why: 'ui_work' as const, studyHref: 'study.html',
})

test('5b report page: any text stays inside the data block, escaped', () => {
  const html = buildReportPage(input('day'))
  expect(html).not.toContain('</script><img')
  expect(html).toContain('\\u003c/script\\u003e')
})

test('5b report page: nothing is loaded from the network', () => {
  const html = buildReportPage(input('day'))
  expect(html).toMatch(/^<!DOCTYPE html>/)
  expect(html).not.toMatch(/src="https?:|url\(https?:|@import|<link /)
})

test('5b report page: it opens on the asked period', () => {
  expect(buildReportPage(input('week'))).toContain('"open":"week"')
})
