// planned towns: districts, offices, bars, residents' car parks, people who drive to work and back
import { game, TOWN } from './lib.mjs';
// the nearest town, on a working day at the hour h
const town = h => [`(()=>{const W=G.Walk,w=W.w,p=W.p; let s=null; for(let gz=-6;gz<=6;gz++)for(let gx=-6;gx<=6;gx++){const q=G.Settle.cell(w.T,gx,gz).s; if(q&&q.kind>=1&&(!s||Math.hypot(q.x,q.z)<Math.hypot(s.x,s.z))) s=q;} W.night=false; p.fly=true; p.x=s.x+20; p.z=s.z+20; p.y=s.y+30; for(let i=0;i<9&&((G.Folk.dayN()%7)+7)%7!==1;i++) G.Life.T+=24; ${SETH} setH(${h}); G.__s=s; return s.name})()`, 'wait:16000'];
const SETH = `const setH=t=>{const W=G.Walk,L=G.Life,h0=L.hourOf(W.dayT||0);let d=0;while(L.hourOf(d+1)<t&&d<1e5)d++;W.dayT=d;L.T+=t-h0;L.h=t;};`;
const run = n => `(()=>{const W=G.Walk,p=W.p,x=p.x,y=p.y,z=p.z; for(let i=0;i<${n};i++){W.update(1/30); p.x=x; p.y=y; p.z=z; p.vy=0} return 1})()`;
const hour = h => `(()=>{${SETH} setH(${h}); return 1})()`;
// the camera over a place, looking at it from the south-east
const over = (expr, up, back) => `(()=>{const q=(${expr}); if(!q) return 0; const p=G.Walk.p; p.x=q.x+${back}; p.z=q.z+${back}; p.y=G.__s.y+${up}; p.yaw=Math.atan2(-1,-1); p.pitch=-${(Math.atan2(up, back * 1.414)).toFixed(2)}; return 1})()`;
// the first moment from hour h0 when a resident's car drives: the clock is set a little into the drive, the driver's card opens
const drive = () => `(()=>{const F=G.Folk,P=F.P,W=G.Walk,o={}; for(let n=0;n<240;n++){ const D=F.dayN(),h=G.Life.h; for(const ag of P.own){ F.budget=1e9; const c=F.carAt(P,ag,D,h+.03,null,o); if(c&&c.mv){ F.budget=1e9; const c2=F.carAt(P,ag,D,h+.06,null,{}); if(!c2||!c2.mv) continue; const p=W.p; p.x=c.x+26; p.z=c.z+26; p.y=G.__s.y+38; p.yaw=Math.atan2(-1,-1); p.pitch=-.75; G.__ag=ag; return h } } for(let i=0;i<20;i++) W.update(1/30) } return 0})()`;
export default {
  start: [...game(TOWN, 20261133), ...town(10.5)],
  shots: [
    { name: 'districts', title: 'A planned town from above: the centre, the business quarter with offices and workshops, residential quarters with a grocery and car parks of their own', steps: [`(()=>{const p=G.Walk.p,s=G.__s; p.x=s.x+s.R*.5; p.z=s.z+s.R*.5; p.y=s.y+s.R*.55; p.yaw=Math.atan2(-1,-1); p.pitch=-.62; return 1})()`, 'wait:45000'] },
    { name: 'office', title: 'The business quarter at half past ten: offices with people at their desks, the staff car park beside them', steps: [over(`G.Folk.P.shops.find(s=>s.kind==='office')`, 70, 50), run(60), 'wait:20000'] },
    { name: 'home-lot', title: 'Seven in the morning in a residential quarter: the small car park by the houses, both cars belong to neighbours and stand nose in in their own stalls; by half past ten they are at work', steps: [hour(6.6), over(`G.Folk.P.parking.filter(l=>l.nOwn>1).sort((a,b)=>b.stalls.length-a.stalls.length)[0]`, 55, 30), run(60), 'wait:20000'] },
    { name: 'commute', title: 'Morning: a resident backs out of the stall and drives to work; the card shows whose car it is and where it goes', steps: [hour(7.3), drive(), run(24), `(()=>{G.Who.open(G.Folk.P,G.__ag); return 1})()`, run(6), 'wait:15000'] },
    { name: 'evening-bar', title: 'Evening in the leisure quarter: the bar is open, people come after work', steps: [`(()=>{G.Who.close(); return 1})()`, hour(19.2), over(`G.Folk.P.shops.find(s=>s.kind==='bar')||G.Folk.P.shops.find(s=>s.kind==='cafe')`, 90, 70), run(90), 'wait:20000'] },
  ],
};
