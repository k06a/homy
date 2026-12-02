// v415: fairs and holidays on the world calendar (79_fair.js): four holidays a year for everybody and a town day of its own; on a fair
// day market stalls stand round the square with goods of the season, garlands (bunting, lanterns of the region) hang between them and
// the residents come by their own plans (FOLK_DO rows 'fair', 'fw'); on the town day and the summer and winter feasts fireworks at night.
import { LOAD } from './lib.mjs';
import base from './365.mjs';
// of the towns around, the nearest with room for a fair; then the next holiday of it (with fireworks if fw)
const NEAR = `window.NEARS=()=>{ const w=G.Walk.w,L=[]; for(let gz=-5;gz<=5;gz++)for(let gx=-5;gx<=5;gx++){const s=G.Settle.cell(w.T,gx,gz).s; if(s&&s.kind>=1) L.push(s);} return L.sort((a,b)=>Math.hypot(a.x,a.z)-Math.hypot(b.x,b.z)); };
 window.TAKE=b=>{ const w=G.Walk.w; window.S0=b; window.PL=()=>{ const P=G.Settle.plan(w,b); if(!P.folk) G.Folk.pop(P,b); return P; }; window.FS=G.Fest.site(PL()); const p=G.Walk.p; p.x=b.x; p.z=b.z; p.y=b.y+60; };`.replace(/\n/g, ' ');
