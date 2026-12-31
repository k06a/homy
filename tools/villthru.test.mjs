// A road that ends at a village goes on through it (Urban.rd, Town.rdFrom, Town.leave), in node:   node tools/villthru.test.mjs
// Only the planned towns had a net of streets for the traffic. A village has streets that a car drives on (the navigator knew them), and yet
// each car that came to one found no way on, turned round on the lane before the first house, and the row behind it stood: seed 4242, the
// highway into Montada at -3860,2820, 120 to 320 car-seconds of halts in 140 s, every car of it on its way to the highway on the other side.
//   1. the villages of four worlds: each has a net of streets, in one part, and nearly every road that ends there has its gate to it;
//   2. where two roads end at a village, a car that comes by one has a way out by another: from the lane it is in to the lane it leaves by,
//      on the streets all the way and through nothing that is built;
//      (the flower bed in the middle of Montada stood a cell inside the lane: the first car through stood before it for good);
//   3. nobody lives on the way: where the residents go to stay (the middle of the village, a round of the streets) is beside the carriageway
//      (they met on the crossing in the middle, and every car waited for them);
//   4. a leg of the streets that follows another one begins on its last cells, without a corner (each began where the other ended, up to a radian
//      askew: a van left its way there for good and 27 cars waited for it);
//   5. a planned town keeps the net it had;
//   control: with the list of the towns alone (P.rd) no village lets anybody through.
import fs from 'node:fs';
import { load, fakeLand } from './city.mjs';
import { GW } from './genv.mjs';
const S = fs.readFileSync(new URL('../src/game/74_town_spawn.js', import.meta.url), 'utf8'), E = fs.readFileSync(new URL('../src/game/74_town_tee.js', import.meta.url), 'utf8'), F = fs.readFileSync(new URL('../src/game/77_folk_work.js', import.meta.url), 'utf8');
const cut = (s, a, b) => { const i = s.indexOf(a), j = s.indexOf(b, i); if (i < 0 || j < 0) throw new Error('not found: ' + a); return s.slice(i, j); };
const X = load(['31_terrcrag', '31_terrforms', '31_terrgeo', '35_roads', '35_span', '35_track', '35_track_net', '35_track_route', '35_track_trunk', '35_tunnel', '38_air', '38_port', '38_seaway', '73_navi', '73_kin'],
  { BigMap: {}, Minimap: {}, StShare: {}, now: () => performance.now(), Volc: { reach: () => 1 }, Lock: { reg() {} }, Walk: { w: null } },
  `const RD_STUB = 160, RD_BEND = 45, RM_OUT = 1e5, RM_ON = 34, TOWN_VL = 34, RM_SWING = 4;
  const Town = { w: null, cars: [], rdFull: () => false, ${cut(S, '  rdBy(', '\n')}
 ${cut(S, '  rdPeak(', '\n')}
 ${cut(S, '  pathOf(', '  pathAt(')} ${cut(S, '  rdPath(', '  rdTraffic(')} ${cut(S, '  rdJoin(', '  // on the road out')} ${cut(S, '  legEnd(', '\n')}
 ${cut(S, '  roam(', '\n  },')}
  },
 ${cut(S, '  rdTakes(', '  rdWait(')} ${cut(S, '  rmSharp(', '  rdBack(')} ${cut(E, '  rdCode(', '  // the turn from path P')} };
  Kin.rmin = () => 18.6;
  const FOLK_KERB = 3, Folk = { nav: () => null, openOn: () => false, ${cut(F, '  spot(P, ag', '  near(P, pt')} };
  X.Folk = Folk; X.Town = Town; X.Terr = Terr; X.Roads = Roads; X.Urban = Urban; X.use = w => { Walk.w = Town.w = w; };`);
