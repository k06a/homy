// The stick at the wheel as a direction (src/game/73_aim.js) without a browser: node tools/aim.test.mjs
// Anton (2026-12-02): "куда тянем - туда и едем" for the joystick in a vehicle, the keys stay the pedals and the wheel.
// Aim.pedals turns the heading wanted and the push of the stick into the pedals and the wheel; here they drive the game's own pieces of
// physics in a Node vm: the pedals of the class (Drive.pedal) and the kinematic bicycle (Kin.drive) for vehicles on wheels, the turn of a
// horse where it stands and the oars of a boat (the formulas of Drive.horse and Boat.step). Checks, for a sedan, a bus, a bicycle, a
// horse and a boat, from a standstill and on the move:
//   · the frame: up on the stick is the yaw R, right is R − 90°, from above (R = π) up on the screen is north;
//   · pulled to a side or at a slant, the vehicle turns to that heading and holds it (within 3°, no swinging past it by more than 12°),
//     and the way it then goes is the way pulled;
//   · how far the stick is pushed is the speed (half way: about half the top);
//   · pulled straight back from a standstill a vehicle on wheels backs up (rear first, heading kept); on the move it brakes first;
//   · swept round through the side on the move it makes a U-turn going forward; a horse and a boat turn round where they stand;
//   · let go, the hands are off: no pedal, no wheel.
import { game } from './gen/load.mjs';
const W = await game(), { Aim, AIM, Kin, Drive, VCLS, BOAT_ROW } = W;
let bad = 0, n = 0; const ok = (c, m) => { n++; if (!c) { bad++; console.log('✗ ' + m); } return c; };
const wrap = a => { a = (a + Math.PI) % (2 * Math.PI); return (a < 0 ? a + 2 * Math.PI : a) - Math.PI; }, deg = a => (a * 180 / Math.PI).toFixed(1) + '°';
const near = (a, b, t) => Math.abs(wrap(a - b)) <= t;

// ---- the frame ----
ok(near(Aim.head(Math.PI, 0, 1), Math.PI, 1e-9) && near(Aim.head(Math.PI, 1, 0), Math.PI / 2, 1e-9) && near(Aim.head(Math.PI, -1, 0), -Math.PI / 2, 1e-9) && near(Aim.head(Math.PI, 0, -1), 0, 1e-9), 'from above: up, right, left, down of the screen are the yaws π, π/2, −π/2, 0 (as the walking stick on the map)');
ok(near(Aim.head(.7, 0, 1), .7, 1e-9) && near(Aim.head(.7, 1, 0), .7 - Math.PI / 2, 1e-9) && near(Aim.head(.7, 1, 1), .7 - Math.PI / 4, 1e-9), 'in 3D: up is the frame, right is 90° to the right of it (the yaw falls), up-right 45°');
{ const s = {}; const r = Aim.pedals(.5, .1, 10, 50, 0, false, s); ok(r[0] === 0 && r[1] === 0, 'inside the dead zone: hands off'); }

// ---- vehicles ----
// kind: 'wheels' (Kin.drive + Drive.pedal), 'horse' (turns where it stands), 'boat' (the oars)
const make = (cls, kind, wb) => { const K = VCLS[cls] || VCLS.sedan; const c = { kind: kind === 'boat' ? 'boat' : 'car', id: cls, x: 0, z: 0, yaw: 0, v: 0, wa: 0, mode: 'park', vmax: 12, it: { model: { kin: { wb, af: wb / 2, ar: -wb / 2, st: kind === 'wheels' } } } };
  c.units = [c]; c.vc = { n: 1, hm: 0, cls, top: K.top, acc: K.acc, brk: K.brk, m: K.m, sa: K.sa || .6, nos: null }; c.sim = kind; return c; };