// of the towns around, the nearest with room for a fair (each town is populated only when it is its turn: a plan with its residents is heavy)
const PICK = `(()=>{ ${NEAR} for(const s of NEARS()){ const P=G.Settle.plan(G.Walk.w,s); if(!P.folk) G.Folk.pop(P,s); const fs=G.Fest.site(P); if(fs&&fs.fair.length>=3){ TAKE(s); return s.name+' stalls '+FS.fair.length; } } return 'none' })()`;
const HOLI = (fw, h) => `(()=>{ for(let k=0;k<60;k++){ const D=G.Folk.dayN(), q=G.Fair.day(S0,D); if(q&&(!${fw}||q.fw)){ setH(${h}); return q.e+' D'+D; } DAY(1); } return 'no holiday' })()`;
// let the world run with the camera up (the stalls come only where nobody looks), then frame the square
const RUN = n => `(()=>{ const p=G.Walk.p,c=G.Walk.cam,bv=c.boxVisible; c.boxVisible=()=>false; STEP(${n},()=>{UP(); p.vy=0;}); c.boxVisible=bv; return 'stalls '+(G.Fair.o?G.Fair.o.u.length:0)+' deco '+(G.Fair.dc?G.Fair.dc.length:0) })()`;
const SQUARE = (d, h, da) => `(()=>{ const f=FS; const A=CLR(f.cx,S0.y,f.cz,${d},${h},${da}); STEP(150,()=>LOOK(f.cx,S0.y,f.cz,A[1],A[2],A[0])); let n=0; for(const c of G.Folk.act.values()) if(c.aid==='fair'&&!c.away) n++; return 'at the fair '+n })()`;
const STALL = (d, h) => `(()=>{ const k=FS.fair[0]; const A=CLR(k.x,S0.y,k.z,${d},${h},k.yaw+.6); STEP(90,()=>LOOK(k.x,S0.y,k.z,A[1],A[2],A[0])); return 'stall' })()`;
const SKY = (d, h, up) => `(()=>{ const f=FS,p=G.Walk.p,a=Math.atan2(S0.x-f.cx,S0.z-f.cz)+.4; STEP(150,()=>{ p.fly=true; p.x=f.cx+Math.sin(a)*${d}; p.z=f.cz+Math.cos(a)*${d}; p.y=S0.y+${h}; p.vy=0; p.yaw=a+Math.PI; p.pitch=${up}; }); let n=0; for(const c of G.Folk.act.values()) if(c.aid==='fw'&&!c.away) n++; return 'watching '+n+' shells '+G.Fair.pend.length })()`;
// the post (79_post.js): the nearest town with post boxes and a way for the post van
const PICKP = `(()=>{ for(const s of NEARS()){ const P=G.Settle.plan(G.Walk.w,s); if(!P.folk) G.Folk.pop(P,s); const fs=G.Fest.site(P); if(fs&&fs.pb&&fs.pb.length>=2&&G.Post.plan(P)){ TAKE(s); return s.name+' boxes '+FS.pb.length; } } return 'none' })()`;
// a working day; the first visit of the day whose place is a post box (who: 'letter' — a resident, 'mail' — the postman)
const VISIT = who => `(()=>{ const P=PL(); for(let k=0;k<14;k++){ const D=G.Folk.dayN(); if(((D%7)+7)%7<5){ let b=null; for(const ag of P.folk){ const isM=ag.job&&ag.job.k==='mail'; if((${JSON.stringify(who)}==='mail')!==isM) continue; for(const v of G.Folk.day(P,ag,D).V) if(v.p&&v.p.pbox&&(isM||v.id==='letter')&&v.s>9&&v.s<18&&(!b||v.s<b.s)) b=v; } if(b){ window.VB=b.p.pbox; setH(b.s+.012); return 'at '+b.s.toFixed(2)+' D'+D; } } DAY(1); } return 'none' })()`;
const BOX = (d, h, da) => `(()=>{ const b=VB; const A=CLR(b.x,S0.y,b.z,${d},${h},b.yaw+${da}); STEP(30,()=>LOOK(b.x,S0.y,b.z,A[1],A[2],A[0])); let n=0; for(const c of G.Folk.act.values()) if(!c.away&&Math.hypot(c.x-b.x,c.z-b.z)<4) n++; return 'by the box '+n })()`;
const VAN = `(()=>{ const P=PL(), p=G.Walk.p; p.fly=true; p.x=S0.x; p.z=S0.z; p.y=S0.y+60;   /* the van comes where nobody is near */ for(let k=0;k<7;k++){ const D=G.Folk.dayN(), v=G.Post.van(P,D); if(v&&((D%7)+7)%7<5){ setH(v.ta+.06); return 'van at '+v.ta.toFixed(2)+' D'+D; } DAY(1); } return 'no van' })()`;
const VANLOOK = (d, h) => `(()=>{ const c=G.Post.car; if(!c) return 'no van'; const A=CLR(c.x,S0.y,c.z,${d},${h},c.yaw+2.2); STEP(30,()=>LOOK(c.x,S0.y,c.z,A[1],A[2],A[0])); return 'van v '+c.v.toFixed(1)+' to the office '+Math.round(Math.hypot(c.x-G.Post.office(PL()).x,c.z-G.Post.office(PL()).z)) })()`;
export default {
  scenes: [
    { id: 'fair', start: base.start, shots: [
      { name: 'fair', title: 'A fair day: market stalls round the square with goods of the season, bunting between them, the townsfolk come to the fair', steps: [PICK, 'wait:6000', LOAD, LOAD, HOLI(0, 12.5), RUN(60), 'wait:4000', SQUARE(60, 34, .7), LOAD, 'wait:5000'] },
      { name: 'fair-stall', title: 'A stall up close: the vendor behind the counter, the customers in front of it', steps: [STALL(22, 12), 'wait:4000'] },
      { name: 'fireworks', title: 'The town day ends with fireworks over the square: rings, balls and willows of sparks, the crowd looks up and cheers', steps: [HOLI(1, 22.08), RUN(40), 'wait:3000', SKY(95, 10, .62), 'wait:2500'] },
    ] },
    // (a fresh browser: a session that has populated a few towns runs short of memory)
    { id: 'post', start: [...base.start, `(()=>{ ${NEAR} return 1 })()`], shots: [
      { name: 'post-box', title: 'A post box in the colour of the town\'s post: a resident posts a letter', steps: [PICKP, 'wait:6000', LOAD, LOAD, VISIT('letter'), RUN(30), 'wait:3000', BOX(20, 11, 1.1), 'wait:3000'] },
      { name: 'postman', title: 'After the round of doors the postman empties the post boxes and takes the letters to the post office', steps: [VISIT('mail'), RUN(30), 'wait:3000', BOX(16, 9, .9), 'wait:3000'] },
      { name: 'post-van', title: 'Every working morning the post van brings the parcels to the kerb by the post office', steps: [VAN, RUN(200), 'wait:3000', VANLOOK(30, 14), LOAD, 'wait:4000'] },
    ] },
  ],
};
