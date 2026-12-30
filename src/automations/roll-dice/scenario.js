const id="roll-dice",name="Cutz 주사위 굴리기"
let chosen=0, draws=0, rounds=0,finish
const random=Math.random, present=WebView.prototype.present,load=WebView.prototype.loadHTML
Math.random=()=>{draws++;return 0}
installTable(async table=>{
  if(table.find("목록 새로고침")){
    const title=expectedListName(name)
    await table.visitPages(rows=>rows.some(row=>row.cells[0].title===title))
    table.select(title)
    return
  }
  chosen++
  table.tap("+","d20")
  table.tap("굴리기")
})
WebView.prototype.present=function(){
  return new Promise(resolve=>{finish=resolve})
}
WebView.prototype.loadHTML=async function(html){
  rounds++
  const url=html.match(/cutz-action:\/\/local\/[a-f0-9-]+\/0/)[0]
  if(rounds<3){
    checked(!this.shouldAllowRequest({url}),"내부 링크 차단")
    this.shouldAllowRequest({url})
  }else finish()
}
await direct(id)
checked(rounds===3 && draws===9 && chosen===1,"같은 수량으로 두 번 다시 굴리기")
WebView.prototype.present=present
WebView.prototype.loadHTML=load
await manage("단축어", "실행")
checked(chosen===2 && draws===12,"수동 실행")
installTable(async()=>{})
await direct(id)
checked(draws===12,"선택 취소")
delete globalThis.UITable
delete globalThis.UITableRow
await isolated(id,async()=>{
  await direct(id,"굴리기")
  const result=await call(request(id,{d20:1,d6:2}))
  checked(result.ok && result.data.sides.join()==="6,6,20","혼합 사전")
})
checked(draws===17,"기본 수량 재설정")
Math.random=random
