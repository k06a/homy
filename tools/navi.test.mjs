// The navigator without a browser: real terrain, settlements with their plans, the road network and footpaths (src/game/73_navi.js).
//   node tools/navi.test.mjs              — the checks: routes between many places lie on roads, footpaths and streets, the same twice
//   node tools/navi.test.mjs draw <dir>   — pictures (PPM) of a few routes over the town plans and the roads
//   NAVI=<file> node tools/navi.test.mjs  — the same checks with another navigator (e.g. an old 73_navi.js, to compare)
// A route sample is "on the network" when a road or footpath (Terr.at flags it) or a street, square or sidewalk of a settlement plan lies
// (a park, for a walker) within 2.5 cells of it (the home street, a dirt track's grass between the ruts too, the road to town and a road tunnel, T.tn, count as roads). Only the two ends may leave the network: from the point to the nearest road, footpath or street.
import fs from 'node:fs';
import path from 'node:path';
import { load, fakeLand } from './city.mjs';
import { GW as GENV_GW } from './genv.mjs';
const NAVI = process.env.NAVI ? fs.readFileSync(process.env.NAVI, 'utf8') : null;
const X = load(['31_terrcrag', '31_terrforms', '31_terrgeo', '35_roads', '35_span', '35_track', '35_track_net', '35_track_route', '35_track_trunk', '35_tunnel', '38_air', '38_port', '38_seaway', '39_edge', '73_hnav', ...(NAVI ? [] : ['73_navi']), '79_farm', '79_pen'], { BigMap: {}, Minimap: {}, StShare: {}, KEEP: 34, now: () => performance.now(), Volc: { reach: () => 1 }, Ent: { reg() {} }, Town: { loaded: () => false } },   // (the fields and the pens: the trees of the terrain keep off them, T.smalls, which a way off the roads asks)
  'X.Terr = Terr; X.getWL = () => WL; X.Roads = Roads; X.ST_G = ST_G; X.RD_STEP = RD_STEP; X.RD_CLS = RD_CLS; X.ROAD = ROAD; X.HNav = HNav;' + (NAVI ? NAVI + ';' : '') + 'X.Navi = Navi;');
const { Settle, Roads, Navi, SM } = X;
Navi.full = 1;   // every town on the way gets its streets (in the game a town far ahead is crossed through its middle until the player comes near)
// The routes are checked in the worlds the game makes now (GENV of tools/genv.mjs); GW=<n> shows an older world.
const GW = +(process.env.GW || GENV_GW);
const NAVI_PED = +(process.env.PED ?? 0);   // samples of a car's way that may lie on what is the walker's
const DRV = new Set([SM.ROAD, SM.LINE, SM.LOT]), OKF = new Set([SM.ROAD, SM.LINE, SM.PATH, SM.PLAZA, SM.WALK, SM.LOT, SM.PARK]);   // a walker may cross a park and a square; a square is the walker's alone (a car goes round it)

