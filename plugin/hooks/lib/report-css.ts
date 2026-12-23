// 5b: the look of the /coach report and study pages (lib/report-page, lib/study-page),
// from the approved prototype (.superpowers/rethink/reports-v3.html): a calm neutral
// light background, liquid-glass panels (solid when backdrop-filter is missing),
// system fonts only; nothing fetched.

// Shared by both pages: colours, glass, the header bar and its switches.
const BASE = `
:root{
  --ink:#1c1a17;--soft:#4c4741;--dim:#6f6861;--line:rgba(28,26,23,.09);
  --hot:#c4531f;--hotbg:rgba(232,116,63,.12);--good:#1f7a48;--goodbg:rgba(31,122,72,.1);
  --serif:ui-serif,"New York","Iowan Old Style",Georgia,serif;
  --sans:-apple-system,BlinkMacSystemFont,"SF Pro Text","Segoe UI",Roboto,sans-serif;
  --mono:ui-monospace,"SF Mono",SFMono-Regular,Menlo,monospace;
}
*{box-sizing:border-box;margin:0;padding:0}
body{color:var(--ink);font:16px/1.55 var(--sans);-webkit-font-smoothing:antialiased;min-height:100vh;overflow-x:hidden;
  background:radial-gradient(1200px 600px at 15% -10%,#ffffff 0%,rgba(255,255,255,0) 60%),radial-gradient(900px 600px at 100% 110%,#e9e8e4 0%,rgba(233,232,228,0) 60%),#f1f0ed}
.glass{background:rgba(255,255,255,.58);-webkit-backdrop-filter:blur(24px) saturate(160%);backdrop-filter:blur(24px) saturate(160%);
  border:1px solid rgba(255,255,255,.9);border-radius:26px;
  box-shadow:inset 0 1px 0 rgba(255,255,255,1),inset 0 0 0 1px rgba(255,255,255,.35),0 1px 2px rgba(28,26,23,.04),0 14px 40px rgba(28,26,23,.07)}
@supports not ((backdrop-filter:blur(1px)) or (-webkit-backdrop-filter:blur(1px))){.glass{background:rgba(255,255,255,.94)}}
.wrap{max-width:1180px;margin:0 auto;padding:0 32px}
header{position:sticky;top:0;z-index:20;padding:14px 0}
.hd{display:flex;align-items:center;gap:16px;padding:10px 12px 10px 18px;border-radius:20px}
.brand{flex:1;min-width:0}.brand b{font:650 15px/1.2 var(--sans);display:block}.brand span{font-size:13px;color:var(--dim)}
.seg{display:flex;padding:3px;border-radius:99px;background:rgba(28,26,23,.05)}
.seg button{all:unset;cursor:pointer;font:600 14px/1 var(--sans);padding:9px 15px;border-radius:99px;color:var(--soft);transition:background .2s,color .2s;text-align:center}
.seg button:hover{color:var(--ink)}
.seg button.on{background:#fff;color:var(--ink);box-shadow:0 1px 3px rgba(0,0,0,.1)}
.seg.sm button{font-size:13px;padding:7px 12px}
button:focus-visible,a:focus-visible,summary:focus-visible,input:focus-visible{outline:2px solid var(--hot);outline-offset:2px}
.k{font:700 12px/1.2 var(--sans);letter-spacing:.13em;text-transform:uppercase;color:var(--dim)}
h2{font:600 30px/1.12 var(--serif);letter-spacing:-.01em}
code{font:600 .92em var(--mono)}
.copy{all:unset;cursor:pointer;font:650 12.5px/1 var(--sans);padding:7px 11px;border-radius:99px;background:#fff;border:1px solid var(--line);color:var(--ink);white-space:nowrap;box-shadow:0 1px 2px rgba(0,0,0,.05)}
.copy:hover{border-color:rgba(28,26,23,.25)}
.copy.ok{color:var(--good);border-color:rgba(31,122,72,.35)}
.coach svg{width:100%;height:100%;overflow:visible;display:block}
.coach .ar,.coach .mo,.coach .x,.coach .e-happy{display:none}
.coach[data-pose=point] :is(.a-point,.m-smirk){display:inline}
.coach[data-pose=thumb] :is(.a-thumb,.m-grin,.x-spark){display:inline}
.coach[data-pose=stern] :is(.a-down,.m-flat){display:inline}
.coach[data-pose=wave] :is(.a-wave,.m-smile){display:inline}
.coach .brow-r{transform-box:fill-box;transform-origin:center}
.coach[data-pose=point] .brow-r{transform:translateY(-7px) rotate(-8deg)}
.anim .coach .e-open{transform-box:fill-box;transform-origin:center;animation:blink 4.6s infinite}
@keyframes blink{0%,94%,100%{transform:scaleY(1)}97%{transform:scaleY(.08)}}
.anim .coach .fig{animation:breathe 3.6s ease-in-out infinite}
@keyframes breathe{50%{transform:translateY(-2px)}}
footer{padding:0 32px 36px;color:var(--dim);font-size:13px;max-width:1180px;margin:0 auto}
@media (max-width:640px){
  .wrap{padding:0 14px}header{padding:10px 0}
  .hd{flex-wrap:wrap;gap:10px}
  .glass{border-radius:22px}
  h2{font-size:25px}
  footer{padding:0 18px 28px}
}
@media (prefers-reduced-motion:reduce){*,*::before,*::after{transition:none!important;animation:none!important;scroll-behavior:auto!important}}
`

