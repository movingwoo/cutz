import type { ResultImage } from "../../sdk/ui/animation.ts"
import { lightBlue, secondaryText } from "../../sdk/ui/theme.ts"

// 각 칸의 중심을 원점으로 삼고 한 변이 100인 좌표계에서 그린다.
function cubeFace(value: number) {
  const dots = []
  if (value % 2) dots.push([0, 0])
  if (value >= 2) dots.push([-24, -24], [24, 24])
  if (value >= 4) dots.push([24, -24], [-24, 24])
  if (value === 6) dots.push([-24, 0], [24, 0])
  return `<rect x="-46" y="-42" width="92" height="92" rx="19" fill="#9bafbe"/>
    <rect x="-46" y="-47" width="92" height="92" rx="19" fill="url(#ivory)" stroke="white" stroke-width="2"/>
    ${dots.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="8" fill="url(#pip)"/>`).join("")}`
}

function cube(value: number) {
  // 마주 보는 두 면의 합은 7이다. 굴러가는 동안만 뒷면과 옆면을 투영한다.
  const adjacent = value === 1 || value === 6 ? 2 : 1
  return `<rect class="edge" x="-45" y="-46" width="90" height="92" rx="17" fill="#becdd9" opacity="0"/>
    <g class="back" opacity="0">${cubeFace(7 - value)}</g>
    <g class="side" opacity="0">${cubeFace(adjacent)}</g>
    <g class="front">${cubeFace(value)}</g>`
}

// 꼭짓점과 가운데 면을 잇는 선으로 종류별 윤곽을 구분한다.
function polyhedron(sides: number, value: number) {
  const faces: Record<number, [string, string, string]> = {
    4: ["M0 -50 51 39 0 50 -51 39Z", "M-51 39H51M0 39V50", "#ffb771"],
    8: ["M0 -53 50 0 0 53 -50 0Z", "M-50 0 -24 -25H24L50 0 24 25H-24ZM-24 -25V25M24 -25V25", "#84baff"],
    10: ["M0 -53 48 -14 41 26 0 53 -41 26 -48 -14Z", "M0 -53 29 -7 0 53 -29 -7ZM-48 -14 -29 -7M29 -7 48 -14", "#fea5a8"],
    12: ["M0 -52 31 -42 50 -16 50 16 31 42 0 52 -31 42 -50 16 -50 -16 -31 -42Z",
      "M0 -52V-31L31 -9 19 26H-19L-31 -9 0 -31M31 -9 50 -16M19 26 31 42M-19 26 -31 42M-31 -9 -50 -16", "#c8aaff"],
    20: ["M0 -53 47 -27V27L0 53 -47 27V-27Z",
      "M-47 -27H47L31 27 -31 27ZM-47 27H47M-31 27 0 -27 31 27M0 -53V-27", "#65c8ff"],
  }
  const [shape, edges, color] = faces[sides] ?? [
    "M-21 -48H21L48 -21V21L21 48H-21L-48 21V-21Z",
    "M-21 -48 -32 0 -21 48M21 -48 32 0 21 48", "#ffdb82",
  ]
  const y = sides === 4 ? 18 : sides === 20 ? 19 : 12
  return `<path d="${shape}" fill="${color}" stroke="${color}" stroke-width="4" stroke-linejoin="round"/>
    <path d="${shape}" fill="url(#cut)"/>
    <path d="${edges}" fill="none" stroke="#112333" stroke-opacity=".32" stroke-width="2"/>
    <g fill="#102536" font-weight="800" font-size="${sides === 20 ? 29 : 34}">
      <text class="passing" opacity="0" y="${y}">${value % sides + 1}</text>
      <text class="landing" y="${y}">${value}</text>
    </g>`
}

const paint = `<defs>
  <linearGradient id="ivory" x2=".5" y2="1"><stop stop-color="#fff"/><stop offset="1" stop-color="#e7ecf1"/></linearGradient>
  <linearGradient id="pip" x2="0" y2="1"><stop stop-color="#0b192b"/><stop offset="1" stop-color="#334658"/></linearGradient>
  <linearGradient id="cut" x2=".65" y2="1">
    <stop stop-color="#fff" stop-opacity=".48"/><stop offset=".45" stop-color="white" stop-opacity=".05"/>
    <stop offset="1" stop-color="#051926" stop-opacity=".26"/>
  </linearGradient>
  <radialGradient id="felt" cy="0%" r="95%"><stop stop-color="#1b4888"/><stop offset="1" stop-color="#10274d"/></radialGradient>