function world(seed, site) {
  const T = new X.Terr(seed, 120, 124, { site, gw: GW }); T.at(0, 0);
  const w = fakeLand(X, null); w.T = T; w.opt = { gw: GW }; w.inf = 1;
  return w;
}
// is (x, z) on a road, a footpath or a street: 1; 2 — only on what is the walker's (a footpath, a path of a park, a sidewalk, a park), for a
// car; 0 — off the network. A car on the deck of a bridge is on the road there, whatever passes under it (T.dk: a footpath under a road bridge). A car takes the roads of the network (not class 5, the footpaths), the home street and the road to town, the
// asphalt of a plan (streets, markings, car parks) and the dirt streets of a village; the paving of a square is the walker's.
// (Paving in a plan without a square of its own, P.sqp, is the forecourt of a building, a fire station's or a hall's: a car drives onto it,
// Settle.drv. Seen when a destination fell into the yard beside such a forecourt of a village.)
function on(w, x, z, car) {
  const T = w.T; let ped = false;
  for (const s of Settle.over(T, x - 3, z - 3, x + 3, z + 3, [])) {
    if (Math.hypot(x - s.x, z - s.z) > s.R + 3) continue; const P = Settle.plan(w, s), vil = s.kind === 0;
    for (let dz = -2; dz <= 2; dz++) for (let dx = -2; dx <= 2; dx++) { const i = Math.round(x + dx - P.ox), j = Math.round(z + dz - P.oz); if (i >= 0 && j >= 0 && i < P.S && j < P.S) { const v = P.m[j * P.S + i]; if (car ? DRV.has(v) || vil && v === SM.PATH || v === SM.PLAZA && !P.sqp : OKF.has(v)) return 1; if (OKF.has(v) || v === SM.WALK) ped = true; } }
  }
  const q0 = T.q; T.q = 0;
  for (const [dx, dz] of [[0, 0], [2, 0], [-2, 0], [0, 2], [0, -2]]) { const X0 = Math.round(x + dx), Z0 = Math.round(z + dz); T.at(X0, Z0); if (car && T.dk && T.dk.some(e => e.r.cls !== 5 && e.d <= e.r.w)) { T.q = q0; return 1; } if (T.rd === 5 && car) ped = true; else if (T.rd || T.tn || T.lk || T.road(X0, Z0) || hs(T, X0, Z0)) { T.q = q0; return 1; } }   // a road of the network, the road to town, the home street
  T.q = q0; return ped ? 2 : 0;
}
// the home street as a whole: a dirt track there is two ruts with grass between them (Terr.road 0 on the grass), still the street
const hs = (T, x, z) => z >= X.ROAD.z0 && z <= X.ROAD.z1 && x >= T.rdx0 && x <= T.rdx1;
function route(w, a, b, car) {
  const J = Navi.start(w, { x: a[0], z: a[1] }, { x: b[0], z: b[1] }, car); let n = 0; while (!Navi.step(w, J, 1e9)) if (++n > 1e5) throw new Error('no end'); return J.out;
}
// samples every 2 cells along the route, the ends left out (the stretches off the network and the curve that joins them to it)
// inside a town that grew (34_weave.js, kind 1 and 2): its disc and the skirt where the roads come to it
const grown = (w, x, z) => { const s = Settle.at(w.T, x, z); return !!s && s.kind > 0 && Math.hypot(x - s.x, z - s.z) <= s.R + 40; };
function check(w, R, car) {
  const P = R.pts, off = R.off || [Math.hypot(P[1][0] - P[0][0], P[1][1] - P[0][1]), Math.hypot(P[P.length - 1][0] - P[P.length - 2][0], P[P.length - 1][1] - P[P.length - 2][1])];
  let s = 0, n = 0, bad = 0, ped = 0, badT = 0, pedT = 0, worst = null, wp = null; const L = R.len, s0 = off[0] + 14, s1 = L - off[1] - 14;
  for (let i = 1; i < P.length; i++) {
    const A = P[i - 1], B = P[i], d = Math.hypot(B[0] - A[0], B[1] - A[1]), k = Math.max(1, Math.ceil(d / 2));
    for (let j = 0; j < k; j++) { const t = j / k, x = A[0] + (B[0] - A[0]) * t, z = A[1] + (B[1] - A[1]) * t, u = s + d * t; if (u < s0 || u > s1) continue; n++; const o = on(w, x, z, car); if (o !== 1) { bad++; if (!worst) worst = [Math.round(x), Math.round(z)]; if (grown(w, x, z)) badT++; } if (o === 2) { ped++; if (!wp) wp = [Math.round(x), Math.round(z)]; if (grown(w, x, z)) pedT++; } }
    s += d;
  }
  return { n, bad, ped, badT, pedT, worst, wp };
}
// One lane, the middle: a road without marked lanes (RD_CLS ln 0: a dirt track) is driven along its middle; a way of the navigator must
// not carry a shift to the side there (the third number of a point, the lane a car keeps to: Navi.rln), or every car that follows a
// way of the navigator, the taxi first, drives a track as if it had two lanes. → [points on such a road, shifted ones, the first]
function oneLane(w, R) {
  const T = w.T; let n = 0, side = 0, at = null;
  for (const p of R.pts) { if (Settle.over(T, p[0] - 3, p[1] - 3, p[0] + 3, p[1] + 3, []).some(s => Math.hypot(p[0] - s.x, p[1] - s.z) <= s.R + 3)) continue; T.at(p[0], p[1]);   // (inside a settlement the streets of its plan are driven: their own lanes)
    const C = T.rd && Math.abs(T.rdl) < 3 ? X.RD_CLS[T.rd] : null; if (!C || C.ln || C.foot || C.rail) continue; n++; if (Math.abs(p[2] || 0) > .5) { side++; if (!at) at = [Math.round(p[0]), Math.round(p[1]), p[2]]; } }
  return { n, side, at };
}
// places to go: points of streets in the settlements around, points of roads, points in the open country
function places(w, seed) {
  const T = w.T, G = X.ST_G, out = [], r = X.RNG(seed);
  for (let gz = -1; gz <= 1; gz++) for (let gx = -1; gx <= 1; gx++) {
    const s = Settle.cell(T, gx, gz).s; if (!s) continue; const P = Settle.plan(w, s);
    for (let k = 0, got = 0; k < 400 && got < 2; k++) { const i = r.int(0, P.S - 1), j = r.int(0, P.S - 1); if (Math.hypot(i - P.S / 2, j - P.S / 2) > s.R - 30) continue; const v = P.m[j * P.S + i]; if (got === 0 ? v === SM.ROAD || v === SM.PATH : v === SM.YARD || v === SM.PARK) { out.push({ x: P.ox + i, z: P.oz + j, what: s.name + (got ? ' yard' : ' street') }); got++; } }
  }
  for (const rd of Roads.list(T, -G, -G, 2 * G, 2 * G, 0).slice(0, 3)) { const i = rd.n >> 1; out.push({ x: Math.round(rd.px[i]), z: Math.round(rd.pz[i]), what: 'road ' + rd.key }); }
  return out;
}
const ppm = (file, W, H, img) => fs.writeFileSync(file, Buffer.concat([Buffer.from(`P6 ${W} ${H} 255\n`), img]));
function draw(w, R, file) {
  const T = w.T, P = R.pts, at = process.env.AT ? process.env.AT.split(',').map(Number) : null, sp = +(process.env.SPAN || 600);
  const x0 = at ? at[0] - sp / 2 : Math.min(...P.map(q => q[0])) - 150, x1 = at ? at[0] + sp / 2 : Math.max(...P.map(q => q[0])) + 150, z0 = at ? at[1] - sp / 2 : Math.min(...P.map(q => q[1])) - 150, z1 = at ? at[1] + sp / 2 : Math.max(...P.map(q => q[1])) + 150;
  const span = Math.max(x1 - x0, z1 - z0), W = 1000, sc = span / W, img = Buffer.alloc(W * W * 3);
  const col = { [SM.ROAD]: [70, 72, 78], [SM.LINE]: [240, 240, 235], [SM.WALK]: [190, 186, 176], [SM.PLAZA]: [214, 204, 180], [SM.PATH]: [150, 124, 92], [SM.PARK]: [70, 150, 70], [SM.BLD]: [170, 100, 80], [SM.YARD]: [120, 176, 96], [SM.LOT]: [100, 102, 110], [SM.WATER]: [63, 143, 208] };
  const towns = Settle.over(T, x0, z0, x0 + span, z0 + span, []);
  for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) {
    const x = x0 + i * sc, z = z0 + j * sc; let c = null;
    for (const s of towns) if (Math.hypot(x - s.x, z - s.z) < s.R) { const Pl = Settle.plan(w, s), u = Math.round(x - Pl.ox), v = Math.round(z - Pl.oz); if (u >= 0 && v >= 0 && u < Pl.S && v < Pl.S) c = col[Pl.m[v * Pl.S + u]] || [200, 190, 150]; }
    if (!c) { T.q = sc > 4 ? Math.min(32, sc) : 0; const h = T.at(Math.round(x), Math.round(z)); c = T.rd ? (T.rd === 5 ? [235, 215, 150] : [60, 60, 66]) : h < X.getWL() ? [60, 130, 200] : [150, 175, 110]; T.q = 0; }
    const o = (j * W + i) * 3; img[o] = c[0]; img[o + 1] = c[1]; img[o + 2] = c[2];
  }
  for (let k = 1; k < P.length; k++) { const A = P[k - 1], B = P[k], n = Math.ceil(Math.hypot(B[0] - A[0], B[1] - A[1]) / sc) + 1; for (let t = 0; t <= n; t++) { const u = Math.round((A[0] + (B[0] - A[0]) * t / n - x0) / sc), v = Math.round((A[1] + (B[1] - A[1]) * t / n - z0) / sc); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const q = ((v + b) * W + u + a) * 3; if (u + a >= 0 && v + b >= 0 && u + a < W && v + b < W) { img[q] = 44; img[q + 1] = 232; img[q + 2] = 245; } } } }
  ppm(file, W, W, img);
}

