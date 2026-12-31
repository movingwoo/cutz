(() => {
function I(t){if(!Number.isSafeInteger(t)||t<1)throw Error("\uC2E4\uD589 \uC21C\uBC88 \uC624\uB958");return t===1?{kind:"submit",sequence:1}:{kind:"retry",sequence:t}}function v(t,e,a){return typeof t=="number"&&Number.isSafeInteger(t)&&t>=e&&t<=a}function R(t,e){if(!v(e,1,Number.MAX_SAFE_INTEGER))throw Error("\uC120\uD0DD\uD560 \uD56D\uBAA9\uC774 \uC5C6\uC2B5\uB2C8\uB2E4.");return Math.floor(t.random()*e)}function D(t){return Object.freeze(t)}async function S(t){if(typeof Timer>"u")return t();let e,a=new Promise((n,r)=>{e=Timer.schedule(5e3,!1,()=>r(new Error("\uD654\uBA74 \uC900\uBE44 \uC2DC\uAC04 \uCD08\uACFC")))});try{return await Promise.race([t(),a])}finally{e?.invalidate()}}function Y(t,e,a){let n="cutz-action://local/"+UUID.string().toLowerCase()+"/",r=!1,o=e.map((i,s)=>n+s);return t.shouldAllowRequest=({url:i})=>{let s=o.indexOf(i);return!r&&s>=0&&(r=!0,a(s)),i==="about:blank"||i.startsWith("data:image/")},o}function C(t){return JSON.stringify(t).replace(/</g,"\\u003c")}function L(t,e=!0){return`<!doctype html><html lang="ko"><head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; ${e?"img-src data:; ":""}style-src 'unsafe-inline'; script-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">
<style>${t.style}</style></head><body>${t.body}
<script>${t.script}</script></body></html>`}function $(t,e){let a=new Alert;return a.title=t,a.message=e,a}function P(t,e,a,n="\uCDE8\uC18C"){let r=$(t,e);for(let o of a)r.addAction(o);return r.addCancelAction(n),r.presentSheet()}async function b(t,e,a){let n=$(t,e);return n.addAction("\uD655\uC778"),a&&n.addAction(a),await n.presentAlert()===1&&!!a}async function j(t,e,a,n=""){let r=$(t,n);for(let{label:o,value:i}of e)r.addTextField(o,i);return r.addAction(a),r.addCancelAction("\uCDE8\uC18C"),await r.presentAlert()!==0?null:e.map((o,i)=>r.textFieldValue(i))}var B="#007AFF",W="#0062CC",V="#75BBFF",M="#BDD3F2",E="radial-gradient(ellipse at 46% 0%,#164D96,transparent 72%),linear-gradient(150deg,#0B244A,#061022)";var Z=String.raw`
function showResultImage(host,image,message,repeat){
  const root=host.shadowRoot||host.attachShadow({mode:"open"})
  const reduced=matchMedia("(prefers-reduced-motion:reduce)").matches
  const style=document.createElement("style")
  style.textContent=[
    ":host{display:block;text-align:center;overflow:hidden;border-radius:22px}",
    "figure{position:relative;overflow:hidden;margin:0 auto;width:fit-content;max-width:100%;border-radius:22px}",
    "img{display:block;width:auto;height:auto;max-width:100%;max-height:var(--image-height,58vh)}",
    "p{margin:0;padding:32px 8px;font-size:26px;font-weight:700}",
    "button{display:block;width:100%;min-height:50px;margin-top:12px;border:0;border-radius:15px;background:${B};color:white;font:700 19px -apple-system,system-ui,sans-serif;cursor:pointer;touch-action:manipulation}",
    "button:disabled{opacity:.45;cursor:default}button:active:enabled{background:${W}}",
    image.css || "",
    "@media(prefers-reduced-motion:reduce){*{animation:none!important;transition:none!important}figure::before,figure::after{content:none!important}}"
  ].join("\n")
  const status=document.createElement("p")
  status.setAttribute("role","status")
  status.textContent="…"
  root.replaceChildren(style,status)
  let again
  if(image.repeat&&repeat){
    again=document.createElement("button")
    again.textContent=image.repeat.label
    again.disabled=true
    again.onclick=()=>{
      if(again.disabled)return
      again.disabled=true
      repeat()
    }
    root.append(again)
  }
  const img=new Image()
  const timer=setTimeout(fail,4000)
  let finished=false,frameId,revealTimer,repeatTimer
  function clearLoad(){
    clearTimeout(timer)
    clearTimeout(revealTimer)
    if(frameId!==undefined)cancelAnimationFrame(frameId)
  }
  window.addEventListener("pagehide",()=>{
    finished=true
    clearLoad()
    clearTimeout(repeatTimer)
    img.onload=img.onerror=null
    img.removeAttribute("src")
    root.replaceChildren()
  },{once:true})
  function fail(){
    if(finished)return
    finished=true
    clearLoad()
    status.textContent=message
    if(again)again.disabled=false
  }
  function reveal(){
    if(finished)return
    if(!img.naturalWidth)return fail()
    finished=true
    clearLoad()
    const frame=document.createElement("figure")
    frame.append(img)
    status.replaceWith(frame)
    if(again){
      if(reduced)again.disabled=false
      else repeatTimer=setTimeout(()=>{again.disabled=false},image.repeat.delayMs)
    }
  }
  img.alt=message
  img.onerror=fail
  img.onload=async()=>{
    // 창이 붙기 전에 이미지가 준비되면 WebKit에서 다음 프레임 알림이 멈출 수 있다.
    // 이때도 불러온 그림을 표시한다. 먼저 완료한 경로만 결과를 공개한다.
    if(reduced)return reveal()
    revealTimer=setTimeout(reveal,200)
    try{
      if(img.decode)await img.decode()
      // WebView를 열기 전에 이미지가 준비돼도 첫 화면에서 연출을 시작한다.
      if(!finished)frameId=requestAnimationFrame(()=>{frameId=requestAnimationFrame(reveal)})
    }catch{fail()}
  }
  if(image.svg){
    // WebKit의 SVG 이미지에는 바깥 문서의 동작 줄이기 설정이 전달되지 않는다.
    const animate=image.animation&&!reduced
    const svg=animate?image.svg.replace("</svg>",()=>"<style>"+image.animation+"</style></svg>"):image.svg
    img.src="data:image/svg+xml;charset=utf-8,"+encodeURIComponent(svg)
  }else img.src="data:image/jpeg;base64,"+image.jpeg
}
`;function _(t,e,a,n){let r=e.replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;"),o=`
*{box-sizing:border-box}
body{margin:0;min-height:100vh;min-height:100svh;display:grid;place-items:center;padding:20px;color:#f7faff;
  background:${E};
  font:16px -apple-system,BlinkMacSystemFont,"Apple SD Gothic Neo",sans-serif}
main{width:min(100%,460px);min-width:0;text-align:center}
h1{font-size:clamp(23px,6vw,30px);letter-spacing:-.045em;margin:0 0 22px}
#result{box-shadow:0 12px 34px #05152555}
`,i=`<main>${a?.hideTitle?"":"<h1></h1>"}<div id="result">${r}</div></main>`,s=`${Z}
const data=${C({title:t,message:e,image:a,repeatURL:n})}
if(data.image?.hideTitle)document.querySelector("main").setAttribute("aria-label",data.title)
else document.querySelector("h1").textContent=data.title
const host=document.getElementById("result")
if(data.repeatURL){
  // \uC0AC\uC6A9\uC790\uAC00 \uC751\uB2F5 \uC5F0\uACB0\uBCF4\uB2E4 \uBA3C\uC800 \uB20C\uB7EC\uB3C4 \uC774\uBC88 \uACB0\uACFC\uC758 \uC120\uD0DD\uC744 \uD55C \uBC88\uB9CC \uC804\uB2EC\uD558\uB3C4\uB85D \uB9C1\uD06C\uB97C \uBA3C\uC800 \uC900\uBE44\uD55C\uB2E4.
  const link=document.createElement("a")
  link.hidden=true
  link.href=data.repeatURL
  host.after(link)
  showResultImage(host,data.image,data.message,()=>link.click())
}else if(data.image){
  showResultImage(host,data.image,data.message)
}
`;return L({style:o,body:i,script:s})}function F(){let t,e,a=!1,n=typeof WebView>"u";return async(r,o,i)=>{if(n)return b(r,o,i.repeat?.label);if(a)return!1;try{let s=t??(t=new WebView),f,y=new Promise(g=>{f=Y(s,i.repeat?[i.repeat.label]:[],()=>g(!0))[0]}),p=()=>s.loadHTML(_(r,o,i,f));return e?await Promise.race([p(),e]):(await S(p),e=s.present(!1).then(()=>{a=!0})),i.repeat&&!a&&await Promise.race([y,e])?!a:(await e,!1)}catch{return a?!1:(await e?.catch(()=>{}),n=!0,b(r,o,i.repeat?.label))}}}function T(t){let e=[];return t%2&&e.push([0,0]),t>=2&&e.push([-24,-24],[24,24]),t>=4&&e.push([24,-24],[-24,24]),t===6&&e.push([-24,0],[24,0]),`<rect x="-46" y="-42" width="92" height="92" rx="19" fill="#9bafbe"/>
    <rect x="-46" y="-47" width="92" height="92" rx="19" fill="url(#ivory)" stroke="white" stroke-width="2"/>
    ${e.map(([a,n])=>`<circle cx="${a}" cy="${n}" r="8" fill="url(#pip)"/>`).join("")}`}function Q(t){let e=t===1||t===6?2:1;return`<rect class="edge" x="-45" y="-46" width="90" height="92" rx="17" fill="#becdd9" opacity="0"/>
    <g class="back" opacity="0">${T(7-t)}</g>
    <g class="side" opacity="0">${T(e)}</g>
    <g class="front">${T(t)}</g>`}function K(t,e){let a={4:["M0 -50 51 39 0 50 -51 39Z","M-51 39H51M0 39V50","#ffb771"],8:["M0 -53 50 0 0 53 -50 0Z","M-50 0 -24 -25H24L50 0 24 25H-24ZM-24 -25V25M24 -25V25","#84baff"],10:["M0 -53 48 -14 41 26 0 53 -41 26 -48 -14Z","M0 -53 29 -7 0 53 -29 -7ZM-48 -14 -29 -7M29 -7 48 -14","#fea5a8"],12:["M0 -52 31 -42 50 -16 50 16 31 42 0 52 -31 42 -50 16 -50 -16 -31 -42Z","M0 -52V-31L31 -9 19 26H-19L-31 -9 0 -31M31 -9 50 -16M19 26 31 42M-19 26 -31 42M-31 -9 -50 -16","#c8aaff"],20:["M0 -53 47 -27V27L0 53 -47 27V-27Z","M-47 -27H47L31 27 -31 27ZM-47 27H47M-31 27 0 -27 31 27M0 -53V-27","#65c8ff"]},[n,r,o]=a[t]??["M-21 -48H21L48 -21V21L21 48H-21L-48 21V-21Z","M-21 -48 -32 0 -21 48M21 -48 32 0 21 48","#ffdb82"],i=t===4?18:t===20?19:12;return`<path d="${n}" fill="${o}" stroke="${o}" stroke-width="4" stroke-linejoin="round"/>
    <path d="${n}" fill="url(#cut)"/>
    <path d="${r}" fill="none" stroke="#112333" stroke-opacity=".32" stroke-width="2"/>
    <g fill="#102536" font-weight="800" font-size="${t===20?29:34}">
      <text class="passing" opacity="0" y="${i}">${e%t+1}</text>
      <text class="landing" y="${i}">${e}</text>
    </g>`}var J=`<defs>
  <linearGradient id="ivory" x2=".5" y2="1"><stop stop-color="#fff"/><stop offset="1" stop-color="#e7ecf1"/></linearGradient>
  <linearGradient id="pip" x2="0" y2="1"><stop stop-color="#0b192b"/><stop offset="1" stop-color="#334658"/></linearGradient>
  <linearGradient id="cut" x2=".65" y2="1">
    <stop stop-color="#fff" stop-opacity=".48"/><stop offset=".45" stop-color="white" stop-opacity=".05"/>
    <stop offset="1" stop-color="#051926" stop-opacity=".26"/>
  </linearGradient>
  <radialGradient id="felt" cy="0%" r="95%"><stop stop-color="#1b4888"/><stop offset="1" stop-color="#10274d"/></radialGradient>
</defs>`,H=930,z=200,X=`
.die{animation:tumble .78s ease-out var(--delay) backwards}
.edge,.back,.side,.front,.passing,.landing{animation:.48s linear var(--delay) backwards}
.edge{animation-name:edge}
.back{animation-name:back}
.side{animation-name:side}
.front{animation-name:front}
.passing{animation-name:passing}
.landing{animation-name:landing}
.score{animation:reveal ${z}ms ${H}ms backwards}
@keyframes edge{
  0%,50%,100%{transform:scaleY(1);opacity:1}
  25%,75%{transform:scaleY(1.34);opacity:1}
}
@keyframes back{
  0%{transform:none;opacity:1}
  25%{transform:translateY(33px) scaleY(.71);opacity:.85}
  50%,100%{transform:translateY(46px) scaleY(0);opacity:0}
}
@keyframes side{
  0%{transform:translateY(-46px) scaleY(0);opacity:.7}
  25%{transform:translateY(-33px) scaleY(.71);opacity:.85}
  50%{transform:none;opacity:1}
  75%{transform:translateY(33px) scaleY(.71);opacity:.85}
  100%{transform:translateY(46px) scaleY(0);opacity:.7}
}
@keyframes front{
  0%,50%{transform:translateY(-46px) scaleY(0)}
  75%{transform:translateY(-33px) scaleY(.71)}
  100%{transform:none}
}
@keyframes passing{0%,50%{opacity:1}70%,100%{opacity:0}}
@keyframes landing{0%,70%{opacity:0}100%{opacity:1}}
@keyframes tumble{
  0%{transform:translate(-18px,-23px) rotate(-380deg) scale(.55);opacity:0}
  25%{transform:translate(-8px,5px) rotate(-235deg) scale(.82,.74);opacity:1}
  50%{transform:translate(3px,-15px) rotate(-104deg) scale(.83,.8)}
  73%{transform:translate(2px,3px) rotate(-20deg) scale(1,.92)}
  87%{transform:translateY(-5px) rotate(7deg)}
  100%{transform:none}
}
@keyframes reveal{from{opacity:0;transform:translateY(7px)}to{opacity:1;transform:none}}`;function G(t,e,a){let n=e.length,r=n<=3?n:n===4?2:n<=6?3:n<=12?4:5,o=Math.ceil(n/r),i=Math.min(170,376/r),s=Math.min(i*.8,o===1?136:98),f=s+42,y=e.map((l,u)=>{let m=Math.floor(u/r),h=Math.min(r,n-m*r),w=200+(u%r-(h-1)/2)*i,k=30+m*f+s/2,N=t[u]===6?Q(l):K(t[u],l);return`<g transform="translate(${w} ${k})">
      <title>d${t[u]} \xB7 ${l}</title>
      <g transform="scale(${s/100})">
        <ellipse cy="46" rx="43" ry="9" fill="#001421" opacity=".45"/>
        <g class="die" style="--delay:${u%5*35}ms">${N}</g>
      </g>
      <text y="${s/2+24}" font-size="18" font-weight="600" fill="${M}">d${t[u]}</text>
    </g>`}),p=33+o*f,g=[];if(n>1)for(let l=0;l<n;l+=6){let u=e.slice(l,l+6).join(" + "),m=l+6>=n?" =":"";g.push(`<text y="${p+38+g.length*26}" fill="#d1e4ff" font-size="21">${l?"+ ":""}${u}${m}</text>`)}let c=p+g.length*26+110;return{svg:`<svg xmlns="http://www.w3.org/2000/svg" width="400" height="${c}" viewBox="0 0 400 ${c}"
    text-anchor="middle" font-family="-apple-system,BlinkMacSystemFont,system-ui,sans-serif">
    ${J}
    <rect width="100%" height="100%" rx="24" fill="url(#felt)"/>
    ${y.join("")}
    <path d="M25 ${p}H375" stroke="${M}" stroke-opacity=".28"/>
    <g class="score">
      <g transform="translate(200 0)">${g.join("")}</g>
      <text x="200" y="${c-29}" font-size="58" font-weight="800" fill="${V}">${a}</text>
    </g>
  </svg>`,animation:X,hideTitle:!0,repeat:{label:"\uB2E4\uC2DC \uAD74\uB9AC\uAE30",delayMs:H+z}}}var A=()=>typeof UITable<"u"&&typeof UITableRow<"u";async function q({title:t,field:e,picker:a}){let n=new UITable;n.showSeparators=!0;let r=new Map([[a.initial,e.default]]),o=!1,i;function s(c=48){let d=new UITableRow;return d.height=c,d}function f(c,d,l,u=!1){let m=c.addButton(d);m.widthWeight=1,m.centerAligned(),m.dismissOnTap=u,m.onTap=()=>{i||(l(),u||(g(),n.reload()))}}function y(){return[...r.values()].reduce((c,d)=>c+d,0)}function p(c,d){let l=(r.get(c)??0)+d;l<0||y()+d>e.max||(l?r.set(c,l):r.delete(c))}function g(){n.removeAllRows();let c=y(),d=s(62);d.addText(t,`${e.label}  ${c} / ${e.max}`).widthWeight=3,f(d,"\uBE44\uC6B0\uAE30",()=>r.clear()),n.addRow(d);let l=s(56),u=Array.from(r,([m,h])=>m+" \xD7 "+h).join(" + ");l.addText(u||"\uC885\uB958\uBCC4\uB85C \uAC1C\uC218\uB97C \uC120\uD0DD\uD558\uC138\uC694.").widthWeight=3,c>=e.min&&c<=e.max&&f(l,a.action,()=>{i=Object.fromEntries(r)},!0),n.addRow(l);for(let m of a.options.slice(0,o?a.options.length:6)){let h=s(),w=r.get(m)??0;h.addText(m).widthWeight=2,w?f(h,"\u2212",()=>p(m,-1)):h.addText("").widthWeight=1;let k=h.addText(String(w));k.widthWeight=1,k.centerAligned(),c<e.max?f(h,"+",()=>p(m,1)):h.addText("").widthWeight=1,n.addRow(h)}if(!o&&a.options.length>6){let m=s();f(m,"\uB2E4\uB978 \uC885\uB958",()=>{o=!0}),n.addRow(m)}}return g(),await n.present(!1),i}var x={title:"Cutz \uC8FC\uC0AC\uC704 \uAD74\uB9AC\uAE30",field:{label:"\uC8FC\uC0AC\uC704 \uAC1C\uC218",min:1,max:20,default:2},picker:{initial:"d6",action:"\uAD74\uB9AC\uAE30",options:["d4","d6","d8","d10","d12","d20","d2","d3","d5","d7","d9","d11","d13","d14","d15","d16","d17","d18","d19"]}};async function O(){if(A())try{return await q(x)}catch{}let{title:t,field:e,picker:a}=x,n=new Map([[a.initial,e.default]]);for(;;){let r=Array.from(n.values()).reduce((d,l)=>d+l,0),o=a.options.map(d=>d+" \xB7 "+(n.get(d)??0)+"\uAC1C"),i=r>=e.min;i&&o.unshift(a.action);let s=await P(t,e.label+"  "+r+" / "+e.max,o);if(s<0)return;if(i&&!s)return Object.fromEntries(n);let f=a.options[s-Number(i)],y=n.get(f)??0,p=e.max-r+y,g=await j(f,[{label:"\uAC1C\uC218",value:String(y)}],"\uD655\uC778","0 ~ "+p);if(!g)return;let c=Number(g[0]);if(!/^\d+$/.test(g[0])||c>p){await b(t,"0\uBD80\uD130 "+p+"\uAE4C\uC9C0 \uC815\uC218\uB85C \uC785\uB825\uD558\uC138\uC694.");continue}c?n.set(f,c):n.delete(f)}}var U=D({validate(t){let e=[],a=Object.entries(t);for(let[n,r]of a){let o=a.length===1&&n==="count"?x.picker.initial:n;if(!x.picker.options.includes(o)||!v(r,1,x.field.max-e.length))return{ok:!1};for(let i=0;i<r;i++)e.push(Number(o.slice(1)))}return e.length?{ok:!0,value:{sides:e.sort((n,r)=>n-r)}}:{ok:!1}},run({sides:t},e){let a=t.map(o=>R(e,o)+1),n=a.reduce((o,i)=>o+i,0),r=a.length===1?String(n):a.join(" + ")+" = "+n;return{sides:t,rolls:a,total:n,text:r}},async interactive(t){let e=await O();if(!e)return{kind:"cancelled"};let a=F();for(let n=1;;n++){let r=await t.execute(e,I(n));if(!r.ok)return{kind:"failed",error:r.error};let{sides:o,rolls:i,total:s,text:f}=r.data;if(!await a(x.title,f,G(o,i,s)))return{kind:"done"}}}});module.exports=U;
})();
