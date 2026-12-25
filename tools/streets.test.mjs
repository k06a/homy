// Town streets with lanes (Street in src/game/34_settle.js) without a browser.
//   node tools/streets.test.mjs            — the checks over towns of every culture, size and layout (env N: towns per culture and size, default 2)
// Checked: every street piece has a profile, village streets two of the grown cars wide, a city has avenues of two lanes each way and
// two-way streets, old centres keep one-way lanes (a woven town of today: main streets, streets, lanes, one-way lanes, no kerb parking); the car net is one where every place can be reached from every other (strongly
// connected); the drives of the residents (Urban.drive) and the ways of the navigator and the services (Navi.town0) never go against a
// one-way street and keep to the right half of a two-way one; markings are painted, kerb bays found.
import { GW } from './genv.mjs';
process.env.GW = process.env.GW || String(GW);
const NG = +process.env.GW, RB = 40;   // RB: out of a stall across a street (as wide as 62 cells) to its lane is not judged; NG: the version under test
const { load, fakeLand, town } = await import('./city.mjs');
const X = load(['73_navi'], { Town: { loaded: () => false }, Roads: { into: () => [], ok: () => false }, RD_CLS: [], Walk: {} }, 'X.Navi = Navi; X.Street = Street');
const { Settle, Urban, Navi, Street, SM } = X;
Settle.tree = () => {};
const NT = +process.env.N || 2, t0 = performance.now();
const T = { towns: 0, segs: 0, wide: 0, av: 0, two: 0, ow: 0, owTowns: 0, kerb: 0, lines: 0, drives: 0, pts: 0, wrong: 0, left: 0, navi: 0, nwrong: 0, nleft: 0, scc: 0, worst: 0, pk: 0 };
const K = [0, 0, 0, 0];   // the length of the streets of each class: 0 an avenue, 1 a street, 2 a lane, 3 an old one-way lane
const fail = m => { console.error('FAIL', m); process.exitCode = 1; };
const mk = (o, gw) => { process.env.GW = String(gw); const L = fakeLand(X, o.link || null), s = town(X, L, o), t = performance.now(), P = Settle.plan(L, s); if (gw === NG) T.worst = Math.max(T.worst, performance.now() - t); return { L, s, P }; };
// the street piece under a point moving (dx, dz): { g, along, side } — side > 0: right of the piece's way
const under = (P, x, z) => {
  const AV = P._av || (P._av = Urban.ave(P, []).map(g => [g[0] - P.ox, g[1] - P.oz, g[2] - P.ox, g[3] - P.oz, g[4], 0, 0, g[5]]));   // the avenue from the home street and its roundabout are streets too
  let best = null, bd = 1e9, n = 0;
  for (const g of [...P.sg, ...AV]) { const ax = g[0] + P.ox, az = g[1] + P.oz, bx = g[2] + P.ox, bz = g[3] + P.oz, hx = bx - ax, hz = bz - az, ll = hx * hx + hz * hz || 1, t = Math.max(0, Math.min(1, ((x - ax) * hx + (z - az) * hz) / ll)), px = ax + hx * t, pz = az + hz * t, d = Math.hypot(x - px, z - pz); if (d <= g[4] + 1 && t > 0 && t < 1) n++; if (d <= g[4] - 1 && d < bd && t > .02 && t < .98) { bd = d; const l = Math.sqrt(ll); best = { g, ux: hx / l, uz: hz / l, side: ((x - px) * -hz / l + (z - pz) * hx / l) }; } }
  return n > 1 ? null : best;   // a point in two streets at once is a crossing: the lane of either may be crossed there
};
// a polyline [x, z, …] driven along: count the points that go against a one-way piece or on the left half of a two-way one
const judge = (P, pts, k) => {
  let wrong = 0, left = 0, n = 0;
  for (let i = 1; i < pts.length; i++) {
    const [x0, z0] = pts[i - 1], [x1, z1] = pts[i], d = Math.hypot(x1 - x0, z1 - z0); if (d < .3) continue;
    const u = under(P, (x0 + x1) / 2, (z0 + z1) / 2); if (!u || !u.g[7]) continue;
    const dot = ((x1 - x0) * u.ux + (z1 - z0) * u.uz) / d; if (Math.abs(dot) < .9) continue;   // turning across: not judged
    n++; const p = u.g[7];
    if (p.ow) { if (dot < 0) wrong++; } else if (p.n * p.lw >= 9 && u.side * Math.sign(dot) < -1) left++;
  }
  T[k ? 'navi' : 'pts'] += n; T[k ? 'nwrong' : 'wrong'] += wrong; T[k ? 'nleft' : 'left'] += left;
  return { n, wrong, left };
};
const list = [];
for (const C of X.CULT) for (const kind of [1, 2]) if ((C.kd || X.ST_STYLES[C.f].kinds)[kind]) for (let i = 0; i < NT; i++) list.push({ style: C.f, cu: C.id, kind, layout: X.ST_LAYOUTS[kind][(C.i + i * 3 + kind) % 4], seed: 7 + i * 13 + C.i, link: (C.i + i) % 4 === 0 });
for (const o of list) {
  const id = [o.cu, o.kind, o.layout, o.seed].join(' ');
  const { P } = mk(o, NG); T.towns++;
  let len = 0, ow = 0; for (const g of P.sg) { T.segs++; if (!g[7]) { fail('a piece without a profile: ' + id); break; } len += g[6]; K[g[7].c] = (K[g[7].c] || 0) + g[6]; if (g[7].pk) T.pk++; if (g[7].c === 0) T.av += g[6]; else if (!g[7].ow) T.two += g[6]; else { T.ow += g[6]; ow += g[6]; } }
  if (ow) T.owTowns++;
  let lines = 0; for (let i = 0; i < P.m.length; i++) if (P.m[i] === SM.LINE) lines++; T.lines += lines; if (!lines && P.sg.some(g => g[7] && g[7].mk > 1)) fail('no markings: ' + id);   // a town of dirt or sand streets: arrows and bay ends only, where there are any
  T.kerb += (P.kerb || []).length;
  // the car net: strongly connected (the part every stall is on)
  const net = Urban.net(P), comp = Street.scc(net.N, net.E, net.main), cnt = new Map(); let big = 0, nm = 0;
  for (let i = 0; i < net.N.length; i++) if (comp[i] >= 0) { nm++; cnt.set(comp[i], (cnt.get(comp[i]) || 0) + 1); } for (const v of cnt.values()) big = Math.max(big, v);
  if (big < nm) { T.scc++; fail(`the car net is not strongly connected: ${id} (${big} of ${nm} nodes)`); }
  // drives between stalls
  const st = []; for (const l of P.parking) for (const q of l.stalls) if (q.g) st.push(q);
  for (let k = 0; k + 1 < st.length && k < 40; k += 1) { const a = st[(k * 7) % st.length], b = st[(k * 13 + 5) % st.length]; if (a === b) continue; const r = Urban.drive(P, a, b); if (!r) { fail('no drive between stalls: ' + id); continue; } T.drives++; const pts = []; for (let i = 0; i < r.p.length; i += 2) if (r.L[i >> 1] > r.rev + RB && r.L[i >> 1] < r.len - RB - 10) pts.push([r.p[i], r.p[i + 1]]); judge(P, pts, 0); }
  // the navigator in a car (the services: police, taxi, repair crews use the same) between points of the streets
  const L = { opt: { gw: NG } }; Navi.full = 1;
  const pick = k => { const g = P.sg[(k * 31) % P.sg.length]; return [g[0] + P.ox + (g[2] - g[0]) / 2, g[1] + P.oz + (g[3] - g[1]) / 2]; };
  for (let k = 0; k < 12; k++) { const a = pick(k), b = pick(k + 5), J = { a, b, car: true }, q = Navi.town0(L, Object.assign({}, { plan: P, x: P.ox + (P.S >> 1), z: P.oz + (P.S >> 1), R: (P.S >> 1) }), a, b, J); if (!q || q.length < 3) continue; const ln = Navi.lane(q); judge(P, ln.slice(1, -1), 1); }
}
// the joints of the car net (Urban.graph): the end of a piece beside the body of another is joined to it across that one's half width (a T
// junction at the kerb of an avenue); past the end of the other only as far as the narrower of the two reaches. A lane that ends 31 cells
// behind the end of an avenue gets no spoke to it: such spokes ran along the avenue left of its middle
{ const av = [0, 0, 100, 0, 31], side = [50, 60, 50, 28, 7], behind = [-30, 40, -30, 8, 7], near = [-6, 30, -6, 4, 7], g = Urban.graph([av, side, behind, near]);
  const at = (x, z) => g.N.findIndex(q => Math.hypot(q.x - x, q.z - z) < 3.3), joined = (a, b) => a >= 0 && b >= 0 && g.E.some(e => e.a === a && e.b === b || e.a === b && e.b === a);
  if (!joined(at(50, 28), at(50, 0))) fail('a street that ends at the kerb of an avenue is not joined to it');
  if (joined(at(-30, 8), at(0, 0))) fail('a lane that ends 31 cells behind the end of an avenue is joined to that end');
  if (!joined(at(-6, 4), at(0, 0))) fail('a lane that ends just behind the end of an avenue (within its own half width) is not joined to it'); }
