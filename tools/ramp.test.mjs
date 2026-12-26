// Road ramps of shaped blocks (src/game/10_shape.js) in a real game, headless: node tools/ramp.test.mjs
//  1) a test strip high over the world (not the generated land): flat, then a ramp of 1 cell in 6 over 120 cells, then flat again, once of
//     shaped blocks and once as the old staircase of whole cells. A walker and a car go up each: on the ramp the feet stay on the slope and
//     on the ground, and the car's pitch and height change smoothly (the staircase is the measure of what was there before);
//     Then a banked bend that climbs (the slope runs diagonally over the cells): along it and across it no step bigger than a quarter;
//  2) the generated link road from the home street to town (seed 20261139, it climbs 44 cells): its lanes are shaped and the ground under
//     a wheel has no step bigger than a quarter of a cell along it. Where the snow begins its own cell lies on the road (docs/ARCHITECTURE.md
//     "The cover of a way is the way's"): that edge is counted apart, one cell high, and the lanes under the snow climb as smoothly.
// URL=file:///…/index.html runs another build (an old one: part 1 then measures only the staircase, part 2 reports and fails).
import { execFileSync } from 'node:child_process';
import { game, TOWN, LOAD } from './shots/lib.mjs';
const STRIP = `(()=>{ const W = G.Walk, w = W.w, D = G.Drive, S = G.Shape, R = {}; G.Fp.on = false; G.Town.carT = 1e9; G.Town.routeT = 1e9; G.Town.cars.length = 0;
  const y0 = Math.floor(w.meta.spawn.y) + 70, X = Math.floor(W.p.x), Z0 = Math.floor(W.p.z), B = w.bid(G.MAT.concrete, '#4b4d52'), hf = new Float32Array(18 * 18);
  const H = z => y0 + Math.min(20, Math.max(0, (z - Z0 - 60) / 6));   /* the height of the road at z */
  const lay = shaped => { for (let x = X - 8; x <= X + 8; x++) for (let z = Z0 - 20; z <= Z0 + 300; z++) {
      for (let Y = y0 - 4; Y < y0 + 40; Y++) if (w.get(x, Y, z)) w.set(x, Y, z, 0);
      let top = Math.floor(H(z)), id = 0;
      if (shaped && S) { hf[19] = H(z); hf[20] = H(z); hf[37] = H(z + 1); hf[38] = H(z + 1); const c = S.fit(hf, 19); top = S.y; if (c) id = S.id(w, B, c); }
      for (let Y = y0 - 4; Y < top; Y++) w.set(x, Y, z, B); if (id) w.set(x, top, z, id);
    } };
  const run = (n, f) => { for (let i = 0; i < n; i++) { W.update(1 / 60); if (f && f(i)) return i; } return n; };
  const off = () => { if (W.ride) { const o = W.ride; o.own = null; D.exit(true); D.halt = 0; run(5); const i = G.Town.cars.indexOf(o); if (i >= 0) G.Town.cars.splice(i, 1); } };
  for (const shaped of [0, 1]) {
    if (shaped && !S) break;
    const r = R[shaped ? 'ramp' : 'stairs'] = {}; off(); lay(shaped); w.remesh && w.remesh(1e4);
    /* on foot, from the flat up the ramp: how far the feet are from the slope, how long they are in the air, how much the eye jumps */
    const p = W.p; if (p.fly) W.act('fly'); Object.assign(p, { x: X + .5, y: y0 + .01, z: Z0 + 30, vy: 0, yaw: 0, pitch: 0, ground: true }); run(10);
    let dev = 0, air = 0, n = 0, jump = 0, ey = W.eyeY; W.joy = [0, -1];
    run(60 * 12, () => { if (p.z > Z0 + 70 && p.z < Z0 + 170) { n++; dev = Math.max(dev, Math.abs(p.y - H(p.z))); if (!p.ground) air++; jump = Math.max(jump, Math.abs(W.eyeY - ey)); } ey = W.eyeY; return p.z > Z0 + 200; });
    W.joy = [0, 0]; r.walk = { dev: +dev.toFixed(2), air: +(air / Math.max(1, n)).toFixed(2), eyeStep: +jump.toFixed(2), top: +(p.y - y0).toFixed(2) };
    /* a car up the ramp at a steady pace: the largest change of pitch in a frame, of the climb rate in a frame, frames in the air */
    const c = D.own('car', null, X + .5, y0, Z0 + 10, 0, 0); c.y = y0; p.fly = false; p.x = c.x + 2; p.z = c.z; p.y = y0; D.enter({ u: c, n: 0, now: 1 }); D.end(); run(20);
    let dt = 0, dv = 0, cair = 0, m = 0, t0 = c.tilt || 0, y1 = c.y, v1 = 0, pk = 0; D.tank = 1; W.joy = [0, -.6];
    run(60 * 20, () => { const vy = (c.y - y1) * 60; if (c.z > Z0 + 66 && c.z < Z0 + 174) { m++; dt = Math.max(dt, Math.abs((c.tilt || 0) - t0)); dv = Math.max(dv, Math.abs(vy - v1)); if (c.air > 0) cair++; pk = Math.max(pk, Math.abs(c.tilt || 0)); } t0 = c.tilt || 0; y1 = c.y; v1 = vy; return c.z > Z0 + 230; });
    W.joy = [0, 0]; r.car = { dTilt: +(dt * 180 / Math.PI).toFixed(2), dClimb: +dv.toFixed(2), air: cair, frames: m, tilt: +(pk * 180 / Math.PI).toFixed(1), top: +(c.y - y0).toFixed(2), z: +(c.z - Z0).toFixed(0) };
    off();
  }
  /* a bend that climbs and leans: a quarter circle of radius 40 round (X + 60, Z0 + 60), 12 cells wide, up 1 in 6 along the arc and 1 in 7
     across it (a banked bend: the slope runs diagonally over the cells). Laid once as whole cells, once shaped; along five lines of the
     road the ground is sampled every 0.1 cell: the biggest change between two samples (a staircase: a whole cell; a ramp: a quarter) */
  const CX = X + 60, CZ = Z0 + 60, R0 = 40, HA = (x, z) => { const r = Math.hypot(x - CX, z - CZ), a = Math.atan2(z - CZ, x - CX); return y0 + Math.max(0, Math.min(Math.PI / 2, a)) * R0 / 6 + (r - R0) / 7; };
  const bend = shaped => { for (let x = CX - 4; x <= CX + R0 + 8; x++) for (let z = CZ - 4; z <= CZ + R0 + 8; z++) {
      for (let Y = y0 - 4; Y < y0 + 24; Y++) if (w.get(x, Y, z)) w.set(x, Y, z, 0);
      const r = Math.hypot(x + .5 - CX, z + .5 - CZ); if (r < R0 - 7 || r > R0 + 7 || x + .5 < CX || z + .5 < CZ) continue;
      let top = Math.floor(HA(x + .5, z + .5)), id = 0;
      if (shaped && S) { hf[19] = HA(x, z); hf[20] = HA(x + 1, z); hf[37] = HA(x, z + 1); hf[38] = HA(x + 1, z + 1); const c = S.fit(hf, 19); top = S.y; if (c) id = S.id(w, B, c); }
      for (let Y = y0 - 4; Y < top; Y++) w.set(x, Y, z, B); if (id) w.set(x, top, z, id);
    } };
  R.bend = {};
  for (const shaped of [0, 1]) {
    if (shaped && !S) break;
    bend(shaped); w.remesh && w.remesh(1e4); let jump = 0, n = 0, at = null;
    for (const dr of [-5, -2.5, 0, 2.5, 5]) { let prev = null; for (let a = .05; a < Math.PI / 2 - .05; a += .1 / (R0 + dr)) { const x = CX + Math.cos(a) * (R0 + dr), z = CZ + Math.sin(a) * (R0 + dr), g = G.Ground.at(x, z, HA(x, z) + 2); if (g == null) { prev = null; continue; } n++; if (prev != null && Math.abs(g - prev) > jump) { jump = Math.abs(g - prev); at = [dr, +a.toFixed(2)]; } prev = g; } }
    let cross = 0; for (let a = .1; a < Math.PI / 2 - .1; a += .2) { let prev = null; for (let r = R0 - 5.5; r <= R0 + 5.5; r += .1) { const x = CX + Math.cos(a) * r, z = CZ + Math.sin(a) * r, g = G.Ground.at(x, z, HA(x, z) + 2); if (g == null) { prev = null; continue; } if (prev != null) cross = Math.max(cross, Math.abs(g - prev)); prev = g; } }
    R.bend[shaped ? 'ramp' : 'stairs'] = { jump: +jump.toFixed(2), cross: +cross.toFixed(2), at, n };
  }
  console.log('STRIP ' + JSON.stringify(R)); return 1 })()`;
