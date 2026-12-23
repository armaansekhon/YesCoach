// @ts-nocheck — browser scripts kept as plain JavaScript (run in the page; the tests read them).
// 5b: the /coach report page and the study page, ported from the approved
// prototype (.superpowers/rethink/reports-v3.html). Everything they show comes
// from the one JSON block (#data); every person, model or catalogue text is set
// with textContent (a highlight or `code` becomes an element made with
// createElement). The only markup either writes is the fixed coach drawing,
// passed in as COACH_SVG. Links: only http(s) ones, opened by a click in a new
// tab with no way back to this page. Written as functions so the pages carry
// their source (REPORT_JS / STUDY_JS below).

// The coach (the same character as the start story page). Fixed; never holds data.
const SK = '#f3c9a2', SK2 = '#e6ae86', JK = '#e8743f', JK2 = '#b9552a'
const COACH = `<svg viewBox="0 0 220 320" aria-hidden="true">
<ellipse cx="110" cy="312" rx="62" ry="8" fill="#000" opacity=".4"/>
<g class="fig">
 <g class="leg leg-l"><rect x="82" y="246" width="24" height="54" rx="10" fill="#2b3142"/><path d="M68 304 Q70 292 94 292 Q108 292 108 304 Z" fill="#f7f2ea"/><path d="M76 299 h24" stroke="${JK}" stroke-width="3"/></g>
 <g class="leg leg-r"><rect x="114" y="246" width="24" height="54" rx="10" fill="#2b3142"/><path d="M112 304 Q112 292 126 292 Q150 292 152 304 Z" fill="#f7f2ea"/><path d="M120 299 h24" stroke="${JK}" stroke-width="3"/></g>
 <path d="M64 168 Q68 148 92 146 L128 146 Q152 148 156 168 L170 244 Q110 274 50 244 Z" fill="${JK}"/>
 <path d="M60 236 Q110 262 160 236" stroke="${JK2}" stroke-width="5" fill="none" opacity=".6"/>
 <path d="M110 150 L110 258" stroke="${JK2}" stroke-width="3"/>
 <path d="M66 170 L56 238" stroke="#f7f2ea" stroke-width="5"/><path d="M154 170 L164 238" stroke="#f7f2ea" stroke-width="5"/>
 <path d="M92 146 L110 166 L128 146 Z" fill="#f7f2ea"/>
 <g class="neckw"><path d="M95 150 L110 186 L125 150" fill="none" stroke="#f7f2ea" stroke-width="2.2"/><rect x="103" y="183" width="22" height="11" rx="4" fill="#cfd5dc"/><circle cx="106" cy="189" r="7" fill="#cfd5dc"/><circle cx="106" cy="189" r="2.5" fill="#8a929c"/></g>
 <g class="a-l"><path d="M72 170 Q48 192 58 220" stroke="${JK}" stroke-width="21" stroke-linecap="round" fill="none"/>
  <g transform="rotate(-9 52 222)"><rect x="26" y="194" width="48" height="60" rx="5" fill="#8a5a35"/><rect x="31" y="202" width="38" height="47" rx="2" fill="#fbf6ee"/><path d="M36 212h26M36 220h20M36 228h26M36 236h14" stroke="#b0a696" stroke-width="2.6" stroke-linecap="round"/><path d="M52 238 l4 4 8-10" stroke="${JK}" stroke-width="3" fill="none" stroke-linecap="round"/><rect x="41" y="189" width="18" height="9" rx="3" fill="#cfd5dc"/></g>
  <circle cx="62" cy="222" r="10" fill="${SK}"/></g>
 <g class="ar a-down"><path d="M148 170 Q170 198 164 226" stroke="${JK}" stroke-width="21" stroke-linecap="round" fill="none"/><circle cx="164" cy="232" r="10" fill="${SK}"/></g>
 <g class="ar a-point"><path d="M148 172 Q178 168 200 156" stroke="${JK}" stroke-width="21" stroke-linecap="round" fill="none"/><circle cx="206" cy="153" r="10" fill="${SK}"/><rect x="208" y="146" width="20" height="7" rx="3.5" fill="${SK}"/></g>
 <g class="ar a-thumb"><path d="M148 172 Q180 166 182 134" stroke="${JK}" stroke-width="21" stroke-linecap="round" fill="none"/><circle cx="182" cy="124" r="12" fill="${SK}"/><rect x="176" y="98" width="10" height="22" rx="5" fill="${SK}"/></g>
 <g class="ar a-wave"><path d="M148 172 Q178 162 186 128" stroke="${JK}" stroke-width="21" stroke-linecap="round" fill="none"/><ellipse cx="188" cy="112" rx="13" ry="15" fill="${SK}"/><path d="M180 100v-10M186 98v-12M192 98v-11M198 103v-8" stroke="${SK}" stroke-width="6" stroke-linecap="round"/></g>
 <g class="head">
  <circle cx="52" cy="100" r="12" fill="${SK2}"/><circle cx="168" cy="100" r="12" fill="${SK2}"/>
  <ellipse cx="110" cy="98" rx="58" ry="60" fill="${SK}"/>
  <path d="M60 112 Q66 158 110 160 Q154 158 160 112 Q150 146 110 148 Q70 146 60 112Z" fill="#d9a47f" opacity=".55"/>
  <path d="M50 88 Q48 30 110 28 Q172 30 170 88 Q110 72 50 88Z" fill="#24211d"/>
  <path d="M51 85 Q110 70 169 85" stroke="${JK}" stroke-width="6" fill="none"/>
  <path d="M106 80 Q158 66 198 82 Q192 95 152 93 Q126 91 106 88Z" fill="#171512"/>
  <circle cx="110" cy="29" r="5" fill="${JK}"/>
  <text x="99" y="63" font-family="Georgia,serif" font-weight="700" font-size="22" fill="${JK}">C</text>
  <circle cx="74" cy="122" r="8" fill="#f2a98c" opacity=".45"/><circle cx="146" cy="122" r="8" fill="#f2a98c" opacity=".45"/>
  <g class="e-open"><ellipse cx="88" cy="98" rx="12" ry="13" fill="#fff"/><ellipse cx="132" cy="98" rx="12" ry="13" fill="#fff"/><circle cx="91" cy="100" r="6.5" fill="#1d1a15"/><circle cx="135" cy="100" r="6.5" fill="#1d1a15"/><circle cx="93" cy="97" r="2" fill="#fff"/><circle cx="137" cy="97" r="2" fill="#fff"/></g>
  <path class="brow brow-l" d="M73 78 Q87 70 101 76" stroke="#3a2718" stroke-width="9" stroke-linecap="round" fill="none"/>
  <path class="brow brow-r" d="M119 76 Q133 70 147 78" stroke="#3a2718" stroke-width="9" stroke-linecap="round" fill="none"/>
  <ellipse cx="114" cy="118" rx="15" ry="12" fill="#e79c78"/><ellipse cx="109" cy="114" rx="4" ry="3" fill="#fff" opacity=".5"/>
  <path d="M78 134 Q94 120 110 130 Q126 120 142 134 Q134 142 110 136 Q86 142 78 134Z" fill="#5b3a22"/>
  <path class="mo m-smile" d="M96 146 Q110 157 124 146" stroke="#7a3322" stroke-width="4.5" fill="none" stroke-linecap="round"/>
  <path class="mo m-flat" d="M98 149 L122 149" stroke="#7a3322" stroke-width="4.5" stroke-linecap="round"/>
  <path class="mo m-smirk" d="M98 148 Q114 154 126 142" stroke="#7a3322" stroke-width="4.5" fill="none" stroke-linecap="round"/>
  <g class="mo m-grin"><path d="M92 142 Q110 164 128 142 Z" fill="#7a3322"/><path d="M95 143 L125 143 L122 148 L98 148Z" fill="#fff"/></g>
  <g class="x x-spark"><path d="M30 60 l4 10 10 4 -10 4 -4 10 -4 -10 -10 -4 10 -4Z" fill="#d6b26a"/></g>
 </g>
</g></svg>`

