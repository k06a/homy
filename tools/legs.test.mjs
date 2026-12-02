// Legs of riders: node tools/legs.test.mjs
// Anton (2026-12-02): "Велосипедисты должны реалистично шевелить ногами и верхом на животных тоже". One rule for every leg of every person
// (src/game/63_legs.js): a leg is a thigh and a shin that bends at the knee; where a vehicle or a mount says where the feet go (grip f:
// the pedals on the cranks, the stirrups, the pegs, the floor board) the foot goes there by analytic two-bone IK; the pedals turn with the
// wheels through a gear and freewheel when the rider slows down; a rider on an animal sits to its gait. Checked here without a browser:
//   · the IK: for targets all round the hip, in and out of reach, the forward kinematics of the angles lands the foot on the target (or,
//     out of reach, the straight leg points at it), the knee always bends forward and only one way;
//   · the same through the game's own matrices (Legs.part → _PM): the sole of the shin part lands on a target given in the world;
//   · the people (PPL.build: kid, teen, adult, tall): every leg is a thigh with its knee and a shin with its hip, of the same column;
//   · every seat with foot points: a teenager, a grown-up and a tall one reach them all round the crank and through the rising trot and
//     the gallop, with the knee neither straight-locked nor folded shut; on a bicycle the knee of a grown-up is bent 25–45° at the bottom
//     of the stroke (the bike-fit range) and at most ~115° at the top;
//   · the cadence: ~60–110 rpm from cruising to the top speed of a bicycle (riders pedal at 80–90), the cranks stop and come level while
//     the rider slows down, and start again;
//   · the seat by the gait: a walk is sat, a trot is risen once per stride, a gallop is ridden standing and leaning forward.
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { Model, itemDef } from '../build/dsl.mjs';
import { game } from './gen/load.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
for (const f of fs.readdirSync(path.join(ROOT, 'build/items')).sort()) await import(pathToFileURL(path.join(ROOT, 'build/items', f)));
const { PPL, pplDraw, BUS, PLANE } = await import('../build/items/96_town.mjs'), { CAR, TOW } = await import('../build/items/71_cars.mjs'), { TRACTOR_TOOL, TRUCK } = await import('../build/items/96_work.mjs');
const src = fs.readFileSync(path.join(ROOT, 'src/game/74_town.js'), 'utf8');
const VEH = new Function('CAR', 'BUS', 'PLANE', 'TOW', 'TRACTOR_TOOL', 'TRUCK', src.slice(src.indexOf('const TOWN_VEH'), src.indexOf('const TOWN_EMO')) + '; return TOWN_VEH;')(CAR, BUS, PLANE, TOW, TRACTOR_TOOL, TRUCK);
const W = await game(), { Legs, Grip, partState, _PM } = W;
let bad = 0, n = 0; const ok = (c, m) => { n++; if (!c) { bad++; console.log('✗ ' + m); } return c; };
const deg = a => (a * 180 / Math.PI).toFixed(0) + '°', PI = Math.PI;

