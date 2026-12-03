// The suspension of the vehicles (src/game/78_susp.js) without a browser: a car drives over made-up ground and the body is measured.
//   node tools/susp.test.mjs [-v]
// The ground is columns of whole cells (as in the game). Checked: at rest the body settles on the ground; speeding up lifts the nose
// and braking dips it a little (a few degrees); a turn rolls the body out of it; a road of 1-cell terraces (1 in 9) is a slope, not a
// stair (no jumps, no shaking); a 1-cell kerb at speed is a jolt, not a flight; over the crest of a steep ramp at speed the car flies and
// lands on its springs; off a ledge it falls and lands; a monster-sized wheel smooths a bigger step.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { VM_FAST } from './vmfast.mjs';
import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), V = process.argv.includes('-v');
const ctx = vm.createContext({ Math, console });
vm.runInContext(VM_FAST + fs.readFileSync(path.join(ROOT, 'src/game/00_util.js'), 'utf8').split('\n').filter(l => /^const (clamp|lerp|TAU|GRAV)\b/.test(l)).join('\n') + '\nvar Ground = {}, Kin = {}, DRIVE_STEP = 2;   // (71_ground.js, 73_kin.js, 78_drive.js)\n' + fs.readFileSync(path.join(ROOT, 'src/game/78_susp.js'), 'utf8') + '\nglobalThis.X = { Susp, SUSP, Ground, Kin };', ctx);
const { Susp, SUSP, Ground, Kin } = ctx.X;
let H = () => 0;   // the height of the column under (x, z): the ground is the top of it
Ground.at = (x, z, y) => { const h = H(Math.floor(x), Math.floor(z)); return h > Math.floor(y) + 3 ? null : h < y - 72 ? null : h; };
Kin.geo = () => ({ wb: 13, af: 6, ar: -7, st: true });   // a saloon of the game (4.5 m long, 2.3 m wide)
const car = (o = {}) => ({ x: .5, y: 0, z: 0, yaw: 0, v: 0, len: 22.5, wid: 11.5, it: { model: { size: [46, 29, 90] } }, veh: { wr: o.wr || 6 }, ...o });
const deg = r => r * 180 / Math.PI;
// drive c for T seconds at the speed v(t) and the turn rate yr(t) (rad/s), 60 frames a second; returns what was seen
function run(c, T, vf, yr = () => 0, t0 = 0) {
  const S = Susp.geo(c), G = [0, 0, 0, 0], dt = 1 / 60; if (!c.v) c.v = vf(0); let air = 0, maxAir = 0, maxH = -1e9, pmin = 1e9, pmax = -1e9, rmax = 0, hit = 0, jit = 0, lastVy = 0;
  for (let t = 0; t < T; t += dt) {
    const v0 = c.v; c.v = vf(t); const r = yr(t); c.yaw += r * dt; c.x += Math.sin(c.yaw) * c.v * dt; c.z += Math.cos(c.yaw) * c.v * dt;
    if (!Susp.sample(c, S, G)) { c.vy = (c.vy || 0) - SUSP.g * dt; c.y += c.vy * dt; continue; }
    hit = Math.max(hit, Susp.step(c, S, G, Math.max(-120, Math.min(120, (c.v - v0) / dt)), r * c.v, dt));
    if (t < t0) continue;
    air = c.air > 0 ? air + dt : 0; maxAir = Math.max(maxAir, air);
    const g = H(Math.floor(c.x), Math.floor(c.z)); maxH = Math.max(maxH, c.y - g); pmin = Math.min(pmin, c.tilt); pmax = Math.max(pmax, c.tilt); rmax = Math.max(rmax, Math.abs(c.bank || 0));
    jit += Math.abs((c.vy || 0) - lastVy); lastVy = c.vy || 0;
  }
  return { air: maxAir, up: maxH, pmin: deg(pmin), pmax: deg(pmax), roll: deg(rmax), hit, jit, y: c.y, tilt: deg(c.tilt), vy: c.vy };
}
let bad = 0; const ok = (cond, what, r) => { if (!cond) bad++; console.log((cond ? 'ok   ' : 'FAIL ') + what + (V || !cond ? ' ' + JSON.stringify(r, (k, v) => typeof v === 'number' ? +v.toFixed(2) : v) : '')); };
// at rest, dropped 0.5 above flat ground
{ H = () => 0; const c = car({ y: .5 }); const r = run(c, 2, () => 0); ok(Math.abs(c.y) < .05 && Math.abs(r.tilt) < .2 && !c.air, 'settles on its springs', r); }
// speeding up and braking on flat ground (the acceleration of an ordinary car: 22 and 45 cells/s²)
{ H = () => 0; const c = car(); const a = run(c, 1.2, t => 22 * t); ok(a.pmin < -1 && a.pmin > -4.5, 'speeding up lifts the nose by a few degrees', a);
  const b = run(c, .8, t => Math.max(0, 26.4 - 45 * t)); ok(b.pmax > 1.5 && b.pmax < 7, 'braking dips the nose', b); }
