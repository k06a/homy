// build 468: no driver takes its vehicle into blocks (src/game/71_occ.js Occ.keep, Taxi.core = Occ.solid). World 20261129 (a town),
// the steel truss bridge nearest the house: a taxi going round something on its right is pushed toward the girders with its look ahead
// blinded (as in tools/truss.test.mjs): the shared guard stops it beside them. Before, its sides went a cell into the girders.
import { game, TOWN, LOAD } from './lib.mjs';
const TAXI = `(()=>{ const { Walk, Town, Taxi, Navi, Occ, Span, RNG } = G, w = Walk.w, T = w.T, p = Walk.p; Walk.night = false;
  const B = Span.find(T, p.x, p.z, 4000, 3).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0]; if (!B) return 0;
  const R = B.r, m = (B.sp.i0 + B.sp.i1) >> 1, dx = R.px[m + 1] - R.px[m - 1], dz = R.pz[m + 1] - R.pz[m - 1], d = Math.hypot(dx, dz), ux = dx / d, uz = dz / d, ry = Math.atan2(ux, uz), nx = Math.cos(ry), nz = -Math.sin(ry), X0 = R.px[m], Z0 = R.pz[m];
  p.fly = true; p.x = X0; p.z = Z0; p.y = B.y + 30; for (let t = performance.now(); performance.now() - t < 60000;) { w.update(p.x, p.y, p.z, 200, w.fx, w.fz); if (w._idle && Town.loaded(X0 + nx * 20, Z0 + nz * 20) && Town.loaded(X0 + ux * 40, Z0 + uz * 40)) break; }
  if (Taxi.car) Taxi.drop(); const c = Town.build('car_taxi', X0, Z0, ry, { R: RNG(5), seed: 5, solo: true, col: '#f2c230' }); Object.assign(c, { mode: 'taxi', ghost: true, v: 8, edge: false, dir: 1, empty: false, hid: 0 }); c.y = Taxi.gnd(X0, Z0); Town.place(c, 0); Town.cars.push(c);
  Taxi.car = c; Taxi.st = 3; c.lo = R.w - c.wid / 2 - 3; const l = Navi.line([[X0 - ux * 40, Z0 - uz * 40], [X0 + ux * 120, Z0 + uz * 120]]), L = c.lg = { k: 'go', l, s: 40, V: 30, o: [X0 - ux * 40, Z0 - uz * 40] };
  const ah = Town.ahead; Town.ahead = () => 1e9; let side = 0;
  try { for (let f = 0; f < 50; f++) { c.rnd = { o: R.w + 6, s: L.s + 200 }; c.wt = 0; c.v = Math.max(c.v, 6); const q = Occ.pose(c); Taxi.drive0(c, 1 / 30); Occ.keep(c, q, 1 / 30); side = Math.max(side, (c.x - X0) * nx + (c.z - Z0) * nz); } } finally { Town.ahead = ah; }
  Taxi.hold = 1; c.v = 0; window._tx = [c.x, c.z, c.y, ry, nx, nz]; return side.toFixed(1) + (Occ.solid(c, c.x, c.z, c.yaw, { fine: 1, soft: 1 }) ? ' IN' : ' free') })()`;
// the camera behind the taxi and to its left, a little above the deck, looking along the bridge past its right side at the girders
const CAM = (back, left, up) => `(()=>{ const W = G.Walk, p = W.p, [x, z, y, ry, nx, nz] = window._tx; p.fly = true; W.night = false; G.Fp.on = false;
  const cx = x - Math.sin(ry) * ${back} - nx * ${left}, cz = z - Math.cos(ry) * ${back} - nz * ${left}; p.x = cx; p.z = cz; p.y = y + ${up}; p.vy = 0; p.yaw = Math.atan2(x + nx * 3 - cx, z + nz * 3 - cz); p.pitch = -Math.atan2(${up} - 3, Math.hypot(${back}, ${left})); return 1 })()`;
export default {
  scenes: [{
    id: 'truss',
    start: [...game(TOWN, 20261129), '(()=>{ G.Quality.lock = 7; return 1 })()', 'wait:8000'],
    shots: [
      { name: 'taxi-truss', note: 1, title: 'A taxi going round something on a steel truss bridge, pushed toward the girders with its look ahead blinded: the guard every vehicle shares stops it beside them, its body never enters', steps: [TAXI, CAM(26, 8, 9), 'wait:4000', LOAD, 'wait:15000'] },
    ],
  }],
};
