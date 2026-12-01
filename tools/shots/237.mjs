// regional town cultures (36_cult.js, GENV.gw 9), build 237: towns near one home in different cultures, each with its own genes
import { game, TOWN, LOAD } from './lib.mjs';
const SETH = `const setH=t=>{const W=G.Walk,L=G.Life,h0=L.hourOf(W.dayT||0);let d=0;while(L.hourOf(d+1)<t&&d<1e5)d++;W.dayT=d;L.T+=t-h0;L.h=t;};`;
// the nearest town (or city) of culture cu; the camera over its centre from the south-east, f — how far out (in radii), up — how high
const town = (cu, f = .62, up = .42, kind = 1) => `(()=>{const W=G.Walk,w=W.w,p=W.p,d=q=>Math.hypot(q.x-p.x,q.z-p.z); let s=null; for(let gz=-7;gz<=7;gz++)for(let gx=-7;gx<=7;gx++){const q=G.Settle.cell(w.T,gx,gz).s; if(q&&q.kind>=${kind}&&q.cu==='${cu}'&&(!s||Math.hypot(q.x,q.z)<Math.hypot(s.x,s.z))) s=q;} if(!s) return 'none'; ${SETH} setH(11); W.night=false; p.fly=true; p.x=s.x+s.R*${f}; p.z=s.z+s.R*${f}; p.y=s.y+s.R*${up}; p.vy=0; p.yaw=Math.atan2(-1,-1); p.pitch=-Math.atan2(${up},${f}*1.414); G.__s=s; return s.name})()`;
const shot = (cu, title, f, up, kind) => ({ name: cu, title, steps: [town(cu, f, up, kind), 'wait:20000', LOAD, 'wait:15000'] });
export default {
  start: [...game(TOWN, 20261139)],
  shots: [
    shot('fachwerk', 'A half-timbered town of the meadows: the region around home builds in this culture, so the next towns look alike but each has its own tint and heights'),
    shot('medina', 'Over the hills, in the desert: a medina of earth walls, courts and flat roofs, with a mosque by the square'),
    shot('cycladic', 'On the coast: a Cycladic town of white cubes with blue shutters and domes'),
    shot('slavic', 'A Slavic wooden city: log houses with carved white frames, green, red and blue metal roofs, an Orthodox church with onion domes', .62, .42, 2),
    shot('nordmod', 'A Scandinavian modern town: white plaster, larch and black boards, flat and steep roofs, big windows'),
  ],
};
