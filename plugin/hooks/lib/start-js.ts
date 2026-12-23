// @ts-nocheck — a browser script kept as plain JavaScript (run in the page; the tests parse it).
// 5a: the /coach start story player, ported from the approved prototype
// (.superpowers/rethink/story-APPROVED.html). The person drives: Next / Back /
// Space / → / ← / a click; nothing moves on by itself unless Auto-play is on.
// One focus at a time: what the coach talks about is lit, what came before is
// dimmed, what comes later is hidden. Everything it shows comes from the one
// JSON block (#data: {facts, scripts}); every person or model text is set with
// textContent (a **highlight** becomes a <b> made with createElement). The only
// markup it writes is its own fixed coach drawing.
// Written as a function so the page carries its source (START_JS below).

export function startPlayer(document, window) {
  var d = document
  var DATA = JSON.parse(d.getElementById('data').textContent)
  var F = DATA.facts, SCRIPTS = DATA.scripts
  var RM = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  var $ = function (s) { return d.querySelector(s) }
  var $$ = function (s) { return [].slice.call(d.querySelectorAll(s)) }
  var LANG = 'en'
  var S = function () { return SCRIPTS[LANG] || SCRIPTS.en }
  var UI = { en: { next: 'Next', back: 'Back', auto: 'Auto-play: off', autoOn: 'Auto-play: on', done: 'Done ✓' }, hi: { next: 'Aage', back: 'Peeche', auto: 'Auto-play: off', autoOn: 'Auto-play: on', done: 'Ho gaya ✓' } }

  // ── DOM helpers: text only ever goes in as text ──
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
  // "a **b** c" → a <b>b</b> c, built node by node.
  function rich(text) { return String(text == null ? '' : text).split('**').map(function (p, i) { return i % 2 ? h('b', '', p) : p }) }
  var sp = function (cls, t) { return h('span', cls, t) }
  var get = function (o, p) { return p.split('.').reduce(function (a, k) { return a == null ? a : a[k] }, o) }
  var fmtInt = function (n) { return Math.round(n).toLocaleString('en-US') }
  // the same rounding as lib/start-template: 480000 → 480k, 41234567 → 41.2M
  var short = function (v) { return v >= 1e6 ? String(Math.round(v / 1e5) / 10) + 'M' : v >= 1e4 ? Math.round(v / 1000) + 'k' : fmtInt(v) }
  var ex = function (id) { return (F.examples || []).find(function (e) { return e.id === id }) }
  var exKind = function (k) { return (F.examples || []).find(function (e) { return e.kind === k }) }

  var INSTANT = RM
  var T = []
  var later = function (ms, fn) { if (INSTANT) { fn(); return } T.push(setTimeout(fn, ms)) }
  var clearT = function () { while (T.length) clearTimeout(T.pop()) }
  function typeText(el, text, ms, done) {
    if (INSTANT) { el.textContent = text; if (done) done(); return }
    var n = 0
    el.textContent = ''
    var st = function () { n++; el.textContent = text.slice(0, n); if (n < text.length) T.push(setTimeout(st, ms)); else if (done) done() }
    st()
  }

  // ── the coach (fixed drawing; never holds data) ──
  var SK = '#f3c9a2', SK2 = '#e6ae86', JK = '#e8743f', JK2 = '#b9552a'
  var COACH_SVG = `<svg viewBox="0 0 220 320" aria-hidden="true">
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
 <g class="ar a-whistle"><path d="M148 170 Q172 156 150 140" stroke="${JK}" stroke-width="21" stroke-linecap="round" fill="none"/><circle cx="146" cy="142" r="10" fill="${SK}"/></g>
 <g class="ar a-wag"><path d="M148 172 Q182 166 180 128" stroke="${JK}" stroke-width="21" stroke-linecap="round" fill="none"/><circle cx="180" cy="120" r="11" fill="${SK}"/><rect class="fing" x="175" y="88" width="9" height="28" rx="4.5" fill="${SK}"/></g>
 <g class="ar a-palm"><path d="M148 172 Q174 150 140 106" stroke="${JK}" stroke-width="21" stroke-linecap="round" fill="none"/></g>
 <g class="ar a-hip"><path d="M148 172 Q182 196 158 220" stroke="${JK}" stroke-width="21" stroke-linecap="round" fill="none"/><circle cx="156" cy="222" r="10" fill="${SK}"/></g>
 <g class="head">
  <circle cx="52" cy="100" r="12" fill="${SK2}"/><circle cx="168" cy="100" r="12" fill="${SK2}"/>
  <ellipse cx="110" cy="98" rx="58" ry="60" fill="${SK}"/>
  <path d="M60 112 Q66 158 110 160 Q154 158 160 112 Q150 146 110 148 Q70 146 60 112Z" fill="#d9a47f" opacity=".55"/>
  <path d="M50 88 Q48 30 110 28 Q172 30 170 88 Q110 72 50 88Z" fill="#24211d"/>
  <path d="M51 85 Q110 70 169 85" stroke="${JK}" stroke-width="6" fill="none"/>
  <path d="M106 80 Q158 66 198 82 Q192 95 152 93 Q126 91 106 88Z" fill="#171512"/>
  <circle cx="110" cy="29" r="5" fill="${JK}"/>
  <text class="logo" x="99" y="63" font-family="Georgia,serif" font-weight="700" font-size="22" fill="${JK}">C</text>
  <g class="x x-puff"><circle cx="76" cy="126" r="13" fill="#f2a98c" opacity=".7"/><circle cx="144" cy="126" r="13" fill="#f2a98c" opacity=".7"/></g>
  <circle cx="74" cy="122" r="8" fill="#f2a98c" opacity=".45"/><circle cx="146" cy="122" r="8" fill="#f2a98c" opacity=".45"/>
  <g class="e-open"><ellipse cx="88" cy="98" rx="12" ry="13" fill="#fff"/><ellipse cx="132" cy="98" rx="12" ry="13" fill="#fff"/><circle cx="91" cy="100" r="6.5" fill="#1d1a15"/><circle cx="135" cy="100" r="6.5" fill="#1d1a15"/><circle cx="93" cy="97" r="2" fill="#fff"/><circle cx="137" cy="97" r="2" fill="#fff"/></g>
  <g class="e-happy"><path d="M77 100 Q88 88 99 100" stroke="#1d1a15" stroke-width="4.5" fill="none" stroke-linecap="round"/><path d="M121 100 Q132 88 143 100" stroke="#1d1a15" stroke-width="4.5" fill="none" stroke-linecap="round"/></g>
  <g class="x x-lid"><path d="M75 97 Q88 82 101 97 Z" fill="${SK}"/><path d="M119 97 Q132 82 145 97 Z" fill="${SK}"/></g>
  <path class="brow brow-l" d="M73 78 Q87 70 101 76" stroke="#3a2718" stroke-width="9" stroke-linecap="round" fill="none"/>
  <path class="brow brow-r" d="M119 76 Q133 70 147 78" stroke="#3a2718" stroke-width="9" stroke-linecap="round" fill="none"/>
  <ellipse cx="114" cy="118" rx="15" ry="12" fill="#e79c78"/><ellipse cx="109" cy="114" rx="4" ry="3" fill="#fff" opacity=".5"/>
  <path d="M78 134 Q94 120 110 130 Q126 120 142 134 Q134 142 110 136 Q86 142 78 134Z" fill="#5b3a22"/>
  <path class="mo m-smile" d="M96 146 Q110 157 124 146" stroke="#7a3322" stroke-width="4.5" fill="none" stroke-linecap="round"/>
  <path class="mo m-flat" d="M98 149 L122 149" stroke="#7a3322" stroke-width="4.5" stroke-linecap="round"/>
  <path class="mo m-frown" d="M98 152 Q110 142 122 152" stroke="#7a3322" stroke-width="4.5" fill="none" stroke-linecap="round"/>
  <path class="mo m-smirk" d="M98 148 Q114 154 126 142" stroke="#7a3322" stroke-width="4.5" fill="none" stroke-linecap="round"/>
  <g class="mo m-grin"><path d="M92 142 Q110 164 128 142 Z" fill="#7a3322"/><path d="M95 143 L125 143 L122 148 L98 148Z" fill="#fff"/></g>
  <g class="x x-whistle"><rect x="110" y="139" width="34" height="13" rx="5" fill="#cfd5dc"/><circle cx="113" cy="145" r="8.5" fill="#cfd5dc"/><circle cx="113" cy="145" r="3" fill="#8a929c"/></g>
  <g class="x x-sweat"><path d="M170 66 Q176 78 170 84 Q164 78 170 66Z" fill="#9fd3ff"/></g>
  <g class="x x-spark"><path d="M30 60 l4 10 10 4 -10 4 -4 10 -4 -10 -10 -4 10 -4Z" fill="#d6b26a"/></g>
  <g class="ar a-palm"><ellipse cx="112" cy="96" rx="34" ry="19" fill="${SK}"/><path d="M86 90 h52 M86 98 h52" stroke="${SK2}" stroke-width="2.5"/></g>
 </g>
</g></svg>`;
  function Coach(host, o) {
    o = o || {}
    this.el = d.createElement('div')
    this.el.className = 'coach'
    this.el.innerHTML = '<div class="bub" aria-live="polite"></div>' + COACH_SVG
    host.appendChild(this.el)
    this.b = this.el.querySelector('.bub')
    this.bm = o.bub || 'auto'
    this.x0 = o.x == null ? 10 : o.x
    this.x = this.x0
    this.reset()
  }
  Coach.prototype.reset = function () { this.x = this.x0; this.el.style.setProperty('--cx', this.x + '%'); this.pose('welcome'); this.face('right'); this.side(); this.b.classList.remove('show') }
  Coach.prototype.pose = function (p) { this.el.dataset.pose = p }
  Coach.prototype.face = function (f) { this.el.dataset.face = f }
  Coach.prototype.side = function () { this.el.classList.toggle('bt', this.bm === 'top'); this.el.classList.toggle('bl', this.bm === 'auto' && this.x > 60) }
  Coach.prototype.walk = function (x, face) {
    var me = this
    if (x === this.x) { if (face) this.face(face); return 0 }
    this.face(x > this.x ? 'right' : 'left')
    this.x = x
    this.b.classList.remove('show')
    this.el.style.setProperty('--cx', x + '%')
    this.side()
    if (INSTANT) { if (face) this.face(face); return 0 }
    this.el.classList.add('walk')
    T.push(setTimeout(function () { me.el.classList.remove('walk'); if (face) me.face(face) }, 1100))
    return 1150
  }
  Coach.prototype.hop = function () { if (INSTANT) return; this.el.classList.remove('hop'); void this.el.offsetWidth; this.el.classList.add('hop') }
  // the whole line appears with a gentle fade. never typed, never raced.
  Coach.prototype.say = function (text) {
    var b = this.b
    if (INSTANT) { put(b, rich(text)); b.classList.add('show'); return }
    b.classList.remove('show')
    T.push(setTimeout(function () { put(b, rich(text)); b.classList.add('show') }, 200))
  }

  // ── fill: every text of the chosen language ──
  var SL = 120
  var WS = F.waste ? Math.round(SL * F.waste.pct / 100) : 0
  var CARD_EX = { file_refs: 'good_file', longest_chat: 'long_chat', short_in_long: 'short_in_long', multi_ask: 'multi' }
  function cardNum(kind) {
    if (kind === 'file_refs' && F.file_refs) return F.file_refs.reask_with_pct + '%'
    if (kind === 'longest_chat' && F.longest_chat) return fmtInt(F.longest_chat.messages)
    if (kind === 'short_in_long' && F.short_in_long) return fmtInt(F.short_in_long.count) + '×'
    if (kind === 'multi_ask' && F.multi_ask) return fmtInt(F.multi_ask.count)
    return null
  }
  var LOCK_CMD = { clear: '/clear', plan: 'Plan mode', loop: '/loop', subagents: 'Subagents', worktrees: 'Worktrees' }

  function fill() {
    var s = S()
    d.documentElement.lang = LANG === 'hi' ? 'hi-Latn' : 'en'
    $$('[data-t]').forEach(function (el) { var v = get(s, el.dataset.t); put(el, v == null ? '' : rich(v)) })
    $$('[data-u]').forEach(function (el) { el.textContent = UI[LANG][el.dataset.u] })
    $('#au').textContent = AUTO ? UI[LANG].autoOn : UI[LANG].auto
    $$('#lang button').forEach(function (b) { b.classList.toggle('on', b.dataset.lang === LANG); b.setAttribute('aria-pressed', String(b.dataset.lang === LANG)) })
    put($('#s1s'), [F.period_days, F.chats, F.prompts].map(function (n, i) { return h('div', 'stat3', h('b', '', fmtInt(n)), sp('', s.s1.stats[i])) }))
    // s2
    put($('#b-p .n'), fmtInt(F.prompts))
    put($('#b-t .n'), short(F.tokens))
    $('#b-w').style.display = F.waste ? '' : 'none'
    put($('#b-w .n'), F.waste ? F.waste.pct + '%' : '')
    var fuel = []
    for (var k = 0; k < SL; k++) fuel.push(h('i', k >= SL - WS ? 'w' : ''))
    put($('#fuel'), fuel)
    put($('#bkd'), F.waste ? s.s2.bk.map(function (l, i) {
      var key = ['rereads', 'ask_agains', 'pastes'][i], v = F.waste[key] || 0
      var bar = h('i')
      bar.style.width = (F.waste.tokens ? v / F.waste.tokens * 100 : 0) + '%'
      return h('div', 'bkr', h('div', 'row', sp('', l), h('b', '', short(v))), h('div', 'bar', bar))
    }) : [])
    // s3
    put($('#cards3'), s.s3.cards.map(function (c, i) {
      var ok = c.kind === 'file_refs' || c.kind === 'used'
      var n = cardNum(c.kind)
      var e = CARD_EX[c.kind] && exKind(CARD_EX[c.kind])
      var el = h('div', 'tc fx' + (ok ? ' ok' : ''), h('div', 'tag', c.tag),
        n != null ? h('div', 'n', n) : h('div', 'usedc', (F.used || []).slice(0, 5).map(function (u) { return sp('', '✓ ' + u) })),
        h('h3', '', rich(c.line)), e ? h('div', 'q', e.text) : null)
      el.id = 'tc' + i
      return el
    }))
    // s4
    put($('#s4score'), String((F.used || []).length))
    put($('#chips'), (F.used || []).map(function (u) { return sp('', '✓ ' + u) }))
    put($('#locks'), s.s4.locks.map(function (l, i) {
      var el = h('div', 'lk fx', h('div', 'cmd', LOCK_CMD[l.id] || l.id), h('div', 'what', rich(l.what)), h('div', 'why', rich(l.why)))
      el.id = 'lk' + i
      return el
    }))
    // s5, s6
    put($('#tabs'), s.s5.lessons.map(function (l, i) { var b = h('button', '', h('b', '', String(i + 1)), l.tab); b.dataset.l = i; b.type = 'button'; return b }))
    put($('#steps'), s.s6.steps.map(function (st, i) { var li = h('li', '', h('b', '', String(i + 1)), st.t); li.dataset.i = i; return li }))
    // s7
    var s7 = s.s7
    var ic = function (i, kids) { var el = h('div', 'ic fx', h('h3', '', s7.cards[i]), kids); el.id = 'ic' + i; return el }
    put($('#imp'),
      ic(0, [h('div', 'tipr', s7.tips[0], h('b', '', '✓ ' + s7.kept)), h('div', 'tipr', s7.tips[1], h('b', '', '✓ ' + s7.kept)), h('div', 'tipr drop', s7.tips[2], h('b', '', s7.removed))]),
      ic(1, h('div', 'chk', s7.checks.map(function (c) { return sp('', c) }))),
      ic(2, h('div', 'ladder', s7.ladder.map(function (n, i) { return h('div', i === 0 ? 'done' : i === 1 ? 'here' : '', (i + 1) + ' · ' + n) }))))
    // s8
    put($('#reward'), h('div', '', '❯ /clear'), h('div', '', '❯ Add a dark-mode switch to @settings/page.tsx. Done when it survives a reload.'), h('div', 'ok2', rich(s.s8.reward_line)))
    put($('#road'), s.s8.road.map(function (r) { return h('div', '', h('b', '', r[0]), sp('', r[1])) }))
    if (LCUR >= 0) renderLesson(LCUR)
  }

  // ── scene 5: one lesson ──
  // The "with this" side is a fixed sample (labelled "example"): the person's
  // own prompt is only ever shown as they wrote it.
  var AFTER = {
    'done': [['p', '❯'], ['', ' The login page shows a blank screen\n  after submit. Fix it in @auth/session.ts.\n  '], ['ok', 'Done when I can log in, refresh,\n  and stay logged in.']],
    'one-job': [['p', '❯'], ['', ' Why does /api/stats take so long?\n  Find the cause. '], ['ok', "Don't change code yet."], ['', '\n\n'], ['c', '# next message'], ['', '\n'], ['p', '❯'], ['', ' Add a dark-mode switch to @dashboard/layout.tsx.']],
    'new-chat': [['p', '❯'], ['', ' /clear\n'], ['p', '❯'], ['', ' Add a dark-mode switch to @settings/page.tsx.\n  '], ['ok', 'Done when it survives a reload.']],
    'loop': [['p', '❯'], ['', ' /loop 10m check the build;\n  if it fails, fix it and tell me']],
  }
  var LCUR = -1
  function fmtEff(v, f) { return f === 'tok' ? short(v) : f === 'pct' ? v + '%' : String(v) }
  function renderLesson(i) {
    var l = S().s5.lessons[i]
    if (!l) return
    LCUR = i
    var e = ex(l.ex)
    $$('#tabs button').forEach(function (b, k) { b.classList.toggle('on', k === i) })
    put($('#lyou'), sp('p', '❯'), ' ', e ? e.text : '')
    put($('#lgh'), l.guess_title)
    var q = l.id === 'done' || l.id === 'one-job' ? '? ' : ''
    put($('#lguess'), l.guesses.map(function (g) { return sp('', q + g) }))
    var xl = []
    if (l.id === 'loop') { var n = Math.min(60, (e && e.times) || F.build_checks || 0); for (var k = 0; k < n; k++) xl.push(h('i')) ; xl = h('div', 'dots23', xl) }
    else if (l.id === 'new-chat') { for (var j = 0; j < 60; j++) xl.push(h('i')); xl = h('div', 'pages', xl) }
    else xl = null
    put($('#lxl'), xl)
    put($('#lafter'), (AFTER[l.id] || []).map(function (p) { return p[0] ? sp(p[0], p[1]) : p[1] }))
    put($('#lclock'), l.id === 'loop' ? h('div', 'clock', h('div', 'face'), h('div', 'ticks', ['10:10 ✓', '10:20 ✓', '10:30 ✗ → fixed', '10:40 ✓'].map(function (t) { return sp(t.indexOf('✗') >= 0 ? 'bad' : '', t) }))) : null)
    put($('#lknow'), l.knows.map(function (k) { return sp('', k) }))
    put($('#leffl'), l.effect)
    put($('#lebn'), fmtEff(l.before, l.fmt))
    put($('#lean'), fmtEff(l.after, l.fmt))
    $('#leb').dataset.w = 100
    $$('#leb,#lea').forEach(function (x) { x.style.width = 0 })
    $('#lea').dataset.w = Math.max(1.5, l.before ? l.after / l.before * 100 : 0)
    put($('#lmp'), rich(l.more))
    $('#lmore').classList.remove('open')
  }

  // ── scene 6: the terminal replica. Product wording is English in both
  // languages; every number in it is from FACTS, or it says none. ──
  var TM = { win: $('#win'), log: $('#tlog'), band: $('#tband'), box: $('#tbox'), inp: $('#tin'), gh: $('#tgh'), key: $('#key'), br: $('#browser') }
  var RULE = '─'.repeat(60)
  var TRIG = (F.product && F.product.trigger) || '??'
  var BTN = function (l, p) { return sp('btn' + (p ? ' press' : ''), l) }
  var draftEx = exKind('vague') || exKind('multi') || exKind('good_file')
  var DRAFT = draftEx ? draftEx.text : 'fix the login page, it is broken again'
  var BETTER = 'Fix the blank screen after login submit in @auth/session.ts. Done when I can log in and refresh without being logged out.'
  var BETTER_L = ['Fix the blank screen after login submit in', '@auth/session.ts. Done when I can log in and', 'refresh without being logged out.']
  var pasteEx = exKind('paste')
  var PASTED = (pasteEx ? pasteEx.text : 'here is the log, see the error') + ' [Pasted text #1]'
  var sample = F.product && F.product.sample
  function LOG0() { return [h('div', 'u', 'add the rating badge to the profile card'), h('div', 'a', 'Done — added <VerifyBadge> to ProfileCard.tsx.'), h('div', 'd', '✻ Worked')] }
  function LOG4() {
    var stars = sample ? Math.max(0, Math.min(5, Math.round(sample.stars))) : 0
    var line = sample ? '●●●●●'.slice(0, stars) + '○○○○○'.slice(0, 5 - stars) + ' · cheaper than ' + sample.cheaper_pct + '% of your similar asks · /coach why' : 'yescoach · how this reply went · /coach why'
    return [h('div', 'u', 'Check what changed in the backend since yesterday'), h('div', 'a', 'Done — I listed every endpoint that changed.'), h('div', 'd', '✻ Worked'), h('div', 'd', line)]
  }
  function tReset(log) { put(TM.log, (log || LOG0)()); put(TM.band); TM.inp.textContent = ''; put(TM.gh); TM.key.classList.remove('on'); TM.br.classList.remove('on'); hl(null) }
  function hl(el, tag) {
    TM.win.classList.toggle('focus', !!el)
    $$('#win .tz').forEach(function (z) { z.classList.toggle('hl', z === el) })
    if (el) { var t = el.querySelector(':scope > .tag'); if (!t) { t = sp('tag'); el.insertBefore(t, el.firstChild) } t.textContent = tag || '' }
  }
  function HINT() {
    return ['\n  ', sp('gt', '✦ Suggested prompt'), sp('ghost', '  · example'), '\n',
      sp('gb', BETTER_L.map(function (x) { return '    ' + x }).join('\n')), '\n',
      sp('gl', '  Added'), '  ', sp('ga', 'the file or screen · what "done" looks like'), '\n\n',
      sp('gk', '  tab'), sp('ghost', ' use it (still editable)  ·  '), sp('gk', TRIG), sp('ghost', ' + enter for a deeper check')]
  }
  function REVIEW(p) {
    return [sp('t', 'yescoach · check before you send'), '\n', sp('r', RULE), '\n',
      ' ', sp('y', '+'), '  which file · what "done" looks like (done-when)\n\n',
      '    ', sp('dm', 'Better prompt · example'), '\n',
      BETTER_L.map(function (x) { return ['    ', sp('dm', '┃'), ' ' + x + '\n'] }), '\n ',
      BTN('Use better', p), BTN('Use mine'), BTN('Edit'), BTN('👎'), BTN('Close')]
  }
  function PASTE() {
    var what = F.pastes ? "You're pasting ~" + short(F.pastes.avg_tokens) + " tokens · it's re-read every step" : "You're pasting a big block · it's re-read every step"
    return [sp('acc', '✦ '), sp('t', what), '\n ', BTN('Send anyway'), BTN('Keep only the error part'), BTN('Save to a file, point Claude to it'), '\n ', BTN("👎 Don't show this again"), BTN('Close')]
  }
  function WHY() {
    return [sp('t', 'yescoach · why this many tokens?'), '\n', sp('r', RULE), '\n',
      ' "Check what changed in the backend since yesterday"\n\n',
      ' Claude worked in several steps (it ran commands).\n Before each step it re-read the whole chat, so most of\n the count is the same text, read again and again.\n\n',
      ' ', h('b', '', 'To make it smaller'), '\n  ', sp('g', '✓'), '  Ask for one thing at a time: fewer steps, fewer re-reads.\n\n ', BTN('Close')]
  }
  function ME() {
    var sil = exKind('short_in_long'), lc = exKind('long_chat')
    var story = sil && sil.chat_tokens
      ? ['  You sent  ', sp('acc', sil.text), '  into a chat that was\n  already ' + short(sil.chat_tokens) + ' tokens. Claude re-read all of it first.\n\n']
      : ['  Claude re-reads the whole chat before every answer.\n\n']
    var ba = lc ? ['\n    ', sp('dm', 'before  › ' + lc.text), '\n    after   › /clear\n            › one line: the next job, its file, when it is done\n'] : []
    return ['  ', sp('acc', '●'), '  ', sp('dm', 'coach'), '\n\n  ', sp('t', 'Your chats get heavy, fast.'), '\n\n', story,
      '  ', sp('acc', '▸ The move'), '   finish a job → /clear → one-line brief\n', ba, '\n  ', BTN('Tell me more'), BTN("I'll try it"), BTN('Not for me')]
  }
  function TODAY() {
    var bars = [30, 44, 26, 52, 38, 60, 48].map(function (px) { var i = h('i'); i.style.height = px + 'px'; return i })
    return [h('div', 'bb', '● ● ●   yescoach · today'), h('div', 'bc', h('h6', '', 'Your day, on one page'),
      h('div', 'sub', 'prompts · re-asks · typical cost · vs last week'), h('div', 'bars', bars), h('div', 'tmr', 'Tomorrow, try: one habit, picked from your day'))]
  }
  var tagOf = function (id) { var st = S().s6.steps.find(function (x) { return x.id === id }); return st ? st.tag : '' }
  var DEMO = {
    hint: [
      function () { tReset(); hl(TM.box, tagOf('hint')); typeText(TM.inp, DRAFT, 45) },
      function () { tReset(); TM.inp.textContent = DRAFT; put(TM.gh, HINT()); hl(TM.box, tagOf('hint')) },
      function () { tReset(); TM.inp.textContent = DRAFT; put(TM.gh, HINT()); TM.key.classList.add('on'); hl(TM.box, tagOf('hint')); later(1000, function () { TM.key.classList.remove('on'); put(TM.gh); TM.inp.textContent = BETTER }) }],
    review: [
      function () { tReset(); hl(TM.box, tagOf('review')); typeText(TM.inp, DRAFT + ' ' + TRIG, 45) },
      function () { tReset(); TM.inp.textContent = DRAFT + ' ' + TRIG; put(TM.band, sp('t', 'yescoach · checking your prompt…')); hl(TM.band, tagOf('review')); later(900, function () { put(TM.band, REVIEW(false)); hl(TM.band, tagOf('review')) }) },
      function () { tReset(); TM.inp.textContent = DRAFT + ' ' + TRIG; put(TM.band, REVIEW(true)); hl(TM.band, tagOf('review')); later(1200, function () { put(TM.band); TM.inp.textContent = ''; add(TM.log, h('div', 'u sent', BETTER)); hl(TM.log, '✓ SENT') }) }],
    guard: [
      function () { tReset(); hl(TM.box, tagOf('guard')); typeText(TM.inp, PASTED, 30) },
      function () { tReset(); TM.inp.textContent = PASTED; put(TM.band, PASTE()); hl(TM.band, tagOf('guard')) }],
    score: [
      function () { tReset(LOG4); hl(TM.log, tagOf('score')) },
      function () { tReset(LOG4); typeText(TM.inp, '/coach why', 70, function () { later(400, function () { TM.inp.textContent = ''; put(TM.band, WHY()); hl(TM.band, tagOf('score')) }) }) }],
    me: [
      function () { tReset(); typeText(TM.inp, '/coach me', 70, function () { later(400, function () { TM.inp.textContent = ''; put(TM.band, ME()); hl(TM.band, tagOf('me')) }) }) }],
    today: [
      function () { tReset(); typeText(TM.inp, '/coach today', 70, function () { later(400, function () { TM.inp.textContent = ''; add(TM.log, [h('div', 'u', '/coach today'), h('div', 'd', '⎿ Your day is open in your browser')]); put(TM.br, TODAY()); TM.br.classList.add('on'); TM.win.classList.add('focus') }) }) }],
  }

  // ── the scenes and their beats: f = what is lit now ──
  var C = {
    s0: new Coach($('#st0'), { x: 32 }), s1: new Coach($('#st1'), { x: 30 }), s2: new Coach($('#ln2'), { x: 10 }), s3: new Coach($('#ln3'), { x: 4 }),
    s4: new Coach($('#ln4'), { x: 6 }), s5: new Coach($('#ln5'), { x: 50, bub: 'top' }), s6: new Coach($('#ln6'), { x: 50, bub: 'top' }),
    s7: new Coach($('#ln7'), { x: 6 }), s8: new Coach($('#st8'), { x: 46, bub: 'top' }),
  }
  var shape = SCRIPTS.en
  var S2 = {
    prompts: { walk: 10, pose: 'impressed', f: ['#b-p'] },
    tokens: { walk: 40, pose: 'pointing', f: ['#b-t', '#fw'] },
    waste: { walk: 76, pose: 'stern', f: ['#b-w', '#fw'], waste: 1 },
    split: { walk: 84, pose: 'facepalm', f: ['#bkd'], waste: 1 },
    verdict: { walk: 40, pose: 'proud', f: [], waste: F.waste ? 1 : 0 },
  }
  var X3 = [16.5, 50, 83.5]
  function line(path) { return function () { return get(S(), path) } }
  function wasteOn(b) { if (b.waste) $('#fuel').classList.add('waste') }
  var ALL = [
    { id: 's0', beats: [{ pose: 'welcome', f: [], line: line('s0.beats.0') }] },
    { id: 's1', beats: [
      { walk: 30, pose: 'whistle', f: ['#s1h'], line: line('s1.beats.0'), show: function () { $('#tweet').classList.add('on'); later(1500, function () { $('#tweet').classList.remove('on') }) } },
      { pose: 'facepalm', f: ['#s1s'], line: line('s1.beats.1') },
      { pose: 'wag', f: [], line: line('s1.beats.2') }] },
    { id: 's2', beats: shape.s2.show.slice(0, shape.s2.beats.length).map(function (k, i) {
      var b = S2[k] || S2.verdict
      return { walk: b.walk, pose: b.pose, f: b.f, line: line('s2.beats.' + i), show: function () { wasteOn(b) } }
    }) },
    { id: 's3', beats: shape.s3.cards.map(function (c, i) {
      var ok = c.kind === 'file_refs' || c.kind === 'used'
      return { walk: X3[i], face: i === 2 ? 'left' : 'right', pose: ok ? 'impressed' : ['wag', 'facepalm', 'stern'][i], f: ['#tc' + i], line: line('s3.beats.' + i) }
    }) },
    { id: 's4', beats: shape.s4.beats.length ? [{ pose: 'proud', f: ['#s4h'], line: line('s4.beats.0') }].concat(shape.s4.locks.map(function (l, i) {
      return { walk: X3[i], face: i === 2 ? 'left' : 'right', pose: ['stern', 'wag', 'facepalm'][i], f: ['#lk' + i], line: line('s4.beats.' + (i + 1)) }
    })) : [] },
    { id: 's5', beats: [].concat.apply([], shape.s5.lessons.map(function (l, i) {
      var p = 's5.lessons.' + i + '.beats.'
      return [
        { grp: i, pose: 'stern', face: 'left', f: ['#lyou'], line: line(p + 0), pre: function () { if (LCUR !== i) renderLesson(i) } },
        { grp: i, pose: 'facepalm', face: 'left', f: ['#lg'], line: line(p + 1) },
        { grp: i, pose: 'wag', face: 'left', f: [], hop: 1, line: line(p + 2) },
        { grp: i, pose: 'pointing', face: 'right', hop: 1, f: ['#lp2'], line: line(p + 3) },
        { grp: i, pose: 'impressed', face: 'right', f: ['#lf'], line: line(p + 4), show: function () { later(150, function () { $('#leb').style.width = $('#leb').dataset.w + '%'; $('#lea').style.width = $('#lea').dataset.w + '%' }) } }]
    })) },
    { id: 's6', beats: [].concat.apply([], shape.s6.steps.map(function (st, i) {
      var n = st.beats.length
      return st.beats.map(function (_, k) {
        var frames = DEMO[st.id] || []
        return { step: i, pose: k === 0 ? 'pointing' : (k === n - 1 ? 'impressed' : 'wag'), hop: k === 0, f: [], line: line('s6.steps.' + i + '.beats.' + k),
          pre: function () { $$('#steps li').forEach(function (li, j) { li.classList.toggle('on', j === i); li.classList.toggle('done', j < i) }) },
          show: function () { var fr = frames[Math.min(k, frames.length - 1)]; if (fr) fr() } }
      })
    })) },
    { id: 's7', beats: [{ walk: 16.5, pose: 'stern', f: ['#ic0'], line: line('s7.beats.0') }, { walk: 50, pose: 'wag', f: ['#ic1'], line: line('s7.beats.1') }, { walk: 83.5, face: 'left', pose: 'proud', f: ['#ic2'], line: line('s7.beats.2') }] },
    { id: 's8', beats: [{ pose: 'wag', f: ['#s8h'], line: line('s8.beats.0') }, { pose: 'proud', hop: 1, f: ['#reward'], line: line('s8.beats.1'), show: function () { confetti() } }, { pose: 'welcome', f: ['#road'], line: line('s8.beats.2') }] },
  ]
  // A scene with nothing to say is skipped: Next goes to the following one.
  var SC = ALL.filter(function (sc) { return sc.beats.length > 0 })
  SC.forEach(function (sc) { sc.c = C[sc.id] })
  var sayOf = function (s, i) { var v = SC[s].beats[i].line(); return v == null ? '' : v }

  function confetti() {
    if (INSTANT) return
    var host = $('#st8')
    for (var i = 0; i < 26; i++) {
      (function (i) {
        var c = h('i', 'conf')
        c.style.background = ['#ef7d50', '#d6b26a', '#7fd19b', '#f7f2ea'][i % 4]
        c.style.setProperty('--dx', (Math.random() * 360 - 180) + 'px')
        c.style.setProperty('--dy', (Math.random() * 260 - 200) + 'px')
        host.appendChild(c)
        setTimeout(function () { c.classList.add('go') }, i * 20)
        setTimeout(function () { c.remove() }, 2200)
      })(i)
    }
  }

  // ── the player: the person drives ──
  var secs = $$('section')
  var P = { s: 0, i: 0 }, AUTO = false, autoT = null
  function focus(s, i) {
    var sc = SC[s], sec = d.getElementById(sc.id)
    var q = function (list) { return [].concat.apply([], list.map(function (x) { return $$(x) })) }
    var now = q(sc.beats[i].f)
    // a lesson starts clean: only its own earlier beats stay dimmed
    var g = sc.beats[i].grp
    var before = q([].concat.apply([], sc.beats.slice(0, i).filter(function (b) { return b.grp === g }).map(function (b) { return b.f })))
    ;[].slice.call(sec.querySelectorAll('.fx')).forEach(function (el) {
      var lit = now.indexOf(el) >= 0, past = !lit && before.indexOf(el) >= 0
      el.classList.toggle('lit', lit)
      el.classList.toggle('past', past)
    })
  }
  function resetScene(s) {
    var sc = SC[s]
    sc.c.reset()
    ;[].slice.call(d.getElementById(sc.id).querySelectorAll('.fx')).forEach(function (el) { el.classList.remove('lit', 'past') })
    if (sc.id === 's2') $('#fuel').classList.remove('waste')
    if (sc.id === 's5') renderLesson(0)
    if (sc.id === 's6') { tReset(); $$('#steps li').forEach(function (l) { l.classList.remove('on', 'done') }) }
    if ($('#tweet')) $('#tweet').classList.remove('on')
    $$('#leb,#lea').forEach(function (x) { x.style.width = 0 })
  }
  function apply(b, c, s, i) {
    if (b.walk != null) c.walk(b.walk, b.face); else if (b.face) c.face(b.face)
    if (b.pose) c.pose(b.pose)
    if (b.pre) b.pre()
    focus(s, i)
    if (b.show) b.show()
  }
  function setHash() {
    if (!P.s) return
    var h0 = new URLSearchParams(location.hash.slice(1))
    var hs = 's=' + SC[P.s].id.slice(1) + '&b=' + (P.i + 1) + '&lang=' + LANG + (h0.has('shot') ? '&shot' : '')
    try { history.replaceState(null, '', '#' + hs) } catch (e) { /* a page opened from a file may refuse; the hash is a nicety */ }
  }
  function show(s, i, animate) {
    clearT(); clearTimeout(autoT)
    var sc = SC[s]
    var stepOn = animate && s === P.s && i === P.i + 1
    secs.forEach(function (x) { x.classList.toggle('cur', x.id === sc.id) })
    if (!stepOn) { var was = INSTANT; INSTANT = true; resetScene(s); for (var k = 0; k < i; k++) apply(sc.beats[k], sc.c, s, k); INSTANT = was }
    var quiet = INSTANT
    if (!animate) INSTANT = true
    P = { s: s, i: i }
    var b = sc.beats[i]
    var walking = !INSTANT && b.walk != null && b.walk !== sc.c.x
    apply(b, sc.c, s, i)
    if (b.hop) sc.c.hop()
    if (walking) T.push(setTimeout(function () { sc.c.say(sayOf(s, i)) }, 1150)); else sc.c.say(sayOf(s, i))
    INSTANT = quiet
    progress(); setHash()
    if (AUTO) autoT = setTimeout(next, readTime(s, i) + (walking ? 1150 : 0))
  }
  function readTime(s, i) {
    var sec = d.getElementById(SC[s].id)
    var lit = [].slice.call(sec.querySelectorAll('.fx.lit')).map(function (e) { return e.innerText }).join(' ')
    return Math.max(6000, (sayOf(s, i) + ' ' + lit).split(/\s+/).length * 450)
  }
  function next() { if (P.s === 0) return; var sc = SC[P.s]; if (P.i < sc.beats.length - 1) show(P.s, P.i + 1, true); else if (P.s < SC.length - 1) show(P.s + 1, 0, true) }
  function back() { if (P.i > 0) show(P.s, P.i - 1, false); else if (P.s > 1) show(P.s - 1, SC[P.s - 1].beats.length - 1, false) }
  function progress() {
    var dots = []
    for (var j = 1; j < SC.length; j++) {
      if (j !== P.s) { dots.push(h('i', 'sd' + (j < P.s ? ' on' : ''))); continue }
      dots.push(h('span', 'grp', SC[j].beats.map(function (_, k) { return h('i', (k <= P.i ? 'on' : '') + (k === P.i ? ' now' : '')) })))
    }
    put($('#prog'), dots)
    $('#bk').disabled = P.s <= 1 && P.i === 0
    var last = P.s === SC.length - 1 && P.i === SC[P.s].beats.length - 1
    $('#nx').firstChild.textContent = last ? UI[LANG].done : UI[LANG].next
    $('.nav').style.visibility = P.s === 0 ? 'hidden' : 'visible'
    $('#prog').style.visibility = P.s === 0 ? 'hidden' : 'visible'
  }
  function setLang(l) { LANG = l === 'hi' ? 'hi' : 'en'; fill(); if (P.s > 0) show(P.s, P.i, false); else SC[0].c.say(sayOf(0, 0)) }
  $('#nx').onclick = function (e) { e.stopPropagation(); next() }
  $('#bk').onclick = function (e) { e.stopPropagation(); back() }
  $('#au').onclick = function (e) { e.stopPropagation(); AUTO = !AUTO; $('#au').classList.toggle('on', AUTO); $('#au').textContent = AUTO ? UI[LANG].autoOn : UI[LANG].auto; clearTimeout(autoT); if (AUTO) autoT = setTimeout(next, readTime(P.s, P.i)) }
  $$('#lang button').forEach(function (b) { b.onclick = function (e) { e.stopPropagation(); setLang(b.dataset.lang) } })
  $$('[data-pick]').forEach(function (b) { b.onclick = function (e) { e.stopPropagation(); LANG = b.dataset.pick === 'hi' ? 'hi' : 'en'; fill(); show(1, 0, true) } })
  $('#lmore button').onclick = function (e) { e.stopPropagation(); $('#lmore').classList.toggle('open') }
  var s5i = SC.findIndex(function (x) { return x.id === 's5' }), s6i = SC.findIndex(function (x) { return x.id === 's6' })
  $('#tabs').onclick = function (e) { e.stopPropagation(); var b = e.target.closest('button'); if (b && s5i > 0) show(s5i, +b.dataset.l * 5, false) }
  $('#steps').onclick = function (e) { e.stopPropagation(); var li = e.target.closest('li'); if (li && s6i > 0) show(s6i, SC[s6i].beats.findIndex(function (b) { return b.step === +li.dataset.i }), false) }
  d.addEventListener('click', function (e) { if (e.target.closest('button,a,.lang,.more')) return; next() })
  window.addEventListener('keydown', function (e) {
    if ([' ', 'ArrowRight', 'Enter'].indexOf(e.key) >= 0) { if (e.target.closest && e.target.closest('button') && e.key !== 'ArrowRight') return; e.preventDefault(); next() }
    if (['ArrowLeft', 'Backspace'].indexOf(e.key) >= 0) { e.preventDefault(); back() }
  })

  // start: #s=N&b=K&lang=en|hi (&shot hides the controls, for screenshots)
  var hp = new URLSearchParams(location.hash.slice(1))
  if (hp.get('lang')) LANG = hp.get('lang') === 'hi' ? 'hi' : 'en'
  fill()
  if (hp.has('shot')) d.body.classList.add('shot', 'jump')
  var want = +(hp.get('s') || 0), bi = hp.has('b') ? Math.max(0, +hp.get('b') - 1) : 0
  var at = want > 0 ? SC.findIndex(function (x) { return +x.id.slice(1) >= want }) : -1
  if (at > 0) show(at, Math.min(bi, SC[at].beats.length - 1), false)
  else { secs[0].classList.add('cur'); SC[0].c.say(sayOf(0, 0)); progress() }
}

export const START_JS = `(${startPlayer.toString()})(document, window);`