export const REPORT_CSS = `${BASE}
main{padding:8px 0 28px;display:grid;grid-template-columns:repeat(12,minmax(0,1fr));gap:20px}

/* hero: the coach speaks */
.hero{grid-column:1/-1;display:grid;grid-template-columns:170px minmax(0,1fr) 250px;gap:28px;align-items:end;padding:22px 32px 0;overflow:hidden}
.coachbox{height:236px;position:relative}
.coach{position:absolute;left:0;bottom:0;width:162px;height:236px}
.anim .coach .x-spark{transform-box:fill-box;transform-origin:center;animation:spark 1.4s ease-in-out infinite alternate}
@keyframes spark{from{transform:scale(.7)}to{transform:scale(1.1) rotate(15deg)}}
.bubble{align-self:center;position:relative;background:#fff;border-radius:22px 22px 22px 6px;padding:20px 24px;box-shadow:0 8px 30px rgba(28,26,23,.08);margin-bottom:30px}
.bubble::before{content:"";position:absolute;left:-10px;bottom:18px;border:10px solid transparent;border-right-color:#fff;border-left:0}
.bubble .k{margin-bottom:8px}
.bubble p{font:500 23px/1.4 var(--serif)}
.bubble p b{color:var(--hot);font-weight:600;white-space:nowrap}
.num{align-self:center;padding-bottom:30px}
.num .n{font:600 76px/.95 var(--serif);letter-spacing:-.03em;color:var(--good)}
.num .n.none{color:var(--dim)}
.num .l{font-size:15px;color:var(--soft);margin-top:8px}
.num .d{font:650 14px var(--sans);margin-top:6px}
.up{color:var(--good)}.dn{color:var(--hot)}.fl{color:var(--dim)}

/* the pro move */
.move{grid-column:span 7;align-self:start;padding:28px 30px;display:flex;flex-direction:column;gap:16px}
.mhead .k{color:var(--hot)}
.mhead{display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap}
.new{font:650 12px/1 var(--sans);padding:6px 10px;border-radius:99px;background:var(--hotbg);color:var(--hot)}
.move .wow{font-size:17px;color:var(--soft)}
.whyyou{font-size:15px;color:var(--soft);border-left:3px solid var(--hot);padding:2px 0 2px 14px}
.whyyou b{color:var(--ink);font-weight:650}
.ww{font-size:13.5px;color:var(--dim);margin-top:-8px}
.ex{display:grid;grid-template-columns:minmax(0,1fr) 24px minmax(0,1.4fr);gap:10px;align-items:start}
.ex .arrow{display:grid;place-items:center;color:var(--dim);padding-top:12px}
.q{font:13.5px/1.55 var(--mono);border-radius:14px;padding:12px 14px;white-space:pre-wrap;overflow-wrap:anywhere}
.q small{display:block;font:650 11px/1 var(--sans);letter-spacing:.12em;text-transform:uppercase;margin-bottom:8px}
.q.was{background:rgba(28,26,23,.04);border:1px solid var(--line)}.q.was small{color:var(--dim)}
.q.now{background:#1f1c19;color:#f3eee6}.q.now small{color:#ef9a72}
.steps{list-style:none;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px;counter-reset:s}
.steps li{counter-increment:s;font-size:14px;color:var(--soft);background:rgba(255,255,255,.6);border:1px solid rgba(255,255,255,.9);border-radius:14px;padding:12px 14px}
.steps li::before{content:counter(s);display:grid;place-items:center;width:22px;height:22px;border-radius:50%;background:var(--ink);color:#fff;font:700 12px/1 var(--sans);margin-bottom:8px}
.try{display:flex;align-items:center;gap:12px;background:rgba(255,255,255,.7);border:1px solid rgba(255,255,255,.95);border-radius:14px;padding:10px 10px 10px 14px}
.try .k{color:var(--hot);flex:none}
.try code{flex:1;min-width:0;font:13.5px/1.45 var(--mono);color:var(--ink);overflow-wrap:anywhere}
.mfoot{display:flex;flex-direction:column;gap:8px;border-top:1px solid var(--line);padding-top:14px;font-size:14px;color:var(--soft)}
.links{display:flex;gap:18px;flex-wrap:wrap;align-items:baseline}
.mfoot a{color:var(--ink);font-weight:650;text-decoration:none;border-bottom:1.5px solid var(--hot)}
.mfoot a:hover{color:var(--hot)}
.mfoot a.study{color:#fff;background:var(--ink);border:0;border-radius:99px;padding:8px 14px}
.mfoot a.study:hover{background:var(--hot);color:#fff}
.tmr b{color:var(--ink)}

/* right column */
.side{grid-column:span 5;align-self:start;display:flex;flex-direction:column;gap:20px}
.cons{padding:26px 28px}
.streak{display:flex;align-items:baseline;gap:12px;margin:10px 0 16px}
.streak b{font:600 54px/1 var(--serif);color:var(--hot)}
.streak span{font-size:15px;color:var(--soft)}
.dots{display:grid;grid-template-columns:repeat(14,minmax(0,1fr));gap:5px}
.dots i{aspect-ratio:1;border-radius:50%;background:rgba(28,26,23,.08);max-width:26px}
.dots i.on{background:var(--good)}
.dots i.off{background:transparent;border:1.5px dashed rgba(28,26,23,.14)}
.dots i.today{box-shadow:0 0 0 2px #fff,0 0 0 4px var(--ink)}
.dx{display:flex;justify-content:space-between;font-size:12.5px;color:var(--dim);margin-top:8px}
.leg{display:flex;gap:14px;font-size:12.5px;color:var(--dim);margin-top:12px;flex-wrap:wrap}
.leg i{display:inline-block;width:10px;height:10px;border-radius:50%;margin-right:5px;vertical-align:-1px}
.leg i.on{background:var(--good)}.leg i.mi{background:rgba(28,26,23,.1)}.leg i.off{border:1.5px dashed rgba(28,26,23,.25)}
.cons .meaning{font-size:14px;color:var(--soft);margin-top:12px}
.cons .meaning b{color:var(--ink)}
.nums{padding:24px 28px}
.three{display:flex;flex-direction:column;gap:12px;margin-top:12px}
.three div{display:grid;grid-template-columns:92px 1fr;gap:12px;align-items:baseline}
.three b{font:600 28px/1 var(--serif)}
.three span{font-size:14px;color:var(--soft);line-height:1.4}
details{margin-top:14px;border-top:1px solid var(--line);padding-top:12px}
summary{cursor:pointer;font:600 14px var(--sans);color:var(--soft);list-style:none;display:inline-flex;gap:8px;align-items:center}
summary::-webkit-details-marker{display:none}
summary::before{content:"+";font:600 15px/1 var(--sans);width:22px;height:22px;display:grid;place-items:center;border-radius:50%;background:#fff;border:1px solid var(--line)}
details[open] summary::before{content:"−"}
.all{display:grid;grid-template-columns:1fr 1fr;gap:0 20px;margin-top:10px}
.all div{display:flex;justify-content:space-between;gap:10px;font-size:13.5px;padding:7px 0;border-bottom:1px solid var(--line)}
.all b{font:600 13.5px var(--mono)}.all span{color:var(--soft)}
.note{font-size:12.5px;color:var(--dim);margin-top:10px}

@media (max-width:1000px){
  .hero{grid-template-columns:140px minmax(0,1fr)}.num{grid-column:1/-1;padding:0 0 24px;display:flex;gap:18px;align-items:baseline;flex-wrap:wrap}
  .coachbox{height:200px}.coach{width:137px;height:200px}
  .move,.side{grid-column:1/-1}
}
@media (max-width:640px){
  .brand{flex-basis:calc(100% - 150px)}
  .seg.tabs{order:3;width:100%}.seg.tabs button{flex:1;padding:9px 4px}
  main{gap:14px}
  .hero{grid-template-columns:96px minmax(0,1fr);gap:12px;padding:18px 16px 0;align-items:end}
  .coachbox{height:140px}.coach{width:96px;height:140px}
  .bubble{grid-column:1/-1;grid-row:1;margin-bottom:6px;padding:16px 18px;border-radius:20px 20px 20px 6px}
  .bubble::before{left:30px;bottom:-10px;border:10px solid transparent;border-top-color:#fff;border-bottom:0}
  .bubble p{font-size:19px}
  .num{grid-column:2;padding:0 0 18px;display:block}.num .n{font-size:58px}
  .move,.cons,.nums{padding:22px 18px}
  .ex{grid-template-columns:1fr}.ex .arrow{transform:rotate(90deg);height:16px;padding:0}
  .steps{grid-template-columns:1fr}
  .try{flex-wrap:wrap}.try code{flex-basis:100%;order:3}.try .copy{margin-left:auto}
  .all{grid-template-columns:1fr}
}
`

