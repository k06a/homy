// every home has its residents: flats on every storey, offices that hire by their floors, the residents' cars at the kerbs, drivers at the wheel
import { game, TOWN } from './lib.mjs';
const SETH = `const setH=t=>{const W=G.Walk,L=G.Life,h0=L.hourOf(W.dayT||0);let d=0;while(L.hourOf(d+1)<t&&d<1e5)d++;W.dayT=d;L.T+=t-h0;L.h=t;};`;
// the nearest city (else town), on a working day at the hour h
const town = h => [`(()=>{const W=G.Walk,w=W.w,p=W.p; let s=null; for(let gz=-6;gz<=6;gz++)for(let gx=-6;gx<=6;gx++){const q=G.Settle.cell(w.T,gx,gz).s; if(q&&q.kind>=1&&(!s||q.kind>s.kind||q.kind===s.kind&&Math.hypot(q.x,q.z)<Math.hypot(s.x,s.z))) s=q;} W.night=false; p.fly=true; p.x=s.x+20; p.z=s.z+20; p.y=s.y+30; for(let i=0;i<9&&((G.Folk.dayN()%7)+7)%7!==1;i++) G.Life.T+=24; ${SETH} setH(${h}); G.__s=s; return s.name+' '+s.kind})()`, 'wait:16000'];
const run = n => `(()=>{const W=G.Walk,p=W.p,x=p.x,y=p.y,z=p.z; for(let i=0;i<${n};i++){W.update(1/30); p.x=x; p.y=y; p.z=z; p.vy=0} return 1})()`;
const hour = h => `(()=>{${SETH} setH(${h}); return 1})()`;
// the camera over a point, from the south-east
const over = (expr, up, back) => `(()=>{const q=(${expr}); if(!q) return 0; const p=G.Walk.p; p.x=q.x+${back}; p.z=q.z+${back}; p.y=G.__s.y+${up}; p.yaw=Math.atan2(-1,-1); p.pitch=-${(Math.atan2(up, back * 1.414)).toFixed(2)}; return 1})()`;
// the tallest building with flats: its way in
const tall = `G.Folk.P.dws.slice().sort((a,b)=>b.n-a.n)[0]`;
// a resident's car that is driving now (or soon): the camera behind it, the card of its driver
const drive = () => `(()=>{const F=G.Folk,P=F.P,W=G.Walk,o={}; for(let n=0;n<240;n++){ const D=F.dayN(),h=G.Life.h; for(const ag of P.own){ F.budget=1e9; const c=F.carAt(P,ag,D,h+.03,null,o); if(c&&c.mv){ F.budget=1e9; const c2=F.carAt(P,ag,D,h+.06,null,{}); if(!c2||!c2.mv) continue; const p=W.p; p.x=c.x+16; p.z=c.z+16; p.y=G.__s.y+18; p.yaw=Math.atan2(-1,-1); p.pitch=-.55; G.__ag=ag; return h } } for(let i=0;i<20;i++) W.update(1/30) } return 0})()`;
// where most of the residents' cars drive now: the camera over that point
const busy = `(()=>{const F=G.Folk,P=F.P,D=F.dayN(),h=G.Life.h,L=[]; for(const ag of P.own){ F.budget=1e9; const c=F.carAt(P,ag,D,h,null,{}); if(c&&c.mv) L.push([c.x,c.z]); } let b=null,bn=0; for(const a of L){ let n=0; for(const q of L) if(Math.hypot(a[0]-q[0],a[1]-q[1])<90) n++; if(n>bn){bn=n;b=a} } if(!b) return 0; const p=G.Walk.p; p.x=b[0]+55; p.z=b[1]+55; p.y=G.__s.y+60; p.yaw=Math.atan2(-1,-1); p.pitch=-.62; return bn})()`;
const sun = `(()=>{G.Wx.hold=0; G.Wx.setMode(1); return 1})()`;
export default {
  start: [...game(TOWN, 20261133), sun, ...town(7.15)],
  shots: [
    { name: 'tower-flats', note: 1, title: 'A tower over a row of shops: a family in every flat, the card shows who lives there and their plan for the day', steps: [hour(7.7), over(tall, 34, 70), run(60), `(()=>{const F=G.Folk,d=${tall},ag=F.P.folk.find(a=>a.hh.home.d===d&&a.hh.fl>2)||F.P.folk.find(a=>a.hh.home.d===d); if(ag) G.Who.open(F.P,ag); return 1})()`, run(6), 'wait:20000'] },
    { name: 'rush-hour', note: 2, title: 'Eight in the morning: residents drive to work, the driver at the wheel of every car', steps: [`(()=>{G.Who.close(); return 1})()`, hour(7.9), drive(), run(30), `(()=>{G.Who.open(G.Folk.P,G.__ag); return 1})()`, run(6), 'wait:15000'] },
    { name: 'street-morning', note: 2, title: 'A street of the town at the rush hour, from above: people on the sidewalks and cars of the residents in the lanes', steps: [`(()=>{G.Who.close(); return 1})()`, hour(8.05), busy, run(60), busy, 'wait:30000'] },
    { name: 'street-evening', note: 3, title: 'Half past five: the residents drive home from work and park at their houses', steps: [hour(17.45), busy, run(60), busy, 'wait:30000'] },
  ],
};
