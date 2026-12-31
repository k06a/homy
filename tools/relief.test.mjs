// Landforms of the world generator (src/game/31_terrforms.js): node tools/relief.test.mjs
// Runs the height function of the game without a browser: 1. the same seed gives the same land whatever is asked first; 2. every landform
// of the "Relief" option really stands in sight of the house; 3. without the option the land around the home is free of them;
// 4. far away the seed makes all of them; 5. caves stay inside their cells and above the bottom of the world; 6. streams and lava flows
// run downhill, the same whatever was asked first, and no water hangs in the air.
import fs from 'node:fs';
import assert from 'node:assert';
import path from 'node:path';
import { GW } from './genv.mjs';
import { fileURLToPath } from 'node:url';
const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), '../src/game/');
const read = f => fs.readFileSync(dir + f, 'utf8');
const pre = 'const clamp = (x, a, b) => Math.max(a, Math.min(b, x)), lerp = (a, b, t) => a + (b - a) * t, TAU = Math.PI * 2, tr = (ru, en) => en, IN_WORKER = true;' +
  'const ST_G = 1600, Settle = { on: false, pad: () => false, cell: () => ({ s: null }) }, Roads = { on: false, ok: () => false };' +
  'const NUL = new Proxy({}, { get: (t, k) => k === "on" ? false : () => null }), Port = NUL, Air = NUL;';   // no towns, roads, ports or airports: the land alone (as tools/lava.test.mjs)
