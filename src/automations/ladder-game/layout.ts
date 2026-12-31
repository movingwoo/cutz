import { deepBlue, lightBlue, primaryBlue, screenBackground, secondaryText } from "../../sdk/ui/theme.ts"
import { defaults } from "./rules.ts"

export const body = `
<main id="setup">
  <header><h1>사다리 타기</h1></header>
  <section>
    <div class="row">
      <h2>참가자</h2>
      <div class="mode" role="group" aria-label="참가 방식">
        <button id="numbers" aria-pressed="true">번호</button>
        <button id="names" aria-pressed="false">이름</button>
      </div>
    </div>
    <div class="stepper" id="people">
      <button aria-label="참가자 줄이기">−</button><b>${defaults.count}명</b><button aria-label="참가자 늘리기">+</button>
    </div>
    <div id="entry" hidden>
      <textarea id="list" rows="2" aria-label="참가자 이름" placeholder="홍길동, 임꺽정, 장길산, 전우치" autocorrect="off" spellcheck="false"></textarea>
      <p class="row"><span>쉼표나 줄바꿈으로 구분</span><b id="size"></b></p>
    </div>
  </section>
  <section>
    <div class="row">
      <h2>결과</h2>
      <div class="mode" role="group" aria-label="결과 입력 방식">
        <button id="byCount" aria-pressed="true">인원별</button>
        <button id="byList" aria-pressed="false">목록</button>
      </div>
    </div>
    <div id="counts">
      <div id="groups"></div>
      <div class="row" id="rest">
        <input aria-label="나머지 결과" value="${defaults.rest}" placeholder="결과 입력">
        <span>나머지 <b></b></span>
      </div>
      <button id="add">＋ 결과 추가</button>
    </div>
    <div id="bulk" hidden>
      <textarea id="results" rows="2" aria-label="결과 목록" placeholder="한식, 일식, 중식, 양식" autocorrect="off" spellcheck="false"></textarea>
      <p class="row"><span>쉼표나 줄바꿈으로 구분</span><b id="total"></b></p>
    </div>
  </section>
  <p id="error" role="alert"></p>
  <button id="start" class="primary">시작</button>
</main>
<template id="group">
  <div class="row outcome">
    <input placeholder="결과 입력">
    <div class="stepper"><button>−</button><b></b><button>+</button></div>
  </div>
</template>
<main id="board" hidden>
  <header class="row"><h1>사다리 타기</h1><span id="tally" role="status"></span></header>
  <div id="track" aria-hidden="true">
    <div id="starts"></div>
    <svg id="ladder" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="none"></svg>
    <div id="goals"></div>
  </div>
  <div id="players" role="group" aria-label="참가자"></div>
  <button id="all" class="primary">전체 확인</button>
</main>
<p id="failure" role="alert" hidden></p>`

