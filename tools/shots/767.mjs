// Build 767: a village fair stands beside the street, not on the crossing (tools/festroad.test.mjs). The nearest village on its feast day, from above.
import base from './365.mjs';
import S from './415.mjs';
import { LOAD } from './lib.mjs';
const fair = S.scenes[0].shots[0].steps, PICK = fair[0].replace('s.kind>=1', 's.kind===0&&!s.ham'), RUN = fair[5], HOLI = fair[4];
const HUSH = '(()=>{ const R = G.Render; window.RF = R.frame; R.frame = () => {}; return 1 })()', DRAW = '(()=>{ G.Render.frame = window.RF; return 1 })()';
const TOP = (d, h) => `(()=>{ const f=FS; STEP(60,()=>{ const p=G.Walk.p; p.fly=true; p.x=f.cx-${d}; p.z=f.cz-${d}*.4; p.y=S0.y+${h}; p.vy=0; p.yaw=Math.atan2(f.cx-p.x,f.cz-p.z); p.pitch=-Math.atan2(${h},Math.hypot(${d},${d}*.4)); }); return S0.name })()`;
export default {
  start: [base.start[0], HUSH, ...base.start.slice(1)],
  shots: [{ name: 'village-fair', note: 3, title: '🎪 The village fair stands beside the street', steps: [PICK, 'wait:3000', LOAD, HOLI, RUN, 'wait:3000', TOP(50, 60), LOAD, DRAW, 'wait:4000'] }],
};
