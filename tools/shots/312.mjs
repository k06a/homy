// v312: people with character (79_mind.js): two axes, "I" and "We", tilt, fatigue, rest, anger and fear; speech by the method,
// toys and things for 22 new pastimes, old people slower with a walking stick, reactions to the horn, a rushing car and a blast.
import { game, TOWN } from './lib.mjs';
const SETH = `window.setH=t=>{const W=G.Walk,L=G.Life,h0=L.hourOf(W.dayT||0);let d=0;while(L.hourOf(d+1)<t&&d<1e5)d++;W.dayT=d;L.T+=t-h0;L.h=t;};`;
// the nearest town; clear sky; no eruptions in the frame; helpers to find a resident busy with a pastime and to frame them
const PREP = `(()=>{ ${SETH} const W=G.Walk,w=W.w,p=W.p; let s=null; for(let gz=-6;gz<=6;gz++)for(let gx=-6;gx<=6;gx++){const q=G.Settle.cell(w.T,gx,gz).s; if(q&&q.kind>=1&&(!s||Math.hypot(q.x,q.z)<Math.hypot(s.x,s.z))) s=q;}
 W.night=false; p.fly=true; p.x=s.x+20; p.z=s.z+20; p.y=s.y+30; setH(13); G.Wx.setMode(1); G.Quality.lock=3; const E=G.Evt,e0=E.emit; E.emit=function(o){return o&&o.k==='erupt'?null:e0.call(this,o)}; for(const e of E.list) if(e.k==='erupt') E.end(e); if(G.Fp) G.Fp.on=false; G.Law.harm=()=>false;
 window.STEP=(n,f)=>{for(let i=0;i<n;i++){W.update(1/30); f&&f();}};
 window.FIND=(ids,skip=0)=>{const F=G.Folk,P=F.P,D=F.dayN(); let k0=0; for(const id of ids.split(','))for(const ag of P.folk){const V=F.day(P,ag,D).V; for(const v of V){ if(v.id===id&&v.t-v.s>.4&&v.s>8.5&&v.s<16.5){ if(k0++<skip) break; const t=v.s+.1+(v.t-v.s)*.25; setH(t); const q=v.p||{x:s.x,z:s.z}; p.x=q.x+10; p.z=q.z+10; p.y=(F.P.y||s.y)+8; window.A=ag; STEP(40); return ag.full}}} return 'none'};
 window.ME=()=>G.Folk.act.get(A.i);
 window.BLK=(x,y,z,tx,ty,tz)=>{const n=Math.ceil(Math.hypot(tx-x,ty-y,tz-z)); let k=0; for(let a=-2;a<=2;a++)for(let b=-2;b<=2;b++)for(let e=-3;e<=2;e++) if(w.get(Math.floor(x)+a,Math.floor(y)+e,Math.floor(z)+b)) k+=3; for(let i=1;i<n-2;i++){const f=i/n; for(const dy of [0,-3,3]) if(w.get(Math.floor(x+(tx-x)*f),Math.floor(y+dy+(ty-y)*f),Math.floor(z+(tz-z)*f))) k++;} return k};
 window.FRAME=(d,h,a,lift=0,pt=null,span=3.3)=>{const c=ME(); if(!c) return; const ty=c.y+(c.ht||8.3)*.6+lift; if(window.FK!==A.i+':'+d){ window.FK=A.i+':'+d; let best=1e9; for(let j=0;j<24;j++){const da=(j%2?-1:1)*Math.ceil(j/2)*.27; if(Math.abs(da)>span) continue; const yy=c.yaw+a+da, e=BLK(c.x+Math.sin(yy)*d,c.y+h+6,c.z+Math.cos(yy)*d,c.x,ty,c.z)+Math.abs(da)*.3; if(e<best){best=e; window.FA=c.yaw+a+da;}} }
  const yy=FA; p.x=c.x+Math.sin(yy)*d; p.z=c.z+Math.cos(yy)*d; p.y=c.y+h; p.vy=0; p.yaw=Math.atan2(c.x-p.x,c.z-p.z); p.pitch=pt!=null?pt:Math.atan2(ty-G.Walk.eyeY,d);};
 window.FRAMEK=(d)=>{const c=ME(); if(!c||!c.toy) return; const t=c.toy, mx=(c.x+t.x)/2, mz=(c.z+t.z)/2, my=c.y+11, ang=Math.atan2(t.x-c.x,t.z-c.z); if(window.FK!=='k'+A.i){ window.FK='k'+A.i; let best=1e9; for(const sd of [1,-1]) for(const da of [0,.3,-.3,.6,-.6]){const yy=ang+sd*Math.PI/2+da, e=BLK(mx+Math.sin(yy)*d,my,mz+Math.cos(yy)*d,c.x,c.y+5,c.z)+BLK(mx+Math.sin(yy)*d,my,mz+Math.cos(yy)*d,t.x,t.y,t.z); if(e<best){best=e; window.FA=yy;}} }
  p.x=mx+Math.sin(FA)*d; p.z=mz+Math.cos(FA)*d; p.y=my-6; p.vy=0; p.yaw=Math.atan2(mx-p.x,mz-p.z); p.pitch=Math.atan2(my-G.Walk.eyeY,d);};
 window.FINDW=()=>{const F=G.Folk,P=F.P,D=F.dayN(); let n=0; for(const ag of P.folk){ if(ag.role!=='o'||n++>40) continue; const V=F.day(P,ag,D).V; for(let k=1;k<V.length;k++){const v=V[k],q=v.p||ag.home||P; if(v.s<8||v.s>19) continue; window.WT=v.s-.03; setH(WT); p.x=q.x+10; p.z=q.z+10; p.y=(F.P.y||s.y)+8; window.A=ag; STEP(30); const c=ME(); if(c&&c.gait>.3&&!c.inst.legs&&G.Mind.of(c).cane&&!c.bag?.on) return ag.full}} return 'none'};
 return s.name })()`.replace(/\n/g, ' ');
