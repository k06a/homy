// v309: people are 1.75 m tall (semi-chibi: longer legs and body, a 50 cm head instead of 60 cm), the yardstick of the world.
// The same family at the front door next to a saloon, first with the old proportions (chibi 1.45 m), then as they are now.
import { game, TOWN } from './lib.mjs';
const LU = 'window.LU = (() => {   const B = { chibi: [{ leg: 5, body: 7, head: 11, hw: 10, hd: 9 }, { leg: 8, body: 9, head: 12, hw: 12, hd: 10 }],     semi: [{ leg: 6, body: 8, head: 11, hw: 10, hd: 9 }, { leg: 14, body: 11, head: 10, hw: 10, hd: 9 }],     };   const keep = G.PPL.build.slice(), mk0 = G.PPL.make; G.PPL.make = function (q) { const r = mk0.call(this, q); r.size[0] = Math.max(r.size[0], 14); return r; };   const one = (v, b, q, col, x, z, y, yaw) => {     G.PPL.build[b] = B[v][b ? 1 : 0];     const it = G.Ppl.bake(Object.assign({ b, h: 1, f: 0, g: 0, t: 0, s: 0, o: 0, x: 0 }, q));     G.PPL.build.splice(0, 4, ...keep);     const sl = col.map((c, i) => [c, G.MAT[G.PPL.slots[i][2]]]);     const o = G.Town.make(it, sl, x, y, z, yaw); o.inst.hip = it.hip; o.inst.legs = 0; o.inst.arms = 0; o.gait = 0; return o;   };   return { B, one, keep }; })(); 1 ';
const PLACE = v => `(()=>{ const m=G.Walk.w.meta; const d={x:m.spawn.x, z:m.oz}; const y=m.spawn.y; window.D={x:d.x,z:d.z,y};
 const S=G.Ppl.show; S.length=0; const yaw=Math.PI; const z=d.z-9;
 const M=['#f2c9a0','#5a3a22','#3a5fa8','#2a2a30','#3a2a22','#1b1b1f','#d8443c','#1b1b1f','#feae34'], W=['#e0b48a','#8a4a2a','#d8443c','#68386c','#1b1b1f','#1b1b1f','#d8443c','#1b1b1f','#feae34'], K=['#f2c9a0','#e8c46a','#feae34','#3e8948','#f4f4f0','#1b1b1f','#d8443c','#1b1b1f','#feae34'];
 S.push(LU.one('${v}',2,{h:1},M,d.x-4.5,z,y,yaw)); S.push(LU.one('${v}',2,{h:2,o:2},W,d.x-8,z,y,yaw)); S.push(LU.one('${v}',0,{h:1},K,d.x-11.5,z,y,yaw));
 const c=G.Town.it('car'); if (c) S.push(G.Town.make(c, c.meta.slots.map(s=>[s[1],G.MAT[s[2]]]), d.x-25, y, z, Math.PI/2));
 return S.length })()`.replace(/\n/g, ' ');
const CAM = `(()=>{ const W=G.Walk,p=W.p; W.night=false; if(!p.fly) W.act('fly'); Object.assign(p,{x:D.x-13,z:D.z-31,y:D.y+0.5,vy:0,yaw:0,pitch:0.02}); W.dayT=420; return 1 })()`;
export default {
  start: [...game({ ...TOWN, site: [], town: 0, fence: 0, trees: 0, pets: 0 }, 20261129), LU, '(()=>{ G.Quality.lock = 3; G.Fp.on = false; G.Law.harm = () => false; return 1 })()'],
  shots: [
    { name: 'people-before', title: 'Before: chibi people 1.45 m tall with a 60 cm head; the roof of the car is above their heads', steps: [PLACE('chibi'), CAM, 'wait:25000'] },
    { name: 'people-after', title: 'Now: people 1.75 m tall with a 50 cm head, a little taller than the saloon, as in real life; the eyes are at the height of the first person camera', steps: [PLACE('semi'), CAM, 'wait:25000'] },
  ],
};
