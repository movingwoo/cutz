import { imageRenderer } from "./image.ts"

// 브라우저 미리보기와 Manager의 탭 화면은 같은 수량 선택기를 쓴다. 선택한 종류와 개수만 호스트로 보낸다.
// 단축어 실행기와 Manager의 기본 메뉴는 quantity-table.ts에서 Scriptable 표를 구성한다.
export const quantityRenderer = String.raw`
function showQuantities(host,q,send,cancellable){
  const root=host.attachShadow({mode:"open"})
  const {field,picker}=q
  const counts=new Map([[picker.initial,field.default]])
  function el(tag,text,cls){
    const node=document.createElement(tag)
    if(text)node.textContent=text
    if(cls)node.className=cls
    return node
  }
  function button(label,action,cls){
    const node=el("button",label,cls)
    node.onclick=action
    return node
  }
  const style=el("style")
  style.textContent=[
    ":host{display:block;background:#102836;color:#f0fbff;text-align:left;border-radius:22px;overflow:hidden;font:16px/1.3 -apple-system,BlinkMacSystemFont,system-ui,sans-serif}",
    "*{box-sizing:border-box;-webkit-tap-highlight-color:transparent;-webkit-user-select:none;user-select:none}",
    "section{padding:18px 14px 14px;display:flex;flex-direction:column;max-height:calc(100vh - 44px);max-height:calc(100svh - 44px)}",
    "h1{font-size:23px;letter-spacing:-.04em;margin:0 4px 3px}",
    "button,summary{cursor:pointer;font:inherit;color:inherit;min-height:44px;touch-action:manipulation}",
    "button{border:0;background:none;padding:0 6px;font-weight:650}button:active{opacity:.6}button:disabled{opacity:.35;cursor:default}",
    "header,footer,.row{display:flex;align-items:center;justify-content:space-between;gap:8px}",
    "header{font-size:15px;color:#c1d9db;padding-left:4px}header button,summary{color:#83e9d5}",
    ".grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:9px}",
    ".list{overflow:auto;overscroll-behavior:contain;padding:3px 0;min-height:54px}",
    ".cell{padding:9px 3px 3px;border:1px solid #34515e;background:#193542;border-radius:16px;text-align:center}",
    ".selected{background:#16484d;border-color:#68ddc5}.selected b{color:#8cf5dc}",
    "b{font-size:20px;display:block;font-weight:750;letter-spacing:-.02em}",
    ".row{gap:0;font:650 18px -apple-system,BlinkMacSystemFont,system-ui,sans-serif;font-variant-numeric:tabular-nums}",
    ".row button{width:44px;font-size:25px;color:#97f4e0;background:radial-gradient(circle,#97f4e016 52%,transparent 54%);border-radius:12px}.row button:active{background-color:#fff2}",
    "summary{padding:13px 5px;font-size:15px;font-weight:600}",
    "footer{padding-top:9px}.submit{background:#7aedd3;color:#092b34;border-radius:15px;flex:1;min-height:51px;font-size:18px}",
    ".selection{color:#c5dfdf;font-size:14px;text-align:center;padding:8px 0 2px;overflow-wrap:anywhere}",
    "@media(max-height:510px){section{padding:10px}h1{font-size:18px}header{margin-top:-4px}.selection{display:none}.grid{grid-template-columns:repeat(auto-fit,minmax(115px,1fr))}}"
  ].join("\n")
  const form=el("section"),header=el("header"),list=el("div",null,"list"),footer=el("footer")
  const amount=el("span"),selection=el("div",null,"selection")
  selection.setAttribute("role","status")
  let submitted=false
  function finish(input){
    if(submitted)return
    submitted=true
    form.inert=true
    send(input)
  }
  const submit=button(picker.action,()=>finish(Object.fromEntries(counts)),"submit")
  const clear=button("비우기",()=>{counts.clear();update()})
  const cells=[]
  function grid(options){
    const group=el("div",null,"grid")
    for(const key of options){
      const cell=el("div",null,"cell"),row=el("div",null,"row"),value=el("span")
      const step=(delta)=>{
        const n=(counts.get(key)||0)+delta
        if(n)counts.set(key,n)
        else counts.delete(key)
        update()
      }
      const minus=button("−",()=>step(-1)),plus=button("+",()=>step(1))
      minus.setAttribute("aria-label",key+" 줄이기")
      plus.setAttribute("aria-label",key+" 늘리기")
      row.append(minus,value,plus)
      cell.append(el("b",key),row)
      cells.push({cell,key,minus,plus,value})
      group.append(cell)
    }
    return group
  }
  function update(){
    const total=Array.from(counts.values()).reduce((a,b)=>a+b,0)
    amount.textContent=field.label+"  "+total+" / "+field.max
    clear.disabled=total===0
    submit.disabled=total<field.min||total>field.max
    selection.textContent=Array.from(counts,([key,n])=>key+" × "+n).join("  +  ")||"종류별로 개수를 선택하세요."
    for(const {cell,key,minus,plus,value} of cells){
      const n=counts.get(key)||0
      value.textContent=String(n)
      cell.classList.toggle("selected",n>0)
      minus.disabled=n===0
      plus.disabled=total>=field.max
    }
  }
  header.append(amount,clear)
  list.append(grid(picker.options.slice(0,6)))
  if(picker.options.length>6){
    const more=el("details")
    more.append(el("summary","다른 종류"),grid(picker.options.slice(6)))
    list.append(more)
  }
  if(cancellable)footer.append(button("취소",()=>finish(null)))
  footer.append(submit)
  form.append(el("h1",q.title),header,list,selection,footer)
  root.append(style,form)
  update()
}
`

// 브라우저 미리보기에서는 기존 단독 화면의 동작을 유지한다.
// 단축어에서 열던 WebView처럼 입력부터 결과를 닫을 때까지 한 페이지에서 표시한다.
export const quantityPage = `<!doctype html><html lang="ko"><head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'unsafe-inline'; script-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">
<style>
body{margin:0;min-height:100vh;min-height:100svh;display:grid;place-items:center;background:radial-gradient(ellipse at 45% 0%,#246871,#08192c 85%);color:#f7faff;font:16px -apple-system,system-ui,sans-serif}
main{width:min(calc(100% - 28px),430px);min-width:0;text-align:center;border-radius:22px;box-shadow:0 16px 42px #03142555;--image-height:max(380px,calc(100svh - 28px))}
</style></head><body><main id="overlay"></main>
<script>${imageRenderer}
${quantityRenderer}
const overlay=document.getElementById("overlay")
window.Cutz={
  receive(q,done){
    const host=document.createElement("div")
    host.setAttribute("role","dialog")
    host.setAttribute("aria-label",q.title)
    overlay.replaceChildren(host)
    if(q.type==="quantities")showQuantities(host,q,done,false)
    else if(q.image)showResultImage(host,q.image,q.message,done)
    else host.textContent=q.message
  },
  finish(message){overlay.textContent=message}
}
</script></body></html>`
