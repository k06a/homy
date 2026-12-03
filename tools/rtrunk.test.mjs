// Trunk lines: railways that run on through the towns to the horizon (src/game/35_track_trunk.js, worlds since GENV.gw TR_GW):
// node tools/rtrunk.test.mjs
// @parts PART=geo,det,tt,wave,drive,clash
// The rule (2026-12-02): a trunk line never ends where a region does: it is laid in pieces from joint to joint, its trains run on over
// the joints, and it ends only where the land does, at a terminus. Over the corridors of several worlds:
//   0. every piece is built under a time limit;
//   1. the pieces fit: an end is a joint (the next piece is there and starts at the same point, at the same height, both straight
//      for TR_E cells and level for half a train, and a train that reaches over the joint stands on the next piece's own track) or a
//      terminus (a yard with a platform); a corridor never has a gap between two pieces that both count on each other, and a piece
//      never reaches over its joints; no step in a track steeper than twice the grade (the bound of every railway, tools/rail.mjs);
//   2. the generator is local: a piece asked alone in a fresh world is the piece asked after all its neighbours;
//   3. the timetable of a piece is continuous while a train is on it, the loco hauls (never pushes), a train stops at every station
//      between the ends both ways and runs round at a terminus;
//   4. the waves: a train that leaves a piece over a joint enters the next piece at the same clock, the same place and the same speed,
//      both ways, one train every TR_H seconds each way; two trains are never on one track at once, a terminus holds one train;
//   5. the driver (Train.drive, the shared rail body) keeps the plan within a cell over several pieces, and the hand-over at a joint
//      (Train.hand) moves nothing: the train is at the same place of the world before and after;
//   6. a region's own railway keeps TR_NEAR cells clear of every trunk line.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { load } from './roads.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const src = fs.readFileSync(path.join(ROOT, 'src/game/79_train.js'), 'utf8');
const X = load(src.slice(src.indexOf('const TRAIN_BODY'), src.indexOf('const TRAIN_LIT')));
const RL = X.Rail, T_ = X.Train, TR = X.TR, GW = +(process.env.GW || (await import('./genv.mjs')).GW), PART = process.env.PART || '';
let bad = 0; const fail = m => { if (bad++ < 40) console.log('✗ ' + m); };
const stat = { pieces: 0, thru: 0, ends: 0, halts: 0, joints: 0, stations: 0, runs: 0, longest: 0, hands: 0, drives: 0, worst: 0, clear: 0, dropped: 0, seen: 0 };
const SEEDS = (process.env.SEEDS || '99,7,20261129').split(',').map(Number), BANDS = [-1, 0], I0 = -6, I1 = 6;
const world = seed => new X.Terr(seed, 120, 124, { site: ['town'], gw: GW });
const P = [];   // { seed, T, b, i, r }
const W = new Map();
for (const seed of SEEDS) {
  const T = world(seed); W.set(seed, T);
  for (const b of BANDS) { let run = 0; for (let i = I0; i <= I1; i++) {
    let r; try { globalThis._gen = () => RL.trPiece(T, b, i); r = vm.runInThisContext('_gen()', { timeout: 120000 }); } catch (e) { fail(`seed ${seed} piece ${b},${i}: ${e.stack.split('\n').slice(0, 3).join(' | ')}`); continue; }
    if (!r) { run = 0; continue; }
    RL.prof(T, T._rn || X.Roads.init(T), r); P.push({ seed, T, b, i, r }); stat.pieces++; stat[r.trv ? 'ends' : 'thru']++; stat.stations += r.st.length; stat.halts += r.st.filter(q => q.s.stub).length;
    run = r.jn[0] && run ? run + 1 : 1; stat.longest = Math.max(stat.longest, run);
  } }
}
T_.w = { T: null, inf: 1 };
const id = o => `seed ${o.seed} piece ${o.b},${o.i}`, L_ = r => (r.n - 1) * X.RD_STEP, mod = (v, m) => (v % m + m) % m;
if (stat.thru < 12) fail(`only ${stat.thru} pieces with a line on beyond both ends in ${SEEDS.length} worlds`);
if (stat.longest < 6) fail(`the longest run of pieces joined end to end is ${stat.longest}`);
if (!stat.ends) fail('no line ends anywhere (no terminus to test)');

