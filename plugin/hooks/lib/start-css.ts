// 5a: the look of the /coach start story page (lib/start-page), from the approved
// prototype (.superpowers/rethink/story-APPROVED.html). System fonts only; nothing fetched.
export const START_CSS = `
:root{
  --bg:#0c0a08;--s1:#14110e;--s2:#1b1713;--line:#2a241e;--line2:#3a322a;
  --ink:#f7f2ea;--soft:#d3cabc;--dim:#8f867a;
  --hot:#ef7d50;--hot2:#c25a33;--hotbg:#2a1810;--gold:#d6b26a;--good:#7fd19b;--goodbg:#14241a;--term:#0a0908;
  --serif:ui-serif,"New York","Iowan Old Style",Georgia,serif;
  --sans:-apple-system,BlinkMacSystemFont,"SF Pro Text","Segoe UI",Roboto,sans-serif;
  --mono:ui-monospace,"SF Mono",SFMono-Regular,Menlo,monospace;
}
*{box-sizing:border-box;margin:0;padding:0}
body{background:var(--bg);color:var(--ink);font:17px/1.55 var(--sans);-webkit-font-smoothing:antialiased;overflow-x:hidden}
section{display:none;min-height:100vh;flex-direction:column;justify-content:center;padding:70px max(40px,calc(50vw - 680px)) 130px;position:relative}
section.cur{display:flex;animation:scIn .5s ease}
@keyframes scIn{from{opacity:0}to{opacity:1}}
.lbl{position:absolute;top:28px;left:max(40px,calc(50vw - 680px));font:650 12.5px/1 var(--sans);letter-spacing:.16em;text-transform:uppercase;color:var(--dim)}
h1{font:600 clamp(56px,6.6vw,104px)/.98 var(--serif);letter-spacing:-.03em}
em,h1 b,.hl b{font-style:normal;font-weight:inherit;color:var(--hot)}

/* focus: lit = now, past = dimmed, otherwise hidden */
.fx{opacity:0;transform:translateY(10px);transition:opacity .45s ease,transform .45s ease,filter .45s}
.fx.past{opacity:.24;transform:none;filter:saturate(.3)}
.fx.lit{opacity:1;transform:none;filter:none}

/* nav */
.nav{position:fixed;left:50%;bottom:22px;transform:translateX(-50%);z-index:40;display:flex;align-items:center;gap:10px;white-space:nowrap;width:max-content}
.nav button{all:unset;cursor:pointer;border-radius:99px;font-weight:650;transition:transform .12s,background .2s,opacity .2s}
.nav button:hover{transform:translateY(-1px)}
.nav button:active{transform:scale(.96)}
.nav .bk{padding:12px 18px;color:var(--soft);background:#1f1a16;border:1px solid var(--line2);font-size:15px}
.nav .bk[disabled]{opacity:.3;pointer-events:none}
.nav .nx{padding:14px 32px;background:var(--hot);color:#1d0e06;font-size:17px;box-shadow:0 10px 30px rgba(239,125,80,.25)}
.nav .nx kbd{font:11px var(--mono);opacity:.6;margin-left:8px}
.nav .au{padding:10px 14px;font-size:13px;color:var(--dim);border:1px solid var(--line2)}
.nav .au.on{color:var(--ink);border-color:var(--gold)}
.prog{position:fixed;left:50%;bottom:84px;transform:translateX(-50%);display:flex;gap:5px;z-index:40}
.prog{align-items:center}
.prog i{width:6px;height:6px;border-radius:9px;background:#3f372f}
.prog i.on{background:var(--hot)}
.prog i.now{width:18px}
.prog .grp{display:flex;gap:5px;padding:0 8px}
.prog i.sd{background:#5a4f44}
.prog i.sd.on{background:var(--hot2)}
.lang{position:fixed;top:20px;right:24px;z-index:40;display:flex;background:#1a1612;border:1px solid var(--line2);border-radius:99px;padding:3px}
.lang button{all:unset;cursor:pointer;font:600 13px var(--sans);padding:6px 12px;border-radius:99px;color:var(--dim)}
.lang button.on{background:var(--ink);color:var(--bg)}

/* ── COACH ── */
.coach{position:absolute;bottom:0;left:var(--cx,10%);transform:translateX(-50%);width:calc(var(--ch,220px)*.6875);height:var(--ch,220px);transition:left 1.1s cubic-bezier(.45,.05,.35,1);z-index:5}
.coach svg{width:100%;height:100%;overflow:visible;display:block;transition:transform .25s}
.coach[data-face=left] svg{transform:scaleX(-1)}
.coach .logo{transform-box:fill-box;transform-origin:center}
.coach[data-face=left] .logo{transform:scaleX(-1)}
.coach .ar,.coach .mo,.coach .x{display:none}
/* pose → arm, mouth, extras */
.coach[data-pose=welcome] :is(.a-wave,.m-smile){display:inline}
.coach[data-pose=whistle] :is(.a-whistle,.x-whistle,.x-puff,.e-happy){display:inline}
.coach[data-pose=whistle] :is(.neckw,.e-open){display:none}
.coach[data-pose=stern] :is(.a-down,.m-flat,.x-lid){display:inline}
.coach[data-pose=wag] :is(.a-wag,.m-smirk){display:inline}
.coach[data-pose=facepalm] :is(.a-palm,.m-frown,.x-sweat){display:inline}
.coach[data-pose=impressed] :is(.a-thumb,.m-grin,.x-spark){display:inline}
.coach[data-pose=proud] :is(.a-hip,.m-grin,.e-happy,.x-puff){display:inline}
.coach[data-pose=proud] .e-open{display:none}
.coach[data-pose=pointing] :is(.a-point,.m-smirk){display:inline}
.coach .e-happy{display:none}
.coach .brow{transform-box:fill-box;transform-origin:center;transition:transform .3s}
.coach[data-pose=welcome] .brow{transform:translateY(-5px)}
.coach[data-pose=stern] .brow-l{transform:translateY(3px) rotate(18deg)}
.coach[data-pose=stern] .brow-r{transform:translateY(3px) rotate(-18deg)}
.coach[data-pose=wag] .brow-l{transform:translateY(2px) rotate(12deg)}
.coach[data-pose=wag] .brow-r,.coach[data-pose=pointing] .brow-r{transform:translateY(-9px) rotate(-8deg)}
.coach[data-pose=facepalm] .brow{transform:translateY(-4px) rotate(-6deg)}
.coach[data-pose=impressed] .brow,.coach[data-pose=proud] .brow{transform:translateY(-10px)}
.coach[data-pose=proud] .head{transform:rotate(-5deg);transform-origin:110px 150px}
.coach .head{transition:transform .3s}
.coach .e-open{transform-box:fill-box;transform-origin:center;animation:blink 4.4s infinite}
@keyframes blink{0%,94%,100%{transform:scaleY(1)}97%{transform:scaleY(.08)}}
.coach .neckw{transform-box:fill-box;transform-origin:50% 0;animation:bobw 2.6s ease-in-out infinite}
@keyframes bobw{50%{transform:rotate(8deg)}}
.coach .fig{animation:breathe 3.4s ease-in-out infinite}
@keyframes breathe{50%{transform:translateY(-2px)}}
.coach .a-wave{transform-box:fill-box;transform-origin:10% 100%;animation:wave .8s ease-in-out infinite alternate}
@keyframes wave{to{transform:rotate(-16deg)}}
.coach .a-wag .fing{transform-box:fill-box;transform-origin:50% 100%;animation:wag .35s ease-in-out infinite alternate}
@keyframes wag{from{transform:rotate(-14deg)}to{transform:rotate(14deg)}}
.coach .x-sweat{animation:sweat 1.6s ease-in infinite}
@keyframes sweat{0%{transform:translateY(-4px);opacity:0}30%{opacity:1}100%{transform:translateY(10px);opacity:0}}
.coach .x-spark{animation:spark 1.2s ease-in-out infinite alternate;transform-box:fill-box;transform-origin:center}
@keyframes spark{from{transform:scale(.6) rotate(0)}to{transform:scale(1.1) rotate(20deg)}}
.coach .leg{transform-box:fill-box;transform-origin:50% 0}
.coach.walk .leg-l{animation:stA .3s ease-in-out infinite alternate}
.coach.walk .leg-r{animation:stB .3s ease-in-out infinite alternate}
.coach.walk .fig{animation:bnc .3s ease-in-out infinite alternate}
@keyframes stA{from{transform:rotate(18deg)}to{transform:rotate(-18deg)}}
@keyframes stB{from{transform:rotate(-18deg)}to{transform:rotate(18deg)}}
@keyframes bnc{to{transform:translateY(-7px)}}
.coach.hop svg{animation:hop .45s ease-out}
@keyframes hop{40%{translate:0 -16px}}


.bub{position:absolute;bottom:calc(var(--ch,220px)*.42);left:74%;width:min(340px,32vw);background:#fbf6ee;color:#1a1510;font:600 19px/1.38 var(--sans);padding:14px 18px 16px;border-radius:20px 20px 20px 6px;box-shadow:0 14px 40px rgba(0,0,0,.45);opacity:0;transform:translateY(6px);transition:opacity .45s ease,transform .45s ease;pointer-events:none}
.bub.show{opacity:1;transform:none}
.bub b{color:var(--hot2);font-weight:800}
.coach.bl .bub{left:auto;right:80%;border-radius:20px 20px 6px 20px}
.coach.bt .bub{left:50%;right:auto;bottom:calc(100% + 8px);translate:-50% 0;border-radius:20px;width:min(300px,80vw)}
.lane{position:relative;height:240px}

/* S0/S1 */
.s0{display:grid;grid-template-columns:minmax(380px,5fr) 7fr;gap:48px;align-items:center}
.stage{position:relative;height:580px}
#s0 .coach,#s1 .coach{--ch:460px}
#s0 .bub,#s1 .bub{width:min(320px,24vw);bottom:410px;left:62%;font-size:21px}
.pick{display:flex;gap:18px;margin-top:34px}
.pick button{all:unset;cursor:pointer;background:var(--s1);border:1.5px solid var(--line2);border-radius:22px;padding:26px 34px;min-width:230px;transition:transform .15s,border-color .2s}
.pick button:hover{transform:translateY(-3px);border-color:var(--hot)}
.pick b{display:block;font:600 36px/1.1 var(--serif)}
.pick span{font-size:15px;color:var(--dim)}
.tweet{position:absolute;left:56%;top:2%;font:900 50px/1 var(--serif);color:var(--gold);transform:rotate(-12deg) scale(0);transition:transform .3s cubic-bezier(.3,1.6,.5,1);z-index:6;text-shadow:0 4px 0 #5e4510}
.tweet.on{transform:rotate(-12deg) scale(1)}
.stats{display:flex;gap:14px;margin-top:34px}
.stat3{background:var(--s1);border:1px solid var(--line);border-radius:16px;padding:16px 24px;min-width:170px}
.stat3 b{display:block;font:600 48px/1 var(--serif)}
.stat3 span{font-size:15px;color:var(--dim)}

/* S2 */
.s2top{display:grid;grid-template-columns:repeat(3,1fr);gap:32px;margin-bottom:26px}
.big .n{font:600 clamp(52px,5.4vw,84px)/1 var(--serif);letter-spacing:-.025em}
.big .l{font-size:16px;color:var(--soft);margin-top:8px}
.big.w .n{color:var(--hot)}
.fuel{display:flex;gap:2px;height:64px}
.fuel i{flex:1;background:#d8cfbf;border-radius:2px;transition:background .5s}
.fuel i:nth-child(3n){background:#c6bca9}
.fuel.waste i.w{background:var(--hot)}
.fcap{font-size:14px;color:var(--dim);margin-top:8px}
.s2low{display:grid;grid-template-columns:1.3fr 1fr;gap:40px;margin-top:6px;align-items:end}
.bkr{margin-bottom:18px}
.bkr .row{display:flex;justify-content:space-between;font-size:17px;margin-bottom:6px}
.bkr .row b{font:600 16px var(--mono);color:var(--hot)}
.bkr .bar{height:12px;background:#231e19;border-radius:7px;overflow:hidden}
.bkr .bar i{display:block;height:100%;background:var(--hot);border-radius:7px}

/* S3 */
.cards3{display:grid;grid-template-columns:repeat(3,1fr);gap:24px}
.tc{background:var(--s1);border:1px solid var(--line);border-radius:24px;padding:28px;display:flex;flex-direction:column;gap:14px;min-height:330px}
.tc .tag{font:750 12.5px/1 var(--sans);letter-spacing:.15em;text-transform:uppercase;color:var(--hot)}
.tc.ok .tag{color:var(--good)}
.tc .n{font:600 104px/.92 var(--serif);letter-spacing:-.03em;color:var(--hot)}
.tc.ok .n{color:var(--good)}
.tc h3{font:500 21px/1.3 var(--sans);color:var(--soft)}
.tc .q{margin-top:auto;font:15px/1.45 var(--mono);background:var(--term);border-radius:12px;padding:12px 14px}
.tc .q::before{content:"❯ ";color:var(--hot)}
.tc .usedc{display:flex;flex-wrap:wrap;gap:8px}
.tc .usedc span{font-size:16px;background:var(--goodbg);color:#b5e6c4;border:1px solid #2c4a35;border-radius:99px;padding:6px 14px}
.tc.lit{border-color:var(--hot)} .tc.ok.lit{border-color:var(--good)}

/* S4 */
.s4head{display:flex;align-items:flex-end;gap:36px;margin-bottom:26px}
.score b{font:600 110px/.9 var(--serif);letter-spacing:-.03em}
.score b small{font-size:50px;color:var(--dim)}
.score span{display:block;font-size:15px;color:var(--dim);margin-top:6px}
.chipsrow{display:flex;flex-wrap:wrap;gap:10px;padding-bottom:16px}
.chipsrow span{font-size:16px;background:var(--goodbg);color:#b5e6c4;border:1px solid #2c4a35;border-radius:99px;padding:8px 16px}
.locks{display:grid;grid-template-columns:repeat(3,1fr);gap:24px}
.lk{border:1.5px dashed #4a3d32;border-radius:24px;padding:26px 28px;background:#110f0c;display:flex;flex-direction:column;gap:10px;min-height:190px}
.lk.lit{border:1.5px solid var(--hot)}
.lk .cmd{font:600 32px/1 var(--mono)}
.lk .what{font-size:17px;color:var(--soft)}
.lk .why{margin-top:auto;font-size:17px;color:#f3b192}

/* S5 */
.tabs{display:flex;gap:8px;flex-wrap:wrap;margin-bottom:24px}
.tabs button{all:unset;cursor:pointer;font-size:15px;padding:9px 16px;border-radius:99px;border:1px solid var(--line2);color:var(--dim);display:flex;gap:8px;align-items:center}
.tabs button b{font:700 12px var(--mono);background:#26201a;color:var(--soft);border-radius:5px;padding:1px 6px}
.tabs button.on{border-color:var(--hot);color:var(--ink);background:var(--hotbg);font-weight:600}
.tabs button.on b{background:var(--hot);color:#1d0e06}
.ltri{display:grid;grid-template-columns:1fr 270px 1fr}
.pan{background:var(--s1);border:1px solid var(--line);border-radius:24px;padding:24px 26px;display:flex;flex-direction:column;gap:14px;min-height:380px}
.pan h4{font:750 12.5px/1 var(--sans);letter-spacing:.15em;text-transform:uppercase;color:var(--dim)}
.pan.after{border-color:#2c4a35}.pan.after h4{color:var(--good)}
.exl{align-self:flex-start;font:700 11px/1 var(--sans);letter-spacing:.12em;text-transform:uppercase;color:var(--dim);border:1px solid var(--line2);border-radius:99px;padding:4px 9px}
.you,.code{font:16px/1.55 var(--mono);background:var(--term);color:#ece5d8;border-radius:12px;padding:14px 16px;white-space:pre-wrap}
.p{color:var(--hot)} .c{color:#7a7266} .ok{color:var(--good)}
.gh{font-size:15px;color:var(--dim);margin-bottom:8px}
.chips{display:flex;flex-wrap:wrap;gap:8px}
.chips span{font-size:16px;padding:7px 13px;border-radius:10px;background:var(--hotbg);color:#f3b192;border:1px solid #56301f}
.chips.okc span{background:var(--goodbg);color:#b5e6c4;border-color:#2c4a35}
.mid{position:relative;height:auto!important;align-self:stretch}
.mid .coach{--ch:190px;left:50%}
.mid .coach.bt .bub{width:258px}
.lfoot{display:flex;gap:40px;margin-top:22px;align-items:flex-start}
.eff{flex:1.2}
.eff .el{font-size:16px;color:var(--soft);margin-bottom:10px}
.er{display:grid;grid-template-columns:90px 1fr 90px;gap:12px;align-items:center;font-size:15px;margin-bottom:8px}
.er .bar{height:18px;background:#231e19;border-radius:9px;overflow:hidden}
.er .bar i{display:block;height:100%;border-radius:9px;width:0;transition:width 1.1s cubic-bezier(.2,.8,.2,1)}
.er.b i{background:var(--hot)} .er.a i{background:var(--good)}
.er b{font:600 17px var(--mono);text-align:right}
.more{flex:1}
.more button{all:unset;cursor:pointer;font-size:15px;color:var(--gold);border-bottom:1px dashed var(--gold)}
.more p{font-size:16px;color:var(--soft);margin-top:10px;display:none;max-width:460px}
.more.open p{display:block}
.dots23{display:flex;flex-wrap:wrap;gap:6px}.dots23 i{width:16px;height:16px;border-radius:50%;background:var(--hot)}
.pages{display:flex;gap:2px;height:56px}.pages i{flex:1;background:#d8cfbf;border-radius:1px}
.clock{position:relative;height:104px;border-radius:12px;background:var(--term)}
.clock .face{position:absolute;left:16px;top:12px;width:80px;height:80px;border-radius:50%;border:3px solid var(--ink)}
.clock .face::after{content:"";position:absolute;left:36px;top:7px;width:3px;height:32px;background:var(--hot);transform-origin:50% 100%;animation:spin 3s linear infinite}
@keyframes spin{to{transform:rotate(360deg)}}
.clock .ticks{position:absolute;left:112px;top:14px;right:10px;display:flex;flex-wrap:wrap;gap:6px}
.clock .ticks span{font:13px var(--mono);background:var(--goodbg);color:#b5e6c4;padding:4px 8px;border-radius:7px}
.clock .ticks span.bad{background:var(--hotbg);color:#f3b192}

/* S6 */
.s6{display:grid;grid-template-columns:290px 1fr;gap:40px;align-items:start}
.steps{list-style:none;display:flex;flex-direction:column;gap:4px}
.steps li{display:flex;gap:10px;align-items:center;padding:9px 12px;border-radius:12px;color:#5f574d;font-weight:600;font-size:15.5px;cursor:pointer}
.steps li b{font:700 12px/22px var(--mono);text-align:center;border:1px solid var(--line2);border-radius:6px;width:24px;height:22px;flex:none}
.steps li.on{background:var(--s2);color:var(--ink)}
.steps li.on b{background:var(--hot);color:#1d0e06;border-color:var(--hot)}
.steps li.done{color:var(--dim)}
.s6 .lane{height:330px;margin-top:8px}
.s6 .coach{--ch:170px;left:50%}
.tw{position:relative}
.win{background:var(--term);border:1px solid #2b2620;border-radius:14px;box-shadow:0 30px 80px rgba(0,0,0,.5);overflow:hidden;font:14px/1.5 var(--mono);color:#e9e3d7}
.tbar{display:flex;align-items:center;gap:8px;padding:10px 14px;background:#151210;border-bottom:1px solid #221d18;font:12.5px var(--sans);color:#8f867a}
.tbar i{width:11px;height:11px;border-radius:50%;background:#3a332b}
.tbar span{margin-left:10px}
.tbody{padding:20px 18px 12px;height:540px;display:flex;flex-direction:column;justify-content:flex-end;gap:2px}
.tlog{display:flex;flex-direction:column;justify-content:flex-end;gap:2px;min-height:0;flex:1}
.tlog .u{color:#a9a092}.tlog .u::before{content:"> ";color:#6d655a}
.tlog .a::before{content:"⏺ ";color:#e9e3d7}
.tlog .d{color:#7a7266;padding-left:2ch}
.tlog .u.sent{color:#e9e3d7}
.tband{white-space:pre-wrap;margin:8px 0 6px}
.tband:empty{display:none}
.tband .t{font-weight:700}.tband .r{color:#5c554b}.tband .g{color:var(--good)}.tband .y{color:#e8b866}.tband .dm{color:#8a8276}.tband .acc{color:var(--hot);font-weight:700}
.btn{display:inline-block;border:1px solid #4a4238;border-radius:5px;padding:0 6px;margin-right:12px;line-height:1.45}
.btn.press{background:var(--hot);color:#1d0e06;border-color:var(--hot)}
.tbox{border:1px solid #57504a;border-radius:8px;padding:8px 12px;min-height:40px;white-space:pre-wrap}
.tbox .cur{display:inline-block;width:.6em;height:1.1em;background:#e9e3d7;vertical-align:-2px;animation:cb 1s steps(1) infinite}
@keyframes cb{50%{opacity:0}}
.tbox .ghost{color:#7d7569}.tbox .gt{color:var(--hot);font-weight:700}.tbox .gb{color:#ece5d8}.tbox .gl{color:#8a8276;font-weight:700}.tbox .ga{color:var(--good)}.tbox .gk{color:#ece5d8;font-weight:700}
.tstat{display:flex;justify-content:space-between;color:#6d655a;font-size:12.5px;padding:4px 2px 0}
.win .tz{transition:opacity .4s,box-shadow .4s;border-radius:8px;position:relative}
.win.focus .tz{opacity:.28}
.win.focus .tz.hl{opacity:1;box-shadow:0 0 0 2px var(--gold),0 0 0 8px rgba(214,178,106,.12)}
.tz>.tag{position:absolute;right:8px;top:-12px;font:800 11px/1 var(--sans);letter-spacing:.12em;background:var(--gold);color:#1d1405;border-radius:99px;padding:5px 10px;display:none;white-space:nowrap}
.tz.hl>.tag{display:block}
.key{position:absolute;right:28px;bottom:70px;font:700 16px var(--sans);background:#f7f2ea;color:#1a1510;border-radius:8px;padding:7px 14px;box-shadow:0 4px 0 #b9ae9c;opacity:0;transition:.2s}
.key.on{opacity:1}
.browser{position:absolute;right:24px;top:60px;width:420px;background:#f6f1e8;color:#1a1510;border-radius:12px;overflow:hidden;font:13.5px/1.4 var(--sans);opacity:0;transition:.5s}
.browser.on{opacity:1;box-shadow:0 0 0 3px var(--gold),0 20px 60px rgba(0,0,0,.6)}
.browser .bb{background:#e4ddd1;padding:8px 12px;font-size:12px;color:#6b6358}
.browser .bc{padding:16px 18px}
.browser h6{font:600 22px/1.15 var(--serif);margin-bottom:6px}
.browser .bars{display:flex;gap:6px;align-items:flex-end;height:70px;margin:12px 0 6px}
.browser .bars i{flex:1;background:#2f8a4c;border-radius:3px 3px 0 0}
.browser .sub{color:#2f8a4c;font-weight:600}
.browser .tmr{color:#6b6358}

/* S7 */
.imp{display:grid;grid-template-columns:repeat(3,1fr);gap:24px}
.ic{background:var(--s1);border:1px solid var(--line);border-radius:24px;padding:26px;display:flex;flex-direction:column;gap:16px;min-height:300px}
.ic h3{font:600 25px/1.15 var(--serif)}
.tipr{display:flex;justify-content:space-between;font-size:16px;background:var(--term);border-radius:10px;padding:10px 13px}
.tipr b{font:600 13.5px var(--mono);color:var(--good)}
.tipr.drop{opacity:.4;text-decoration:line-through}.tipr.drop b{color:var(--hot)}
.chk{display:flex;flex-direction:column;gap:10px;font-size:17px}
.chk span::before{content:"● ";color:var(--good)}
.ladder{display:flex;flex-direction:column-reverse;gap:6px}
.ladder div{font-size:16px;padding:9px 13px;border-radius:10px;background:var(--term);color:var(--dim);border:1px solid transparent}
.ladder div.done{color:var(--good)}
.ladder div.here{border-color:var(--hot);color:var(--ink)}

/* S8 */
.s8{display:grid;grid-template-columns:minmax(380px,5fr) 7fr;gap:48px;align-items:center}
#s8 .stage{height:560px}
#s8 .coach{--ch:400px;left:46%}
#s8 .bub{font-size:20px;width:min(320px,26vw)}
.reward{margin-top:26px;font:16px/1.7 var(--mono);background:var(--term);border-radius:14px;padding:18px 20px;border:1px solid var(--line)}
.reward .ok2{color:var(--good)}
.road{display:grid;grid-template-columns:repeat(3,1fr);gap:18px;margin-top:28px}
.road div{border-top:3px solid var(--hot);padding-top:12px}
.road b{display:block;font:600 22px/1.2 var(--serif)}
.road span{font-size:16px;color:var(--soft)}
.conf{position:absolute;width:9px;height:14px;top:30%;left:45%;opacity:0}
.conf.go{animation:conf 1.6s ease-out forwards}
@keyframes conf{0%{opacity:1;transform:translate(0,0) rotate(0)}100%{opacity:0;transform:translate(var(--dx),var(--dy)) rotate(540deg)}}

body.jump *,body.jump *::before{transition:none!important}
body.shot .nav,body.shot .prog{display:none}

@media (max-width:820px){
  body{font-size:16.5px}
  section{padding:64px 18px 150px;min-height:100vh}
  .lbl{left:18px;top:22px}
  h1{font-size:50px}
  .s0,.s8,.s2top,.s2low,.cards3,.locks,.ltri,.s6,.imp{grid-template-columns:1fr}
  /* the coach sits above the content on every scene */
  .s2low,.ltri{display:contents}
  .ltri>.pan{margin-bottom:14px}
  #ln5,#ln2{order:-1}
  .tabs{order:-2}
  .s2top{gap:14px;margin-bottom:14px}
  .s4head{flex-direction:column;align-items:flex-start}
  .pick{flex-direction:column}.pick button{min-width:0}
  .stats{gap:8px}.stat3{min-width:0;flex:1;padding:12px}.stat3 b{font-size:30px}
  .coach{position:relative!important;left:auto!important;bottom:auto!important;transform:none;width:100%!important;height:auto!important;display:flex;align-items:center;gap:12px}
  .coach svg{width:96px;height:140px;flex:none;order:2}
  .bub,#s0 .bub,#s1 .bub,#s8 .bub,.coach.bl .bub,.coach.bt .bub,.mid .coach.bt .bub{position:static;width:auto!important;flex:1;translate:none;font-size:17px;order:1}
  .stage,#s8 .stage{height:auto;order:-1}
  .tweet{left:auto;right:10px;top:-10px;font-size:30px}
  .lane,.s6 .lane{height:auto;position:sticky;top:56px;padding:8px 0;z-index:8;background:var(--bg);order:-1}
  .fx:not(.lit):not(.past){display:none}
  .tc{min-height:0}.tc .n{font-size:64px}
  .pan{min-height:0}
  .lfoot{flex-direction:column}
  .tbody{height:auto;min-height:360px;font-size:11.5px;padding:12px}.win{font-size:11.5px}
  .browser{position:relative;right:auto;top:auto;width:100%;margin-top:10px}
  .nav{bottom:12px}.nav .au{display:none}.prog{bottom:70px}
  .lang{top:12px;right:12px}
  .s6>div:first-child{display:contents}.steps{display:none}
  .s6>*,.tw,.win{min-width:0;max-width:100%}.tband,.tbox,.tlog{overflow-wrap:anywhere}
  .lbl{max-width:52%;line-height:1.3}
}
@media (prefers-reduced-motion:reduce){*,*::before,*::after{transition:none!important;animation:none!important}}
`
