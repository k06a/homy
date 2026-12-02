// Work vehicles that change the land (79_till.js): a tractor with a plough and one with a mower in a meadow, a dump truck that loads earth
// and tips it into a heap, a snowplough on the snowy home street. A release file re-exports this list.
import { game } from './lib.mjs';
const HOME = { type: 'cottage', floors: 1, beds: 2, baths: 1, size: 1, garage: 0, garden: 1, pool: 0, trees: 0, flowers: 0, terrace: 0, fence: 0, furnish: 1, roof: 'any', style: 'any', site: [], town: 0, pets: 0 };
// ground(x, z), flat(x, z0, len, w), strip(): a flat run through tall grass along +z away from the street; car(kind, x, z, yaw): the player at
// the wheel of a new vehicle there; go(n, thr, st): n frames on the pedals; cam(yaw, pitch, zoom): third person round it; tool(): its button
const LIB = `window.ground = (x, z) => { const L = G.Walk.w; for (let y = 300; y > 0; y--) { const id = L.get(x, y, z); if (id && !L.soft[id] && !L.plant[id] && L.transp[id] !== 2) return y + 1; } return 0; };
window.flat = (x, z0, len, w) => { let q = null; for (let k = -10; k < len; k += 2) { const g = ground(x, z0 + k); if (!g || q != null && Math.abs(g - q) > 1) return false; q = g; for (let d = -w; d <= w; d += 2) if (Math.abs(ground(x + d, z0 + k) - g) > 1) return false; } return true; };
window.tall = (x, z) => { const L = G.Walk.w, y0 = ground(x, z); let n = 0; for (let y = y0; y < y0 + 6; y++) { if (L.plant[L.get(x, y, z)]) n++; else break; } return n; };
window.strip = () => { const s0 = G.Walk.w.meta.spawn; let S = null, bn = -1; for (let gz = -180; gz <= 180; gz += 8) for (let gx = -180; gx <= 180; gx += 8) { const x = Math.floor(s0.x + gx), z0 = Math.floor(s0.z + gz); if (z0 - 10 < 8 && z0 + 120 > -46) continue; let n = 0; for (let k = 0; k < 40; k += 3) for (let d = -8; d <= 8; d += 4) n += Math.min(3, tall(x + d, z0 + k)); if (n > bn && flat(x, z0, 110, 9)) { bn = n; S = [x, z0]; } } return window.S = S; };
window.car = (kind, x, z, yaw) => { const W = G.Walk, p = W.p, T = G.Town; if (p.fly) W.act('fly'); if (W.ride) { G.Drive.exit(true); G.Drive.end(); } T.carT = 1e9; T.routeT = 1e9; T.rdN = 1e9; T.cars.length = 0;
  const c = T.build(kind, x, z, yaw, { solo: 1, seed: 7 }); T.cars.push(c); c.y = ground(Math.floor(x), Math.floor(z)); c.mode = 'park'; c.v = 0; T.place(c, 0);
  Object.assign(p, { x: x + 3, y: c.y, z, vy: 0, yaw, pitch: -.1, ground: true }); window.HC = c; G.Drive.enter({ u: c, n: 0, now: 1 }); G.Drive.end(); p.yaw = yaw; return c.id; };
window.go = (n, thr, st) => { const W = G.Walk; W.joy = [st || 0, thr == null ? -1 : thr]; for (let i = 0; i < n; i++) W.update(1 / 60); W.joy = [0, 0]; for (let i = 0; i < 40; i++) W.update(1 / 60); G.Grass.fT = 1; W.update(1 / 60); return HC.v.toFixed(1) + ' ' + HC.z.toFixed(0); };
window.cam = (yaw, pitch, z) => { const W = G.Walk, p = W.p; if (!W.tp) W.act('tp'); p.yaw = yaw; p.pitch = pitch; if (z != null) W.setZoom(z); return 1; };
window.eye = (x, y, z, yaw, pitch) => { const W = G.Walk, p = W.p; if (W.ride) { G.Drive.exit(true); G.Drive.end(); } if (W.tp) W.act('tp'); if (!p.fly) W.act('fly'); Object.assign(p, { x, y, z, vy: 0, yaw, pitch }); return 1; };
window.tool = () => { G.Till.toggle(); for (let i = 0; i < 160; i++) G.Walk.update(1 / 60); return HC.tl.on + ' ' + HC.tl.ld; }; 1`.replace(/\n/g, ' ');
const Q = '(()=>{ G.Quality.lock = 7; G.Walk.dayT = 300; return 1 })()';
export default {
  scenes: [
    { id: 'field', start: [...game({ ...HOME, biome: 'meadow' }, 7), LIB, Q, 'wait:8000', '(()=>String(strip()))()'],
      shots: [
        { name: 'plough-furrows', title: '🚜 A tractor with a three-bottom plough: lowered with T or its button, it turns the meadow into ridges and grooves of dark earth behind it', steps: ['car("tractor_plow", S[0] + .5, S[1] - 6, 0)', 'go(40, -.7)', 'tool()', 'go(170, -.7)', 'cam(Math.PI + .5, -.42, .55)', 'wait:25000'] },
        { name: 'plough-field', title: 'Ploughed strips side by side from above: the furrows level out after a world day and the grass grows back a cell at a time', steps: ['go(10, 0)', '(()=>{ const c = HC; for (let i = 0; i < 2; i++) { c.x += 7; c.z = S[1] - 6; c._tl = null; G.Town.place(c, 0); go(210, -.7); } return 1 })()', 'eye(S[0] + 8, ground(S[0], S[1] + 30) + 40, S[1] - 24, 0, -.75)', 'wait:25000'] },
        { name: 'mower-strip', title: '✂️ A tractor with a rear mower cuts the tall grass down to the stubble in a swath as wide as the mower', steps: ['car("tractor_mower", S[0] - 16.5, S[1] - 6, 0)', 'tool()', 'go(190, -.6)', 'cam(Math.PI + .45, -.38, .55)', 'wait:25000'] },
        { name: 'dump-load', title: '🚛 The dump truck takes in earth from behind it, as if an excavator loaded it: a shallow pit stays, the body shows the heap', steps: ['(()=>{ const s0 = G.Walk.w.meta.spawn; for (let gz = 40; gz <= 200; gz += 8) for (let gx = -120; gx <= 120; gx += 8) { const x = Math.floor(s0.x + gx), z0 = Math.floor(s0.z + gz); if (z0 > 20 && flat(x, z0 - 30, 60, 10)) { window.D = [x, z0]; return String(D); } } return "none" })()', 'car("truck_dump", D[0] + .5, D[1], 0)', 'tool()', 'cam(Math.PI * .75, -.35, .5)', 'wait:25000'] },
        { name: 'dump-heap', title: '⛰️ Tipped: the earth pours out over the tailgate and settles into a heap with the slope of loose earth; driving on while it pours makes a ramp', steps: ['tool()', '(()=>{ const W = G.Walk; W.joy = [0, -.25]; for (let i = 0; i < 90; i++) W.update(1 / 60); W.joy = [0, 0]; return HC.tl.ld })()', 'cam(Math.PI * .8, -.3, .55)', 'wait:25000'] },
        { name: 'dump-ramp', title: 'The heap left behind, built of whole cells of earth: one undo step takes it away', steps: ['(()=>{ for (let i = 0; i < 400; i++) G.Walk.update(1 / 60); return HC.tl.ld })()', 'eye(HC.x + 18, HC.y + 14, HC.z - 30, -Math.PI * .8, -.35)', 'wait:25000'] },
      ] },
    { id: 'snow', start: [...game({ ...HOME, biome: 'snow' }, 5), LIB, Q, 'wait:8000'],
      shots: [
        { name: 'snowy-street', title: '❄️ In a snowy land the roads, streets and pavements now lie under a cell of fresh snow', steps: ['(()=>{ const z = Math.round(G.dbg.ROAD.c), x = Math.floor(G.Walk.w.meta.spawn.x); return eye(x - 30, ground(x, z) + 16, z + 26, Math.PI * .7, -.35) })()', 'wait:25000'] },
        { name: 'snowplough', title: '🚜 The snowplough with its blade down clears its lane to the asphalt and leaves a bank of snow on its right, on the verge', steps: ['(()=>{ const z = Math.round(G.dbg.ROAD.c), x = Math.floor(G.Walk.w.meta.spawn.x) - 50; return car("truck_plow", x + .5, z + 9, Math.PI / 2) })()', 'tool()', 'go(200, -.6)', 'cam(-Math.PI / 2 - .5, -.4, .6)', 'wait:25000'] },
        { name: 'snowplough-lane', title: 'The cleared lane from above: new snow covers it again after some hours of the world clock and the bank melts down, the same for every player', steps: ['go(10, 0)', 'eye(HC.x - 34, HC.y + 40, HC.z - 6, Math.PI / 2, -.95)', 'wait:25000'] },
      ] },
  ],
};
