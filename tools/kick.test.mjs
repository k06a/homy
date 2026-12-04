// The kick push: node tools/kick.test.mjs
// A skateboard, a longboard, roller skates, skis, a snowboard and a kick scooter are all moved by a leg, and one law says how (Kick,
// src/game/78_glide.js): a foot is planted and stays on its spot of the ground while the board rolls on, the leg pushes for as long as it
// reaches (contact = min(0.45 s, reach / speed)) with a force that falls with the speed of the ground under the foot (the force–velocity
// curve of a muscle, Hill 1938), then swings back. Checked here without a browser, on the game's own functions:
//   · one push gives the impulse a·(1 − v/leg)·contact whatever the frame rate; the planted foot does not slip (its place along the board
//     runs back exactly as far as the board rolled on);
//   · the speed builds push by push: one push from standing gives a walking pace, it takes many to get near the top;
//   · the cadence rises with the speed and sits in what is measured on skateboarders on a treadmill at 8–14 km/h (Crockett & Jensen,
//     ISBS 2007: 30–75 foot strikes a minute, more with speed and with grade); with the stick half way the rider rolls longer between pushes;
//   · the top by pushing on smooth ground comes out of the law and is the top of the class (73_vcls.js): a skateboard about 4 m/s, as
//     street skaters push (Diewald et al. 2024: approach speeds 4.5 m/s), a longboard about a tenth faster with a stronger stance;
//   · let go, a longboard coasts at least half as far again as a skateboard; on a lawn its big wheels keep it going a third faster;
//   · a slope: every board is pushed up a gentle grade (4 %) and none up a steep one (13 %): from standing it rolls back, and a board
//     that came onto the hill fast is slowed to a stop; nobody pushes while rolling backwards;
//   · the body: for a teenager, a grown-up and a tall one the pushing leg reaches the ground through the whole contact with the hips
//     sunk on the standing knee (Kick.sq), and the foot on the deck is reached too; the rider of a sideways board turns to face ahead
//     for the push and back across the board to coast;
//   · a longboard turns wider than a skateboard and does not ollie as high.
import { game } from './gen/load.mjs';
const W = await game(), { Kick, Glide, GLIDE, KICK_VEH, KICK_TC, VCLS, TOWN_VEH, Legs, GLIDE_SOFT, MAT } = W;
let bad = 0, n = 0; const ok = (c, ...m) => { n++; if (!c) { bad++; console.log('✗', ...m); } return c; };
const G0 = 62, MS = 5;   // the gravity of the world (cells/s²); cells in a metre
const near = (a, b, e) => Math.abs(a - b) <= e;

// a ride on the flat or a grade (rise per run): the same sums as Glide.roll makes
const ride = (id, o = {}) => {
  const G = GLIDE[id], P = G.kick, s = Kick.make(), dt = o.dt || 1 / 120, T = o.T || 40, soft = o.soft || 1; let v = o.v0 || 0, x = 0, vmax = 0; const marks = [];
  for (let t = 0; t < T; t += dt) {
    const n0 = s.n, thr = typeof o.thr === 'function' ? o.thr(t, v) : o.thr == null ? 1 : o.thr;
    v += Kick.step(s, P, v, thr, dt); v -= Math.sign(v) * Math.min(Math.abs(v), Glide.loss(G, v, soft, 0) * dt); v -= G0 * (o.grade || 0) * dt;
    x += v * dt; vmax = Math.max(vmax, v); if (s.n !== n0) marks.push([t, v]);
    if (o.until && o.until(t, v, x)) break;
  }
  return { v, x, vmax, marks, n: s.n, s };
};

// ---- 1. one push: the impulse and the foot ----
for (const [id, P] of [...Object.entries(GLIDE).map(([k, g]) => [k, g.kick]), ...Object.entries(KICK_VEH)]) {
  ok(P && P.a > 0 && P.leg > 0 && P.reach > 0, id, 'has no kick descriptor');
  for (const v of [0, 4, 10, 18]) {
    if (v >= P.leg) continue;
    const want = P.a * (1 - v / P.leg) * Math.min(KICK_TC, P.reach / Math.max(v, 1e-3)), got = [];
    for (const dt of [1 / 240, 1 / 60, 1 / 20, 1 / 7]) {
      const s = Kick.make(); let dv = 0, slip = 0, z0 = null, d = 0;
      for (let i = 0; i < 400 && s.n < 1; i++) { const st = s.st, z = s.z; dv += Kick.step(s, P, v, 1, dt); if (st === 1 && s.st === 1) { if (z0 == null) { z0 = z; d = 0; } d += v * dt; slip = Math.max(slip, Math.abs(z0 - d - s.z)); } }
      got.push(dv); ok(slip < 1e-6, id, 'the planted foot slips', slip, 'at', v, 'dt', dt);
    }
    ok(got.every(g => near(g, want, want * 1e-6 + 1e-9)), id, 'one push at', v, 'gives', got.map(g => g.toFixed(4)).join(' '), 'by the frame rate; the law says', want.toFixed(4));
  }
  { const s = Kick.make(); let dv = 0; for (let i = 0; i < 200; i++) dv += Kick.step(s, P, -3, 1, 1 / 60); ok(dv === 0 && s.st === 0, id, 'pushes while rolling backwards'); }
  { const s = Kick.make(); let dv = 0; for (let i = 0; i < 200; i++) dv += Kick.step(s, P, P.leg + 1, 1, 1 / 60); ok(dv === 0, id, 'pushes though the ground runs faster than the foot'); }
  { const s = Kick.make(); let dv = 0; for (let i = 0; i < 200; i++) dv += Kick.step(s, P, 5, 0, 1 / 60); ok(dv === 0 && s.st === 0, id, 'pushes with the stick let go'); }
}

