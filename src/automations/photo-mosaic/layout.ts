import { deepBlue, lightBlue, primaryBlue, secondaryText } from "../../sdk/ui/theme.ts"
import { blockSizes } from "./pixels.ts"

const icon = (path: string) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${path}"/></svg>`

export const body = `
<main>
  <header>
    <svg id="mark" viewBox="0 0 28 28" aria-hidden="true">
      <rect x="1" y="1" width="8" height="8" rx="2" fill="#a6deff"/>
      <rect x="11" y="1" width="7" height="7" rx="1.8" fill="#399aff"/>
      <rect x="21" y="1" width="5" height="5" rx="1.5" fill="#8ccfff"/>
      <rect x="1" y="11" width="8" height="8" rx="2" fill="#318bfb"/>
      <rect x="11" y="10" width="8" height="8" rx="2" fill="#82caff"/>
      <rect x="21" y="9" width="6" height="7" rx="1.8" fill="#2875e2"/>
      <rect x="1" y="21" width="8" height="6" rx="2" fill="#8acfff"/>
      <rect x="11" y="20" width="16" height="7" rx="2" fill="#338cff"/>
    </svg>
    <div><h1>모자이크 도구</h1><p id="size"></p></div>
    <button id="undo" disabled aria-label="실행 취소">${icon("M9 5 3 11l6 6M4 11h10a6 6 0 0 1 6 6v2")}<span>실행 취소</span></button>
  </header>
  <div id="stage">
    <canvas aria-label="사진에서 모자이크할 영역을 드래그하세요"></canvas>
    <div id="outline" hidden><i></i><i></i><i></i><i></i></div>
    <div id="tip" hidden></div>
  </div>
  <div id="tools">
    <div id="modes" role="group" aria-label="영역 지정 방식">
      <button id="brush" aria-pressed="true">${icon("M8 13 18 3a2.1 2.1 0 0 1 3 3L11 16M8 13c-5 0-3 5-6 7 5 2 9 0 9-4Z")}브러시</button>
      <button id="rect" aria-pressed="false">${icon("M4 5h16v14H4Z")}사각형</button>
    </div>
    <label id="width"><span>브러시 굵기</span><input type="range" aria-label="브러시 굵기" min="8" max="88" step="2" value="36"><i></i></label>
    <span id="hint" aria-live="polite" hidden>가릴 부분을 드래그하세요</span>
    <button id="remove" hidden aria-label="영역 삭제">${icon("M3 6h18M9 6V3h6v3M5 6l1.2 14a1 1 0 0 0 1 1h9.6a1 1 0 0 0 1-1L19 6M10 10v7m4-7v7")}삭제</button>
    <div id="zoom">
      <button id="out" aria-label="축소">${icon("M5 12h14")}</button>
      <button id="fit" aria-label="화면에 맞추기">100%</button>
      <button id="in" aria-label="확대">${icon("M5 12h14M12 5v14")}</button>
    </div>
  </div>
  <footer>
    <div id="strength">
      <label for="blocks">모자이크 크기</label>
      <input id="blocks" type="range" min="${blockSizes.min}" max="${blockSizes.max}" step="1" value="${blockSizes.initial}">
      <output for="blocks">${blockSizes.initial}px</output>
    </div>
    <button id="save" disabled>${icon("M12 3v12m-5-5 5 5 5-5M4 15v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4")}<span>사진에 저장</span></button>
  </footer>
  <section role="status"><h2>편집 화면 여는 중</h2><p></p></section>
</main>`

