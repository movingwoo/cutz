(() => {
function T(a){return Object.freeze(a)}async function A(a){if(typeof Timer>"u")return a();let t,i=new Promise((e,n)=>{t=Timer.schedule(5e3,!1,()=>n(new Error("\uD654\uBA74 \uC900\uBE44 \uC2DC\uAC04 \uCD08\uACFC")))});try{return await Promise.race([a(),i])}finally{t?.invalidate()}}function D(a,t,i){let e="cutz-action://local/"+UUID.string().toLowerCase()+"/",n=!1,o=t.map((r,s)=>e+s);return a.shouldAllowRequest=({url:r})=>{let s=o.indexOf(r);return!n&&s>=0&&(n=!0,i(s)),r==="about:blank"||r.startsWith("data:image/")},o}function v(a,t){let i=new Alert;return i.title=a,i.message=t,i}function R(a,t,i,e="\uCDE8\uC18C"){let n=v(a,t);for(let o of i)n.addAction(o);return n.addCancelAction(e),n.presentSheet()}async function b(a,t,i){let e=v(a,t);return e.addAction("\uD655\uC778"),i&&e.addAction(i),await e.presentAlert()===1&&!!i}async function I(a,t,i,e=""){let n=v(a,e);for(let{label:o,value:r}of t)n.addTextField(o,r);return n.addAction(i),n.addCancelAction("\uCDE8\uC18C"),await n.presentAlert()!==0?null:t.map((o,r)=>n.textFieldValue(r))}var S="#007AFF",Y="#0062CC",j="#75BBFF",$="#BDD3F2",B="radial-gradient(ellipse at 46% 0%,#164D96,transparent 72%),linear-gradient(150deg,#0B244A,#061022)";var G=String.raw`
function showResultImage(host,image,message,repeat){
  const root=host.shadowRoot||host.attachShadow({mode:"open"})
  const reduced=matchMedia("(prefers-reduced-motion:reduce)").matches
  const style=document.createElement("style")
  style.textContent=[
    ":host{display:block;text-align:center;overflow:hidden;border-radius:22px}",
    "figure{position:relative;overflow:hidden;margin:0 auto;width:fit-content;max-width:100%;border-radius:22px}",
    "img{display:block;width:auto;height:auto;max-width:100%;max-height:var(--image-height,58vh)}",
    "p{margin:0;padding:32px 8px;font-size:26px;font-weight:700}",
    "button{display:block;width:100%;min-height:50px;margin-top:12px;border:0;border-radius:15px;background:${S};color:white;font:700 19px -apple-system,system-ui,sans-serif;cursor:pointer;touch-action:manipulation}",
    "button:disabled{opacity:.45;cursor:default}button:active:enabled{background:${Y}}",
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
  let finished=false
  function fail(){
    if(finished)return
    finished=true
    clearTimeout(timer)
    status.textContent=message
    if(again)again.disabled=false
  }
  function reveal(){
    if(finished)return
    if(!img.naturalWidth)return fail()
    finished=true
    clearTimeout(timer)
    const frame=document.createElement("figure")
    frame.append(img)
    status.replaceWith(frame)
    if(again){
      if(reduced)again.disabled=false
      else setTimeout(()=>{again.disabled=false},image.repeat.delayMs)
    }
  }
  img.alt=message
  img.onerror=fail
  img.onload=async()=>{
    // 창이 붙기 전에 이미지가 준비되면 WebKit에서 다음 프레임 알림이 멈출 수 있다.
    // 이때도 불러온 그림을 표시한다. 먼저 완료한 경로만 결과를 공개한다.
    if(reduced)return reveal()
    setTimeout(reveal,200)
    try{
      if(img.decode)await img.decode()
      // WebView를 열기 전에 이미지가 준비돼도 첫 화면에서 연출을 시작한다.
      requestAnimationFrame(()=>requestAnimationFrame(reveal))
    }catch{fail()}
  }
  if(image.svg){
    // WebKit의 SVG 이미지에는 바깥 문서의 동작 줄이기 설정이 전달되지 않는다.
    const animate=image.animation&&!reduced
    const svg=animate?image.svg.replace("</svg>",()=>"<style>"+image.animation+"</style></svg>"):image.svg
    img.src="data:image/svg+xml;charset=utf-8,"+encodeURIComponent(svg)
  }else img.src="data:image/jpeg;base64,"+image.jpeg
}
`;function H(a,t,i,e){let n=JSON.stringify({title:a,message:t,image:i,repeatURL:e}).replace(/</g,"\\u003c"),o=t.replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;");return`<!doctype html><html lang="ko"><head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'unsafe-inline'; script-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">
<style>
*{box-sizing:border-box}
body{margin:0;min-height:100vh;min-height:100svh;display:grid;place-items:center;padding:20px;color:#f7faff;
  background:${B};
  font:16px -apple-system,BlinkMacSystemFont,"Apple SD Gothic Neo",sans-serif}
main{width:min(100%,460px);min-width:0;text-align:center}
h1{font-size:clamp(23px,6vw,30px);letter-spacing:-.045em;margin:0 0 22px}
#result{box-shadow:0 12px 34px #05152555}
</style></head><body><main>${i?.hideTitle?"":"<h1></h1>"}<div id="result">${o}</div></main>
<script>${G}
const data=${n}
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
</script></body></html>`}function P(){let a,t,i=!1,e=typeof WebView>"u";return async(n,o,r)=>{if(i)return!1;if(e)return b(n,o,r.repeat?.label);try{let s=a??(a=new WebView),f,y=new Promise(g=>{f=D(s,r.repeat?[r.repeat.label]:[],()=>g(!0))[0]}),p=A(()=>s.loadHTML(H(n,o,r,f)));return t?await Promise.race([p,t]):(await p,t=s.present(!1).then(()=>{i=!0})),r.repeat&&!i&&await Promise.race([y,t])?!i:(await t,!1)}catch{return await t?.catch(()=>{}),i?!1:(e=!0,b(n,o,r.repeat?.label))}}}function M(a){let t=[];return a%2&&t.push([0,0]),a>=2&&t.push([-24,-24],[24,24]),a>=4&&t.push([24,-24],[-24,24]),a===6&&t.push([-24,0],[24,0]),`<rect x="-46" y="-42" width="92" height="92" rx="19" fill="#9bafbe"/>
    <rect x="-46" y="-47" width="92" height="92" rx="19" fill="url(#ivory)" stroke="white" stroke-width="2"/>
    ${t.map(([i,e])=>`<circle cx="${i}" cy="${e}" r="8" fill="url(#pip)"/>`).join("")}`}function U(a){let t=a===1||a===6?2:1;return`<rect class="edge" x="-45" y="-46" width="90" height="92" rx="17" fill="#becdd9" opacity="0"/>
    <g class="back" opacity="0">${M(7-a)}</g>
    <g class="side" opacity="0">${M(t)}</g>
    <g class="front">${M(a)}</g>`}function E(a,t){let i={4:["M0 -50 51 39 0 50 -51 39Z","M-51 39H51M0 39V50","#ffb771"],8:["M0 -53 50 0 0 53 -50 0Z","M-50 0 -24 -25H24L50 0 24 25H-24ZM-24 -25V25M24 -25V25","#84baff"],10:["M0 -53 48 -14 41 26 0 53 -41 26 -48 -14Z","M0 -53 29 -7 0 53 -29 -7ZM-48 -14 -29 -7M29 -7 48 -14","#fea5a8"],12:["M0 -52 31 -42 50 -16 50 16 31 42 0 52 -31 42 -50 16 -50 -16 -31 -42Z","M0 -52V-31L31 -9 19 26H-19L-31 -9 0 -31M31 -9 50 -16M19 26 31 42M-19 26 -31 42M-31 -9 -50 -16","#c8aaff"],20:["M0 -53 47 -27V27L0 53 -47 27V-27Z","M-47 -27H47L31 27 -31 27ZM-47 27H47M-31 27 0 -27 31 27M0 -53V-27","#65c8ff"]},[e,n,o]=i[a]??["M-21 -48H21L48 -21V21L21 48H-21L-48 21V-21Z","M-21 -48 -32 0 -21 48M21 -48 32 0 21 48","#ffdb82"],r=a===4?18:a===20?19:12;return`<path d="${e}" fill="${o}" stroke="${o}" stroke-width="4" stroke-linejoin="round"/>
    <path d="${e}" fill="url(#cut)"/>
    <path d="${n}" fill="none" stroke="#112333" stroke-opacity=".32" stroke-width="2"/>
    <g fill="#102536" font-weight="800" font-size="${a===20?29:34}">
      <text class="passing" opacity="0" y="${r}">${t%a+1}</text>
      <text class="landing" y="${r}">${t}</text>
    </g>`}var Z=`<defs>
  <linearGradient id="ivory" x2=".5" y2="1"><stop stop-color="#fff"/><stop offset="1" stop-color="#e7ecf1"/></linearGradient>
  <linearGradient id="pip" x2="0" y2="1"><stop stop-color="#0b192b"/><stop offset="1" stop-color="#334658"/></linearGradient>
  <linearGradient id="cut" x2=".65" y2="1">
    <stop stop-color="#fff" stop-opacity=".48"/><stop offset=".45" stop-color="white" stop-opacity=".05"/>
    <stop offset="1" stop-color="#051926" stop-opacity=".26"/>
  </linearGradient>
  <radialGradient id="felt" cy="0%" r="95%"><stop stop-color="#1b4888"/><stop offset="1" stop-color="#10274d"/></radialGradient>
</defs>`,W=930,C=200,N=`
.die{animation:tumble .78s ease-out var(--delay) backwards}
.edge,.back,.side,.front,.passing,.landing{animation:.48s linear var(--delay) backwards}
.edge{animation-name:edge}
.back{animation-name:back}
.side{animation-name:side}
.front{animation-name:front}
.passing{animation-name:passing}
.landing{animation-name:landing}
.score{animation:reveal ${C}ms ${W}ms backwards}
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
@keyframes reveal{from{opacity:0;transform:translateY(7px)}to{opacity:1;transform:none}}`;function V(a,t,i){let e=t.length,n=e<=3?e:e===4?2:e<=6?3:e<=12?4:5,o=Math.ceil(e/n),r=Math.min(170,376/n),s=Math.min(r*.8,o===1?136:98),f=s+42,y=t.map((c,u)=>{let m=Math.floor(u/n),h=Math.min(n,e-m*n),w=200+(u%n-(h-1)/2)*r,k=30+m*f+s/2,O=a[u]===6?U(c):E(a[u],c);return`<g transform="translate(${w} ${k})">
      <title>d${a[u]} \xB7 ${c}</title>
      <g transform="scale(${s/100})">
        <ellipse cy="46" rx="43" ry="9" fill="#001421" opacity=".45"/>
        <g class="die" style="--delay:${u%5*35}ms">${O}</g>
      </g>
      <text y="${s/2+24}" font-size="18" font-weight="600" fill="${$}">d${a[u]}</text>
    </g>`}),p=33+o*f,g=[];if(e>1)for(let c=0;c<e;c+=6){let u=t.slice(c,c+6).join(" + "),m=c+6>=e?" =":"";g.push(`<text y="${p+38+g.length*26}" fill="#d1e4ff" font-size="21">${c?"+ ":""}${u}${m}</text>`)}let l=p+g.length*26+110;return{svg:`<svg xmlns="http://www.w3.org/2000/svg" width="400" height="${l}" viewBox="0 0 400 ${l}"
    text-anchor="middle" font-family="-apple-system,BlinkMacSystemFont,system-ui,sans-serif">
    ${Z}
    <rect width="100%" height="100%" rx="24" fill="url(#felt)"/>
    ${y.join("")}
    <path d="M25 ${p}H375" stroke="${$}" stroke-opacity=".28"/>
    <g class="score">
      <g transform="translate(200 0)">${g.join("")}</g>
      <text x="200" y="${l-29}" font-size="58" font-weight="800" fill="${j}">${i}</text>
    </g>
  </svg>`,animation:N,hideTitle:!0,repeat:{label:"\uB2E4\uC2DC \uAD74\uB9AC\uAE30",delayMs:W+C}}}var q=()=>typeof UITable<"u"&&typeof UITableRow<"u";async function F({title:a,field:t,picker:i}){let e=new UITable;e.showSeparators=!0;let n=new Map([[i.initial,t.default]]),o=!1,r;function s(l=48){let d=new UITableRow;return d.height=l,d}function f(l,d,c,u=!1){let m=l.addButton(d);m.widthWeight=1,m.centerAligned(),m.dismissOnTap=u,m.onTap=()=>{r||(c(),u||(g(),e.reload()))}}function y(){return[...n.values()].reduce((l,d)=>l+d,0)}function p(l,d){let c=(n.get(l)??0)+d;c<0||y()+d>t.max||(c?n.set(l,c):n.delete(l))}function g(){e.removeAllRows();let l=y(),d=s(62);d.addText(a,`${t.label}  ${l} / ${t.max}`).widthWeight=3,f(d,"\uBE44\uC6B0\uAE30",()=>n.clear()),e.addRow(d);let c=s(56),u=Array.from(n,([m,h])=>m+" \xD7 "+h).join(" + ");c.addText(u||"\uC885\uB958\uBCC4\uB85C \uAC1C\uC218\uB97C \uC120\uD0DD\uD558\uC138\uC694.").widthWeight=3,l>=t.min&&l<=t.max&&f(c,i.action,()=>{r=Object.fromEntries(n)},!0),e.addRow(c);for(let m of i.options.slice(0,o?i.options.length:6)){let h=s(),w=n.get(m)??0;h.addText(m).widthWeight=2,w?f(h,"\u2212",()=>p(m,-1)):h.addText("").widthWeight=1;let k=h.addText(String(w));k.widthWeight=1,k.centerAligned(),l<t.max?f(h,"+",()=>p(m,1)):h.addText("").widthWeight=1,e.addRow(h)}if(!o&&i.options.length>6){let m=s();f(m,"\uB2E4\uB978 \uC885\uB958",()=>{o=!0}),e.addRow(m)}}return g(),await e.present(!1),r}var x={title:"Cutz \uC8FC\uC0AC\uC704 \uAD74\uB9AC\uAE30",field:{label:"\uC8FC\uC0AC\uC704 \uAC1C\uC218",min:1,max:20,default:2},picker:{initial:"d6",action:"\uAD74\uB9AC\uAE30",options:["d4","d6","d8","d10","d12","d20","d2","d3","d5","d7","d9","d11","d13","d14","d15","d16","d17","d18","d19"]}};async function L(){if(q())try{return await F(x)}catch{}let{title:a,field:t,picker:i}=x,e=new Map([[i.initial,t.default]]);for(;;){let n=Array.from(e.values()).reduce((d,c)=>d+c,0),o=i.options.map(d=>d+" \xB7 "+(e.get(d)??0)+"\uAC1C"),r=n>=t.min;r&&o.unshift(i.action);let s=await R(a,t.label+"  "+n+" / "+t.max,o);if(s<0)return;if(r&&!s)return Object.fromEntries(e);let f=i.options[s-Number(r)],y=e.get(f)??0,p=t.max-n+y,g=await I(f,[{label:"\uAC1C\uC218",value:String(y)}],"\uD655\uC778","0 ~ "+p);if(!g)return;let l=Number(g[0]);if(!/^\d+$/.test(g[0])||l>p){await b(a,"0\uBD80\uD130 "+p+"\uAE4C\uC9C0 \uC815\uC218\uB85C \uC785\uB825\uD558\uC138\uC694.");continue}l?e.set(f,l):e.delete(f)}}var z=T({validate(a){let t=[],i=Object.entries(a);for(let[e,n]of i){let o=i.length===1&&e==="count"?x.picker.initial:e;if(!x.picker.options.includes(o)||typeof n!="number"||!Number.isSafeInteger(n)||n<=0||t.length+n>x.field.max)return{ok:!1};for(let r=0;r<n;r++)t.push(Number(o.slice(1)))}return t.length?{ok:!0,value:{sides:t.sort((e,n)=>e-n)}}:{ok:!1}},run({sides:a},t){let i=a.map(o=>Math.floor(t.random()*o)+1),e=i.reduce((o,r)=>o+r,0),n=i.length===1?String(e):i.join(" + ")+" = "+e;return{sides:a,rolls:i,total:e,text:n}},async interactive(a){let t=await L();if(!t)return{kind:"cancelled"};let i=P();for(let e=1;;e++){let n=await a.execute(t,e===1?{kind:"submit",sequence:1}:{kind:"retry",sequence:e});if(!n.ok)return{kind:"failed",error:n.error};let{sides:o,rolls:r,total:s,text:f}=n.data;if(!await i(x.title,f,V(o,r,s)))return{kind:"done"}}}});module.exports=z;
})();