</defs>`

const revealDelay = 930
const revealDuration = 200
const animation = `
.die{animation:tumble .78s ease-out var(--delay) backwards}
.edge,.back,.side,.front,.passing,.landing{animation:.48s linear var(--delay) backwards}
.edge{animation-name:edge}
.back{animation-name:back}
.side{animation-name:side}
.front{animation-name:front}
.passing{animation-name:passing}
.landing{animation-name:landing}
.score{animation:reveal ${revealDuration}ms ${revealDelay}ms backwards}
@keyframes edge{
  0%,50%,100%{transform:scaleY(1);opacity:1}
  25%,75%{transform:scaleY(1.34);opacity:1}
}
@keyframes back{
  0%{transform:none;opacity:1}
  25%{transform:translateY(33px) scaleY(.71);opacity:.85}
  50%,100%{transform:translateY(46px) scaleY(0);opacity:0}
}
@keyframes side{
  0%{transform:translateY(-46px) scaleY(0);opacity:.7}
  25%{transform:translateY(-33px) scaleY(.71);opacity:.85}
  50%{transform:none;opacity:1}
  75%{transform:translateY(33px) scaleY(.71);opacity:.85}
  100%{transform:translateY(46px) scaleY(0);opacity:.7}
}
@keyframes front{
  0%,50%{transform:translateY(-46px) scaleY(0)}
  75%{transform:translateY(-33px) scaleY(.71)}
  100%{transform:none}
}
@keyframes passing{0%,50%{opacity:1}70%,100%{opacity:0}}
@keyframes landing{0%,70%{opacity:0}100%{opacity:1}}
@keyframes tumble{
  0%{transform:translate(-18px,-23px) rotate(-380deg) scale(.55);opacity:0}
  25%{transform:translate(-8px,5px) rotate(-235deg) scale(.82,.74);opacity:1}
  50%{transform:translate(3px,-15px) rotate(-104deg) scale(.83,.8)}
  73%{transform:translate(2px,3px) rotate(-20deg) scale(1,.92)}
  87%{transform:translateY(-5px) rotate(7deg)}
  100%{transform:none}
}
@keyframes reveal{from{opacity:0;transform:translateY(7px)}to{opacity:1;transform:none}}`

export function resultImage(sides: number[], rolls: number[], total: number) {
  const count = rolls.length
  const columns = count <= 3 ? count : count === 4 ? 2 : count <= 6 ? 3 : count <= 12 ? 4 : 5
  const rows = Math.ceil(count / columns)
  const step = Math.min(170, 376 / columns)
  const size = Math.min(step * .8, rows === 1 ? 136 : 98)
  const pitch = size + 42
  const dice = rolls.map((value, i) => {
    const row = Math.floor(i / columns)
    const length = Math.min(columns, count - row * columns)
    const x = 200 + (i % columns - (length - 1) / 2) * step
    const y = 30 + row * pitch + size / 2
    const face = sides[i] === 6 ? cube(value) : polyhedron(sides[i], value)
    return `<g transform="translate(${x} ${y})">
      <title>d${sides[i]} · ${value}</title>
      <g transform="scale(${size / 100})">
        <ellipse cy="46" rx="43" ry="9" fill="#001421" opacity=".45"/>
        <g class="die" style="--delay:${i % 5 * 35}ms">${face}</g>
      </g>
      <text y="${size / 2 + 24}" font-size="18" font-weight="600" fill="${secondaryText}">d${sides[i]}</text>
    </g>`
  })

  const divider = 33 + rows * pitch
  const lines = []
  if (count > 1) {
    for (let i = 0; i < count; i += 6) {
      const terms = rolls.slice(i, i + 6).join(" + ")
      const equals = i + 6 >= count ? " =" : ""
      lines.push(`<text y="${divider + 38 + lines.length * 26}" fill="#d1e4ff" font-size="21">${i ? "+ " : ""}${terms}${equals}</text>`)
    }
  }
  const bottom = divider + lines.length * 26 + 110
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="${bottom}" viewBox="0 0 400 ${bottom}"
    text-anchor="middle" font-family="-apple-system,BlinkMacSystemFont,system-ui,sans-serif">
    ${paint}
    <rect width="100%" height="100%" rx="24" fill="url(#felt)"/>
    ${dice.join("")}
    <path d="M25 ${divider}H375" stroke="${secondaryText}" stroke-opacity=".28"/>
    <g class="score">
      <g transform="translate(200 0)">${lines.join("")}</g>
      <text x="200" y="${bottom - 29}" font-size="58" font-weight="800" fill="${lightBlue}">${total}</text>
    </g>
  </svg>`
  return { svg, animation, hideTitle: true, repeat: { label: "다시 굴리기", delayMs: revealDelay + revealDuration } }
}