const G = new Function(pre + read('30_lv.js') + read('31_ecotone.js') + read('31_terrain.js') + read('31_terrcrag.js') + read('31_terrforms.js') + read('31_terrgeo.js') + '; return { Terr, RELIEF, FORM_G, CAVE_G, CAVE_R, LG, WL0, LSY, hash2 };')();
const { Terr, RELIEF, LG, WL0, LSY } = G, mk = (seed, relief, site) => new Terr(seed, 150, 200, { site: site || ['town'], biome: 'meadow', town: 1, relief, gw: GW });   // the current rules (springs, the even water level, …)
const pts = (n, R, s) => { const o = []; for (let i = 0; i < n; i++) o.push([Math.round((G.hash2(i, 1, s) - .5) * 2 * R), Math.round((G.hash2(i, 2, s) - .5) * 2 * R)]); return o; };
const sig = (T, P) => P.map(([x, z]) => [T.at(x, z).toFixed(3), T.lf, T.wl, T.rk, T.pool, T.lq.toFixed(3)].join(':')).join('|');
let cones = 0, awake = 0, sinks = 0, rifts = 0, table = 0, caves = 0, grots = 0, streams = 0, springs = 0, joined = 0, ponds = 0, wet = 0, lavas = 0, quench = 0;
for (let seed = 1; seed <= 12; seed++) {
  // 1. determinism: another order of questions, another scale asked first
  const P = pts(400, 6000, seed), A = mk(seed, RELIEF), B = mk(seed, RELIEF.slice());
  B.q = 32; for (const [x, z] of P.slice().reverse()) B.at(x + 7, z - 3); B.q = 0; B.caves(-900, -900, 900, 900, []);
  assert.equal(sig(A, P), sig(B, P), 'seed ' + seed + ': the land depends on what was asked first');
  // 2. the landforms of the option stand by the house
  const T = A, V = T.hfm.find(f => f.t === 0), S = T.hfm.find(f => f.t === 1), F = T.hfm.find(f => f.t === 2), C = T.hp, hx = 75, hz = 100;
  assert.ok(V && S && F && C, 'seed ' + seed + ': a forced landform is missing');
  for (const f of [V, S, F]) { const d = Math.hypot(f.x - hx, f.z - hz); assert.ok(d > 250 && d < 1300, 'seed ' + seed + ': landform ' + f.t + ' is ' + Math.round(d) + ' cells from home'); }
  let h = T.at(V.x, V.z); assert.ok(T.lf === 4 && h === V.lv && h > LG + 120 && h < LSY - 40, 'seed ' + seed + ': no lava lake in the crater (' + h + ')');
  assert.ok(T.at(V.x + V.rc + 6, V.z) > V.lv, 'the rim of the crater stands above the lava');
  { let lava = 0; for (let a = 0; a < 6.28; a += .01) { T.at(V.x + Math.cos(a) * V.R * .35, V.z + Math.sin(a) * V.R * .35); if (T.lf === 4 && T.lq > .01) lava++; } assert.ok(lava >= 2, 'seed ' + seed + ': no lava flows on the flank'); }
  h = T.at(S.x, S.z); assert.ok(h < T.wl - 2 && T.wl === WL0, 'seed ' + seed + ': the sinkhole holds no water'); assert.ok(T.at(S.x + S.R + 6, S.z) > WL0 + 12, 'seed ' + seed + ': the sinkhole has no walls');
  { let dry = 0, deep = 1e9; for (let u = -F.L * .6; u <= F.L * .6; u += 20) for (let v = -60; v <= 60; v += 2) { const y = T.at(F.x + F.ax * u - F.az * v, F.z + F.az * u + F.ax * v); if (T.wl === 0 && y < 30) { dry++; deep = Math.min(deep, y); } }
    assert.ok(dry > 20 && deep < 26, 'seed ' + seed + ': the rift is not a deep dry crack (' + dry + ' cells, floor ' + deep + ')'); }
  { let lo = 1e9, hi = -1e9, red = 0; for (let i = -500; i <= 500; i += 5) for (const k of [0, 1]) { const y = T.at(C.x + (k ? 0 : i), C.z + (k ? i : 0)); if (T.lf === 1) red++; lo = Math.min(lo, y); hi = Math.max(hi, y); }
    assert.ok(T.at(C.x, C.z) < WL0 && hi - lo > 50 && red > 80, 'seed ' + seed + ': no canyon in a table land (' + Math.round(lo) + '..' + Math.round(hi) + ')'); }
  // (since FALL_GW the waterfall behind the house stands only where the mountain gives it a step: where there is one its cave is behind it; and the option keeps its word either way, a cave in sight of the house)
  if (T.home) assert.ok(T.caves(T.home.x - 5, T.home.z - 5, T.home.x + 5, T.home.z + 60, []).some(c => c.ex === T.home.x), 'seed ' + seed + ': no cave behind the home waterfall');
  assert.ok(T.caves(hx - 900, hz - 900, hx + 900, hz + 900, []).some(c => Math.hypot(c.ex - hx, c.ez - hz) < 900), 'seed ' + seed + ': no cave in sight of the house');   // (the cave behind the old home waterfall was 700 to 900 cells away)
  // the lot and the street keep their level
  for (const [x, z] of [[75, 100], [0, 0], [150, 200], [-400, -20], [900, -20], [75, -30]]) { const a = T.at(x, z); assert.ok(Math.abs(a - mk(seed, []).at(x, z)) < 1e-9 && T.lf === 0, 'seed ' + seed + ': a landform touches the lot or the street at ' + x + ',' + z); }
  // 3. without the option the land around the home has none
  const N = mk(seed, []); for (const [x, z] of pts(900, 900, seed + 50)) { if (Math.hypot(x - 75, z - 100) > 900) continue; N.at(x, z); assert.ok(!N.lf && N.wl && !N.cl, 'seed ' + seed + ': a landform by the home that nobody asked for'); }
  // 4. what the seed makes far away (an area of 12 × 12 km)
  for (let gz = -25; gz < 25; gz++) for (let gx = -25; gx < 25; gx++) for (const f of N.forms(gx, gz)) if (Math.floor(f.x / G.FORM_G) === gx && Math.floor(f.z / G.FORM_G) === gz) { if (f.t === 0) { cones++; if (f.act) awake++; assert.ok(f.rim < LSY - 44, 'a volcano is taller than the world'); } else if (f.t === 1) sinks++; else rifts++; }
  for (const [x, z] of pts(1500, 30000, seed + 90)) { N.at(x, z); if (N.lf === 1) table++; }
  // 5. caves
  for (const c of N.caves(-3000, -3000, 3000, 3000, [])) { caves++; if (c.wet) grots++;
    assert.ok(c.n.length >= 12 && c.x1 - c.x0 < 2 * G.CAVE_R + 60, 'a cave is too small or too wide');
    for (let i = 0; i < c.n.length; i += 4) { assert.ok(c.n[i + 1] - c.n[i + 3] * .55 >= 1 && c.n[i + 1] + c.n[i + 3] < LSY, 'a cave leaves the world'); assert.ok(Math.hypot(c.n[i] - 75, c.n[i + 2] - 100) > 120, 'a cave under the home'); } }
  // 6. liquids run downhill (Terr.flow): the stream of every waterfall and the lava flows of the volcano are the same whatever was asked
  // first, a flow never climbs, running water is held by the ground on every side, and lava that met water stands on black stone
  { const fl = T2 => { const o = T2.home ? [T2.home] : []; for (let gz = -3; gz < 3; gz++) for (let gx = -3; gx < 3; gx++) { const w = T2.fall(gx, gz, false); if (w) o.push(w); const sp = T2.spring(gx, gz); if (sp && T2.stream(sp).n >= 12) { o.push(sp); if (T2 === A) springs++; } } return o; };   // (springs: the same stream, laid when it has a run)
    const FA = fl(A), FB = fl(B); assert.equal(FA.length, FB.length);
    FA.forEach((w, i) => { const S = A.stream(w), S2 = B.stream(FB[i]); assert.ok(w.x === FB[i].x && w.lp === FB[i].lp && S.n === S2.n && (!S.n || (S.end === S2.end && S.P.join() === S2.P.join())), 'seed ' + seed + ': a stream depends on what was asked first');
      streams++; if (!S.n) return; if (S.end === 'water') joined++; else ponds++;
      for (let j = 1; j < S.n; j++) assert.ok(S.P[j * 4 + 2] <= S.P[j * 4 - 2] && S.P[j * 4 + 3] > S.P[j * 4 - 1], 'seed ' + seed + ': a stream runs uphill');
      const x0 = Math.floor(Math.min(w.x - 20, S.x0)), x1 = Math.ceil(Math.max(w.x + 20, S.x1)), z0 = Math.floor(Math.min(w.z - 30, S.z0)), z1 = Math.ceil(Math.max(w.z + 5, S.z1)), Wd = x1 - x0 + 3, Hd = z1 - z0 + 3, hs = new Int16Array(Wd * Hd), pl = new Int16Array(Wd * Hd), wl = new Int16Array(Wd * Hd);
      for (let z = z0 - 1; z <= z1 + 1; z++) for (let x = x0 - 1; x <= x1 + 1; x++) { const q = (z - z0 + 1) * Wd + x - x0 + 1; hs[q] = Math.floor(A.at(x, z)); pl[q] = A.pool; wl[q] = A.wl; }
      for (let z = 1; z < Hd - 1; z++) for (let x = 1; x < Wd - 1; x++) { const q = z * Wd + x, L = pl[q]; if (!L || hs[q] >= L) continue; wet++;
        for (const n of [q - 1, q + 1, q - Wd, q + Wd]) assert.ok(pl[n] > hs[n] || Math.max(hs[n], wl[n] > hs[n] ? wl[n] : 0) >= L, 'seed ' + seed + ': water hangs in the air at ' + (x + x0 - 1) + ',' + (z + z0 - 1)); } });
    const V2 = B.hfm.find(f => f.t === 0); A.at(V.x + 60, V.z); B.at(V2.x - 60, V2.z);
    assert.ok(V.lp.length === V.fl.length && V.lp.every((F, j) => F.end === V2.lp[j].end && F.P.join() === V2.lp[j].P.join()), 'seed ' + seed + ': a lava flow depends on what was asked first');
    for (const F of V.lp) { lavas++; assert.ok(F.L >= 40, 'seed ' + seed + ': a lava flow of ' + F.L + ' cells'); for (let j = 1; j < F.n; j++) assert.ok(F.P[j * 4 + 3] >= F.P[j * 4 - 1], 'the way along a lava flow runs back');
      if (F.dr) { quench++; const y = A.at(Math.round(F.dx), Math.round(F.dz)); assert.ok(y > F.wl && A.lf === 4, 'seed ' + seed + ': no black stone where lava met the water'); } } }
}
assert.ok(cones > 20 && awake > 8 && awake < cones && sinks > 60 && rifts > 60 && table > 400 && caves > 100, 'the seed makes too few landforms: ' + JSON.stringify({ cones, awake, sinks, rifts, table, caves, grots }));
assert.ok(springs >= 12, 'too few springs with a brook in 12 worlds: ' + springs);
console.log('relief: ok,', JSON.stringify({ volcanoes: cones, awake, sinkholes: sinks, rifts, tablePoints: table, caves, grottos: grots, streams, springs, joined, ponds, wetCells: wet, lavaFlows: lavas, metWater: quench }), 'in 12 worlds');
