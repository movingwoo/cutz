import { lightBlue, primaryBlue } from "../../sdk/ui/theme.ts"

// 원본의 자막은 높이 약 80%에서 시작한다. 물결이 내려갈 때까지 가려 둔다.
const wave = encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 420 108" preserveAspectRatio="none">
<path fill="${lightBlue}" d="M0 12 Q65 -6 126 11 T275 12 T420 9 V108 H0Z"/>
<path fill="${primaryBlue}" d="M0 19 Q65 0 126 15 T275 16 T420 13 V108 H0Z"/>
<path fill="#12346c" d="M0 21 Q67 8 134 26 T285 24 T420 27 V108 H0Z"/>
</svg>`)

// 중심은 비워 두고 얇은 막과 두 군데의 반사광만 그린다. 좌표는 중심 x, y와 반지름이다.
function bubbles(points: [number, number, number][]) {
  const copies = points.map(([x, y, radius]) =>
    `<use href="#bubble" transform="translate(${x} ${y}) rotate(${x % 33 - 16}) scale(${radius / 50})"/>`
  )
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-26 0 472 342" preserveAspectRatio="none">
  <defs>
    <radialGradient id="film">
      <stop offset=".64" stop-color="#baffff" stop-opacity="0"/>
      <stop offset=".9" stop-color="#6adcfb" stop-opacity=".15"/>
      <stop offset="1" stop-color="#97faff" stop-opacity=".44"/>
    </radialGradient>
    <g id="bubble">
      <circle r="47" fill="url(#film)" stroke="#104a70" stroke-opacity=".75" stroke-width="3"/>
      <circle r="45" fill="none" stroke="#b8fbff" stroke-width="2.5" stroke-opacity=".92"/>
      <path d="M-39-7C-40-22-24-39-10-38C-5-36-7-31-13-29Q-28-23-34-7Q-38-2-39-7" fill="#fff"/>
      <ellipse cx="3" cy="-36" rx="5" ry="3" fill="white"/>
      <path d="M-20 34Q14 49 37 15Q30 37 9 41Q-9 44-20 34" fill="#ceaaff" fill-opacity=".9"/>
      <path d="M8 36Q29 30 36 11" fill="none" stroke="#e2ffff" stroke-linecap="round" stroke-width="4"/>
    </g>
  </defs>${copies.join("")}</svg>`
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`
}

// 앞쪽의 큰 거품부터 뒤쪽의 작은 기포까지 한 장씩 다른 속도로 흘린다.
const foam = [
  bubbles([[65, 52, 42], [364, 80, 35], [224, 148, 50], [21, 248, 38], [334, 291, 46]]),
  bubbles([[184, 36, 25], [282, 58, 16], [29, 131, 26], [124, 167, 33], [405, 174, 29],
    [305, 202, 26], [193, 241, 22], [102, 293, 19], [245, 308, 26]]),
  bubbles([[8, 38, 17], [119, 78, 16], [137, 59, 8], [264, 98, 22], [360, 130, 14],
    [77, 163, 19], [165, 142, 11], [221, 200, 14], [356, 219, 24], [380, 193, 8],
    [6, 216, 10], [125, 247, 21], [287, 266, 16], [42, 302, 24], [384, 319, 15]]),
  bubbles([[34, 23, 7], [99, 37, 12], [200, 62, 10], [235, 25, 14], [324, 40, 8],
    [389, 92, 11], [50, 94, 9], [165, 110, 16], [272, 136, 11], [334, 158, 15],
    [198, 176, 7], [46, 195, 13], [154, 215, 8], [263, 235, 14], [402, 256, 18],
    [18, 280, 8], [170, 279, 14], [286, 305, 9], [359, 289, 8], [64, 328, 10]]),
  bubbles([[12, 68, 6], [73, 21, 5], [140, 44, 9], [168, 34, 4], [260, 64, 7],
    [309, 27, 6], [350, 16, 4], [416, 65, 8], [222, 98, 6], [113, 123, 5],
    [302, 110, 8], [391, 133, 5], [65, 148, 8], [24, 147, 5], [151, 183, 7],
    [274, 180, 4], [323, 194, 6], [86, 211, 10], [207, 232, 5], [373, 248, 6],
    [312, 268, 9], [62, 268, 5], [137, 296, 7], [253, 325, 6], [408, 302, 5]]),
]

export const reveal = `
figure::before,figure::after{position:absolute;pointer-events:none}
figure::before{
  content:"•••";inset:auto -1% -2%;height:34%;display:grid;place-items:center;
  padding-top:4%;box-sizing:border-box;letter-spacing:.32em;text-indent:.32em;
  font-size:22px;color:#d9ecff;background:url("data:image/svg+xml,${wave}") center/100% 100%;
  animation:uncover .38s .63s cubic-bezier(.5,0,.36,1) both
}
figure::after{
  content:"";top:0;left:-12.5%;width:125%;height:200%;
  background-image:${foam.join(",")};background-size:90% 50%;background-repeat:no-repeat;
  animation:rise 1.26s linear both
}
@keyframes uncover{from{transform:translateY(0)}to{transform:translateY(105%)}}
@keyframes rise{
    0%{background-position:50% 125%,50% 100%,50% 138%,50% 105%,50% 122%}
   20%{background-position:62% 78%,25% 59%,61% 92%,30% 70%,69% 86%}
   40%{background-position:28% 23%,64% 11%,30% 55%,70% 35%,31% 44%}
   60%{background-position:68% -40%,41% -32%,71% 2%,39% -12%,57% -4%}
   80%{background-position:36% -109%,71% -77%,42% -52%,65% -59%,27% -50%}
  100%{background-position:56% -157%,32% -125%,70% -115%,35% -107%,78% -101%}
}
`
