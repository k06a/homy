// v558: waterfalls cut into the slope by their water (31_terrforms.js Terr.knick, FALL_GW). The fall is the nearest one to a mountain
// home (seed 2) that has water (T.stream(w).up), found from the generator; the camera is put from its lip (w.x, w.z), the line down its
// gorge (w.ux, w.uz), its height (w.top, the water of the pool S.lp) and the traced stream S ([x, z, level, way] per sample, S.up of
// them above the lip), so the pictures follow the generator.
import { game, LOAD } from './lib.mjs';
const P = { type: 'cottage', floors: 2, beds: 3, baths: 2, area: 3, lot: 4, site: ['mount', 'town'], biome: 'meadow', town: 1 };
// fn(w, S) → [x, y, z, tx, ty, tz]: the camera and what it looks at; a, c: cells down the gorge from the lip and across it
const CAM = fn => `(()=>{ const W=G.Walk,p=W.p,T=W.w.T; let w=null,bd=1e9; for(let gz=-3;gz<3;gz++)for(let gx=-3;gx<3;gx++){ const f=T.fall(gx,gz,false); if(f&&T.stream(f).up){ const d=Math.hypot(f.x-T.lx/2,f.z-T.lz/2); if(d<bd){bd=d;w=f} } } const S=T.stream(w), at=(a,c,y)=>[w.x+w.ux*a-w.uz*c,y,w.z+w.uz*a+w.ux*c]; W.night=false; if(W.tp) W.act('tp'); if(!p.fly) W.act('fly'); const v=(${fn})(w,S,at); Object.assign(p,{x:v[0],y:v[1],z:v[2],vy:0,yaw:Math.atan2(v[3]-v[0],v[5]-v[2]),pitch:Math.atan2(v[4]-v[1],Math.hypot(v[3]-v[0],v[5]-v[2]))}); return 1 })()`;
const SETTLE = [LOAD, 'wait:20000', LOAD, 'wait:8000'];
const shot = (name, title, fn, note) => ({ name, title, note, steps: [CAM(fn), ...SETTLE] });
export default {
  scenes: [
    { id: 'falls', start: [...game(P, 2), 'G.Quality.lock = 5; 1'], shots: [
      shot('fall-gorge', 'A waterfall from the mouth of its gorge: the water falls down the head wall into the plunge pool and runs out along the floor', '(w, S, at) => [...at(w.L - 6, 3, S.lp + 14), ...at(2, 0, (w.top + S.lp) / 2)]', 2),
      shot('fall-side', 'The same fall from the side: nothing stands over the slope, the gorge is cut into it', '(w, S, at) => [...at(40, 120, w.top + 30), ...at(10, 0, (w.top + S.lp) / 2)]', 3),
      shot('fall-brook', 'Above the lip: the brook comes down the slope from its source and goes over the edge', '(w, S, at) => { const P = S.P, i = S.up >> 1; return [P[0] - w.ux * 14 + w.uz * 10, P[2] + 16, P[1] - w.uz * 14 - w.ux * 10, ...at(6, 0, w.top - 6)]; }', 2),
    ] },

  ],
};
