// A way through a settlement whose plan was not known is made sure of once it is (Navi.sure, src/game/73_navi.js) in a Node vm, without a
// page: node tools/guessway.test.mjs. Rule of docs/ARCHITECTURE.md "A guessed way is made sure of".
//  - a long way crosses the settlements with no plan yet by a guess, and says which (out.gs);
//  - nothing is asked while no plan of them is there; once one is, the line is the old one as far as the car has come and a little on, and
//    keeps clear of the houses the guess ran into;
//  - a car that is in the settlement already, or that has taken another way meanwhile, keeps what it has.
import { load, fakeLand } from './city.mjs';
import { GW } from './genv.mjs';
const X = load(['31_terrcrag', '31_terrforms', '31_terrgeo', '35_roads', '35_span', '35_track', '35_track_net', '35_track_route', '35_track_trunk', '35_tunnel', '38_air', '38_port', '38_seaway', '39_edge', '73_hnav', '73_kin', '73_navi', '79_farm', '79_pen'], { BigMap: {}, Minimap: {}, StShare: {}, KEEP: 34, now: () => performance.now(), Volc: { reach: () => 1 }, Ent: { reg() {} }, Town: { loaded: () => false } },
  'X.Terr = Terr; X.Roads = Roads; X.Navi = Navi;');
const { Settle, Navi } = X; let bad = 0, n = 0; const ok = (c, m) => { n++; if (!c) { bad++; if (bad < 20) console.log('FAIL', m); } };
const T = new X.Terr(20261139, 120, 124, { site: ['town'], gw: +GW }); T.at(0, 0); const w = fakeLand(X, null); w.T = T; w.opt = { gw: +GW }; w.inf = 1;
const ask = (a, b) => { let r = null; Navi.way(w, a, b, (l, raw, out) => { r = { l, raw, gs: out.gs }; }); for (let i = 0; i < 2e5 && !r; i++) Navi.work(w); return r; };
// the least room beside a line to the walls of the houses of a plan
const room = (l, P) => { let m = 1e9, at = null; for (let s = 0; s < l.L; s += 2) { const q = Navi.at(l, s); if (Math.abs(q.x - P.s.x) > P.S || Math.abs(q.z - P.s.z) > P.S) continue; for (const b of P.bld) { const d = Math.hypot(Math.max(b.x0 - q.x, 0, q.x - b.x1), Math.max(b.z0 - q.z, 0, q.z - b.z1)); if (d < m) { m = d; at = [s, q.x, q.z].map(Math.round); } } } return [m, at]; };
let ways = 0, guessed = 0, hit = 0, sure = 0;
for (const [a, b] of [[[700, 2700], [-900, 1100]], [[60, 20], [-336, 3200]], [[60, 20], [2600, 2600]], [[-2600, 200], [900, 2800]], [[60, 20], [-2600, -2600]], [[2500, -1500], [-2200, 1700]]]) {
  const r = ask(a, b); if (!r) { ok(false, 'no way ' + [a, b]); continue; } ways++; if (!r.gs) continue;
  const L = { l: r.l, s: r.gs[0] && Math.hypot(r.gs[0].x - a[0], r.gs[0].z - a[1]) < r.gs[0].R ? Math.min(r.l.L, r.gs[0].R * 1.5) : 0, o: a, to: b, gs: r.gs, ban: undefined }; ok(!Navi.sure(w, L), 'asked with no plan there'); ok(L.gs === r.gs, 'what is guessed is kept');
  const gs = r.gs.slice(); guessed += gs.length;
  for (const s of gs) {
    if (!L.gs) break; const P = Settle.plan(w, s), l0 = L.l, m0 = room(l0, P); if (m0[1]) L.s = Math.max(L.s, m0[1][0] - s.R - 250); const at0 = Navi.at(l0, L.s); let done = 0;
    ok(Navi.sure(w, L, null, null, () => done++), 'a plan is there and nobody asked'); ok(!Navi.sure(w, L), 'asked twice'); for (let i = 0; i < 2e5 && Navi.jobs.length; i++) Navi.work(w);
    ok(done === 1 && L.l !== l0, `the way through ${s.name} is not made sure of`); if (!done) { if (process.env.LOG) { let t = 0; const r2 = ask(a, b); for (; t < Math.min(l0.L, r2.l.L); t += 4) { const p = Navi.at(l0, t), q = Navi.at(r2.l, t); if (Math.hypot(p.x - q.x, p.z - q.z) > 1.5) break; } console.log(s.name, 'kind', s.kind, 'the car at', L.s, 'one until', t, 'of', l0.L, 'room', m0, 'R', s.R); } continue; } sure++;
    const q = Navi.at(L.l, L.s), m1 = room(L.l, P); ok(Math.hypot(q.x - at0.x, q.z - at0.z) < 1.5, 'the car is put elsewhere: ' + [q.x - at0.x, q.z - at0.z]);
    if (m0[0] < 6 && !s.kind) {   // (a town has buildings one drives through; its streets have a test of their own, tools/navi.test.mjs)
      hit++; ok(m1[0] > m0[0] + 1 || m1[0] >= 6, `${s.name}: ${m0[0].toFixed(1)} cells from a wall by the guess at ${m0[1]}, ${m1[0].toFixed(1)} by the streets at ${m1[1]}`); }
    if (process.env.LOG) console.log(s.name, 'kind', s.kind, 'by the guess', m0[0].toFixed(1), m0[1], 'by the streets', m1[0].toFixed(1), m1[1]);
  }
}
ok(guessed >= 3 && sure >= 3, `a sample: ${ways} ways, ${guessed} settlements guessed, ${sure} made sure of`); ok(hit >= 1, 'a guess that runs into a house');
// a car in the middle of what was guessed keeps its line; so does one that has taken another way meanwhile
{ const A = Navi.line([[0, 0], [100, 0], [200, 0], [300, 0]]), B = Navi.line([[0, 0], [100, 0], [150, 40], [300, 0]]); 
  ok(Math.abs(Navi.same(A, B, 60, 30) - 60) < .01, 'one as far as the car needs'); ok(Navi.same(A, B, 90, 30) < 0, 'they part before the car can turn off'); ok(Navi.same(A, B, 150, 30) < 0, 'on the guessed stretch already');
  const C = Navi.line([[40, -60], [40, 0], [200, 0], [300, 0]]); ok(Math.abs(Navi.same(A, C, 120, 30) - 140) < .01, 'another beginning, one where the car is'); ok(Navi.same(A, Navi.line([[300, 0], [0, 0]]), 120, 30) < 0, 'the other way round'); }
console.log(`guessway: ${n - bad} of ${n} right; ${ways} ways, ${guessed} settlements guessed, ${hit} into a house, ${sure} made sure of`); if (bad) process.exit(1);
