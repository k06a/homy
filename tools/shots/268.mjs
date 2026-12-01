// town houses furnished inside (49_dwell.js): rooms, stairs between floors, offices; café terraces with guests and parasols in the rain
import { game, TOWN, LOAD } from './lib.mjs';
const SETH = `const setH=t=>{const W=G.Walk,L=G.Life,h0=L.hourOf(W.dayT||0);let d=0;while(L.hourOf(d+1)<t&&d<1e5)d++;W.dayT=d;L.T+=t-h0;L.h=t;};`;
// the nearest town on a working day at the hour h
const town = h => `(()=>{const W=G.Walk,w=W.w,p=W.p; let s=null; for(let gz=-6;gz<=6;gz++)for(let gx=-6;gx<=6;gx++){const q=G.Settle.cell(w.T,gx,gz).s; if(q&&q.kind>=1&&(!s||Math.hypot(q.x,q.z)<Math.hypot(s.x,s.z))) s=q;} W.night=false; p.fly=true; p.x=s.x+20; p.z=s.z+20; p.y=s.y+30; for(let i=0;i<9&&((G.Folk.dayN()%7)+7)%7!==1;i++) G.Life.T+=24; ${SETH} setH(${h}); G.__s=s; return s.name})()`;
const hour = h => `(()=>{${SETH} setH(${h}); return 1})()`;
// the building nearest to the centre of the nearest town that has one passing the test f(b, d) (d = its plan of rooms and stairs)
const pick = f => `(()=>{const w=G.Walk.w,f=${f},T=[]; for(let gz=-6;gz<=6;gz++)for(let gx=-6;gx<=6;gx++){const q=G.Settle.cell(w.T,gx,gz).s; if(q&&q.kind>=1) T.push(q);} T.sort((a,b)=>Math.hypot(a.x,a.z)-Math.hypot(b.x,b.z)); for(const s of T){ const P=G.Settle.plan(w,s); const bs=P.bld.filter(b=>G.Dwell.lay(P,b)&&f(b,b.dw)).sort((a,b)=>Math.hypot((a.x0+a.x1)/2-s.x,(a.z0+a.z1)/2-s.z)-Math.hypot((b.x0+b.x1)/2-s.x,(b.z0+b.z1)/2-s.z)); if(bs.length){ G.__s=s; G.__b=bs[0]; return s.name+' '+bs.length; } } return 0})()`;
// stand at the local cell (u, w) of storey i of the picked building (u along the front, w into it), feet dy above the floor, looking at (u2, w2)
const at = (u, w, i, u2, w2, dy, pitch) => `(()=>{const W=G.Walk,p=W.p,d=G.__b.dw,s=G.__s; const U=x=>x<0?d.len+x:x, E=x=>x<0?d.dep+x:x; const q=d.pt(U(${u}),E(${w})), t=d.pt(U(${u2}),E(${w2})); p.fly=true; p.x=q[0]+.5; p.z=q[1]+.5; p.y=s.y+d.base.y0+${i}*d.fh+${dy}; p.vy=0; p.yaw=Math.atan2(t[0]-q[0],t[1]-q[1]); p.pitch=${pitch}; return 1})()`;
// run the world (furniture comes in near the player) without moving
const run = n => `(()=>{const W=G.Walk,p=W.p,x=p.x,y=p.y,z=p.z; for(let i=0;i<${n};i++){W.update(1/30); p.x=x; p.y=y; p.z=z; p.vy=0} return 1})()`;
// the café with a parasol and the most guests at its tables outside (the nearest towns, the next week), then the day and the hour when most of them sit there
// (the days of the people are fixed by the seed); the camera looks at that terrace
const guests = (up, back) => `(()=>{const F=G.Folk,w=G.Walk.w,D0=F.dayN(); const T=[]; for(let gz=-6;gz<=6;gz++)for(let gx=-6;gx<=6;gx++){const q=G.Settle.cell(w.T,gx,gz).s; if(q&&q.kind>=1) T.push(q);} T.sort((a,b)=>Math.hypot(a.x,a.z)-Math.hypot(b.x,b.z));
  let best=null; for(const s of T.slice(0,3)){ const P=G.Settle.plan(w,s),pop=F.pop(P,s); for(const c of P.shops) c.inn||(c.inn=G.Venue.inner(P,c)); const n=new Map();
    for(let dd=0;dd<7;dd++) for(const ag of pop){ const day=F.day(P,ag,D0+dd); for(const v of day.V){ const c=v.p&&v.p.sh; if(!c||!v.sit||v.job||!c.inn.spots.out.length||v.s<8.2||v.s>20.5) continue; const k=c.x+','+c.z+','+dd; const e=n.get(k)||{c,s,P,pop,dd,n:0}; e.n++; n.set(k,e); } }
    for(const e of n.values()){ e.k=(e.c.inn.umb.length?1000:0)+e.n; if(!best||e.k>best.k) best=e; } }
  if(!best) return 0; const {c,s,P,pop,dd}=best, D=D0+dd, out=c.inn.spots.out, H=new Map();
  for(const ag of pop){ const day=F.day(P,ag,D); for(const v of day.V){ if(!v.p||v.p.sh!==c||!v.sit) continue; for(let h=Math.max(8,Math.ceil(v.dep*10)/10);h<=Math.min(21,v.t+.5);h+=.1){ F.budget=1e9; const st=F.state(P,ag,D,h); if(st&&st.seat&&out.includes(st.seat)){ const k=Math.round(h*10); H.set(k,(H.get(k)||0)+1); } } } }
  let bh=0,bn=0; for(const [k,m] of H) if(m>bn){bn=m;bh=k/10;} G.Life.T+=24*dd; ${SETH} setH(bn?bh:13); G.__s=s; G.__c=c;
  const m=c.inn.umb[0], u=m?{x:m[0],z:m[1]}:out[0], nx=-(c.dir===1?-1:c.dir===3?1:0), nz=-(c.dir===0?1:c.dir===2?-1:0), p=G.Walk.p; p.fly=true; p.x=u.x+nx*${back}+nz*${back}*.5; p.z=u.z+nz*${back}-nx*${back}*.5; p.y=s.y+c.v.y0+${up}; p.yaw=Math.atan2(u.x-p.x,u.z-p.z); p.pitch=-Math.atan2(${up}-4,${back});
  return c.kind+' '+s.name+' day+'+dd+' '+bh+'h guests '+bn})()`;
