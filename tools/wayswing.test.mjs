// A bend tighter than a car turns is taken in a swing where the road is wide enough (Kin.sweep, 73_kin.js; Navi.carWay): node tools/wayswing.test.mjs
// Rule of docs/ARCHITECTURE.md "A way is a line a vehicle can drive". Round the point of a wedge between two roads the lane turned back in a
// circle of ten cells; a car with the wheel hard over needs eighteen, ran fourteen cells wide and stopped against the far edge.
//  - a real way round such a wedge (its points as Kin.ease left them): nothing of it is tighter than a car turns after the swing; control: it was before;
//  - the swing stays within KIN_WIDE cells of the way, on ground it may use, begins and ends on the way, and the way goes on without a kink;
//  - where there is no room for a swing the way stays point for point as it is, and so does a way that needs none;
//  - the way of the navigator itself, on the real roads of a world: the bend is gone, and the swing is all on the carriageways;
//  - the middle of a junction, where the rims of two roads meet, is no edge (Navi.onTar), the edge of a road and its median are.
import fs from 'node:fs';
import vm from 'node:vm';
import { VM_FAST } from './vmfast.mjs';
const ctx = vm.createContext({ console });
vm.runInContext(VM_FAST + `const TAU = Math.PI * 2, _wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), clamp = (v, a, b) => v < a ? a : v > b ? b : v;
` + fs.readFileSync(new URL('../src/game/73_kin.js', import.meta.url), 'utf8') + '\n;globalThis.K = { Kin, KIN_TURN, KIN_WIDE };', ctx);
const { Kin, KIN_TURN, KIN_WIDE } = ctx.K, CAR = 18.6;   // the smallest radius of a car (Kin.rmin of the taxi)
let bad = 0, n = 0; const ok = (c, m) => { n++; if (!c) { bad++; console.log('FAIL', m); } };
const len = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]), wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
const steps = (P, h) => { const Q = []; let c = 0; for (let i = 1; i < P.length; i++) { const l = len(P[i - 1], P[i]); while (c < l) { const f = c / l; Q.push([P[i - 1][0] + (P[i][0] - P[i - 1][0]) * f, P[i - 1][1] + (P[i][1] - P[i - 1][1]) * f]); c += h; } c -= l; } return Q; };
// how much of the turning of a way is beyond a circle of radius r (radians in all), the heading taken over a third of a car's length
const beyond = (P, r) => { const Q = steps(P, 1), H = []; let m = 0; for (let i = 0; i + 4 < Q.length; i++) H.push(Math.atan2(Q[i + 4][0] - Q[i][0], Q[i + 4][1] - Q[i][1])); for (let i = 0; i + 4 < H.length; i++) m += Math.max(0, Math.abs(wrap(H[i + 4] - H[i])) / 4 - 1 / r); return m; };
const off = (q, P) => { let d = 1e9; for (let i = 1; i < P.length; i++) { const a = P[i - 1], b = P[i], x = b[0] - a[0], z = b[1] - a[1], L = x * x + z * z, f = L ? Math.max(0, Math.min(1, ((q[0] - a[0]) * x + (q[1] - a[1]) * z) / L)) : 0; d = Math.min(d, Math.hypot(a[0] + x * f - q[0], a[1] + z * f - q[1])); } return d; };
const far = (Q, P) => Math.max(...Q.map(q => off(q, P))), kink = P => { let m = 0; for (let i = 2; i < P.length; i++) if (len(P[i - 2], P[i - 1]) > .5 && len(P[i - 1], P[i]) > .5) m = Math.max(m, Math.abs(wrap(Math.atan2(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]) - Math.atan2(P[i - 1][0] - P[i - 2][0], P[i - 1][1] - P[i - 2][1])))); return m; };
const same = (a, b) => a.length === b.length && a.every((p, i) => p === b[i]), any = () => true;
// a ride round the wedge of an interchange, from a road back along the other one
const WEDGE = [[-95.3,-75.2],[-27.4,-41.3],[-10.4,-31],[-7.1,-28.6],[-4.6,-26.4],[-3.4,-25],[-2.2,-23.5],[-1.4,-22],[-0.6,-20.5],[0,-19],[0.5,-17.5],[0.9,-16.1],[1.1,-14.6],[0.8,-13.1],[0,-11.9],[-2.2,-9.9],[-3.5,-9],[-6.4,-7.5],[-8,-6.9],[-9.6,-6.4],[-13.2,-5.9],[-29.2,-5.3],[-32.4,-4.8],[-36.2,-3.5],[-40.7,-1.6],[-45.1,0.6],[-49.2,3.1],[-53.2,6],[-57,9.1],[-60.6,12.5],[-63.9,16.1],[-66.9,19.9],[-69.6,24],[-72.1,28.2],[-74.2,32.6],[-76,37.1],[-77.5,41.7],[-78.6,46.5],[-79.4,51.4],[-79.9,56.2]];
const mirror = P => P.map(([x, z]) => [-x, z]), back = P => P.slice().reverse();
for (const [what, P] of [['round a wedge', WEDGE], ['the same to the other side', mirror(WEDGE)], ['the same the other way', back(WEDGE)]]) {
  const Q = Kin.sweep(P, KIN_TURN, any), t0 = beyond(P, CAR), t1 = beyond(Q, CAR); if (process.env.SHOW) console.log(what, t0.toFixed(2), '→', t1.toFixed(2), 'moved', far(Q, P).toFixed(1), 'kink', kink(Q).toFixed(2));
  ok(t0 > .5, `control, ${what}: nothing too tight before (${t0.toFixed(2)})`); ok(t1 < .06, `${what}: ${t1.toFixed(2)} rad a car cannot turn, ${t0.toFixed(2)} before`);
  ok(far(Q, P) <= KIN_WIDE + .5, `${what}: the swing goes ${far(Q, P).toFixed(1)} cells off`); ok(Q[0] === P[0] && Q[Q.length - 1] === P[P.length - 1], `${what}: the ends moved`);
  ok(kink(Q) < .35, `${what}: a kink of ${kink(Q).toFixed(2)} rad where the swing joins the way`); ok(Q.every(p => p.every(Number.isFinite)), `${what}: a point that is no number`);
  // no room anywhere: nothing changes. Room on some of it: the swing keeps to that
  ok(same(Kin.sweep(P, KIN_TURN, () => false), P), `${what}: a swing where there is no room`);
  const x0 = Math.max(...P.map(p => p[0])) + 6, x1 = Math.min(...P.map(p => p[0])) - 6, in6 = (x) => x < x0 && x > x1, S = Kin.sweep(P, KIN_TURN, in6); ok(S.filter(p => !in6(p[0])).length <= 2, `${what}: the swing leaves the ground it may use`);
}
for (const P of [[[0, 0], [0, 100], [0, 200]], [[0, 0], [0, 60], [10, 120], [30, 180], [60, 240]], [[0, 0], [0, 9]], Kin.round([[0, 0], [0, 100], [100, 100]], 26)]) ok(same(Kin.sweep(P, KIN_TURN, any), P), 'a way that needs no swing is changed: ' + JSON.stringify(P).slice(0, 60));
// two such bends in one way: both
{ const P = WEDGE.concat(back(WEDGE).map(([x, z]) => [-159.8 - x, 112.4 - z]).slice(1)), Q = Kin.sweep(P, KIN_TURN, any); ok(beyond(P, CAR) > 1 && beyond(Q, CAR) < .15, `two bends: ${beyond(P, CAR).toFixed(2)} → ${beyond(Q, CAR).toFixed(2)}`); }
if (process.env.PURE) { console.log(bad ? bad + ' of ' + n + ' failed' : `ok: wayswing, ${n} checks`); process.exit(bad ? 1 : 0); }

