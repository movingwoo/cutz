import { body, style, boardStyle } from "./layout.ts"
import { checkNames, defaults, splitList } from "./rules.ts"

const setup = String.raw`
const $=selector=>document.querySelector(selector)
const splitList=${splitList},checkNames=${checkNames}
const list=$("#list"),bulk=$("#results"),rest=$("#rest input"),start=$("#start"),add=$("#add")
const groups=[]
let named=false,byList=false,count=${defaults.count},submitted=false
function participants(){
  if(!named)return Array.from({length:count},(_,i)=>(i+1)+"번")
  return list.value.trim()?splitList(list.value):[]
}

function refresh(){
  const names=participants()
  $("#size").textContent=names.length+"명"
  $("#people b").textContent=count+"명"
  $("#people button:first-child").disabled=count<=2
  $("#people button:last-child").disabled=count>=10
  const left=names.length-groups.reduce((sum,g)=>sum+g.count,0)
  add.disabled=left<=1||groups.length>=9
  $("#rest b").textContent=Math.max(0,left)+"명"
  groups.forEach(({row,input,count,minus,plus},i)=>{
    const label="결과 "+(i+1)
    input.setAttribute("aria-label",label)
    row.querySelector("b").textContent=count+"명"
    const remove=i>0&&count===1
    minus.textContent=remove?"×":"−"
    minus.setAttribute("aria-label",label+(remove?" 삭제":" 인원 줄이기"))
    minus.disabled=!i&&count===1
    plus.setAttribute("aria-label",label+" 인원 늘리기")
    plus.disabled=left<=1
  })
  const results=byList?(bulk.value.trim()?splitList(bulk.value):[])
    :groups.flatMap(g=>Array(g.count).fill(g.input.value.trim()))
  $("#total").textContent=results.length+" / "+names.length+"개"
  const nameError=checkNames(names)
  let problem=nameError
  if(!problem&&byList){
    const blank=results.indexOf("")
    if(blank>=0)problem=(blank+1)+"번째 결과를 입력해 주세요."
    else if(results.length!==names.length)problem="결과를 참가자 수에 맞춰 "+names.length+"개 입력해 주세요."
  }else if(!problem){
    const blank=groups.findIndex(g=>!g.input.value.trim())
    if(left<1)problem="결과 인원을 "+(1-left)+"명 줄여 주세요."
    else if(blank>=0)problem=(blank+1)+"번째 결과를 입력해 주세요."
    else if(!rest.value.trim())problem="나머지 결과를 입력해 주세요."
    else while(results.length<names.length)results.push(rest.value.trim())
  }
  $("#error").textContent=(named&&!list.value)||(byList&&!bulk.value&&!nameError)?"":problem
  start.disabled=submitted||!!problem
  return {names,results}
}

function addGroup(text){
  const row=$("#group").content.firstElementChild.cloneNode(true)
  const input=row.querySelector("input")
  const [minus,plus]=row.querySelectorAll("button")
  const group={row,input,count:1,minus,plus}
  groups.push(group)
  input.value=text
  minus.onclick=()=>{
    if(group.count===1){
      groups.splice(groups.indexOf(group),1)
      row.remove()
    }else group.count--
    refresh()
  }
  plus.onclick=()=>{group.count++;refresh()}
  $("#groups").append(row)
  refresh()
  if(!text)input.focus()
}

function modes(first,second,primary,alternate,field,select){
  function change(usingList){
    select(usingList)
    $(first).setAttribute("aria-pressed",String(!usingList))
    $(second).setAttribute("aria-pressed",String(usingList))
    $(primary).hidden=usingList
    $(alternate).hidden=!usingList
    refresh()
    if(usingList)field.focus()
  }
  $(first).onclick=()=>change(false)
  $(second).onclick=()=>change(true)
}
modes("#numbers","#names","#people","#entry",list,value=>named=value)
modes("#byCount","#byList","#counts","#bulk",bulk,value=>byList=value)
$("#people button:first-child").onclick=()=>{count--;refresh()}
$("#people button:last-child").onclick=()=>{count++;refresh()}
$("#setup").oninput=refresh
add.onclick=()=>addGroup("")
addGroup("${defaults.result}")

start.onclick=()=>{
  if(document.hidden||submitted)return
  const input=refresh()
  if(start.disabled)return
  submitted=true
  document.activeElement.blur()
  $("#setup").inert=true
  start.disabled=true
  start.textContent="사다리 준비 중…"
  send(input)
}
function stop(message){
  if($("#setup"))$("#setup").hidden=true
  $("#board").hidden=true
  $("#failure").hidden=false
  $("#failure").textContent=message
  return true
}
`