const DT = 1 / 60;
// one frame: the stick (heading wanted H, push m) → Aim → the vehicle's own step. Returns the yaw rate
function step(c, H, m, s) {
  const rate0 = s.rate || 0, top = c.sim === 'boat' ? c.vmax : c.vc.top;
  const [st, thr] = Aim.pedals(wrap(H - c.yaw), m, c.v, top, rate0, c.sim !== 'wheels', s);
  s.st = st; s.thr = thr; let rate;
  if (c.sim === 'boat') { const R = BOAT_ROW; c.v = Math.max(-R[3], Math.min(c.vmax, c.v + (thr * R[0] - c.v * R[1]) * DT)); rate = -st * R[2] * (c.v < -.3 ? -1 : 1); }
  else { Drive.pedal(c, c.vc, thr, DT); rate = c.sim === 'wheels' ? Kin.drive(c, st, DT) : -st * 2.3 / (1 + Math.abs(c.v) / 45); }
  c.yaw = wrap(c.yaw + rate * DT); c.x += Math.sin(c.yaw) * c.v * DT; c.z += Math.cos(c.yaw) * c.v * DT; s.rate = rate; return rate;
}
// drives T seconds pulling toward H (a number or a function of time); returns a log
function drive(c, H, m, T, s = {}) {
  const L = { t: [], yaw: [], v: [], x: [], z: [], st: [], thr: [] };
  for (let i = 0; i < T / DT; i++) { const t = i * DT, h = typeof H === 'function' ? H(t) : H; step(c, h, m, s); L.t.push(t); L.yaw.push(c.yaw); L.v.push(c.v); L.x.push(c.x); L.z.push(c.z); L.st.push(s.st); L.thr.push(s.thr); }
  return L;
}
const SET = [['sedan', 'wheels', 13], ['bus', 'wheels', 35], ['bike', 'wheels', 5.5], ['horse', 'horse', 9], ['boat', 'boat', 9]];
const ANG = [30, 60, 90, -90, 120, -45, 150];
for (const [cls, kind, wb] of SET) {
  // from a standstill, pulled at an angle: it lines up, holds it, and goes that way
  for (const a of ANG) {
    if (kind === 'wheels' && Math.abs(a) > 135) continue;   // pulled behind from still: backs up (below)
    const c = make(cls, kind, wb), H = a * Math.PI / 180, L = drive(c, H, 1, 14), N = L.t.length;
    const reach = L.yaw.findIndex(y => near(y, H, .05)), what = `${cls} from still pulled ${a}°`;
    if (!ok(reach >= 0, `${what}: never lines up (ends at ${deg(c.yaw)})`)) continue;
    let over = 0; for (let i = reach; i < N; i++) over = Math.max(over, Math.abs(wrap(L.yaw[i] - H)));
    ok(over < .21, `${what}: swings past the heading by ${deg(over)} after reaching it`);
    ok(near(c.yaw, H, .052), `${what}: does not hold the heading (${deg(c.yaw)})`);
    const i0 = Math.floor(N * .7), dx = L.x[N - 1] - L.x[i0], dz = L.z[N - 1] - L.z[i0];
    ok(Math.hypot(dx, dz) > 5 && near(Math.atan2(dx, dz), H, .06), `${what}: then goes ${deg(Math.atan2(dx, dz))}, not the way pulled`);
    if (kind !== 'wheels') ok(Math.min(...L.v) > -.5, `${what}: backs up (${Math.min(...L.v).toFixed(1)}) instead of turning round`);
    if (a === 90 || a === 150) console.log(`  ${what}: lined up in ${(reach * DT).toFixed(2)} s, overshoot ${deg(over)}, ${c.v.toFixed(0)} cells/s`);
  }
  // half way pushed: about half the top
  { const c = make(cls, kind, wb), top = kind === 'boat' ? c.vmax : c.vc.top; drive(c, 0, .5, 12); ok(Math.abs(c.v - top * .5) < top * .12, `${cls} with the stick half way: ${c.v.toFixed(1)} cells/s, not about half of ${top}`); }
  // let go: hands off
  { const c = make(cls, kind, wb), s = {}; drive(c, 0, 1, 3, s); drive(c, 0, 0, .1, s); ok(s.st === 0 && s.thr === 0, `${cls}: let go, the pedals and the wheel are not left alone`); }
}
// pulled straight back from a standstill: a vehicle on wheels backs up, keeping its heading (rear toward the stick)
for (const [cls, , wb] of SET.filter(q => q[1] === 'wheels')) for (const a of [180, 165, -150]) {
  const c = make(cls, 'wheels', wb), H = a * Math.PI / 180, L = drive(c, H, 1, cls === 'bus' ? 7 : 4), what = `${cls} still, pulled ${a}°`;
  ok(Math.min(...L.v) < -3, `${what}: does not back up (v ≥ ${Math.min(...L.v).toFixed(1)})`);
  ok(near(c.yaw + Math.PI, H, .08), `${what}: the rear does not come to the heading pulled (heading ${deg(c.yaw)})`);
  ok(near(Math.atan2(c.x, c.z), H, .25), `${what}: goes ${deg(Math.atan2(c.x, c.z))}, not the way pulled`);
}
// a horse and a boat pulled straight back: they turn round where they stand, then go
for (const [cls, kind, wb] of SET.filter(q => q[1] !== 'wheels')) {
  const c = make(cls, kind, wb), L = drive(c, Math.PI, 1, 8), turned = L.yaw.findIndex(y => near(y, Math.PI, .3));
  ok(turned >= 0 && Math.hypot(L.x[turned], L.z[turned]) < 6, `${cls} pulled back from still: does not turn round where it stands (${turned < 0 ? 'never' : Math.hypot(L.x[turned], L.z[turned]).toFixed(1) + ' cells away'})`);
  ok(Math.min(...L.v) > -.5 && c.z < -10, `${cls} pulled back: does not go back facing it (z ${c.z.toFixed(0)})`);
}
// on the move, pulled straight back: the brakes first, then backing up, all the way without a turn
{ const c = make('sedan', 'wheels', 13); drive(c, 0, 1, 4); const v0 = c.v, L = drive(c, Math.PI, 1, 6), stop = L.v.findIndex(v => v <= 0);
  ok(v0 > 40 && stop > 0 && L.thr.slice(0, stop).every(t => t < -.9), `sedan at ${v0.toFixed(0)} pulled back: does not brake with the full pedal first`);
  ok(Math.max(...L.yaw.map(y => Math.abs(y))) < .2 && Math.min(...L.v) < -5, `sedan at speed pulled back: turned ${deg(Math.max(...L.yaw.map(y => Math.abs(y))))} or did not back up after stopping`);
  console.log(`  sedan at ${v0.toFixed(0)} cells/s pulled back: stopped in ${(stop * DT).toFixed(2)} s, then backs at ${(-Math.min(...L.v)).toFixed(0)}`); }
// on the move, the stick swept round through the right to behind: a U-turn going forward
{ const c = make('sedan', 'wheels', 13); drive(c, 0, 1, 3); const L = drive(c, t => -Math.min(1, t / 1.2) * Math.PI * .97, 1, 8);
  ok(Math.min(...L.v) > 0 && near(c.yaw, -Math.PI * .97, .05), `sedan swept round to behind on the move: no U-turn forward (heading ${deg(c.yaw)}, min v ${Math.min(...L.v).toFixed(1)})`); }
// a slight pull on a fast road: a gentle line, no weaving
{ const c = make('sedan', 'wheels', 13); drive(c, 0, 1, 4); const L = drive(c, .17, 1, 6); let flips = 0; for (let i = 1; i < L.st.length; i++) if (Math.sign(L.st[i]) !== Math.sign(L.st[i - 1]) && Math.abs(L.st[i]) > .05) flips++;
  ok(near(c.yaw, .17, .03) && flips <= 3, `sedan at speed pulled 10°: heading ${deg(c.yaw)}, the wheel flipped ${flips} times`); }
console.log(bad ? `✗ aim: ${bad} of ${n} checks failed` : `✓ aim: ${n} checks`);
process.exit(bad ? 1 : 0);
