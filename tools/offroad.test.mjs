// A car's way where no road goes (src/game/73_navi.js: Navi.off, Navi.gap, Navi.cut; the limits of a class, Vcls.lim): node tools/offroad.test.mjs
// No browser. Two halves:
//  A. the search over the land on lands made by hand (a height function, a water level, a road): a flat field, a ridge with a pass, a ridge with
//     none, slopes each class does or does not climb, a river with a ford, a road that goes the same way, a banned circle, twice the same;
//  B. the navigator in the worlds of the game (tools/genv.mjs): a town whose streets do not join was crossed through its middle, through the
//     houses (seed 20261140, Gouhuizen), now along its streets and the open ground between them; a road banned at one place (a taxi stuck
//     there, Taxi.reroute) with no other road round gave one straight line from end to end, now the roads with a short stretch off them
//     round the place; every stretch off the roads keeps to the slope and the ford of the vehicle, and the same way comes out twice.
import assert from 'node:assert';
import { load, fakeLand } from './city.mjs';
import { GW } from './genv.mjs';
const X = load(['31_terrcrag', '31_terrforms', '31_terrgeo', '35_roads', '35_span', '35_track', '35_track_net', '35_track_route', '35_track_trunk', '35_tunnel', '38_air', '38_port', '38_seaway', '73_navi', '73_vcls', '79_farm', '79_pen'],
  { BigMap: {}, Minimap: {}, StShare: {}, now: () => performance.now(), Volc: { reach: () => 1 }, Ent: { reg() {} }, Town: { loaded: () => false }, CAR: { cat: {}, look: () => [0, 0] }, HITCH: { top: 30 } },
  'X.Terr = Terr; X.getWL = () => WL; X.setWL = v => { WL = v; }; X.Roads = Roads; X.Navi = Navi; X.Vcls = Vcls; X.VCLS = VCLS; X.NAVI_LIM = NAVI_LIM; X.NAVI_OFF = NAVI_OFF; X.settle = v => { const o = Settle.on; Settle.on = v; return o; };');
const { Navi, Vcls, Settle, SM } = X;
let fails = 0, checks = 0; const ok = (c, m) => { checks++; if (!c) { fails++; console.log('FAIL', m); } };
const len = P => { let n = 0; for (let i = 1; i < P.length; i++) n += Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]); return n; };
const walk = (P, st, f) => { for (let i = 1; i < P.length; i++) { const a = P[i - 1], b = P[i], d = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.ceil(d / st)); for (let k = 0; k < n; k++) f(a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n, a[0] + (b[0] - a[0]) * (k + 1) / n, a[1] + (b[1] - a[1]) * (k + 1) / n); } };

