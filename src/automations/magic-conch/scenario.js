const id="magic-conch", name="Cutz 마법의 소라고둥"
const req=request(id,{text:"비공개 질문"})
let count=0
const random=Math.random
Math.random=()=>{count++;return 0.6}
const before=screens.length
answers.push([req.input.text],[req.input.text],null)
await direct(id)
await manage("단축어", expectedListName(name) + " · 연동", "실행")
await direct(id)
checked(prompts.at(-1)[0]==="마법의 소라고둥님, ","기본 문구")
checked(screens.length===before+2 && count===2,"취소 시 추첨 금지")
checked(screens.at(-1).includes("uncover") && !screens.at(-1).includes(req.input.text),"질문 비공개")
const load=WebView.prototype.loadHTML
WebView.prototype.loadHTML=async()=>{throw Error("offline")}
await isolated(id,async()=>{
  await direct(id)
  checked(events.at(-1)===name+" 그래.","같은 결과 표시")
  checked((await call(req)).data.text==="그래.","사전 우선")
  checked((await call(request(id,{text:"  "}))).error.code==="INVALID_INPUT","공백")
})
checked(count===4,"난수 횟수")
WebView.prototype.loadHTML=load
Math.random=random
