// The running waters of a square are a fact of the seed: node tools/waterfact.test.mjs
// A flight profile (build 691, the cloud machine): one frame of 822 ms. A town drawn in the frame asked the land of one point
// (Cover.of → Terr.at); the point lies in a 900 × 900 square whose spring was not looked for yet, so the frame looked for it: every
// candidate spot and every step of its brook asks where water stops (Terr.wstop → Settle.pad), and that question grew a settlement
// of the square with its footpaths, which listed the roads and the railways of its land. The question every reader of the generator
// asks first (Land.readyAt) had said yes: it knew the cells of the point, not the square its waters are found in.
// RULE (docs/ARCHITECTURE.md, "A read that looks far through a near one is still a far read"): the waterfall and the spring of a
// square with their streams are worked out by a worker (Facts 'water': Terr.waters, put here by Terr.watersTake), and Land.readyAt
// asks whether the squares of its box are told (Terr.watersTold).
//   1. Terr.waters is a function of the seed and the square: the same on a second terrain of the same world, and the land has both
//      springs and waterfalls with water in them;
//   2. while the fact is on its way watersTold says no and looks for no water itself; when it has come the square is known and
//      the land of every point of it (the source, the bed of the brook, the pool) is read with no search: no spot tried, no brook
//      traced, no settlement asked;
//   3. the land read from the told waters is the land read from the waters found here;
//   4. where no worker works the page works out one square a scan; what was told is put again after the list was emptied;
//   5. Land.readyAt asks the question, and so does the column the page makes itself (Land.tryCol: a new game began with 2.8 s in
//      the first column under the player, the search for the spring of the home square).
import fs from 'node:fs';
import { game } from './gen/load.mjs';
let fail = 0; const ok = (c, m) => { console.log((c ? '✓ ' : '✗ ') + m); if (!c) fail++; };
const W0 = await game(), W = W0.G, F = W.Facts, GW = (await import('./genv.mjs')).GW;
const mk = () => new W0.Terr(20261139, 120, 124, { site: ['town'], gw: GW }), T = mk(), T2 = mk(), T3 = mk();
// 1
ok(typeof T.waters === 'function' && typeof T.watersTold === 'function', 'the terrain says what waters a square has (Terr.waters) and whether they are known (Terr.watersTold)');
if (!fail) {
  const sq = []; for (let gz = -4; gz < 4; gz++) for (let gx = -4; gx < 4; gx++) sq.push([gx, gz]);
  const plain = r => JSON.stringify(r, (k, v) => v instanceof Map ? [...v] : ArrayBuffer.isView(v) ? [...v] : v);
  const A = sq.map(([x, z]) => T2.waters(x, z)), sub = sq.map((c, i) => i).filter(i => A[i].f || A[i].s || i % 5 === 0);
  const same = sub.filter(i => plain(T3.waters(sq[i][0], sq[i][1])) === plain(A[i])).length;
  const ns = A.filter(r => r.s && r.s.st.n >= 12).length, nf = A.filter(r => r.f && (r.f.cut ? r.f.st.up > 0 : r.f.st.n > 0)).length;
  ok(same === sub.length, `the same on a second terrain of the same world (${same} of ${sub.length} squares)`);
  ok(ns >= 1 && nf >= 1, `squares of that land have running water: ${ns} springs, ${nf} waterfalls of ${sq.length} squares`);
  ok(A.every(r => (!r.f || r.f.st) && (!r.s || r.s.st)), 'every water comes with its traced stream');
  // 2, 3
  const keepF = { w: F.w, got: F.got, ask: F.ask, n: F.n, own: F.own }, kp = { pad: W.Settle.pad, flow: T.flow, fallOn: T.fallOn, wstop: T.wstop, knick: T.knick };
  let pads = 0, seek = 0; W.Settle.pad = function () { pads++; return kp.pad.apply(this, arguments); };
  for (const n of ['flow', 'fallOn', 'wstop', 'knick']) T[n] = function () { seek++; return kp[n].apply(this, arguments); };
  try {
    const L = { inf: 1, T, px: 0, pz: 0 }; F.reset(L); F.own = 0;
    const i = A.findIndex(r => r.s && r.s.st.n >= 12), [gx, gz] = sq[i], box = [gx * 900 + 100, gz * 900 + 100, gx * 900 + 300, gz * 900 + 300];
    ok(T.watersTold(...box) === false && pads === 0 && seek === 0, `the fact on its way: watersTold says so and looks for no water itself (${seek} searches, ${pads} settlements asked)`);
    F.put('water', gx, gz, structuredClone(A[i]));
    ok(T.watersTold(...box) === true && seek === 0, 'told by the fact: known, still no search');
    const s = A[i].s, S = s.st, pts = [[s.x, s.z], [s.x + 3, s.z - 2]]; for (let k = 0; k < S.n; k += 3) pts.push([Math.round(S.P[k * 4]), Math.round(S.P[k * 4 + 1])], [Math.round(S.P[k * 4]) + 4, Math.round(S.P[k * 4 + 1]) - 3]);
    for (let k = 0; k < 60; k++) pts.push([gx * 900 + 20 + (k * 131) % 860, gz * 900 + 20 + (k * 277) % 860]);
    const mine = pts.filter(([x, z]) => Math.floor(x / 900) === gx && Math.floor(z / 900) === gz);
    seek = 0; let hit = 0; for (const [x, z] of mine) { if (T.springAt(x, z)) hit++; T.fallAt(x, z); T.fallNear(x, z); }
    ok(mine.length > 60 && hit > 10 && seek === 0, `the water of ${mine.length} points of the square is read with no search (${hit} on the spring or its brook, ${seek} searches)`);
    let diff = 0; for (const [x, z] of mine) { const a = T.at(x, z), b = T2.at(x, z); if (a !== b) diff++; }
    ok(diff === 0, `the land from the told waters is the land from the waters found here (${mine.length} points, ${diff} differ)`);
    // 4
    const j = A.findIndex((r, k) => k !== i && (r.f || r.s)), k2 = A.findIndex((r, k) => k !== i && k !== j), b = (q) => [sq[q][0] * 900 + 10, sq[q][1] * 900 + 10, sq[q][0] * 900 + 20, sq[q][1] * 900 + 20];
    F.begin(); const t1 = T.watersTold(...b(j)), t2 = T.watersTold(...b(k2));
    ok(t1 === true && t2 === false, 'no worker: the page works out one square a scan and the next waits');
    T.falls.clear(); seek = 0;
    ok(T.watersTold(...box) === true && seek === 0 && T.springAt(s.x, s.z), 'the list of the falls emptied: what was told is put again, with no search');
  } finally { W.Settle.pad = kp.pad; for (const n of ['flow', 'fallOn', 'wstop', 'knick']) T[n] = kp[n]; Object.assign(F, keepF); }
}
// 5
const st = fs.readFileSync(new URL('../src/game/32_land_stream.js', import.meta.url), 'utf8'), ra = st.slice(st.indexOf('  readyAt('), st.indexOf('  tryCol('));
ok(ra.includes('watersTold('), 'Land.readyAt asks whether the waters of its squares are told');
{
  const tc = st.slice(st.indexOf('  tryCol('), st.indexOf('  jmake(')), iw = tc.indexOf('watersTold('), io = tc.lastIndexOf('this.own(cx, cz)');
  ok(iw > 0 && iw < io, 'a column the page makes itself waits for the waters of its place before it reads the land');
}
console.log(fail ? `${fail} failed` : 'all passed'); process.exit(fail ? 1 : 0);