const look = (id, d, h, a, lift = 0, skip = 0, n = 150) => [`FIND('${id}',${skip})`, 'wait:6000', `(()=>{ STEP(${n},()=>FRAME(${d},${h},${a},${lift})); const c=ME(); return c?c.aid:'none' })()`];
const card = `(()=>{ const c=ME(); if(c){ G.Who.open(G.Folk.P,c.ag); G.Who.follow(false); } STEP(20,()=>FRAMEK(42)); return 1 })()`;
const close = '(()=>{ G.Who.close(); G.Mind.bubs.length=0; return 1 })()';
export default {
  start: [...game(TOWN, 20261129), PREP, 'wait:12000'],
  shots: [
    { name: 'kite', title: 'A kid flies a kite in the park; the card shows the character: the steps of "I" and "We", the tilt, mischief, the mood and energy', steps: [
      `FIND('kite')`, 'wait:6000', `(()=>{ STEP(150,()=>FRAMEK(42)); return ME()?ME().aid:'none' })()`, card, `(()=>{ G.Mind.say(ME(),'hi',11,true); STEP(4,()=>FRAMEK(42)); return 1 })()`, 'wait:3000'] },
    { name: 'squirt', title: 'Kids at play (water pistols, a ball, soap bubbles); a kid greets the player in their own way', steps: [close, `FIND('squirt,bubbles,ball')`, 'wait:6000', `(()=>{ const c=ME(); if(c){ G.Who.open(G.Folk.P,c.ag); G.Who.follow(true); G.Who.d=14; } STEP(90); G.Mind.say(ME(),'hi',5,true); STEP(4); return c?c.aid:'none' })()`, 'wait:3000'] },
    { name: 'grandpa', title: 'A grandpa reads the paper on a bench; the wise answer with wisdom', steps: [close, ...look('paper,knit,chess', 20, 0, .5), `(()=>{ G.Mind.say(ME(),'rest',3,true); STEP(6,()=>FRAME(20,0,.5)); return 1 })()`, 'wait:3000'] },
    { name: 'cane', title: 'The old walk more slowly, bent a little forward, with a walking stick', steps: [close, `FINDW()`, 'wait:6000', `(()=>{ setH(WT); STEP(10); const c=ME(); if(c){ G.Who.open(G.Folk.P,c.ag); G.Who.follow(true); G.Who.d=14; } STEP(60); document.getElementById('who')?.classList.add('hidden'); return c?c.gait.toFixed(2)+' '+c.ag.role:'none' })()`, 'wait:2500'] },
    { name: 'guitar', title: 'Somebody plays the guitar for passers-by on a bench', steps: [close, ...look('guitar', 13, 2, .4), `(()=>{ G.Mind.say(ME(),'rest',9,true); STEP(6,()=>FRAME(13,2,.4)); return 1 })()`, 'wait:3000'] },
    { name: 'horn', title: 'A horn: each answers from the step of their character, a frightened kid jumps aside', steps: [close, ...look('chess,paper', 26, 3, 0), `(()=>{ const c=ME(),p=G.Walk.p; G.Mind.horn(p.x,p.z,p.yaw); STEP(20,()=>FRAME(26,3,0)); return G.Mind.bubs.length })()`, 'wait:3000'] },
    { name: 'blast', title: 'A blast nearby: fear drops people to earlier steps, they run and call for help', steps: [close, ...look('yoga,taichi,watch,ball,bubbles', 30, 6, .8), `(()=>{ const c=ME(); G.Boom.add(Math.floor(c.x+12),Math.floor(c.y),Math.floor(c.z+12),2,.1,false); STEP(12,()=>FRAME(32,8,.8)); return G.Mind.bubs.length })()`, 'wait:3000'] },
  ],
};
