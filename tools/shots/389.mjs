// v389: nothing is inside anything (src/game/71_occ.js): the home's rowing boat moored over open water for its whole hull (Terr.moor),
// kayaks of a rental afloat in the open, the player stepping out of a car onto free floor. World 2771481607 (town + river, meadow): before
// this build its rowing boat lay on the bank among the leaves of the bushes there.
import { game } from './lib.mjs';
// at(tx, tz, d, h, a): the camera d cells away (at angle a around the target, h cells up) looks at (tx, tz); the world runs secs seconds
const AT = (target, d, h, a, secs = 6) => `(()=>{ const W = G.Walk, w = W.w, p = W.p, [tx, tz] = (${target})(G); if (tx == null) return 0; const ty = w.T.wl; p.fly = true; W.night = false;
  const x = tx + Math.sin(${a}) * ${d}, z = tz + Math.cos(${a}) * ${d}, y = ty + ${h}; const put = () => { p.x = x; p.y = y; p.z = z; p.vy = 0; p.yaw = Math.atan2(tx - x, tz - z); p.pitch = -Math.atan2(${h} - 2, ${d}); };
  put(); for (let t = performance.now(); !w._idle && performance.now() - t < 20000;) w.update(p.x, p.y, p.z, 200, w.fx, w.fz); for (let i = 0; i < 60 * ${secs}; i++) { W.update(1 / 60); put(); } return 1 })()`;
const BOAT = `G => { const m = G.Walk.w.T.moor(); return m ? [m.x, m.z] : [] }`;
const RENT = `G => { const p = G.Walk.p, r = G.Rent.near(p.x, p.z, 1500).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0]; return r ? [r.x + r.dx * (r.b + 9), r.z + r.dz * (r.b + 9)] : [] }`;
// a car parked against the house wall; the player gets in and out at the side of the wall: out onto free floor round the car, not into the wall
const OUT = `(()=>{ const T = G.Town, W = G.Walk, w = W.w, p = W.p, D = G.Drive, R = G.dbg.ROAD, z = R.ln[1], x = w.T.lx / 2 + 30, g = T.ground(x, z, w.meta.spawn.y + 2); W.night = false; if (p.fly) W.act('fly');
  const c = T.build('car', x, z, Math.PI / 2, { solo: 1, seed: 4242 }); c.y = g; c.mode = 'park'; c.v = 0; c.empty = true; T.place(c, 0); G.Occ.add(c, 'fit');
  const st = w.bid(G.MAT.stone, '#9a9a9a'); for (let a = -12; a <= 12; a++) for (let y = g; y < g + 12; y++) w.set(Math.floor(c.x) + a, y, Math.floor(c.z) + 3, st);   // a wall right at the driver's door
  Object.assign(p, { x: c.x, y: g, z: c.z - 5 }); D.enter({ u: c, n: 0, now: 1 }); D.exit(1); for (let i = 0; i < 30; i++) W.update(1 / 60);
  if (!W.tp) W.act('tp'); p.yaw = -Math.PI * .5; p.pitch = -.35; return [p.x - c.x, p.z - c.z].map(v => v.toFixed(1)).join(',') })()`;
export default {
  start: [...game({ type: 'cottage', floors: 2, size: 1, garden: 2, trees: 2, fence: 1, furnish: 1, roof: 'any', style: 'any', site: ['town', 'river'], biome: 'meadow', town: 1, pets: 1 }, 2771481607), '(()=>{ G.Quality.lock = 7; return 1 })()', 'wait:8000'],
  shots: [
    { name: 'boat-moored', note: 2, title: 'The rowing boat of a house with no boathouse: moored beside the end of the boardwalk where open water lies under its whole hull (before, it lay on the bank among the bushes)', steps: [AT(BOAT, 34, 22, 'Math.PI * .75'), 'wait:20000'] },
    { name: 'kayaks-afloat', note: 3, title: 'The kayaks of a rental: each lies on open water from bow to stern, nothing in any hull', steps: [AT(RENT, 40, 24, 'Math.PI * .25'), 'wait:20000'] },
    { name: 'out-of-car', note: 4, title: 'Getting out of a car parked tight against a wall: the player steps out onto free floor round the car, not into the wall', steps: [OUT, 'wait:15000'] },
  ],
};
