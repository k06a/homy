// The rotor of a windmill and of a wind turbine as a rail body on the wind run of the world clock (src/game/77_mill.js Mill.plan,
// Mill.miller, Mill.yaw; 22_wind.js Wind.base / run / mean; 09_rphys.js): node tools/millrot.test.mjs
// Checked for every kind: 1) the plan is the wind run: its speed is the derivative of its place, and the tips never go faster than
// they were made for; 2) on the plan the rotor stays on it through the changes of the wind; 3) the frame rate does not change the
// angle; 4) a device that joins late, with the rotor anywhere, comes to the same angle (the nearest of the places that look the same)
// in seconds; 5) below the wind it starts in and in a storm the miller parks it in its rest position and holds it there, and it
// finds the plan again when the wind is back; 6) the wind always gives more than the plan asks of it; 7) the head turns no faster
// than its drive can and still never falls behind the mean wind; 8) the speeds are real ones (turns a minute).
import { game } from './gen/lib.mjs';
const W = await game(), { Mill, MILL_KIND, MILL_BODY, MILL_YAW, MILL, Wind } = W, TAU = Math.PI * 2;
const bad = []; let n = 0; const ok = (c, t) => { n++; console.log((c ? '✓ ' : '✗ ') + t); if (!c) bad.push(t); };
Wind.world(20261129); const k0 = Wind.k;
const per = K => TAU * K.R / K.nb, off = (K, st, s) => { let e = s - st.s; return e - Math.round(e / per(K)) * per(K); };
// a stretch of the clock when the machine runs all the time (no storm): the first one of `secs` after t0
const spell = (K, m, secs) => { for (let t0 = 0; t0 < 40000; t0 += 20) { let all = true; for (let t = t0 - 5; t <= t0 + secs + 5 && all; t += 1) all = Mill.runs(K, m, t, 0, 0); if (all) return t0; } return -1; };
const ride = (K, B, st, m, t0, secs, fps, f) => { let t = t0, worst = 0; for (let i = 0; i < secs * fps; i++) { t += 1 / fps; const on = Mill.runs(K, m, t, 0, 0); Mill.miller(K, B, st, m, t, 1 / fps, on); if (on) worst = Math.max(worst, Math.abs(off(K, st, Mill.plan(K, m, t).s))); if (f) f(t, st, on); } return { t, worst }; };
for (const [kind, K] of Object.entries(MILL_KIND)) {
  const B = MILL_BODY[kind], m = { x: 0, z: 0, y: 100, e: 1.15 };
  { let dv = 0, top = 0; for (let t = 100; t < 6000; t += 7.3) { const a = Mill.plan(K, m, t - .01), b = Mill.plan(K, m, t + .01), p = Mill.plan(K, m, t); dv = Math.max(dv, Math.abs((b.s - a.s) / .02 - p.v)); top = Math.max(top, p.v / 5); }
    ok(dv < 1e-3 && top <= K.vt + 1e-6, `${kind}: the speed of the plan is the derivative of its place (off by ${dv.toExponential(1)}), the tips go ${top.toFixed(1)} m/s at most (made for ${K.vt})`); }
  const t0 = spell(K, m, 240); if (t0 < 0) { ok(false, `${kind}: no spell of 240 s of working wind in 40000 s of the clock`); continue; }
  { const p = Mill.plan(K, m, t0), st = { s: p.s, v: p.v }, R = ride(K, B, st, m, t0, 240, 30);
    ok(R.worst < .1, `${kind}: on the plan it stays on it for 240 s of changing wind (worst ${R.worst.toFixed(4)} cells of the tip)`); }
  { const p = Mill.plan(K, m, t0), a = { s: p.s, v: p.v }, b = { s: p.s, v: p.v }; ride(K, B, a, m, t0, 120, 20); ride(K, B, b, m, t0, 120, 90);
    const d = Math.abs(off(K, a, b.s)) / K.R; ok(d < .01, `${kind}: 20 and 90 frames a second leave the rotor at the same angle (${d.toFixed(5)} rad apart)`); }
  { const p = Mill.plan(K, m, t0), st = { s: p.s + per(K) * .45 + 7 * per(K), v: 0 }; let last = 0;
    ride(K, B, st, m, t0, 120, 30, (t, q) => { if (Math.abs(off(K, q, Mill.plan(K, m, t).s)) > .5) last = t - t0; });
    ok(last < 60, `${kind}: a rotor found anywhere and standing is within half a cell of the plan after ${last.toFixed(1)} s and stays there`); }
  { // a calm: the wind of the clock under vin somewhere; ride through it from running to rest and back
    let tc = -1; for (let t = 0; t < 60000 && tc < 0; t += 5) if (Mill.runs(K, m, t, 0, 0) && !Mill.runs(K, m, t + 5, 0, 0)) { let calm = true; for (let u = 10; u <= 40; u += 5) calm = calm && !Mill.runs(K, m, t + u, 0, 0); if (calm) tc = t; }
    if (tc < 0) ok(false, `${kind}: no calm of 40 s in 60000 s of the clock`); else {
      const p = Mill.plan(K, m, tc - 30), st = { s: p.s, v: p.v }; let rest = null, moved = 0, sr = 0;
      ride(K, B, st, m, tc - 30, 75, 30, (t, q, on) => { if (on || t < tc + 5) return; if (rest === null && q.v === 0) { rest = t - tc - 5; sr = q.s; } else if (rest !== null) moved = Math.max(moved, Math.abs(q.s - sr)); });
      let e = st.s / K.R - B.rest; e -= Math.round(e / (TAU / K.nb)) * (TAU / K.nb);
      ok(rest !== null && rest < 30 && Math.abs(e) < 2.1 / K.R && moved < 1e-9, `${kind}: when the wind drops under ${K.vin} m/s the rotor is parked in ${rest && rest.toFixed(1)} s in its rest position (${e.toFixed(4)} rad off) and held`);
      let tb = -1; for (let t = tc + 40; t < tc + 4000 && tb < 0; t += 1) if (Mill.runs(K, m, t, 0, 0) && Mill.runs(K, m, t + 60, 0, 0)) tb = t;
      if (tb > 0) { let back = null; ride(K, B, st, m, tb, 60, 30, (t, q, on) => { if (on && back === null && Math.abs(off(K, q, Mill.plan(K, m, t).s)) < .5) back = t - tb; }); ok(back !== null && back < 45, `${kind}: when the wind is back it is on the plan again in ${back && back.toFixed(1)} s`); }
    } }
  { const ts = spell(K, m, 10), th = Mill.runs(K, m, ts, 1, 1); ok(Mill.gust(m, ts, 1, 1) > Mill.gust(m, ts, 0, 0) && (th === (Mill.gust(m, ts, 1, 1) <= K.vout)), `${kind}: a thunderstorm over it makes the wind stronger (${Mill.gust(m, ts, 1, 1).toFixed(1)} m/s for ${Mill.gust(m, ts, 0, 0).toFixed(1)}); it is stopped over ${K.vout} m/s`); }
  { // what the plan asks (its acceleration) against what the wind gives, wherever the machine runs, in the calmest and the windiest climate and place
    let worst = Infinity;
    for (const k of [.6, 1, 1.4]) for (const e of [.8, 1.15, 1.6]) { Wind.k = k; const mm = { e }; for (let t = 0; t < 8000; t += 3) { if (!Mill.runs(K, mm, t, 0, 0)) continue; const vw = Mill.wind(mm, t), has = Math.max(B.amin, B.a * (vw / 6) ** 2) - B.mu * 49, ask = Math.abs(Mill.plan(K, mm, t + .5).v - Mill.plan(K, mm, t - .5).v); worst = Math.min(worst, has / Math.max(1e-9, ask)); } } Wind.k = k0;
    ok(worst > 1.2, `${kind}: the wind gives at least ${worst.toFixed(1)} times what the plan asks of the rotor`); }
  { const lo = Mill.rpm(K, Mill.plan(K, { e: 1 }, 0).v / Math.max(1e-9, Wind.base(0)) * (K.vin / (MILL.ms * Wind.k))), hi = Mill.rpm(K, K.vt * 5);
    const real = { dutch: [3, 20], tower: [3, 20], medit: [3, 20], post: [3, 22], pump: [5, 60], turbine: [5, 31] }[kind];
    ok(lo >= real[0] && hi <= real[1], `${kind}: ${lo.toFixed(1)} turns a minute in the lightest working wind, ${hi.toFixed(1)} at most (real ones: ${real[0]} to ${real[1]})`); }
}
{ let y = Mill.into(0), worst = 0, fast = 0; for (let i = 0, t = 0; i < 30 * 3000; i++) { t += 1 / 30; const y1 = Mill.yaw(y, t, 1 / 30); fast = Math.max(fast, Math.abs(y1 - y) * 30); y = y1; let e = Mill.into(t) - y; e -= Math.round(e / TAU) * TAU; worst = Math.max(worst, Math.abs(e)); }
  ok(fast <= MILL_YAW + 1e-9 && worst < .02, `the head turns ${fast.toFixed(4)} rad/s at most (its drive: ${MILL_YAW}) and is never more than ${worst.toFixed(4)} rad off the mean wind`);
  let z = Mill.into(500) + 2.5; let t = 500, T = null; for (let i = 0; i < 30 * 400 && T === null; i++) { t += 1 / 30; z = Mill.yaw(z, t, 1 / 30); let e = Mill.into(t) - z; e -= Math.round(e / TAU) * TAU; if (Math.abs(e) < .01) T = t - 500; }
  ok(T !== null, `a head found 2.5 rad off the wind is turned into it in ${T && T.toFixed(0)} s`); }
console.log(bad.length ? bad.length + ' failed' : 'ok: ' + n + ' checks'); process.exit(bad.length ? 1 : 0);