// ---- A. lands made by hand ----
// h(x, z): the ground; road(x, z): is there a road; wl: the water level
function land(h, road, wl = -100) {
  const T = { q: 0, pool: wl, rd: 0, lk: 0, tn: 0, at(x, z) { this.rd = road && road(x, z) ? 2 : 0; return h(x, z); }, road: () => 0, smalls: (a, b, c, d, out) => out };
  return { T, get: () => 0, transp: [] };
}
const run = (w, a, b, lim, av) => { const on = X.settle(false), w0 = X.getWL(); X.setWL(w.T.pool); const S = Navi.offStart(w, a, b, false, av, lim); if (S) Navi.offRun(S, 1e9); X.settle(on); X.setWL(w0); return S; };
// the steepest piece of a way over the land h, measured over 4 cells (two cells of the search)
const steep = (P, h) => { let m = 0; walk(P, 4, (x0, z0, x1, z1) => { const d = Math.hypot(x1 - x0, z1 - z0); if (d > 1) m = Math.max(m, Math.abs(h(x1, z1) - h(x0, z0)) / d); }); return m; };
{
  const car = Vcls.lim('sedan'), flat = land(() => 10);
  let S = run(flat, [0, 0], [300, 120], car);
  ok(S && S.hit && Math.abs(len(S.out) - Math.hypot(300, 120)) < 6, 'a flat field: straight across');
  // a ridge across the way, 40 cells high, as steep as 1 in 1; a pass through it 70 cells to the side (within the margin the search looks in)
  const ridge = pass => (x, z) => { const t = Math.max(0, 40 - Math.abs(x - 150)); return 10 + (pass && Math.abs(z - 70) < 14 ? 0 : t); };
  S = run(land(ridge(1)), [0, 0], [300, 0], car);
  ok(S && S.hit, 'a ridge with a pass: the way is found');
  if (S && S.hit) { let thru = 0; walk(S.out, 2, (x, z) => { if (Math.abs(x - 150) < 4 && Math.abs(z - 70) < 14) thru = 1; }); ok(thru, 'a ridge with a pass: through the pass'); ok(steep(S.out, ridge(1)) <= car.g + .02, 'a ridge with a pass: no step steeper than the car climbs (' + steep(S.out, ridge(1)).toFixed(2) + ')'); }
  S = run(land(ridge(0)), [0, 0], [300, 0], car);
  ok(S && !S.hit && S.out[S.out.length - 1][0] < 150, 'a ridge with no pass: no way, the search stops before it');
  // one slope, three classes: 0.30 a low car gives up on, 0.45 an ordinary car, 0.60 a pickup; a monster truck takes them all
  const ramp = g => (x, z) => 10 + clampN((x - 100) * g, 0, 60 * g), clampN = (v, a, b) => Math.max(a, Math.min(b, v));
  for (const [g, yes, no] of [[.3, ['sedan', 'pickup', 'monster'], ['sport', 'bus']], [.45, ['pickup', 'tractor', 'monster'], ['sedan', 'limo']], [.6, ['monster'], ['pickup', 'sedan']]]) {
    for (const c of yes) { const S1 = run(land(ramp(g)), [0, 0], [260, 0], Vcls.lim(c)); ok(S1 && S1.hit, `a slope of ${g}: a ${c} climbs it`); }
    for (const c of no) { const S1 = run(land(ramp(g)), [0, 0], [260, 0], Vcls.lim(c)); ok(S1 && !S1.hit, `a slope of ${g}: a ${c} does not`); }
  }
  ok(Vcls.lim(null) === Vcls.lim('sedan') && Vcls.lim('sedan').g === X.NAVI_LIM.g && Vcls.lim('sedan').f === X.NAVI_LIM.f, 'a class that is not named is an ordinary car, the same in the navigator and in the classes');
  for (const n of Object.keys(X.VCLS)) { const l = Vcls.lim(n); ok(l && l.g > 0 && l.g <= 1 && l.f >= 0, 'every class has its limits off the roads: ' + n); }
  // a river across the way, its banks 1 in 3.3, 5 cells deep; a ford 2.5 deep 60 cells to the side: an ordinary car takes the ford, a low one has no way
  const river = (x, z) => 11 - clampN((25 - Math.abs(x - 150)) * .3, 0, Math.abs(z - 60) < 14 ? 3.5 : 6), rw = land(river, null, 10);
  S = run(rw, [0, 0], [300, 0], car);
  ok(S && S.hit, 'a river with a ford: the way is found');
  if (S && S.hit) { let deep = 0; walk(S.out, 2, (x, z) => { deep = Math.max(deep, 10 - river(x, z)); }); ok(deep <= car.f, 'a river with a ford: never deeper than the car fords (' + deep + ')'); }
  S = run(rw, [0, 0], [300, 0], Vcls.lim('sport'));
  ok(S && !S.hit, 'a river with a ford 2.5 deep: a low car does not cross');
  // a road that runs the same way 40 cells to the side: the way goes over to it, along it and back (a paved cell is NAVI_OFF times cheaper)
  const rd = (x, z) => Math.abs(z - 40) <= 6 && x > 30 && x < 570, fw = land(() => 10, rd);
  S = run(fw, [0, 0], [600, 0], car);
  if (S && S.hit) { let on = 0, n = 0; walk(S.out, 2, (x, z) => { n++; if (rd(Math.round(x / 2) * 2, Math.round(z / 2) * 2)) on++; }); ok(on / n > .7, 'a road the same way: taken (' + (on / n * 100).toFixed(0) + ' % of the way on it)'); } else ok(0, 'a road the same way: the way is found');
  // a banned circle on the straight line: gone round, never entered
  S = run(flat, [0, 0], [300, 0], car, [[150, 0, 30]]);
  ok(S && S.hit, 'a banned circle: the way is found');
  if (S && S.hit) { let m = 1e9; walk(S.out, 2, (x, z) => { m = Math.min(m, Math.hypot(x - 150, z)); }); ok(m >= 30, 'a banned circle: not entered (nearest ' + m.toFixed(1) + ')'); }
  // the same twice, and in slices of a millisecond the same as at once
  const A = run(land(ridge(1)), [0, 0], [300, 0], car), w2 = land(ridge(1)), on = X.settle(false), wl0 = X.getWL(); X.setWL(-100); const S2 = Navi.offStart(w2, [0, 0], [300, 0], false, null, car); let k = 0; while (!Navi.offRun(S2, .2)) if (++k > 1e6) break; X.settle(on); X.setWL(wl0);
  ok(JSON.stringify(A.out) === JSON.stringify(S2.out), 'in slices the same way as at once (' + k + ' slices)');
  // Navi.off is the whole search at once, for a short hop: as near as it gets when the end is closed
  X.settle(false); X.setWL(-100); const P = Navi.off(flat, [0, 0], [60, 0]); X.settle(on); X.setWL(wl0); ok(P && P.length >= 2 && P[P.length - 1][0] === 60, 'Navi.off: a short hop');
}

