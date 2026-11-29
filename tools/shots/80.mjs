// v80: reactions to events: watchers and runners around a crash, a forest fire phoned in by a resident
import { game, TOWN } from './lib.mjs';
const town = [`(()=>{const w=G.Walk.w,p=G.Walk.p,s=G.Settle.cell(w.T,-2,1).s; G.Walk.night=false; p.fly=true; p.x=s.x+20; p.z=s.z+20; p.y=s.y+30; G.Life.T+=12-G.Life.h; G.Life.h=12; return s.name})()`, 'wait:16000'];
// run the world for n frames with the camera held in place
const run = n => `(()=>{const W=G.Walk,p=W.p,x=p.x,y=p.y,z=p.z; for(let i=0;i<${n};i++){W.update(1/30); p.x=x; p.y=y; p.z=z; p.vy=0} return 1})()`;
export default {
  start: [...game(TOWN, 20261129), ...town],
  shots: [
    { name: 'crash-crowd', title: 'A crash in the square: some run, some watch from a distance, one phones an ambulance', steps: [
      `(()=>{const F=G.Folk,p=G.Walk.p; let b=null,bn=0; for(const c of F.act.values()){let n=0; for(const d of F.act.values()) if(Math.hypot(c.x-d.x,c.z-d.z)<50) n++; if(n>bn){bn=n;b=c}} G.__e=G.Evt.emit({k:'crash',x:b.x+6,z:b.z+6,life:40}); p.x=b.x+26; p.z=b.z+26; p.y=F.P.y+24; p.yaw=Math.atan2(-1,-1); p.pitch=-.7; return bn})()`,
      run(150), `(()=>{const c=[...G.Folk.act.values()].find(c=>c.re&&c.re.ev===G.__e&&c.re.a==='watch'); if(c) G.Who.open(G.Folk.P,c.ag); return !!c})()`, run(8), 'wait:4000'] },
    { name: 'fire-call', title: 'A forest fire near the town: a resident notices it and calls the fire brigade', steps: [
      `(()=>{const F=G.Folk,w=G.Walk.w,p=G.Walk.p; G.Who.close(); G.Evt.end(G.__e); let best=null; for(const c of F.act.values()) for(const t of w.T.smalls(c.x-130,c.z-130,c.x+130,c.z+130,[])){const d=Math.hypot(t.x-c.x,t.z-c.z); if(!best||d<best.d) best={d,t}} if(!best) return 0; const t=best.t; G.Fire.tap({x:t.x,z:t.z}); p.x=t.x+30; p.z=t.z+30; p.y=t.y+26; p.yaw=Math.atan2(-1,-1); p.pitch=-.6; return 1})()`,
      run(170), 'wait:2000'] },
  ],
};