// ---- 2. the speed builds push by push; the cadence ----
for (const id of ['skateboard', 'longboard']) {
  const top = ride(id).v, r = ride(id, { T: 30 }), first = r.marks[0][1], k80 = r.marks.findIndex(m => m[1] >= top * .8) + 1;
  ok(first > .5 * MS && first < 1.6 * MS, id, 'one push from standing gives', (first / MS).toFixed(2), 'm/s (a walking pace is 0.5–1.6)');
  ok(k80 >= 5 && k80 <= 16, id, 'it takes', k80, 'pushes to 80 % of the top (5–16)');
  let mono = true; for (let i = 1; i < Math.min(k80, r.marks.length); i++) if (r.marks[i][1] <= r.marks[i - 1][1]) mono = false; ok(mono, id, 'the speed does not grow with every push on the way up');
  // the cadence at a held speed: pushes a minute over 30 s with the stick held where it keeps that speed
  const cad = kmh => { const v = kmh / 3.6 * MS, G = GLIDE[id], P = G.kick, s = Kick.make(); let k = 0; for (let t = 0; t < 30; t += 1 / 120) Kick.step(s, P, v, 1, 1 / 120); return s.n * 2; };
  const c8 = cad(8), c14 = cad(14);
  ok(c14 > c8, id, 'the cadence does not rise with the speed', c8, c14);
  ok(c8 >= 45 && c14 <= 95, id, 'pushing flat out the cadence is', c8, 'a minute at 8 km/h and', c14, 'at 14 (skateboarders: up to 75 on a treadmill, where nobody pushes flat out)');
  const half = ride(id, { thr: .5, T: 60 }), full = ride(id, { T: 60 });
  ok(half.n < full.n * .8 && half.n * 1 >= 30, id, 'with the stick half way it should push less often:', half.n, 'a minute against', full.n);
  ok(half.v > top * .55 && half.v < top * .95, id, 'with the stick half way it cruises at', half.v.toFixed(1), 'of', top.toFixed(1));
}

// ---- 3. the tops come out of the law and are the tops of the classes ----
const CLS = { skateboard: 'board', longboard: 'lboard', roller_skates: 'skates', ski_pair: 'ski', snowboard: 'sboard' }, TOP = {};
for (const id in CLS) { const t = TOP[id] = ride(id).v, c = VCLS[CLS[id]].top; ok(t > c * .93 && t < c * 1.05, id, 'pushing gets to', t.toFixed(1), 'the class top is', c); ok(ride(id, { T: 10 }).v > c * .85, id, 'after 10 s of pushing it is only at', ride(id, { T: 10 }).v.toFixed(1)); }
ok(TOP.skateboard / MS > 3.6 && TOP.skateboard / MS < 4.5, 'a skateboard is pushed to', (TOP.skateboard / MS).toFixed(2), 'm/s (3.6–4.5)');
ok(TOP.longboard > TOP.skateboard * 1.06 && TOP.longboard < TOP.skateboard * 1.35, 'a longboard should be pushed 6–35 % faster than a skateboard:', TOP.longboard.toFixed(1), TOP.skateboard.toFixed(1));