// 1. the pieces fit
if (!PART || PART === 'geo') for (const o of P) {
  const { r, T, b, i } = o, L = L_(r), n = r.n, k = Math.floor(TR.E / X.RD_STEP);
  for (const e of [0, 1]) {
    const J = RL.trJ(T, b, i + e), p = e ? n - 1 : 0;
    if (!r.jn[e]) {   // a terminus
      const st = r.st[e ? r.st.length - 1 : 0]; if (!r.yd[e] || !st || !st.term || st.e !== e) fail(`${id(o)}: end ${e} is neither a joint nor a terminus`);
      { const nb = RL.trPiece(T, b, i + (e ? 1 : -1)); if (nb && nb.jn[1 - e]) fail(`${id(o)}: ends short of joint ${i + e}, which the next piece comes to`); }
      continue;
    }
    stat.joints++;
    if (Math.abs(r.px[p] - J.x) > .01 || Math.abs(r.pz[p] - J.z) > .01) fail(`${id(o)}: end ${e} at ${r.px[p].toFixed(1)},${r.pz[p].toFixed(1)}, the joint at ${J.x},${J.z}`);
    for (let d = 0; d <= k; d++) { const q = e ? n - 1 - d : d; if (Math.abs(r.pz[q] - J.z) > .05) { fail(`${id(o)}: end ${e} leaves the straight of its joint ${d * X.RD_STEP} cells from it`); break; } if (d * X.RD_STEP <= TR.LEN / 2 && Math.abs(r.hy[q] - J.y) > (d ? 1 : .05)) { fail(`${id(o)}: end ${e} is ${(r.hy[q] - J.y).toFixed(2)} off the joint's height ${d * X.RD_STEP} cells from it`); break; } }
    const nb = RL.trNb(T, r, e);
    if (!nb) { fail(`${id(o)}: no piece beyond joint ${i + e}`); continue; }
    // a train that reaches over the joint stands on the next piece's own track, whatever its shape there (Train.pt)
    if (nb.hy) for (const u of [1, 37.5, 150, TR.LEN - 1]) for (const l of [0, 12]) {
      const a = T_.pt(r, e ? L + u : -u, l), c = T_.pt(nb, e ? u : L_(nb) - u, l), dd = Math.hypot(a[0] - c[0], a[1] - c[1], a[2] - c[2]);
      if (dd > 1e-6) { fail(`${id(o)}: ${u} cells beyond joint ${i + e} the train of this piece stands ${dd.toFixed(2)} cells off the next piece's track`); break; }
    }
    if (!nb.jn[1 - e]) fail(`${id(o)}: the piece beyond joint ${i + e} does not come to it`);
    RL.prof(T, T._rn, nb); const q = e ? 0 : nb.n - 1;
    if (Math.abs(nb.px[q] - r.px[p]) > .01 || Math.abs(nb.pz[q] - r.pz[p]) > .01 || Math.abs(nb.hy[q] - r.hy[p]) > .05) fail(`${id(o)}: joint ${i + e}: the next piece ends at ${nb.px[q].toFixed(1)},${nb.pz[q].toFixed(1)},${nb.hy[q].toFixed(1)}, this one at ${r.px[p].toFixed(1)},${r.pz[p].toFixed(1)},${r.hy[p].toFixed(1)}`);
    if (nb.h !== r.h || nb.tk !== 2 || r.tk !== 2) fail(`${id(o)}: joint ${i + e}: the two pieces do not run on the same side`);
  }
  const A = RL.trJ(T, b, i), Z = RL.trJ(T, b, i + 1);
  for (let q = 0; q < n; q++) if (r.px[q] < A.x - .5 || r.px[q] > Z.x + .5) { fail(`${id(o)}: reaches over its joints at x ${r.px[q].toFixed(0)} (${A.x} … ${Z.x})`); break; }
  // the grade of the line (the steps of its points) within the class
  let steep = 0; for (let q = 1; q < n; q++) steep = Math.max(steep, Math.abs(r.hy[q] - r.hy[q - 1])); if (steep > X.RD_STEP / 22 * 2 + .3) fail(`${id(o)}: a step of ${steep.toFixed(2)} cells between two points`);
  void L;
}

// 2. local: a piece asked alone
if (!PART || PART === 'det') for (const o of P.filter((o, k) => k % 5 === 0).slice(0, 8)) {
  const T = world(o.seed), r = RL.trPiece(T, o.b, o.i);
  const sig = r => r && [r.n, r.trv, r.jn.join(), Array.from(r.px.slice(0, 40)).map(Math.round).join(), Array.from(r.pz.slice(-40)).map(Math.round).join(), r.st.map(q => q.i + q.name).join()].join('|');
  if (sig(r) !== sig(o.r)) fail(`${id(o)}: asked alone it is another piece`);
}

