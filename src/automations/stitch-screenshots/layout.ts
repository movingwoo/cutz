import { deepBlue, lightBlue, screenBackground, secondaryText } from "../../sdk/ui/theme.ts"

export const body = `
<main>
  <section id="start">
    <svg viewBox="0 0 64 64" aria-hidden="true">
      <rect x="12" y="4" width="40" height="56" rx="8" fill="#007aff" stroke="#aedaff"/>
      <path d="M22 16h20M22 23h13M22 41h20M22 48h14" stroke="white" stroke-width="3"/>
      <path d="M5 32h54" stroke="#a8eeff" stroke-dasharray="4 5"/>
    </svg>
    <h1>스크린샷 자동 병합</h1>
    <p id="message">최대 10장까지 병합 가능</p>
    <p id="problem" role="alert" hidden></p>
    <input id="picker" type="file" multiple accept="image/*" hidden>
    <button id="choose" class="primary">사진 선택</button>
    <button id="single">한 장씩 선택</button>
  </section>
  <section id="order" hidden>
    <header>
      <div class="bar"><h1>스크린샷 순서</h1><b id="count"></b><button id="again">다시 선택</button></div>
      <p>위에서 아래 순서로 정렬</p>
    </header>
    <ol id="files"></ol>
    <footer><button id="merge" class="primary">병합 미리보기</button></footer>
  </section>
  <section id="preview" hidden>
    <header>
      <div class="bar">
        <button id="back">순서 변경</button>
        <h1>병합 미리보기</h1>
        <span id="size"></span>
      </div>
      <nav aria-label="경계 선택"></nav>
    </header>
    <div id="scroll"><div id="sheet" role="img" aria-label="병합 결과"></div></div>
    <footer>
      <div id="controls" hidden>
        <div id="trims"></div>
        <div class="actions">
          <button id="keep">조정 취소</button><button id="apply" class="primary">조정 완료</button>
        </div>
      </div>
      <button id="review" class="primary" hidden></button>
      <div id="outputs" hidden>
        <p id="photoError" role="alert" hidden>사진에 저장하지 못했습니다. Scriptable의 사진 추가 권한을 확인하거나 PNG로 내보내세요.</p>
        <div class="actions">
          <button id="photo" class="primary">사진에 저장</button><button id="save">PNG 내보내기</button>
        </div>
      </div>
    </footer>
  </section>
  <section id="progress" role="status" hidden><h1></h1><p></p></section>
</main>
<template id="entry">
  <li>
    <img alt="">
    <div><b></b><strong></strong><small></small></div>
    <button><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 15L12 8L19 15"/></svg></button>
    <button><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 9L12 16L19 9"/></svg></button>
  </li>
</template>
<template id="trim">
  <div class="trim">
    <label></label><button>−</button><input type="range" min="0" step="1"><button>+</button><output></output>
  </div>
</template>`

export const style = `
*{box-sizing:border-box}
[hidden]{display:none!important}
body{margin:0;font:16px -apple-system,BlinkMacSystemFont,"Apple SD Gothic Neo",system-ui,sans-serif;
  letter-spacing:-.02em;color:#f7faff;background:${screenBackground};color-scheme:dark}
main{max-width:840px;margin:auto;height:100vh;height:100dvh;--pad:clamp(12px,4.4vw,26px);
  padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)}
section{display:flex;flex-direction:column;height:100%}
header,footer{padding:var(--pad)}
.bar,.actions,li,.trim,nav{display:flex;align-items:center;gap:8px}
.bar{justify-content:space-between}
h1,p,ol{margin:0;padding:0}
h1{font-size:clamp(23px,5vw,29px);letter-spacing:-.04em}
p,small,#size{font-size:14px;line-height:1.45;color:${secondaryText}}
p{margin-top:6px;word-break:keep-all}
button{appearance:none;cursor:pointer;touch-action:manipulation;font:inherit;font-weight:650;color:#e0eeff;
  min-width:44px;min-height:44px;border:0;padding:0 10px;border-radius:13px;background:#a0c4ff25}
button:disabled{opacity:.32;cursor:default}
button:active:enabled{filter:brightness(.83)}
button:focus-visible{outline:3px solid white;outline-offset:2px}
.primary{width:100%;min-height:50px;color:white;background:${deepBlue};font-size:17px}
#start{max-width:460px;margin:auto;padding:var(--pad);text-align:center;overflow:auto}
#start svg{flex:none;width:68px;margin:auto auto 20px}
#start p{font-size:16px;white-space:pre-line;overflow-wrap:anywhere;margin:12px 0}
#problem,#photoError{color:#ffda96}
#start button{width:100%;flex:none;margin-top:12px}
#start #single{margin-bottom:auto}
#again{margin-left:auto;font-size:14px}
#count,li b{color:#cae3ff;background:#5da8ff2b;padding:5px 10px;border-radius:20px;font-size:14px}
#files,#scroll{overflow:auto;min-height:0;flex:1;overscroll-behavior:contain}
#files{padding:0 var(--pad);list-style:none}
li{background:#ffffff0e;border:1px solid #bbd7ff26;border-radius:17px;padding:12px;margin-bottom:10px}
li img{width:clamp(48px,16vw,76px);height:94px;object-fit:contain;background:#061126;border-radius:8px}
li div{flex:1;min-width:0;padding-left:4px}
li b{background:none;padding:0;color:${lightBlue}}
strong{display:block;margin:2px 0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
svg{display:block;width:23px;fill:none;stroke:currentColor;stroke-width:2.2;stroke-linecap:round;stroke-linejoin:round}
#preview header{padding-block:4px 10px}
#preview h1{font-size:clamp(16px,4vw,20px)}
#back{background:none;font-size:14px;padding:0;color:#d0e6ff}
#size{font-size:12px;font-variant-numeric:tabular-nums}
nav{overflow:auto;padding:2px;scrollbar-width:none}
nav button{flex:none;font-size:14px;background:#9ec6ff1a}
nav button[aria-pressed=true]{background:#e6f1ff;color:#103169}
nav button[data-review=true]{color:#ffda96}
nav button[data-review=true][aria-pressed=true]{background:#ffdfa5;color:#593a13}
#scroll{background:#040e20;padding:12px}
#sheet{max-width:610px;margin:auto;position:relative}
.strip{overflow:hidden;background:white}
.strip img{width:100%;display:block}
.seam{position:relative}
.seam::after{content:"";position:absolute;inset:0 0 auto;border-top:2px dashed #007aff;box-shadow:0 1px #ffffffb0}
.trim{font-size:14px;gap:4px}
.trim button{font-size:21px;color:#cfe6ff;background:transparent}
.trim input{flex:1;min-width:0;accent-color:${lightBlue};margin:0;height:44px}
output{font-variant-numeric:tabular-nums;text-align:right;width:53px;font-size:13px}
.actions{margin-top:6px}
.actions>*{flex:1;min-height:48px}
#outputs button{font-size:clamp(15px,4vw,17px);white-space:nowrap}
#progress{justify-content:center;text-align:center;padding:22px}
@media(max-height:600px){
  header,footer{padding-block:6px}
  #controls{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:6px}
  #controls .actions{flex-direction:column;margin:0;gap:0}
  #controls .actions button{min-height:44px;font-size:14px}
}
@media(max-width:480px){
  #controls{display:block}
  #size{max-width:82px}
}
`