export default {
  start: [...game(TOWN, 20261133), town(13), 'wait:3000'],
  shots: [
    { name: 'living', title: 'A town house from inside: furnished rooms and the stairs going up at the back', steps: [pick('(b,d)=>d.st&&!b.shop&&d.n>=3'), at(3, 3, 0, -6, -6, .5, -.2), LOAD, run(90), 'wait:20000'] },
    { name: 'stairs', title: 'Upstairs: a bedroom by the stairwell, the railing round the opening and the next flight going up', steps: [at(-14, 4, 1, -3, -3, 1, -.4), LOAD, run(90), 'wait:20000'] },
    { name: 'flat', title: 'A bigger block cut into rooms by partitions with doorways, each furnished for its purpose', steps: [pick('(b,d)=>d.cuts.length>=1&&!b.shop&&b!==G.__b'), at(3, 3, 0, -4, -6, .5, -.2), LOAD, run(90), 'wait:20000'] },
    { name: 'terrace', title: 'A café terrace: guests at the tables on the pavement (and inside), one person to a chair', steps: [guests(16, 24), LOAD, `(()=>{G.Dwell.terrTick(G.Walk.w,G.Walk.p); return 1})()`, run(150), 'wait:25000'] },
    { name: 'rain', title: 'The same terrace in the rain: the parasol over the table opens', steps: [`(()=>{G.Wx.hold=0; G.Wx.setMode(3); return 1})()`, run(30), `(()=>{G.Dwell.terrTick(G.Walk.w,G.Walk.p); return 1})()`, run(90), 'wait:25000'] },
  ],
};
