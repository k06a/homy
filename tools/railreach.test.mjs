// The roads of the stations round a place, without making the railways that cannot send one there (src/game/35_track.js: Rail.roads;
// docs/ARCHITECTURE.md, "What is far is not asked for"): node tools/railreach.test.mjs
// A railway of a region is long to make and drags its neighbours in, and the first look at a fresh place asks for the roads of the
// stations round it. So only the regions with a town near enough are asked. This test holds the two halves of that:
//  1. the road of a station lies no farther beyond the edge of its town than RL_SRD, all of it;
//  2. what Rail.roads gives for a rectangle is what all the railways round it give, none left out, in worlds of several seeds;
//  3. and it does ask fewer of them: a rectangle beside no town makes no railway;
//  4. a road or a railway is given once (Roads.cand, Rail.cand): the cells of a rectangle are worked out while they are asked for, and that asks for other
//     rectangles; the mark by which a road was known as given already was theirs by then, and it was given again (a junction with itself).
import { game } from './gen/load.mjs';
const W = await game(), { Rail, Roads, Terr, Settle, GENV } = W, G = 1600, RG = G * 4, SRD = Rail.srd, bad = [], ok = (c, s) => { console.log((c ? 'ok   ' : 'FAIL ') + s); if (!c) bad.push(s); };
const land = seed => new Terr(seed, 120, 140, { site: ['town'], gw: GENV.gw, relief: [] });
let far = 0, roads = 0, asked = 0, miss = [], order = 0, idle = 0, quiet = 0;
for (const seed of [777, 4242, 20261129]) {
  const T = land(seed), all = [];   // every railway of the regions round, and the roads of its stations
  for (let rz = -2; rz <= 1; rz++) for (let rx = -2; rx <= 1; rx++) { const r = Rail.loop(T, rx, rz); if (!r) continue; for (const q of r.st) { const o = Rail.sroad(T, r, q); if (!o) continue; roads++; all.push(o); for (let i = 0; i < o.n; i++) far = Math.max(far, Math.hypot(o.px[i] - q.s.x, o.pz[i] - q.s.z) - q.s.R); } }
  const F = land(seed);   // …and the same land asked for a few cells, each from the start of nothing but the cells before it
  for (const [gx, gz] of [[-3, -3], [-2, 2], [2, -2], [1, 2], [-1, -3], [3, 3], [0, 3]]) {
    const x0 = gx * G, z0 = gz * G, n0 = Rail.init(F).loops.size, L = Rail.roads(F, x0, z0, x0 + G, z0 + G, []).filter(o => !/^sttr/.test(o.key)), n1 = Rail.init(F).loops.size; asked++;
    const want = all.filter(o => o.x0 <= x0 + G && o.x1 >= x0 && o.z0 <= z0 + G && o.z1 >= z0), K = new Set(L.map(o => o.key)); for (const o of want) if (!K.has(o.key)) miss.push(`${seed} ${gx},${gz}: ${o.key}`);
    let near = false; for (let cz = gz - 2; cz <= gz + 2; cz++) for (let cx = gx - 2; cx <= gx + 2; cx++) { const s = Settle.kmax(F, cx, cz) >= 1 && Settle.cell(F, cx, cz).s; if (s && s.kind >= 1 && s.x + s.R + SRD >= x0 && s.x - s.R - SRD <= x0 + G && s.z + s.R + SRD >= z0 && s.z - s.R - SRD <= z0 + G) near = true; }
    if (!near) { quiet++; if (n1 > n0) idle++; }
  }
}
let twice = 0, rects = 0; for (const seed of [777, 4242, 20261129]) { const T = land(seed), N = Roads.init(T); for (let gz = -5; gz < 5; gz++) for (let gx = -5; gx < 5; gx++) { const L = Roads.cand(T, N, gx * G, gz * G, gx * G + G, gz * G + G, []); const M = Rail.cand(T, gx * G, gz * G, gx * G + G, gz * G + G, []); rects++; if (new Set(L).size < L.length || new Set(M).size < M.length) twice++; } }
ok(roads > 40 && far < SRD - 100, `1. ${roads} roads of stations, the farthest reaches ${far.toFixed(0)} cells beyond its town (${SRD} are looked at)`);
ok(!miss.length, `2. ${asked} rectangles have every road that comes there${miss.length ? ', left out: ' + miss.slice(0, 5).join('; ') : ''}`);
ok(quiet > 0 && !idle, `3. ${quiet} of them lie beside no town, ${idle} made a railway`);
ok(!twice, `4. ${twice} of ${rects} rectangles name a road twice`);
if (bad.length) { console.log(`${bad.length} failed`); process.exit(1); } console.log('OK');