// ---- B. the worlds of the game ----
function world(seed, site) { const T = new X.Terr(seed, 120, 124, { site, gw: GW }); T.at(0, 0); const w = fakeLand(X, null); w.T = T; w.opt = { gw: GW }; w.inf = 1; return w; }
function route(w, a, b, ban, lim) { Navi.gapM.clear();   // (nothing remembered from the way before: the same way twice is found twice)
  const J = Navi.start(w, { x: a[0], z: a[1] }, { x: b[0], z: b[1] }, true); J.ban = ban || null; J.lim = lim || null; let n = 0; while (!Navi.step(w, J, 1e9)) if (++n > 1e5) throw new Error('no end'); return J; }
Navi.full = 1;
if (!process.env.A) {
  const w = world(20261140, ['river']), T = w.T, R = +(process.env.R || 5000), r = X.RNG(20261140 ^ 991);
  const dry = () => { for (;;) { const q = [Math.round(r.range(-R, R)), Math.round(r.range(-R, R))]; T.q = 0; const h = T.at(q[0], q[1]); if (h >= Math.max(T.pool, X.getWL()) + 1) return q; } };
  // through a house or a yard of a town plan?
  const inBld = (x, z) => { const s = Settle.at(T, x, z); if (!s || !s.plan || Math.hypot(x - s.x, z - s.z) > s.R) return 0; const P = s.plan, i = Math.round(x - P.ox), j = Math.round(z - P.oz); if (i < 0 || j < 0 || i >= P.S || j >= P.S) return 0; return P.m[j * P.S + i] === SM.BLD ? 1 : 0; };
  let towns = 0, missT = 0, bld = 0, gaps = 0, miss = 0, n = 0, first = '';
  // (the streets of every town of this world join by now, so the case is made by hand: every second settlement answers that no street leads across it)
  const t0 = Navi.town0; let fell = 0; Navi.town0 = function (w, s, ...a) { const q = (s.gx + s.gz) & 1 ? null : t0.call(this, w, s, ...a); if (q === null) fell++; return q; };
  const pairs = []; for (let k = 0; k < +(process.env.N || 40); k++) pairs.push([dry(), dry()]);
  for (const [a, b] of pairs) {
    fell = 0; const J = route(w, a, b), o = J.out; n++; gaps += o.gaps; miss += o.miss;
    if (!fell) continue; towns++;
    for (const g of J.legs) if (g.s && g.gap) { if (g.pts.length === 3 && g.pts[1][0] === g.s.x && g.pts[1][1] === g.s.z) missT++; else walk(g.pts, 1.5, (x, z) => { if (inBld(x, z)) { bld++; first = first || `${g.s.name} at ${Math.round(x)},${Math.round(z)}`; } }); }
    const J2 = route(w, a, b); ok(JSON.stringify(J2.out.pts) === JSON.stringify(o.pts), `the same way twice: ${a} → ${b}`);
  }
  Navi.town0 = t0;
  console.log(`towns: ${n} ways, ${towns} cross a town whose streets do not join; ${missT} of them through its middle still; ${bld} samples through houses${first ? ' (first: ' + first + ')' : ''}; stretches off the roads: ${gaps}, not reached: ${miss}`);
  ok(towns >= 5, 'ways across towns whose streets do not join (' + towns + '): the case is tested');
  ok(missT === 0, missT + ' ways cross a town through its middle (through the houses), not along its streets and the open ground between them');
  ok(bld === 0, bld + ' samples of a way across a town lie in a house');
  // a banned place on the only road: the roads, and round the place off them
  let tried = 0, round = 0, inside = 0, line = 0, far = 0;
  for (const [a, b] of pairs.slice(0, 30)) {
    const J = route(w, a, b), P = J.out.pts; if (J.out.miss || P.length < 40 || J.bare) continue;
    // a place in the middle of a stretch along a road outside the towns
    let c = null; for (let i = (P.length * .4) | 0; i < P.length * .7; i++) { const s = Settle.at(T, P[i][0], P[i][1]); if (P[i][2] != null && !(s && Math.hypot(P[i][0] - s.x, P[i][1] - s.z) < s.R + 60)) { c = P[i]; break; } }
    if (!c) continue; tried++;
    const ban = [[c[0], c[1], 12]], K = route(w, a, b, ban, Vcls.lim('sedan')), Q = K.out.pts;
    if (Q.length <= 2) { line++; continue; }
    let m = 1e9; walk(Q, 2, (x, z) => { m = Math.min(m, Math.hypot(x - c[0], z - c[1])); });
    if (m < 10) inside++; else round++;   // (a cell of the search inside the edge of the circle at most) if (K.out.len > J.out.len * 3 + 400) far++;
    if (process.env.V) console.log('ban at', c.slice(0, 2).map(Math.round), 'way', Math.round(J.out.len), '→', Math.round(K.out.len), 'lax', !!K.lax, 'gaps', K.out.gaps, 'miss', K.out.miss, 'nearest', m.toFixed(1));
  }
  // a small place with two roads, each banned half way: no road leads there any more, so the way is a road with a stretch round the place
  let lone = 0, laxN = 0, bad = '';
  for (let gz = -4; gz <= 4 && lone < 4; gz++) for (let gx = -4; gx <= 4 && lone < 4; gx++) {
    const s = Settle.cell(T, gx, gz).s; if (!s) continue; const id = 's' + X.Roads.key(s.gx, s.gz), A = X.Roads.arcs(T, id, false); if (A.length !== 2 || !A.every(q => q.e)) continue;
    const R2 = A.map(q => X.Roads.line(T, q)); if (!R2.every(r => r && r.n >= 20)) continue;
    const ban = R2.map(r => [r.px[r.n >> 1], r.pz[r.n >> 1], 12]), far = X.Roads.node(T, A[0].to), e = [s.x, s.z];   // (from the middle of the neighbour at the other end of its first road)
    const J = route(w, far, e), K = route(w, far, e, ban, Vcls.lim('sedan')), Q = K.out.pts; lone++;
    let m = 1e9; walk(Q, 2, (x, z) => { for (const c of ban) m = Math.min(m, Math.hypot(x - c[0], z - c[1])); }); if (K.lax) laxN++;
    if (process.env.V) console.log('lone', s.name, 'way', Math.round(J.out.len), '→', Math.round(K.out.len), 'lax', !!K.lax, 'gaps', K.out.gaps, 'miss', K.out.miss, 'nearest', m.toFixed(1), 'pts', Q.length);
    if (Q.length <= 2 || m < 10 || K.out.len > J.out.len * 1.5 + 300) bad = bad || `${s.name}: ${Q.length} points, ${K.out.miss} stretches not reached, nearest ${m.toFixed(1)}, ${Math.round(J.out.len)} → ${Math.round(K.out.len)} long`;
  }
  console.log(`every road to a place banned half way: ${lone} places, ${laxN} with no other road`);
  ok(lone >= 2 && laxN >= 2, 'places with every road banned were found (' + lone + ', ' + laxN + ' with no other way)');
  ok(!bad, 'every road to a place banned at one point: a road, and round the point off it (' + bad + ')');
  console.log(`a banned place on the road: ${tried} ways tried, ${round} keep out of it, ${inside} still pass through it, ${line} are one straight line`);
  ok(tried >= 8, 'ways with a place to ban were found (' + tried + ')');
  ok(line === 0, line + ' ways with a banned place on their road are one straight line from end to end');
  ok(inside === 0, `${inside} of ${tried} ways pass through the banned place`);
}
console.log(`${fails ? 'FAILED' : 'ok'}: ${checks} checks, ${fails} failed`);
process.exit(fails ? 1 : 0);