const board = String.raw`
function play(assignments,paths){
  const n=assignments.length
  const colors=["#71ebd4","#ffda75","#ffa5b6","#b9afff","#87ceff","#ffb27c","#b7ed85","#edabff","#8daaff","#ff9393"]
  const track=$("#track"),ladder=$("#ladder"),all=$("#all")
  const reduced=matchMedia("(prefers-reduced-motion: reduce)")
  const buttons=[],goals=[],lines=[]
  const opened=new Set()
  let current=-1,timer
  track.style.setProperty("--count",n)
  track.classList.toggle("dense",n>5)
  ladder.setAttribute("viewBox","0 0 "+(100*n)+" "+(100*paths[0].length))

  function element(parent,tag,text){
    const node=document.createElement(tag)
    node.textContent=text
    parent.append(node)
    return node
  }
  function color(node,i){
    node.style.setProperty("--color",colors[i])
  }
  function counter(){
    $("#tally").textContent=opened.size+" / "+n+"명 확인"
  }
  function reveal(i){
    if(opened.has(i))return
    const {name,slot,result}=assignments[i]
    const goal=goals[slot-1],button=buttons[i]
    goal.textContent=result
    goal.classList.add("open")
    color(goal,i)
    button.classList.add("open")
    element(button.querySelector("div"),"strong",result)
    button.setAttribute("aria-label",name+", "+slot+"번 칸, "+result)
    opened.add(i)
    counter()
    if(opened.size===n){
      all.disabled=true
      all.textContent="확인 완료"
      send("complete")
    }
  }

  let trace=document.createElementNS(ladder.namespaceURI,"path")
  trace.setAttribute("pathLength","1")
  trace.classList.add("trace")
  function finish(){
    clearTimeout(timer)
    trace.classList.remove("moving")
    if(current<0||!track.isConnected)return
    reveal(current)
  }
  function follow(i){
    if(trace.classList.contains("moving")){
      if(i===current)return
      finish()
    }
    if(current>=0)buttons[current].classList.remove("selected")
    current=i
    buttons[i].classList.add("selected")
    // 연속해서 다른 참가자를 누른 경우 새 선의 애니메이션은 출발점부터 시작한다.
    const next=trace.cloneNode(false)
    trace.replaceWith(next)
    trace=next
    color(trace,i)
    trace.setAttribute("d",lines[i])
    if(reduced.matches)return finish()
    trace.classList.add("moving")
    timer=setTimeout(finish,1250)
  }
  window.addEventListener("pagehide",()=>clearTimeout(timer),{once:true})
  all.onclick=()=>{
    finish()
    assignments.forEach((_,i)=>reveal(i))
  }

  // 한 경로는 같은 줄에서 옆 칸으로 한 번만 움직인다. 바탕과 강조선에 같은 좌표를 쓴다.
  assignments.forEach(({name},i)=>{
    const path=paths[i]
    let d="M"+(100*i+50)+" 0"
    for(let row=1;row<path.length;row++){
      if(path[row]!==path[row-1])d+="V"+(100*row)+"H"+(100*path[row]+50)
    }
    d+="V"+(100*path.length)
    lines.push(d)
    const line=document.createElementNS(ladder.namespaceURI,"path")
    line.setAttribute("d",d)
    ladder.append(line)
    const origin=element($("#starts"),"label",name)
    color(origin,i)
    goals.push(element($("#goals"),"span","?"))
    const button=element($("#players"),"button","")
    button.id="player-"+i
    origin.htmlFor=button.id
    button.className="player"
    color(button,i)
    element(button,"span",named?i+1:"").className=named?"dot":"dot face"
    const label=element(button,"div","")
    element(label,"span",name)
    button.setAttribute("aria-label",name)
    button.onclick=()=>follow(i)
    buttons.push(button)
  })
  counter()
  ladder.append(trace)
  $("#setup").remove()
  $("#board").hidden=false
  window.scrollTo(0,0)
  return true
}
return {play,stop}
`

export const gamePage = { body, style: style + boardStyle, script: setup + board }
