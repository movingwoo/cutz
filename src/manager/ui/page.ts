import { payload } from "../../sdk/ui/web.ts"
import { deepBlue, lightBlue } from "../../sdk/ui/theme.ts"

export function page(model: unknown) {
  return `<!doctype html><html lang="ko"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; base-uri 'none'">
<style>
:root{color-scheme:light dark;--t:${deepBlue};--bg:#f2f4f8;--card:white;--sub:#586478}
@media(prefers-color-scheme:dark){:root{--t:${lightBlue};--bg:#101622;--card:#1c2637;--sub:#b6c5dc}}
body{margin:0 auto;padding:24px 18px 120px;max-width:580px;background:var(--bg);font:17px -apple-system,system-ui}
small,span{display:block;color:var(--sub);font-weight:450;margin:6px 0;line-height:1.5;font-size:14px}
h1{font-size:30px;margin:8px 0 22px;letter-spacing:-.04em}button{font:inherit;font-weight:600;border:0;cursor:pointer;color:inherit;background:none;min-height:48px}
nav{position:fixed;bottom:0;left:0;right:0;display:flex;background:var(--card);padding:6px 4px max(10px,env(safe-area-inset-bottom))}
nav button{flex:1;font-size:14px}button[aria-current=true],#back{color:var(--t)}
main button{display:block;width:100%;border-radius:15px;background:var(--card);text-align:left;padding:16px 20px;margin:9px 0}
button:active{opacity:.6}main button:after{float:right;content:"›";color:var(--t)}
</style><small>Cutz Manager</small><header></header><h1></h1><main></main><nav></nav>
<script>
const tabs=${payload(model)},main=document.querySelector('main'),nav=document.querySelector('nav'),head=document.querySelector('header')
let locked=false
function button(item,action){
 const b=document.createElement('button');b.textContent=item.label;b.setAttribute('aria-label',item.label)
 b.onclick=()=>{if(!locked)action()};return b
}
function render(tab,item=tab){
 head.replaceChildren();main.replaceChildren();nav.replaceChildren()
 document.querySelector('h1').textContent=item.label
 if(tab!==item){const back=button({label:'‹ '+tab.label},()=>render(tab));back.id='back';head.append(back)}
 for(const t of tabs){const b=button(t,()=>render(t));b.setAttribute('aria-current',String(t===tab));nav.append(b)}
 for(const child of item.children){
   const b=button(child,()=>{
     if(child.children)return render(tab,child)
     locked=true;main.textContent='화면을 닫으면 선택한 작업을 계속합니다.'
     const a=document.createElement("a");a.hidden=true;a.href=child.url;document.body.append(a);a.click()
   })
   if(child.detail){const note=document.createElement('span');note.textContent=child.detail;b.append(note)}
   main.append(b)
 }
 if(!item.children.length)main.textContent='표시할 항목이 없습니다.'
}
render(tabs[0])
</script></html>`
}
