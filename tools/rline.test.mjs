// Railway lines from town to town (src/game/35_track_net.js, worlds since GENV.gw LN_GW): node tools/rline.test.mjs
// @parts PART=det,geo,tt,sig,drive
// The rule (2026-12-02): railways join towns and need not be loops; trains shuttle back and forth, busy lines have two tracks, and a
// terminus has a loop where the loco runs round its train to couple at the other end. Over the regions of several worlds:
//   0. the generator returns for every region (each is built under a time limit: tools/ways.test.mjs part ends has the reproduction);
//   1. the generator is deterministic and local: the same line whatever was asked before (a region asked alone or after its neighbours);
//   2. a terminus yard is straight (the loop and the platform), the platform faces its town; a line never runs through a town; a road
//      across a yard passes a storey over or under it with a vehicle's height of room (a yard is not put across a road that its town or
//      a junction holds too near to dive: Rail.xcount; seed 7, a road out of the town came up through the tracks 2 cells under them);
//   3. the timetable is continuous (no jump of the loco nor of the coaches, over the end of the period too) and closes on itself;
//   4. the run round is real: the coaches stand still at the platform while the loco is uncoupled; wherever the loco passes beside them it
//      is on the other track of the loop (lanes LN_D apart), it couples at the far end and the next run starts with the loco at that end;
//   5. trains never meet on one track: on a double line the trains of both directions and those following each other keep apart;
//   6. a station is served both ways, a terminus once per period;
//   7. block signals (three aspects, fixed blocks): no train ever passes a signal at red, every signal shows red and clears some time
//      (a starting signal clears only for the train due to leave), on lines and on the loops of the same worlds;
//   8. the driver (Train.drive → driveL, the shared rail body RailPhys) keeps the plan within 1 cell at even and uneven frame rates with
//      throttle and brake alone (never both, never out of 0..1) and never overruns the top speed: shunting included.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { load } from './roads.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const src = fs.readFileSync(path.join(ROOT, 'src/game/79_train.js'), 'utf8');
const X = load(src.slice(src.indexOf('const TRAIN_BODY'), src.indexOf('const TRAIN_LIT')));
const RL = X.Rail, T_ = X.Train, GW = +(process.env.GW || (await import('./genv.mjs')).GW), PART = process.env.PART || '';
let bad = 0; const fail = m => { if (bad++ < 40) console.log('✗ ' + m); };
const stat = { lines: 0, double: 0, loops: 0, none: 0, stations: 0, drives: 0, worst: 0, phases: 0, yx: 0 };
const SEEDS = [99, 4242, 7, 20261129], RG = 2;
const world = seed => new X.Terr(seed, 120, 124, { site: ['town'], gw: GW });
const lines = [];
for (const seed of SEEDS) {
  const T = world(seed);
  for (let rz = -RG; rz <= RG; rz++) for (let rx = -RG; rx <= RG; rx++) {
    let r; try { globalThis._gen = () => RL.loop(T, rx, rz); r = vm.runInThisContext('_gen()', { timeout: 120000 }); } catch (e) { fail(`seed ${seed} region ${rx},${rz}: ${e.stack.split('\n').slice(0, 3).join(' | ')}`); continue; }
    if (!r) { stat.none++; continue; } if (!r.ln) { stat.loops++; continue; }
    RL.prof(T, T._rn || X.Roads.init(T), r); lines.push({ seed, rx, rz, r, T }); stat.lines++; if (r.tk === 2) stat.double++; stat.stations += r.st.length;
  }
}
if (stat.lines < 8) fail(`only ${stat.lines} lines in ${SEEDS.length} worlds`);
if (!stat.double) fail('no double line anywhere');
if (stat.double === stat.lines) fail('every line is double');
const id = o => `seed ${o.seed} ${o.r.ln ? 'line' : 'loop'} ${o.rx},${o.rz}`;
const L_ = r => (r.n - 1) * X.RD_STEP;

