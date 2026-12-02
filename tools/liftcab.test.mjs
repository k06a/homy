// The cable of a chairlift on the one rail physics (src/game/77_lift.js Lift.cable, 09_rphys.js): node tools/liftcab.test.mjs
// The drive at the bull wheel is the agent of the cable: it keeps the place the world clock gives (s = t·LIFT.v) with throttle and brake
// alone. Checked: 1) on the plan it stays there at LIFT.v; 2) a rider going up (the load) costs it no more than a fraction of a cell;
// 3) put a few cells off (a frame that took long, a device that joined late) it closes the gap without overshooting by more than a cell
// and is back within a cell in seconds; 4) the frame rate does not change where the chairs are; 5) the drive never asks more than it has.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), src = f => fs.readFileSync(path.join(ROOT, 'src/game', f), 'utf8');
const bad = []; let n = 0; const ok = (c, t) => { n++; console.log((c ? '✓ ' : '✗ ') + t); if (!c) bad.push(t); };
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const { RailPhys } = new Function(src('09_rphys.js') + '\nreturn { RailPhys };')();
const ski = src('35_ski.js'), LIFT = new Function('return ' + ski.match(/const LIFT = (\{[^}]*\})/)[1])();
const lift = src('77_lift.js'), env = { TOWN_VEH: {}, TOWN_EMO: {}, LIFT, RailPhys, clamp, Wx: { clock: () => 0 } };
const { Lift, LIFT_BODY } = new Function(...Object.keys(env), lift + '\nreturn { Lift, LIFT_BODY };')(...Object.values(env));
const r = { D: 240, y0: 80, y1: 180, x: 0, z: 0, dx: 1, dz: 0 }, L = Lift.loop(r), nCh = Math.max(4, Math.round(L.P / LIFT.gap)), up = Lift.load(r, L, nCh);
const off = (st, S) => { let e = S * LIFT.v - st.s; return e - Math.round(e / L.P) * L.P; };
const ride = (st, S0, secs, fps, sl, f) => { let S = S0, worst = 0, vmax = 0; for (let i = 0; i < secs * fps; i++) { S += 1 / fps; Lift.cable(st, L, S, 1 / fps, sl(i / fps)); worst = Math.max(worst, Math.abs(off(st, S))); vmax = Math.max(vmax, st.v); if (f) f(S, st); } return { S, worst, vmax }; };
{ const S0 = 1234.5, st = { s: S0 * LIFT.v, v: LIFT.v }, R = ride(st, S0, 120, 30, () => 0);
  ok(R.worst < .01 && Math.abs(st.v - LIFT.v) < .01, `on the plan the cable stays on it (worst ${R.worst.toFixed(4)} cells) at ${st.v.toFixed(3)} cells/s`); }
{ const S0 = 50, st = { s: S0 * LIFT.v, v: LIFT.v }, R = ride(st, S0, 60, 30, t => t > 5 && t < 5 + (r.D + 6) / LIFT.v ? up : 0);
  ok(up > 0 && R.worst < .5, `a rider on the way up (grade felt ${up.toFixed(4)}) moves the chairs at most ${R.worst.toFixed(3)} cells off the clock`); }
{ const S0 = 300, st = { s: S0 * LIFT.v - 6, v: LIFT.v }; let back = null, over = 0;
  ride(st, S0, 30, 30, () => 0, (S, q) => { const e = off(q, S); over = Math.max(over, -e); if (back === null && Math.abs(e) < 1) back = S - S0; });
  ok(back !== null && back < 6 && over < 1, `6 cells behind: back within a cell in ${back && back.toFixed(1)} s, never more than ${over.toFixed(2)} cells ahead`); }
{ const a = { s: 0, v: LIFT.v }, b = { s: 0, v: LIFT.v }; ride(a, 0, 40, 20, t => t > 3 && t < 30 ? up : 0); ride(b, 0, 40, 90, t => t > 3 && t < 30 ? up : 0);
  ok(Math.abs(a.s - b.s) < .05, `20 and 90 frames a second put the cable in the same place (${Math.abs(a.s - b.s).toFixed(4)} cells apart)`); }
{ const need = LIFT_BODY.mu * 49 + up * 49; ok(need < LIFT_BODY.a, `the drive (${LIFT_BODY.a} cells/s²) has more than the sheaves and a rider ask (${need.toFixed(2)})`); }
console.log(bad.length ? bad.length + ' failed' : 'ok: ' + n + ' checks'); process.exit(bad.length ? 1 : 0);