export const style = `
*{box-sizing:border-box}
[hidden]{display:none!important}
body{margin:0;background:${screenBackground} fixed;color:#f8fbff;color-scheme:dark;
  font:16px -apple-system,BlinkMacSystemFont,"Apple SD Gothic Neo",system-ui,sans-serif;
  font-variant-numeric:tabular-nums;letter-spacing:-.02em;word-break:keep-all}
main{margin:auto;--pad:clamp(14px,4.5vw,28px);padding:max(var(--pad),env(safe-area-inset-top))
  max(var(--pad),env(safe-area-inset-right)) max(var(--pad),env(safe-area-inset-bottom))
  max(var(--pad),env(safe-area-inset-left))}
h1,h2,p{margin:0}
h1{font-size:30px;letter-spacing:-.045em}
h2{font-size:19px;letter-spacing:-.03em}
button,input,textarea{appearance:none;min-width:0;border:0;font:inherit;color:inherit;letter-spacing:inherit}
button{min-height:44px;padding:0;background:none;font-weight:650;cursor:pointer;touch-action:manipulation;
  -webkit-tap-highlight-color:transparent;-webkit-user-select:none;user-select:none}
button:disabled{opacity:.4;cursor:default}
button:enabled:active{background:#ffffff1a}
button:focus-visible,input:focus,textarea:focus{outline:2px solid ${lightBlue};outline-offset:1px}
.primary{border-radius:16px;height:54px;background:${primaryBlue};font-size:19px;width:100%;font-weight:700}
.primary:enabled:active{background:${deepBlue}}
.row,.stepper{display:flex;align-items:center;justify-content:space-between;gap:8px}
#setup{min-height:100vh;min-height:100dvh;max-width:492px;display:flex;flex-direction:column;
  padding-top:max(clamp(22px,6vh,60px),env(safe-area-inset-top));gap:clamp(12px,2.7vh,24px)}
#setup header{text-align:center;margin-bottom:clamp(0px,1.1vh,12px)}
section{border:1px solid #b0d5ff33;border-radius:22px;background:#8cbfff12;
  padding:12px clamp(12px,4vw,22px) 18px;box-shadow:inset 0 1px #ffffff08}
.mode{display:flex;background:#06193680;border-radius:13px;padding:3px;color:${secondaryText}}
.mode button{min-height:38px;width:60px;font-size:15px;border-radius:10px}
.mode [aria-pressed=true]{background:#3866a4;color:white;box-shadow:0 1px 4px #00163866}
.stepper{gap:0;border-radius:13px;flex-shrink:0;background:#91bcff1c}
.stepper button{width:44px;font-weight:500;font-size:24px;color:${lightBlue};border-radius:inherit}
.stepper b{text-align:center;min-width:38px}
#people,#entry,#bulk,.outcome,#rest{margin-top:10px}
#people{height:58px;background:none}
#people button{background:#76b6ff24;width:52px;height:48px;font-size:28px}
#people b{font-size:27px}
section p{margin-top:6px;font-size:14px;color:${secondaryText}}
#add{display:block;width:100%;color:#97d1ff;font-size:15px;margin:6px 0 -10px;border-radius:12px}
input,textarea{background:#05143085;box-shadow:inset 0 0 0 1px #9fc8ff2b;border-radius:12px;
  padding:11px 12px;line-height:1.4;width:100%;resize:none;display:block}
input::placeholder,textarea::placeholder{color:#a2b9d5}
#rest span{color:${secondaryText};min-width:126px;text-align:center}
#rest b{color:white}
#error:empty{display:none}
#error{color:#ffceb4;text-align:center;font-weight:550;font-size:15px}
#failure{text-align:center;padding:25vh 24px 0;line-height:1.6}
@media(max-height:650px){
  #setup{gap:10px}
  #setup header{margin:0}
  h1{font-size:24px}
  section{padding-block:8px 12px}
  #people{height:48px}
  #people,#entry,#bulk,.outcome,#rest{margin-top:6px}
  .primary{height:48px}
}
`