// ---- the IK ----
{
  let worst = 0, flips = 0;
  for (const [L1, L2] of [[7, 6.5], [3, 2.5], [8, 7.5], [5, 5.5]]) for (let i = 0; i < 4000; i++) {
    const r = (L1 + L2) * (.15 + 1.1 * ((i * 7919) % 1000) / 1000), a = (i * .6180339) % 1 * 2 * PI, e = ((i * .414) % 1 - .5) * 2.2;
    const v = [r * Math.cos(e) * Math.sin(a) * .8, -Math.abs(r * Math.cos(e) * Math.cos(a)) - .1, r * Math.sin(e)];
    const o = Legs.reach(L1, L2, v[0], v[1], v[2], [0, 0, 0]), f = Legs.fk(L1, L2, o[0], o[1], o[2]), d = Math.hypot(...v);
    if (o[2] < -1e-9 || o[2] > PI + 1e-9) flips++;
    if (Math.abs(Math.atan2(v[0], -v[1])) > 1.1) continue;   // turned out further than a hip can: the leg stops at LEG_AB (projected)
    if (d <= L1 + L2 - 1e-3 && d >= Math.abs(L1 - L2) + 1e-3) worst = Math.max(worst, Math.hypot(f[0] - v[0], f[1] - v[1], f[2] - v[2]));
    else if (d > L1 + L2) { const u = Math.hypot(...f); ok(Math.abs(o[2]) < .02 && (f[0] * v[0] + f[1] * v[1] + f[2] * v[2]) / (u * d) > .9999, `out of reach (${d.toFixed(1)} > ${L1 + L2}) the leg is straight and points at the target`); }
  }
  ok(worst < 1e-6, `the foot lands on every target within reach (worst miss ${worst.toExponential(1)} voxels)`);
  ok(!flips, `the knee bends one way only, forward (${flips} flips)`);
  // the knee is in front of the line from the hip to the foot
  { const o = Legs.ik2(7, 6.5, 2, -10, [0, 0]), kz = -7 * Math.sin(o[0]), ky = -7 * Math.cos(o[0]); ok(2 * ky + 10 * kz > 1, `the knee comes forward of the hip–foot line (knee at z ${kz.toFixed(2)}, y ${ky.toFixed(2)})`); }
}

// ---- joints cost no draw call: the parts of a model are drawn in groups, each part on its own bone (62_items.js partGroups) ----
{
  let people = 0, models = 0, before = 0, after = 0;
  const calls = m => m.parts.filter(p => !p.gm).length;
  for (const id of Object.keys(W.Lib.byId)) {
    const it = W.Lib.get(id), m = it ? it.model : null; if (!m || !m.parts || m.parts.length < 2) continue;
    models++; before += m.parts.length; after += calls(m);
    for (const p of m.parts) if (p.g) p.g.forEach((q, k) => {
      let off = 0; if (m.u8) for (let v = q.q0 * 4; v < (q.q0 + q.no + q.nt) * 4; v++) if (m.u8[v * 16 + 12] >> 3 !== k) off++;
      ok(q.b === k && !off, `${id}: every vertex of part ${k} of a group is on bone ${k} (${off} off)`);
      if (k) ok(p.g[k - 1].q0 + p.g[k - 1].no === q.q0 && !p.g[k - 1].nt, `${id}: the parts of a group are one range`);
    });
    const shins = m.parts.filter(p => p.a && p.a.hy != null); if (!shins.length) continue; people++;
    ok(calls(m) === 1, `${id}: a person is one draw call, knees and all (${calls(m)} for ${m.parts.length} parts)`);
  }
  ok(people >= 4, `the people with knees are found among the items (${people})`);
  console.log(`  ${models} models with moving parts: ${before} parts drawn in ${after} calls`);
}

// ---- the people: thigh + shin, of the same column ----
const legsOf = b => {
  const size = [14, b.leg + b.body + b.head, b.hd + 3], m = new Model('ppl', { size, slots: PPL.slots }), hair = () => {};
  pplDraw(m, size, Object.assign({ hair, bz: 1 + Math.floor((b.hd - 5) / 2) }, b));
  return m.parts.filter(p => p.anim && p.anim.walk && p.anim.p[1] <= b.leg).map(p => p.anim);
};
for (const [k, B] of PPL.build.entries()) {
  const L = legsOf(B), th = L.filter(a => a.kn != null), sh = L.filter(a => a.hy != null), who = ['kid', 'teen', 'adult', 'tall'][k];
  ok(th.length === 2 && sh.length === 2, `${who}: two thighs and two shins (${th.length}, ${sh.length})`);
  for (const t of th) { const s = sh.find(q => q.p[0] === t.p[0] && q.p[2] === t.p[2]); ok(s && s.hy === t.p[1] && s.p[1] === t.kn && t.kn > 1 && t.kn < B.leg - 1, `${who}: the shin hangs from its own thigh at the knee (y ${t.kn} of ${B.leg})`); }
}

