// v169: the catalog by kinds, tools (src/game/79_fire.js Tool), three view buttons instead of the slider
import { game, TOWN } from './lib.mjs';
const SOFA = `(()=>{ const W=G.Walk,p=W.p; if (W.lh) W.act('m-hand'); W.pet(false); G.Build.select(null); W.setMode('look'); W.setZoom(0); p.fly=false; p.x=27; p.z=57; p.y=65; p.yaw=-1.57; p.pitch=-.3; return 1 })()`;
const CLOSE = `(()=>{ if (G.Catalog.isOpen()) G.Catalog.close(); return 1 })()`;
export default {
  start: [...game(TOWN, 20261129), SOFA, 'wait:4000'],
  shots: [
    { name: 'view-phone', title: 'A phone held upright: three view buttons on a translucent plate, bigger fly and crouch buttons', steps: ['size:393,852', SOFA, 'wait:6000'] },
    { name: 'catalog-phone', title: 'The catalog on a phone: kinds in a row on top, it opens on the things for the room you stand in', steps: [`G.Walk.act('cat'); 1`, 'wait:9000'] },
    { name: 'tools-phone', title: 'The tools kind: a lighter, a flamethrower, a bucket of water', steps: [`G.Catalog.kind('tool'); 1`, 'wait:3000'] },
    { name: 'view-wide', title: 'A phone held sideways: the view buttons become a row at the top, a tool sits on the seventh hand', steps: [CLOSE, 'size:852,393', SOFA, `G.Walk.setSlot({ t: 'flame' }); 1`, 'wait:6000'] },
    { name: 'view-third', title: 'The 🎥 view on a tablet: the camera leaves the head', steps: ['size:1180,820', SOFA, `(()=>{ const W=G.Walk,p=W.p; p.x=30; p.z=-6; p.y=64; p.yaw=0; p.pitch=-.1; W.setZoom(.6); return 1 })()`, 'wait:9000'] },
  ],
};