// ── the report page ──
export function reportPage(document, window, COACH_SVG) {
  var d = document
  var DATA = JSON.parse(d.getElementById('data').textContent)
  var $ = function (s) { return d.querySelector(s) }
  var $$ = function (s) { return [].slice.call(d.querySelectorAll(s)) }
  var RM = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  var PERIODS = ['day', 'week', 'month', 'all']

  function h(tag, cls) {
    var el = d.createElement(tag)
    if (cls) el.className = cls
    for (var k = 2; k < arguments.length; k++) add(el, arguments[k])
    return el
  }
  function add(el, x) {
    if (x == null || x === false) return
    if (Array.isArray(x)) { x.forEach(function (y) { add(el, y) }); return }
    el.appendChild(typeof x === 'object' ? x : d.createTextNode(String(x)))
  }
  function put(el) { while (el.firstChild) el.removeChild(el.firstChild); for (var k = 1; k < arguments.length; k++) add(el, arguments[k]); return el }
  // Numbers like 64% or 4 points stand out, built node by node.
  function hl(text) { return String(text).split(/(\d[\d,.]*%|\b\d+ points?\b)/).map(function (p, i) { return i % 2 ? h('b', '', p) : p }) }
  // `code` in catalogue text becomes <code>.
  function rich(text) { return String(text).split('`').map(function (p, i) { return i % 2 ? h('code', '', p) : p }) }
  function okUrl(u) { return typeof u === 'string' && /^https:\/\//i.test(u) }
  function out(url, text, cls) { var a = h('a', cls, text); a.href = url; a.target = '_blank'; a.rel = 'noopener noreferrer'; return a }
  // A short, readable name for a link: host and path, cut near 40 characters.
  function label(u) {
    var s = u
    try { var x = new URL(u); s = (x.host + x.pathname).replace(/\/$/, '') } catch (e) { /* keep it as it is */ }
    return s.length > 42 ? s.slice(0, 40) + '…' : s
  }
  var pct = function (a, b) { return b ? Math.round((100 * a) / b) + '%' : '—' }
  var int = function (v) { return Math.round(v).toLocaleString('en-US') }
  var short = function (v) { return v >= 1e6 ? String(Math.round(v / 1e5) / 10) + 'M' : v >= 1e4 ? Math.round(v / 1000) + 'k' : int(v) }

  var UI = {
    en: {
      ttl: 'Coach · your report', tabs: { day: 'Day', week: 'Week', month: 'Month', all: 'All time' },
      span: { day: 'Today', week: 'Last 7 days', month: 'Last 30 days', all: 'Since you started' },
      vs: { day: 'vs the day before', week: 'vs last week', month: 'vs last month', all: '' },
      numL: 'right the first time', noNum: 'no asks yet', pts: 'pts', same: 'same',
      moveK: { feature: "Today's pro move", principle: "Today's principle" }, badge: { feature: 'New for you', principle: 'Works with any AI' },
      whyK: 'Why you: ', mine: 'You wrote', example: 'Example', after: 'Try it like this',
      tryK: 'Try now', copy: 'Copy', copied: 'Copied ✓', study: 'Study this →', learn: 'Learn more', tmr: 'Tomorrow: ', ww: 'Works with: ',
      consK: 'Your consistency', streak: function (n) { return n === 1 ? 'work day in a row' : 'work days in a row' },
      from: '2 weeks ago', to: 'today', leg: ['practised', 'not practised', 'quiet day'],
      meaning: function (p, w) { return ['A green day means you used a move the coach showed you. You practised on ', h('b', '', p), ' of ' + w + ' work ' + (w === 1 ? 'day' : 'days') + ' in the last 14 days.'] },
      zero: 'Start today: use the move below once.',
      numsK: 'Three numbers worth knowing', seeAll: 'See all numbers',
      allL: ['Asks', 'Right the first time', 'Fix-ups', 'Stopped with Esc', 'Tokens before cache', 'Tokens after cache', 'First-try with coach help', 'First-try without help'],
      note: '“With / without help” compares two groups of your asks; it is not a test.',
      foot: 'Made from your Claude Code history on this computer. Nothing was sent anywhere. Links open only when you click them.',
    },
    hi: {
      ttl: 'Coach · tumhari report', tabs: { day: 'Din', week: 'Hafta', month: 'Mahina', all: 'Shuru se' },
      span: { day: 'Aaj', week: 'Pichhle 7 din', month: 'Pichhle 30 din', all: 'Shuru se ab tak' },
      vs: { day: 'pichhle din se', week: 'pichhle hafte se', month: 'pichhle mahine se', all: '' },
      numL: 'pehli baar mein sahi', noNum: 'abhi koi ask nahi', pts: 'points', same: 'utna hi',
      moveK: { feature: 'Aaj ka pro move', principle: 'Aaj ka principle' }, badge: { feature: 'Tumhare liye naya', principle: 'Har AI ke saath' },
      whyK: 'Tumhare liye kyun: ', mine: 'Tumne likha', example: 'Example', after: 'Aise likho',
      tryK: 'Abhi try karo', copy: 'Copy', copied: 'Copy ho gaya ✓', study: 'Ise padho →', learn: 'Aur padho', tmr: 'Kal: ', ww: 'Kiske saath: ',
      consK: 'Tumhari consistency', streak: function () { return 'work days lagataar' },
      from: '2 hafte pehle', to: 'aaj', leg: ['practice ki', 'practice nahi ki', 'kam kaam wala din'],
      meaning: function (p, w) { return ['Hara din matlab us din tumne coach ka dikhaya koi move use kiya. Pichhle 14 din mein ' + w + ' work days mein se ', h('b', '', p), ' din practice ki.'] },
      zero: 'Aaj se shuru karo: neeche wala move ek baar use karo.',
      numsK: 'Teen numbers jo kaam ke hain', seeAll: 'Saare numbers dekho',
      allL: ['Asks', 'Pehli baar mein sahi', 'Fix-ups', 'Esc se roka', 'Tokens, cache se pehle', 'Tokens, cache ke baad', 'Coach help ke saath first-try', 'Bina help first-try'],
      note: '“Help ke saath / bina” tumhare asks ke do groups ki tulna hai, test nahi.',
      foot: 'Is computer pe tumhari Claude Code history se bana. Kuch bhi bahar nahi gaya. Links tabhi khulte hain jab tum click karo.',
    },
  }

  var hp = new URLSearchParams(location.hash.slice(1))
  var TAB = PERIODS.indexOf(hp.get('tab')) >= 0 ? hp.get('tab') : (PERIODS.indexOf(DATA.open) >= 0 ? DATA.open : 'week')
  var LANG = hp.get('lang') === 'hi' ? 'hi' : 'en'
  if (!hp.has('shot') && !RM) d.body.classList.add('anim')

  function copyText(text, btn, t) {
    var done = function () { btn.textContent = t.copied; btn.classList.add('ok'); setTimeout(function () { btn.textContent = t.copy; btn.classList.remove('ok') }, 1600) }
    var fallback = function () {
      var ta = h('textarea'); ta.value = text; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.opacity = '0'
      d.body.appendChild(ta); ta.select()
      try { d.execCommand('copy'); done() } catch (e) { /* the text is on screen to copy by hand */ }
      d.body.removeChild(ta)
    }
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done, fallback)
    else fallback()
  }

  function hero(P, t) {
    var el = $('#hero')
    var c = h('div', 'coach')
    c.setAttribute('data-pose', P.headline.deltaPts != null && P.headline.deltaPts < 0 ? 'stern' : 'point')
    c.innerHTML = COACH_SVG
    var v = P.headline.firstTryPct, dl = P.headline.deltaPts
    var delta = null
    if (v != null && dl != null && TAB !== 'all')
      delta = h('div', 'd ' + (dl > 0 ? 'up' : dl < 0 ? 'dn' : 'fl'), (dl > 0 ? '▲ +' + dl : dl < 0 ? '▼ −' + -dl : '■ ' + t.same) + ' ' + (dl ? t.pts + ' · ' : '') + t.vs[TAB])
    put(el,
      h('div', 'coachbox', c),
      h('div', 'bubble', h('div', 'k', 'Coach · ' + t.span[TAB]), h('p', '', hl(P.verdict[LANG] || P.verdict.en))),
      h('div', 'num', h('div', 'n' + (v == null ? ' none' : ''), v == null ? '—' : v + '%'), h('div', '', h('div', 'l', v == null ? t.noNum : t.numL), delta)))
  }

  function move(P, t) {
    var M = DATA.move, ex = P.example
    var copyBtn = h('button', 'copy', t.copy); copyBtn.type = 'button'
    copyBtn.addEventListener('click', function () { copyText(M.try_now, copyBtn, t) })
    var links = h('div', 'links')
    if (M.study && !/^\s*(javascript|data|vbscript):/i.test(M.study)) { var a = h('a', 'study', t.study); a.href = M.study; add(links, a) }
    if (okUrl(M.source)) add(links, h('span', '', t.learn + ': ', out(M.source, label(M.source))))
    put($('#move'),
      h('div', 'mhead', h('div', 'k', t.moveK[M.track] || t.moveK.feature), h('span', 'new', t.badge[M.track] || t.badge.feature)),
      h('h2', '', M.name),
      h('p', 'wow', LANG === 'hi' && M.hook_hi ? M.hook_hi : M.hook),
      M.track === 'principle' && M.works_with.length ? h('p', 'ww', t.ww + M.works_with.join(', ')) : null,
      h('p', 'whyyou', h('b', '', t.whyK), P.why[LANG] || P.why.en),
      h('div', 'ex',
        h('div', 'q was', h('small', '', ex.mine ? t.mine : t.example), ex.text),
        h('div', 'arrow', '→'),
        h('div', 'q now', h('small', '', t.after), M.after)),
      h('ol', 'steps', M.steps.map(function (s) { return h('li', '', rich(s)) })),
      h('div', 'try', h('span', 'k', t.tryK), h('code', '', M.try_now), copyBtn),
      h('div', 'mfoot', links, DATA.tomorrow ? h('div', 'tmr', t.tmr, h('b', '', LANG === 'hi' && DATA.tomorrow.hook_hi ? DATA.tomorrow.hook_hi : DATA.tomorrow.hook)) : null))
  }

  function cons(P, t) {
    var s = P.streak
    var dots = h('div', 'dots', s.dots.map(function (x, i) {
      var el = h('i', (x === 'done' ? 'on' : x === 'quiet' ? 'off' : '') + (i === s.dots.length - 1 ? ' today' : ''))
      el.title = t.leg[x === 'done' ? 0 : x === 'missed' ? 1 : 2]
      return el
    }))
    put($('#cons'),
      h('div', 'k', t.consK),
      h('div', 'streak', h('b', '', s.days), h('span', '', t.streak(s.days))),
      dots,
      h('div', 'dx', h('span', '', t.from), h('span', '', t.to)),
      h('div', 'leg', h('span', '', h('i', 'on'), t.leg[0]), h('span', '', h('i', 'mi'), t.leg[1]), h('span', '', h('i', 'off'), t.leg[2])),
      h('p', 'meaning', s.days === 0 && s.practised === 0 ? t.zero : t.meaning(s.practised, s.workDays)))
  }

  function nums(P, t) {
    var A = P.all, L = t.allL
    var rows = [[L[0], int(A.asks)], [L[1], pct(A.firstTry, A.asks)], [L[2], int(A.fixups)], [L[3], int(A.interrupted)],
      [L[4], short(A.tokens)], [L[5], short(A.afterCache)], [L[6], pct(A.helpedFirstTry, A.helpedAsks)], [L[7], pct(A.plainFirstTry, A.plainAsks)]]
    var det = h('details', '', h('summary', '', t.seeAll), h('div', 'all', rows.map(function (r) { return h('div', '', h('span', '', r[0]), h('b', '', r[1])) })), h('p', 'note', t.note))
    if (hp.has('open')) det.open = true
    put($('#nums'),
      h('div', 'k', t.numsK),
      h('div', 'three', P.three.map(function (x) { return h('div', '', h('b', '', x.value), h('span', '', x[LANG] || x.en)) })),
      det)
  }

  function render() {
    var t = UI[LANG], P = DATA.periods[TAB]
    d.documentElement.lang = LANG === 'hi' ? 'hi-Latn' : 'en'
    d.title = t.ttl
    $('#ttl').textContent = t.ttl
    $('#range').textContent = t.span[TAB]
    $$('#tabs button').forEach(function (b) {
      var on = b.getAttribute('data-tab') === TAB
      b.textContent = t.tabs[b.getAttribute('data-tab')]
      b.classList.toggle('on', on); b.setAttribute('aria-selected', on ? 'true' : 'false')
    })
    $$('#lang button').forEach(function (b) { var on = b.getAttribute('data-lang') === LANG; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on ? 'true' : 'false') })
    hero(P, t); move(P, t); cons(P, t); nums(P, t)
    $('#foot').textContent = t.foot
  }

  d.addEventListener('click', function (e) {
    var b = e.target.closest('[data-tab]'), l = e.target.closest('[data-lang]')
    if (b) TAB = b.getAttribute('data-tab')
    if (l) LANG = l.getAttribute('data-lang') === 'hi' ? 'hi' : 'en'
    if (b || l) { render(); try { history.replaceState(null, '', '#tab=' + TAB + '&lang=' + LANG) } catch (err) { /* file pages may refuse */ } }
  })
  // ← / → move between tabs when a tab has focus.
  $('#tabs').addEventListener('keydown', function (e) {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return
    var i = PERIODS.indexOf(TAB) + (e.key === 'ArrowRight' ? 1 : -1)
    if (i < 0 || i >= PERIODS.length) return
    TAB = PERIODS[i]; render(); $('#tabs [data-tab="' + TAB + '"]').focus()
  })
  render()
}

