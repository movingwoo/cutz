import { deepBlue, lightBlue, screenBackground, secondaryText } from "../../sdk/ui/theme.ts"

export function layout(files: boolean) {
  return `
<main>
  <section id="start"${files ? " hidden" : ""}>
    <svg class="icon" viewBox="0 0 108 96" aria-hidden="true">
      <rect x="10" y="18" width="75" height="58" rx="13" fill="#2a69d1" transform="rotate(-14 48 48)"/>
      <rect x="19" y="18" width="75" height="58" rx="12" fill="#97d8ff" stroke="#e0f5ff" stroke-width="3"/>
      <circle cx="72" cy="34" r="7" fill="#fff5bb"/>
      <path d="M21 57 40 37 73 74H31Q21 74 21 63" fill="#368cff"/>
      <path d="M33 74 63 45 92 66Q91 74 82 74" fill="#105ac7"/>
      <circle cx="86" cy="71" r="19" fill="#f3fbff"/>
      <path d="M81 62 95 71 81 80Z" fill="#0754c7" stroke="#0754c7" stroke-linejoin="round" stroke-width="2"/>
    </svg>
    <h1>GIF 만들기</h1>
    <p id="problem" role="alert" hidden></p>
    <button class="primary" id="choose">사진 선택</button>
    <button id="files">파일 앱에서 선택</button>
  </section>
  <input id="picker" type="file" multiple accept="image/*" hidden>
  <section id="edit" hidden>
    <header><h1>GIF 만들기</h1><button id="again">다시 선택</button></header>
    <div id="viewer">
      <div id="stage"><canvas role="img" aria-label="GIF 미리보기"></canvas></div>
      <div class="row">
        <button id="play" aria-label="일시 정지">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 4h5v16H5zM14 4h5v16h-5z"/></svg>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3 21 12 6 21Z"/></svg>
        </button>
        <b id="count"></b><span id="summary"></span>
      </div>
    </div>
    <div id="controls">
      <div id="strip" role="group" aria-label="사진 순서"></div>
      <div class="row" id="reorder">
        <span id="hint">사진을 눌러 순서 변경</span>
        <button id="earlier" hidden>앞으로</button><button id="later" hidden>뒤로</button>
      </div>
      <div class="row"><label for="delay">한 장당 표시 시간</label><output for="delay"></output></div>
      <div class="row">
        <button id="minus" aria-label="0.1초 줄이기">−</button>
        <input id="delay" type="range" min="1" max="20" step="1" value="2">
        <button id="plus" aria-label="0.1초 늘리기">+</button>
      </div>
      <div id="mode" role="group" aria-label="재생 방향">
        <button value="forward" aria-pressed="true">정방향</button>
        <button value="reverse" aria-pressed="false">역방향</button>
        <button value="pingpong" aria-pressed="false">왕복</button>
      </div>
      <button id="save" class="primary">사진에 저장</button>
    </div>
  </section>
  <section id="status" role="status"${files ? "" : " hidden"}>
    <h1>사진 불러오는 중</h1><p></p>
    <button id="share" class="primary" hidden>사진에 저장</button>
    <img id="result" alt="완성된 GIF" hidden>
  </section>
</main>`
}

export const style = `
*{box-sizing:border-box}
[hidden]{display:none!important}
body{margin:0;background:${screenBackground} fixed;color:#f8fbff;color-scheme:dark;
  font:16px -apple-system,BlinkMacSystemFont,"Apple SD Gothic Neo",system-ui,sans-serif;
  font-variant-numeric:tabular-nums;letter-spacing:-.02em;word-break:keep-all}
main{height:100vh;height:100dvh;max-width:640px;margin:auto;--pad:clamp(14px,4.5vw,24px);
  padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)}
section{padding:var(--pad);display:flex;flex-direction:column;min-height:100%}
h1,p{margin:0}
h1{font-size:23px;letter-spacing:-.045em}
p{color:${secondaryText};line-height:1.5;margin:10px 0 18px}
button{appearance:none;cursor:pointer;touch-action:manipulation;font:inherit;font-weight:650;
  border:0;border-radius:13px;background:#94bdff23;color:#e2f1ff;min-height:44px;min-width:44px;padding:0 12px}
button:disabled{opacity:.32}
button:enabled:active{filter:brightness(.8)}
button:focus-visible,input:focus-visible{outline:2px solid white;outline-offset:1px}
.primary{background:${deepBlue};color:white;font-size:17px;min-height:50px;width:100%}
#start,#status{max-width:440px;margin:auto;text-align:center;justify-content:center}
#result{max-width:100%;max-height:60vh;align-self:center;object-fit:contain;-webkit-touch-callout:default}
#start h1{font-size:29px}
.icon{width:100px;margin:0 auto 18px}
#start button{margin-top:12px;min-height:50px}
#problem{color:#ffdda4;margin:0 0 6px}
#edit{height:100%;padding-top:6px}
header,.row,#mode,#strip{display:flex;align-items:center;gap:8px}
header{justify-content:space-between;margin-bottom:8px}
#again{font-size:15px;background:none;color:#cde8ff;padding:0 2px}
#viewer{flex:1;min-height:190px;display:flex;flex-direction:column}
#stage{flex:1;position:relative;background:#030e22;border-radius:16px;overflow:hidden}
#stage canvas{position:absolute;inset:0;width:100%;height:100%;object-fit:contain}
#play{background:none;padding:0}
#play svg{width:24px;fill:#fff;vertical-align:middle}
#play:not(.paused) svg+svg,#play.paused svg:first-child{display:none}
#count{font-size:14px}
#summary,#hint{font-size:14px;color:${secondaryText}}
#summary,output{margin-left:auto}
#strip{overflow-x:auto;overscroll-behavior:contain;padding:3px 2px;scrollbar-width:none}
#strip button{position:relative;flex:none;width:58px;height:58px;padding:3px;background:#ffffff1c;border-radius:11px}
#strip canvas{display:block;width:100%;height:100%;border-radius:8px;object-fit:cover}
#strip button[aria-pressed=true]{background:${lightBlue}}
#strip b{position:absolute;bottom:5px;left:5px;background:#051328ce;color:white;
  font-size:12px;border-radius:6px;padding:2px 5px}
#reorder{min-height:46px;margin:0 0 12px;border-bottom:1px solid #b5dcff30}
#hint{flex:1}
#reorder button{background:none;font-size:15px;padding:0 6px;color:${lightBlue}}
label{font-weight:600}
output{font-size:20px;color:#a2d5ff;font-weight:700}
#delay{width:0;flex:1;height:44px;margin:0;accent-color:${lightBlue}}
#minus,#plus{font-size:23px;background:none;font-weight:500}
#mode{border-radius:13px;padding:3px;background:#ffffff13;gap:3px;margin:6px 0 16px}
#mode button{flex:1;background:transparent;border-radius:10px;padding:0 4px;font-size:15px}
#mode [aria-pressed=true]{background:#dbeeff;color:#093677}
@media(max-height:680px){
  #edit{padding-block:2px 10px}
  #mode{margin:2px 0 8px}
  #reorder{margin-bottom:6px}
  header{margin-bottom:4px}
}
@media(min-width:680px) and (orientation:landscape){
  main{max-width:1050px}
  #edit{display:grid;grid-template-columns:1fr minmax(295px,42%);grid-template-rows:auto 1fr;column-gap:var(--pad)}
  header{grid-column:1/-1}
  #viewer{min-width:0}
  #controls{align-self:center;min-width:0}
}
`