// ---- 4. coasting and rough ground ----
const coast = id => ride(id, { v0: 20, thr: 0, T: 120, until: (t, v) => v < 2 }).x;
ok(coast('longboard') > coast('skateboard') * 1.5, 'from 4 m/s a longboard coasts', (coast('longboard') / MS).toFixed(0), 'm, a skateboard', (coast('skateboard') / MS).toFixed(0), 'm: at least half as far again');
ok(coast('skateboard') / MS > 20 && coast('skateboard') / MS < 90, 'a skateboard let go at 4 m/s rolls', (coast('skateboard') / MS).toFixed(0), 'm (20–90)');
{ const w = { pm: { 7: MAT.grass, 8: MAT.concrete }, B: {} }, sS = Glide.soft(GLIDE.skateboard, w, 7), sL = Glide.soft(GLIDE.longboard, w, 7);
  ok(Glide.soft(GLIDE.skateboard, w, 8) === 1 && Glide.soft(GLIDE.longboard, w, 8) === 1, 'concrete is the smooth ground');
  ok(sS === GLIDE_SOFT[MAT.grass] && sL < sS * .7 && sL > 1.5, 'a lawn: the skateboard feels', sS, 'the longboard', sL);
  const gS = ride('skateboard', { soft: sS }).vmax, gL = ride('longboard', { soft: sL }).vmax;
  ok(gL > gS * 1.3 && gL < TOP.longboard * .85 && gS > 1 && gS < TOP.skateboard * .6, 'on a lawn a skateboard crawls at', gS.toFixed(1), 'a longboard rolls at', gL.toFixed(1)); }

// ---- 5. the slope ----
for (const id of ['skateboard', 'longboard', 'roller_skates']) {
  const up4 = ride(id, { grade: .04 }).v, up12 = ride(id, { grade: .13, T: 20 }), run12 = ride(id, { grade: .13, v0: TOP[id], T: 30, until: (t, v) => v < -2 });
  ok(up4 > 1.5 * MS, id, 'up a grade of 4 % it should still be pushed at a jogging pace:', (up4 / MS).toFixed(2), 'm/s');
  ok(up4 < TOP[id] * .75, id, 'a grade of 4 % should cost a good part of the speed', up4.toFixed(1), TOP[id].toFixed(1));
  ok(up12.vmax < 2 && up12.x < 0, id, 'from standing on a grade of 13 % it should not be pushed up: best', up12.vmax.toFixed(2), 'went', up12.x.toFixed(0));
  ok(run12.v < 0, id, 'coming fast onto a grade of 13 % the pushes should not hold it:', run12.v.toFixed(1));
  // the steepest grade it can be started on: between 5 % and 12 %
  let lim = 0; for (let g = .01; g < .2; g += .005) { const r = ride(id, { grade: g, T: 15 }); if (r.x > 5) lim = g; else break; }
  ok(lim >= .05 && lim <= .12, id, 'the steepest grade it starts on is', (lim * 100).toFixed(1), '% (5–12)');
}