export const boardStyle = `
#board{min-height:100vh;min-height:100dvh;max-width:740px;display:grid;grid-template-rows:auto 1fr auto auto;
  grid-template-columns:minmax(0,1fr);gap:clamp(10px,1.9vh,18px)}
#tally{font-weight:600;color:${secondaryText}}
#track{container-type:inline-size;display:grid;grid-template-rows:auto minmax(80px,1fr) auto;border:1px solid #b7d7ff22;border-radius:22px;
  padding:clamp(12px,2vh,22px) 4px;background:radial-gradient(#91c6ff1c 1px,transparent 1px) center/16px 16px,#041a3999}
#starts,#goals{display:grid;grid-template-columns:repeat(var(--count),minmax(0,1fr));justify-items:center}
.dot,#starts label,#goals span{display:grid;place-items:center;font-weight:750;color:#082142;background:var(--color);letter-spacing:-.03em}
.dot{height:32px;min-width:32px;border-radius:50%}
#starts label,#goals span{min-width:0;min-height:34px;width:calc(100% - 6px);max-width:140px;padding:4px 2px;
  border-radius:11px;text-align:center;white-space:pre-wrap;text-wrap:balance;word-break:normal;overflow-wrap:anywhere;line-height:1.2;
  font-size:14px;font-size:clamp(9px,calc((100cqw / var(--count) - 4px) / 3),16px)}
#starts label{cursor:pointer;touch-action:manipulation;-webkit-user-select:none;user-select:none}
#starts label:active{filter:brightness(.85)}
#track.dense :is(label,span){width:calc(100% - 3px);border-radius:8px;min-height:28px;padding-inline:0}
#goals span:not(.open){max-width:32px;background:#214575;color:#c3daff;font-size:17px}
#ladder{contain:size;width:100%;height:100%;min-height:0;overflow:visible}
#ladder path{fill:none;stroke:#5d80ac;stroke-width:3.5;stroke-linejoin:round;stroke-linecap:round;
  vector-effect:non-scaling-stroke}
#ladder .trace{stroke:var(--color);stroke-width:6}
.moving{stroke-dasharray:1;animation:trace 1.25s linear}
@keyframes trace{from{stroke-dashoffset:1}to{stroke-dashoffset:0}}
#players{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}
.player{display:flex;text-align:left;align-items:center;gap:10px;padding:6px 10px;min-height:58px;
  color:#f5faff;border:1px solid #ffffff21;border-radius:15px;background:#8ebcff1a}
.player.selected{border-color:var(--color);background:#9ac6ff30}
.player .dot{flex-shrink:0}
.face{position:relative}
.face::before,.face::after{content:"";position:absolute}
.face::before{width:3px;height:4px;top:30%;border-radius:2px;box-shadow:-5px 0,5px 0}
.face::after{width:10px;height:5px;bottom:23%;border-bottom:2.5px solid;border-radius:50%}
.player div{min-width:0;line-height:1.25}
.player span:not(.dot),.player strong{display:block;overflow-wrap:anywhere}
.player.open div span{color:${secondaryText};font-weight:550;font-size:13px}
.player strong{color:var(--color);font-size:16px}
#all:disabled{background:#8ebcff19;color:${secondaryText};opacity:1}
@media(max-width:365px),(max-height:650px){
  #board{padding-block:max(10px,env(safe-area-inset-top)) max(10px,env(safe-area-inset-bottom));gap:6px}
  #players{gap:4px}
  .player{min-height:44px;gap:7px;padding:3px 7px}
  .player .dot{height:25px;min-width:25px;font-size:14px}
  .player strong{font-size:14px}
  #track{padding-block:9px}
  .dense #ladder path{stroke-width:2.5}
  .dense #ladder .trace{stroke-width:4}
}
@media(min-width:610px) and (orientation:landscape){
  #board{max-width:1040px;grid-template-columns:minmax(0,1fr) minmax(0,1fr);align-content:center;
    grid-template-rows:1fr auto 1fr;gap:10px 20px}
  #board header{align-self:end;grid-area:1/2}
  #track{grid-area:1/1/4/2;min-height:230px}
  #players{grid-area:2/2}
  #all{grid-area:3/2;align-self:start}
}
@media(min-width:520px) and (orientation:landscape) and (max-height:460px){
  #board{grid-template-columns:minmax(0,1fr) minmax(0,1fr);grid-template-rows:auto minmax(0,1fr) auto;
    padding-inline:max(12px,env(safe-area-inset-left)) max(12px,env(safe-area-inset-right));gap:6px 12px}
  #board header{grid-area:1/1}
  #board h1{font-size:20px}
  #tally{font-size:14px}
  #track{grid-area:2/1/4/2;min-height:0}
  #players{grid-area:1/2/3/3;align-self:center}
  #all{grid-area:3/2;height:44px}
}
@media(prefers-reduced-motion:reduce){.moving{animation:none}}
`