// ---- through the game's matrices: a world target, the shin's sole lands on it ----
{
  const B = PPL.build[2], L = legsOf(B), th = L.find(a => a.kn != null), sh = L.find(a => a.hy != null && a.p[0] === th.p[0]);
  const M = new Float32Array(16), s = .25, yaw = .7; M[0] = Math.cos(yaw) * s; M[2] = -Math.sin(yaw) * s; M[5] = s; M[8] = Math.sin(yaw) * s; M[10] = Math.cos(yaw) * s; M[12] = 10; M[13] = 3; M[14] = -4; M[15] = 1;
  const inst = { it: { model: { size: [14, 35, 12] } }, M, hip: B.leg, legs: 1, gait: 0, gf: Grip.fr, fk: 1 };
  const at = p => [M[0] * p[0] + M[4] * p[1] + M[8] * p[2] + M[12], M[1] * p[0] + M[5] * p[1] + M[9] * p[2] + M[13], M[2] * p[0] + M[6] * p[1] + M[10] * p[2] + M[14]];
  let worst = 0;
  for (const T of [[th.p[0] - 1, 2, th.p[2] + 3], [th.p[0] - 2, 4, th.p[2] + 1], [th.p[0] + 1, 1, th.p[2] - 2], [th.p[0] - 3, 6, th.p[2] + 4]]) {
    const w = at(T), e = at([T[0], T[1] + .5, T[2]]); inst.fw = [w, w];   // the tread; the middle of the sole half a voxel above it
    partState(sh, inst); const P = _PM, F = [sh.p[0], .5, sh.p[2]];
    const g = [P[0] * F[0] + P[4] * F[1] + P[8] * F[2] + P[12], P[1] * F[0] + P[5] * F[1] + P[9] * F[2] + P[13], P[2] * F[0] + P[6] * F[1] + P[10] * F[2] + P[14]];
    worst = Math.max(worst, Math.hypot(g[0] - e[0], g[1] - e[1], g[2] - e[2]) / s);
    // and the knee of the thigh part is where the shin starts
    partState(th, inst); const K = [th.p[0], th.kn, th.p[2]], k1 = [_PM[0] * K[0] + _PM[4] * K[1] + _PM[8] * K[2] + _PM[12], _PM[1] * K[0] + _PM[5] * K[1] + _PM[9] * K[2] + _PM[13], _PM[2] * K[0] + _PM[6] * K[1] + _PM[10] * K[2] + _PM[14]];
    partState(sh, inst); const k2 = [_PM[0] * K[0] + _PM[4] * K[1] + _PM[8] * K[2] + _PM[12], _PM[1] * K[0] + _PM[5] * K[1] + _PM[9] * K[2] + _PM[13], _PM[2] * K[0] + _PM[6] * K[1] + _PM[10] * K[2] + _PM[14]];
    ok(Math.hypot(k1[0] - k2[0], k1[1] - k2[1], k1[2] - k2[2]) < 1e-4, 'the thigh and the shin meet at the knee');
  }
  ok(worst < .01, `in the game's matrices the sole lands on a world target (worst ${worst.toFixed(4)} voxels)`);
  // a walk: the knee folds only while the leg swings forward, never backwards
  inst.fw = null; inst.legs = 0; inst.gait = 1; let fold = 0, back = 0;
  for (let t = 0; t < 1.1; t += .01) { const o = Legs.mode(th, inst, th.amp * Math.sin(2 * PI * t / th.period + (th.ph || 0)), t, 7, 6.5, [0, 0]); if (o[1] > .1) fold++; if (o[1] < 0) back++; }
  ok(fold > 20 && fold < 90 && !back, `walking, the knee folds in the swing (${fold} of 110 steps) and never backwards`);
}

