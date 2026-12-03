// v465: nothing is inside anything (src/game/71_occ.js): the home's rowing boat moored over open water for its whole hull (Terr.moor),
// kayaks of a rental afloat in the open, the player stepping out of a car onto free floor. World 2771481607 (town + river, meadow): before
// this build its rowing boat lay on the bank among the leaves of the bushes there.
import { game, LOAD } from './lib.mjs';
import S139 from './139.mjs';
// at(tx, tz, d, h, a): the camera d cells away (at angle a around the target, h cells up) looks at (tx, tz); the world runs secs seconds
const AT = (target, d, h, a, secs = 6) => `(()=>{ const W = G.Walk, w = W.w, p = W.p, [tx, tz] = (${target})(G); if (tx == null) return 0; const ty = w.T.wl; p.fly = true; W.night = false;
  const x = tx + Math.sin(${a}) * ${d}, z = tz + Math.cos(${a}) * ${d}, y = ty + ${h}; const put = () => { p.x = x; p.y = y; p.z = z; p.vy = 0; p.yaw = Math.atan2(tx - x, tz - z); p.pitch = -Math.atan2(${h} - 2, ${d}); };
  put(); for (let t = performance.now(); !w._idle && performance.now() - t < 20000;) w.update(p.x, p.y, p.z, 200, w.fx, w.fz); for (let i = 0; i < 60 * ${secs}; i++) { W.update(1 / 60); put(); } return 1 })()`;
const BOAT = `G => { const m = G.Walk.w.T.moor(); return m ? [m.x, m.z] : [] }`;
const RENT = `G => { const p = G.Walk.p, r = G.Rent.near(p.x, p.z, 1500).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0]; return r ? [r.x + r.dx * (r.b + 9), r.z + r.dz * (r.b + 9)] : [] }`;
// a car parked against the house wall; the player gets in and out at the side of the wall: out onto free floor round the car, not into the wall
const OUT = `(()=>{ const T = G.Town, W = G.Walk, w = W.w, p = W.p, D = G.Drive, R = G.dbg.ROAD, z = R.ln[1], x = w.T.lx / 2 + 30, g = G.Ground.at(x, z, w.meta.spawn.y + 2); W.night = false; if (p.fly) W.act('fly');
  const c = T.build('car', x, z, Math.PI / 2, { solo: 1, seed: 4242 }); c.y = g; c.mode = 'park'; c.v = 0; c.empty = true; T.place(c, 0); G.Occ.add(c, 'fit');
  const B = G.Occ.box(c.units[0]), wz = Math.floor(c.z + Math.max(-B[2], B[3]) + .6), st = w.bid(G.MAT.stone, '#9a9a9a'); for (let a = -12; a <= 12; a++) for (let y = g; y < g + 12; y++) w.set(Math.floor(c.x) + a, y, wz, st);   // a wall right at the driver's door, a touch off the body
  Object.assign(p, { x: c.x, y: g, z: c.z - 5 }); D.enter({ u: c, n: 0, now: 1 }); D.exit(1); c.mode = 'park'; c.v = 0; for (let i = 0; i < 30; i++) W.update(1 / 60);
  if (!W.tp) W.act('tp'); p.yaw = Math.atan2(c.x - p.x, c.z - p.z) + .5; p.pitch = -.3; return [p.x - c.x, p.z - c.z].map(v => v.toFixed(1)).join(',') })()`;
// a road through a forest seen from along it, from afar and from up close: no trunk, bush or fallen tree on it at any distance (Terr.clear).
// The spot: a point of a small road (class 1 or 2) 600..4000 cells from home, well away from every town and village, with the most wild
// trees within 25 cells; the camera looks along the road
const SPOT = `(()=>{ const T = G.Walk.w.T, p = G.Walk.p, R = G.Roads; let best = null, bn = 0; G.Fp.on = false;
  const towns = G.Settle.over(T, p.x - 5000, p.z - 5000, p.x + 5000, p.z + 5000, []);
  for (let r = 600; r <= 4000; r += 40) for (let k = 0, n = Math.ceil(r / 10); k < n; k++) { const a = k * 2 * Math.PI / n, x = Math.round(p.x + Math.sin(a) * r), z = Math.round(p.z + Math.cos(a) * r);
    const bk = R.near(T, x, z); if (!bk) continue; let cls = 9, span = 0;
    for (let q = 0; q < bk.length; q += 2) { const s = bk[q], i = bk[q + 1], ax = s.px[i], az = s.pz[i], dx = s.px[i + 1] - ax, dz = s.pz[i + 1] - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))); if (s.cls < 5 && Math.hypot(x - ax - dx * t, z - az - dz * t) <= 3) { cls = Math.min(cls, s.cls); for (let k = Math.max(0, i - 8); k <= Math.min(s.n - 1, i + 9); k++) if (s.br && s.br[k] || s.tn && s.tn[k]) span = 1; } }   // (not on or beside a bridge or a tunnel: the picture is of a road on the ground)
    if (cls > 2 || span || towns.some(t => Math.hypot(t.x - x, t.z - z) < (t.R || 100) + 250)) continue;
    const m = T.smalls(x - 25, z - 25, x + 25, z + 25, []).length; if (m > bn) { bn = m; best = [x, z]; } }
  G._spot = best; return best ? best.join(',') + ' ' + bn : 0 })()`;