// 3. the timetable of a piece
const plans = o => { const tt = RL.tt(o.r); return tt.tr ? tt.tr : Array.from({ length: tt.m }, (_, j) => ({ ev: tt.ev, P: tt.P, ph: tt.ph + j * tt.P / tt.m })); };
if (!PART || PART === 'tt') for (const o of P) {
  const { r } = o, L = L_(r), tt = RL.tt(r);
  if (!tt.tr) { if (r.jn[0] || r.jn[1]) fail(`${id(o)}: a piece with a joint has the timetable of a shuttle`); continue; }
  if (r.jn[0] && r.jn[1] ? tt.m !== 2 : tt.m < 1) fail(`${id(o)}: ${tt.m} trains`);
  tt.tr.forEach((p, j) => {
    const E = p.ev; if (Math.abs(E[E.length - 1].t1 - p.P) > 1e-6 || Math.abs(E[0].t0) > 1e-9) fail(`${id(o)}: the phases of train ${j} do not fill its period`);
    let jumps = 0, push = 0, off = 0;
    for (let k = 0; k < E.length; k++) {
      const g = E[k], h = E[k + 1]; if (g.off) { off += g.t1 - g.t0; continue; }
      if (g.mv === 'T' && g.d !== g.le) push++;
      if (g.u && (g.v0 < -1e-6 || g.v0 > X.RL_V + 1e-6 || g.v0 + g.ac * (g.t1 - g.t0) > X.RL_V + 1e-6)) fail(`${id(o)}: train ${j} runs at ${g.v0.toFixed(1)} → ${(g.v0 + g.ac * (g.t1 - g.t0)).toFixed(1)}`);
      if (h && !h.off && Math.abs(h.ls0 - g.ls1) > .01) jumps++;
      if (h && !h.off && g.u && h.u && Math.abs(g.v0 + g.ac * (g.t1 - g.t0) - h.v0) > .01) jumps++;
    }
    if (jumps) fail(`${id(o)}: the plan of train ${j} jumps ${jumps} times`);
    if (push) fail(`${id(o)}: train ${j} is pushed by its loco on ${push} runs`);
    if (r.jn[0] && r.jn[1] && Math.abs(p.P - TR.H) > 1e-9) fail(`${id(o)}: the period of train ${j} is ${p.P}`);
    // sampled: on the piece, no jump of the loco or the coaches
    let last = null;
    for (let t = 0; t < p.P; t += .25) { const q = RL.at(r, j, t - p.ph); if (q.off) { last = null; continue; } if (last && (Math.abs(q.s - last.s) > .25 * X.RL_V + .5 || Math.abs(q.cm - last.cm) > .25 * X.RL_V + .5)) { fail(`${id(o)}: train ${j} jumps at ${t.toFixed(1)} s (${last.s.toFixed(0)} → ${q.s.toFixed(0)})`); break; } if (q.s < -1 || q.s > L + 1) { fail(`${id(o)}: train ${j} at s ${q.s.toFixed(0)} of ${L}`); break; } last = q; }
    // stops: every station between the ends both ways (a through train: its way only), RL_DW at least; a terminus once
    const S = RL.stops(r, j);
    r.st.forEach((q, k) => { const n = S.filter(g => g.k === k), want = q.term || r.jn[0] && r.jn[1] ? 1 : 2; if (n.length !== want) fail(`${id(o)}: train ${j} stops ${n.length} times at ${q.name}, not ${want}`); for (const g of n) if (g.td - g.ta < TR.DW - 1e-6) fail(`${id(o)}: train ${j} stands ${(g.td - g.ta).toFixed(1)} s at ${q.name}`); });
    if (!(r.jn[0] && r.jn[1])) { const flips = E.reduce((a, g, k) => a + (k + 1 < E.length && g.le !== E[k + 1].le ? 1 : 0), 0); if (flips !== 1) fail(`${id(o)}: the loco changes ends ${flips} times at the terminus`); if (!E.some(g => g.mv === 'L')) fail(`${id(o)}: no run round at the terminus`); }
  });
}

