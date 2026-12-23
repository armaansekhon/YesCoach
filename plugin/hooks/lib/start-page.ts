// 5a: the /coach start story page — one self-contained HTML file (no network,
// system fonts), the approved prototype (.superpowers/rethink/story-APPROVED.html)
// with the person's FACTS and both scripts. All their data is in one JSON block
// (escaped so it can never close the script); the player (lib/start-js) reads it
// and sets every text with textContent. The markup here is fixed: no person or
// model text is ever written into it.
import { START_CSS } from './start-css'
import { START_JS } from './start-js'
import type { StartFacts } from './start-facts'
import type { Scripts } from './start-script'

// JSON that is safe inside <script>: no <, >, & or line separators as themselves.
export function safeJson(v: unknown): string {
  return JSON.stringify(v)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029')
}

const BODY = `<div class="lang" id="lang"><button type="button" data-lang="en">English</button><button type="button" data-lang="hi">Hinglish</button></div>
<div class="prog" id="prog"></div>
<div class="nav"><button type="button" class="bk" id="bk">‹ <span data-u="back"></span></button><button type="button" class="nx" id="nx"><span data-u="next"></span> ›<kbd>space</kbd></button><button type="button" class="au" id="au"></button></div>

<section id="s0"><div class="s0">
  <div class="stage" id="st0"></div>
  <div><h1 style="font-size:clamp(48px,5vw,80px)">English or Hinglish?</h1>
    <div class="pick"><button type="button" data-pick="en"><b>English</b><span>Simple English</span></button><button type="button" data-pick="hi"><b>Hinglish</b><span>Hindi + English mix</span></button></div></div>
</div></section>

<section id="s1"><div class="lbl" data-t="s1.label"></div><div class="s0">
  <div class="stage" id="st1"><div class="tweet" id="tweet">TWEEET!</div></div>
  <div><h1 class="fx" id="s1h" data-t="s1.headline"></h1><div class="stats fx" id="s1s"></div></div>
</div></section>

<section id="s2"><div class="lbl" data-t="s2.label"></div>
  <div class="s2top">
    <div class="big fx" id="b-p"><div class="n"></div><div class="l" data-t="s2.l_prompts"></div></div>
    <div class="big fx" id="b-t"><div class="n"></div><div class="l" data-t="s2.l_tokens"></div></div>
    <div class="big w fx" id="b-w"><div class="n"></div><div class="l" data-t="s2.l_waste"></div></div>
  </div>
  <div class="fx" id="fw"><div class="fuel" id="fuel"></div><div class="fcap" data-t="s2.l_page"></div></div>
  <div class="s2low"><div class="lane" id="ln2"></div><div class="fx" id="bkd"></div></div>
</section>

<section id="s3"><div class="lbl" data-t="s3.label"></div>
  <div class="cards3" id="cards3"></div>
  <div class="lane" id="ln3" style="height:220px"></div>
</section>

<section id="s4"><div class="lbl" data-t="s4.label"></div>
  <div class="s4head fx" id="s4h"><div class="score"><b id="s4score"></b><span data-t="s4.l_score"></span></div><div class="chipsrow" id="chips"></div></div>
  <div class="locks" id="locks"></div>
  <div class="lane" id="ln4" style="height:210px"></div>
</section>

<section id="s5"><div class="lbl" data-t="s5.label"></div>
  <div class="tabs" id="tabs"></div>
  <div class="ltri">
    <div class="pan" id="lp1"><h4 data-t="s5.h_today"></h4><div class="you fx" id="lyou"></div>
      <div class="fx" id="lg"><div class="gh" id="lgh"></div><div class="chips" id="lguess"></div><div id="lxl" style="margin-top:12px"></div></div></div>
    <div class="lane mid" id="ln5"></div>
    <div class="pan after fx" id="lp2"><h4 data-t="s5.h_with"></h4><span class="exl">example</span><div class="code" id="lafter"></div><div id="lclock"></div><div class="chips okc" id="lknow"></div></div>
  </div>
  <div class="lfoot fx" id="lf">
    <div class="eff"><div class="el" id="leffl"></div>
      <div class="er b"><span data-t="s5.today"></span><div class="bar"><i id="leb"></i></div><b id="lebn"></b></div>
      <div class="er a"><span data-t="s5.withit"></span><div class="bar"><i id="lea"></i></div><b id="lean"></b></div></div>
    <div class="more" id="lmore"><button type="button" data-t="s5.more_btn"></button><p id="lmp"></p></div>
  </div>
</section>

<section id="s6"><div class="lbl" data-t="s6.label"></div>
  <div class="s6">
    <div><ol class="steps" id="steps"></ol><div class="lane" id="ln6"></div></div>
    <div class="tw">
      <div class="win" id="win">
        <div class="tbar"><i></i><i></i><i></i><span>claude — ~/work/app</span></div>
        <div class="tbody">
          <div class="tlog tz" id="tlog"></div>
          <div class="tband tz" id="tband"></div>
          <div class="tbox tz" id="tbox"><span class="tag"></span><span>❯ </span><span id="tin"></span><span class="cur"></span><span id="tgh"></span></div>
          <div class="tstat"><span>? for shortcuts</span><span>•ᴗ• ▰▰▱▱▱ Context (chat memory used)</span></div>
        </div>
      </div>
      <div class="key" id="key">Tab</div>
      <div class="browser" id="browser"></div>
    </div>
  </div>
</section>

<section id="s7"><div class="lbl" data-t="s7.label"></div>
  <div class="imp" id="imp"></div>
  <div class="lane" id="ln7" style="height:220px"></div>
</section>

<section id="s8"><div class="s8">
  <div class="stage" id="st8"></div>
  <div><h1 class="fx" id="s8h" style="font-size:clamp(48px,5.2vw,84px)" data-t="s8.headline"></h1>
    <div class="reward fx" id="reward"></div><div class="road fx" id="road"></div></div>
</div></section>`

export function buildStartPage(f: StartFacts, s: Scripts): string {
  const data = safeJson({ facts: f, scripts: { en: s.en, hi: s.hi } })
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; img-src data:; base-uri 'none'; form-action 'none'">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="referrer" content="no-referrer">
<title>Coach · your first session</title>
<style>${START_CSS}</style>
</head>
<body>
${BODY}
<script type="application/json" id="data">${data}</script>
<script>${START_JS}</script>
</body>
</html>
`
}