// ---- 6. the body: the legs reach, the rider turns ----
const SIZES = [['teen', 14, 7], ['adult', 18, 9], ['tall', 20, 10]];   // hip height and knee height above the sole (voxels); a voxel of a person is a quarter of a cell
for (const id of ['skateboard', 'longboard', 'kick_scooter']) {
  const P = Kick.of({ id }), V = TOWN_VEH[id]; ok(V.ride === 'kick', id, 'has no rider style kick');
  ok(P.ft === 1, id, 'no foot to push with');
  for (const [who, hip] of SIZES) for (const v of [0, 6, 14, 20]) {
    const s = Kick.make(), o = {}, q = {}; let worst = 0, low = 1e9, seen = 0, fmax = 0;
    for (let i = 0; i < 2000 && s.n < 2; i++) {
      Kick.step(s, P, v, 1, 1 / 120); Kick.pose(s, P, o); q.hip = hip; Kick.sq(s, P, V, q); fmax = Math.max(fmax, s.f);
      ok(q.up <= -1.5 + 1e-9 && q.up >= -hip * .42 - 1e-9, id, 'the hips sink', q.up);
      if (s.st !== 1) continue; seen++;
      // the hip of the pushing leg over the ground (voxels): the deck, the leg, the squat; the foot from under it: o.z back, o.x out, o.y up (cells)
      const h = V.st + hip + q.up - o.y * 4, d = Math.hypot(h, o.z * 4), L = hip - 1;
      worst = Math.max(worst, d - L); low = Math.min(low, h);
    }
    ok(seen > 0, id, 'never planted the foot at', v);
    ok(worst < 2.6, id, who, 'at', v, ': the pushing leg is', worst.toFixed(1), 'voxels short of the ground (the toes make up to 2.5)');
    if (s.st === 0) ok(q.up === -1.5, id, 'coasting, the knees are only a little bent', q.up);
    ok(low > hip * .45, id, who, 'at', v, ': the hips come down to', low.toFixed(1), 'voxels over the ground');
    ok(fmax > .8, id, 'the body does not turn to the push', fmax);
  }
  // the stride on the ground is never longer than the leg reaches, and the foot is planted ahead of the hips and leaves behind them
  for (const v of [2, 8, 16, 22]) { const s = Kick.make(); let z0 = null, z1 = null; for (let i = 0; i < 2000 && s.n < 1; i++) { Kick.step(s, P, v, 1, 1 / 240); if (s.st === 1) { if (z0 == null) z0 = s.z; z1 = s.z; } }
    ok(z0 > 0 && z1 < 0 && z0 - z1 <= P.reach + 1e-6 && z0 - z1 > .3, id, 'the stride at', v, 'goes from', z0, 'to', z1, 'reach', P.reach); }
}
{ const c = { id: 'skateboard', veh: TOWN_VEH.skateboard }, P = Kick.of(c), s = c.kk = Kick.make(), GO = { sd: 2 };   // a goofy rider (the left foot pushes); a regular one is the mirror, see side.test.mjs
  ok(near(Kick.face(c, GO), Math.PI / 2, 1e-9), 'coasting, the rider of a skateboard stands across it', Kick.face(c, GO));
  for (let i = 0; i < 240; i++) Kick.step(s, P, 10, 1, 1 / 60); ok(Kick.face(c, GO) < .75 && Kick.face(c, GO) > .2, 'pushing, the rider faces ahead (a third of the way across at most):', Kick.face(c, GO).toFixed(2));
  for (let i = 0; i < 240; i++) Kick.step(s, P, 10, 0, 1 / 60); ok(Kick.face(c, GO) > 1.45, 'coasting again, the rider turns back across the board:', Kick.face(c, GO).toFixed(2));
  ok(Kick.face({ id: 'kick_scooter', veh: TOWN_VEH.kick_scooter, kk: s }) === 0 && Kick.face({ veh: TOWN_VEH.roller_skates }) === 0, 'who rides facing ahead does not turn');
  // the foot in the world: beside the deck on the side the rider faces (the board's left), on the ground, and it stays where it was planted
  const u = { id: 'skateboard', veh: TOWN_VEH.skateboard, x: 100, y: 20, z: 50, yaw: .7, kk: Kick.make() }, F = [[0, 0, 0], [0, 0, 0]], deck = () => { F[0][0] = u.x; F[0][1] = u.y + 1.25; F[0][2] = u.z; F[1][0] = u.x; F[1][1] = u.y + 1.25; F[1][2] = u.z; };
  let p0 = null, drift = 0, side = 0, low = 1e9; const v = 9, dt = 1 / 120;
  for (let i = 0; i < 600 && u.kk.n < 1; i++) { Kick.step(u.kk, P, v, 1, dt); u.x += Math.sin(u.yaw) * v * dt; u.z += Math.cos(u.yaw) * v * dt; deck(); Kick.feet(u, F, false);
    ok(F[0][0] === u.x && F[0][1] === u.y + 1.25, 'the standing foot left the deck');
    if (u.kk.st === 1) { if (!p0) p0 = [F[1][0], F[1][2]]; drift = Math.max(drift, Math.hypot(F[1][0] - p0[0], F[1][2] - p0[1])); low = Math.min(low, F[1][1] - u.y); side = (F[1][0] - u.x) * Math.cos(u.yaw) - (F[1][2] - u.z) * Math.sin(u.yaw); } }
  ok(p0 && drift < 1e-6, 'the planted foot moves over the ground by', drift);
  ok(near(low, 0, 1e-9), 'the planted foot is', low, 'over the ground');
  ok(near(side, P.out, 1e-6), 'the pushing foot is', side, 'cells to the left of the middle of the board, not', P.out);
  deck(); Kick.rest(u); Kick.feet(u, F, false); ok(F[1][1] === u.y + 1.25, 'at rest both feet are on the deck');
}

// ---- 7. a longboard against a skateboard: the wheelbase and the weight ----
{ const S = GLIDE.skateboard, L = GLIDE.longboard;
  ok(L.turn < S.turn * .75 && L.spin < S.spin * .6, 'a longboard should turn wider and barely kick-turn', L.turn, L.spin);
  ok(L.pop * L.pop / (2 * G0) < 1 && S.pop * S.pop / (2 * G0) > 2, 'an ollie: a skateboard over 2 cells, a longboard under 1:', (S.pop * S.pop / 2 / G0).toFixed(2), (L.pop * L.pop / 2 / G0).toFixed(2));
  ok(L.roll < S.roll * .7 && L.big < 1, 'big soft wheels roll easier', L.roll, S.roll);
  ok(TOWN_VEH.longboard && TOWN_VEH.longboard.side && TOWN_VEH.longboard.glide, 'the longboard is a board ridden sideways'); }

console.log(bad ? `❌ ${bad} of ${n} checks failed` : `✅ kick: ${n} checks`); process.exit(bad ? 1 : 0);
