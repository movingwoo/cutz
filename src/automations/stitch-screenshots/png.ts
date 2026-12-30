// 긴 결과는 전체 크기의 비트맵을 만들지 않는다. 한 이미지씩 원본을 다시 열어
// 최대 128행씩 PNG 스캔라인으로 보내고 하나의 zlib 스트림을 IDAT 청크로 나눈다.
export const png = String.raw`
function fileBase64(parts){
  return new Promise((resolve,reject)=>{
    const reader=new FileReader()
    reader.onerror=reject
    reader.onload=()=>resolve(reader.result.split(",")[1])
    reader.readAsDataURL(new Blob(parts,{type:"image/png"}))
  })
}

async function encode(parts,width,height,progress){
  if(typeof CompressionStream==="undefined"){
    if(width*height>16000000||height>8192)throw Error()
    const c=canvas(width,height),ctx=c.getContext("2d")
    let y=0
    try{
      for(const [i,part] of parts.entries()){
        progress(i)
        const image=await decode(part.image.url)
        ctx.drawImage(image,0,part.top,width,part.height,0,y,width,part.height)
        y+=part.height
        image.removeAttribute("src")
      }
      return c.toDataURL("image/png").split(",")[1]
    }finally{
      c.width=c.height=0
    }
  }
  const crcTable=Uint32Array.from({length:256},(_,n)=>{
    for(let k=0;k<8;k++)n=(n>>>1)^((n&1)?0xedb88320:0)
    return n
  })
  const bytes=[new Uint8Array([137,80,78,71,13,10,26,10])]
  function uint32(n){
    return new Uint8Array([n>>>24,n>>>16,n>>>8,n])
  }
  function chunk(name,data){
    const type=Uint8Array.from(name,c=>c.charCodeAt(0))
    let crc=-1
    for(const block of [type,data]){
      for(let i=0;i<block.length;i++)crc=crcTable[(crc^block[i])&255]^(crc>>>8)
    }
    bytes.push(uint32(data.length),type,data,uint32(~crc))
  }
  chunk("IHDR",new Uint8Array([...uint32(width),...uint32(height),8,6,0,0,0]))
  const stream=new CompressionStream("deflate")
  const writer=stream.writable.getWriter(), reader=stream.readable.getReader()
  async function collect(){
    for(;;){
      const {value,done}=await reader.read()
      if(done)return
      chunk("IDAT",value)
    }
  }
  async function draw(){
    const c=canvas(width,128),ctx=c.getContext("2d",{willReadFrequently:true})
    const stride=width*4
    try{
      for(const [i,part] of parts.entries()){
        progress(i)
        const image=await decode(part.image.url)
        for(let y=0;y<part.height;y+=128){
          const count=Math.min(128,part.height-y)
          ctx.clearRect(0,0,width,count)
          ctx.drawImage(image,0,part.top+y,width,count,0,0,width,count)
          const rgba=ctx.getImageData(0,0,width,count).data
          const rows=new Uint8Array((stride+1)*count)
          // 각 행의 첫 바이트 0은 PNG의 필터 없음이다.
          for(let j=0;j<count;j++)rows.set(rgba.subarray(j*stride,(j+1)*stride),1+j*(stride+1))
          await writer.write(rows)
        }
        image.removeAttribute("src")
      }
      await writer.close()
    }catch(error){
      await writer.abort(error)
      throw error
    }finally{
      c.width=c.height=0
    }
  }
  await Promise.all([draw(),collect()])
  chunk("IEND",new Uint8Array())
  return fileBase64(bytes)
}
`