// ---- the navigator on the real roads of a world ----
const { load, fakeLand } = await import('./city.mjs'), { GW } = await import('./genv.mjs'), Walk = { w: null };
const X = load(['31_terrcrag', '31_terrforms', '31_terrgeo', '35_roads', '35_span', '35_track', '35_track_net', '35_track_route', '35_track_trunk', '35_tunnel', '38_air', '38_port', '38_seaway', '39_edge', '73_hnav', '73_kin', '73_navi', '79_farm', '79_pen'], { BigMap: {}, Minimap: {}, StShare: {}, KEEP: 34, Walk, now: () => performance.now(), Volc: { reach: () => 1 }, Ent: { reg() {} }, Town: { loaded: () => false } },
  'X.Terr = Terr; X.Roads = Roads; X.RD_CLS = RD_CLS; X.Navi = Navi;');
const { Navi, Roads, RD_CLS } = X, T = new X.Terr(4242, 120, 124, { site: ['town'], gw: GW }); T.at(0, 0); const w = fakeLand(X, null); w.T = T; w.opt = { gw: GW }; w.inf = 1; Navi.full = 1;
{
  const J = Navi.start(w, { x: 16363, z: -16262 }, { x: 16362, z: -15587 }, true); let k = 0; while (!Navi.step(w, J, 1e9)) if (++k > 1e5) throw new Error('no end');
  const near = l => l.pts.filter(p => Math.hypot(p[0] - 16485, p[1] + 16175) < 75).map(p => [p[0], p[1]]), l0 = Navi.carWay(J.out.pts).pts, a = near({ pts: l0 }); Walk.w = w; const l = Navi.carWay(J.out.pts), b = near(l);
  if (process.env.SHOW) console.log('the interchange', beyond(a, CAR).toFixed(2), '→', beyond(b, CAR).toFixed(2), 'moved', far(b, a).toFixed(1));
  ok(a.length > 10 && beyond(a, CAR) > .5, `control, the interchange: the bend is not there (${beyond(a, CAR).toFixed(2)})`); ok(beyond(b, CAR) < .1, `the interchange keeps ${beyond(b, CAR).toFixed(2)} rad too tight`);
  let out = 0, w0 = null; for (let i = 1; i + 1 < b.length; i++) { const p = b[i], dx = b[i + 1][0] - b[i - 1][0], dz = b[i + 1][1] - b[i - 1][1], d = Math.hypot(dx, dz) || 1; if (off(p, l0) < 1) continue; for (const s of [-5.75, 5.75]) { const q = [p[0] - dz / d * s, p[1] + dx / d * s]; if (off(q, l0) > 7.7 && !Navi.drives(T, ...q)) { out += d / 2; w0 = w0 || q; } } }
  ok(out < 4.5, `${out.toFixed(1)} cells of the swing off the road and the street, the first at ${w0}`);   // (a sliver between two roads that touch)
}
// the rims: across the middle of roads far from any junction, and in the middle of this one
{
  let edge = 0, mid = 0, lane = 0; for (const r of Roads.list(T, 14500, -18000, 18500, -14500, 0).filter(r => r.cls >= 1 && r.cls <= 4)) for (let i = 40; i + 40 < r.n; i += 11) {
    const C = RD_CLS[r.cls], dx = r.px[i + 1] - r.px[i], dz = r.pz[i + 1] - r.pz[i], d = Math.hypot(dx, dz) || 1, at = o => { const x = r.px[i] - dz / d * o, z = r.pz[i] + dx / d * o; T.q = 0; T.at(x, z); return T.rdr === r && T.rd === r.cls ? Navi.onTar(T, x, z) : null; };
    const l = at(C.w * .5), e = at(C.w - .4), m = C.md ? at(0) : null; if (l === 1) lane++; T.at(r.px[i] - dz / d * (C.w + 4), r.pz[i] + dx / d * (C.w + 4)); if (l === 1 && e != null && !T.rd) { edge++; ok(e === 0, `the edge of a road of class ${r.cls} at ${r.px[i] | 0},${r.pz[i] | 0} is taken for carriageway`); } if (l === 1 && m != null) { mid++; ok(m === 0, `the median at ${r.px[i] | 0},${r.pz[i] | 0} is taken for carriageway`); }
  }
  ok(lane > 20 && edge > 10, `too few places looked at: ${lane} lanes, ${edge} edges, ${mid} medians`);
  if (process.env.SHOW) console.log(lane, edge, mid);
}
console.log(bad ? bad + ' of ' + n + ' failed' : `ok: wayswing, ${n} checks`); process.exit(bad ? 1 : 0);