// ---- every seat with foot points: within reach of the legs all round ----
const sets = (m, meta) => { const out = []; for (const p of m.parts) if (p.anim && p.anim.grip && p.anim.grip.f) out.push({ s: p.anim.grip, a: p.anim }); for (const s of meta.grip || []) if (s.f) out.push({ s, a: null }); return out; };
// the foot point: the tread + LEG_FOOT; on a turning part the pedal axle turns with it and the tread stays above it (pedals hang level)
const turn = (p, a, ang) => { if (!a || !a.crank) return [p[0], p[1] + .5, p[2]]; const c = Math.cos(ang), s = Math.sin(ang), y = p[1] - a.p[1], z = p[2] - a.p[2]; return [p[0], a.p[1] + c * y - s * z + (a.tread || 0) + .5, a.p[2] + s * y + c * z]; };
const FEET = ['bicycle', 'horse', 'unicorn', 'camel', 'dragon', 'motorcycle', 'quad', 'scooter', 'golf_cart'];
for (const id of FEET) {
  const def = itemDef(id), v = VEH[id], m = new Model(id, def.meta); def.fn(m); const S = sets(m, def.meta), Wd = def.meta.size[0];
  ok(S.length, `${id}: says where the feet go`);
  for (const { s, a } of S) {
    const st = v.seats[s.n || 0]; ok(st, `${id}: seat ${s.n || 0} exists`); if (!st) continue;
    const f = s.f.slice().sort((p, q) => p[0] - q[0]);
    for (const k of [1, 2, 3]) {
      const B = PPL.build[k], who = ['kid', 'teen', 'adult', 'tall'][k], kn = Math.max(2, Math.round(B.leg / 2)), L1 = B.leg - kn, L2 = kn - .5, size2 = B.hd + 3, bz = 1 + Math.floor((B.hd - 5) / 2);
      // the rider's hip and how far it rises (the rising trot, the two-point seat: the top of Legs.seat)
      let up = 0; if (v.ride === 'gait') for (let ph = 0; ph < 1; ph += .05) for (const sp of [5, 12, 20, 34]) up = Math.max(up, Legs.seat({ veh: v, sc: ph * v.per, ph: 0 }, sp, 0, {}).up);
      let dmin = 1e9, dmax = 0, kb = 0, kt = 0, yb = 1e9, yt = -1e9;
      for (let ang = 0; ang < 2 * PI; ang += a && a.crank ? PI / 24 : 99) for (const side of [0, 1]) {
        const F = turn(f[side], a, ang), H = [Wd / 2 + st[0] + (side ? 2 : -2), v.hip, st[1] + bz + 2.5 - size2 / 2];
        for (const u of up ? [0, up] : [0]) {
          const vv = [F[0] - H[0], F[1] - H[1] - u, F[2] - H[2]], d = Math.hypot(...vv); dmin = Math.min(dmin, d); dmax = Math.max(dmax, d);
          if (id === 'bicycle' && k === 2) { const o = Legs.reach(L1, L2, ...vv, [0, 0, 0]); if (vv[1] < yb) { yb = vv[1]; kb = o[2]; } if (vv[1] > yt) { yt = vv[1]; kt = o[2]; } }   // the bottom and the top of the stroke
        }
      }
      const tol = k === 1 && (id === 'bicycle' || v.ride === 'gait') ? 3 : .35;   // a teenager stretches to the bottom of a grown-up's bicycle and stirrups (the leg points straight at them)
      ok(dmax <= L1 + L2 + tol, `${id} seat ${s.n || 0}, ${who}: the feet reach (farthest ${dmax.toFixed(1)} of a ${L1 + L2} leg)`);
      ok(dmin >= .45 * (L1 + L2), `${id} seat ${s.n || 0}, ${who}: the foot points are not inside the body (${dmin.toFixed(1)} of ${L1 + L2})`);
      if (id === 'bicycle' && k === 2 && !s.n) {
        ok(kb > 25 * PI / 180 && kb < 45 * PI / 180, `bicycle, grown-up: the knee at the bottom of the stroke is bent ${deg(kb)} (25–45°, a fitted saddle)`);
        ok(kt < 116 * PI / 180, `bicycle, grown-up: the knee at the top is bent ${deg(kt)} (≤ ~115°)`);
      }
    }
  }
}

