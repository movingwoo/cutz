(() => {
function m(t){return Object.freeze(t)}function f(t,e){return Object.keys(t).length===e.length&&e.every(n=>Object.prototype.hasOwnProperty.call(t,n))}function l(t){let{count:e,winners:n}=t;return!f(t,["count","winners"])||typeof e!="number"||!Number.isInteger(e)||e<2||e>20||typeof n!="number"||!Number.isInteger(n)||n<1||n>=e?{ok:!1}:{ok:!0,value:{count:e,winners:n}}}function u(t){return t.number+"\uBC88 "+t.result}async function b(t){if(typeof Timer>"u")return t();let e,n=new Promise((r,i)=>{e=Timer.schedule(5e3,!1,()=>i(new Error("\uD654\uBA74 \uC900\uBE44 \uC2DC\uAC04 \uCD08\uACFC")))});try{return await Promise.race([t(),n])}finally{e?.invalidate()}}function y(t,e,n){let r="cutz-action://local/"+UUID.string().toLowerCase()+"/",i=!1,a=e.map((o,s)=>r+s);return t.shouldAllowRequest=({url:o})=>{let s=a.indexOf(o);return!i&&s>=0&&(i=!0,n(s)),o==="about:blank"||o.startsWith("data:image/")},a}function d(t){return JSON.stringify(t).replace(/</g,"\\u003c")}function p(t,e){let n=new Alert;return n.title=t,n.message=e,n}function c(t,e,n,r="\uCDE8\uC18C"){let i=p(t,e);for(let a of n)i.addAction(a);return i.addCancelAction(r),i.presentSheet()}async function g(t,e,n){let r=p(t,e);return r.addAction("\uD655\uC778"),n&&r.addAction(n),await r.presentAlert()===1&&!!n}async function x(t,e,n,r=""){let i=p(t,r);for(let{label:a,value:o}of e)i.addTextField(a,o);return i.addAction(n),i.addCancelAction("\uCDE8\uC18C"),await i.presentAlert()!==0?null:e.map((a,o)=>i.textFieldValue(o))}function v(t,e){return`<!doctype html><html lang="ko"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; base-uri 'none'">
<style>
*{box-sizing:border-box}
body{margin:0;min-height:100vh;min-height:100svh;display:grid;place-items:center;padding:24px;
  font:17px -apple-system,BlinkMacSystemFont,system-ui,sans-serif;color:#effffb;
  background:radial-gradient(ellipse at 50% 0%,#245957 0%,transparent 72%),#0a1a2a}
main{text-align:center;width:min(100%,340px)}
section{position:relative;perspective:1100px;margin:0 0 26px}
article,aside{display:grid;place-items:center;padding:32px 16px;border:1px solid #ffffff45;border-radius:24px;
  min-height:min(52svh,380px);box-shadow:0 12px 24px #040f1840}
aside{position:absolute;inset:0;visibility:hidden;animation:cover .36s ease-in .06s backwards;
  background:repeating-linear-gradient(45deg,#14625e 0px,#14625e 8px,#166b65 8px,#166b65 10px);font-size:48px}
article{animation:flip .33s ease-out .42s backwards;background:#fff6df;color:#122e37;overflow-wrap:anywhere}
h1{font-size:19px;font-weight:600;margin:0;color:#26685d}strong{font-size:clamp(36px,13vw,58px);letter-spacing:-.06em}
hr{width:34px;margin:0;border:1px solid #ce994a}
button{display:block;width:100%;min-height:50px;border:0;background:none;color:#effffb;font:inherit;cursor:pointer;
  border-radius:15px;font-weight:600;margin:8px 0;touch-action:manipulation}
button:first-child{background:#82ecd2;color:#0d3134}button:disabled{opacity:.45}
/* \uB450 \uBA74\uC744 \uAC01\uAC01 90\uB3C4\uC529 \uD68C\uC804\uD558\uACE0, \uBCF4\uC774\uC9C0 \uC54A\uB294 \uBA74\uC740 \uADF8\uB9AC\uC9C0 \uC54A\uB294\uB2E4. */
@keyframes cover{from{visibility:visible;transform:rotateY(0)}to{visibility:hidden;transform:rotateY(90deg)}}
@keyframes flip{from{visibility:hidden;transform:rotateY(-90deg)}to{visibility:visible;transform:rotateY(0)}}
@media(prefers-reduced-motion:reduce){article,aside{animation:none}}
</style><main><section><article><h1></h1><strong></strong><hr></article><aside aria-hidden="true">\u2733</aside></section><footer></footer></main>
<script>
const main=document.querySelector("main"), section=main.querySelector("section")
let used=false
function clear(){used=true;main.replaceChildren();main.textContent="\uD654\uBA74\uC744 \uB2EB\uC544 \uC8FC\uC138\uC694."}
function render(data,urls){
  main.querySelector("h1").textContent=data.title
  main.querySelector("strong").textContent=data.text
  const reduced=matchMedia("(prefers-reduced-motion:reduce)").matches
  data.buttons.forEach((label,index)=>{
    const b=document.createElement("button")
    b.textContent=label
    b.disabled=!reduced
    if(!reduced)setTimeout(()=>b.disabled=false,760)
    b.onclick=()=>{
      if(used||b.disabled)return
      clear()
      const a=document.createElement("a")
      a.href=urls[index]
      a.hidden=true
      document.body.append(a)
      a.click()
      a.remove()
    }
    main.querySelector("footer").append(b)
  })
}
render(${d(t)},${d(e)})
document.currentScript.remove()
window.addEventListener("pagehide",clear,{once:true})
</script></html>`}async function h(t){let e=null;try{let n=new WebView,r=y(n,t.buttons,i=>{e=i});return await b(()=>n.loadHTML(v(t,r))),await n.present(!1),e}catch{if(e!==null)return e;let n=await c(t.title,t.text,t.buttons);return n<0?null:n}}var A={async ask(t){let e=String(t.count),n=String(t.winners),r="\uCCAB \uCE78\uC5D0 \uC778\uC6D0(2~20\uBA85), \uB458\uC9F8 \uCE78\uC5D0 \uB2F9\uCCA8 \uC218(1\uBA85 \uC774\uC0C1, \uC778\uC6D0 \uBBF8\uB9CC)\uB97C \uC815\uC218\uB85C \uC785\uB825\uD558\uC138\uC694.",i=r;for(;;){let a=await x("Cutz \uC81C\uBE44 \uBF51\uAE30",[{label:"\uC778\uC6D0",value:e},{label:"\uB2F9\uCCA8 \uC218",value:n}],"\uC81C\uBE44 \uC11E\uAE30",i);if(!a)return null;if(e=a[0].trim(),n=a[1].trim(),/^\d+$/.test(e)&&/^\d+$/.test(n)){let o=l({count:Number(e),winners:Number(n)});if(o.ok)return o.value}i=`\uC785\uB825\uAC12\uC744 \uD655\uC778\uD558\uC138\uC694.
`+r}},async pick(t){let e=t.map(r=>r+"\uBC88"),n=await c("\uC81C\uBE44\uB97C \uACE0\uB974\uC138\uC694","\uB0A8\uC740 \uC81C\uBE44 "+t.length+"\uC7A5",[...e,"\uC804\uCCB4 \uBCF4\uAE30"],"\uD310 \uCDE8\uC18C");return n===t.length?"all":t[n]??"cancel"},async reveal(t){return await h({title:t.number+"\uBC88 \uC81C\uBE44",text:t.result,buttons:["\uB2E4\uC74C \uC0AC\uB78C","\uD310 \uCDE8\uC18C"]})===1?"cancel":"next"},async confirmAll(){let t=await c("\uC804\uCCB4 \uBCF4\uAE30","\uB0A8\uC740 \uC81C\uBE44\uAE4C\uC9C0 \uBAA8\uB450 \uACF5\uAC1C\uD558\uACE0 \uC774 \uD310\uC744 \uB9C8\uCE60\uAE4C\uC694?",["\uBAA8\uB450 \uACF5\uAC1C","\uACC4\uC18D \uBF51\uAE30"],"\uD310 \uCDE8\uC18C");return t===0?"yes":t===1?"no":"cancel"},async showAll(t){await g("\uC804\uCCB4 \uACB0\uACFC",t.map(u).join(`
`))}};async function w(t,e=A){let n=await e.ask({count:3,winners:1});if(!n)return{kind:"cancelled"};let r=await t.execute(n,{kind:"submit",sequence:1});if(!r.ok)return{kind:"failed",error:r.error};let{tickets:i}=r.data,a=new Set(i.map(o=>o.number));for(;a.size>0;){let o=await e.pick([...a]);if(o==="cancel")return{kind:"cancelled"};if(o==="all"){let s=await e.confirmAll();if(s==="cancel")return{kind:"cancelled"};if(s==="no")continue;break}if(a.delete(o)&&await e.reveal(i[o-1])==="cancel")return{kind:"cancelled"}}return await e.showAll(i),{kind:"done"}}var k=m({validate:l,run({count:t,winners:e},n){let r=Array.from({length:t},(a,o)=>o<e?"\uB2F9\uCCA8":"\uAF5D");for(let a=t-1;a>0;a--){let o=Math.floor(n.random()*(a+1)),s=r[a];r[a]=r[o],r[o]=s}let i=r.map((a,o)=>({number:o+1,result:a}));return{tickets:i,text:i.map(u).join(", ")}},interactive:w});module.exports=k;
})();