// the link road of seed 20261139 runs along x = -643 from the street (z -45) to the town (z -455): its lanes from x -643 ± 9
const LINK = z => `(()=>{ const W = G.Walk, p = W.p; if (!p.fly) W.act('fly'); Object.assign(p, { x: -643, z: ${z}, y: W.w.T.at(-643, ${z}) + 12, vy: 0 }); return 1 })()`;
const SCAN = `(()=>{ const w = G.Walk.w, T = w.T, lk = T.link, R = { gw: T.gw, nshp: w.nshp || 0 }; if (!lk) { console.log('LINK none'); return 1; }
  let cells = 0, shaped = 0, jump = 0, at = null, n = 0, edges = 0, edge = 0;
  for (let z = lk.z1 + 24; z <= -60; z++) for (let x = lk.x - lk.w + 2; x < lk.x + lk.w - 2; x++) { if (!G.Town.loaded(x, z)) continue; const g = G.Ground.at(x + .5, z + .5, T.at(x, z) + 2); if (g == null) continue; cells++; const id = w.get(x, Math.floor(g), z); if (id && w.shp && w.shp[id]) shaped++; }
  for (const lx of [lk.x - 4.5, lk.x + 4.5]) { let prev = null, ps = 0; for (let z = lk.z1 + 24; z <= -60; z += .1) { if (!G.Town.loaded(lx, z)) { prev = null; continue; } const g = G.Ground.at(lx, z, T.at(lx, z) + 2); if (g == null) { prev = null; continue; } n++; const q = w.pal[w.get(Math.floor(lx), Math.floor(g - .02), Math.floor(z))], sn = q && String(q[1]).startsWith('#f2f5f9') ? 1 : 0;   /* (a shaped block has its shape after the colour) */
    if (prev != null && sn !== ps) { edges++; edge = Math.max(edge, Math.abs(g - prev)); } else if (prev != null && Math.abs(g - prev) > jump) { jump = Math.abs(g - prev); at = [lx, +z.toFixed(1)]; } prev = g; ps = sn; } }
  Object.assign(R, { cells, shaped, share: +(shaped / Math.max(1, cells)).toFixed(2), jump: +jump.toFixed(2), at, n, edges, edge: +edge.toFixed(2) }); console.log('LINK ' + JSON.stringify(R)); return 1 })()`;
