// 편집 화면에 그대로 포함하는 독립 함수들이다. 사진마다 색상표를 만들고 미리보기에도 같은 색을 쓴다.
export function quantize(rgba: Uint8ClampedArray) {
  // RGB 각 5비트로 모은 색을 분할한다. 여백에 쓰는 흰색은 항상 0번에 남긴다.
  const key = (p: number) => (rgba[p] >> 3) << 10 | (rgba[p + 1] >> 3) << 5 | (rgba[p + 2] >> 3)
  const counts = new Uint32Array(32768), sums = new Uint32Array(32768 * 3)
  const colors: number[] = []
  for (let p = 0; p < rgba.length; p += 4) {
    if (rgba[p] + rgba[p + 1] + rgba[p + 2] === 765) continue
    const k = key(p)
    if (!counts[k]++) colors.push(k)
    for (let c = 0; c < 3; c++) sums[3 * k + c] += rgba[p + c]
  }

  function box(keys: number[]) {
    const low = [31, 31, 31], high = [0, 0, 0]
    let weight = 0
    for (const k of keys) {
      weight += counts[k]
      for (let i = 0; i < 3; i++) {
        const v = (k >> (5 * i)) & 31
        low[i] = Math.min(low[i], v)
        high[i] = Math.max(high[i], v)
      }
    }
    const ranges = high.map((v, i) => v - low[i])
    const span = Math.max(...ranges), axis = ranges.indexOf(span)
    return { keys, weight, score: weight * span * span, shift: 5 * axis, middle: low[axis] + span / 2 }
  }

  const boxes = colors.length ? [box(colors)] : []
  while (boxes.length && boxes.length < 255) {
    let next = 0
    for (let i = 1; i < boxes.length; i++) if (boxes[i].score > boxes[next].score) next = i
    const { keys, score, shift, middle } = boxes[next]
    if (!score) break
    const left: number[] = [], right: number[] = []
    for (const k of keys) (((k >> shift) & 31) < middle ? left : right).push(k)
    boxes[next] = box(left)
    boxes.push(box(right))
  }

  const palette = new Uint8Array(256 * 3), index = new Uint8Array(32768)
  palette.fill(255, 0, 3)
  boxes.forEach(({ keys, weight }, i) => {
    const total = [0, 0, 0]
    for (const k of keys) {
      index[k] = i + 1
      for (let c = 0; c < 3; c++) total[c] += sums[3 * k + c]
    }
    for (let c = 0; c < 3; c++) palette[3 * (i + 1) + c] = Math.round(total[c] / weight)
  })
  const pixels = new Uint8Array(rgba.length / 4)
  for (let i = 0, p = 0; i < pixels.length; i++, p += 4) {
    if (rgba[p] + rgba[p + 1] + rgba[p + 2] === 765) continue
    pixels[i] = index[key(p)]
  }
  return { pixels, palette }
}

export function frame(width: number, height: number, pixels: Uint8Array, palette: Uint8Array) {
  // GIF89a 이미지 블록. 256색 지역 색상표 뒤에 LZW 코드를 하위 비트부터 255바이트씩 담는다.
  const out = new Uint8Array(1024 + pixels.length * 2)
  out.set([0x2c, 0, 0, 0, 0, width, width >> 8, height, height >> 8, 0x87])
  out.set(palette, 10)
  let pos = 10 + palette.length
  out[pos++] = 8
  let block = pos++, bits = 0, buffer = 0, size = 9
  function byte(value: number) {
    if (pos - block === 256) {
      out[block] = 255
      block = pos++
    }
    out[pos++] = value
  }
  function emit(code: number) {
    buffer |= code << bits
    bits += size
    while (bits >= 8) {
      byte(buffer)
      buffer >>>= 8
      bits -= 8
    }
  }

  const table = new Map<number, number>()
  const clear = 256, end = 257
  let next = 258, prefix = pixels[0]
  emit(clear)
  for (let i = 1; i < pixels.length; i++) {
    const pair = prefix * 256 + pixels[i]
    const match = table.get(pair)
    if (match !== undefined) {
      prefix = match
      continue
    }
    emit(prefix)
    // 디코더는 코드를 읽은 뒤에야 직전 항목을 등록한다.
    if (next === 1 << size && size < 12) size++
    if (next < 4096) table.set(pair, next++)
    else {
      emit(clear)
      table.clear()
      next = 258
      size = 9
    }
    prefix = pixels[i]
  }
  emit(prefix)
  if (next === 1 << size && size < 12) size++
  emit(end)
  if (bits) byte(buffer)
  out[block] = pos - block - 1
  out[pos++] = 0
  return out.slice(0, pos)
}

// 왕복할 때도 각 사진은 한 번만 압축한다. 지연 시간은 1/100초 단위다.
export function gifParts(width: number, height: number, frames: Uint8Array[], order: number[], seconds: number) {
  const ascii = (s: string) => Uint8Array.from(s, ch => ch.charCodeAt(0))
  const parts: Uint8Array[] = [
    ascii("GIF89a"),
    new Uint8Array([width, width >> 8, height, height >> 8, 0x70, 0, 0, 0x21, 0xff, 11]),
    ascii("NETSCAPE2.0"),
    new Uint8Array([3, 1, 0, 0, 0]),
  ]
  const delay = Math.round(seconds * 100)
  const control = new Uint8Array([0x21, 0xf9, 4, 4, delay, delay >> 8, 0, 0])
  for (const number of order) parts.push(control, frames[number - 1])
  parts.push(new Uint8Array([0x3b]))
  return parts
}
