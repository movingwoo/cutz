// 브라우저 시험본에만 넣는 가상 승차권. 실제 사진이나 개인정보 없이 편집을 시험할 수 있다.
const repeat = (n, draw) => Array.from({ length: n }, (_, i) => draw(i)).join("")
module.exports = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="1500" viewBox="0 0 600 750">
<defs>
  <linearGradient id="sky" x2="0" y2="1"><stop stop-color="#7fc8ea"/><stop offset="1" stop-color="#ffe3b8"/></linearGradient>
  <linearGradient id="sea" x2=".2" y2="1"><stop stop-color="#54c6c1"/><stop offset="1" stop-color="#06758c"/></linearGradient>
  <g id="pine"><path fill="#123f48" d="M0 2v-16h-19l9-16h-6l10-17h-5l12-24 12 24H8l10 17h-6l9 16H3V2Z"/></g>
  <g id="car">
    <path fill="#ffe6af" d="M0 0h148v48H0z"/>
    <path fill="#ed5c39" d="M0 31h148v17H0zM0 0h148v5H0z"/>
    ${repeat(5,i=>`<rect x="${7+i*23}" y="10" width="18" height="15" rx="3" fill="#244766"/>`)}
    <rect x="126" y="8" width="15" height="36" rx="2" fill="#f58a47"/><rect x="129" y="11" width="9" height="13" rx="2" fill="#244766"/>
    <path stroke="#172e45" stroke-width="9" stroke-dasharray="22 84" d="M10 52h130"/>
  </g>
</defs>
<rect width="600" height="750" fill="#fff9ec"/>
<path fill="url(#sky)" d="M0 0h600v282H0z"/>
<circle cx="433" cy="123" r="66" fill="#fff4c0"/>
<g fill="#fff9e8" opacity=".88">
  <path d="M-12 83h197q-18-12-35-10-25-30-55-17-32-46-69-8-20-3-38 10Z"/>
  <path d="M360 148h230q-31-14-69-13-19-23-46-6-36-12-59 9Z"/>
</g>
<path fill="#8dbbbd" d="m0 193 112-65 40 14 30-7 137 76 46-16 18 7 42-10 28 18 147-61v106H0Z"/>
<path fill="#5499a0" d="m0 124 32 10 83 63 62-12 86 37 83 2 78 24 60-40 116-29v94H0Z"/>
<path fill="url(#sea)" d="M0 242h600v201H0z"/>
<path fill="#27747d" d="m0 142 84 44 31 36 92 30 32 14H0Zm600 40-44 18-26 33-30 7-22 8h122Z"/>
<path fill="#fff4c0" opacity=".78" d="M406 248h52l-21 3h37l-60 5 24 4-50 2 24-5-22-1 38-4Z"/>
${repeat(36,i=>`<rect x="${i*79%580}" y="${270+i*43%154}" width="${10+i*21%68}" height="2" rx="1" fill="#b6f2dc" opacity=".65"/>`)}
<path d="M288 96q11-3 15 5 4-10 15-10m-54 29q8-3 12 4 2-7 10-8m39-41q5-1 9 3 2-6 8-6" stroke="#265274" stroke-width="3" fill="none"/>
<g fill="#234d5b">
  ${repeat(5,i=>`<path transform="translate(${i*142-46} 0)" d="M0 340h151v102h-20v-37a55 45 0 0 0-110 0v37H0Z"/>`)}
  <rect y="334" width="600" height="10" fill="#142f48"/>
</g>
<g transform="translate(-62 278)">
  <use href="#car"/><use href="#car" x="151"/><use href="#car" x="302"/>
  <path fill="#ed5c39" d="M452 0h109q10 0 14 9l19 27q6 12-10 12H452Z"/>
  <path fill="#ffe6af" d="M452 5h120l18 26H452Z"/>
  <path fill="#244766" d="M553 9h23l11 16h-24Z"/>
  ${repeat(4,i=>`<rect x="${459+i*23}" y="10" width="18" height="15" rx="3" fill="#244766"/>`)}
  <path stroke="#172e45" stroke-width="9" stroke-dasharray="22 65" d="M467 52h120"/>
</g>
<path fill="#175554" d="M0 309q132 37 167 131H0Zm600 11-54 39-127 81h181Z"/>
${repeat(19,i=>`<use href="#pine" transform="translate(${i<10?i*14:600-(i-10)*16} ${361+i%10*10}) scale(${1.5-(i%10)*.09})"/>`)}
<path fill="#123f48" d="M0 409h82l85 33H0zm600-27v60H457l95-44Z"/>
<rect y="442" width="600" height="12" fill="#fff9ec"/>
<g font-family="Apple SD Gothic Neo, sans-serif" fill="#173650">
  <rect x="32" y="30" width="142" height="38" rx="19" fill="#173650"/>
  <text x="103" y="56" text-anchor="middle" font-weight="700" font-size="19" fill="#fff">바다열차 · 예시</text>
  <g font-size="43" font-weight="800"><text x="36" y="512">부산</text><text x="261" y="512">강릉</text></g>
  <g fill="#13908d"><rect x="135" y="493" width="103" height="2"/><circle cx="135" cy="494" r="5"/><circle cx="238" cy="494" r="5"/></g>
  <text x="564" y="506" font-weight="700" font-size="25" text-anchor="end">3호차　12A</text>
  <path d="M35 544h530" stroke="#cabea7" stroke-width="2" stroke-dasharray="7 6"/>
  <g fill="#657681" font-size="19"><text x="36" y="588">승객 이름</text><text x="244" y="588">승차권 번호</text></g>
  <text x="36" y="634" font-size="34" font-weight="700">김하늘</text>
  <text x="244" y="634" font-size="32" font-weight="600" letter-spacing="1">1204-3810-9275</text>
  ${repeat(88,i=>`<rect x="${36+i*6}" y="670" width="${1+((i*31)%7)%5}" height="42"/>`)}
</g></svg>`
