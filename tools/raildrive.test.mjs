// Trains driven by the shared rules: node tools/raildrive.test.mjs
// Anton (2026-12-02): everything that moves obeys the common rules; a special job is only the task of an agent. A train is a rail body
// (src/game/09_rphys.js RailPhys: traction, brakes, gravity on the grade, rolling friction, air) and its driver (Train.drive in
// 79_train.js) keeps the timetable (Rail.at) with throttle and brake alone. Over the loops of several worlds, one whole period of
// the timetable each, at an even and at an uneven frame rate:
//   1. the train keeps to the plan: never more than 1 cell (20 cm) off it, so the level crossings (Rail.xstate) and the people waiting
//      on the platforms (both read the plan) agree with where it is, and a train that leaves the player's sight is on the plan already;
//   2. it stops at every station and stands at its mark (doors open) for the whole dwell but the last seconds;
//   3. the inputs are a driver's: throttle and brake between 0 and 1, never both; it never runs backwards nor over its top speed;
//   4. the same clock and the same frames give the same run (every device agrees).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GW as GENV_GW } from './genv.mjs';
import { load } from './roads.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const src = fs.readFileSync(path.join(ROOT, 'src/game/79_train.js'), 'utf8');
const X = load(src.slice(src.indexOf('const TRAIN_BODY'), src.indexOf('const TRAIN_LIT')));
const RL = X.Rail, T_ = X.Train, GW = +(process.env.GW || GENV_GW);
let bad = 0, runs = 0, worst = 0, steep = 0, stops = 0; const fail = m => { if (bad++ < 30) console.log('✗ ' + m); };
const run = (r, j, S0, dts) => {
  const c = { tr: { r, j } }, tt = RL.tt(r), out = { err: 0, vmax: 0, back: 0, both: 0, stand: new Map(), trace: [] };
  T_.drive(c, 0, S0); let S = S0, i = 0;
  while (S < S0 + tt.P) {
    const dt = dts(i++), s0 = c.s; S += dt; const q = T_.drive(c, dt, S);
    out.err = Math.max(out.err, Math.abs(c.err)); out.vmax = Math.max(out.vmax, c.v);
    if ((((c.s - s0) % tt.L) + 1.5 * tt.L) % tt.L - tt.L / 2 < -1e-9) out.back++;
    if (c.th > 0 && c.br > 0 || c.th < 0 || c.th > 1 || c.br < 0 || c.br > 1) out.both++;
    if (q.k >= 0 && Math.abs(c.v) < .3 && Math.abs(c.err) < 2) out.stand.set(q.k, (out.stand.get(q.k) || 0) + dt);
    if (i % 600 === 0) out.trace.push(c.s, c.v);
  }
  return out;
};
const even = () => 1 / 60, uneven = seed => { let x = seed >>> 0; return () => { x = Math.imul(x ^ x >>> 15, 2246822507) >>> 0; return 1 / 120 + (x % 1000) / 1000 * (1 / 20 - 1 / 120); }; };
for (const seed of [20261129, 7, 4242, 20261202]) {
  const T = new X.Terr(seed, 120, 124, { site: ['town'], gw: GW }); let n = 0;
  for (let rz = -1; rz <= 1 && n < 3; rz++) for (let rx = -1; rx <= 1 && n < 3; rx++) {
    const r = RL.loop(T, rx, rz); if (!r || !r.st.length || r.ln) continue; n++; RL.prof(T, T._rn || X.Roads.init(T), r);   // the grade line (as Rail.near gives it) (a line: tools/rline.test.mjs)
    for (let k = 0; k + RL.tt(r).L / 50 < RL.tt(r).L; k += 50) steep = Math.max(steep, Math.abs(T_.grade(r, k)));
    for (const [name, dts] of [['60 fps', even], ['uneven frames', uneven(seed ^ rx * 31 ^ rz * 7)]]) {
      const S0 = 1000 + seed % 977, o = run(r, 0, S0, dts), id = `seed ${seed} loop ${rx},${rz} (${r.st.length} stations, ${Math.round(RL.tt(r).L / 5)} m) ${name}`; runs++;
      worst = Math.max(worst, o.err);
      if (o.err > 1) fail(`${id}: ${o.err.toFixed(2)} cells off the timetable`);
      if (o.vmax > X.RL_V * 1.03) fail(`${id}: top speed ${o.vmax.toFixed(1)} over ${X.RL_V}`);
      if (o.back) fail(`${id}: ran backwards ${o.back} times`);
      if (o.both) fail(`${id}: ${o.both} inputs out of a driver's range`);
      for (let k = 0; k < r.st.length; k++) { const t = o.stand.get(k) || 0; stops++; if (t < X.RL_DW - 5) fail(`${id}: stood at station ${k} for ${t.toFixed(1)} s of ${X.RL_DW}`); }
      if (name === '60 fps') { const o2 = run(r, 0, S0, dts); if (o2.trace.join() !== o.trace.join()) fail(`${id}: two runs of the same clock differ`); }
    }
  }
  if (!n) fail(`seed ${seed}: no loop with stations near home`);
}
console.log(bad ? `${bad} FAILED` : `✓ ${runs} runs of a whole timetable period: the driver keeps the train within ${worst.toFixed(3)} cells (${(worst * 20).toFixed(1)} cm) of the plan with throttle and brake alone, ${stops} stops at the mark, grades up to ${(steep * 100).toFixed(1)}%`);
process.exit(bad ? 1 : 0);