// 4. the waves
if (!PART || PART === 'wave') {
  for (const o of P) for (const e of [0, 1]) {
    const { r, T } = o; if (!r.jn[e]) continue; const nb = RL.trNb(T, r, e); if (!nb) continue; const L = L_(r), Ln = L_(nb);
    // going out over end e (d = e ? +1 : −1): the clock the wave says; this piece has the train until then, the next from then on
    for (const d of [1, -1]) {
      const out = d > 0 ? e === 1 : e === 0, S0 = RL.trWave(r, d, e), from = out ? r : nb, to = out ? nb : r, sF = out ? (e ? L : 0) : (e ? 0 : Ln), sT = out ? (e ? 0 : Ln) : (e ? L : 0);
      if (!out && o.i + (e ? 1 : -1) >= I0 && o.i + (e ? 1 : -1) <= I1) continue;   // (the same joint seen from the other piece)
      const find = (p, S, d) => { const tt = RL.tt(p); let b = null; for (let j = 0; j < tt.m; j++) { const q = RL.at(p, j, S); if (!q.off && q.mv === 'T' && q.d === d) b = b ? 'two' : q; } return b; };
      for (const n of [0, 1, 7]) {
        const S = S0 + n * TR.H, a = find(from, S - .01, d), c = find(to, S + .01, d);
        if (!a || !c || a === 'two' || c === 'two') { fail(`${id(o)}: joint at end ${e}, going ${d}: ${a ? c ? 'two trains' : 'no train beyond the joint' : 'no train before the joint'} at the clock of the wave`); break; }
        if (Math.abs(a.s - sF) > 1 || Math.abs(c.s - sT) > 1) fail(`${id(o)}: joint at end ${e}, going ${d}: the train is ${(a.s - sF).toFixed(1)} from the joint before it and ${(c.s - sT).toFixed(1)} after it`);
        if (Math.abs(Math.abs(a.v) - TR.VJ) > .1 || Math.abs(Math.abs(c.v) - TR.VJ) > .1) fail(`${id(o)}: joint at end ${e}, going ${d}: speed ${a.v.toFixed(2)} before, ${c.v.toFixed(2)} after`);
        stat.hands++;
      }
    }
  }
  // two trains never on one track; a terminus holds one train (TR_YC between two)
  for (const o of P) {
    const { r } = o, tt = RL.tt(r); if (!tt.tr) continue; let meet = 0;
    for (let S = 0; S < tt.P && !meet; S += .5) {
      const Q = []; for (let j = 0; j < tt.m; j++) { const q = RL.at(r, j, S); if (!q.off) Q.push(q); }
      for (let a = 0; a < Q.length && !meet; a++) for (let c = a + 1; c < Q.length && !meet; c++) {
        const A = RL.span(Q[a]), B = RL.span(Q[c]), lo = Math.max(A[0], B[0]) - 10, hi = Math.min(A[1], B[1]) + 10;
        for (let s = lo; s <= hi; s += 4) { const la = [Q[a].R, Q[a].RC].map(R => RL.lane(r, R, s)), lb = [Q[c].R, Q[c].RC].map(R => RL.lane(r, R, s)); if (la.some(x => lb.some(y => Math.abs(x - y) < X.LN.D * .9))) { meet++; fail(`${id(o)}: two trains on one track at s ${s.toFixed(0)}, clock ${S}`); break; } }
      }
    }
    // the yard of a terminus is clear of one train TR_YC seconds before the next comes to it (measured on the plan itself)
    if (!(r.jn[0] && r.jn[1])) {
      const e = r.jn[0] ? 1 : 0, L = L_(r), yd = r.yd[e], dt = .25; let occ = 0;
      for (let S = 0; S < tt.P; S += dt) { const q = RL.at(r, 0, S); if (q.off) continue; const sp = RL.span(q); if (e ? sp[1] > L - yd : sp[0] < yd) occ += dt; }
      if (occ > TR.H - TR.YC + 1) fail(`${id(o)}: a train holds the yard of the terminus ${occ.toFixed(0)} s of every ${TR.H}`);
      if (Math.abs(occ - tt.tr[0].Tt) > 2) fail(`${id(o)}: the plan says its train holds the yard ${tt.tr[0].Tt.toFixed(0)} s, it does ${occ.toFixed(0)} s`);
    }
  }
}