const steps = [...game(TOWN, 20261139), STRIP, LINK(-120), LOAD, LINK(-260), LOAD, LINK(-400), LOAD, LINK(-260), LOAD, SCAN];
const out = execFileSync('node', ['tools/shot.mjs', ...steps], { encoding: 'utf8', maxBuffer: 1 << 26, timeout: 40 * 60e3 });
const get = k => { const m = out.match(new RegExp('\\[log\\] ' + k + ' (.+)')); return m ? JSON.parse(m[1]) : null; };
const S = get('STRIP'), L = get('LINK');
console.log('strip', JSON.stringify(S, null, 1)); console.log('link', JSON.stringify(L));
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL', m); } };
ok(S && S.ramp, 'the strip ran with shaped blocks');
if (S && S.ramp) {
  const a = S.ramp, b = S.stairs;
  ok(a.walk.dev < .35, 'feet stay on the slope: ' + a.walk.dev);
  ok(a.walk.air < .1, 'feet stay on the ground on the ramp: ' + a.walk.air);
  ok(a.walk.top > 19.5, 'the walker got to the top: ' + a.walk.top);
  ok(a.car.air === 0, 'no wheel leaves the ramp: ' + a.car.air + ' frames');
  ok(a.car.top > 19.5, 'the car got to the top: ' + a.car.top);
  ok(a.car.dClimb < b.car.dClimb * .5, 'the climb is smoother than on the stairs: ' + a.car.dClimb + ' vs ' + b.car.dClimb);
  ok(a.car.tilt > 6 && a.car.tilt < 14, 'the car leans with the slope (9.5°): ' + a.car.tilt);
  const c = S.bend && S.bend.ramp, d = S.bend && S.bend.stairs;
  ok(c && c.n > 1000, 'the banked bend was sampled: ' + (c && c.n));
  ok(c && c.jump <= .3, 'no step along a banked bend that climbs: ' + (c && c.jump) + ' (whole cells: ' + (d && d.jump) + ')');
  ok(c && c.cross <= .3, 'no step across it: ' + (c && c.cross) + ' (whole cells: ' + (d && d.cross) + ')');
}
ok(!!L, 'a world with ramps: gw ' + (L && L.gw));
if (L) { ok(L.cells > 1000, 'link road loaded: ' + L.cells); ok(L.share > .4, 'the link road is shaped: ' + L.share); ok(L.jump <= .3, 'no step along the lanes: ' + L.jump + ' at ' + L.at); ok(L.edges <= 2 && L.edge <= 1.3, 'the snow begins once on a lane, one cell high: ' + L.edges + ' edges, ' + L.edge); }
if (fails) { console.log(fails + ' failed'); process.exit(1); }
console.log('ramp: ok');