export const STUDY_CSS = `${BASE}
.hd .coach{position:relative;width:34px;height:48px;flex:none;margin:-4px 0 -6px}
main.study{display:grid;grid-template-columns:320px minmax(0,1fr);gap:20px;padding-top:8px;padding-bottom:28px;align-items:start}
.list{position:sticky;top:96px;max-height:calc(100vh - 116px);display:flex;flex-direction:column;padding:16px 10px 10px 16px}
.search{all:unset;box-sizing:border-box;width:calc(100% - 6px);font:15px/1.2 var(--sans);padding:10px 14px;border-radius:12px;background:rgba(255,255,255,.85);border:1px solid var(--line);color:var(--ink)}
.search::placeholder{color:var(--dim)}
.scroll{overflow:auto;margin-top:12px;padding-right:6px;flex:1;min-height:0}
.grp{font:700 12px/1.2 var(--sans);letter-spacing:.13em;text-transform:uppercase;color:var(--ink);margin:16px 0 2px 8px}
.grp:first-child{margin-top:4px}
.cat{font:600 12px/1.2 var(--sans);color:var(--dim);margin:12px 0 4px 8px;text-transform:capitalize}
.list a{display:flex;justify-content:space-between;gap:10px;align-items:baseline;padding:7px 8px;border-radius:10px;color:var(--soft);text-decoration:none;font-size:14px;line-height:1.35}
.list a small{color:var(--dim);font-size:12px;flex:none}
.list a:hover{background:rgba(255,255,255,.7);color:var(--ink)}
.list a.on{background:#fff;color:var(--ink);font-weight:600;box-shadow:0 1px 3px rgba(0,0,0,.08)}
.list a.pick{background:var(--hotbg);color:var(--ink)}
.list a.pick.on{background:#fff;box-shadow:inset 3px 0 0 var(--hot),0 1px 3px rgba(0,0,0,.08)}
.list .none{font-size:14px;color:var(--dim);padding:8px}
article{padding:30px 34px;display:flex;flex-direction:column;gap:20px;min-width:0}
.ahead{display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap;align-items:center}
.ahead .k{color:var(--hot)}
.tag{font:650 12px/1 var(--sans);padding:6px 10px;border-radius:99px;background:var(--hotbg);color:var(--hot)}
.tag.p{background:var(--goodbg);color:var(--good)}
.hook{font-size:17px;color:var(--soft);margin-top:-8px}
.ww{font-size:13.5px;color:var(--dim);margin-top:-12px}
article section{display:flex;flex-direction:column;gap:8px}
article h3{font:700 12px/1.2 var(--sans);letter-spacing:.13em;text-transform:uppercase;color:var(--dim)}
article p{font-size:15.5px;color:var(--ink);max-width:72ch}
.hi p{font:500 19px/1.5 var(--serif)}
ol.how{list-style:none;counter-reset:s;display:flex;flex-direction:column;gap:8px;max-width:76ch}
ol.how li{counter-increment:s;display:grid;grid-template-columns:26px 1fr;gap:10px;font-size:15px;align-items:start}
ol.how li::before{content:counter(s);display:grid;place-items:center;width:22px;height:22px;border-radius:50%;background:var(--ink);color:#fff;font:700 12px/1 var(--sans);margin-top:1px}
.walk{display:flex;flex-direction:column;gap:0;border-left:2px solid var(--line);margin-left:4px;max-width:76ch}
.walk div{position:relative;padding:4px 0 8px 16px;font-size:15px;color:var(--soft)}
.walk div::before{content:"";position:absolute;left:-8px;top:11px;width:10px;height:10px;border-radius:50%;background:#fff;border:2px solid var(--dim)}
.walk b{color:var(--ink);font-weight:650}
.pit{display:flex;flex-direction:column;gap:8px}
.pit div{display:grid;grid-template-columns:minmax(0,1fr) 22px minmax(0,1fr);gap:8px;align-items:start;font-size:14.5px}
.pit span{border-radius:12px;padding:10px 12px}
.pit .m{background:rgba(196,83,31,.07);color:var(--soft)}
.pit .a{background:var(--goodbg);color:var(--ink)}
.pit i{font-style:normal;color:var(--dim);text-align:center;padding-top:10px}
.prac{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px}
.prac div{background:rgba(255,255,255,.6);border:1px solid rgba(255,255,255,.95);border-radius:14px;padding:12px 14px;font-size:14px;color:var(--soft)}
.prac small{display:block;font:700 11px/1 var(--sans);letter-spacing:.12em;text-transform:uppercase;margin-bottom:8px;color:var(--good)}
.prac div:nth-child(2) small{color:#9a6a12}.prac div:nth-child(3) small{color:var(--hot)}
.try{display:flex;align-items:center;gap:12px;background:#1f1c19;color:#f3eee6;border-radius:14px;padding:10px 10px 10px 14px}
.try code{flex:1;min-width:0;font:13.5px/1.45 var(--mono);overflow-wrap:anywhere}
.try small{font:650 11px/1 var(--sans);letter-spacing:.12em;text-transform:uppercase;color:#ef9a72;flex:none}
.deep{display:flex;flex-direction:column;gap:6px}
.deep div{font-size:14.5px;color:var(--soft)}
.deep a{color:var(--ink);font-weight:650;text-decoration:none;border-bottom:1.5px solid var(--hot);overflow-wrap:anywhere}
.deep a:hover{color:var(--hot)}
.back{font-size:14px}.back a{color:var(--soft)}
@media (max-width:860px){
  main.study{grid-template-columns:1fr}
  .list{position:static;max-height:46vh}
}
@media (max-width:640px){
  .brand{flex-basis:calc(100% - 160px)}
  article{padding:22px 18px}
  .pit div{grid-template-columns:1fr}.pit i{transform:rotate(90deg);padding:0;height:14px}
  .prac{grid-template-columns:1fr}
  .try{flex-wrap:wrap}.try code{flex-basis:100%;order:3}.try .copy{margin-left:auto}
}
`