// 1. determinism and locality
if (!PART || PART === 'det') for (const o of lines.slice(0, 6)) {
  const T = world(o.seed), r = RL.loop(T, o.rx, o.rz);
  const sig = r => r && [r.n, r.tk, r.px.slice(0, 50).map(Math.round).join(), r.pz.slice(-50).map(Math.round).join(), r.st.map(q => q.i).join()].join('|');
  if (sig(r) !== sig(o.r)) fail(`${id(o)}: a region asked alone gives another line`);
}

// 2. geometry: straight yards, the platform towards its town, no town crossed
if (!PART || PART === 'geo') for (const o of lines) {
  const { r, T } = o, L = L_(r), U = r.yd[0];
  for (let e = 0; e < 2; e++) {
    const u0 = X.LN.UB, u1 = X.LN.UT1, a = T_.pt(r, e ? L - u0 : u0), b = T_.pt(r, e ? L - u1 : u1), m = T_.pt(r, e ? L - (u0 + u1) / 2 : (u0 + u1) / 2);
    const dev = Math.abs((b[0] - a[0]) * (m[1] - a[1]) - (b[1] - a[1]) * (m[0] - a[0])) / (Math.hypot(b[0] - a[0], b[1] - a[1]) || 1);
    if (dev > 2) fail(`${id(o)}: yard ${e} bends ${dev.toFixed(1)} cells off straight`);
    const st = r.st[e ? r.st.length - 1 : 0], tw = st.s; if (!st.term) fail(`${id(o)}: end ${e} is no terminus`);
    if (tw && tw.x != null) {
      const s = st.i * X.RD_STEP, p = T_.pt(r, s), q = T_.pt(r, s + 1), nx = -(q[1] - p[1]), nz = q[0] - p[0];
      const sd = Math.sign(nx * (tw.x - p[0]) + nz * (tw.z - p[1]));
      if (sd && sd !== st.side) fail(`${id(o)}: the platform of terminus ${e} faces away from its town`);
    }
  }
  for (let s = U + 40; s < L - r.yd[1] - 40; s += 8) { const p = T_.pt(r, s), tw = RL.townAt(T, p[0], p[1], o => o.R + 30); if (tw && !r.st.some(q => Math.abs(q.i * X.RD_STEP - s) < 700)) { fail(`${id(o)}: runs through a town at s ${s}`); break; } }
  // a road across a yard passes a storey over or under it: with its own profile laid, a vehicle's height (15 cells) of room at least
  const N = T._rn || X.Roads.init(T);
  for (const c of X.Roads.cand(T, N, r.x0, r.z0, r.x1, r.z1, [])) { if (c.rail || c.cls === 5) continue;
    for (const j of X.Xing.pair(T, N, r, c)) { const ir = j.A === r ? j.iA : j.iB, ic = j.A === c ? j.iA : j.iB; if (RL.yard(r, ir * X.RD_STEP) < 0) continue;
      X.Roads.prof(T, N, c); stat.yx++; let g = 1e9; for (let d = -3; d <= 3; d += .5) g = Math.min(g, Math.abs(X.Xing.hy(c, Math.max(0, Math.min(c.n - 1, ic + d))) - X.Xing.hy(r, ir)));
      if (j.lc) fail(`${id(o)}: a level crossing in a terminus yard at ${Math.round(j.x)},${Math.round(j.z)}`);
      else if (g < 15) fail(`${id(o)}: the road ${c.key} crosses a terminus yard at ${Math.round(j.x)},${Math.round(j.z)} with ${g.toFixed(1)} cells of room`); } }
}

