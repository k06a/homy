// v334: riding a camel (78_drive.js stride / kneel, build/items/95_animals.mjs camel) and the camel homes of the dry lands (GENV.gw 30)
import { game } from './lib.mjs';
const P = { type: 'cottage', floors: 1, beds: 2, baths: 1, size: 1, garage: 0, garden: 1, pool: 0, trees: 1, flowers: 1, terrace: 0, fence: 1, furnish: 1, roof: 'any', style: 'any', site: ['forest'], biome: 'desert', town: 0, pets: 1 };
// oasis(): the nearest oasis, the camera above it. camel(): one of its camels led out onto open sand, standing still, the player beside it.
// step(n) runs the world n frames; mila(n): a friend (player 6, played here) rides a camel past at 30 cells/s, n poses of 1/15 s; ride(n, st) n frames at full pace; pin(1) holds the pose for the picture; side(a, pitch) turns the
// third-person camera to angle a from the camel's heading; mid(f) mounts and stops the climb at f of its time; hold(1) keeps it there.
const LIB = `window.step = n => { for (let i = 0; i < n; i++) { G.Walk.update(1 / 60); if (G.Net.role) G.Net.tick(1 / 60); } return 1; };
window.oasis = () => { const W = G.Walk, p = W.p, T = W.w.T, L = T.lairs(p.x - 400, p.z - 400, p.x + 400, p.z + 400, []).filter(l => l.kind === 'oasis'); L.sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z)); window.OA = L[0];
  W.night = false; G.Fp && (G.Fp.on = false); p.fly = true; Object.assign(p, { x: OA.x - 24, z: OA.z - 24, y: OA.y + 16, vy: 0 }); p.yaw = Math.PI / 4; p.pitch = -.42; return L.length; };
window.camel = () => { const W = G.Walk, p = W.p, F = G.Fauna, c = F.list.filter(c => c.it.id === 'camel' && c.home === OA)[0] || F.list.find(c => c.it.id === 'camel'); window.CM = c;
  const x = OA.x - 26, z = OA.z - 30, y = G.Ground.drop(x, z, OA.y + 14, 14); Object.assign(c, { x, y, z, tx: x, ty: y, tz: z, hx: x, hz: z, go: false, wait: 1e9, kn: 0, yaw: Math.PI / 2 + .3 });
  p.fly = false; Object.assign(p, { x: c.x + Math.cos(c.yaw) * 5, z: c.z - Math.sin(c.yaw) * 5, y: c.y + .3, vy: 0 }); p.yaw = Math.atan2(c.x - p.x, c.z - p.z) - .35; p.pitch = -.12; return !!c; };
window.hc = () => G.Walk.ride && G.Walk.ride.car;
window.ride = (n, st) => { const W = G.Walk; W.joy = [st || 0, -1]; step(n); W.joy = [0, 0]; return 1; };
window.pin = on => { clearInterval(window.pinI); if (!on) return 1; const c = hc(), s = { x: c.x, y: c.y, z: c.z, vy: c.vy, v: c.v, gnd: c.gnd, tilt: c.tilt, hv: c.hv, bank: c.bank, jy: c.jy, sc: c.sc, gait: c.gait }; window.pinI = setInterval(() => Object.assign(c, s), 2); return 1; };
window.side = (a, pt, z) => { const W = G.Walk, p = W.p, c = hc() || CM; W.tp = 1; W.tpZ = z || .7; p.yaw = c.yaw + a; p.pitch = pt == null ? -.2 : pt; return 1; };
window.mid = f => { G.Walk.act('ride'); let n = 0; while (G.Drive.tr && G.Drive.tr.t < f * G.Drive.tr.T && n++ < 600) step(1); return 1; };
window.hold = on => { clearInterval(window.hI); if (!on) return 1; const T = G.Drive.tr, t = T.t; window.hI = setInterval(() => { T.t = t - 1 / 60; }, 2); return 1; };
window.mila = n => { const N = G.Net, W = G.Walk, p = W.p; if (!N.players.get(6)) { N.role = 'host'; N.pid = 0; N.addPlayer({ id: 6, n: 'Mila', u: 'mila', z: '🦊', me: G.Me.random(), v: [['camel', null, 37, [1]]] }); window.MX = { x: p.x + 4, z: p.z + 16, yaw: Math.PI / 2 }; }
  const pl = N.players.get(6), F = G.Fauna; for (let i = 0; i < n; i++) { MX.x += Math.sin(MX.yaw); MX.z += Math.cos(MX.yaw); const y = G.Ground.drop(MX.x, MX.z, p.y + 12, 14) || p.y, a = new Float32Array(14);
    a[1] = MX.x; a[2] = y + 9; a[3] = MX.z; a[4] = MX.yaw; a[6] = 0; a[7] = 1 << 3 | 64; a[8] = 1; a[9] = MX.x; a[10] = y; a[11] = MX.z; a[12] = MX.yaw; pl.vt = performance.now() - 1000 / 30; N.got(pl, a); step(2); } return pl.vn; }; 1`.replace(/\n/g, ' ');
