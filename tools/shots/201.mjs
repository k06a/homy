// flying: the body lies along the flight path (Walk.meTick in src/game/70_walk.js, the first person body in 79_fp.js)
import { game, TOWN } from './lib.mjs';
const set = js => `(()=>{ const W = G.Walk, p = W.p, K = W.keys; ${js}; return 1 })()`;
const LOOK = set(`G.Me.q = G.Me.fix({ b: 2, h: 1, f: 0, g: 0, t: 0, s: 0, o: 0, x: 0, c: ['#f2c9a0', '#5a3a22', '#e8604c', '#3a5fa8', '#f4f4f0', '#1b1b1f', '#d8443c', '#1b1b1f', '#feae34'] }); G.Me.apply(true); W.setZoom(0); W.night = false; W.setMode('look'); if (!W.tpOn()) W.act('tp'); if (!p.fly) W.act('fly'); p.y += 40; p.yaw = 0; p.pitch = -.12`);
const keys = on => set(`for (const k of ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'Space', 'ShiftLeft']) K[k] = false; for (const k of ${JSON.stringify(on)}) K[k] = true`);
export default {
  start: [...game({ ...TOWN, site: ['town'] }, 20261129), LOOK, 'wait:4000'],
  shots: [
    { name: 'fly-level-side', title: 'Level flight seen from the side: stretched out flat, head first', steps: [keys(['KeyD']), 'wait:5000'] },
    { name: 'fly-climb-side', title: 'Climbing: the head goes up along the path', steps: [keys(['KeyD', 'Space']), 'wait:5000'] },
    { name: 'fly-dive-side', title: 'Diving: the head goes down along the path', steps: [set(`p.y += 30`), keys(['KeyD', 'ShiftLeft']), 'wait:4000'] },
    { name: 'fly-level-behind', title: 'Level flight from behind', steps: [set(`p.y += 30`), keys(['KeyW']), 'wait:5000'] },
    { name: 'fly-towards', title: 'Flying backwards: the body turns to where it flies', steps: [keys(['KeyS']), 'wait:5000'] },
    { name: 'fly-hover', title: 'Hovering: upright', steps: [keys([]), 'wait:5000'] },
    { name: 'fly-first-person', title: 'First person, looking down in level flight: the body trails behind, arms out front', steps: [set(`W.act('tp'); p.pitch = -.6; p.y += 40; W.fspd = 2`), keys(['KeyW']), 'wait:40000'] },
  ],
};