// 3, 4, 5, 6: the timetable
if (!PART || PART === 'tt') for (const o of lines) {
  const { r } = o, tt = RL.tt(r), L = L_(r); stat.phases += tt.ev.length;
  if (Math.abs(tt.ev[tt.ev.length - 1].t1 - tt.P) > 1e-6) fail(`${id(o)}: the phases do not fill the period`);
  let last = RL.at(r, 0, -tt.ph), jumps = 0, side = 0, still = 0, ends = 0;
  for (let t = .2; t <= tt.P + .2; t += .2) {
    const q = RL.at(r, 0, t - tt.ph);
    if (Math.abs(q.s - last.s) > .2 * X.RL_V * 1.1 + 1 || Math.abs(q.cm - last.cm) > .2 * X.RL_V * 1.1 + 1) { if (jumps++ < 2) fail(`${id(o)}: the plan jumps at ${t.toFixed(1)} s (loco ${last.s.toFixed(0)} → ${q.s.toFixed(0)}, coaches ${last.cm.toFixed(0)} → ${q.cm.toFixed(0)})`); }
    if (!q.cp && !last.cp && Math.abs(q.cm - last.cm) > 1e-9) still++;
    if (q.s - X.RL_U < -1 || q.s > L + 1 || q.cm < -1 || q.cm + X.LN.LC > L + 1) ends++;
    if (!q.cp) {   // the loco beside its coaches: on another track
      const lo = Math.max(q.s - X.RL_U, q.cm), hi = Math.min(q.s, q.cm + X.LN.LC);
      for (let s = lo; s <= hi; s += 4) if (Math.abs(RL.lane(r, q.R, s) - RL.lane(r, q.RC, s)) < X.LN.D * .9) { side++; break; }
    }
    last = q;
  }
  if (still) fail(`${id(o)}: the coaches move ${still} times while uncoupled`);
  if (side) fail(`${id(o)}: the loco runs through its own coaches ${side} times`);
  if (ends) fail(`${id(o)}: the train leaves the line's ends ${ends} times`);
  // the loco changes ends at every terminus: le flips twice a period, and every coupled run hauls from the loco's end
  const flips = tt.ev.reduce((a, g, i) => a + (g.le !== tt.ev[(i + 1) % tt.ev.length].le), 0); if (flips !== 2) fail(`${id(o)}: the loco changes ends ${flips} times a period`);
  for (const g of tt.seg) if (g.d !== g.le) fail(`${id(o)}: a run at ${g.t0.toFixed(0)} s pushes the coaches (loco at ${g.le}, going ${g.d})`);
  // stops: every middle station both ways, a terminus once
  const S = RL.stops(r);
  for (let k = 0; k < r.st.length; k++) { const n = S.filter(g => g.k === k).length, want = k === 0 || k === r.st.length - 1 ? 1 : 2; if (n !== want) fail(`${id(o)}: station ${k} served ${n} times a period, not ${want}`); }
  // trains never on one track at once
  if (tt.m > 1) {
    let meet = 0;
    for (let t = 0; t < tt.P && meet < 1; t += .5) {
      const Q = []; for (let j = 0; j < tt.m; j++) Q.push(RL.at(r, j, t));
      for (let a = 0; a < Q.length; a++) for (let b = a + 1; b < Q.length; b++) {
        const A = RL.span(Q[a]), B = RL.span(Q[b]), lo = Math.max(A[0], B[0]) - 10, hi = Math.min(A[1], B[1]) + 10;
        for (let s = lo; s <= hi; s += 4) {
          const la = [Q[a].R, Q[a].RC].map(R => RL.lane(r, R, s)), lb = [Q[b].R, Q[b].RC].map(R => RL.lane(r, R, s));
          if (la.some(x => lb.some(y => Math.abs(x - y) < X.LN.D * .9))) { meet++; fail(`${id(o)}: trains ${a} and ${b} on one track at s ${s.toFixed(0)}, ${t} s`); break; }
        }
      }
    }
  }
}