// the camera d cells back along the road from the spot, h cells over the road, looking at the spot; the own body hidden (Fp off)
const ROAD = (d, h, secs = 4) => `(()=>{ const W = G.Walk, w = W.w, T = w.T, p = W.p, [tx, tz] = G._spot; p.fly = true; W.night = false; G.Fp.on = false; if (W.tp) W.act('tp');
  let a = 0, best = -1; for (let k = 0; k < 72; k++) { const b = k * Math.PI / 36; let n = 0; for (let r = 4; r <= 60; r += 4) if (G.Roads.on(T, tx + Math.sin(b) * r, tz + Math.cos(b) * r, 0)) n++; if (n > best) { best = n; a = b; } }   // the way the road runs from the spot
  const ty = T.at(tx, tz), x = tx + Math.sin(a) * ${d}, z = tz + Math.cos(a) * ${d}, y = ty + ${h};
  const put = () => { p.x = x; p.y = y; p.z = z; p.vy = 0; p.yaw = Math.atan2(tx - x, tz - z); p.pitch = -Math.atan2(${h} - 3, ${d}); };
  put(); for (let t = performance.now(); !w._idle && performance.now() - t < 20000;) w.update(p.x, p.y, p.z, 200, w.fx, w.fz); for (let i = 0; i < 60 * ${secs}; i++) { W.update(1 / 60); put(); } return 1 })()`;
// a bus at 36 cells/s rams a brick wall 4 cells high and 40 deep on a strip over the home (the wall of tools/vcls.test.mjs): it ploughs into
// it and stops inside, its rubble crumbles on its body instead of landing in it (before, the rubble lifted it onto the wall and it drove on
// through the top rows); a car at 48 beside it breaks a shorter hole
const WALL = (kind, x, v) => `(()=>{ const W = G.Walk, w = W.w; G.Crash.sync = 1; G.Fp.on = false; const y0 = Math.floor(w.meta.spawn.y) + 60;
  for (let X = ${x} - 12; X <= ${x} + 12; X++) for (let z = -40; z <= 100; z++) { w.set(X, y0 - 1, z, 1); for (let Y = y0; Y < y0 + 18; Y++) w.set(X, Y, z, 0); }
  let wb = 1; for (let i = 1; i < w.pm.length; i++) if (w.pm[i] === 1 && !w.transp[i]) { wb = i; break; }
  for (let X = ${x} - 10; X <= ${x} + 10; X++) for (let z = 33; z <= 72; z++) for (let Y = y0; Y < y0 + 4; Y++) w.set(X, Y, z, wb);
  car('${kind}', ${x}, 0, 0); const L = HC.len; HC.z = 32.5 - L / 2; HC.y = y0; G.Town.place(HC, 0); HC.v = ${v}; G.Drive.tank = 1, W.joy = [0, 0];
  for (let i = 0; i < 90; i++) { if (i < 30) HC.v = Math.max(HC.v, ${v}); W.update(1 / 60); } HC.v = 0; HC.mode = 'park'; G.Drive.exit(true); G.Drive.end(); window._y0 = y0; return [HC.z.toFixed(1), (HC.y - y0).toFixed(1)].join(',') })()`;
const wall = {
  id: 'wall',
  start: S139.start,
  shots: [
    { name: 'bus-in-wall', note: 6, title: 'A bus at 36 (right) and a car at 48 (left) rammed the same brick wall: the bus, with four times the energy, breaks the longer hole and stays down in it, on the road; the rubble crumbles on the bodies and lies around them', steps: [WALL('car_bus', -14, 36), WALL('car', 14, 48), 'look(0, _y0 + 26, -22, 0, -.5)', 'wait:8000'] },
  ],
};
const HOME = { type: 'cottage', floors: 2, size: 1, garden: 2, trees: 2, fence: 1, furnish: 1, roof: 'any', style: 'any', biome: 'any', town: 1, pets: 1 };
const main = {
  id: 'home',
  start: [...game({ type: 'cottage', floors: 2, size: 1, garden: 2, trees: 2, fence: 1, furnish: 1, roof: 'any', style: 'any', site: ['town', 'river'], biome: 'meadow', town: 1, pets: 1 }, 2771481607), '(()=>{ G.Quality.lock = 7; return 1 })()', 'wait:8000'],
  shots: [
    { name: 'boat-moored', note: 2, title: 'The rowing boat of a house with no boathouse: moored beside the end of the boardwalk where open water lies under its whole hull (before, it lay on the bank among the bushes)', steps: [AT(BOAT, 34, 22, 'Math.PI * .75'), 'wait:15000', LOAD, 'wait:15000'] },
    { name: 'out-of-car', note: 4, title: 'Getting out of a car parked tight against a wall: the player steps out onto free floor round the car, not into the wall', steps: [OUT, 'wait:15000'] },
  ],
};
const lake = {
  id: 'lake',
  start: [...game({ ...HOME, site: ['lake', 'mount'] }, 90210), '(()=>{ G.Quality.lock = 7; return 1 })()', 'wait:8000'],
  shots: [
    { name: 'kayaks-afloat', note: 3, title: 'The kayaks of a rental: each lies on open water from bow to stern, nothing in any hull, paddles apart', steps: [AT(RENT, 36, 20, 'Math.PI * .25'), 'wait:15000', LOAD, 'wait:15000'] },
  ],
};
const road = {
  id: 'road',
  start: [...game({ ...HOME, site: ['forest'], biome: 'snow' }, 99), '(()=>{ G.Quality.lock = 7; return 1 })()', 'wait:8000', SPOT],
  shots: [
    { name: 'forest-road-far', note: 5, title: 'A road through a snowy forest from 24 m up, looking along it into the far land: the road is clear (before, trees stood in the middle of a road in the far land and were cut away only up close)', steps: [ROAD(140, 120), 'wait:15000', LOAD, 'wait:15000'] },
    { name: 'forest-road-near', note: 5, title: 'The same road from 4 m up, the land in full detail: the trees stand beside the road, nothing grows on it', steps: [ROAD(45, 22), 'wait:15000', LOAD, 'wait:10000'] },
  ],
};
export default { scenes: [main, lake, road, wall] };