const MOUNT = `(()=>{ G.Walk.act('ride'); return 1 })()`;
export default {
  start: [...game(P, 777, true), LIB, 'wait:15000'],
  shots: [
    { name: 'camel-oasis', title: '🏝️ Camels live by an oasis in the desert: a pool, grass and palms, the herd always in the same places for the seed; resting ones kneel', steps: ['oasis()', 'step(400)', 'wait:30000'] },
    { name: 'camel-mount-button', title: '🐪 Next to a camel the “🐪 Mount” button appears', steps: ['camel()', 'step(20)', 'wait:20000'] },
    { name: 'camel-kneels', title: '🐪 It kneels, the rider climbs into the saddle on its hump', steps: ['mid(.5)', 'hold(1)', 'side(1.5, -.18)', 'wait:20000'] },
    { name: 'camel-rises', title: '🐪 …and it gets up, hind legs first', steps: ['hold(0)', 'mid(.84)', 'hold(1)', 'side(1.7, -.15)', 'wait:15000'] },
    { name: 'camel-pacing', title: '🐪 Under way it paces: both legs of one side step together and the body rolls from side to side, the rider with it', steps: ['hold(0)', 'step(80)', 'ride(220)', 'ride(13)', 'pin(1)', 'side(1.45, -.1)', 'wait:20000'] },
    { name: 'camel-sway-behind', title: '🐪 From behind: the roll of the pace', steps: ['pin(0)', 'ride(12)', 'pin(1)', 'side(3.14, -.08)', 'wait:15000'] },
    { name: 'camel-first-person', title: '👀 In first person the horizon sways with the saddle, the neck nods ahead', steps: ['pin(0)', `(()=>{ G.Walk.tp = 0; return 1 })()`, 'ride(30)', 'pin(1)', `(()=>{ G.Walk.p.yaw = hc().yaw; G.Walk.p.pitch = -.12; return 1 })()`, 'wait:15000'] },
    { name: 'camel-from-above', title: '🎮 Riding a camel in play from above on the big map', steps: ['pin(0)', `(()=>{ const B = G.BigMap; if (!B.on) G.Walk.act('bmplay'); else if (!B.play) B.setPlay(true); return 1 })()`, 'ride(60, .3)', 'wait:25000'] },
    { name: 'camel-friend', title: '👥 Playing together: a friend rides past on a camel, swaying and in the saddle', steps: [`(()=>{ const B = G.BigMap; if (B.on) B.close(); return 1 })()`, `(()=>{ hc().v = 0; G.Drive.exit(true); return 1 })()`, 'step(20)', `(()=>{ const p = G.Walk.p; p.x -= 8; p.z -= 14; p.y = G.Ground.drop(p.x, p.z, p.y + 12, 14) || p.y; return 1 })()`, 'step(10)', 'mila(40)', `(()=>{ const W = G.Walk, p = W.p; W.tp = 0; p.yaw = Math.atan2(MX.x - p.x, MX.z - p.z) + .1; p.pitch = -.05; return 1 })()`, 'mila(1)', 'wait:15000'] },
  ],
};
