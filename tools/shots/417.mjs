// Build 417: the outbuildings at the back of a deep lot stand for a guest too (Land.lotCol: the whole home lot is made on the page)
import { game, view, LOAD } from './lib.mjs';
// a big lot with four outbuildings, as in tools/lotw.test.mjs
const P = { type: 'cottage', floors: 1, beds: 2, baths: 1, area: 2, extras: ['furnish'], lot: 6, water: [], outs: ['shed', 'bath', 'green', 'gazebo'], yard: [], trees: 1, fence: 1, roof: 'any', style: 'any', site: ['forest'], biome: 'meadow', town: 1, nb: 'none' };
// the world as a guest gets it: the owner's save through Save.pack → Save.unpack → Walk.enter (the calls of Net.welcome)
const GUEST = `(()=>{ const S=G.Save, W=G.Walk, d=S.dec(S.enc(S.pack(W.w))); W.exit(); G.UIStart.hide(); S.id=null; W.enter(S.unpack(d), { player: d.lot.meta.spawn, insts: d.insts, fauna: d.fauna, ent: d.ent }); return 1 })()`;
// the camera dz cells behind the middle of the outbuildings kind k (or all), h cells over the ground, looking at them
const at = (k, dz, h, dx = 0) => `G => { const w=G.Walk.w, o=(w.lot.meta.outs||[]).filter(o=>!'${k}'||o.k==='${k}'); let x=0,z=0; for(const q of o){ x+=(q.x0+q.x1)/2; z+=(q.z0+q.z1)/2; } x/=o.length; z/=o.length; const y=w.lot.meta.spawn.y, cx=x+${dx}, cz=z+${dz}; return [cx, cz, y+${h}, Math.atan2(x-cx, z-cz), -Math.atan2(${h}-6, Math.hypot(x-cx, z-cz))] }`;
export default {
  start: [...game(P, 20261202), GUEST, 'until:G.Game.state==="walk" && !!G.Walk.w && G.Walk.w.inf', 'wait:8000'],
  shots: [
    { name: 'garden', note: 1, title: 'A guest in the back garden of a deep lot: the shed, the bath house, the greenhouse and the gazebo stand with their walls and roofs', steps: [...view(at('', 70, 60), 0, 20000, true)] },
    { name: 'shed', note: 1, title: 'The furniture of an outbuilding stands inside it, under its roof, not on the grass', steps: [...view(at('gazebo', 26, 14, 8), 0, 15000, true)] },
  ],
};