const cmd = process.argv[2];
let one = 0, oneS = 0, oneF = 0;
let fails = 0, N = 0, samples = 0, offs = 0, ms = 0, worstShare = 0, cars = 0, peds = 0, pedR = 0, tr = 0, tn = 0, tp = 0, hn = 0;
const RD_CLS_FOOT = c => X.RD_CLS[c] && X.RD_CLS[c].foot;
const fail = m => { fails++; console.log('FAIL', m); };
// TOWNS: the one ratchet left. Outside the towns that grew every route keeps to the network and no car takes a walker's way: a miss
// there fails the run. Inside a grown town (34_weave.js, worlds since gw 66) a road that comes to the town is not always met by a
// street yet, and a route crosses the bare plan to the nearest one; those routes are counted here until the streets of the towns meet
// every road (the towns' own rule and test, tools/weave.test.mjs). More of them, or a larger share of samples, fails the run; fewer
// are welcome: lower the numbers. TOWNS=0 shows every one as a failure.
// (218 and 2.41 % before a car's way crossed a town whose streets do not join along its streets and the ground between them, Navi.gap:
// it went through the middle)
const TOWNS = process.env.TOWNS === '0' ? null : { routes: 0, off: .0001 }; let known = 0, offT = 0;   // (218 routes and 2.41 % before the streets of a grown town met every road: WV_BODY_GW, VIL_EST_GW, Settle.offSq; 2 routes and 0.06 % before a town brought its footpaths in: FOOT_IN_GW, tools/footgate.test.mjs)
const townFail = m => { if (TOWNS) { known++; console.log('town ', m); } else fail(m); };
// A town is crossed along its net (its lanes, its one-way pieces): the street mask finds only the stretch from an end the net does not reach
// to the net. A whole crossing on the mask cut the bends of the streets and lay left of their middle (seed 20261140, the town at -2120,-565).
// Counted: the searches on the mask of a car's way over more than MASK_FAR cells, straight from end to end. 485 at first, 57 while the two
// ends lay on parts of the net that were not joined, none since the streets of a grown town hang together (WV_BODY_GW, SQ_THRU_GW).
const MASK_FAR = 200, MASK_KNOWN = +(process.env.MASK ?? 0); let maskFar = 0, maskAt = ''; const maskBy = new Map();   // (by town: MASKV=1 lists them)
{ const st = Navi.streets; Navi.streets = function (w, s, p, q, car) { const r = st.call(this, w, s, p, q, car); if (r && car && Math.hypot(q[0] - p[0], q[1] - p[1]) > MASK_FAR) { maskFar++; maskBy.set(s.name, (maskBy.get(s.name) || 0) + 1); maskAt = maskAt || `${s.name} ${p.slice(0, 2).map(Math.round)} → ${q.slice(0, 2).map(Math.round)}`; } return r; }; }
// the far corners of the estates of the villages round the home whose lanes are paths (two corners of the nearest such estate of a world: found, not named,
// since a new rule of the villages moves them)
const estates = w => {
  const G = X.ST_G, L = [], C = []; for (let gz = -4; gz <= 4; gz++) for (let gx = -4; gx <= 4; gx++) { const s = Settle.cell(w.T, gx, gz).s; if (s && !s.kind) C.push(s); }
  for (const s of C.sort((a, b) => Math.hypot(a.x, a.z) - Math.hypot(b.x, b.z))) {
    if (L.length >= 2) break; const P = Settle.plan(w, s);
    for (const e of P.est || []) {
      let lane = 0, road = 0; for (let z = e.z0; z <= e.z1; z++) for (let x = e.x0; x <= e.x1; x++) { const v = P.m[(z - P.oz) * P.S + x - P.ox]; if (v === SM.PATH) lane++; else if (v === SM.ROAD) road++; }
      if (lane < 400 || road) continue; const far = [[e.x0, e.z0], [e.x1, e.z0], [e.x0, e.z1], [e.x1, e.z1]].sort((a, b) => Math.hypot(b[0] - s.x, b[1] - s.z) - Math.hypot(a[0] - s.x, a[1] - s.z));
      for (const c of far.slice(0, 2)) L.push([s, [c[0] + (c[0] === e.x0 ? 24 : -24), c[1] + (c[1] === e.z0 ? 24 : -24)]]);
      break;
    }
  }
  return L;
}; let en = 0;
const cases = [[20261139, ['town']], [20261140, ['river']], [7, ['town']], [123456, ['island', 'sea']], [20261129, ['town']]];
for (const [seed, site] of cases) {
  if (process.env.SEED && +process.env.SEED !== seed) continue;
  const w = world(seed, site), Q = places(w, seed);
  // the traffic: the cars of the roads take Roads.list (no footpath there), the cars of a town its car net (Urban.net: no edge on a path, a sidewalk or a building)
  { const G = X.ST_G, L = Roads.list(w.T, -G, -G, 2 * G, 2 * G, 0), fp = L.filter(r => RD_CLS_FOOT(r.cls)); tr += L.length; if (fp.length) fail(`seed ${seed}: ${fp.length} footpaths among the roads of the traffic`);
    for (let gz = -1; gz <= 1; gz++) for (let gx = -1; gx <= 1; gx++) { const s = Settle.cell(w.T, gx, gz).s; if (!s) continue; const P = Settle.plan(w, s); if (!P.rd) continue; const net = X.Urban.net(P);
      for (const e of net.E) { const A = net.N[e.a], B = net.N[e.b], n = Math.max(1, Math.ceil(e.len / 2)); tn++; for (let k = 0; k <= n; k++) { const x = A.x + (B.x - A.x) * k / n, z = A.z + (B.z - A.z) * k / n, i = Math.round(x - P.ox), j = Math.round(z - P.oz), v = P.m[j * P.S + i];
        if (v === SM.BLD || on(w, x, z, true) === 2) { tp++; if (tp < 4) console.log(v === SM.BLD ? 'traffic through a building:' : 'traffic on a walker\'s way:', s.name, Math.round(x), Math.round(z)); break; } } } } }
  // from the home lot (where the taxi, the police and the fire brigade come to) to anywhere around, by car: always along the roads, never one
  // straight line across the gardens and the fields (it was when the mark had no road within 900 cells: seed 20261139, (68, -25) → (6234, 1308))
  { const r = X.RNG(seed ^ 77), H = seed === 20261139 ? [[[68, -25], [6234, 1308]]] : [];
    for (let k = 0; k < 24; k++) H.push([[r.int(0, 140), r.int(-40, -10)], [Math.round(r.range(-7000, 7000)), Math.round(r.range(-7000, 7000))]]);
    for (const [a, b] of H) { if (process.env.PAIR) break; const R = route(w, a, b, true); hn++; if (R.pts.length <= 2 && Math.hypot(b[0] - a[0], b[1] - a[1]) > 60) fail(`seed ${seed} car: from the home lot ${a} to ${b}: a straight line, not along the roads`); } }
  // A place deep in an estate whose lanes are paths (allotments, a dacha partnership: Estate paints the lanes, the plan has no street
  // pieces for them): the way comes to it along the lanes of the estate, on foot and by car. Before, the navigator did not know the lanes:
  // from a far corner of a large estate no street lay within its search (256 cells), and the way crossed the village through its middle,
  // over the plots and the fence (village Akurnes, from 1143,-960: 149 of 1081 samples off the network on foot, 292 of 1236 by car).
  if (seed === 20261139 && !process.env.PAIR) for (const [s, a] of estates(w)) { const b = [68, -25];   // (to the home lot)
    for (const car of [false, true]) { const R = route(w, a, b, car), c = check(w, R, car); en++; if (c.bad > 3) fail(`seed ${seed} ${car ? 'car' : 'foot'}: from ${a} in the estate of ${s.name} to ${b}: ${c.bad} of ${c.n} samples off the roads, streets and lanes (first at ${c.worst})`); } }
  for (let i = 0; i < Q.length; i++) for (let j = 0; j < Q.length; j++) {
    if (i === j || (i * 7 + j * 3 + seed) % 3) continue;   // a third of the pairs
    if (process.env.PAIR && process.env.PAIR !== i + ',' + j) continue;
    const a = [Q[i].x, Q[i].z], b = [Q[j].x, Q[j].z];
    for (const car of [false, true]) {
      const t0 = performance.now(), R = route(w, a, b, car); ms += performance.now() - t0; N++;
      const R2 = route(w, a, b, car); if (JSON.stringify(R.pts) !== JSON.stringify(R2.pts)) fail(`seed ${seed}: ${Q[i].what} → ${Q[j].what} differs the second time`);
      if (car) { const o = oneLane(w, R); one += o.n; if (o.side) { oneS += o.side; if (oneF++ < 3) fail(`seed ${seed} car: ${Q[i].what} → ${Q[j].what}: ${o.side} of ${o.n} points on a road of one lane are shifted to a side (first at ${o.at})`); } }
      const c = check(w, R, car); samples += c.n; offs += c.bad; const share = c.n ? c.bad / c.n : 0; worstShare = Math.max(worstShare, share);
      offT += c.badT; const bo = c.bad - c.badT, po = c.ped - c.pedT;   // outside the grown towns: strict
      if (car) { cars += c.n; peds += c.ped; if (c.ped) pedR++; if (c.ped > NAVI_PED) (po > NAVI_PED ? fail : townFail)(`seed ${seed} car: ${Q[i].what} → ${Q[j].what}: ${c.ped} of ${c.n} samples on footpaths, paths of parks or sidewalks (${po} outside the grown towns, first at ${c.wp}), ${Math.round(R.len)} long`); }
      if (share > .03 && c.bad > 3) (c.n && bo / c.n > .03 && bo > 3 ? fail : townFail)(`seed ${seed} ${car ? 'car' : 'foot'}: ${Q[i].what} → ${Q[j].what}: ${c.bad} of ${c.n} samples off the roads and streets (first at ${c.worst}), ${Math.round(R.len)} long`);
      if (process.env.V) console.log(i + ',' + j, a + ' > ' + b, car ? 'car' : 'foot', Q[i].what, '→', Q[j].what, Math.round(R.len), c.bad + '/' + c.n, c.worst, car ? 'ped ' + c.ped + ' ' + c.wp : '');
      if (cmd === 'draw' && N <= 12) { const dir = process.argv[3] || '.'; fs.mkdirSync(dir, { recursive: true }); draw(w, R, path.join(dir, `route-${N}.ppm`)); }
    }
  }
}
console.log(`one lane: ${one} points of car ways on roads without marked lanes, ${oneS} shifted to a side`); if (!one) fail('no way of a car over a road of one lane was looked at');
console.log(`${fails ? 'FAILED' : 'ok'}: ${N} routes, ${samples} samples, ${offs} off the network (${(offs / Math.max(1, samples) * 100).toFixed(2)} %, worst route ${(worstShare * 100).toFixed(1)} %), ${(ms / N).toFixed(1)} ms per route (plans of the towns made before); cars: ${peds} of ${cars} samples on the walker's ways, ${pedR} routes touch them; ${hn} car routes from the home lot along the roads; traffic: ${tr} roads, ${tn} edges of town car nets, ${tp} touch the walker's ways or buildings`);
console.log(`crossings of a town on the street mask (over ${MASK_FAR} cells): ${maskFar}` + (maskAt ? ', first ' + maskAt : ''));
if (process.env.MASKV) console.log('  by town: ' + [...maskBy].sort((a, b) => b[1] - a[1]).map(([k, v]) => k + ' ' + v).join(', '));
console.log(`ways out of the lanes of an estate: ${en}`);
if (!process.env.PAIR && (!process.env.SEED || process.env.SEED === '20261139') && en < 4) fail(`only ${en} ways out of an estate looked at`);
if (maskFar > MASK_KNOWN) fail(`${maskFar} car ways cross a town on the street mask, not along its net (known: ${MASK_KNOWN}), first ${maskAt}`);
if (tp) fail(`${tp} edges of the town car nets on the walker's ways or through buildings`);
console.log(`grown towns: ${known} routes leave the network inside one, ${(offT / Math.max(1, samples) * 100).toFixed(2)} % of all samples; outside them ${((offs - offT) / Math.max(1, samples) * 100).toFixed(2)} %`);
if (TOWNS) { if (known > TOWNS.routes) fail(`${known} routes off the network inside a grown town: more than the ${TOWNS.routes} known`); if (offT / Math.max(1, samples) > TOWNS.off) fail(`${(offT / Math.max(1, samples) * 100).toFixed(2)} % of the samples off the network inside grown towns: more than the known ${(TOWNS.off * 100).toFixed(2)} %`); }
process.exit(fails ? 1 : 0);