// 7. signals
const loopsW = [];
if (!PART || PART === 'sig') {
  for (const seed of SEEDS.slice(0, 2)) { const T = world(seed); for (let rz = -1; rz <= 1; rz++) for (let rx = -1; rx <= 1; rx++) { const r = RL.loop(T, rx, rz); if (r && !r.ln && r.st.length) { RL.prof(T, T._rn || X.Roads.init(T), r); loopsW.push({ seed, rx, rz, r, T }); } } }
  let nsig = 0, pass = 0, seen = [0, 0, 0];
  for (const o of lines.concat(loopsW)) {
    const { r } = o, G = RL.sigs(r), tt = RL.tt(r), L = tt.L; nsig += G.length; if (!G.length) { fail(`${id(o)}: no signals`); continue; }
    const asp = G.map(() => [0, 0, 0]);
    for (let j = 0; j < tt.m; j++) {
      const head = q => { if (!r.ln) return q.s; const [x, y] = RL.span(q); return q.d > 0 ? y : x; };
      let S = 0, q0 = RL.at(r, j, S), h0 = head(q0);
      for (S = .5; S <= tt.P; S += .5) {
        const q = RL.at(r, j, S), h = head(q);
        if (q0.mv === 'T' || !r.ln && q0.k < 0 || q.mv === 'T' || !r.ln && q.k < 0) for (const g of G) {
          const crossed = r.ln ? (g.d > 0 ? h0 < g.s && h >= g.s : h0 > g.s && h <= g.s) && q.d === g.d : ((g.s - h0) % L + L) % L < ((h - h0) % L + L) % L && ((g.s - h0) % L + L) % L > 0;
          if (crossed) { pass++; if (RL.aspect(r, g, S - .5) === 0) fail(`${id(o)}: train ${j} passes signal at s ${g.s.toFixed(0)} (way ${g.d}) at red, ${S.toFixed(1)} s`); }
        }
        q0 = q; h0 = h;
      }
    }
    for (let S = 0; S < tt.P; S += 2) G.forEach((g, k) => asp[k][RL.aspect(r, g, S)]++);
    G.forEach((g, k) => { for (let a = 0; a < 3; a++) if (asp[k][a]) seen[a]++; if (!asp[k][0] || !asp[k][1] && !asp[k][2]) fail(`${id(o)}: signal ${k} at s ${g.s.toFixed(0)} (way ${g.d}) never ${asp[k][0] ? 'clears' : 'red'}`); });
  }
  stat.sig = nsig; stat.pass = pass; if (!seen[1] && lines.some(o => RL.tt(o.r).m > 1)) fail('no signal ever shows yellow');
}

// 8. the driver
if (!PART || PART === 'drive') {
  const even = () => 1 / 60, uneven = seed => { let x = seed >>> 0; return () => { x = Math.imul(x ^ x >>> 15, 2246822507) >>> 0; return 1 / 120 + (x % 1000) / 1000 * (1 / 20 - 1 / 120); }; };
  for (const o of lines.filter((o, k) => k % 4 === 0)) for (const [name, dts] of [['60 fps', even], ['uneven frames', uneven(o.seed ^ o.rx * 31)]]) {
    const { r } = o, tt = RL.tt(r), c = { tr: { r, j: 0 } }; let S = 500 + o.seed % 333, i = 0, err = 0, both = 0, over = 0; const S0 = S;
    T_.drive(c, 0, S);
    while (S < S0 + tt.P) {
      const dt = dts(i++); S += dt; const q = T_.drive(c, dt, S);
      err = Math.max(err, Math.abs(c.err)); if (c.th > 0 && c.br > 0 || c.th < 0 || c.th > 1 || c.br < 0 || c.br > 1) both++;
      if (Math.abs(c.v) > (q.mv === 'L' ? X.LN.VS : X.RL_V) * 1.05 + .5) over++;
    }
    stat.drives++; stat.worst = Math.max(stat.worst, err);
    if (err > 1) fail(`${id(o)} ${name}: ${err.toFixed(2)} cells off the plan`); if (process.env.V) console.log(id(o), name, err.toFixed(3));
    if (both) fail(`${id(o)} ${name}: ${both} inputs out of a driver's range`);
    if (over) fail(`${id(o)} ${name}: over the speed ${over} times`);
  }
}
console.log(bad ? `${bad} FAILED` : `✓ ${stat.lines} lines (${stat.double} double, ${stat.stations} stations, ${stat.phases} phases) beside ${stat.loops} loops and ${stat.none} regions without rail; ${stat.yx} roads across yards with room; ${stat.sig} signals, ${stat.pass} passed and none at red; the driver keeps ${stat.drives} runs of a whole period within ${stat.worst.toFixed(3)} cells of the plan, run round included`);
process.exit(bad ? 1 : 0);
