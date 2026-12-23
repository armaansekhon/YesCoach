// 5b: the study page — every pro move and principle in the library, studied
// offline: what it is, why it works, how, one worked example, mistakes, practice
// and where to read more. The same look as the report (lib/report-css). Opens at
// #<id>; the pick of the day sits on top of the list. All data is in one JSON
// block (escaped); the script (lib/report-js) sets every text with textContent.
import type { Move } from './moves'
import { STUDY_CSS } from './report-css'
import { STUDY_JS } from './report-js'
import { safeJson } from './start-page'

export function buildStudyPage(moves: readonly Move[], highlight: string | null): string {
  const pick = highlight && moves.some(m => m.id === highlight) ? highlight : null
  // The pick first, then features, then principles (each in the library's order).
  const order = [...moves].sort((a, b) => Number(b.id === pick) - Number(a.id === pick) || Number(a.track === 'principle') - Number(b.track === 'principle'))
  const items = order.map(m => ({
    id: m.id, name: m.name, track: m.track, category: m.category, minutes: m.study.minutes,
    hook: m.hook, hook_hi: m.hook_hi, try_now: m.try_now, works_with: m.works_with, study: m.study, study_hi: m.study_hi,
  }))
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; img-src data:; base-uri 'none'; form-action 'none'">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="referrer" content="no-referrer">
<title>Coach · study</title>
<style>${STUDY_CSS}</style>
</head>
<body>
<header><div class="wrap"><div class="glass hd">
  <div class="coach" id="coach" data-pose="wave"></div>
  <div class="brand"><b id="ttl">Coach · study</b><span id="sub"></span></div>
  <div class="seg sm" id="lang" aria-label="Language"><button type="button" data-lang="en" class="on">English</button><button type="button" data-lang="hi">Hinglish</button></div>
</div></div></header>
<main class="wrap study">
  <nav class="glass list" aria-label="Moves and principles"><input class="search" id="q" type="search" autocomplete="off"><div class="scroll" id="items"></div></nav>
  <article class="glass" id="art" aria-live="polite"></article>
</main>
<footer id="foot"></footer>
<script type="application/json" id="data">${safeJson({ highlight: pick, items })}</script>
<script>${STUDY_JS}</script>
</body>
</html>
`
}