// a turn at 30 cells/s with 1.2 rad/s: 36 cells/s² sideways
{ H = () => 0; const c = car(); const r = run(c, 2, () => 30, () => 1.2); ok(r.roll > 6 && r.roll < 14 && c.bank < 0 === false, 'a turn rolls the body out of it', { ...r, bank: deg(c.bank) }); }
// a road of 1-cell terraces, 1 in 9, uphill at 60 cells/s
{ H = (x, z) => Math.floor(z / 9); const c = car(); const r = run(c, 3, () => 60, () => 0, 1); ok(r.air < .05 && r.pmax - r.pmin < 3 && Math.abs(r.vy - 60 / 9) < 3, 'a 1 in 9 road of terraces is a slope', r); }
// a 1-cell kerb at 40 cells/s
{ H = (x, z) => z >= 20 ? 1 : 0; const c = car(); const r = run(c, 1.5, () => 40); ok(r.air < .12 && r.up < 2, 'a 1-cell kerb at speed is a jolt, not a flight', r); }
// a 30% ramp 40 cells long, then flat, at 70 cells/s: a jump
{ H = (x, z) => z < 20 ? 0 : z < 60 ? Math.floor((z - 20) * .3) : 12; const c = car(); const r = run(c, 2, () => 70); ok(r.air > .2 && r.up > 1.2, 'over the crest of a ramp at speed it flies', r);
  ok(Math.abs(c.y - 12) < .3 && !c.air, 'and lands on its springs', { y: c.y, air: c.air }); }
// the same ramp at a crawl: no jump
{ H = (x, z) => z < 20 ? 0 : z < 60 ? Math.floor((z - 20) * .3) : 12; const c = car(); const r = run(c, 4, () => 15); ok(r.air < .1, 'over the crest at a crawl it stays on the ground', r); }
// off a 10-cell ledge at 60 cells/s: it falls and lands
{ H = (x, z) => z < 30 ? 10 : 0; const c = car({ y: 10 }); const r = run(c, 2, () => 60); ok(r.air > .08 && Math.abs(c.y) < .3 && !c.air && Math.abs(c.tilt) < .05, 'off a ledge it falls and lands', r); }
// a 2-cell step at 30 cells/s: an ordinary wheel kicks, a monster wheel (17 voxels) rolls over it
{ H = (x, z) => z >= 20 ? 2 : 0; const a = run(car(), 1.5, () => 30), b = run(car({ wr: 17 }), 1.5, () => 30); ok(a.air < .25 && a.pmin > -20 && b.air === 0 && b.pmin > a.pmin, 'a 2-cell step at speed: a kick for a car, a bigger wheel rolls over it', { car: a, monster: b }); }
// across a steep slope (1 in 1.4, 35°, the right side up): the body lies along the ground (not held to the spring limit, not in the hill)
{ H = (x, z) => Math.floor(x * .7); const c = car({ y: 1 }); run(c, 2, () => 0); const want = Math.atan2(Math.floor(c.x + 5) * .7 - Math.floor(c.x - 5) * .7, 10); ok(Math.abs(c.bank - want) < .12 && Math.abs(c.gsl - want) < .12, 'across a steep slope the body lies along the ground', { bank: deg(c.bank), ground: deg(c.gsl), want: deg(want) }); }
// off a 6-cell ledge at a crawl (4 cells/s): the front wheels roll off, the nose drops and it falls (no edge holds a vehicle back)
{ H = (x, z) => z < 20 ? 6 : 0; const c = car({ y: 6 }); const r = run(c, 9, () => 4); ok(c.y < .5 && Math.abs(c.tilt) < .1 && r.pmax > 10, 'off a ledge at a crawl the nose drops and it comes down', r); }
console.log(bad ? `FAILED: ${bad}` : 'ok: the suspension');
process.exit(bad ? 1 : 0);
