(() => {
var I=t=>Number.isSafeInteger(t)&&Number(t)>0;function x(t,e,a){let n=Object.entries(a),i={},s=0;for(let[c,o]of n){let r=n.length===1&&c===t.key?e.initial:c;if(!e.options.includes(r)||!I(o))return;i[r]=o,s+=o}return s>=t.min&&s<=t.max?i:void 0}var y={id:"roll-dice",name:"Cutz \uC8FC\uC0AC\uC704 \uAD74\uB9AC\uAE30",description:"\uB2E4\uC774\uC2A4 \uB864",version:"0.1.0",minManager:"0.1.0",api:1,input:"dictionary",inputFields:[{key:"count",label:"\uC8FC\uC0AC\uC704 \uAC1C\uC218",type:"number",min:1,max:20,default:2}],quantityPicker:{options:["d4","d6","d8","d10","d12","d20","d2","d3","d5","d7","d9","d11","d13","d14","d15","d16","d17","d18","d19"],initial:"d6",action:"\uAD74\uB9AC\uAE30"},permissions:[],requiredApps:[],networkHosts:[]};function g(t){let e=[];return t%2&&e.push([0,0]),t>=2&&e.push([-24,-24],[24,24]),t>=4&&e.push([24,-24],[-24,24]),t===6&&e.push([-24,0],[24,0]),`<rect x="-46" y="-42" width="92" height="92" rx="19" fill="#9bafbe"/>
    <rect x="-46" y="-47" width="92" height="92" rx="19" fill="url(#ivory)" stroke="white" stroke-width="2"/>
    ${e.map(([a,n])=>`<circle cx="${a}" cy="${n}" r="8" fill="url(#pip)"/>`).join("")}`}function N(t){let e=t===1||t===6?2:1;return`<rect class="edge" x="-45" y="-46" width="90" height="92" rx="17" fill="#becdd9" opacity="0"/>
    <g class="back" opacity="0">${g(7-t)}</g>
    <g class="side" opacity="0">${g(e)}</g>
    <g class="front">${g(t)}</g>`}function L(t,e){let a={4:["M0 -50 51 39 0 50 -51 39Z","M-51 39H51M0 39V50","#ffb771"],8:["M0 -53 50 0 0 53 -50 0Z","M-50 0 -24 -25H24L50 0 24 25H-24ZM-24 -25V25M24 -25V25","#84baff"],10:["M0 -53 48 -14 41 26 0 53 -41 26 -48 -14Z","M0 -53 29 -7 0 53 -29 -7ZM-48 -14 -29 -7M29 -7 48 -14","#fea5a8"],12:["M0 -52 31 -42 50 -16 50 16 31 42 0 52 -31 42 -50 16 -50 -16 -31 -42Z","M0 -52V-31L31 -9 19 26H-19L-31 -9 0 -31M31 -9 50 -16M19 26 31 42M-19 26 -31 42M-31 -9 -50 -16","#c8aaff"],20:["M0 -53 47 -27V27L0 53 -47 27V-27Z","M-47 -27H47L31 27 -31 27ZM-47 27H47M-31 27 0 -27 31 27M0 -53V-27","#64ebce"]},[n,i,s]=a[t]??["M-21 -48H21L48 -21V21L21 48H-21L-48 21V-21Z","M-21 -48 -32 0 -21 48M21 -48 32 0 21 48","#ffdb82"],c=t===4?18:t===20?19:12;return`<path d="${n}" fill="${s}" stroke="${s}" stroke-width="4" stroke-linejoin="round"/>
    <path d="${n}" fill="url(#cut)"/>
    <path d="${i}" fill="none" stroke="#112333" stroke-opacity=".32" stroke-width="2"/>
    <g fill="#102536" font-weight="800" font-size="${t===20?29:34}">
      <text class="passing" opacity="0" y="${c}">${e%t+1}</text>
      <text class="landing" y="${c}">${e}</text>
    </g>`}var R=`<defs>
  <linearGradient id="ivory" x2=".5" y2="1"><stop stop-color="#fff"/><stop offset="1" stop-color="#e7ecf1"/></linearGradient>
  <linearGradient id="pip" x2="0" y2="1"><stop stop-color="#0b192b"/><stop offset="1" stop-color="#334658"/></linearGradient>
  <linearGradient id="cut" x2=".65" y2="1">
    <stop stop-color="#fff" stop-opacity=".48"/><stop offset=".45" stop-color="white" stop-opacity=".05"/>
    <stop offset="1" stop-color="#051926" stop-opacity=".26"/>
  </linearGradient>
  <radialGradient id="felt" cy="0%" r="95%"><stop stop-color="#1b4a53"/><stop offset="1" stop-color="#102836"/></radialGradient>
</defs>`,E=`
.die{animation:tumble .78s ease-out var(--delay) backwards}
.edge,.back,.side,.front,.passing,.landing{animation:.48s linear var(--delay) backwards}
.edge{animation-name:edge}
.back{animation-name:back}
.side{animation-name:side}
.front{animation-name:front}
.passing{animation-name:passing}
.landing{animation-name:landing}
.score{animation:reveal .2s .93s backwards}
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
@keyframes reveal{from{opacity:0;transform:translateY(7px)}to{opacity:1;transform:none}}`;function h(t,e,a){let n=e.length,i=n<=3?n:n===4?2:n<=6?3:n<=12?4:5,s=Math.ceil(n/i),c=Math.min(170,376/i),o=Math.min(c*.8,s===1?136:98),r=o+42,b=e.map((d,u)=>{let p=Math.floor(u/i),w=Math.min(i,n-p*i),M=200+(u%i-(w-1)/2)*c,A=30+p*r+o/2,$=t[u]===6?N(d):L(t[u],d);return`<g transform="translate(${M} ${A})">
      <title>d${t[u]} \xB7 ${d}</title>
      <g transform="scale(${o/100})">
        <ellipse cy="46" rx="43" ry="9" fill="#001421" opacity=".45"/>
        <g class="die" style="--delay:${u%5*35}ms">${$}</g>
      </g>
      <text y="${o/2+24}" font-size="18" font-weight="600" fill="#b1cdd1">d${t[u]}</text>
    </g>`}),l=33+s*r,f=[];if(n>1)for(let d=0;d<n;d+=6){let u=e.slice(d,d+6).join(" + "),p=d+6>=n?" =":"";f.push(`<text y="${l+38+f.length*26}" fill="#c4dade" font-size="21">${d?"+ ":""}${u}${p}</text>`)}let m=l+f.length*26+110;return{svg:`<svg xmlns="http://www.w3.org/2000/svg" width="400" height="${m}" viewBox="0 0 400 ${m}"
    text-anchor="middle" font-family="-apple-system,BlinkMacSystemFont,system-ui,sans-serif">
    ${R}
    <rect width="100%" height="100%" rx="24" fill="url(#felt)"/>
    ${b.join("")}
    <path d="M25 ${l}H375" stroke="#96cbc8" stroke-opacity=".28"/>
    <g class="score">
      <g transform="translate(200 0)">${f.join("")}</g>
      <text x="200" y="${m-29}" font-size="58" font-weight="800" fill="#75f3d4">${a}</text>
    </g>
  </svg>`,animation:E,hideTitle:!0}}function k(t,e){let a=x(y.inputFields[0],y.quantityPicker,t);if(!a)throw Error("\uC8FC\uC0AC\uC704\uB97C \uD569\uCCD0\uC11C 1~20\uAC1C \uC120\uD0DD\uD558\uC138\uC694.");let n=Object.entries(a).flatMap(([o,r])=>Array(r).fill(Number(o.slice(1)))).sort((o,r)=>o-r),i=n.map(o=>Math.floor(Math.random()*o)+1),s=i.reduce((o,r)=>o+r,0),c=i.length===1?String(s):i.join(" + ")+" = "+s;return e?.setImage?.(h(n,i,s)),{sides:n,rolls:i,total:s,text:c}}module.exports={run:k};
})();