// ── the study page ──
export function studyPage(document, window, COACH_SVG) {
  var d = document
  var DATA = JSON.parse(d.getElementById('data').textContent)
  var $ = function (s) { return d.querySelector(s) }
  var $$ = function (s) { return [].slice.call(d.querySelectorAll(s)) }
  var RM = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  var ITEMS = DATA.items
  var BY = {}
  ITEMS.forEach(function (m) { BY[m.id] = m })

  function h(tag, cls) {
    var el = d.createElement(tag)
    if (cls) el.className = cls
    for (var k = 2; k < arguments.length; k++) add(el, arguments[k])
    return el
  }
  function add(el, x) {
    if (x == null || x === false) return
    if (Array.isArray(x)) { x.forEach(function (y) { add(el, y) }); return }
    el.appendChild(typeof x === 'object' ? x : d.createTextNode(String(x)))
  }
  function put(el) { while (el.firstChild) el.removeChild(el.firstChild); for (var k = 1; k < arguments.length; k++) add(el, arguments[k]); return el }
  function rich(text) { return String(text).split('`').map(function (p, i) { return i % 2 ? h('code', '', p) : p }) }
  function okUrl(u) { return typeof u === 'string' && /^https:\/\//i.test(u) }
  function out(url, text) { var a = h('a', '', text); a.href = url; a.target = '_blank'; a.rel = 'noopener noreferrer'; return a }

  var UI = {
    en: {
      ttl: 'Coach · study', sub: function (n) { return n + ' moves and principles, explained' }, search: 'Search: plan, tests, context…',
      pick: "Today's pick", feature: 'Claude Code features', principle: 'Principles for any AI', none: 'Nothing matches. Try a shorter word.',
      track: { feature: 'Pro move', principle: 'Principle' }, min: function (n) { return '≈ ' + n + ' min' }, ww: 'Works with: ',
      what: 'What it is', why: 'Why it works', how: 'How to do it', walk: 'One example, step by step', pit: 'Mistakes to avoid',
      prac: 'Practice', lv: { easy: 'Easy', medium: 'Medium', stretch: 'Stretch' }, deep: 'Go deeper', tryK: 'Try now', copy: 'Copy', copied: 'Copied ✓',
      foot: 'Everything here ships with the plugin and works offline. Links open only when you click them.',
    },
    hi: {
      ttl: 'Coach · padhai', sub: function (n) { return n + ' moves aur principles, aasaan bhasha mein' }, search: 'Dhoondo: plan, tests, context…',
      pick: 'Aaj ka pick', feature: 'Claude Code features', principle: 'Har AI ke principles', none: 'Kuch nahi mila. Chhota word try karo.',
      track: { feature: 'Pro move', principle: 'Principle' }, min: function (n) { return '≈ ' + n + ' min' }, ww: 'Kiske saath: ',
      what: 'Seedhi baat', why: '', how: 'Kaise karein', walk: 'Ek example, step by step', pit: 'Yeh galtiyan mat karna',
      prac: 'Practice', lv: { easy: 'Aasaan', medium: 'Medium', stretch: 'Mushkil' }, deep: 'Aur padho', tryK: 'Abhi try karo', copy: 'Copy', copied: 'Copy ho gaya ✓',
      foot: 'Yeh sab plugin ke saath aata hai aur offline chalta hai. Links tabhi khulte hain jab tum click karo.',
    },
  }

  // #<id>&lang=hi (&shot: no motion, for screenshots)
  function parse() {
    var parts = location.hash.slice(1).split('&'), o = { id: decodeURIComponent(parts[0] || '') }
    parts.slice(1).forEach(function (p) { var kv = p.split('='); o[kv[0]] = kv[1] == null ? '' : kv[1] })
    return o
  }
  var start = parse()
  var LANG = start.lang === 'hi' ? 'hi' : 'en'
  var CUR = BY[start.id] ? start.id : (DATA.highlight || ITEMS[0].id)
  if (!('shot' in start) && !RM) d.body.classList.add('anim')

  function copyText(text, btn, t) {
    var done = function () { btn.textContent = t.copied; btn.classList.add('ok'); setTimeout(function () { btn.textContent = t.copy; btn.classList.remove('ok') }, 1600) }
    var fallback = function () {
      var ta = h('textarea'); ta.value = text; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.opacity = '0'
      d.body.appendChild(ta); ta.select()
      try { d.execCommand('copy'); done() } catch (e) { /* the text is on screen to copy by hand */ }
      d.body.removeChild(ta)
    }
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done, fallback)
    else fallback()
  }

  function item(m, cls) {
    var a = h('a', cls, h('span', '', m.name), h('small', '', m.minutes + 'm'))
    a.href = '#' + encodeURIComponent(m.id)
    a.setAttribute('data-id', m.id)
    return a
  }

  // The list: today's pick on top, then features and principles by category.
  function list() {
    var t = UI[LANG], q = $('#q').value.trim().toLowerCase()
    var hit = function (m) { return !q || (m.name + ' ' + m.hook + ' ' + m.category + ' ' + m.id).toLowerCase().indexOf(q) >= 0 }
    var box = $('#items'), kids = []
    var pick = DATA.highlight && BY[DATA.highlight]
    if (pick && hit(pick)) kids.push(h('div', 'grp', t.pick), item(pick, 'pick'))
    ;['feature', 'principle'].forEach(function (track) {
      var cats = [], byCat = {}
      ITEMS.forEach(function (m) {
        if (m.track !== track || !hit(m) || (pick && m.id === pick.id)) return
        if (!byCat[m.category]) { byCat[m.category] = []; cats.push(m.category) }
        byCat[m.category].push(m)
      })
      if (!cats.length) return
      kids.push(h('div', 'grp', t[track]))
      cats.forEach(function (c) { kids.push(h('div', 'cat', c)); byCat[c].forEach(function (m) { kids.push(item(m)) }) })
    })
    if (!kids.length) kids.push(h('div', 'none', t.none))
    put(box, kids)
    mark()
  }
  function mark() { $$('#items a').forEach(function (a) { a.classList.toggle('on', a.getAttribute('data-id') === CUR) }) }

  function article() {
    var t = UI[LANG], m = BY[CUR], s = m.study
    var copyBtn = h('button', 'copy', t.copy); copyBtn.type = 'button'
    copyBtn.addEventListener('click', function () { copyText(m.try_now, copyBtn, t) })
    var sec = function (title, body, cls) { return h('section', cls, title ? h('h3', '', title) : null, body) }
    var walk = s.walkthrough.map(function (line) {
      var i = line.indexOf(': ')
      return h('div', '', i > 0 && i <= 14 ? [h('b', '', line.slice(0, i + 1)), ' ', rich(line.slice(i + 2))] : rich(line))
    })
    var parts = [
      h('div', 'ahead', h('div', 'k', t.track[m.track] + ' · ' + m.category + ' · ' + t.min(s.minutes)), h('span', 'tag' + (m.track === 'principle' ? ' p' : ''), DATA.highlight === m.id ? t.pick : t.track[m.track])),
      h('h2', '', m.name),
      h('p', 'hook', LANG === 'hi' && m.hook_hi ? m.hook_hi : m.hook),
      m.works_with.length ? h('p', 'ww', t.ww + m.works_with.join(', ')) : null,
    ]
    if (LANG === 'hi' && m.study_hi) parts.push(sec(t.what, h('p', '', m.study_hi), 'hi'))
    else parts.push(sec(t.what, h('p', '', rich(s.what))), sec(t.why || UI.en.why, h('p', '', rich(s.why_it_works))))
    parts.push(
      h('div', 'try', h('small', '', t.tryK), h('code', '', m.try_now), copyBtn),
      sec(t.how, h('ol', 'how', s.how.map(function (x) { return h('li', '', h('span', '', rich(String(x).replace(/^\s*\d+[.)]\s*/, '')))) }))),
      sec(t.walk, h('div', 'walk', walk)),
      sec(t.pit, h('div', 'pit', s.pitfalls.map(function (p) { return h('div', '', h('span', 'm', rich(p.mistake)), h('i', '', '→'), h('span', 'a', rich(p.avoid))) }))),
      sec(t.prac, h('div', 'prac', s.practice.map(function (p) { return h('div', '', h('small', '', t.lv[p.level] || p.level), rich(p.task)) }))),
      sec(t.deep, h('div', 'deep', s.go_deeper.filter(function (g) { return okUrl(g.url) }).map(function (g) { return h('div', '', out(g.url, g.note || g.url)) }))))
    var art = $('#art')
    put(art, parts)
    art.setAttribute('aria-label', m.name)
  }

  function render() {
    var t = UI[LANG]
    d.documentElement.lang = LANG === 'hi' ? 'hi-Latn' : 'en'
    d.title = t.ttl
    $('#ttl').textContent = t.ttl
    $('#sub').textContent = t.sub(ITEMS.length)
    $('#q').placeholder = t.search
    $('#q').setAttribute('aria-label', t.search)
    $$('#lang button').forEach(function (b) { var on = b.getAttribute('data-lang') === LANG; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on ? 'true' : 'false') })
    list(); article()
    $('#foot').textContent = t.foot
  }

  var c = $('#coach'); c.innerHTML = COACH_SVG
  window.addEventListener('hashchange', function () {
    var o = parse()
    if (!BY[o.id] || o.id === CUR) return
    CUR = o.id; mark(); article()
    var art = $('#art'), top = art.getBoundingClientRect().top
    if (top < 0 || top > window.innerHeight * 0.6) art.scrollIntoView({ behavior: RM ? 'auto' : 'smooth', block: 'start' })
  })
  $('#q').addEventListener('input', list)
  $('#lang').addEventListener('click', function (e) {
    var b = e.target.closest('[data-lang]'); if (!b) return
    LANG = b.getAttribute('data-lang') === 'hi' ? 'hi' : 'en'; render()
  })
  render()
}

export const REPORT_JS = `(${reportPage.toString()})(document, window, ${JSON.stringify(COACH)});`
export const STUDY_JS = `(${studyPage.toString()})(document, window, ${JSON.stringify(COACH)});`
