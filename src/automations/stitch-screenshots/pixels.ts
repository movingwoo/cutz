import { maxHeight } from "./overlap.ts"

export const pixels = String.raw`
function canvas(width,height){
  const c=document.createElement("canvas")
  c.width=width
  c.height=height
  return c
}

async function decode(url){
  const image=new Image()
  image.src=url
  await image.decode()
  return image
}

async function inspect(name,base64){
  const type=base64.startsWith("iVBORw0KGgo")?"png":base64.startsWith("/9j/")?"jpeg":null
  if(!type)return {error:"PNG 또는 JPEG 스크린샷을 선택하세요."}
  const url="data:image/"+type+";base64,"+base64
  let image
  try{image=await decode(url)}catch{return {error:"이미지를 열 수 없습니다."}}
  const width=image.naturalWidth,height=image.naturalHeight
  if(!width||!height||width>8192||height>${maxHeight}||width*height>16000000)
    return {error:"가로와 세로가 각각 8,192px 이내인 1,600만 화소 이하의 이미지를 선택하세요."}

  // 스크롤 표시가 나타나는 양 끝은 비교에서만 뺀다. 세로 해상도는 한 행씩 유지한다.
  const w=Math.min(width,128), margin=Math.floor(width*.02)
  const c=canvas(w,height), ctx=c.getContext("2d")
  ctx.drawImage(image,margin,0,width-margin*2,height,0,0,w,height)
  const bytes=ctx.getImageData(0,0,w,height).data
  const rows=[]
  for(let y=0,p=0;y<height;y++){
    let hash=2166136261
    for(let i=0;i<w*4;i++)hash=Math.imul(hash^(bytes[p++]>>3),16777619)
    rows.push(hash>>>0)
  }
  c.width=Math.min(720,width)
  c.height=Math.max(1,Math.round(height*c.width/width))
  ctx.drawImage(image,0,0,c.width,c.height)
  const source=c.toDataURL("image/png")
  c.width=c.height=0
  image.removeAttribute("src")
  if(source==="data:,")throw Error()
  // 미리보기에서 Scriptable 콜백을 기다리지 않도록 사진을 읽을 때 축소판도 준비한다.
  const thumb=await decode(source)
  thumb.alt=""
  return {name,url,width,height,rows,thumb}
}
`