// a one-way lane bent in short pieces stays one-way: the link of an end to the piece after the next one lies on the piece between, and an
// edge that says nothing of the way (no profile) is no street of the other way
{ const p = Street.mk(3, 1, 1, 16, 0, 0, 0), G = []; for (let k = 0; k < 6; k++) { const a = k * .3, b = a + .3; G.push([34 * Math.cos(a), 34 * Math.sin(a), 34 * Math.cos(b), 34 * Math.sin(b), 9.5, p]); }
  const bad = Urban.graph(G).E.filter(e => e.p && !e.p.ow).length; if (bad) fail(`${bad} short pieces of a one-way lane became two-way in the net`); }
// villages: every street two cars wide; the navigator keeps right there too
const CW = 11.5;   // a car with its mirrors, cells
const V = { n: 0, w: 0, narrow: 0, homes: 0 };
for (const C of X.CULT) for (let i = 0; i < NT; i++) {
  if (!(C.kd || X.ST_STYLES[C.f].kinds)[0]) continue;
  const o = { style: C.f, cu: C.id, kind: 0, layout: 'organic', seed: 7 + i * 13 + C.i, link: (C.i + i) % 4 === 0 }, id = [o.cu, 0, o.seed].join(' ');
  const { P } = mk(o, NG); V.n++; V.homes += P.homes.length;
  for (const g of P.sg) { V.w += g[4] * g[6]; if (!g[7]) { fail('a village piece without a profile: ' + id); break; } if (g[4] < CW) V.narrow++; }
  const L = { opt: { gw: NG } }; Navi.full = 1;
  const pick = k => { const g = P.sg[(k * 31) % P.sg.length]; return [g[0] + P.ox + (g[2] - g[0]) / 2, g[1] + P.oz + (g[3] - g[1]) / 2]; };
  for (let k = 0; k < 8; k++) { const a = pick(k), b = pick(k + 5), J = { a, b, car: true }, q = Navi.town0(L, { plan: P, kind: 0, x: P.ox + (P.S >> 1), z: P.oz + (P.S >> 1), R: (P.S >> 1) }, a, b, J); if (!q || q.length < 3) continue; judge(P, Navi.lane(q).slice(1, -1), 1); }
}
console.log(`${V.n} villages at gw ${NG}: ${(V.w * .04).toFixed(0)} m² of streets, ${V.narrow} pieces narrower than two cars, ${(V.homes / V.n).toFixed(1)} homes a village`);
if (V.narrow) fail('village streets narrower than two cars');
if (V.homes < V.n * 6) fail('villages with hardly any houses');
const pc = (a, b) => (100 * a / Math.max(1, b)).toFixed(2) + '%';
console.log(`${T.towns} towns, ${T.segs} street pieces · avenues ${pc(T.av, T.av + T.two + T.ow)}, two-way ${pc(T.two, T.av + T.two + T.ow)}, one-way ${pc(T.ow, T.av + T.two + T.ow)} (in ${T.owTowns} towns) · ${T.kerb} kerb bays · ${T.lines} marking cells`);
console.log(`resident drives ${T.drives}: ${T.pts} pieces judged, against one-way ${pc(T.wrong, T.pts)}, left half ${pc(T.left, T.pts)} · navigator ${T.navi} pieces, against one-way ${pc(T.nwrong, T.navi)}, left half ${pc(T.nleft, T.navi)} · nets not strongly connected ${T.scc} · slowest plan ${Math.round(T.worst)} ms · ${Math.round((performance.now() - t0) / 1000)} s`);
// the classes that the profiles of a town and a city have (Street.set) are all on the ground
const CL = new Set([1, 2].flatMap(k => Street.set(k, 1).slice(0, 4).map(p => p.c)));
for (const c of CL) if (!(K[c] > 0)) fail(`the hierarchy is missing class ${c}`);
if (T.owTowns < T.towns * .2) fail('few towns with one-way lanes');
if (T.wrong > T.pts * .001 || T.nwrong > T.navi * .001) fail('cars go against one-way streets');
if (T.left > T.pts * .001 || T.nleft > T.navi * .001) fail('cars drive on the left');
if (T.pk && !T.kerb) fail('no kerb bays');   // (where a profile has a parking strip)
if (!process.exitCode) console.log('ok');
