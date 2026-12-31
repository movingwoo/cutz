import { canvasSource } from "../../sdk/ui/image-script.ts"

export const blockSizes = { min: 8, max: 256, initial: 24 } as const

// 편집할 때는 화면 크기의 캔버스만 다시 그린다. 원본 크기의 캔버스는 저장할 때 한 번 사용한다.
export const pixels = String.raw`
${canvasSource}
let image, width, height, grid, gridSize, transparent
function buffer(w,h,read=false){
  const c=createCanvas(w,h)
  const ctx=c.getContext("2d",{willReadFrequently:read})
  if(!ctx)throw Error("캔버스 준비 실패")
  return ctx
}
function free(canvas){
  canvas.width=canvas.height=1
}

// 원본 왼쪽 위에 격자를 고정한다. 끝에 남는 칸도 사진 안의 픽셀만 평균 내고,
// 투명한 부분 뒤의 색이 비치지 않도록 알파값을 반영한다.
function mosaic(size){
  if(grid&&gridSize===size)return grid
  const cols=Math.ceil(width/size),rows=Math.ceil(height/size)
  const next=buffer(cols,rows),cells=next.createImageData(cols,rows)
  // 세 가지 칸 크기의 공배수였던 192줄을 기준으로 현재 칸 크기의 정수 배만 읽는다.
  // 192px보다 큰 칸도 다음 줄 묶음까지 걸치지 않게 한 줄의 칸을 통째로 읽는다.
  const stripHeight=Math.min(height,Math.max(1,Math.floor(192/size))*size)
  const strip=buffer(width,stripHeight,true)
  transparent=false
  try{
    for(let top=0;top<height;top+=stripHeight){
      const h=Math.min(stripHeight,height-top)
      strip.clearRect(0,0,width,h)
      strip.drawImage(image,0,top,width,h,0,0,width,h)
      const src=strip.getImageData(0,0,width,h).data
      for(let y=0;y<h;y+=size){
        const endY=Math.min(y+size,h)
        for(let x=0;x<width;x+=size){
          const endX=Math.min(x+size,width)
          let r=0,g=0,b=0,a=0
          for(let row=y;row<endY;row++){
            const end=(row*width+endX)*4
            for(let p=(row*width+x)*4;p<end;p+=4){
              const alpha=src[p+3]
              r+=src[p]*alpha
              g+=src[p+1]*alpha
              b+=src[p+2]*alpha
              a+=alpha
            }
          }
          const offset=((top+y)/size*cols+x/size)*4
          if(a<255*(endX-x)*(endY-y))transparent=true
          if(a){
            cells.data[offset]=r/a
            cells.data[offset+1]=g/a
            cells.data[offset+2]=b/a
            cells.data[offset+3]=a/((endX-x)*(endY-y))
          }
        }
      }
    }
    next.putImageData(cells,0,0)
    if(grid)free(grid)
    gridSize=size
    grid=next.canvas
    return grid
  }finally{
    free(strip.canvas)
  }
}

// 사각형과 같은 방향으로 경로를 그려 겹친 곳도 한 번만 가린다.
// 입력 간격이 멀어도 두 점 사이를 반원으로 끝나는 선으로 이어 빈틈을 없앤다.
function trace(ctx,{points,radius}){
  const first=points[0]
  if(points.length===1){
    ctx.moveTo(first.x+radius,first.y)
    ctx.arc(first.x,first.y,radius,0,2*Math.PI)
    ctx.closePath()
    return
  }
  for(let i=1;i<points.length;i++){
    const a=points[i-1],b=points[i]
    const angle=Math.atan2(b.y-a.y,b.x-a.x)-Math.PI/2
    ctx.moveTo(b.x+radius*Math.cos(angle),b.y+radius*Math.sin(angle))
    ctx.arc(b.x,b.y,radius,angle,angle+Math.PI)
    ctx.arc(a.x,a.y,radius,angle+Math.PI,angle+2*Math.PI)
    ctx.closePath()
  }
}

// 슬라이더 이동 중에는 원본 전체의 픽셀을 읽지 않고 축소해서 칸 색을 미리 본다.
// 오른쪽과 아래쪽에 남는 칸을 따로 축소해야 원본 기준 격자가 밀리지 않는다.
function previewGrid(size){
  const cols=Math.ceil(width/size),rows=Math.ceil(height/size)
  const ctx=buffer(cols,rows)
  const x=(cols-1)*size,y=(rows-1)*size
  if(x&&y)ctx.drawImage(image,0,0,x,y,0,0,cols-1,rows-1)
  if(y)ctx.drawImage(image,x,0,width-x,y,cols-1,0,1,rows-1)
  if(x)ctx.drawImage(image,0,y,x,height-y,0,rows-1,cols-1,1)
  ctx.drawImage(image,x,y,width-x,height-y,cols-1,rows-1,1,1)
  return ctx.canvas
}

function paint(ctx,areas,size,preview=false){
  ctx.drawImage(image,0,0)
  if(!areas.length)return
  const blocks=preview?previewGrid(size):mosaic(size)
  ctx.save()
  ctx.beginPath()
  ctx.rect(0,0,width,height)
  ctx.clip()
  ctx.beginPath()
  for(const r of areas){
    if(r.points)trace(ctx,r)
    else ctx.rect(r.x,r.y,r.width,r.height)
  }
  ctx.clip()
  if(transparent||preview)ctx.globalCompositeOperation="copy"
  ctx.imageSmoothingEnabled=false
  ctx.drawImage(blocks,0,0,blocks.width*size,blocks.height*size)
  ctx.restore()
  if(preview)free(blocks)
}

function encode(plan){
  if(!busy||!plan.regions.length)return false
  let output
  try{
    output=buffer(width,height)
    paint(output,plan.regions,plan.blockSize)
    const prefix="data:image/png;base64,",png=output.canvas.toDataURL("image/png")
    return png.startsWith(prefix)&&png.slice(prefix.length)
  }catch{
    return false
  }finally{
    if(output)free(output.canvas)
    if(grid)free(grid)
    image.removeAttribute("src")
    image=null
  }
}
`
