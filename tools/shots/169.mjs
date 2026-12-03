// the player's own body and hands in the first person view (src/game/79_fp.js)
import { game, TOWN } from './lib.mjs';
const set = js => `(()=>{ const W = G.Walk, p = W.p, F = G.Fp; ${js}; return 1 })()`;
// a fixed look, so that the pictures do not depend on the random character of a fresh profile
const LOOK = set(`G.Me.q = G.Me.fix({ b: 2, h: 1, f: 0, g: 0, t: 0, s: 0, o: 0, x: 0, c: ['#f2c9a0', '#5a3a22', '#e8604c', '#3a5fa8', '#f4f4f0', '#1b1b1f', '#d8443c', '#1b1b1f', '#feae34'] }); G.Me.apply(true); W.setZoom(0); W.night = false; p.pitch = 0; G.Build.blk = { m: 1, c: '#b8443c' }`);
const CAR = `(()=>{ const W = G.Walk, p = W.p, T = G.Town; if (p.fly) W.act('fly'); T.carT = 1e9; T.routeT = 1e9; T.cars.length = 0; const c = T.build('car', -40, -13.5, Math.PI / 2, { solo: 1, seed: 900 }); T.cars.push(c); const g = G.Ground.at(-40, -13.5, W.w.meta.spawn.y + 2); c.y = g == null ? Math.floor(W.w.meta.spawn.y) : g; c.mode = 'park'; c.v = 0; T.place(c, 0); Object.assign(p, { x: -37, y: c.y, z: -13.5, vy: 0, yaw: Math.PI / 2, pitch: -.1, ground: true }); G.Drive.enter({ u: c, n: 0, now: 1 }); G.Drive.end(); p.yaw = Math.PI / 2; p.pitch = -.3; return 1 })()`;
export default {
  start: [...game({ ...TOWN, site: ['town'] }, 20261129), LOOK, 'wait:4000'],
  shots: [
    { name: 'hands-pickaxe', title: 'The pickaxe in the hand', steps: [set(`W.setMode('del')`), 'wait:3000'] },
    { name: 'hands-pickaxe-swing', title: 'A tap swings it', steps: [set(`F.act()`), 'wait:120'] },
    { name: 'hands-block', title: 'A block of the chosen colour and material', steps: [set(`W.setMode('add')`), 'wait:3000'] },
    { name: 'hands-brush', title: 'The brush carries the chosen paint', steps: [set(`W.setMode('paint')`), 'wait:3000'] },
    { name: 'hands-lighter', title: 'The lighter', steps: [set(`W.setMode('fire')`), 'wait:3000'] },
    { name: 'hands-reach', title: 'Free hands: a tap reaches out', steps: [set(`W.setMode('look')`), 'wait:2500', set(`F.act()`), 'wait:150'] },
    { name: 'body-looking-down', title: 'Looking down: the chest, the sleeves, the legs and the shoes', steps: [set(`p.pitch = -1.45`), 'wait:3000'] },
    { name: 'body-pickaxe-down', title: 'Digging under the feet', steps: [set(`W.setMode('del'); p.pitch = -1.2`), 'wait:3000'] },
    { name: 'hands-flying', title: 'Flying fast: arms out front', steps: [set(`W.setMode('look'); p.pitch = -.25; p.fly = true; p.y += 30; W.keys.KeyW = true`), 'wait:5000'] },
    { name: 'hands-portrait', title: 'A tall phone screen', steps: [set(`W.keys.KeyW = false; p.fly = false; W.setMode('del'); p.pitch = 0`), 'size:393,852', 'wait:9000'] },
    { name: 'hands-at-the-wheel', title: 'At the wheel of a car', steps: ['size:1180,820', set(`W.setMode('look')`), CAR, 'wait:7000'] },
  ],
};