// ---- the cadence and freewheeling ----
{
  const V = VEH.bicycle, u = { veh: V }, rpm = sp => { const u = { veh: V }; let dist = 0; Legs.roll(u, 0, sp, 1 / 60); const p0 = (() => { for (let i = 0; i < 60; i++) { dist += sp / 60; Legs.roll(u, dist, sp, 1 / 60); } return u.crank; })(); for (let i = 0; i < 60; i++) { dist += sp / 60; Legs.roll(u, dist, sp, 1 / 60); } return (u.crank - p0) / (2 * PI) * 60; };
  const cr = rpm(18), top = rpm(26);
  ok(cr > 55 && cr < 95 && top > 80 && top < 115, `the cadence follows the speed: ${cr.toFixed(0)} rpm cruising (18 cells/s), ${top.toFixed(0)} at the top (26); riders pedal at 80–90`);
  // slowing down: the cranks stop turning forward and come level, then pedal again
  let dist = 0, sp = 20; for (let i = 0; i < 120; i++) { dist += sp / 60; Legs.roll(u, dist, sp, 1 / 60); }
  const p1 = u.crank; for (let i = 0; i < 120; i++) { sp = Math.max(4, sp - 6 / 60); dist += sp / 60; Legs.roll(u, dist, sp, 1 / 60); }
  const lv = Math.abs(((u.crank - PI / 2) % PI + PI) % PI); ok(u.crank - p1 < 4 && Math.min(lv, PI - lv) < .05, `braking, the rider stops pedalling and the cranks come level (${(u.crank - p1).toFixed(2)} rad on, ${deg(Math.min(lv, PI - lv))} from level)`);
  const p2 = u.crank; for (let i = 0; i < 60; i++) { dist += sp / 60; Legs.roll(u, dist, sp, 1 / 60); } ok(u.crank - p2 > 1, 'keeping the speed again, the pedals turn again');
}

// ---- the seat by the gait ----
{
  const V = VEH.horse, at = (sp, ph) => Legs.seat({ veh: V, sc: ph * V.per, ph: 0 }, sp, 0, {});
  const range = sp => { let lo = 1e9, hi = -1e9, ln = 0; for (let i = 0; i < 40; i++) { const s = at(sp, i / 40); lo = Math.min(lo, s.up); hi = Math.max(hi, s.up); ln += s.lean / 40; } return { lo, hi, ln }; };
  const w = range(4), t = range(16), g = range(33);
  ok(w.hi < .3 && w.ln < .12, `a walk is sat (rises ${w.hi.toFixed(2)} voxels, leans ${deg(w.ln)})`);
  ok(t.hi > 1.8 && t.lo < .1, `a trot is risen: from the saddle up ${t.hi.toFixed(1)} voxels and back down`);
  { let rises = 0, prev = at(16, 0).up, dir = 0; for (let i = 1; i <= 80; i++) { const u = at(16, i / 40).up, d = Math.sign(u - prev); if (d < 0 && dir > 0) rises++; if (d) dir = d; prev = u; } ok(rises === 2, `once per stride (${rises} rises in two strides)`); }
  ok(g.lo > 2 && g.ln > t.ln + .2 && t.ln > w.ln, `a gallop is ridden standing in the stirrups (${g.lo.toFixed(1)}+ voxels up) and leaning forward (${deg(g.ln)} vs ${deg(t.ln)} at a trot, ${deg(w.ln)} at a walk)`);
  ok(Legs.seat({ veh: VEH.bicycle }, 15, 0, {}).lean > .2 && !Legs.seat({ veh: VEH.car_bus || {} }, 15, 0, {}).lean, 'a cyclist leans to the bars; a bus driver sits upright');
}

console.log(`${n - bad}/${n} checks`);
assert(!bad, bad + ' checks failed');
console.log('✓ the legs of riders: knees, feet on the pedals and in the stirrups, cadence and gait');