export const style = `
*{box-sizing:border-box;-webkit-tap-highlight-color:transparent}
[hidden]{display:none!important}
html,body{height:100%;overflow:hidden;overscroll-behavior:none}
body{margin:0;background:#09101d;color:#f6f9ff;color-scheme:dark;
  font:15px -apple-system,BlinkMacSystemFont,"Apple SD Gothic Neo",system-ui,sans-serif;letter-spacing:-.02em;
  -webkit-user-select:none;user-select:none;-webkit-touch-callout:none}
main{height:100vh;height:100dvh;display:grid;grid-template-rows:auto minmax(0,1fr) auto auto;
  max-width:1140px;margin:auto;position:relative;--pad:clamp(14px,4vw,24px);
  padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left);
  background:linear-gradient(145deg,#152643,#0d192e 42%,#101e35)}
header,button,#tools,#zoom,#width,#strength,footer{display:flex;align-items:center}
header{gap:10px;padding:10px var(--pad)}
h1,h2,p{margin:0}
h1{font-size:19px;font-weight:720;letter-spacing:-.045em}
#mark{width:29px;stroke:none}
#size{font-size:12px;color:${secondaryText};font-variant-numeric:tabular-nums;margin-top:2px}
button{font:inherit;color:inherit;border:0;appearance:none;padding:0 10px;min-height:44px;min-width:44px;
  cursor:pointer;touch-action:manipulation;border-radius:12px;font-weight:620;white-space:nowrap;
  background:transparent;justify-content:center;gap:6px}
button:disabled{cursor:default;opacity:.42}
button:focus-visible{outline:2px solid #aadaff;outline-offset:1px}
button:active:enabled{filter:brightness(.82)}
svg{display:block;width:20px;fill:none;stroke:currentColor;stroke-linecap:round;stroke-linejoin:round;stroke-width:1.9}
#undo{margin-left:auto;font-size:14px;color:${secondaryText};background:#aaccff12}
#stage{position:relative;overflow:hidden;min-height:0;touch-action:none;cursor:crosshair;
  background:radial-gradient(#788faf24 1px,transparent 1px) 50% 50%/15px 15px,#060e1b}
canvas{display:block;width:100%;height:100%;pointer-events:none}
#outline{position:absolute;pointer-events:none;box-shadow:0 0 0 2px white,0 0 0 3px #0624509c}
#outline i{position:absolute;width:14px;height:14px;border:2px solid white;border-radius:50%;
  background:${primaryBlue};box-shadow:0 1px 4px #001638aa}
#outline i:nth-child(odd){left:-7px}
#outline i:nth-child(even){right:-7px}
#outline i:nth-child(-n+2){top:-7px}
#outline i:nth-child(n+3){bottom:-7px}
#tip{position:absolute;pointer-events:none;border:2px solid white;border-radius:50%;transform:translate(-50%,-50%);
  box-shadow:0 0 0 1px #06122bc9,inset 0 0 0 1px #06122bc9}
#tools{gap:10px;padding:6px var(--pad);font-size:14px;color:${secondaryText};border-bottom:1px solid #cadfff19}
#modes{display:flex;background:#050f20aa;padding:3px;border-radius:14px}
#modes button{flex:1;font-size:14px;border-radius:11px}
#modes button[aria-pressed=true]{color:#fff;background:#234e82;box-shadow:inset 0 0 0 1px #509afa}
#modes svg{width:17px}
#width,#strength{gap:10px;min-width:0;min-height:44px;white-space:nowrap;font-size:14px}
#width{flex:1;max-width:390px}
input[type=range]{min-width:0;flex:1;accent-color:${lightBlue};height:44px;margin:0;touch-action:none}
#width i{display:grid;width:24px;place-items:center}
#width i::before{content:"";width:var(--diameter);height:var(--diameter);border-radius:50%;background:${lightBlue}}
#hint{word-break:keep-all;min-height:44px;display:flex;align-items:center}
#remove{color:#ffadaf;font-size:14px;padding:0 6px}
#remove svg{width:17px}
#zoom{margin-left:auto;color:#e7f2ff}
#fit{padding:0 2px;font-size:13px;font-variant-numeric:tabular-nums;min-width:48px}
#fit:disabled{opacity:.9}
footer{gap:16px;flex-direction:column;align-items:stretch;padding:14px var(--pad) 16px}
#strength{font-weight:600}
#strength output{width:56px;padding:5px 0;border-radius:8px;text-align:center;font-variant-numeric:tabular-nums;
  color:#c9e8ff;background:#234e82}
#save{background:linear-gradient(105deg,${primaryBlue},${deepBlue});font-size:17px;min-height:50px;border-radius:14px}
#save:disabled{opacity:1;background:#233c5f;color:#a2b8d6}
section{position:absolute;inset:0;padding:26px;display:flex;flex-direction:column;align-items:center;justify-content:center;
  background:#0a172df7;text-align:center;word-break:keep-all}
h2{font-size:21px}
section p{color:${secondaryText};margin-top:12px;line-height:1.55}
@media(max-width:639px){
  #tools{display:grid;grid-template-columns:1fr auto;gap:0;padding-block:5px}
  #zoom{grid-column:2;grid-row:1}
  #width{grid-column:1/-1;max-width:none}
  #width span,#strength label{min-width:5.8em}
  #width i{width:56px}
  #remove{justify-self:end}
}
@media(max-width:379px){
  #undo span,#modes svg{display:none}
  #tools{font-size:13px;gap:0}
  #strength,#width{gap:6px;font-size:13px}
}
@media(min-width:680px){
  footer{flex-direction:row;justify-content:space-between}
  #strength{flex:1;gap:16px}
  #save{width:32%}
}
@media(max-height:530px){
  header,#tools,footer{padding-block:3px}
  header h1{font-size:16px}
  #size{margin:0}
  footer{flex-direction:row;justify-content:space-between;gap:8px}
  #strength{flex:1}
  #save{min-height:44px;font-size:15px;width:30%;max-width:280px}
}
@media(max-height:530px) and (max-width:519px){
  #strength label{position:absolute;clip-path:inset(50%)}
  #save{width:auto}
}
@media(max-height:530px) and (min-width:520px){
  #tools{display:flex;gap:10px}
  #modes svg,#width i{display:none}
}
`