// 5. the driver over the joints
if (!PART || PART === 'drive') {
  const runs = P.filter(o => o.r.jn[0] && o.r.jn[1] && o.i > I0 && o.i < I1 - 1 && RL.trNb(o.T, o.r, 1) && RL.trNb(o.T, o.r, 0));
  for (const o of runs.filter((o, k) => k % 3 === 0).slice(0, 8)) for (const d of [1, -1]) for (const fps of [60, 0]) {
    const { r, T } = o; T_.w = { T, inf: 1 }; const j = d > 0 ? 0 : 1, S0 = RL.trWave(r, d, d > 0 ? 0 : 1) + 3 * TR.H + .5;
    const c = { tr: { r, j, k: -1, xk: new Set(), lost: 0 }, s: null, v: 0, units: [] }; let S = S0, worst = 0, hands = 0, jump = 0, R = 12345, both = 0, over = 0;
    T_.drive(c, 0, S);
    for (let n = 0; n < 60 * 700 && hands < 2; n++) {
      R = (R * 1103515245 + 12345) >>> 0; const dt = fps ? 1 / fps : .008 + (R / 4294967296) * .05; S += dt;
      if (RL.at(c.tr.r, c.tr.j, S).off) { const p0 = T_.pt(c.tr.r, c.s); if (T_.hand(c, S)) { const p1 = T_.pt(c.tr.r, c.s); hands++; jump = Math.max(jump, Math.hypot(p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2])); } else if (c.tr.lost++ > 20) { fail(`${id(o)}: going ${d}, the train is handed to no piece`); break; } }
      const q = T_.drive(c, dt, S); if (!q || q.off) continue;
      worst = Math.max(worst, Math.abs(c.err || 0)); if (c.th > 0 && c.br > 0) both++; if (Math.abs(c.v) > X.RL_V * 1.03) over++;
    }
    stat.drives++; stat.worst = Math.max(stat.worst, worst);
    if (hands < 2) fail(`${id(o)}: going ${d} at ${fps || 'uneven'} fps, the train passed ${hands} joints`);
    if (jump > .5) fail(`${id(o)}: going ${d}, the hand-over moves the train ${jump.toFixed(2)} cells`);
    if (worst > 1) fail(`${id(o)}: going ${d} at ${fps || 'uneven'} fps, the driver is ${worst.toFixed(2)} cells off the plan`);
    if (both) fail(`${id(o)}: throttle and brake together ${both} times`); if (over) fail(`${id(o)}: over the top speed ${over} times`);
  }
}

// 6. the railways of the regions keep clear
if (!PART || PART === 'clash') for (const seed of SEEDS.slice(0, 2)) {
  const T = W.get(seed), seen = new Set(), all = new Set();
  for (const o of P.filter(o => o.seed === seed && o.i >= -2 && o.i <= 2)) {
    const r = o.r, D = TR.NEAR, L = [];
    for (let rz = Math.floor((r.z0 - D) / TR.RG) - 1; rz <= Math.floor((r.z1 + D) / TR.RG) + 1; rz++) for (let rx = Math.floor((r.x0 - D) / TR.RG) - 1; rx <= Math.floor((r.x1 + D) / TR.RG) + 1; rx++) { const q = RL.loop(T, rx, rz); if (q) L.push(q); seen.add(rx + ':' + rz); }
    for (const q of new Set(L)) { if (all.has(q)) continue; all.add(q); let near = 1e9; for (let a = 0; a < q.n; a++) { if (q.px[a] < r.x0 - D || q.px[a] > r.x1 + D || q.pz[a] < r.z0 - D || q.pz[a] > r.z1 + D) continue; for (let c = 0; c < r.n; c++) near = Math.min(near, Math.hypot(q.px[a] - r.px[c], q.pz[a] - r.pz[c])); }
      stat.clear++; if (near < D * .7) fail(`${id(o)}: the railway ${q.key} of a region comes within ${near.toFixed(0)} cells`); }
  }
  const dr = (RL.init(T).trx || new Set()).size; stat.dropped += dr; stat.seen += seen.size;
}

console.log(`${stat.pieces} pieces in ${SEEDS.length} worlds (${stat.thru} through, ${stat.ends} to a terminus, ${stat.halts} halts in the country; the longest run ${stat.longest} pieces), ${stat.joints} joint ends, ${stat.stations} stations; ${stat.hands} hand-overs on the clock of the waves; ${stat.drives} drives within ${stat.worst.toFixed(3)} cells; ${stat.clear} railways of regions clear, ${stat.dropped} regions left to the trunk line (of ${stat.seen} by the corridors)`);
if (bad) { console.log(`✗ rtrunk: ${bad} failures`); process.exit(1); }
console.log('✓ rtrunk');
