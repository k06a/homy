// sitting down: furniture with seat points, a swing that swings with the sitter, benches and stools made of blocks
import { game, TOWN } from './lib.mjs';
// go(id): stand in front of the item and sit on it; face(a, pitch): third-person camera turned by a around the sitter; put(): place an item
const GO = `window.go = (id, n) => { const W = G.Walk, p = W.p, w = W.w, i = w.insts.filter(i => i && i.id === id)[n || 0]; if (!i) return 'none'; const d = i.d, M = i.M, fx = M[8] * 4, fz = M[10] * 4; G.Sit.end(); p.x = i.x + d[0] / 2 + fx * (i.it.model.size[2] / 8 + 1.6); p.z = i.z + d[2] / 2 + fz * (i.it.model.size[2] / 8 + 1.6); p.y = i.y; p.yaw = Math.atan2(-fx, -fz); p.pitch = -.3; G.Sit.nearT = 0; const v = G.Sit.find(p); if (!v) return 'no seat'; G.Sit.sit(v); return id; };
window.face = (a, pt) => { const p = G.Walk.p, O = G.Sit.pose(G.Sit.on, {}); p.yaw = O.yaw + Math.PI + (a || 0); p.pitch = pt == null ? -.25 : pt; if (!G.Walk.tp) G.Walk.act('tp'); return 1; };
window.put = (id, x, y, z, r) => { const it = G.Lib.byId[id], i = G.dbg.makeInst(it, x, y, z, r || 0); G.Walk.w.addInst(i); return 1; };
window.land = () => { const W = G.Walk; if (W.p.fly) W.act('fly'); return 1; };
window.town = () => window.PL || (window.PL = G.Settle.plan(G.Walk.w, G.Walk.w.T.link.s)); 1`.replace(/\n/g, ' ');
export default {
  start: [...game(TOWN, 20261129), GO, `(()=>{ const W=G.Walk; W.night=false; return 1 })()`],
  shots: [
    { name: 'sit-button', title: 'Walk up to a sofa and the “Sit down” button appears', steps: [
      `(()=>{const W=G.Walk,p=W.p; p.x=27; p.z=57; p.y=65; p.yaw=-1.57; p.pitch=-.3; return 1})()`, 'wait:4000'] },
    { name: 'on-the-sofa', title: 'Seated on the sofa, third person', steps: [`G.Walk.act('sit'); 1`, 'wait:4000', `face(-.7, -.3)`, 'wait:5000'] },
    { name: 'garden-bench', title: 'The garden bench', steps: [`go('bench')`, 'wait:4000', `face(.5)`, 'wait:5000'] },
    { name: 'swing', title: 'The swing swings together with the sitter, wider than an empty one', steps: [
      `put('swing_set', 16, 64, 96, 0)`, 'wait:1500', `go('swing_set')`, 'wait:9000', `face(1.1, -.1)`, 'wait:4000'] },
    { name: 'town-bench', title: 'A bench in the settlement: built of blocks, found by its shape', steps: [
      `(()=>{const W=G.Walk,p=W.p,P=town(),q=P.seats[0]; G.Sit.end(); if(W.tp) W.act('tp'); p.fly=true; p.x=q.x+Math.sin(q.yaw)*3; p.z=q.z+Math.cos(q.yaw)*3; p.y=P.y+3; p.yaw=q.yaw+Math.PI; p.pitch=-.4; return 1})()`, 'wait:25000',
      `land()`, 'wait:4000', `G.Walk.act('sit'); 1`, 'wait:4000', `face(.6, -.2)`, 'wait:5000'] },
    { name: 'bus-stop', title: 'Waiting for the bus on the bench of the stop', steps: [
      `(()=>{const W=G.Walk,p=W.p,P=town(),q=P.stops[0]; G.Sit.end(); if(W.tp) W.act('tp'); p.fly=true; p.x=q.x+.5+(q.hz?0:-q.sg*2); p.z=q.z+.5+(q.hz?-q.sg*2:0); p.y=P.y+.2; p.yaw=q.hz?(q.sg>0?0:Math.PI):(q.sg>0?1.57:-1.57); p.pitch=-.3; return 1})()`, 'wait:20000',
      `land()`, 'wait:4000', `G.Walk.act('sit'); 1`, 'wait:4000', `face(.5, -.15)`, 'wait:5000'] },
    { name: 'bar-stool', title: 'A bar stool in the café: look at it and sit, facing the bar', steps: [
      `(()=>{const W=G.Walk,p=W.p,P=town(),sh=P.shops.find(h=>h.kind==='cafe'),q=G.Venue.inner(P,sh).spots.sit[1]; G.Sit.end(); if(W.tp) W.act('tp'); p.fly=true; p.x=q.x-Math.sin(q.yaw)*2.2; p.z=q.z-Math.cos(q.yaw)*2.2; p.y=P.y+q.y+.2; p.yaw=q.yaw; p.pitch=-1.1; return 1})()`, 'wait:20000',
      `land()`, 'wait:4000', `G.Walk.act('sit'); 1`, 'wait:4000', `face(-2.4, -.3)`, 'wait:5000'] },
  ],
};