const { Town, Settle, Urban, Roads } = X; let fails = 0; const ok = (c, m) => { if (!c) fails++; console.log((c ? 'ok   ' : 'FAIL ') + m); };
const world = (seed, site) => { const T = new X.Terr(seed, 120, 124, { site, gw: GW }); T.at(0, 0); const w = fakeLand(X, null); w.T = T; w.opt = { gw: GW }; w.inf = 1; return w; };
const all = (w, x0, z0, x1, z1) => Roads.list(w.T, x0, z0, x1, z1, 1); Roads.listAvail = all;
const car = { id: 'car', seed: 5, len: 23, wid: 11.5, units: [1] };
const at = (w, s) => { const R = s.R + 60, out = []; for (const r of all(w, s.x - R, s.z - R, s.x + R, s.z + R)) if (!r.ring) for (const dir of [0, 1]) { const e = dir ? 0 : r.n - 1; if (Math.hypot(r.px[e] - s.x, r.pz[e] - s.z) > R) continue; const L = Town.rdPath(r, dir, 0); if (L.n >= 160 && Settle.at(w.T, L.x[L.n - 1], L.z[L.n - 1]) === s) out.push(L); } return out; };
const go = (L, seed = 5) => { const c = { ...car, seed, route: { path: L, s: L.n - 60 }, x: L.x[L.n - 60], z: L.z[L.n - 60] }; Town.roadNo = ''; return Town.leave(c); };
const N = { vil: 0, net: 0, whole: 0, roads: 0, gate: 0, two: 0, out: 0, off: 0, box: 0, old: 0, spots: 0, onway: 0, legs: 0, kink: 0 }, no = []; let town = 0, same = 0;
for (const [seed, site, V] of [[4242, ['town'], 1], [20261139, ['town'], 1], [777, ['river'], 1], [123456, ['forest'], 1]]) {
  const w = world(seed, site); X.use(w);
  for (let gz = -2; gz <= 2; gz++) for (let gx = -2; gx <= 2; gx++) { const s = Settle.cell(w.T, gx, gz).s;
    if (!s) continue; const I = s.kind === 0 ? at(w, s) : []; if (s.kind && (town > 3 || s.kind > 1) || !s.kind && !I.length) continue;
    const P = Settle.plan(w, s), net = Urban.net(P);
    if (s.kind) { if (P.rd) { town++; if (Urban.rd(P) === P.rd && net.E.length) same++; } continue; }
    N.vil++; if (net.E.length) N.net++; if (net.N.filter(q => q.e.length && q.g !== net.main).length <= net.N.length * .1) N.whole++;
    for (const L of I) {
      N.roads++; const e = L.n - 1, l = Math.hypot(L.x[e] - L.x[e - 8], L.z[e] - L.z[e - 8]) || 1; if (Urban.gate(P, net, L.x[e], L.z[e], (L.x[e] - L.x[e - 8]) / l, (L.z[e] - L.z[e - 8]) / l)) N.gate++;
      if (new Set(I.map(q => q.rd)).size < 2) continue; N.two++; const q = go(L); if (!q || q.out.rd === L.rd) { no.push(`seed ${seed} ${s.name} ${Math.round(L.x[e])},${Math.round(L.z[e])}: ${q ? 'back by the same road' : Town.roadNo}`); continue; } N.out++;
      const W = q.path, vil = 1; let off = 0; for (let i = 40; i < W.n - 40; i++) if (Math.hypot(W.x[i] - s.x, W.z[i] - s.z) < s.R * .8 && !Settle.way(P, vil, Math.round(W.x[i]), Math.round(W.z[i]))) off++;
      const b = Urban.blocked(P, W.x, W.z, W.n, car.wid / 2 - .5), j = Math.hypot(W.x[0] - L.x[L.n - 34], W.z[0] - L.z[L.n - 34]), k = Math.hypot(W.x[W.n - 1] - q.out.x[34], W.z[W.n - 1] - q.out.z[34]);
      // (what stands there is read from the plan itself, not from Urban.obst: a box higher than wheels climb and lower than a car's roof)
      for (const q of P.boxes || []) if (q[4] >= 2 && q[1] <= 6) for (let i = 40; i < W.n - 40; i++) { const u = Math.max(q[0] - W.x[i], 0, W.x[i] - q[3]), v = Math.max(q[2] - W.z[i], 0, W.z[i] - q[5]); if (Math.hypot(u, v) < car.wid / 2 - .1) { N.box++; no.push(`seed ${seed} ${s.name}: the way passes ${Math.hypot(u, v).toFixed(1)} from what stands at ${q[0]},${q[2]}`); break; } }
      if (off > 6 || b || j > 1 || k > 1.5) { N.off++; no.push(`seed ${seed} ${s.name}: ${off} points off the streets, ${b} through what is built, begins ${j.toFixed(1)} and ends ${k.toFixed(1)} from the lanes`); }
    }
    // one leg of the streets after another: the next begins on the last cells of the one before and has no corner there
    // (a join is counted once, however many of the six cars take it: four cars at one corner of one village are one corner)
    const seen = new Set(); for (let sd = 1; sd < 7; sd++) { const L = I[0], c = { ...car, seed: sd * 7919, route: { path: L, s: L.n - 60 }, x: L.x[L.n - 60], z: L.z[L.n - 60] }, r = Town.roam(c, 0); if (!r) continue; const W = r.path, e = W.n - 1, y = (Q, i) => Math.atan2(Q.x[i + 4] - Q.x[i], Q.z[i + 4] - Q.z[i]), wr = a => Math.abs(Math.atan2(Math.sin(a), Math.cos(a)));
      c.route = r; const q = Town.leave(c, { x: W.x[e], z: W.z[e], yaw: y(W, e - 4) }); if (!q) continue; r.next = q; const V = q.path, h = Math.min(W.n - 5, Math.round(Town.legEnd(r))), id = [V.x[0], V.z[0], W.x[h], W.z[h], V.x[Math.min(V.n - 1, 42)], V.z[Math.min(V.n - 1, 42)]].map(Math.round).join(); if (seen.has(id)) continue; seen.add(id); N.legs++; let k = 0; for (let i = 6; i < 42; i++) k = Math.max(k, wr(y(V, i) - y(V, i - 4)) / 4);
      if (Math.hypot(V.x[0] - W.x[h], V.z[0] - W.z[h]) > 2 || wr(y(V, 0) - y(W, h)) > .35 || k > 1 / 12) { N.kink++; if (N.kink < 4) no.push(`seed ${seed} ${s.name}: a leg begins ${Math.hypot(V.x[0] - W.x[h], V.z[0] - W.z[h]).toFixed(1)} cells and ${wr(y(V, 0) - y(W, h)).toFixed(2)} rad from the one before, radius ${(1 / k).toFixed(0)}`); } }
    // (in the way: a cell of the carriageway within two of the place, by the mask of the plan)
    for (let i = 0; i < 60; i++) { const a = i * 2.4, d = 30 + i * 2, ag = { i, role: 'aok'[i % 3], hh: { home: { x: s.x + Math.cos(a) * d, z: s.z + Math.sin(a) * d } } }, q = X.Folk.spot(P, ag, i & 1 ? 'centre' : 'walk', X.RNG(seed + i * 77), 2, 1); if (!q || q.seat) continue; N.spots++;
      if ([[0, 0], [2, 0], [-2, 0], [0, 2], [0, -2]].some(([u, v]) => Settle.way(P, true, Math.floor(q.x + u), Math.floor(q.z + v)))) { N.onway++; if (N.onway < 4) no.push(`seed ${seed} ${s.name}: a place to stay on the way, ${Math.round(q.x)},${Math.round(q.z)} (${q.nm})`); } }
    { const rd = Urban.rd; Urban.rd = P => P.rd || []; const n0 = P.net, h = P._hnav; P.net = null; P._hnav = null; if (Urban.net(P).E.length) N.old++; Urban.rd = rd; P.net = n0; P._hnav = h; }
  }
}
console.log('    ', JSON.stringify(N)); for (const m of no) console.log('      ', m);
ok(N.vil >= 12 && N.net === N.vil, `${N.net} of ${N.vil} villages have streets for the traffic`);
ok(N.whole === N.vil, `${N.whole} of them in one part`);
ok(N.gate >= N.roads * .9, `${N.gate} of ${N.roads} roads that end there have a gate`);
ok(N.two >= 8 && N.out >= N.two * .85, `${N.out} of ${N.two} cars with another road to leave by find the way to it`);
ok(!N.off, `every way on the streets, through nothing built, from lane to lane`);
ok(!N.box, `${N.box} ways run into a flower bed, a well or a trough at the edge of the street`);
// (13 of 132 corners in gw 154, 16 of 132 in gw 155, 11 % over eight worlds of either: a tenth, give or take three of them by chance)
ok(N.legs > 60 && N.kink < N.legs * .16, `${N.kink} of ${N.legs} legs begin with a corner behind the leg before (what is left are the crossings a leg begins at; joined end to end it was every one)`);
ok(N.spots > 500 && N.onway <= N.spots * .01, `${N.onway} of ${N.spots} places to stay are on the way of the cars`);
ok(town > 3 && same === town, `${same} of ${town} planned towns keep their own list`);
ok(!N.old, 'control: with the list of the towns alone no village has a net');
console.log(fails ? fails + ' FAILED' : 'ok'); process.exit(fails ? 1 : 0);
