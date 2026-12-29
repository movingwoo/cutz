(() => {
var on=Object.defineProperty;var sn=(e,t,n)=>t in e?on(e,t,{enumerable:!0,configurable:!0,writable:!0,value:n}):e[t]=n;var R=(e,t,n)=>sn(e,typeof t!="symbol"?t+"":t,n);var me={INVALID_INPUT:"\uC785\uB825 \uD615\uC2DD\uACFC \uD544\uC218 \uAC12\uC744 \uD655\uC778\uD558\uC138\uC694.",SETUP_REQUIRED:"Cutz\uB97C \uC9C1\uC811 \uC5F4\uC5B4 Manager\uB97C \uC124\uCE58\uD558\uC138\uC694.",VERIFY_FAILED:"\uC124\uCE58 \uD30C\uC77C \uB610\uB294 \uC0C1\uD0DC\uB97C \uD655\uC778\uD560 \uC218 \uC5C6\uC2B5\uB2C8\uB2E4. Cutz\uC5D0\uC11C \uBCF5\uAD6C\uD558\uC138\uC694.",INCOMPATIBLE:"\uD638\uD658\uB418\uB294 \uBC84\uC804\uC774 \uD544\uC694\uD569\uB2C8\uB2E4.",NOT_INSTALLED:"Cutz\uC5D0\uC11C \uD574\uB2F9 \uC790\uB3D9\uD654\uB97C \uC124\uCE58\uD558\uC138\uC694.",BUSY:"\uB2E4\uB978 \uC791\uC5C5\uC774 \uC9C4\uD589 \uC911\uC774\uAC70\uB098 \uC124\uCE58 \uC0C1\uD0DC\uAC00 \uBCC0\uACBD\uB418\uC5C8\uC2B5\uB2C8\uB2E4. \uB2E4\uC2DC \uC5F4\uC5B4 \uD655\uC778\uD558\uC138\uC694.",RUN_FAILED:"\uC790\uB3D9\uD654 \uC2E4\uD589 \uC911 \uC624\uB958\uAC00 \uBC1C\uC0DD\uD588\uC2B5\uB2C8\uB2E4."},D=class extends Error{constructor(n,r=me[n],o){super(r,o);R(this,"code");this.code=n,this.name="CutzError"}};function ge(e,t){let n=t instanceof D?t:void 0,r=n?.code??"VERIFY_FAILED",o=n?.message;return o===me.VERIFY_FAILED&&(o=void 0),!n&&t instanceof Error&&/^(Type|Syntax|Range|Reference)?Error$/.test(t.name)&&(o=t.name,"line"in t&&Number.isSafeInteger(t.line)&&(o+=` \xB7 ${t.line}\uD589`,"column"in t&&Number.isSafeInteger(t.column)&&(o+=` ${t.column}\uC5F4`))),new D(r,`${e} \uC2E4\uD328${o?`
`+o:""}`,{cause:t})}function c(e,t="VERIFY_FAILED",n){if(!e)throw new D(t,n)}function he(e,t,n=me[e]){return{ok:!1,...t?{id:t}:{},error:{code:e,message:n}}}function se(e){return e instanceof D||e&&typeof e=="object"&&"name"in e&&e.name==="CutzError"&&"message"in e&&typeof e.message=="string"?e.message:me.VERIFY_FAILED}var an=e=>e/2**32|0,cn=e=>e>>>0;function mt(e,t,n,r){let o=an(n),i=cn(n);e.setUint32(t,r?i:o,r),e.setUint32(t+4,r?o:i,r)}function gt(e){return e instanceof Uint8Array||ArrayBuffer.isView(e)&&e.constructor.name==="Uint8Array"&&"BYTES_PER_ELEMENT"in e&&e.BYTES_PER_ELEMENT===1}var ye=e=>e?`"${e}" `:"";function ae(e,t=""){if(typeof e!="number")throw new TypeError(ye(t)+"expected number, got "+typeof e);if(!Number.isSafeInteger(e)||e<0)throw new RangeError(ye(t)+"expected integer >= 0, got "+e);return e}function ht(e,t=""){if(typeof e!="boolean")throw new TypeError(ye(t)+"expected boolean, got type="+typeof e);return e}function xe(e,t,n=""){if(gt(e)&&(t===void 0||e.length===t))return e;t!==void 0&&ae(t,"length");let r=gt(e),o=t!==void 0?` of length ${t}`:"",i=r?`length=${e.length}`:`type=${typeof e}`,s=ye(n)+"expected Uint8Array"+o+", got "+i;throw r?new RangeError(s):new TypeError(s)}function Ve(e,t=!0){if(t!==!0&&t!==!1)throw new TypeError('"checkFinished" expected boolean, got type='+typeof t);if(e.destroyed)throw new Error("hash was destroyed");if(t&&e.finished)throw new Error("digest() was already called")}function yt(e,t){xe(e,void 0,"output");let n=t.outputLen;if(!(e.length>=n))throw new RangeError('"output" expected length >= '+n)}function Be(e){return new DataView(e.buffer,e.byteOffset,e.byteLength)}var ln=typeof Uint8Array.from([]).toHex=="function"&&typeof Uint8Array.fromHex=="function",dn=Array.from({length:256},(e,t)=>t.toString(16).padStart(2,"0"));function xt(e){if(xe(e),ln)return e.toHex();let t=[],n="";for(let r of e)t.push(dn[r]),t.length===4096&&(n+=t.join(""),t.length=0);return n+t.join("")}function bt(e,t,n,r=!1){let o=Uint8Array.prototype,i=Object.getPrototypeOf,s=ArrayBuffer.isView,a=Object.prototype.hasOwnProperty,l=Object.getOwnPropertyDescriptor(i(o),Symbol.toStringTag).get;return Object.freeze(Object.assign((d,f)=>r&&f!==void 0||!s(d)||i(d)!==o||l.call(d)!=="Uint8Array"||a.call(d,"length")||a.call(d,"buffer")||a.call(d,"byteOffset")||a.call(d,"byteLength")||d.length>t?e(d,f):n(d,d.length),e))}function un(e,t,n){let r=t(void 0);return e.outputLen=r.outputLen,e.blockLen=r.blockLen,e.canXOF=r.canXOF,e.create=o=>t(o),n&&Object.assign(e,n),Object.freeze(e)}function vt(e,t){return un((r,o)=>{let i=e(o);try{return i.update(r).digest()}catch(s){throw i.destroy(),s}},e,t)}var wt=e=>({oid:Uint8Array.from([6,9,96,134,72,1,101,3,4,2,e])});var be=class{constructor(t,n,r,o){R(this,"blockLen");R(this,"outputLen");R(this,"canXOF",!1);R(this,"padOffset");R(this,"isLE");R(this,"buffer");R(this,"view");R(this,"finished",!1);R(this,"length",0);R(this,"pos",0);R(this,"destroyed",!1);ae(t,"blockLen"),ae(n,"outputLen"),ae(r,"padOffset"),ht(o,"isLE"),this.blockLen=t,this.outputLen=n,this.padOffset=r,this.isLE=o,this.buffer=new Uint8Array(t),this.view=Be(this.buffer)}update(t){Ve(this),xe(t);let{view:n,buffer:r,blockLen:o}=this,i=t.length,s=!1;for(let a=0;a<i;){let l=Math.min(o-this.pos,i-a);if(l===o){if(i-a<2*o&&t.byteLength-a>=o){r.set(i===o?t:t.subarray(a,a+o)),this.process(n,0),r.fill(0),a+=o,s=!0;continue}let u=Be(t);for(;o<=i-a;a+=o)this.process(u,a);s=!0;continue}r.set(a===0&&l===i?t:t.subarray(a,a+l),this.pos),this.pos+=l,a+=l,this.pos===o&&(this.process(n,0),this.pos=0,s=!0)}return this.length+=t.length,s&&this.roundClean(),this}digestInto(t){Ve(this),yt(t,this),this.finished=!0;let{buffer:n,view:r,blockLen:o,isLE:i}=this,{pos:s}=this;n[s++]=128,n.fill(0,s),this.padOffset>o-s&&(this.process(r,0),n.fill(0)),mt(r,o-8,this.length*8,i),this.process(r,0),this.roundClean();let a=this.outputLen,l=a/4,u=this.get();if(a%4||l>u.length)throw new Error("invalid outputLen");for(let d=0,f=0;d<l;d++,f+=4){let p=u[d];i?(t[f]=p,t[f+1]=p>>>8,t[f+2]=p>>>16,t[f+3]=p>>>24):(t[f]=p>>>24,t[f+1]=p>>>16,t[f+2]=p>>>8,t[f+3]=p)}}digest(){let{buffer:t,outputLen:n}=this;this.digestInto(t);let r=t.slice(0,n);return this.destroy(),r}_cloneIntoMeta(t){let{buffer:n,length:r,finished:o,destroyed:i,pos:s}=this;return t.destroyed=i,t.finished=o,t.length=r,t.pos=s,s&&t.buffer.set(n),t}clone(){return this._cloneInto()}};function ze(e,t,n){let r=0;for(let o=2,i=0;i<e.length;o++){let s=2;for(;o%s;)s++;if(s===o){let a=t(o)%1*4294967296|0;e[i++]=a,r=(r<<5)-r+a|0}}if(r!==n)throw new Error("invalid SHA2 constants");return e}var He=ze(new Uint32Array(8),Math.sqrt,-1516613119);var It=ze(new Int32Array(64),Math.cbrt,-366505483),ve=new Int32Array(new ArrayBuffer(64)),Ye=!1;function fn(e,t,n){e[t]=n>>>24,e[t+1]=n>>>16,e[t+2]=n>>>8,e[t+3]=n}var pn=new Int32Array(8);function kt(e,t){let n=e[0],r=e[1],o=e[2],i=e[3],s=e[4],a=e[5],l=e[6],u=e[7],d=0,f=0;for(let p=0;p<64;p+=2){let m=p&15,y=t[m];if(p>=16){let w=t[m+1&15],M=t[m+14&15];y=(y+((w>>>7|w<<25)^(w>>>18|w<<14)^w>>>3)|0)+(t[m+9&15]+((M>>>17|M<<15)^(M>>>19|M<<13)^M>>>10)|0)|0,t[m]=y}d=((u+It[p]|0)+y|0)+(l^s&(a^l))|0,d=d+((s>>>6|s<<26)^(s>>>11|s<<21)^(s>>>25|s<<7))|0,f=((n>>>2|n<<30)^(n>>>13|n<<19)^(n>>>22|n<<10))+(n&r^o&(n^r))|0,u=l,l=a,a=s,s=i+d|0,i=o,o=r,r=n,n=d+f|0;let A=p+1&15,h=t[A];if(p>=16){let w=t[A+1&15],M=t[A+14&15];h=(h+((w>>>7|w<<25)^(w>>>18|w<<14)^w>>>3)|0)+(t[A+9&15]+((M>>>17|M<<15)^(M>>>19|M<<13)^M>>>10)|0)|0,t[A]=h}d=((u+It[p+1]|0)+h|0)+(l^s&(a^l))|0,d=d+((s>>>6|s<<26)^(s>>>11|s<<21)^(s>>>25|s<<7))|0,f=((n>>>2|n<<30)^(n>>>13|n<<19)^(n>>>22|n<<10))+(n&r^o&(n^r))|0,u=l,l=a,a=s,s=i+d|0,i=o,o=r,r=n,n=d+f|0}e[0]=n+e[0]|0,e[1]=r+e[1]|0,e[2]=o+e[2]|0,e[3]=i+e[3]|0,e[4]=s+e[4]|0,e[5]=a+e[5]|0,e[6]=l+e[6]|0,e[7]=u+e[7]|0}function mn(e,t,n,r,o,i){i.set(n);for(let a=0;;a+=64){let l=Math.min(64,Math.max(0,t-a)),u=0;for(;u+4<=l;u+=4){let m=a+u;o[u>>>2]=e[m]<<24|e[m+1]<<16|e[m+2]<<8|e[m+3]}for(let m=u>>>2;m<16;m++)o[m]=0;let d=0,f=24;for(;u<l;u++,f-=8)d|=e[a+u]<<f;t>=a&&l<64&&(o[u>>>2]=d|128<<f);let p=t-a<56;if(p&&(o[15]=t*8),kt(i,o),p)break}let s=new Uint8Array(r);for(let a=0;a<r;a+=4)fn(s,a,i[a>>>2]);return s}function gn(e,t,n,r){let o=!Ye,i=o?ve:new Int32Array(16),s=o?pn:new Int32Array(8);o&&(Ye=!0);try{return mn(e,t,n,r,i,s)}finally{for(let a=0;a<16;a++)i[a]=0;for(let a=0;a<8;a++)s[a]=0;o&&(Ye=!1)}}function hn(e,t){let n=e.outputLen;return bt(e,119,(r,o)=>gn(r,o,t,n))}var Je=class extends be{constructor(n,r){super(64,n,8,!1);R(this,"S");let o=new Int32Array(8);o.set(r),this.S=o}get(){return this.S}_cloneInto(n){return(n||(n=new this.constructor)).S.set(this.S),this._cloneIntoMeta(n)}process(n,r){for(let o=0;o<16;o++,r+=4)ve[o]=n.getInt32(r,!1);kt(this.S,ve)}roundClean(){for(let n=0;n<16;n++)ve[n]=0}destroy(){this.destroyed=!0,this.buffer.fill(0);for(let n=0;n<8;n++)this.S[n]=0}},Qe=class extends Je{constructor(){super(32,He)}};var Mt=hn(vt(()=>new Qe,wt(1)),He);function v(e){return xt(Mt(e))}function V(e,t){c(e&&e.length===t.bytes&&v(e)===t.sha256)}var Ge="state.lock";function W(e,t){try{let n=e.decode(t);return c(v(e.encode(n))===v(t)),JSON.parse(n)}catch{throw new D("VERIFY_FAILED")}}function H(e,t){let n=e.storage.read(t);return n?W(e,n):void 0}function Y(e,t,n){let r=`staging/${e.uuid()}`,o=r+"/item",i=e.storage;try{i.write(o,n);let s=v(n);c(v(i.read(o))===s),i.move(o,t),c(v(i.read(t))===s)}finally{i.remove(r)}}function F(e,t,n){Y(e,t,e.encode(JSON.stringify(n)))}function J(e,t){let n=e.storage,r=e.uuid(),o=`staging/${r}`,i=e.encode(JSON.stringify({operationId:r,time:new Date().toISOString()}));function s(){let u=n.read(Ge);return u&&v(u)===v(i)}let a=()=>c(s(),"BUSY"),l=!1;try{return n.write(o+"/lock",i),l=n.copyIfAbsent(o+"/lock",Ge),c(l,"BUSY"),a(),t(a)}finally{l&&s()&&n.remove(Ge),n.remove(o)}}function g(e){return!!e&&typeof e=="object"&&!Array.isArray(e)&&Object.prototype.toString.call(e)==="[object Object]"}function At(e,t=new Set){if(e===null||typeof e=="boolean"||typeof e=="string")return!0;if(typeof e=="number")return Number.isFinite(e);if(!g(e)&&!Array.isArray(e)||t.has(e))return!1;t.add(e);let n=Object.values(e).every(r=>At(r,t));return t.delete(e),n}function we(e){return g(e)&&At(e)}var I=e=>typeof e=="string"&&/^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/.test(e),U=e=>typeof e=="string"&&/^[a-f0-9]{64}$/.test(e),P=e=>typeof e=="string"&&/^[a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12}$/i.test(e),S=e=>Number.isSafeInteger(e)&&Number(e)>0,E=e=>typeof e=="string"&&/^(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)$/.test(e)&&e.split(".").every(t=>Number.isSafeInteger(Number(t))),yn=e=>typeof e=="string"&&e[0]==="v"&&E(e.slice(1));var ee=e=>typeof e=="string"&&/^https:\/\/www\.icloud\.com\/shortcuts\/[0-9a-fA-F]{32}$/.test(e);function L(e,t){c(E(e)&&E(t));let n=e.split(".").map(Number),r=t.split(".").map(Number);return n[0]-r[0]||n[1]-r[1]||n[2]-r[2]}function Ie(e,t){return typeof e=="number"&&Number.isFinite(e)&&e>=t.min&&e<=t.max}function te(e=[],t){return Object.keys(t).length===e.length&&e.every(n=>Ie(t[n.key],n))}function xn(e,t,n){let r=Object.entries(n),o={},i=0;for(let[s,a]of r){let l=r.length===1&&s===e.key?t.initial:s;if(!t.options.includes(l)||!S(a))return;o[l]=a,i+=a}return i>=e.min&&i<=e.max?o:void 0}function Rt(e,t,n){n==="id"&&c(e.input==="none","INVALID_INPUT"),e.input==="text"?c(Object.keys(t).length===1&&typeof t.text=="string"&&t.text.trim(),"INVALID_INPUT"):e.quantityPicker?c(xn(e.inputFields[0],e.quantityPicker,t),"INVALID_INPUT"):c(te(e.inputFields,t),"INVALID_INPUT")}var j=e=>typeof e=="string"&&!!e.trim();function N(e){return new Set(e).size===e.length}function St(e){c(Array.isArray(e));for(let t of e)c(g(t)&&j(t.key)&&/^[A-Za-z][A-Za-z0-9_]*$/.test(t.key)&&j(t.label)&&t.type==="number"&&typeof t.min=="number"&&typeof t.max=="number"&&Number.isFinite(t.min)&&Number.isFinite(t.max)&&t.min<=t.max),t.default!==void 0&&c(Ie(t.default,t));c(N(e.map(t=>t.key)))}function bn(e){if(c(g(e)&&I(e.id)&&j(e.name)&&j(e.description)&&E(e.version)&&S(e.api)&&E(e.minManager)),c(e.input==="none"||e.input==="text"||e.input==="dictionary"),e.textDefault!==void 0&&c(e.input==="text"&&j(e.textDefault)),e.input==="dictionary"?(St(e.inputFields),c(Array.isArray(e.inputFields)&&e.inputFields.length>0)):c(e.inputFields===void 0),e.quantityPicker!==void 0){let t=e.quantityPicker;c(Array.isArray(e.inputFields)&&e.inputFields.length===1&&e.launch===void 0);let n=e.inputFields[0];c(S(n.min)&&S(n.max)&&S(n.default)),c(g(t)&&Array.isArray(t.options)&&j(t.action)),c(t.options.every(I)&&N(t.options)&&!t.options.includes(n.key)),c(j(t.initial)&&t.options.includes(t.initial))}if(e.launch!==void 0&&(c(e.launch==="copy-text"||e.launch==="battery-notification"),e.launch==="copy-text"&&c(e.input==="text"),e.launch==="battery-notification")){c(e.input==="dictionary"&&Array.isArray(e.inputFields)&&e.inputFields.length===1);let t=e.inputFields[0];c(t.key==="batteryPercent"&&t.min===0&&t.max===100)}e.settingsFields!==void 0&&St(e.settingsFields);for(let t of[e.requiredApps,e.permissions,e.networkHosts])c(Array.isArray(t)&&t.every(j)&&N(t))}function Ke(e,t,n="js"){c(g(e)&&E(e.version)&&e.asset===`${t}-${e.version}.${n}`&&S(e.bytes)&&U(e.sha256)&&typeof e.changes=="string")}function Xe(e){bn(e),c(e.id!=="manager"),c(!("devICloudURL"in e)&&(!("iCloudURL"in e)||ee(e.iCloudURL))),Ke(e,e.id)}function ce(e){c(g(e)&&e.schema===1&&S(e.revision)&&yn(e.tag)&&Array.isArray(e.modules));let t=e.manager;Ke(t,"manager"),c(g(t)&&!("id"in t)&&S(t.bootstrapApi)&&Array.isArray(t.moduleApis)&&t.moduleApis.length&&t.moduleApis.every(S)&&N(t.moduleApis));for(let n of e.modules)Xe(n);if(e.devUpdate!==void 0&&(c(e.devUpdate===1&&e.moduleBase===void 0&&e.moduleFeed===void 0),c(e.revision>1&&e.tag==="v0.0.1"&&t.version==="0.0.1"&&t.githubUpdates===1),c(e.modules.every(n=>n.version==="0.0.1"&&n.minManager==="0.0.1"))),e.moduleFeed!==void 0&&(c(e.moduleFeed===1&&e.moduleBase===void 0),c(Array.isArray(e.shortcuts)&&e.shortcuts.some(n=>g(n)&&n.kind==="template"))),c(N(e.modules.map(n=>n.id))&&N([t.asset,...e.modules.map(n=>n.asset)])),e.moduleBase!==void 0&&(c(U(e.moduleBase)&&e.tag==="v0.0.1"&&e.revision>1&&t.version==="0.0.1"),c(e.modules.every(n=>n.version==="0.0.1"&&n.minManager==="0.0.1"))),e.shortcuts!==void 0){c(Array.isArray(e.shortcuts));for(let r of e.shortcuts)c(g(r)&&I(r.id)&&j(r.name)&&j(r.description)),c(r.name===r.name.trim()&&!/[\\/:\x00-\x1f]/.test(r.name)&&r.name.length<=80),c(typeof r.kind=="string"&&["linked","standalone","helper","launcher","template"].includes(r.kind)),c(r.kind==="linked"===e.modules.some(o=>o.id===r.id)),c(r.iCloudURL===void 0||ee(r.iCloudURL)),Ke(r,r.id,"shortcut");c(N(e.shortcuts.map(r=>r.id))&&N(e.shortcuts.map(r=>r.name.normalize("NFC").toLowerCase()))),c(e.shortcuts.filter(r=>r.kind==="helper").length<=1);let n=e.shortcuts.filter(r=>r.kind==="template");if(n.length){c(n.length===1&&!e.shortcuts.some(r=>r.kind==="linked"));for(let r of e.modules)c(r.name===r.name.trim()&&!/[\\/:\x00-\x1f]/.test(r.name)&&r.name.length<=80);c(N([...e.modules,...e.shortcuts].map(r=>r.name.normalize("NFC").toLowerCase())))}}}function Q(e,t){c(e.moduleApis.includes(t.api)&&L(e.version,t.minManager)>=0,"INCOMPATIBLE",`${t.id}\uC5D0 Manager ${t.minManager} \uC774\uC0C1\uACFC \uBAA8\uB4C8 API ${t.api} \uC9C0\uC6D0\uC774 \uD544\uC694\uD569\uB2C8\uB2E4.`)}function Et(e,t,n){c(e.verifySignature(n.registry,n.signature),"VERIFY_FAILED",t+" \uBAA8\uB4C8 \uC124\uBA85\uC758 \uC11C\uBA85\uC744 \uD655\uC778\uD558\uC138\uC694.");let r=W(e,n.registry);return c(g(r)&&r.schema===1&&r.kind==="module"),Xe(r.module),c(r.module.id===t),r.module}function Ze(e,t,n){c(U(n));let r="module-feed/"+n,o=e.storage.read(r+"/module.json"),i=e.storage.read(r+"/module.sig");return c(o&&i&&v(o)===n),Et(e,t,{registry:o,signature:i})}function We(e,t){c(e.moduleFeed===1&&!e.modules.length);let n={...e,modules:t};return ce(n),n}function ke(e,t,n,r){return r?We(t,[Ze(e,n,r)]):t}function Ut(e,t,n){return t.moduleFeed?We(t,Object.entries(n??{}).map(([r,o])=>Ze(e,r,o.sha256))):t}async function et(e,t,n){c(e.source.modules&&!e.moduleBase);let r=await e.source.modules.list(),o=t.moduleIndex??Object.create(null),i=Object.create(null),s=[],a=new Map;for(let u of r.sort((d,f)=>d.id.localeCompare(f.id))){let{id:d,key:f}=u;c(I(d)&&!i[d]&&f.length>0&&f.length<=160);let p=Object.hasOwn(o,d)?o[d]:void 0;if(p?.key===f)try{let h=Ze(e,d,p.sha256);c(h.version===p.version),i[d]=p,s.push(h);continue}catch{}let m=await u.read(),y=Et(e,d,m),A=v(m.registry);p&&c(L(y.version,p.version)>0||y.version===p.version&&A===p.sha256,"VERIFY_FAILED",d+" \uBAA8\uB4C8 \uBC84\uC804\uC774 \uC774\uC804\uBCF4\uB2E4 \uB0AE\uAC70\uB098 \uAC19\uC740 \uBC84\uC804\uC758 \uB0B4\uC6A9\uC774 \uBC14\uB00C\uC5C8\uC2B5\uB2C8\uB2E4.");for(let h of[t.modules[d]?.current,t.modules[d]?.previous])h&&(c(L(y.version,h.version)>=0),y.version===h.version&&c(y.sha256===h.sha256&&(!h.moduleRef||h.moduleRef===A)));i[d]={key:f,sha256:A,version:y.version},a.set(A,m),s.push(y)}return c(Object.keys(o).every(u=>i[u]),"VERIFY_FAILED","\uBC30\uD3EC\uB41C \uBAA8\uB4C8 \uC124\uBA85\uC774 \uB204\uB77D\uB410\uC2B5\uB2C8\uB2E4."),{registry:We(n,s),generation:t.generation,changed:JSON.stringify(o)!==JSON.stringify(i),save(){for(let[u,d]of a){let f="module-feed/"+u;Y(e,f+"/module.json",d.registry),Y(e,f+"/module.sig",d.signature)}return i}}}function G(e,t,n){let r=t.manager;return r.version!==n.version?L(r.version,n.version)>0:!!(e.moduleBase&&e.source.devUpdates&&t.devUpdate&&t.revision>n.revision&&r.sha256!==n.sha256)}function B(e,t,n,r){if(n.version!==r.version)return L(n.version,r.version)>0;if(!(t.devUpdate&&e.source.devUpdates&&e.moduleBase)&&(!t.moduleBase||t.moduleBase!==e.moduleBase)||t.revision<=r.revision)return!1;if(n.sha256!==r.sha256)return!0;try{return JSON.stringify(n)!==JSON.stringify(x(e,r,n.id))}catch{return!1}}function Me(e,t){c(e.verifySignature(t.registry,t.signature),"VERIFY_FAILED","\uBAA9\uB85D\uC758 \uC11C\uBA85\uC744 \uD655\uC778\uD560 \uC218 \uC5C6\uC2B5\uB2C8\uB2E4.");let n=W(e,t.registry);if(ce(n),n.moduleFeed&&c(!e.moduleBase&&n.modules.length===0),n.moduleBase!==void 0||n.devUpdate){c(e.moduleBase&&(n.devUpdate?e.source.devUpdates:e.moduleBase===n.moduleBase),"VERIFY_FAILED","\uD604\uC7AC \uC124\uCE58\uBCF8\uC5D0 \uB9DE\uB294 \uAC1C\uBC1C \uC5C5\uB370\uC774\uD2B8 \uBAA9\uB85D\uC774 \uC544\uB2D9\uB2C8\uB2E4.");let r=e.source.baseRegistry?.(n.tag);c(r&&v(r)===e.moduleBase);let o=W(e,r);ce(o),c(o.tag===n.tag&&o.revision===1&&!o.moduleBase),c((n.devUpdate||JSON.stringify(n.manager)===JSON.stringify(o.manager))&&JSON.stringify(n.shortcuts)===JSON.stringify(o.shortcuts),"VERIFY_FAILED",n.devUpdate?"Apple \uB2E8\uCD95\uC5B4\uAC00 \uB2EC\uB77C \uC774 \uC124\uCE58\uBCF8\uC5D0 \uC801\uC6A9\uD560 \uC218 \uC5C6\uC2B5\uB2C8\uB2E4.":"\uBAA8\uB4C8 \uD30C\uC77C\uB85C Manager\uC640 Apple \uB2E8\uCD95\uC5B4\uB97C \uAD50\uCCB4\uD560 \uC218 \uC5C6\uC2B5\uB2C8\uB2E4.")}else e.moduleBase&&c(v(t.registry)===e.moduleBase);return n}async function Ft(e,t=e.source){let n=await t.readRegistry();return e.verifySignature(n.registry,n.signature)||(n=await t.readRegistry()),{raw:n,data:Me(e,n)}}function Se(e,t,n){let r=`releases/${n}/registry`;Y(e,r+".json",t.registry),Y(e,r+".sig",t.signature)}function _(e,t,n){c(S(t));let r=`releases/${t}/registry`,o=e.storage.read(r+".json"),i=e.storage.read(r+".sig");c(o&&i&&(!n||v(o)===n));let s=Me(e,{registry:o,signature:i});return c(s.revision===t),s}function ne(e,t){let n=e.modules.find(r=>r.id===t);return c(n,"VERIFY_FAILED",`\uBAA9\uB85D\uC5D0 ${t} \uD56D\uBAA9\uC774 \uC5C6\uC2B5\uB2C8\uB2E4.`),n}function K(e,t,n){return ke(e,_(e,n.revision),t,n.moduleRef)}function x(e,t,n){let r=n?K(e,n,t):_(e,t.revision),o=n?ne(r,n):r.manager;return c(o.version===t.version&&o.sha256===t.sha256),o}function Ae(e,t){c(E(e.version)&&P(e.installId)&&(t===void 0||I(t)));let n=`${e.version}/${e.installId}`;return t?`modules/${t}/${n}/index.js`:`manager/${n}/manager.js`}function X(e,t,n){let r=n?x(e,t,n):x(e,t);V(e.storage.read(Ae(t,n)),r)}function Re(e,t,n){X(e,t,n);try{return e.storage.importVerified(Ae(t,n),t.sha256)}catch(r){throw ge("importModule()",r)}}function Pt(e){let t=e.storage.list("releases").filter(n=>/^[1-9]\d*$/.test(n)).map(Number).sort((n,r)=>r-n);for(let n of t)try{return _(e,n),{revision:n,sha256:v(e.storage.read(`releases/${n}/registry.json`))}}catch{}return null}function Lt(e,t){return c(I(e)&&P(t)),`settings/${e}/${t}.json`}function Ee(e,t,n){if(!n)return{};let r=H(e,Lt(t,n));return c(we(r)),r}function z(e,t,n){let r=Ee(e,t.id,n.settingsId);return c(te(t.settingsFields,r),"VERIFY_FAILED","\uC124\uC815\uC744 \uD655\uC778\uD560 \uC218 \uC5C6\uC2B5\uB2C8\uB2E4. \uC124\uC815\uC744 \uB2E4\uC2DC \uC800\uC7A5\uD558\uC138\uC694."),r}function Ue(e,t,n){if(c(te(t.settingsFields,n),"INVALID_INPUT"),!t.settingsFields?.length)return;let r=e.uuid();return F(e,Lt(t.id,r),n),r}var re="state.json",Z="state.previous.json",le="delete.pending.json";function vn(){return{schema:1,generation:0,latestVerified:null,manager:null,modules:Object.create(null),retainedSettings:Object.create(null)}}function Ot(e){return g(e)&&E(e.version)&&S(e.revision)&&U(e.sha256)&&(e.moduleRef===void 0||U(e.moduleRef))&&P(e.installId)&&(e.settingsId===void 0||P(e.settingsId))}function $t(e){return g(e)&&Ot(e.current)&&(e.previous===void 0||Ot(e.previous))}function jt(e){c(g(e)&&e.schema===1&&(e.generation===0||S(e.generation)));let t=e.latestVerified;if(c(t===null||g(t)&&S(t.revision)&&U(t.sha256)),c(e.manager===null||$t(e.manager)),c(!e.manager||t!==null&&S(e.generation)),c(g(e.modules)&&g(e.retainedSettings)),e.moduleIndex!==void 0){c(g(e.moduleIndex));for(let[n,r]of Object.entries(e.moduleIndex))c(I(n)&&g(r)&&U(r.sha256)&&E(r.version)),c(typeof r.key=="string"&&r.key.length<=160)}c(e.manager||Object.keys(e.modules).length===0);for(let[n,r]of Object.entries(e.modules))c(I(n)&&$t(r));for(let[n,r]of Object.entries(e.retainedSettings))c(I(n)&&P(r));if(e.shortcuts!==void 0){c(g(e.shortcuts));for(let[n,r]of Object.entries(e.shortcuts)){c(I(n)&&g(r)),c(r.found===void 0||typeof r.found=="boolean");for(let o of[r.current,r.previous,r.pending])o!==void 0&&(c(g(o)&&U(o.sha256)&&E(o.version)&&S(o.revision)),c(o.moduleRef===void 0||U(o.moduleRef)))}}}function de(e,t){try{let n=H(e,t);return jt(n),n.moduleIndex&&(n.moduleIndex=Object.assign(Object.create(null),n.moduleIndex)),n.modules=Object.assign(Object.create(null),n.modules),n.retainedSettings=Object.assign(Object.create(null),n.retainedSettings),n.shortcuts&&(n.shortcuts=Object.assign(Object.create(null),n.shortcuts)),n}catch{return}}function wn(e){let t=H(e,le);if(t!==void 0)return c(g(t)&&I(t.id)&&P(t.installId)&&S(t.generation)&&typeof t.deleteSettings=="boolean"&&typeof t.deleteSecrets=="boolean"),{id:t.id,installId:t.installId,generation:t.generation,deleteSettings:t.deleteSettings,deleteSecrets:t.deleteSecrets}}function In(e,t){let n=de(e,re);if(n)return n;let r=de(e,Z);if(!r)return c(!t&&!e.storage.read(re)&&!e.storage.read(Z)&&!e.storage.list("manager").length&&!e.storage.list("modules").length),vn();r.manager&&X(e,r.manager.current);for(let[i,s]of Object.entries(r.modules))t?.id!==i&&(X(e,s.current,i),z(e,x(e,s.current,i),s.current));let o=Pt(e);return o&&o.revision>(r.latestVerified?.revision??0)&&(r.latestVerified=o),r}function Dt(e,t,n,r){let{id:o,installId:i,generation:s,deleteSettings:a,deleteSecrets:l}=n,u=t.modules[o]?.current;u&&(c(t.generation===s&&u.installId===i),!a&&u.settingsId?t.retainedSettings[o]=u.settingsId:delete t.retainedSettings[o],delete t.modules[o],t.generation++),c(t.generation===s+1&&!t.modules[o]),r(),F(e,re,t),F(e,Z,t),r(),e.storage.remove(`modules/${o}`),a&&e.storage.remove(`settings/${o}`),l&&e.apiKey(o).remove(),e.storage.remove(le)}function b(e,t,n=!1){return J(e,r=>{let o=wn(e),i=In(e,o);if(o)if(n)Dt(e,i,o,r);else{let d=i.modules[o.id]?.current;c(d?d.installId===o.installId&&i.generation===o.generation:i.generation===o.generation+1),delete i.modules[o.id]}if("loadedManager"in e){let d=e.loadedManager;c(i.manager?.current.installId===d.installId,"BUSY")}let s=JSON.stringify(i),a=i.generation,l=!1,u=d=>{r(),c(!l&&d===a&&!e.storage.read(le),"BUSY")};return t({state:i,expect:u,commit(d=!1){u(a),c((de(e,re)??de(e,Z))?.generation===a||a===0,"BUSY"),l=!0;let f=JSON.parse(s);i.generation=a+1,jt(i),f.manager&&!d&&F(e,Z,f),r(),F(e,re,i),(d||!f.manager)&&F(e,Z,i)},remove(d,f,p){u(a);let m=i.modules[d]?.current;c(m,"NOT_INSTALLED"),l=!0;let y={id:d,installId:m.installId,generation:a,deleteSettings:f,deleteSecrets:p};F(e,le,y),Dt(e,i,y,r)}})})}function k(e){return b(e,t=>t.state)}function Ct(e){J(e,t=>{c(!e.storage.read(le),"BUSY");let n=new Set;for(let o of[re,Z]){let i=de(e,o);c(i);for(let s of[i.manager,...Object.values(i.modules)])for(let a of[s?.current,s?.previous])a&&(n.add(a.installId),a.moduleRef&&n.add(a.moduleRef),n.add(String(a.revision)),"settingsId"in a&&typeof a.settingsId=="string"&&n.add(a.settingsId));i.latestVerified&&n.add(String(i.latestVerified.revision));for(let s of Object.values(i.moduleIndex??{}))n.add(s.sha256);for(let s of Object.values(i.shortcuts??{}))for(let a of[s.current,s.previous,s.pending])a&&n.add(String(a.revision)),a?.moduleRef&&n.add(a.moduleRef);for(let s of Object.values(i.retainedSettings))n.add(s)}t();let r=e.storage;for(let o of["manager",...r.list("modules").filter(I).map(i=>"modules/"+i)])for(let i of r.list(o).filter(E))for(let s of r.list(o+"/"+i).filter(P))n.has(s)||r.remove(`${o}/${i}/${s}`);for(let o of r.list("settings").filter(I))for(let i of r.list("settings/"+o)){let s=i.replace(/\.json$/,"");P(s)&&!n.has(s)&&r.remove(`settings/${o}/${i}`)}for(let o of r.list("releases"))/^[1-9]\d*$/.test(o)&&!n.has(o)&&r.remove("releases/"+o);for(let o of r.list("module-feed"))U(o)&&!n.has(o)&&r.remove("module-feed/"+o)})}var tt="logs/runs.json";function Nt(e){let t=H(e,tt);return Array.isArray(t)?t.filter(n=>g(n)&&I(n.id)&&typeof n.ok=="boolean"&&typeof n.time=="string"&&(n.version===void 0||E(n.version))).slice(-50):[]}function _t(e,t){try{J(e,()=>F(e,tt,[...Nt(e).slice(-49),t]))}catch{}}function Tt(e){return J(e,()=>Nt(e).reverse())}function qt(e){J(e,()=>e.storage.remove(tt))}async function Fe(e,t,n,r){let{id:o,input:i,source:s}=e,a,l,u=!1;try{let{run:d,settings:f}=b(t,y=>{let A=y.state;n!==void 0&&y.expect(n);let h=A.modules[o]?.current;c(h,"NOT_INSTALLED"),a=h.version;let w=x(t,h,o);c(A.manager,"SETUP_REQUIRED");let M=x(t,A.manager.current);c(M.bootstrapApi===t.bootstrapApi,"INCOMPATIBLE"),Q(M,w),Rt(w,i,s);let pe=z(t,w,h),ie=Re(t,h,o);return c(g(ie)&&typeof ie.run=="function"),{run:ie.run,settings:pe}});u=!0;let p={settings:f,apiKey:t.apiKey(o)};r&&(p.setImage=r);let m=await d(i,p);c(we(m),"RUN_FAILED"),l={ok:!0,id:o,version:a,data:m}}catch(d){l=u?he("RUN_FAILED",o):d instanceof D?he(d.code,o,d.message):he("VERIFY_FAILED",o)}return _t(t,{time:new Date().toISOString(),id:o,version:a,ok:l.ok,...l.ok?{}:{code:l.error.code}}),l}async function ue(e,t,n,r){let o,i=await Fe({kind:"run",source:"dictionary",id:t,input:n},e,r,l=>{o=l});if(!i.ok)return i;let{data:s}=i,a=typeof s.text=="string"?s.text:typeof s.message=="string"?s.message:JSON.stringify(s,null,2);return{ok:!0,data:s,message:a,image:o}}function C(e){let t=e?.shortcuts??[],n=t.find(r=>r.kind==="template");return!n||!e?t:[...e.modules.map(({id:r,name:o,description:i,iCloudURL:s})=>({...n,id:r,name:o,description:i,iCloudURL:s??n.iCloudURL,preconfigured:!!s,kind:"linked"})),...t.filter(r=>r.kind!=="template")]}function T(e){return e.kind==="linked"&&e.asset!==e.id+"-"+e.version+".shortcut"}function $(e,t){let n=t.latestVerified;return n?Ut(e,_(e,n.revision,n.sha256),t.moduleIndex):void 0}function nt(e,t,n){let{latestVerified:r,manager:o,modules:i}=e;r&&c(t.revision>r.revision||t.revision===r.revision&&n===r.sha256,"VERIFY_FAILED","\uC774\uC804 \uBAA9\uB85D\uC774\uAC70\uB098 \uAC19\uC740 \uBC30\uD3EC \uBC88\uD638\uB85C \uB0B4\uC6A9\uC774 \uB2EC\uB77C\uC84C\uC2B5\uB2C8\uB2E4.");for(let[s,a]of[[t.manager,o],...t.modules.map(l=>[l,i[l.id]])])for(let l of[a?.current,a?.previous])l?.version===s.version&&!t.devUpdate&&!(t.moduleBase&&"id"in s)&&c(l.sha256===s.sha256,"VERIFY_FAILED","\uAC19\uC740 \uBC84\uC804\uC73C\uB85C \uB2E4\uB978 \uD30C\uC77C\uC774 \uBC30\uD3EC\uB418\uC5C8\uC2B5\uB2C8\uB2E4.");for(let s of C(t)){let a=e.shortcuts?.[s.id];for(let l of[a?.current,a?.previous,a?.pending])l?.version===s.version&&c(l.sha256===s.sha256,"VERIFY_FAILED","\uAC19\uC740 \uBC84\uC804\uC73C\uB85C \uB2E4\uB978 \uB2E8\uCD95\uC5B4\uAC00 \uBC30\uD3EC\uB418\uC5C8\uC2B5\uB2C8\uB2E4.")}}async function Vt(e){let t=k(e),n=t.latestVerified;if(!n||!e.source.modules)return O(e);let r=_(e,n.revision,n.sha256);if(!r.moduleFeed)return O(e);let o=await et(e,t,r);return b(e,i=>(i.expect(o.generation),i.state.moduleIndex=o.save(),o.changed&&i.commit(),o.registry))}async function O(e,t=!1){let n=t&&e.source.devUpdates,{raw:r,data:o}=await Ft(e,n||e.source);n&&c(o.devUpdate===1);let i=o.moduleFeed?await et(e,k(e),o):void 0,s=i?.registry??o,a=v(r.registry);return b(e,l=>{i&&l.expect(i.generation),nt(l.state,s,a),i&&(l.state.moduleIndex=i.save());let u=l.state.latestVerified,d=u?.revision!==s.revision;if(u?.revision===s.revision)try{if(_(e,u.revision,u.sha256),!i?.changed)return s}catch{d=!0}return l.expect(l.state.generation),d&&Se(e,r,s.revision),l.state.latestVerified={revision:s.revision,sha256:a},l.commit(),s})}function oe(e,t,n){if("id"in n)c(t.manager,"SETUP_REQUIRED"),Q(x(e,t.manager.current),n);else{c(n.bootstrapApi===e.bootstrapApi,"INCOMPATIBLE",`\uC2DC\uC791 \uCF54\uB4DC API ${n.bootstrapApi}\uC774 \uD544\uC694\uD569\uB2C8\uB2E4. Scriptable\uC758 Cutz \uC2DC\uC791 \uCF54\uB4DC\uB97C \uAD50\uCCB4\uD558\uC138\uC694.`);for(let[r,o]of Object.entries(t.modules))Q(n,x(e,o.current,r))}}function ot(e,t,n){let r=Re(e,t,n),o=n?"run":"main";c(g(r),"VERIFY_FAILED","importModule()\uC774 \uAC1D\uCCB4\uB97C \uBC18\uD658\uD558\uC9C0 \uC54A\uC558\uC2B5\uB2C8\uB2E4."),c(typeof r[o]=="function","VERIFY_FAILED",`module.exports.${o} \uD568\uC218\uAC00 \uC5C6\uC2B5\uB2C8\uB2E4.`),n&&z(e,x(e,t,n),t)}function rt(e,t,n){try{return ot(e,t,n),!0}catch{return!1}}function Pe(e,t,n){let r="id"in n?t.modules[n.id]?.current:t.manager?.current,o=[e.origin,`\uD604\uC7AC \uBC84\uC804  ${r?.version??"\uBBF8\uC124\uCE58"}`,`\uC124\uCE58 \uBC84\uC804  ${n.version}`,n.changes];if(r&&n.version===r.version&&n.sha256!==r.sha256&&o.splice(3,0,`\uD30C\uC77C  ${r.sha256.slice(0,8)} / ${n.sha256.slice(0,8)}`),"id"in n){let i;if(r)try{i=x(e,r,n.id)}catch{}o.push(n.description);for(let[s,a]of[["requiredApps","\uD544\uC694\uD55C \uC571"],["permissions","\uAD8C\uD55C"],["networkHosts","\uD1B5\uC2E0 \uB300\uC0C1"]]){let l=n[s];o.push(`${a}  ${l.join(", ")||"\uC5C6\uC74C"}`);let u=l.filter(d=>!i?.[s].includes(d));r&&u.length&&o.push(`\uC0C8 ${a}  ${u.join(", ")}`)}o.push(`Manager ${n.minManager} \uC774\uC0C1 \xB7 \uBAA8\uB4C8 API ${n.api}`)}return o.join(`
`)}function kn(e,t,n){let{transition:r,registry:o,id:i,repair:s}=n,a=t.latestVerified;if(c(a),r){c(!i&&!s&&t.manager&&!x(e,t.manager.current).githubUpdates);let u=Me(e,r);return c(u.devUpdate&&u.revision===o.revision),nt(t,u,v(r.registry)),u}let l=i?t.modules[i]:t.manager;return c(o.revision===a.revision||s&&l?.current.revision===o.revision),_(e,o.revision,o.revision===a.revision?a.sha256:void 0)}function Bt(e,t,n){let{registry:r,id:o,repair:i}=n,s=o?t.modules[o]:t.manager,a=kn(e,t,n),l=o?ne(r,o):r.manager,u=i&&s?.current.version===l.version&&s.current.revision===r.revision,d;o&&a.moduleFeed&&(d=u?s?.current.moduleRef:t.moduleIndex?.[o]?.sha256);let f=o?ke(e,a,o,d):a,p=o?ne(f,o):f.manager;c(f.tag===r.tag&&JSON.stringify(l)===JSON.stringify(p)),oe(e,t,p);let m=s&&("id"in p?B(e,f,p,s.current):G(e,f,s.current)),y=s?.current.version===p.version&&!m;return s&&c(y?i&&s.current.sha256===p.sha256:m||L(p.version,s.current.version)>0,"INCOMPATIBLE","\uAC19\uC740 \uBC84\uC804\uC740 \uBCF5\uAD6C\uC5D0\uC11C \uC7AC\uC124\uCE58\uD560 \uC218 \uC788\uC2B5\uB2C8\uB2E4. \uC774\uC804 \uBC84\uC804\uC740 \uBCF5\uC6D0\uC744 \uC774\uC6A9\uD558\uC138\uC694."),{trusted:f,target:p,same:y,old:s,moduleRef:d}}async function Le(e,t){let{id:n,generation:r}=t,o="\uC2B9\uC778\uD55C \uBAA9\uB85D \uD655\uC778",i;try{let{trusted:s,target:a,moduleRef:l}=b(e,f=>(f.expect(r),Bt(e,f.state,t)));o="\uBC30\uD3EC \uD30C\uC77C \uC77D\uAE30";let u;s.devUpdate?u=await e.source.devUpdates?.readAsset(s.tag,a):l?u=await e.source.modules?.readAsset(a.asset):u=await e.source.readAsset(s.tag,a.asset,a.sha256),o="\uBC30\uD3EC \uD30C\uC77C \uAC80\uC99D",V(u,a),o="\uC784\uC2DC \uD30C\uC77C \uC800\uC7A5",i=`staging/${e.uuid()}`;let d=i+"/asset";e.storage.write(d,u),o="\uC784\uC2DC \uD30C\uC77C \uAC80\uC99D",V(e.storage.read(d),a),o="\uC124\uCE58 \uC0C1\uD0DC \uC7AC\uD655\uC778",b(e,f=>{f.expect(r);let p=f.state,{trusted:m,target:y,same:A,old:h}=Bt(e,p,t);c(s.tag===m.tag&&a.sha256===y.sha256),o="\uC124\uCE58 \uACBD\uB85C \uC0DD\uC131";let w={version:a.version,revision:m.revision,installId:e.uuid(),sha256:a.sha256,...l?{moduleRef:l}:{}},M=Ae(w,n);if(c(!e.storage.read(M),"VERIFY_FAILED","\uC124\uCE58 \uACBD\uB85C\uC5D0 \uD30C\uC77C\uC774 \uC774\uBBF8 \uC788\uC2B5\uB2C8\uB2E4."),o="\uC2E4\uD589 \uD30C\uC77C \uC774\uB3D9",e.storage.move(d,M),o="\uC774\uB3D9\uD55C \uD30C\uC77C \uAC80\uC99D",V(e.storage.read(M),y),t.transition&&(Se(e,t.transition,m.revision),p.latestVerified={revision:m.revision,sha256:v(t.transition.registry)}),"id"in y){o="\uBAA8\uB4C8 \uC124\uC815 \uC800\uC7A5";let pt=A&&h?.current&&"settingsId"in h.current?h.current.settingsId:void 0;typeof pt=="string"?w.settingsId=pt:w.settingsId=Ue(e,y,t.settings??{})}o="\uC2E4\uD589 \uD30C\uC77C \uBD88\uB7EC\uC624\uAE30",ot(e,w,n),o="\uC774\uC804 \uBC84\uC804 \uD655\uC778";let pe=h&&!A&&rt(e,h.current,n),ie=pe?h.current:h?.previous&&rt(e,h.previous,n)?h.previous:void 0,ft={current:w,previous:ie};n?(p.modules[n]=ft,delete p.retainedSettings[n]):p.manager=ft,o="\uC124\uCE58 \uC0C1\uD0DC \uC800\uC7A5",f.commit(!!(h&&!pe)),o="\uC7A0\uAE08 \uD574\uC81C"})}catch(s){throw ge(`${n??"Manager"} \xB7 ${t.registry.tag} \xB7 ${o}`,s)}finally{i&&e.storage.remove(i)}}function zt(e,t,n){b(e,r=>{r.expect(t);let o=r.state,i=n?o.modules[n]:o.manager,s=i?.previous;c(i&&s,"VERIFY_FAILED","\uBCF5\uC6D0\uD560 \uC9C1\uC804 \uBC84\uC804\uC774 \uC5C6\uC2B5\uB2C8\uB2E4.");let a=n?x(e,s,n):x(e,s);oe(e,o,a),ot(e,s,n);let l=rt(e,i.current,n)?i.current:void 0;n?o.modules[n]={current:s,previous:l}:o.manager={current:s,previous:l},r.commit(!l)})}async function fe(e,t,n=[],r={}){let o={};for(let i of n){let s=r[i.key],a=await e.ui.number(t,i,Ie(s,i)?s:i.default);if(a===void 0)return;o[i.key]=a}return o}async function Mn(e,{title:t,field:n,picker:r}){let o=new Map([[r.initial,n.default]]);for(;;){let i=Array.from(o.values()).reduce((m,y)=>m+y,0),s=r.options.map(m=>m+" \xB7 "+(o.get(m)??0)+"\uAC1C"),a=i>=n.min;a&&s.unshift(r.action);let l=await e.choose(t,`${n.label}  ${i} / ${n.max}`,s);if(l<0)return;if(a&&l===0)return{input:Object.fromEntries(o),show:(m,y)=>e.show(m,y)};let u=r.options[l-Number(a)],d=o.get(u)??0,f=n.max-i+d;if(!f){await e.show(t,"\uB2E4\uB978 \uC885\uB958\uC758 \uAC1C\uC218\uB97C \uBA3C\uC800 \uC904\uC774\uC138\uC694.");continue}let p=await e.number(t,{...n,label:u,min:0,max:f},d);if(p===void 0)return;if(!Number.isInteger(p)){await e.show(t,"\uAC1C\uC218\uB294 \uC815\uC218\uB85C \uC785\uB825\uD558\uC138\uC694.");continue}p?o.set(u,p):o.delete(u)}}async function Ht(e,t,n){let r={title:t.name,field:t.inputFields[0],picker:t.quantityPicker},o=e.ui.quantities?await e.ui.quantities(r):await Mn(e.ui,r);if(!o)return;let i=await ue(e,t.id,o.input,n);if(!i.ok)return o.show(t.name,i.error.message);await o.show(t.name,i.message,i.image)}async function q(e,t,n,r,o=!1){let{id:i,name:s,settingsFields:a}=r;oe(e,t,r);let l=t.modules[i]?.current,u=l?.version===r.version&&!B(e,n,r,l),d=u?"\uC7AC\uC124\uCE58":l?"\uC5C5\uB370\uC774\uD2B8":"\uC124\uCE58";if(!await e.ui.confirm(s,Pe(e,t,r),d))return;let f=l?.settingsId??t.retainedSettings[i],p={};if(f){try{p=Ee(e,i,f)}catch{}if(!l&&te(a,p)){let m=await e.ui.choose(s,"\uAE30\uAE30\uC5D0 \uBCF4\uAD00\uD55C \uC124\uC815\uC774 \uC788\uC2B5\uB2C8\uB2E4.",["\uAE30\uC874 \uC124\uC815 \uC0AC\uC6A9","\uC0C8 \uC124\uC815 \uC785\uB825"]);if(m<0)return;m!==0&&(p={})}}if(!u&&a?.length){let m=await fe(e,s,a,p);if(!m)return;p=m}if(await Le(e,{registry:n,id:i,generation:t.generation,settings:p,repair:o}),!l&&e.shortcuts&&ee(r.iCloudURL)){await e.ui.choose("\uBAA8\uB4C8 \uC124\uCE58 \uC644\uB8CC",`${s} \xB7 ${r.version}
\uB2E8\uCD95\uC5B4 \uC571\uC5D0 \uC544\uC9C1 \uCD94\uAC00\uD558\uC9C0 \uC54A\uC558\uB2E4\uBA74 iCloud \uB9C1\uD06C\uB97C \uC5EC\uC138\uC694.`,["\uD655\uC778","\uB2E8\uCD95\uC5B4 \uCD94\uAC00 \uD654\uBA74 \uC5F4\uAE30"])===1&&e.shortcuts.open(r.iCloudURL);return}await e.ui.show(`${d} \uC644\uB8CC`,`${s} \xB7 ${r.version}`)}async function Yt(e){let t=k(e),n;try{n=$(e,t)}catch{}for(;;){let r=n?.modules.filter(i=>!t.modules[i.id])??[],o=await e.ui.choose("Cutz Manager",n?r.length?"":"\uC124\uCE58 \uAC00\uB2A5\uD55C \uBAA8\uB4C8\uC774 \uC5C6\uC2B5\uB2C8\uB2E4.":"\uBAA9\uB85D\uC744 \uC0C8\uB85C\uACE0\uCE68\uD558\uC138\uC694.",["\uBAA9\uB85D \uC0C8\uB85C\uACE0\uCE68",...r.map(i=>`${i.name} \xB7 ${i.version}`)]);if(o<0)return;if(o===0){n=await O(e),t=k(e);continue}n&&await q(e,t,n,r[o-1]);return}}async function Oe(e,t,n){let r=t.modules[n.id].current,o={};try{o=Ee(e,n.id,r.settingsId)}catch{}let i=await fe(e,n.name,n.settingsFields,o);!i||!await e.ui.confirm("\uC124\uC815 \uC800\uC7A5",n.name,"\uC800\uC7A5")||b(e,s=>{s.expect(t.generation);let a=s.state.modules[n.id].current,l=x(e,a,n.id);a.settingsId=Ue(e,l,i),s.commit()})}async function $e(e,t,n){c(t.modules[n],"NOT_INSTALLED");let r=await e.ui.choose("\uC124\uC815 \uCC98\uB9AC",n,["\uC124\uC815 \uC720\uC9C0","\uC124\uC815 \uC0AD\uC81C"]);if(r<0)return;let o=await e.ui.choose("\uBE44\uBC00 \uAC12 \uCC98\uB9AC",n,["\uBE44\uBC00 \uAC12 \uC720\uC9C0","\uBE44\uBC00 \uAC12 \uC0AD\uC81C"]);if(o<0)return;let i=[n,r?"\uC124\uC815 \uC0AD\uC81C":"\uC124\uC815 \uC720\uC9C0",o?"\uBE44\uBC00 \uAC12 \uC0AD\uC81C":"\uBE44\uBC00 \uAC12 \uC720\uC9C0"].join(`
`);await e.ui.confirm("\uC790\uB3D9\uD654 \uC0AD\uC81C",i,"\uC0AD\uC81C",!0)&&(b(e,s=>{s.expect(t.generation),s.remove(n,!!r,!!o)}),await e.ui.show("\uC0AD\uC81C \uC644\uB8CC","\uB2E8\uCD95\uC5B4 \uC571\uC758 \uC790\uB3D9\uD654 \uD0ED\uC5D0\uC11C \uC774 \uBAA8\uB4C8\uC744 \uD638\uCD9C\uD558\uB294 \uAC1C\uC778\uC6A9 \uC790\uB3D9\uD654\uB3C4 \uC815\uB9AC\uD558\uC138\uC694."))}var De="Cutz Manager";async function it(e,t,n,r){let o=await e.choose(t,n,r.map(([s])=>s)),i=r[o];if(i)return{action:i[1],id:i[2]??""}}function Sn(e){let t=[],n=(e.current||e.found)&&e.found!==!1;if(e.kind!=="module"){e.pending&&t.push(["\uCD94\uAC00 \uD655\uC778","confirm"]),n&&e.kind==="helper"&&t.push(["\uC774\uB984 \uD655\uC778","sync"]),n&&e.kind==="linked"&&!e.linked&&t.push(["\uC5F0\uACB0","module"]),n&&(e.kind==="standalone"||e.kind==="linked"&&e.linked)&&t.push(["\uB2E8\uCD95\uC5B4 \uC2E4\uD589","run"]);let r=e.preconfigured?"\uB2E8\uCD95\uC5B4 \uCD94\uAC00 \uD654\uBA74 \uC5F4\uAE30":"\uB2E4\uC2DC \uBC1B\uAE30";t.push([e.fileUpdate?"\uAC31\uC2E0":n||e.pending?r:"\uBC1B\uAE30","get"]),e.template&&!e.preconfigured&&t.push(["\uBAA8\uB4C8 ID \uBCF5\uC0AC \xB7 "+e.id,"copyID"]),!e.pending&&(!e.current||!n||e.fileUpdate)&&t.push(["\uCD94\uAC00\uB428","confirm"]),e.pending&&t.push(["\uCD94\uAC00 \uB300\uAE30 \uCDE8\uC18C","cancelPending"]),t.push(["\uB2E8\uCD95\uC5B4 \uC571\uC5D0\uC11C \uD3B8\uC9D1","edit"]),e.previous&&t.push(["\uC774\uC804 \uD30C\uC77C \uBC1B\uAE30","previous"]),(e.found!=null||e.current)&&t.push(["\uCD94\uAC00 \uC0C1\uD0DC \uCD08\uAE30\uD654","forget"])}return e.available&&!e.linked&&!e.template&&!(n&&e.kind==="linked")&&t.push(["\uBAA8\uB4C8\uB9CC \uC124\uCE58","module"]),e.linked&&(e.moduleUpdate&&t.push(["\uBAA8\uB4C8 \uC5C5\uB370\uC774\uD2B8","module"]),t.push(["Manager\uC5D0\uC11C \uC2E4\uD589","manual"]),e.settings&&t.push(["\uC124\uC815 \uBCC0\uACBD","settings"]),e.restore&&t.push(["\uC774\uC804 \uBC84\uC804 \uBCF5\uC6D0","restore"]),t.push(["\uC7AC\uC124\uCE58","reinstall"],["\uBAA8\uB4C8 \uC0AD\uC81C","remove"])),t}async function Jt(e,t){let n=Sn(t);if(!n.length){await e.show(String(t.name),"\uC5C5\uB370\uC774\uD2B8\uC5D0\uC11C \uC0C8\uB85C\uACE0\uCE68\uD558\uC138\uC694.");return}let r=await it(e,String(t.name),String(t.description),n);return r?{action:r.action,id:t.id}:void 0}async function Qt(e,t,n=!1){c(g(t)&&Array.isArray(t.items));let r=a=>a.kind==="helper"||a.kind==="launcher",o=t.items.filter(g).filter(a=>r(a)===n);if(n){let a=o.map(l=>[String(l.name),"detail",String(l.id)]);for(t.moduleImport&&a.push(["\uAC1C\uBC1C \uBAA8\uB4C8 \uAC00\uC838\uC624\uAE30","importModules"]),t.dev&&a.push(["\uAC1C\uBC1C \uD30C\uC77C \uAC00\uC838\uC624\uAE30","import"]);a.length;){let l=await it(e,"\uAD00\uB9AC \uB3C4\uAD6C","",a);if(l?.action!=="detail")return l??null;let u=o.find(f=>f.id===l.id);c(u);let d=await Jt(e,u);if(d)return d}return null}let i=o.filter(a=>a.current||a.pending||a.found||a.linked),s=["\uB458\uB7EC\uBCF4\uAE30","\uB0B4 \uB2E8\uCD95\uC5B4","\uC5C5\uB370\uC774\uD2B8","\uC124\uC815"];for(;;){let a=await e.choose(De,"",s);if(a<0)return null;if(a===2||a===3){let d=[];if(a===2){t.githubUpdates&&d.push(["GitHub \uC5C5\uB370\uC774\uD2B8 \uD655\uC778","updates"]),t.moduleFeed&&d.push(["\uBAA8\uB4C8 \uC0C8\uB85C\uACE0\uCE68","refreshModules"]),t.update&&d.push(["Manager \uC5C5\uB370\uC774\uD2B8","managerUpdate"]);for(let p of o)p.fileUpdate&&d.push([p.name+" \uB2E8\uCD95\uC5B4 \uAC31\uC2E0","get",String(p.id)]),p.moduleUpdate&&d.push([p.name+" \uBAA8\uB4C8 \uC5C5\uB370\uC774\uD2B8","module",String(p.id)]);d.push(["\uC0C8\uB85C\uACE0\uCE68","refresh"])}else d.push(["\uC124\uCE58 \uC0C1\uD0DC \uC810\uAC80","inspect"],["Manager \uBCF5\uAD6C","recover"]);let f=await it(e,De,"",d);if(f)return f;continue}let l=a===1?i:o,u=t.unavailable?"\uC5C5\uB370\uC774\uD2B8\uC5D0\uC11C \uC0C8\uB85C\uACE0\uCE68\uD558\uC138\uC694.":"";if(!l.length){await e.show(De,u||(a===0?"\uB4F1\uB85D\uB41C \uBAA8\uB4C8\uC774 \uC5C6\uC2B5\uB2C8\uB2E4.":"\uCD94\uAC00\uD55C \uB2E8\uCD95\uC5B4\uAC00 \uC5C6\uC2B5\uB2C8\uB2E4."));continue}for(;;){let d=l.map(m=>String(m.name)+(m.pending?" \xB7 \uCD94\uAC00 \uB300\uAE30":m.linked?" \xB7 \uC124\uCE58\uB428":"")),f=l[await e.choose(De,u,d)];if(!f)break;let p=await Jt(e,f);if(p)return p}}}async function je(e,t,n){let r=t.modules[n].previous;c(r),await e.ui.confirm("\uC790\uB3D9\uD654 \uBCF5\uC6D0",`${n} \xB7 ${r.version} \uBC84\uC804\uACFC \uD574\uB2F9 \uC124\uC815\uC744 \uBCF5\uC6D0\uD560\uAE4C\uC694?`,"\uBCF5\uC6D0")&&(zt(e,t.generation,n),await e.ui.show("\uBCF5\uC6D0 \uC644\uB8CC",`${n} \xB7 ${r.version}`))}async function Ce(e,t,n){let r=t.modules[n].current,o=await e.ui.choose("\uC790\uB3D9\uD654 \uC7AC\uC124\uCE58",n,["\uAC19\uC740 \uBC84\uC804 \uC7AC\uC124\uCE58","\uCD5C\uC2E0 \uBC30\uD3EC\uBCF8\uC5D0\uC11C \uC124\uCE58"]);if(o<0)return;let i=o===0?K(e,n,r):await O(e),s=k(e);c(s.modules[n]?.current.installId===r.installId,"BUSY"),await q(e,s,i,ne(i,n),!0)}function st(e,t,n,r){let o=r?K(e,n,r):$(e,t),i=C(o).find(a=>a.id===n);c(o&&i,"VERIFY_FAILED","\uC11C\uBA85\uB41C \uBAA9\uB85D\uC5D0\uC11C \uB2E8\uCD95\uC5B4\uB97C \uCC3E\uC744 \uC218 \uC5C6\uC2B5\uB2C8\uB2E4."),r&&c(i.sha256===r.sha256&&i.version===r.version);let s=r?r.moduleRef:o.moduleFeed?t.moduleIndex?.[n]?.sha256:void 0;return{file:i,registry:o,moduleRef:s}}function Gt(e,t,n){return{version:e.version,revision:t.revision,sha256:e.sha256,...n?{moduleRef:n}:{}}}function Ne(e,t){let n=e.shortcuts??(e.shortcuts=Object.create(null));return n[t]??(n[t]={})}async function _e(e,t,n,r=!1){let o=e.shortcuts;c(o);let{registry:i,file:s,moduleRef:a}=b(e,f=>{f.expect(t);let p=r?f.state.shortcuts?.[n]?.previous:void 0;return c(!r||p),st(e,f.state,n,p)}),l=s.iCloudURL,u=T(s)&&!s.preconfigured,d=l?"iCloud\uC5D0\uC11C \uB2E8\uCD95\uC5B4 \uB3D9\uC791\uC744 \uAC80\uD1A0\uD558\uACE0 \uCD94\uAC00\uD558\uC138\uC694.":"\uD30C\uC77C \uC571\uC5D0 \uC800\uC7A5\uD558\uACE0 \uC800\uC7A5\uD55C .shortcut \uD30C\uC77C\uC744 \uD0ED\uD574 \uB2E8\uCD95\uC5B4 \uCD94\uAC00\uB97C \uB204\uB974\uC138\uC694.";if(!s.preconfigured){let f=u?`${d}

\uAC00\uC838\uC624\uAE30 \uC9C8\uBB38\uC5D0 \uBCF5\uC0AC\uD55C ID \u2018${n}\u2019\uB97C \uBD99\uC5EC\uB123\uC73C\uC138\uC694. \uC774\uB984\uC740 \u2018${s.name}\u2019\uC73C\uB85C \uC9C0\uC815\uD558\uC138\uC694. \uB2E4\uB978 \uBAA8\uB4C8\uC744 \uB36E\uC5B4\uC4F0\uC9C0 \uB9C8\uC138\uC694.`:d,p=s.name+" \xB7 "+s.version,m=l?"iCloud \uC5F4\uAE30":"\uD30C\uC77C \uC800\uC7A5";if(!await e.ui.confirm(p,s.changes+`

`+f,u?m+" \xB7 ID \uBCF5\uC0AC":m))return}if(b(e,f=>f.expect(t)),l)c(ee(l)),u&&o.copyModuleID(n),o.open(l);else{let f=await e.source.readAsset(i.tag,s.asset);if(V(f,s),b(e,p=>p.expect(t)),!await o.save(s.name+".shortcut",f))return;u&&o.copyModuleID(n)}b(e,f=>{f.expect(t),Ne(f.state,n).pending=Gt(s,i,a),f.commit()}),l||await e.ui.show("\uD30C\uC77C \uC800\uC7A5 \uC644\uB8CC",(u?`\u2460 \uD30C\uC77C \uC571\uC5D0\uC11C \u2018${s.name}.shortcut\u2019\uC744 \uC5EC\uC138\uC694.
\u2461 \uAC00\uC838\uC624\uAE30 \uC9C8\uBB38\uC5D0 ${n}\uB97C \uBD99\uC5EC\uB123\uC73C\uC138\uC694.
\u2462 \u2018${s.name}\u2019 \uC774\uB984\uC73C\uB85C \uCD94\uAC00\uD558\uC138\uC694.`:d)+`
\uCD94\uAC00 \uD6C4 \uC5EC\uAE30\uC11C \u2018\uCD94\uAC00 \uD655\uC778\u2019\uC744 \uB204\uB974\uC138\uC694.`)}async function Kt(e,t,n){let r=t.shortcuts?.[n]?.pending,{file:o,registry:i,moduleRef:s}=st(e,t,n,r),a=o.preconfigured?`\uB2E8\uCD95\uC5B4 \uC571\uC5D0 \u2018${o.name}\u2019\uC744 \uCD94\uAC00\uD588\uB098\uC694?`:`\uB2E8\uCD95\uC5B4 \uC571\uC5D0 \u2018${o.name}\u2019\uC744 \uCD94\uAC00\uD558\uACE0 ID\uB97C \u2018${n}\u2019\uB85C \uC9C0\uC815\uD588\uB098\uC694?`;return await e.ui.confirm("\uB2E8\uCD95\uC5B4 \uCD94\uAC00 \uD655\uC778",T(o)?a+`
\uD655\uC778 \uD6C4 \uBAA8\uB4C8\uC744 \uC5F0\uACB0\uD560 \uC218 \uC788\uC2B5\uB2C8\uB2E4.`:`\uB2E8\uCD95\uC5B4 \uC571\uC5D0 \u2018${o.name}\u2019 ${o.version}\uC744 \uCD94\uAC00\uD588\uB098\uC694?
\uC774 \uBC84\uC804\uC744 \uAE30\uAE30\uC5D0 \uAE30\uB85D\uD569\uB2C8\uB2E4.`,"\uCD94\uAC00\uB428")?(b(e,l=>{l.expect(t.generation);let u=Ne(l.state,n);u.current&&(u.current.sha256!==o.sha256||u.current.version!==o.version)&&(u.previous=u.current),u.current=Gt(o,i,s),delete u.pending,delete u.found,l.commit()}),!0):!1}async function Xt(e,t,n){c(t.shortcuts?.[n.id]?.pending,"INVALID_INPUT"),await e.ui.confirm("\uCD94\uAC00 \uB300\uAE30 \uCDE8\uC18C",`\u2018${n.name}\u2019\uC758 \uB300\uAE30 \uAE30\uB85D\uB9CC \uC9C0\uC6C1\uB2C8\uB2E4. \uC774\uC804\uC5D0 \uD655\uC778\uD55C \uBC84\uC804\uACFC \uC800\uC7A5\uD55C \uD30C\uC77C\uC740 \uC720\uC9C0\uD569\uB2C8\uB2E4.`,"\uB300\uAE30 \uCDE8\uC18C")&&b(e,r=>{r.expect(t.generation);let o=Ne(r.state,n.id);delete o.pending,Object.keys(o).length===0&&delete r.state.shortcuts[n.id],r.commit()})}async function Zt(e,t,n){await e.ui.confirm("\uCD94\uAC00 \uC0C1\uD0DC \uCD08\uAE30\uD654",`\u2018${n.name}\u2019\uC758 \uCD94\uAC00 \uD655\uC778\uACFC \uB300\uAE30 \uC0C1\uD0DC, \uC774\uC804 \uD30C\uC77C \uC815\uBCF4\uB97C \uC9C0\uC6C1\uB2C8\uB2E4. Apple \uB2E8\uCD95\uC5B4\uC640 \uC124\uCE58\uB41C \uBAA8\uB4C8, \uC124\uC815\uC740 \uC720\uC9C0\uB429\uB2C8\uB2E4.`,"\uCD08\uAE30\uD654",!0)&&b(e,r=>{r.expect(t.generation),r.state.shortcuts&&delete r.state.shortcuts[n.id],r.commit()})}async function Wt(e,t){let n=$(e,t),r=n?.shortcuts?.find(a=>a.kind==="helper");if(c(r&&n?.shortcuts&&e.shortcuts),!await e.ui.confirm("\uB2E8\uCD95\uC5B4 \uC774\uB984 \uD655\uC778",`\u2018${r.name}\u2019\uC744 \uC2E4\uD589\uD574 \uC774 \uAE30\uAE30\uC758 \uB2E8\uCD95\uC5B4 \uC774\uB984\uC744 \uD655\uC778\uD569\uB2C8\uB2E4. \uC774\uB984\uC774 \uAC19\uC544\uB3C4 \uBC84\uC804\uACFC \uC2E4\uC81C \uB0B4\uC6A9\uC740 \uD655\uC778\uD560 \uC218 \uC5C6\uC2B5\uB2C8\uB2E4. \uC11C\uBC84\uB85C \uBCF4\uB0B4\uC9C0 \uC54A\uC2B5\uB2C8\uB2E4.`,"\uD655\uC778"))return;let o=C(n),i=new Set(await e.shortcuts.inventory(r.name,o.map(a=>a.name)));c(i.has(r.name),"VERIFY_FAILED","\uBAA9\uB85D \uD655\uC778 \uB2E8\uCD95\uC5B4\uC758 \uC774\uB984\uACFC \uAD8C\uD55C\uC744 \uD655\uC778\uD558\uC138\uC694. \uAE30\uC874 \uAE30\uB85D\uC744 \uC720\uC9C0\uD569\uB2C8\uB2E4.");let s=0;b(e,a=>{a.expect(t.generation);for(let l of o){let u=i.has(l.name);u&&s++,(u||a.state.shortcuts?.[l.id])&&(Ne(a.state,l.id).found=u)}a.commit()}),await e.ui.show("\uC774\uB984 \uD655\uC778 \uC644\uB8CC",`Cutz \uB2E8\uCD95\uC5B4 ${s}\uAC1C\uC758 \uC774\uB984\uC744 \uCC3E\uC558\uC2B5\uB2C8\uB2E4. \uBC84\uC804\uC740 \uCD94\uAC00\uD560 \uB54C \uC9C1\uC811 \uD655\uC778\uD558\uC138\uC694.`)}function en(e,t,n,r){let{file:o}=st(e,t,n);c(e.shortcuts),e.shortcuts.open("shortcuts://"+(r?"open":"run")+"-shortcut?name="+encodeURIComponent(o.name))}async function at(e,t,n){let r=k(e);return c(r.generation===n&&r.manager?.current.installId===e.loadedManager.installId,"BUSY"),c(G(e,t,e.loadedManager)),oe(e,r,t.manager),await e.ui.confirm("Manager \uC5C5\uB370\uC774\uD2B8",Pe(e,r,t.manager),"\uC5C5\uB370\uC774\uD2B8")?(await Le(e,{registry:t,generation:n}),!0):!1}async function Te(e){let t=await O(e,!0),n=k(e),r=G(e,t,e.loadedManager),o=t.modules.filter(d=>{let f=n.modules[d.id];return f&&B(e,t,d,f.current)}),i=o.length+Number(r);if(!i){let d=t.modules.filter(f=>!n.modules[f.id]).length;return await e.ui.show("\uC5C5\uB370\uC774\uD2B8","\uC124\uCE58\uD55C \uD56D\uBAA9\uC774 \uBAA8\uB450 \uCD5C\uC2E0 \uBC84\uC804\uC785\uB2C8\uB2E4."+(d?`
\uB458\uB7EC\uBCF4\uAE30\uC5D0\uC11C \uBAA8\uB4C8 ${d}\uAC1C\uB97C \uC124\uCE58\uD560 \uC218 \uC788\uC2B5\uB2C8\uB2E4.`:"")),!1}let s=(d,f,p)=>d+" \xB7 "+(t.devUpdate?p.slice(0,8):f),a=[];r&&a.push({title:s("Manager",t.manager.version,t.manager.sha256)});for(let d of o)a.push({title:s(d.name,d.version,d.sha256),item:d});i>1&&a.push({title:`\uBAA8\uB450 \uC5C5\uB370\uC774\uD2B8 \xB7 ${i}\uAC1C`,all:!0});let l=await e.ui.choose("Cutz Manager","\uC5C5\uB370\uC774\uD2B8\uD560 \uD56D\uBAA9\uC744 \uC120\uD0DD\uD558\uC138\uC694. \uBAA8\uB450 \uC5C5\uB370\uC774\uD2B8\uB97C \uC120\uD0DD\uD574\uB3C4 \uD56D\uBAA9\uBCC4\uB85C \uC2B9\uC778\uD569\uB2C8\uB2E4.",a.map(d=>d.title)),u=a[l];if(!u)return!1;for(let d of o){if(!u.all&&u.item!==d)continue;await q(e,n,t,d);let f=k(e);if(f.generation===n.generation)return!1;c(f.generation===n.generation+1&&f.modules[d.id]?.current.sha256===d.sha256,"BUSY"),n=f}return r&&!u.item?at(e,t,n.generation):!1}async function ct(e,t,n){if(n.quantityPicker)return Ht(e,n,t.generation);let r={};if(n.input==="text"){let i=await e.ui.multiline(n.name,n.textDefault);if(!i?.trim())return;r={text:i}}else if(n.input==="dictionary"){let i=await fe(e,n.name,n.inputFields);if(!i)return;r=i}let o=await ue(e,n.id,r,t.generation);if(!o.ok)return e.ui.show(o.error.code,o.error.message);await e.ui.show(n.name,o.message,o.image)}async function An(e){let t=k(e),n=Object.entries(t.modules).map(([u,d])=>{let f;try{f=x(e,d.current,u)}catch{}return{id:u,item:f,history:d}});if(!n.length)return e.ui.show("Cutz Manager","\uC790\uB3D9\uD654 \uCC3E\uAE30\uC5D0\uC11C \uBAA8\uB4C8\uC744 \uC124\uCE58\uD558\uC138\uC694.");let r=await e.ui.choose("Cutz Manager","",n.map(u=>`${u.item?.name??u.id} \xB7 ${u.history.current.version}`));if(r<0)return;let{id:o,item:i,history:s}=n[r],a=[];i&&(a.push(["\uC2E4\uD589",()=>ct(e,t,i)]),i.settingsFields?.length&&a.push(["\uC124\uC815",()=>Oe(e,t,i)])),s.previous&&a.push([`\uC774\uC804 \uBC84\uC804 \uBCF5\uC6D0 \xB7 ${s.previous.version}`,()=>je(e,t,o)]),a.push(["\uC7AC\uC124\uCE58",()=>Ce(e,t,o)],["\uC0AD\uC81C",()=>$e(e,t,o)]);let l=await e.ui.choose(i?.name??o,i?.description??"\uC124\uCE58 \uBAA9\uB85D\uC744 \uAC80\uC99D\uD560 \uC218 \uC5C6\uC2B5\uB2C8\uB2E4.",a.map(([u])=>u));l>=0&&await a[l][1]()}async function lt(e){let t=Rn(e);Ct(e);let n=Tt(e);if(!n.length)return e.ui.show("\uC124\uCE58 \uC0C1\uD0DC \uC810\uAC80",t);if(await e.ui.choose("\uC124\uCE58 \uC0C1\uD0DC \uC810\uAC80",t,["\uD655\uC778","\uC2E4\uD589 \uAE30\uB85D"])===1)for(let r=0;r<n.length;r+=10){let i=n.slice(r,r+10).map(l=>`${new Date(l.time).toLocaleString()}
${l.id} \xB7 ${l.version??"-"} \xB7 ${l.ok?"\uC131\uACF5":l.code}`).join(`

`),s=["\uD655\uC778","\uAE30\uB85D \uC9C0\uC6B0\uAE30"];r+10<n.length&&s.push("\uC774\uC804 \uAE30\uB85D");let a=await e.ui.choose("\uC2E4\uD589 \uAE30\uB85D",i,s);if(a!==2){a===1&&await e.ui.confirm("\uC2E4\uD589 \uAE30\uB85D \uC0AD\uC81C","\uC774 \uAE30\uAE30\uC758 \uC2E4\uD589 \uAE30\uB85D\uC744 \uBAA8\uB450 \uC9C0\uC6B8\uAE4C\uC694?","\uC0AD\uC81C",!0)&&qt(e);return}}}function Rn(e){return b(e,({state:t})=>{X(e,e.loadedManager);let n=x(e,e.loadedManager),r=[`Manager ${n.version} \xB7 \uC815\uC0C1`,e.origin,`\uBAA9\uB85D \uBC88\uD638  ${t.latestVerified?.revision??"-"}`];for(let[o,{current:i}]of Object.entries(t.modules))try{let s=x(e,i,o);Q(n,s),X(e,i,o),z(e,s,i),r.push(`${s.name} ${s.version} \xB7 \uC815\uC0C1`)}catch(s){r.push(`${o} \xB7 ${se(s)}`)}for(let[o,i]of Object.entries(t.shortcuts??{})){let s=i.pending??i.current;try{let a=C(s?K(e,o,s):$(e,t)).find(f=>f.id===o);if(!a||s&&(s.sha256!==a.sha256||s.version!==a.version)){r.push(o+" \xB7 \uCD94\uAC00 \uAE30\uB85D \uD655\uC778 \uD544\uC694");continue}let l=i.current?" \xB7 \uCD94\uAC00 \uD655\uC778 "+i.current.version:"",u=i.pending?" \xB7 \uB300\uAE30 "+i.pending.version:"",d=i.found===void 0?"":i.found?" \xB7 \uC774\uB984 \uC77C\uCE58":" \xB7 \uC774\uB984 \uBBF8\uD655\uC778";r.push(a.name+" \uB2E8\uCD95\uC5B4"+l+u+d)}catch{r.push(o+" \xB7 \uC11C\uBA85\uB41C \uB2E8\uCD95\uC5B4 \uBAA9\uB85D \uD655\uC778 \uD544\uC694")}}return r.join(`
`)})}async function En(e){let t=["\uC124\uCE58 \uC0C1\uD0DC \uC810\uAC80","Manager \uBCF5\uAD6C","\uB2E8\uCD95\uC5B4 \uAD50\uCCB4 \uC548\uB0B4"],n=await e.ui.choose("Cutz Manager","",t);if(n===0)await lt(e);else if(n===1){if(await e.recoverManager()==="restart")return await e.ui.show("\uBCF5\uAD6C \uC644\uB8CC","Cutz\uB97C \uB2E4\uC2DC \uC2E4\uD589\uD558\uC138\uC694."),!0}else n===2&&await e.ui.show(t[2],`${e.origin}
README\uC758 \uC2DC\uC791 \uCF54\uB4DC\uB97C Scriptable\uC5D0 \uC800\uC7A5\uD558\uC138\uC694. \uC2E4\uD589 \uB3D9\uC791\uC774 \uBC14\uB00C\uC5C8\uB2E4\uBA74 Cutz Manager.shortcut\uB3C4 \uB2E4\uC2DC \uCD94\uAC00\uD558\uC138\uC694.`);return!1}async function dt(e){for(;;){let t=await e.ui.choose("Cutz Manager","",["\uB0B4 \uC790\uB3D9\uD654","\uC790\uB3D9\uD654 \uCC3E\uAE30","\uC5C5\uB370\uC774\uD2B8","\uC124\uC815 \uBC0F \uBCF5\uAD6C"]);if(t<0)return;try{switch(t){case 0:await An(e);break;case 1:await Yt(e);break;case 2:if(await Te(e)){await e.ui.show("Manager \uC5C5\uB370\uC774\uD2B8 \uC644\uB8CC","\uB2E4\uC74C\uC5D0 Cutz\uB97C \uC5F4\uBA74 \uC0C8 \uBC84\uC804\uC774 \uC2E4\uD589\uB429\uB2C8\uB2E4.");return}break;case 3:if(await En(e))return;break}}catch(n){await e.ui.show("\uC791\uC5C5\uC744 \uC644\uB8CC\uD558\uC9C0 \uBABB\uD588\uC2B5\uB2C8\uB2E4",se(n))}}}var qe=String.raw`
function showResultImage(host,image,message){
  const root=host.attachShadow({mode:"open"})
  const style=document.createElement("style")
  style.textContent=[
    ":host{display:block;text-align:center;overflow:hidden;border-radius:22px}",
    "figure{position:relative;overflow:hidden;margin:0 auto;width:fit-content;max-width:100%;border-radius:22px}",
    "img{display:block;width:auto;height:auto;max-width:100%;max-height:var(--image-height,58vh)}",
    "p{margin:0;padding:32px 8px;font-size:26px;font-weight:700}",
    image.css || "",
    "@media(prefers-reduced-motion:reduce){*{animation:none!important;transition:none!important}figure::before,figure::after{content:none!important}}"
  ].join("\n")
  const status=document.createElement("p")
  status.setAttribute("role","status")
  status.textContent="…"
  root.append(style,status)
  const img=new Image()
  const timer=setTimeout(fail,4000)
  let finished=false
  function fail(){
    if(finished)return
    finished=true
    clearTimeout(timer)
    status.textContent=message
  }
  function reveal(){
    if(finished)return
    if(!img.naturalWidth)return fail()
    finished=true
    clearTimeout(timer)
    const frame=document.createElement("figure")
    frame.append(img)
    status.replaceWith(frame)
  }
  img.alt=message
  img.onerror=fail
  img.onload=async()=>{
    try{
      if(img.decode)await img.decode()
      // WebView를 열기 전에 이미지가 준비돼도 첫 화면에서 연출을 시작한다.
      requestAnimationFrame(()=>requestAnimationFrame(reveal))
    }catch{fail()}
  }
  if(image.svg){
    // WebKit의 SVG 이미지에는 바깥 문서의 동작 줄이기 설정이 전달되지 않는다.
    const animate=image.animation&&!matchMedia("(prefers-reduced-motion:reduce)").matches
    const svg=animate?image.svg.replace("</svg>",()=>"<style>"+image.animation+"</style></svg>"):image.svg
    img.src="data:image/svg+xml;charset=utf-8,"+encodeURIComponent(svg)
  }else img.src="data:image/jpeg;base64,"+image.jpeg
}
`;var ut=String.raw`
function showQuantities(host,q,send,cancellable){
  const root=host.attachShadow({mode:"open"})
  const {field,picker}=q
  const counts=new Map([[picker.initial,field.default]])
  function el(tag,text,cls){
    const node=document.createElement(tag)
    if(text)node.textContent=text
    if(cls)node.className=cls
    return node
  }
  function button(label,action,cls){
    const node=el("button",label,cls)
    node.onclick=action
    return node
  }
  const style=el("style")
  style.textContent=[
    ":host{display:block;background:#102836;color:#f0fbff;text-align:left;border-radius:22px;overflow:hidden;font:16px/1.3 -apple-system,BlinkMacSystemFont,system-ui,sans-serif}",
    "*{box-sizing:border-box;-webkit-tap-highlight-color:transparent;-webkit-user-select:none;user-select:none}",
    "section{padding:18px 14px 14px;display:flex;flex-direction:column;max-height:calc(100vh - 44px);max-height:calc(100svh - 44px)}",
    "h1{font-size:23px;letter-spacing:-.04em;margin:0 4px 3px}",
    "button,summary{cursor:pointer;font:inherit;color:inherit;min-height:44px;touch-action:manipulation}",
    "button{border:0;background:none;padding:0 6px;font-weight:650}button:active{opacity:.6}button:disabled{opacity:.35;cursor:default}",
    "header,footer,.row{display:flex;align-items:center;justify-content:space-between;gap:8px}",
    "header{font-size:15px;color:#c1d9db;padding-left:4px}header button,summary{color:#83e9d5}",
    ".grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:9px}",
    ".list{overflow:auto;overscroll-behavior:contain;padding:3px 0;min-height:54px}",
    ".cell{padding:9px 3px 3px;border:1px solid #34515e;background:#193542;border-radius:16px;text-align:center}",
    ".selected{background:#16484d;border-color:#68ddc5}.selected b{color:#8cf5dc}",
    "b{font-size:20px;display:block;font-weight:750;letter-spacing:-.02em}",
    ".row{gap:0;font:650 18px -apple-system,BlinkMacSystemFont,system-ui,sans-serif;font-variant-numeric:tabular-nums}",
    ".row button{width:44px;font-size:25px;color:#97f4e0;background:radial-gradient(circle,#97f4e016 52%,transparent 54%);border-radius:12px}.row button:active{background-color:#fff2}",
    "summary{padding:13px 5px;font-size:15px;font-weight:600}",
    "footer{padding-top:9px}.submit{background:#7aedd3;color:#092b34;border-radius:15px;flex:1;min-height:51px;font-size:18px}",
    ".selection{color:#c5dfdf;font-size:14px;text-align:center;padding:8px 0 2px;overflow-wrap:anywhere}",
    "@media(max-height:510px){section{padding:10px}h1{font-size:18px}header{margin-top:-4px}.selection{display:none}.grid{grid-template-columns:repeat(auto-fit,minmax(115px,1fr))}}"
  ].join("\n")
  const form=el("section"),header=el("header"),list=el("div",null,"list"),footer=el("footer")
  const amount=el("span"),selection=el("div",null,"selection")
  selection.setAttribute("role","status")
  let submitted=false
  function finish(input){
    if(submitted)return
    submitted=true
    form.inert=true
    send(input)
  }
  const submit=button(picker.action,()=>finish(Object.fromEntries(counts)),"submit")
  const clear=button("비우기",()=>{counts.clear();update()})
  const cells=[]
  function grid(options){
    const group=el("div",null,"grid")
    for(const key of options){
      const cell=el("div",null,"cell"),row=el("div",null,"row"),value=el("span")
      const step=(delta)=>{
        const n=(counts.get(key)||0)+delta
        if(n)counts.set(key,n)
        else counts.delete(key)
        update()
      }
      const minus=button("−",()=>step(-1)),plus=button("+",()=>step(1))
      minus.setAttribute("aria-label",key+" 줄이기")
      plus.setAttribute("aria-label",key+" 늘리기")
      row.append(minus,value,plus)
      cell.append(el("b",key),row)
      cells.push({cell,key,minus,plus,value})
      group.append(cell)
    }
    return group
  }
  function update(){
    const total=Array.from(counts.values()).reduce((a,b)=>a+b,0)
    amount.textContent=field.label+"  "+total+" / "+field.max
    clear.disabled=total===0
    submit.disabled=total<field.min||total>field.max
    selection.textContent=Array.from(counts,([key,n])=>key+" × "+n).join("  +  ")||"종류별로 개수를 선택하세요."
    for(const {cell,key,minus,plus,value} of cells){
      const n=counts.get(key)||0
      value.textContent=String(n)
      cell.classList.toggle("selected",n>0)
      minus.disabled=n===0
      plus.disabled=total>=field.max
    }
  }
  header.append(amount,clear)
  list.append(grid(picker.options.slice(0,6)))
  if(picker.options.length>6){
    const more=el("details")
    more.append(el("summary","다른 종류"),grid(picker.options.slice(6)))
    list.append(more)
  }
  if(cancellable)footer.append(button("취소",()=>finish(null)))
  footer.append(submit)
  form.append(el("h1",q.title),header,list,selection,footer)
  root.append(style,form)
  update()
}
`,ei=`<!doctype html><html lang="ko"><head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'unsafe-inline'; script-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">
<style>
body{margin:0;min-height:100vh;min-height:100svh;display:grid;place-items:center;background:radial-gradient(ellipse at 45% 0%,#246871,#08192c 85%);color:#f7faff;font:16px -apple-system,system-ui,sans-serif}
main{width:min(calc(100% - 28px),430px);min-width:0;text-align:center;border-radius:22px;box-shadow:0 16px 42px #03142555;--image-height:max(380px,calc(100svh - 28px))}
</style></head><body><main id="overlay"></main>
<script>${qe}
${ut}
const overlay=document.getElementById("overlay")
window.Cutz={
  receive(q,done){
    const host=document.createElement("div")
    host.setAttribute("role","dialog")
    host.setAttribute("aria-label",q.title)
    overlay.replaceChildren(host)
    if(q.type==="quantities")showQuantities(host,q,done,false)
    else if(q.image)showResultImage(host,q.image,q.message)
    else host.textContent=q.message
  },
  finish(message){overlay.textContent=message}
}
</script></body></html>`;var tn=String.raw`<!doctype html>
<html lang="ko"><head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'unsafe-inline'; script-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">
<title>Cutz Manager</title>
<style>
:root{color-scheme:light dark;--bg:#f4f6fa;--ink:#15203b;--soft:#5d6b82;--line:#e4e8f1;--card:white;--blue:#2755db;--tint:#eaf0ff;--red:#bd3142;--tab:rgba(255,255,255,.94);--gold:#94520e}
@media(prefers-color-scheme:dark){:root{--bg:#101217;--card:#1c2029;--ink:#f5f6ff;--soft:#aeb8cc;--line:#303746;--tint:#23365e;--blue:#92b4ff;--tab:rgba(27,31,39,.94);--red:#ff808b;--gold:#ffd186}}
*{box-sizing:border-box;-webkit-tap-highlight-color:transparent}
body{background:var(--bg);color:var(--ink);margin:0;font:16px/1.5 -apple-system,BlinkMacSystemFont,"Apple SD Gothic Neo",system-ui,sans-serif;letter-spacing:-.025em;word-break:keep-all;overflow-wrap:anywhere}
body,button{-webkit-user-select:none;user-select:none}
button,input,textarea{font:inherit;color:inherit;letter-spacing:inherit;border:0;background:none}
button{display:flex;align-items:center;justify-content:center;gap:7px;padding:0;cursor:pointer;min-height:44px;font-weight:620}
button:active{opacity:.6}button:disabled{opacity:.45;cursor:default}
svg{width:22px;height:22px;fill:none;stroke:currentColor;stroke-width:1.9;stroke-linecap:round;stroke-linejoin:round;flex-shrink:0}
#app{margin:0 auto;max-width:948px;padding:calc(18px + env(safe-area-inset-top)) max(19px,env(safe-area-inset-right)) calc(120px + env(safe-area-inset-bottom)) max(19px,env(safe-area-inset-left))}
.row,.title,.chips,.search{display:flex;align-items:center;gap:10px}
.circle{flex-shrink:0;color:var(--blue);width:44px;height:44px;border:1px solid var(--line);border-radius:50%;background:var(--card)}
h1,h2,h3,p{margin:0}
.title{justify-content:space-between;margin-bottom:18px}
h1{font-size:31px;letter-spacing:-.055em;line-height:1.24}
h2{font-size:18px;margin:25px 3px 11px;font-weight:710;letter-spacing:-.04em}
h3{font-size:17px;line-height:1.35}
p,.muted,small{font-size:14px;color:var(--soft);line-height:1.55}
small{font-size:12px;display:block}
.link{font-size:14px;color:var(--blue);min-width:44px;align-self:center}
.link svg{width:17px}
.search{padding:0 13px;background:var(--card);border:1px solid var(--line);border-radius:15px;height:47px;color:var(--soft)}
.search input{min-width:0;width:100%;outline:none;color:var(--ink)}
.search:focus-within{border-color:var(--blue)}
.chips{gap:7px;margin:14px 0 20px}
.chips button{font-size:14px;background:var(--card);border:1px solid var(--line);color:var(--soft);border-radius:24px;min-height:36px;padding:0 16px}
.chips .on{background:var(--ink);border-color:var(--ink);color:var(--bg)}
.cards{display:grid;gap:12px;grid-template-columns:minmax(0,1fr)}
.card,.box{border-radius:20px;border:1px solid var(--line);background:var(--card);box-shadow:0 3px 10px #202e4c04;overflow:hidden}
.card{display:flex;flex-direction:column;position:relative;padding:17px}
.card .row{gap:13px}
.tile{display:grid;place-items:center;width:52px;height:52px;border-radius:15px;background:linear-gradient(145deg,#5685fc,#214ed5);color:white;flex-shrink:0;box-shadow:inset 0 1px 1px #ffffff50}
.tile svg{width:29px;height:29px;stroke-width:1.75}
.grow{flex:1;min-width:0}
.kind{color:var(--blue);font-size:12px;font-weight:650}
.meta{font-size:12px;display:flex;gap:7px;align-items:center;color:var(--soft);margin-top:3px}
.card p{margin-top:13px;font-size:14px;flex:1}
.card .open{text-align:left;justify-content:start;display:block}
.card .open:after{content:"";position:absolute;inset:0}
.card .action{position:relative;min-height:37px;min-width:58px;padding:0 13px;border-radius:22px;font-size:14px;z-index:1}
.action{border-radius:14px;padding:10px 16px;background:var(--tint);color:var(--blue);font-weight:700;font-size:15px}
.primary{background:#2f59df;color:#fff}
.red{color:var(--red)}
.status{font-weight:600;color:var(--gold);margin-top:9px}
.box{margin-bottom:13px}
.box .line{width:100%;padding:14px 16px;text-align:left;font-size:15px;justify-content:start;gap:11px;min-height:55px}
.line+.line{border-top:1px solid var(--line)}
.line span{text-align:left;flex:1}
.line>svg:last-child{width:16px;color:var(--soft)}
.note{padding:12px 3px}
.detail{display:flex;gap:15px;align-items:center;margin:26px 0 18px}
.detail h1{font-size:25px}
.detail .tile{height:68px;width:68px;border-radius:20px}
.detail .tile svg{width:36px;height:36px}
.detail+p{font-size:16px}
.wide{width:100%;margin:14px 0}
.empty{padding:35px 16px;text-align:center}
.empty svg{width:38px;height:38px;color:var(--blue);margin-bottom:12px}
.empty p{margin:8px auto 18px;max-width:340px}
.empty button{margin:auto}
nav{background:var(--tab);backdrop-filter:blur(24px);-webkit-backdrop-filter:blur(24px);position:fixed;bottom:0;left:0;right:0;border-top:1px solid var(--line);z-index:3;padding:7px 9px calc(8px + env(safe-area-inset-bottom));display:flex;justify-content:center}
nav button{flex:1;flex-direction:column;max-width:165px;font-size:11px;line-height:1.4;gap:4px;color:var(--soft);min-height:48px;position:relative}
nav button.on{color:var(--blue)}
nav .dot:after{position:absolute;width:7px;height:7px;border-radius:50%;background:#fa653e;top:1px;left:calc(50% + 11px);content:""}
#overlay{position:fixed;inset:0;z-index:6;display:flex;align-items:flex-end;justify-content:center;background:rgba(15,25,45,.4);padding:12px 12px max(12px,env(safe-area-inset-bottom))}
#overlay:empty{display:none}
.dialog{width:100%;max-width:490px;padding:22px;max-height:86vh;overflow:auto;border-radius:24px;background:var(--card);box-shadow:0 12px 50px #0001}
.dialog h2{margin:0 0 12px;font-size:21px}
.dialog p{white-space:pre-wrap;-webkit-user-select:text;user-select:text}
.dialog button{width:100%;margin-top:12px}
.dialog input,.dialog textarea{width:100%;padding:14px;background:var(--bg);border-radius:12px;margin-top:15px;-webkit-user-select:text;user-select:text}
.dialog textarea{min-height:140px}
#busy{position:fixed;top:0;left:0;right:0;background:var(--blue);height:3px;z-index:9}
[hidden]{display:none!important}
@media(min-width:670px){#app{padding:calc(26px + env(safe-area-inset-top)) 36px 125px}.cards{grid-template-columns:repeat(2,minmax(0,1fr));gap:16px}.card{padding:20px}.narrow{max-width:650px;margin:auto}#overlay{align-items:center}.title{margin-bottom:21px}h1{font-size:36px}}
@media(max-width:360px){.card{padding:13px}.tile{width:43px;height:43px}.card .action{padding:0 9px;min-width:49px}.card .row{gap:9px}h3{font-size:15px}}
</style></head><body>
<main id="app"></main><nav aria-label="메뉴"></nav><div id="overlay"></div><div id="busy" role="progressbar" hidden></div>
<script>
"use strict";
${qe}
${ut}
const paths={
 grid:"M4 3h6v7H3V4zM14 3h6l1 1v6h-7zM3 14h7v7H4l-1-1zM14 14h7v6l-1 1h-6z",
 compass:"M22 12A10 10 0 1 1 2 12a10 10 0 0 1 20 0Zm-5-5-3 7-7 3 3-7z",
 refresh:"M20 10a8 8 0 0 0-14-3L3 10m0-6v6h6m-5 4a8 8 0 0 0 14 3l3-3m0 6v-6h-6",
 settings:"M4 6h16M4 12h16M4 18h16M8 4v4m8 2v4m-7 2v4",
 history:"M3 11a9 9 0 1 1 2 7M3 5v6h6m3-4v5l3 2",
 search:"M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0Zm-2 6 6 6",
 back:"m15 5-7 7 7 7",forward:"m9 5 7 7-7 7",play:"M6 3v18l14-9z",
 down:"M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4",
 check:"M21 12a9 9 0 1 1-5-8M8 11l4 4 9-10",
 edit:"m4 16 12-12 4 4-12 12-5 1zM14 6l4 4",
 trash:"M3 6h18M9 6V3h6v3m4 0-1 15H6L5 6m5 4v7m4-7v7"
}
const app=document.querySelector("#app"), nav=document.querySelector("nav"), overlay=document.querySelector("#overlay"), busy=document.querySelector("#busy")
const kinds={standalone:"독립형",linked:"모듈",module:"모듈"}
let data,tab,detail,query="",filter="",reply,scroll=0
function el(tag,cls="",label=""){const e=document.createElement(tag);e.className=cls;e.textContent=label;return e}
function icon(key){
 const svg=document.createElementNS("http://www.w3.org/2000/svg","svg")
 svg.setAttribute("viewBox","0 0 24 24");svg.setAttribute("aria-hidden","true")
 const path=document.createElementNS(svg.namespaceURI,"path");path.setAttribute("d",Object.hasOwn(paths,key)?paths[key]:paths.grid);svg.append(path);return svg
}
function button(label,fn,cls="",symbol){
 const e=el("button",cls);e.type="button";e.setAttribute("aria-label",label)
 if(symbol)e.append(icon(symbol))
 if(cls!=="circle")e.append(el("span","",label))
 e.onclick=fn;return e
}
function tile(item){const e=el("div","tile "+item.id);e.append(icon(item.id));return e}
function send(answer){
 if(!reply)return
 const fn=reply;reply=null;overlay.replaceChildren();busy.hidden=false;app.inert=nav.inert=true;fn(answer)
}
function fire(action,id){send({action,id:id||""})}
function go(next,id){
 if(id&&!detail)scroll=window.scrollY
 const backToList=detail&&!id&&next===tab
 detail=id;tab=next
 if(!id&&!backToList){query="";filter=""}
 draw();window.scrollTo(0,backToList?scroll:0)
}
function line(label,fn,symbol,red=false){
 const b=button(label,fn,"line"+(red?" red":""),symbol);b.append(icon("forward"));return b
}
function label(item){
 if(item.pending)return "추가 확인 필요 · "+item.pending
 if(item.found===false)return "이름 미확인"+(item.current?" · 마지막 확인 "+item.current:"")
 if(item.template&&(item.current||item.found)&&!item.linked)return "모듈 연결 필요"
 if(item.template&&item.linked&&!item.current&&!item.found)return "단축어 추가 필요"
 if(item.current)return "추가 확인 · "+item.current
 if(item.found)return "이름 일치 · 버전 미확인"
 if(item.linked)return "모듈 설치됨"
 return ""
}
function registered(i){return !!(i.current||i.pending||i.found||i.linked)}
function primary(i){
 if(i.kind==="module")return i.linked?["실행","manual"]:["설치","module"]
 if(i.pending)return ["추가 확인","confirm"]
 if(i.fileUpdate)return ["갱신","get"]
 if(i.found===false)return ["다시 받기","get"]
 if(i.current||i.found){
   if(i.kind==="linked"&&!i.linked)return ["연결","module"]
   return ["실행","run"]
 }
 return ["받기","get"]
}
function entry(i){
 const card=el("article","card"),row=el("div","row"),main=button(i.name,()=>go(tab,i.id),"open grow")
 main.replaceChildren(el("h3","",i.name))
 const meta=el("div","meta");meta.append(el("span","kind",kinds[i.kind]),el("span","",i.version));main.append(meta)
 const [title,action]=primary(i)
 row.append(tile(i),main,button(title,()=>fire(action,i.id),"action"))
 card.append(row,el("p","",i.description))
 let status=label(i)
 if(i.moduleUpdate)status+=" · 모듈 업데이트"
 if(status)card.append(el("small",i.pending||i.found===false?"status":"muted",status))
 return card
}
function section(root,title,list){
 if(!list.length)return
 if(title)root.append(el("h2","",title))
 const grid=el("div","cards");list.forEach(i=>grid.append(entry(i)));root.append(grid)
}
function empty(title,msg,action,fn){
 const box=el("div","box empty");box.append(icon("grid"),el("h3","",title),el("p","",msg))
 if(action)box.append(button(action,fn,"action"));return box
}
function showDetail(i){
 const root=el("div","narrow");app.append(root)
 root.append(button("돌아가기",()=>go(tab),"link","back"))
 const top=el("div","detail"),text=el("div")
 text.append(el("h1","",i.name),el("p","",kinds[i.kind]+" · "+i.version));top.append(tile(i),text)
 root.append(top,el("p","",i.description))
 const [labelText,action]=primary(i)
 root.append(button(labelText,()=>fire(action,i.id),"action primary wide"))
 if(label(i))root.append(el("p","note",label(i)))
 const add=(box,name,key,symbol,red=false)=>box.append(line(name,()=>fire(key,i.id),symbol,red))
 if(i.kind!=="module"){
   root.append(el("h2","","Apple 단축어"))
   const box=el("div","box")
   if(i.template&&!i.preconfigured)add(box,"모듈 ID 복사 · "+i.id,"copyID","grid")
   if(action!=="get")add(box,i.preconfigured?"단축어 추가 화면 열기":i.cloud?"iCloud에서 받기":"단축어 파일 받기","get","down")
   if(action!=="confirm"&&(!i.current||i.found===false||i.fileUpdate))add(box,"추가됨","confirm","check")
   if(i.pending)add(box,"추가 대기 취소","cancelPending","back")
   if(action!=="edit")add(box,"단축어 앱에서 편집","edit","edit")
   if(i.previous)add(box,"이전 파일 받기 · "+i.previous,"previous","history")
   if(i.found!=null||i.current)add(box,"추가 상태 초기화","forget","trash",true)
   root.append(box)
   const note=i.kind==="standalone"?"추가 후에는 Scriptable 없이 실행됩니다.":"Scriptable에 저장한 ‘"+(data.dev?"Cutz Core":"Cutz")+"’를 엽니다."
   root.append(el("p","note",note+" 단축어 자체는 단축어 앱에서 길게 눌러 삭제하세요."))
   if(i.template&&!i.linked)root.append(el("p","note",i.preconfigured
     ?"iCloud에서 단축어를 추가한 뒤 여기서 ‘추가 확인’을 누르세요. 이름과 ID는 설정되어 있습니다."
     :"최초 한 번, 가져오기 질문에 ID를 붙여넣고 ‘"+i.name+"’으로 추가하세요. 추가 확인 후 모듈을 설치합니다."))
   if(i.battery)root.append(el("p","note","Scriptable 알림을 허용하세요. 잠금 중에도 쓰려면 개인용 자동화에서 배터리 잔량을 사전으로 전달하세요."))
 }
 if((i.kind==="linked"||i.kind==="module")&&(!i.template||i.linked)){
   root.append(el("h2","","Cutz 모듈 · "+(i.linked||"미설치")))
   const box=el("div","box")
   if(!i.linked||i.moduleUpdate)add(box,i.linked?"업데이트 · "+i.available:"모듈만 설치","module","down")
   if(i.linked){
     add(box,"Manager에서 실행","manual","play")
     if(i.settings)add(box,"설정 변경","settings","settings")
     if(i.restore)add(box,"이전 버전 복원 · "+i.restore,"restore","history")
     add(box,"재설치","reinstall","refresh")
     add(box,"모듈 삭제","remove","trash",true)
   }
   root.append(box)
 }
}
function draw(){
 app.replaceChildren();nav.replaceChildren()
 const updates=data.items.filter(i=>i.moduleUpdate||i.fileUpdate)
 const tabs=[["mine","내 단축어","grid"],["explore","둘러보기","compass"],["updates","업데이트","refresh"],["settings","설정","settings"]]
 tabs.forEach(([key,name,symbol])=>{
   const b=button(name,()=>go(key),tab===key?"on":"",symbol)
   if(tab===key)b.setAttribute("aria-current","page")
   if(key==="updates"&&(updates.length||data.update))b.classList.add("dot")
   nav.append(b)
 })
 const item=data.items.find(i=>i.id===detail)
 if(item)return showDetail(item)
 detail=null
 const title=el("div","title")
 title.append(el("h1","","Cutz Manager"))
 if(tab==="updates"||tab==="explore")title.append(button("새로고침",()=>fire(tab==="explore"&&data.moduleFeed?"refreshModules":"refresh"),"circle","refresh"))
 app.append(title)
 if(data.unavailable)app.append(button("목록을 다시 불러오세요",()=>fire("refresh"),"action wide"))
 if(tab==="mine"){
   const mine=data.items.filter(registered)
   section(app,"",mine)
   if(!mine.length)app.append(empty("추가한 단축어가 없습니다","실행할 모듈을 골라 단축어 앱에 추가하세요.","둘러보기",()=>go("explore")))
 }else if(tab==="explore"){
   const search=el("div","search"),input=el("input"),chips=el("div","chips"),results=el("div")
   input.type="search";input.placeholder="단축어 검색";input.setAttribute("aria-label",input.placeholder);input.value=query
   search.append(icon("search"),input);app.append(search,chips,results)
   function filterList(){
     results.replaceChildren()
     const matches=data.items.filter(i=>(!filter||i.kind===filter)&&(i.name+" "+i.description).toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()))
     if(!filter&&!query.trim()&&!data.items.length){
       if(!data.unavailable)results.append(el("p","note","등록된 모듈이 없습니다."))
     }else if(!matches.length)results.append(empty("일치하는 단축어가 없습니다","검색어나 종류를 바꿔 보세요."))
     section(results,"",matches)
   }
   input.oninput=()=>{query=input.value;filterList()}
   for(const k of ["","linked","standalone"].filter(k=>!k||data.items.some(i=>i.kind===k))){
     const chip=button(kinds[k]||"전체",()=>{filter=k;for(const c of chips.children)c.classList.toggle("on",c===chip);filterList()},filter===k?"on":"");chips.append(chip)
   }
   filterList()
 }else if(tab==="updates"){
   if(data.githubUpdates)app.append(button("GitHub 업데이트 확인",()=>fire("updates"),"action primary wide","refresh"))
   if(data.moduleFeed)app.append(button("모듈 새로고침",()=>fire("refreshModules"),"action wide","refresh"))
   if(data.update)app.append(button("Manager 업데이트 · "+data.update,()=>fire("managerUpdate"),"action wide"))
   if(!updates.length&&!data.update)app.append(empty("확인된 업데이트가 없습니다",data.githubUpdates?"GitHub에서 Manager와 설치한 모듈을 확인하세요.":"새로고침으로 배포 목록을 확인하세요."))
   for(const i of updates){
     const box=el("div","box")
     if(i.fileUpdate)box.append(line(i.name+" 단축어 · "+i.fileVersion,()=>fire("get",i.id),"down"))
     if(i.moduleUpdate)box.append(line(i.name+" 모듈 · "+i.available,()=>fire("module",i.id),"down"))
     app.append(box)
   }
 }else{
   const box=el("div","box")
   box.append(line("설치 상태 점검",()=>fire("inspect"),"check"),line("Manager 복구",()=>fire("recover"),"refresh"))
   app.append(box)
 }
}
function promptUser(q){
 const form=el("div","dialog");form.setAttribute("role","dialog");form.setAttribute("aria-modal","true")
 if(q.type==="quantities"){
   form.setAttribute("aria-label",q.title)
   form.style.padding="0"
   form.style.maxHeight="none"
   overlay.append(form)
   showQuantities(form,q,send,true)
   return
 }
 if(q.type==="show"&&q.image?.hideTitle)form.setAttribute("aria-label",q.title)
 else form.append(el("h2","",q.title))
 if(q.type==="show"&&q.image){
   const host=el("div")
   form.append(host)
   showResultImage(host,q.image,q.message)
 }else form.append(el("p","",q.message))
 if(q.type==="choose")q.actions.forEach((a,i)=>form.append(button(a,()=>send(i),"action")))
 else if(q.type==="number"||q.type==="multiline"){
   const n=q.type==="number",field=el(n?"input":"textarea")
   if(n){field.type="number";field.inputMode="decimal";field.min=q.field.min;field.max=q.field.max;field.step="any"}
   field.value=q.value??""
   field.setAttribute("aria-label",q.message);field.required=true;form.append(field,button(n?"확인":"실행",()=>{if(field.reportValidity())send(field.value)},"action primary"))
 }else form.append(button(q.action||"확인",()=>send(true),q.destructive?"action red":"action primary"))
 if(q.type!=="show")form.append(button("취소",()=>send(q.type==="choose"?-1:false),"link"))
 overlay.append(form);form.querySelector("input,textarea")?.focus()
}
window.Cutz={
 receive(q,done){
   if(reply)throw Error("대기 중인 작업이 있습니다.")
   reply=done;busy.hidden=true;overlay.replaceChildren()
   if(q.type==="model"){
     app.inert=nav.inert=false;data=q.model
     data.items=data.items.filter(i=>i.kind!=="helper"&&i.kind!=="launcher")
     if(!tab)tab=data.items.some(registered)?"mine":"explore"
     draw()
   }else promptUser(q)
 },
 finish(message){
   reply=null;busy.hidden=true;nav.replaceChildren();nav.hidden=true;overlay.replaceChildren()
   app.replaceChildren(empty("다시 열어 주세요",message))
 }
}
</script></body></html>`;function Un(e,t,n){let r=C(n),i=[...new Set([...r.map(s=>s.id),...(n?.modules??[]).map(s=>s.id),...Object.keys(t.modules)])].map(s=>{let a=r.find(m=>m.id===s),l=n?.modules.find(m=>m.id===s),u=t.modules[s],d=t.shortcuts?.[s],f=u?.current,p=!1;if(f)try{p=!!x(e,f,s).settingsFields?.length}catch{}return{id:s,name:a?.name??l?.name??s,description:a?.description??l?.description??"\uC124\uCE58\uB41C \uBAA8\uB4C8\uC758 \uBAA9\uB85D\uC744 \uD655\uC778\uD558\uC138\uC694.",kind:a?.kind??"module",template:!!a&&T(a),preconfigured:!!a?.preconfigured,battery:l?.launch==="battery-notification",version:l?.version??a?.version??f?.version,fileVersion:a?.version,changes:a?.changes,cloud:!!a?.iCloudURL,linked:f?.version,available:l?.version,restore:u?.previous?.version,current:d?.current?.version,previous:d?.previous?.version,pending:d?.pending?.version,found:d?.found,settings:p,moduleUpdate:!!(n&&f&&l&&B(e,n,l,f)),fileUpdate:!!(d?.current&&a&&L(a.version,d.current.version)>0)}});return{version:e.loadedManager.version,update:n&&G(e,n,e.loadedManager)?n.devUpdate?n.manager.sha256.slice(0,8):n.manager.version:void 0,githubUpdates:!!(e.source.devUpdates||e.source.modules),origin:e.origin,dev:!!e.importReleases,moduleImport:!!e.importModules,moduleFeed:!!n?.moduleFeed,unavailable:!n,items:i}}async function Fn(e,t,n){c(g(n)&&typeof n.action=="string","INVALID_INPUT");let{action:r,id:o}=n,i=k(e);switch(c(i.generation===t,"BUSY"),r){case"refreshModules":await Vt(e);return;case"refresh":await O(e,!0);return;case"sync":await Wt(e,i);return;case"updates":return await Te(e);case"managerUpdate":{let d=$(e,i);return c(d),await at(e,d,t)}case"inspect":await lt(e);return;case"recover":return await e.recoverManager()==="restart";case"import":await e.importReleases?.()&&await O(e);return;case"importModules":c(e.importModules,"INVALID_INPUT"),await e.importModules();return}c(I(o),"INVALID_INPUT");let s=i.modules[o]?.current;if(r==="remove"&&s)return await $e(e,i,o);if(r==="reinstall"&&s)return await Ce(e,i,o);if(r==="restore"&&s)return await je(e,i,o);if(r==="settings"&&s)return await Oe(e,i,x(e,s,o));if(r==="manual"&&s)return await ct(e,i,x(e,s,o));let a=$(e,i),l=C(a).find(d=>d.id===o),u=a?.modules.find(d=>d.id===o);if(r==="module"&&a&&u){let d=i.shortcuts?.[o];return l&&T(l)&&!s&&c(d?.found||d?.current&&d.found!==!1,"NOT_INSTALLED","Apple \uB2E8\uCD95\uC5B4\uB97C \uBA3C\uC800 \uCD94\uAC00\uD558\uACE0 \uD655\uC778\uD558\uC138\uC694."),await q(e,i,a,u)}switch(c(l&&a,"INVALID_INPUT"),r){case"copyID":c(T(l)&&!l.preconfigured&&e.shortcuts,"INVALID_INPUT"),e.shortcuts.copyModuleID(l.id),await e.ui.show("\uBAA8\uB4C8 ID \uBCF5\uC0AC \uC644\uB8CC",`${l.id}

\uAC00\uC838\uC624\uAE30 \uC9C8\uBB38\uC5D0 \uBD99\uC5EC\uB123\uACE0 \uB2E8\uCD95\uC5B4 \uC774\uB984\uC744 \u2018${l.name}\u2019\uC73C\uB85C \uC9C0\uC815\uD558\uC138\uC694.`);return;case"get":{if(l.kind==="linked"&&!T(l)&&!s){c(u),await q(e,i,a,u);let d=k(e);if(!d.modules[o])return;c(d.generation===t+1&&d.latestVerified?.revision===a.revision,"BUSY"),await _e(e,d.generation,o)}else await _e(e,t,o);return}case"previous":return await _e(e,t,o,!0);case"confirm":{if(!await Kt(e,i,o)||!T(l)||s)return;let f=k(e);return c(u&&f.generation===t+1&&f.latestVerified?.revision===a.revision,"BUSY"),await q(e,f,a,u)}case"cancelPending":return await Xt(e,i,l);case"forget":return await Zt(e,i,l);case"run":case"edit":if(r==="run"&&(c(l.kind==="standalone"||l.kind==="linked"),!await e.ui.confirm("\uB2E8\uCD95\uC5B4 \uC2E4\uD589",`\uB2E8\uCD95\uC5B4 \uC571\uC5D0\uC11C \u2018${l.name}\u2019\uC744 \uC2E4\uD589\uD569\uB2C8\uB2E4. \uAC19\uC740 \uC774\uB984\uC758 \uB2E4\uB978 \uB2E8\uCD95\uC5B4\uAC00 \uC5C6\uB294\uC9C0 \uD655\uC778\uD558\uC138\uC694.`,"\uC2E4\uD589")))return;en(e,i,o,r==="edit");return;default:c(!1,"INVALID_INPUT")}}async function nn(e){if(!e.shortcuts)return dt(e);let t;try{t=await e.shortcuts.present(tn)}catch{return dt(e)}let n={...e,ui:t.ui};for(;!t.closed;){let r=k(n),o;try{o=$(n,r)}catch{}let i=await t.next(Un(n,r,o),Qt);if(i==null||t.closed)return;try{if(await Fn(n,r.generation,i)){await t.finish("Manager\uAC00 \uBCC0\uACBD\uB410\uC2B5\uB2C8\uB2E4. \uC774 \uD654\uBA74\uC744 \uB2EB\uACE0 \uB2E4\uC2DC \uC2E4\uD589\uD558\uC138\uC694.");return}}catch(s){t.closed||await n.ui.show("\uC791\uC5C5\uC744 \uC644\uB8CC\uD558\uC9C0 \uBABB\uD588\uC2B5\uB2C8\uB2E4",se(s))}}}function rn(e,t){return e.kind==="run"?Fe(e,t):nn(t)}module.exports={main:rn};
})();
