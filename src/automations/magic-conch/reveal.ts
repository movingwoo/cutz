// 원본의 자막은 높이 약 80%에서 시작한다. 물결이 내려갈 때까지 가려 둔다.
const wave = encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 420 108" preserveAspectRatio="none">
<path fill="#93f2d8" d="M0 12 Q65 -6 126 11 T275 12 T420 9 V108 H0Z"/>
<path fill="#257684" d="M0 19 Q65 0 126 15 T275 16 T420 13 V108 H0Z"/>
<path fill="#113752" d="M0 21 Q67 8 134 26 T285 24 T420 27 V108 H0Z"/>
</svg>`)

export const reveal = `
figure::before,figure::after{position:absolute;pointer-events:none}
figure::before{
  content:"•••";inset:auto -1% -2%;height:34%;display:grid;place-items:center;
  padding-top:4%;box-sizing:border-box;letter-spacing:.32em;text-indent:.32em;
  font-size:22px;color:#c3fff4;background:url("data:image/svg+xml,${wave}") center/100% 100%;
  animation:uncover .46s .48s cubic-bezier(.5,0,.36,1) both
}
figure::after{
  content:"";bottom:-26px;left:calc(50% - 7px);width:14px;height:14px;
  border:1px solid #e0fffcdf;border-radius:50%;background:#cefff83d;
  box-shadow:-134px 22px 0 2px #daffff88,-103px -18px 0 -3px #c3fff4c0,
    -84px 63px 0 4px #baffff66,-60px 15px 0 -1px #e0fffcbb,-34px 50px 0 2px #baffff7d,
    -13px 85px 0 -3px #daffff99,22px 48px 0 3px #c3fff470,46px 9px 0 -3px #e0fffcdd,
    68px 66px 0 -1px #daffffaa,94px -9px 0 4px #daffff77,133px 42px 0 -2px #c3fff4cf;
  animation:rise .9s ease-out both
}
@keyframes uncover{from{transform:translateY(0)}to{transform:translateY(105%)}}
@keyframes rise{
  0%{opacity:0}16%{opacity:1}50%{transform:translate(9px,-120px)}
  100%{opacity:0;transform:translate(-7px,-260px)}
}
`
