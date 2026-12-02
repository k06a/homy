// v353: a dog or a cat on the leash (79_leash.js): the green button next to the pet, a rope of 20 cm voxels that sags and pulls,
// the dog that sniffs and tugs, the cat that digs in; townsfolk who walk their dogs keep off the walls.
import { game, TOWN } from './lib.mjs';
// the player's dog d; run s seconds of the game with the joystick at (jx, jz); stand somewhere; look at a point
const PRE = `const W=G.Walk,p=W.p,w=W.w,F=G.Fauna,L=G.Leash,d=F.list.find(c=>c.it.id==='pet_dog'&&c.own),run=(s,jx,jz)=>{W.joy=[jx||0,jz||0];for(let i=0;i<s*60;i++)W.update(1/60);W.joy=[0,0]},`
  + `stand=(x,z,yaw,pitch)=>{p.fly=false;p.x=x;p.z=z;p.vy=0;p.yaw=yaw;p.pitch=pitch;},put=(c,x,z)=>Object.assign(c,{x,z,tx:x,tz:z,go:false,wait:3,nv:null}),`
  + `at=c=>{p.yaw=Math.atan2(c.x-p.x,c.z-p.z)},pos=c=>c&&[c.x,c.y,c.z].map(v=>+v.toFixed(1));`;
// on the sidewalk of the home street, walking along it (+x)
const SIDE = 'const Z=-4,X0=20;';
// in town: the nearest town (as tools/walls.test.mjs finds it), the clock moved with the sun; the first resident who walks the dog,
// followed by the camera (G.Who, as in tools/shots/74.mjs)
const SETH = 'const SETH=t=>{const W=G.Walk,L=G.Life,h0=L.hourOf(W.dayT||0);let d=0;while(L.hourOf(d+1)<t&&d<1e5)d++;W.dayT=d;L.T+=t-h0;L.h=t;};';
const town = [`(()=>{const W=G.Walk,w=W.w,p=W.p,h=[p.x,p.z]; let s=null; for(let gz=-6;gz<=6;gz++) for(let gx=-6;gx<=6;gx++){const q=G.Settle.cell(w.T,gx,gz).s; if(q&&q.kind>=1&&(!s||Math.hypot(q.x-h[0],q.z-h[1])<Math.hypot(s.x-h[0],s.z-h[1]))) s=q;} W.night=false; p.fly=true; p.x=s.x+12; p.z=s.z+12; p.y=s.y+30; return s.name})()`, 'wait:16000', 'until:!!(G.Folk.P&&G.Folk.P.folk)'];
const who = (pick, d = 13, yaw = 2.5, pitch = -.25) => [
  `(()=>{${SETH} const F=G.Folk,P=F.P,D=F.dayN(); for(const ag of P.folk){const day=F.day(P,ag,D),V=day.V; for(let k=0;k<V.length;k++){const t=(${pick})(V[k],k,V,ag,day); if(t!=null){SETH(t); G.Who.open(P,ag); G.Who.on=false; G.Who.follow(true); G.Who.d=${d}; G.__a=ag; return ag.full+' '+t}}} return 'nobody'})()`,
  'wait:9000', `(()=>{const c=G.Folk.act.get(G.__a.i); if(c){G.Walk.p.yaw=c.yaw+${yaw}; G.Walk.p.pitch=${pitch}} return JSON.stringify(c&&{x:c.x,z:c.z,pet:c.pet&&[c.pet.x,c.pet.z,c.pet.on]})})()`, 'wait:3000'];
export default {
  scenes: [
    { id: 'pet', start: [...game(TOWN, 20261129)], shots: [
      { name: 'leash-take', title: 'Next to the dog the green button offers the leash', steps: [`(()=>{${PRE}${SIDE} G.Fp.on=true; W.setZoom(0); stand(X0,Z,Math.PI/2,-.5); put(d,X0+4.5,Z); d.yaw=-Math.PI/2; run(.4); return L.lab+' '+(W.focus()||{}).a})()`, 'wait:5000'] },
      { name: 'leash-walk', title: 'In first person: the leash in the hand, the dog sits down for a moment', steps: [`(()=>{${PRE}${SIDE} W.act('go'); run(2.5,0,-1); put(d,p.x+5,p.z-1.5); L.set(d.lw,'sit',99); d.yaw=-Math.PI/2; at(d); p.pitch=-.42; run(.3); return JSON.stringify({p:pos(p),d:pos(d),held:L.c===d})})()`, 'wait:6000'] },
      { name: 'leash-third', title: 'The same walk in third person: the dog trots a leash length away, the rope sags', steps: [`(()=>{${PRE}${SIDE} W.setZoom(.4); L.set(d.lw,'heel',2); p.yaw=Math.PI/2; run(1.5,0,-1); p.yaw=.35; p.pitch=-.35; run(.02); return JSON.stringify({p:pos(p),d:pos(d),m:d.lw&&d.lw.m})})()`, 'wait:7000'] },
      { name: 'leash-tug', title: 'The dog has seen something and tugs: the rope goes taut and pulls the player along', steps: [`(()=>{${PRE} const L0=d.lw; L.set(L0,'tug',99); L0.tg={x:p.x+40,z:p.z-1,it:{meta:{}}}; run(1.2); p.yaw=.2; p.pitch=-.35; run(.02); return JSON.stringify({p:pos(p),d:pos(d),m:L0.m})})()`, 'wait:7000'] },
      { name: 'leash-cat', title: 'A cat on the leash digs in: the player drags it along the sidewalk', steps: [`(()=>{${PRE}${SIDE} L.set(d.lw,'heel',2); L.free(0,true); put(d,X0-30,Z+3); const c=F.adopt(G.Lib.byId.pet_cat,X0+64,p.y,Z,0); stand(X0+60,Z,Math.PI/2,-.3); L.take(c,true); run(.5); L.set(c.lw,'balk',99); run(1.2,0,-1); p.yaw=.35; p.pitch=-.35; run(.02); return JSON.stringify({p:pos(p),c:pos(c),m:c.lw&&c.lw.m})})()`, 'wait:7000'] },
    ] },
    { id: 'folk', start: [...game(TOWN, 20261129), ...town], shots: [
      { name: 'leash-folk', title: 'A resident walks the dog: a route clear of the walls, the dog follows in the footsteps on a short leash', steps: who('v=>v.w&&v.w.dog&&v.s-v.dep>.1?(v.dep+v.s)/2:null', 13, 2.2, -.45) },
      { name: 'leash-folk-top', title: 'The same walk from above', steps: who('v=>v.w&&v.w.dog&&v.s-v.dep>.1?(v.dep+v.s)/2+.04:null', 26, 0, -1.1) },
    ] },
  ],
};
