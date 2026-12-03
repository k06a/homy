// build 527: a lamp never outshines the day (19_glow.js seen(), tools/lampday.test.mjs). The place of the report: the mouth of a road
// tunnel in a snow field, nine in the morning, a phone held upright. The traffic of the road is the world's own: when a car is inside
// the tunnel its head lights are on (a roof over it) and light the tunnel walls; the snow outside keeps the light of the day.
import { byCode, LOAD } from './lib.mjs';
const CODE = '010314c84f8000431c1800101981400c010a000400000000000000009224830080';
const SETH = `const setH=t=>{const W=G.Walk,L=G.Life,h0=L.hourOf(W.dayT||0);let d=0;while(L.hourOf(d+1)<t&&d<1e5)d++;W.dayT=d;L.T+=t-h0;L.h=t;};`;
const PUT = `(()=>{ ${SETH} const W=G.Walk,p=W.p,w=W.w; setH(9.08); W.night=false; if(!p.fly) W.act('fly'); p.x=-4465.5; p.z=485.5; p.y=Math.max(w.T.at(p.x,p.z),0)+10; p.vy=0; p.yaw=2.2; p.pitch=-.45; W.update(1/60); return 1 })()`;
const HOLD = `(()=>{ const p=G.Walk.p, x=p.x, y=p.y, z=p.z; setInterval(()=>{ p.x=x; p.z=z; p.y=y; p.vy=0; }, 16); return 1 })()`;
const tunnel = { id: 'lamp-day', w: 440, h: 796, start: [...byCode(CODE), PUT, HOLD, 'wait:4000', LOAD, 'wait:20000', LOAD], shots: [
  { name: 'tunnel-mouth-snow', title: 'Nine in the morning at the mouth of a tunnel: the head lights of a car inside light the tunnel, the snow outside keeps the light of the day (it stood at pure white before)', steps: ['wait:8000'] },
] };
export default { scenes: [tunnel] };
