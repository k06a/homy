// Two drivers whose ways meet (src/game/74_town_meet.js; docs/ARCHITECTURE.md, "Two bodies never want one place"): node tools/giveway.test.mjs
// Cars on ways of plain geometry, the ground given out by the game (Town.giveWay) and the pedals of a plain driver (it stops before the limit).
//  1. bend    a narrow street with a sharp bend, a car from each end, each in its own lane: the bodies would touch in the bend. One
//             waits before it, both get through, and nothing ever overlaps;
//  2. cross   a crossroads of four streets, streams from all sides, straight on, left and right: no overlap, everybody leaves,
//             and nobody waits beside a row that crosses his way for as long as the row lasts (72 s, 26 s now);
//  2a. acute   an acute corner, a stream each way: rows go round it by turns and hardly anybody has to back out;
//  2b. bends  a long corner of two bends, a stream each way: nobody follows the car ahead into it past the nose of one that waits there;
//  3. ring    four cars that come to the crossroads at one moment, each with another on its right: nobody waits for ever;
//  4. stuck   two that stand head to head in one another's way: one backs up and both leave;
//  4b. merge  two abreast in lanes that close up (beside an island), a queue behind each: neither can back up, and the one in front goes first;
//  4z. zip    two lanes that become one, a stream in each: they go in by turns, nobody stands while a row of the other lane passes;
//  4c. bay    a car that turns into a bay, somebody parked in the next one: it does not stand in the street until that one leaves;
//  5. twins   two cars put on one spot: one goes, the other follows;
//  6. order   the same pair asked in the other order gives the same car the way;
//  7. track   two that meet on a track of one lane (Town.passPlan): the place beside it that one of them pulls into is so far from the
//             other one that both get there: with a place not wide enough for both the other one needs its length to move over too;
//  8. across  one of two that meet on such a track stands across it: both of them keep to the meeting (the one that is to back up does so);
//  9. back    a car that rolls back along its way keeps its heading, whoever told it to back up (Town.placeRoute, not the pose of this file):
//             the rear axle leads as soon as it rolls back. Pushed back by the front one a car folds up and turns about;
//  10. aside  a car that has moved over and backs up to a place to pass comes back to the middle of the track as it goes: that is the ground
//             the place was tried from. It kept to the side, forty cells along a bank nobody had looked at, and stuck there for good;
//  11. near   of the two that meet on a track the one with a place at hand backs up, though the other one has a wider place two hundred
//             cells behind it (a pickup rolled back 470 cells along a track, before a quad that stood by the end of it);
//  12. long   and one that does have far to go gets there: the meeting is not called off on the way;
//  13. beside a place that is not wide enough for both is one only where the other one can move over as well (it was sent to a place next to the
//             mouth of a sunken lane, and the other one stood in the lane between its walls for half a minute, until the meeting was off);
//             and a place just as wide as is needed is a wide one, not a half one;
//  14. slope  nor is it on a climb, where one stands ten cells above the other (they lost one another at eight, and began anew each second).
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { VM_FAST } from './vmfast.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), src = f => fs.readFileSync(path.join(ROOT, 'src/game', f), 'utf8');
const ctx = vm.createContext({ console });
vm.runInContext(VM_FAST +
  'const Anim = { t: 0 }, Town = { cars: [], stood: k => !!(k.route && k.route.at) };\n' + src('73_kin.js') 
  + '\nKin.geo = c => ({ st: 1, wb: c.len * .6, af: c.len * .3, ar: -c.len * .3 });\n' + src('74_town_meet.js') 
  + '\nconst clamp = (v, a, b) => v < a ? a : v > b ? b : v, PILOT_CTL = {}, KICK_VEH = {}, Pilot = { arr: P => P, proj: (W, x, z, s) => { let b = s, m = 1e9; for (let i = Math.max(0, Math.round(s) - 160); i <= Math.min(W.L, s + 160); i++) { const q = W.at(i), d = Math.hypot(q[0] - x, q[1] - z); if (d < m) { m = d; b = i; } } return b; }, ' + /\n  level\(c, q, tol, far = LV_R\) \{[\s\S]*?\n  \},/.exec(src('73_pilot.js'))[0] + ' }, ROAD_UP = .3, LV_R = 176, LV_ST = 8, Walk = {}, Ent = { reg() {} };\n' + src('74_town_draw.js') 
  + '\nglobalThis.X = { Town, Anim, Kin, Pilot };', ctx);
const { Town, Anim, Kin, Pilot } = ctx.X;
const bad = [], ok = (c, s) => { console.log((c ? 'ok   ' : 'FAIL ') + s); if (!c) bad.push(s); };

// a way through points, its corners rounded with radius r, a sample a cell
const way = (pts, r = 8) => {
  const L = []; const add = (x, z) => L.push([x, z]);
  add(...pts[0]);
  for (let i = 1; i < pts.length - 1; i++) {
    const [a, b, c] = [pts[i - 1], pts[i], pts[i + 1]], u = [a[0] - b[0], a[1] - b[1]], v = [c[0] - b[0], c[1] - b[1]], lu = Math.hypot(...u), lv = Math.hypot(...v), t = Math.min(r, lu / 2, lv / 2);
    const p = [b[0] + u[0] / lu * t, b[1] + u[1] / lu * t], q = [b[0] + v[0] / lv * t, b[1] + v[1] / lv * t];
    for (let k = 0; k <= 12; k++) { const s = k / 12; add((1 - s) ** 2 * p[0] + 2 * s * (1 - s) * b[0] + s * s * q[0], (1 - s) ** 2 * p[1] + 2 * s * (1 - s) * b[1] + s * s * q[1]); }
  }
  add(...pts[pts.length - 1]);
  const X = [], Z = []; let left = 0;
  for (let i = 1; i < L.length; i++) { const d = Math.hypot(L[i][0] - L[i - 1][0], L[i][1] - L[i - 1][1]); let s = left; for (; s < d; s++) { X.push(L[i - 1][0] + (L[i][0] - L[i - 1][0]) * s / d); Z.push(L[i - 1][1] + (L[i][1] - L[i - 1][1]) * s / d); } left = s - d; }
  return { x: X, z: Z, n: X.length };
};
// (the front axle on the way, the rear one after it; backing up the rear one leads: Town.placeRoute)
const pose = (c, dt) => { const P = c.route.path, g = Kin.geo(c), rev = c.v < 0, e = Math.max(0, Math.min(P.n - 2.01, c.route.s + g.af - (rev ? g.wb : 0))), i = e | 0, t = e - i, dx = P.x[i + 1] - P.x[i], dz = P.z[i + 1] - P.z[i];
  const at = e => { const i = Math.max(0, Math.min(P.n - 2.01, e)) | 0; return [P.x[i], P.z[i]]; }, x = P.x[i] + dx * t, z = P.z[i] + dz * t, q = c.kt && !rev && !c.kt.rev ? Kin.wide(x, z, ...at(c.route.s + g.ar), c.kt.rx, c.kt.rz, Math.sin(c.yaw), Math.cos(c.yaw)) : [x, z];
  Kin.track(c, ...q, Math.atan2(dx, dz), rev, dt); };
let seed = 1;
const car = (P, s, v = 16, len = 23, wid = 12) => { const c = { seed: seed++, len, wid, head: 0, tail: 0, v, y: 0, route: { path: P, s } }; pose(c, 0); return c; };
const over = (a, b, pad = -.4) => {   // (the true bodies, a finger of play)
  const f = c => { const s = Math.sin(c.yaw), k = Math.cos(c.yaw), l = c.len / 2 + pad / 2, w = c.wid / 2 - .5 + Math.max(0, pad) / 2; return [[l, w], [l, -w], [-l, -w], [-l, w]].map(([p, q]) => [c.x + s * p + k * q, c.z + k * p - s * q]); }, A = f(a), B = f(b);
  for (const y of [a.yaw, a.yaw + Math.PI / 2, b.yaw, b.yaw + Math.PI / 2]) { const s = Math.sin(y), k = Math.cos(y), pa = A.map(p => p[0] * s + p[1] * k), pb = B.map(p => p[0] * s + p[1] * k); if (Math.max(...pa) <= Math.min(...pb) || Math.max(...pb) <= Math.min(...pa)) return false; }
  return true;
};
// the world: cars drive until they are off their ways; returns how long it took, the frames with an overlap and the longest stand
let rolled = 0;   // (how many were told to back up while they still drove on the ground they were given)
const run = (cars, secs, feed) => {
  Town.cars = cars.slice(); const dt = 1 / 30; let hit = 0, t = 0, stand = 0; const st = new Map();
  for (; t < secs && (Town.cars.length || feed); t += dt) { Anim.t += dt; { const u = Town.cars.map(c => c.ywU || 0); Town.giveWay(dt); Town.cars.forEach((c, i) => { if (c.ywU && !u[i] && c.v > 1) rolled++; }); }
    if (feed && !feed(t)) feed = null;
    for (const c of Town.cars.slice()) {
      const R = c.route; if (R.at) continue; let lim = 1e9;   // (parked)
      if (c.yw1 != null) lim = Math.max(0, c.yw1 - R.s);
      let vt = lim <= .05 ? 0 : Math.min(18, Math.sqrt(24 * lim)); if (c.ywZ) vt = Math.min(vt, 7); if (c.ywB) vt = -Math.min(4, Math.max(0, Town.roomBack(c) - 1.5) * 2);
      c.v += Math.max(-26 * dt, Math.min(8 * dt, vt - c.v)); if (vt === 0 && c.v < .4) c.v = 0; R.s = Math.max(0, R.s + c.v * dt); pose(c, dt);
      st.set(c, Math.abs(c.v) < .3 ? (st.get(c) || 0) + dt : 0); stand = Math.max(stand, st.get(c));
      if (R.s > R.path.n - 14) Town.cars.splice(Town.cars.indexOf(c), 1);
    }
    for (let i = 0; i < Town.cars.length; i++) for (let j = i + 1; j < Town.cars.length; j++) if (over(Town.cars[i], Town.cars[j])) { hit++; 
      if (process.env.WHY && hit === 1) for (const c of [Town.cars[i], Town.cars[j]]) console.log('  ', t.toFixed(1), c.seed, 'at', c.x.toFixed(1), c.z.toFixed(1), 'v', c.v.toFixed(1), 's', c.route.s.toFixed(0), 'len', c.len, 'by', c.ywC && c.ywC.seed,
        'given', c.ywG, 'of', c.ywN, 'crossings', c.ywX, 'in', c.ywI, 'waited', c.ywW, 'past', c.ywZ && c.ywZ.seed); }
  }
  return { t: +t.toFixed(1), hit, stand: +stand.toFixed(1), left: Town.cars.length };
};
const lane = (pts, r, o = 7) => way(pts.map((p, i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], d = q => { const l = Math.hypot(...q) || 1; return [q[0] / l, q[1] / l]; }, 
  u = d([p[0] - a[0], p[1] - a[1]]), v = d([b[0] - p[0], b[1] - p[1]]), f = i ? u : v, g = i < pts.length - 1 ? v : u, m = [-(f[1] + g[1]), f[0] + g[0]], l = f[0] * g[0] + f[1] * g[1] + 1; return [p[0] + m[0] / l * o, p[1] + m[1] / l * o]; }), r);

{ let w = { hit: 0, left: 0, stand: 0 }; for (const [r, a] of [[4, 1], [8, 1], [8, .6], [12, 1.4]]) for (const off of [0, 5, 12]) {
  const M = [[-120, 0], [0, 0], [120 * Math.cos(a * 1.57), 120 * Math.sin(a * 1.57)]], q = run([car(lane(M, r), 10 + off), car(lane(M.slice().reverse(), r), 10)], 60); w = { hit: w.hit + q.hit, left: w.left + q.left, stand: Math.max(w.stand, q.stand) }; }
  ok(!w.hit && !w.left && w.stand < 12, 'bend: one waits, both get through, no touch ' + JSON.stringify(w)); }
{ // an acute corner of a street, lanes as the towns lay them, a stream each way: the long ones sweep both lanes there, so one side passes at a time.
  // A driver that saw 120 cells of its way did not see who stood behind the corner, and one that followed a car asked for the ground that one was about to
  // leave: rows broke, half of the cars met in the corner and one of the two backed out (248 cars an hour, 66 of 120 rolled back; 376 and none now)
  const E = [[26.3, 11.5, 0, [-16.6, -48], [-12.7, -43.5], [-7.8, -40], [-2.5, -37.3], [2.3, -33.7], [6.2, -29.1], [8.9, -23.8], [10.4, -18], [10.5, -12], [9.3, -6.1], [6.9, -.7], [3.2, 4.1], [-1.4, 7.9], [-6.7, 10.6], [-12.5, 12.1], [-18.5, 12.2], [-24.5, 11.6], [-30.4, 12.2], [-36.1, 14.1], [-41.2, 17.2], [-45.3, 21.6], [-48.3, 26.7], [-51, 32.1], [-53.6, 37.5], [-56.3, 42.9], [-57.8, 48.7]],
    [24.3, 12, 0, [-18, -48.5], [-14.6, -43.6], [-10, -39.7], [-4.6, -37.1], [.9, -34.8], [5.6, -31.2], [9.3, -26.5], [11.8, -21], [12.7, -15.1], [12.2, -9.1], [10.2, -3.5], [6.8, 1.5], [2.3, 5.4], [-3, 8.1], [-8.8, 9.4], [-14.8, 9.2], [-20.8, 8.9], [-26.7, 10], [-32.2, 12.3], [-37.7, 14.9], [-42.5, 18.4], [-46.3, 23], [-49.1, 28.3], [-51.7, 33.7], [-54.4, 39], [-57, 44.5], [-58.4, 50.3]],
    [23.5, 11.5, 1, [-40.1, 63.6], [-41.9, 57.9], [-42.9, 52], [-42.5, 46], [-40.6, 40.3], [-37.4, 35.3], [-33.6, 30.6], [-29.1, 26.7], [-23.8, 24], [-18.3, 21.6], [-12.8, 19.2], [-7.3, 16.9], [-1.7, 14.5], [3.8, 12.1], [9.3, 9.8], [14.6, 7], [19, 3], [22.3, -2], [24.2, -7.7], [24.5, -13.7], [23.4, -19.6], [20.8, -24.9], [16.9, -29.5], [12, -33], [7.6, -37], [3.4, -41.3]]];
  const far = [[-128, -294], [0, 320]], ways = E.map(([len, wid, up, ...q]) => { const out = (p, e) => [p[0] + far[e][0], p[1] + far[e][1]], P = way([out(q[0], up), ...q, out(q[q.length - 1], 1 - up)], 1), i = []; for (let k = 0; k < P.n; k++) if (Math.hypot(P.x[k], P.z[k]) < 22) i.push(k); P.jx = [[i[0], i[i.length - 1]]]; return { len, wid, up, P }; });
  let k = 7; const rnd = () => (k = k * 16807 % 2147483647) / 2147483647, w = { t: 0, hit: 0, left: 0, stand: 0, back: 0 }, N = 5;
  for (let r = 0; r < N; r++) { const late = []; for (const up of [0, 1]) for (let i = 0; i < 12; i++) { const S = ways.filter(q => q.up === up); late.push([i * 4 + rnd() * 2, S[rnd() * S.length | 0]]); } late.sort((a, b) => a[0] - b[0]); const told = new Set();
    const q = run([], 400, t => { for (let i = 0; i < late.length; i++) if (late[i][0] <= t) { const o = late[i][1], c = car(o.P, 14, 12, o.len, o.wid); if (Town.cars.some(b => Math.hypot(b.x - c.x, b.z - c.z) < 70)) continue; Town.cars.push(c); late.splice(i--, 1); } for (const c of Town.cars) if (c.ywU) told.add(c); return late.length > 0 || Town.cars.length > 0; });
    w.t += q.t / N; w.hit += q.hit; w.left += q.left; w.stand = Math.max(w.stand, q.stand); w.back += told.size; }
  const rate = Math.round(24 * 3600 / w.t); w.t = Math.round(w.t); ok(!w.hit && !w.left && rate > 320 && w.stand < 45 && w.back < 12, `acute: ${rate} cars an hour round an acute corner, in rows, few back out ` + JSON.stringify(w)); }
{ // a long corner, two bends one after the other: who followed the car ahead into it went past the nose of one that waited there, and saw it when the one ahead was
  // gone; neither could leave, and one backed out of the whole corner (23 of 452 cars; 10 of 464 now)
  const mk = (...q) => way(q, 6), S = [[23, 12], [25, 12], [17, 10.5], [26, 11.5]], ways = [mk([-99, 174], [-94, 163], [-84, 155], [-59, 151], [-38, 141], [-9, 118], [7, 93], [11, 75], [8, 61], [-1, 52], [-11, 43], [-15, 31], [-13, 18], [-6, 10], [5, 7], [15, 6], [34, 4], [125, 10], [225, 20]),
    mk([275, 0], [175, -3], [101, -9], [68, -11], [40, -12], [21, -10], [5, -5], [-9, 2], [-21, 9], [-29, 17], [-33, 28], [-36, 36], [-44, 40], [-58, 39], [-90, 47], [-125, 68], [-155, 120], [-165, 200])];
  let k = 99; const rnd = () => (k = k * 16807 % 2147483647) / 2147483647, w = { n: 0, left: 0, stand: 0, back: 0 };
  for (let r = 0; r < 14; r++) { const next = [rnd() * 8, rnd() * 8], told = new Set(), q = run([], 400, t => { for (const i of [0, 1]) if (t >= next[i] && t < 120) { const b = S[rnd() * 4 | 0], c = car(ways[i], 14, 14, ...b); if (Town.cars.some(o => Math.hypot(o.x - c.x, o.z - c.z) < 60)) { next[i] = t + 1; continue; } Town.cars.push(c); w.n++; next[i] = t + 4 + rnd() * 6; }
    for (const c of Town.cars) if (c.ywU) told.add(c); return t < 120 || Town.cars.length > 0; }); w.left += q.left; w.stand = Math.max(w.stand, q.stand); w.back += told.size; }
  ok(!w.left && w.n > 420 && w.back < 17 && w.stand < 60, 'bends: nobody follows into a long corner past one that waits in it ' + JSON.stringify(w)); }
const arms = [[-130, 0], [0, -130], [130, 0], [0, 130]], turn = (i, j) => { const P = lane([arms[i], [0, 0], arms[j]], 10), inn = []; for (let k = 0; k < P.n; k++) if (Math.hypot(P.x[k], P.z[k]) < 24) inn.push(k); P.jx = [[inn[0] - 14, inn[inn.length - 1] + 14]]; return P; };   // (the crossing: Urban.lane gives it, P.jx)
{ // (five streams, for one says little: the longest wait of a stream is 15 to 80 s by chance, whatever the law)
  const w = { n: 0, hit: 0, left: 0, stand: [] }; for (let S = 1; S <= 5; S++) { let k = S * 7919; const rnd = () => (k = k * 16807 % 2147483647) / 2147483647; let next = [0, 0, 0, 0];
    const feed = t => { for (let i = 0; i < 4; i++) if (t >= next[i] && t < 120) { const c = car(turn(i, (i + 1 + Math.floor(rnd() * 3)) % 4), 12, 14, rnd() < .15 ? 44 : 23); if (Town.cars.some(o => over(c, o, 30))) { next[i] = t + 1; continue; } Town.cars.push(c); w.n++; next[i] = t + 5 + rnd() * 9; } return t < 120; };
    const q = run([], 260, feed); w.hit += q.hit > 0; w.left += q.left; w.stand.push(q.stand); }
  w.stand.sort((a, b) => a - b); ok(!w.left && w.hit === 0 && w.n > 140 && w.stand[2] < 45, `cross: ${w.n} cars from four sides, all through, no touch, nobody waits for a whole row ` + JSON.stringify(w)); }
{ const q = run([0, 1, 2, 3].map(i => car(turn(i, (i + 2) % 4), 70)), 90); ok(!q.left && !q.hit, 'ring: four at one moment ' + JSON.stringify(q)); }
{ // an acute corner: who turns right round it has to swing over the middle line, and the one that comes the other way has stopped with its nose a cell or
  // two inside that ground, another one some way behind it. It has only to roll back those cells; the one that comes round the corner had more room
  // behind it, was sent back for that, 55 cells, the whole crossing, at a walk with the other one at its nose, into a parked car at the end
  const w = { n: 0, left: 0, hit: 0, t: 0, back: 0, most: 0, over: 0 }, said = new Map(), F0 = Town.backFor; Town.backFor = function (k, c) { const n = F0.call(this, k, c); if (!said.has(k)) said.set(k, n); return n; }; for (const at of [118, 124, 130, 136]) for (const from of [90, 120, 150, 180]) for (const gap of [14, 24]) {
    const A = way([[-7, -160], [-7, -50], [10, -8], [-10, 6], [-50, -2], [-90, -7], [-260, -7]], 14), B = way([[-200, 7], [7, 7], [7, -160]], 12), a = car(A, from, 12), b = car(B, at, 0), k = car(B, at - 23 - gap, 0);
    if (over(a, b, 2)) continue; const L = [a, b, k], top = [0, 0, 0], back = [0, 0, 0], q = run(L, 90, () => { L.forEach((c, i) => { top[i] = Math.max(top[i], c.route.s); back[i] = Math.max(back[i], top[i] - c.route.s); }); return Town.cars.length > 0; });
    L.forEach((c, i) => { if (said.has(c)) w.over = Math.max(w.over, Math.round(back[i] - said.get(c))); }); w.n++; w.left += q.left; w.hit += q.hit; w.t += q.t; w.back += back[0] + back[1] + back[2]; w.most = Math.max(w.most, ...back); if (process.env.WHY) console.log(at, from, gap, back.map(Math.round).join(' '), JSON.stringify(q)); }
  Town.backFor = F0; w.t = +(w.t / w.n).toFixed(1); w.back = Math.round(w.back / w.n); w.most = Math.round(w.most);
  ok(w.n > 20 && !w.left && !w.hit && w.back < 60 && w.most < 75 && w.over < 16, 'corner: the one that has less to roll back does it, and no further than it reckoned ' + JSON.stringify(w)); }
{ // two crossings one behind the other: who was let into the first has no right to the second by that. It took it along, drove into the acute corner that
  // another one was already coming round, and both stood there nose to nose, with the first crossing shut behind them
  const w = { n: 0, left: 0, hit: 0, t: 0, back: 0, stand: 0 }; for (const from of [20, 30, 40, 50]) for (const at of [40, 55, 70, 85, 100]) {
    const A = way([[-7, -160], [-7, -50], [10, -8], [-4, 4], [-36, -7], [-260, -7]], 14), B = way([[-200, 7], [-20, 7], [2, -4], [14, -40], [7, -80], [7, -160]], 14); A.jx = [[50, 78], [118, 190]]; B.jx = [[90, 118], [172, 232]];
    const L = [car(A, from, 16), car(B, at, 16)], top = [0, 0], back = [0, 0], q = run(L, 90, () => { L.forEach((c, i) => { top[i] = Math.max(top[i], c.route.s); back[i] = Math.max(back[i], top[i] - c.route.s); }); return Town.cars.length > 0; });
    w.n++; w.left += q.left; w.hit += q.hit; w.t += q.t; w.back = Math.max(w.back, ...back); w.stand = Math.max(w.stand, q.stand); if (process.env.WHY) console.log(from, at, back.map(Math.round).join(' '), JSON.stringify(q)); }
  w.t = +(w.t / w.n).toFixed(1); w.back = Math.round(w.back);
  ok(!w.left && !w.hit && !w.back, 'chain: let into one crossing, not into the next: nobody has to back out ' + JSON.stringify(w)); }
{ // the same corner, both let into it before they saw one another: one stands with its nose in the crossing, one or two come through. It stays as it stands
  // until they are by. It crept on into the ground of the other one a cell at a time, that one stopped at its nose inside the crossing, and one of the two
  // had to roll back through all of it
  const w = { n: 0, left: 0, hit: 0, t: 0, back: 0, most: 0 }; for (const nb of [1, 2]) for (const from of [106, 112, 118, 124, 130]) for (const at of [100, 130, 150]) for (const len of [17, 23]) {
    const A = way([[-7, -160], [-7, -50], [10, -8], [-4, 4], [-36, -7], [-260, -7]], 14), B = way([[-200, 7], [-20, 7], [2, -4], [14, -40], [7, -80], [7, -160]], 14); A.jx = [[118, 190]]; B.jx = [[172, 232]];
    const L = [car(A, from, 0, len)], top = [], back = []; for (let i = 0; i < nb; i++) L.push(car(B, at - i * 66, 14, 23));
    L.forEach((c, i) => { c.ywI = 1; c.ywR = c.route; c.ywE = c.route.s + (i ? 30 : 0); c.yw1 = c.ywE - 1; });
    const q = run(L, 90, () => { L.forEach((c, i) => { top[i] = Math.max(top[i] || 0, c.route.s); back[i] = Math.max(back[i] || 0, top[i] - c.route.s); }); return Town.cars.length > 0; });
    const m = Math.max(...back); w.n++; w.left += q.left; w.hit += q.hit; w.t += q.t; w.back += m; w.most = Math.max(w.most, m); }
  w.t = +(w.t / w.n).toFixed(1); w.back = +(w.back / w.n).toFixed(1); w.most = Math.round(w.most);
  ok(!w.left && !w.hit && w.back < 5 && w.most < 25, 'edge: one stands in the crossing while the others go through, and does not creep under them ' + JSON.stringify(w)); }
{ const A = way([[-60, 0], [60, 0]]), B = way([[60, 14], [20, 14], [0, 0], [-20, -14], [-60, -14]]), a = car(A, 45, 0), b = car(B, 50, 0); const q = run([a, b], 90); ok(!q.left, 'stuck: head to head, one backs up ' + JSON.stringify(q)); }
{ // two lanes that close up beside an island (their middles 14 cells apart, then 8 to 0), a car abreast in each, a tight queue behind both
  const w = { hit: 0, left: 0, stand: 0, n: 0 }; for (const gap of [0, 4, 8]) for (const off of [0, 3, 6]) for (const len of [17, 23]) {
    const A = way([[-150, -7], [0, -7], [40, -gap / 2], [90, -gap / 2], [130, -7], [240, -7]], 20), B = way([[-150, 7], [0, 7], [40, gap / 2], [90, gap / 2], [130, 7], [240, 7]], 20), L = [];
    for (let i = 0; i < 3; i++) L.push(car(A, 178 - i * 26, 0, 23), car(B, 178 - off - i * 26, 0, len)); const q = run(L, 150); w.hit += q.hit; w.left += q.left; w.stand = Math.max(w.stand, q.stand); w.n++; }
  ok(!w.left && w.stand < 40 && !rolled, 'merge: abreast in two lanes that close up, queues behind: one goes first ' + JSON.stringify(w)); }
{ // two that stand abreast where the lanes close up, wherever in the wedge they came to rest: one of them goes, soon (a pickup and a small car at the
  // gate of a town: the nose of the small one was ahead, the pickup stood on the ground it wanted and was held for it)
  const w = { n: 0, left: 0, stand: 0, long: 0, at: '' }; for (const lens of [[13, 24], [24, 13], [17, 24], [17, 17]]) for (const at of [150, 162, 174, 186, 198]) for (const off of [-8, -4, 0, 4, 8]) {
    const A = way([[-150, -7], [0, -7], [50, 0], [240, 0]], 30), B = way([[-150, 7], [0, 7], [50, 0], [240, 0]], 30), a = car(A, at, 0, lens[0]), b = car(B, at + off, 0, lens[1]);
    if (Math.hypot(a.x - b.x, a.z - b.z) < 10.5 && Math.abs(a.x - b.x) < (lens[0] + lens[1]) / 2 + 1) continue;
    const q = run([a, b, car(A, at - 34, 0, 17), car(B, at - 34, 0, 17)], 60); w.n++; w.left += q.left ? 1 : 0; if (q.stand > 8) w.long++; if (q.stand > w.stand) { w.stand = q.stand; w.at = [lens, at, off].join(' '); } }
  ok(!w.left && w.long <= w.n * .1, 'wedge: abreast at rest anywhere in it, one goes ' + JSON.stringify(w)); }
{ // two lanes that become one for good, a steady stream in each: they go in by turns whatever numbers the drivers have (as a zip; who waits
  // longest is asked first). The ground was asked for in the order of the numbers alone, and a car stood 70 s at the way in while five of the other lane passed
  const w = { left: 0, hit: 0, stand: 0, row: 0 }; for (const lo of [0, 1]) for (const gap of [40, 56, 72]) {
    const A = way([[-260, -7], [0, -7], [50, 0], [220, 0]], 30), B = way([[-260, 7], [0, 7], [50, 0], [220, 0]], 30), n = [0, 0], next = [0, 1.5], out = [], L = new Map();
    const feed = t => { for (const i of [0, 1]) if (n[i] < 9 && t >= next[i]) { const c = car(i ? B : A, 10, 14); c.seed = (i === lo ? 1000 : 5000) + n[i]; if (Town.cars.some(o => L.get(o) === i && o.route.s < 60)) continue; Town.cars.push(c); L.set(c, i); n[i]++; next[i] = t + gap / 16; }
      for (const c of Town.cars) if (!out.includes(c) && c.route.s > 330) out.push(c); return n[0] + n[1] < 18 || out.length < 18; };
    const q = run([], 240, feed); let row = 0, k = 0; out.slice(0, 14).forEach((c, i) => { k = i && L.get(c) === L.get(out[i - 1]) ? k + 1 : 1; row = Math.max(row, k); }); w.left += q.left; w.hit += q.hit; w.stand = Math.max(w.stand, q.stand); w.row = Math.max(w.row, row); if (process.env.WHY) console.log(lo, gap, JSON.stringify(q), out.map(c => L.get(c)).join('')); }
  ok(!w.left && !w.hit && w.row <= 2 && w.stand < 6, 'zip: two lanes that become one go in by turns ' + JSON.stringify(w)); }
{ // a bay beside the street (the bays 14 cells apart), somebody parked for good in the next one: the nose of the car that turns in brushes it
  const w = { left: 0, stand: 0 }; for (const [r, at] of [[6, 12], [10, 12], [14, 12], [10, 10]]) {
    const P = way([[-140, 0], [0, 0], [0, 48]], r), N = car(way([[-at, 0], [-at, 60]]), 34, 0), L = [car(P, 96, 0), car(way([[-140, 0], [200, 0]]), 66, 0), car(way([[-140, 0], [200, 0]]), 38, 0)];
    N.route.at = 1; N.route.visit = {}; const q = run([N, ...L], 90); w.left += q.left - 1; w.stand = Math.max(w.stand, ...L.map(c => c.ywW || 0)); }
  ok(!w.left && w.stand < 40, 'bay: nobody waits for one that is parked for good ' + JSON.stringify(w)); }
{ const P = () => way([[0, 0], [150, 0]]), q = run([car(P(), 20), car(P(), 20)], 60); ok(!q.left, 'twins: two on one spot part ' + JSON.stringify(q)); }
{ let n = 0; for (const off of [0, 3, 9]) { const first = rev => { seed = 100; const M = [[-120, 0], [0, 0], [0, 120]], a = car(lane(M, 6), 50 + off), b = car(lane(M.slice().reverse(), 6), 50); 
  Town.cars = rev ? [b, a] : [a, b]; Town.ywT = 0; Town.giveWay(0); return a.ywC ? 'b' : b.ywC ? 'a' : '-'; }; const p = first(0), q = first(1); if (p !== q || p === '-') n++; } ok(!n, 'order: the same car goes first whoever asks first'); }
const PF = Town.placeFits; Town._wayFree = () => true;
{ let n = 0, bad = 0, wide = 0; const P = { n: 900, at: s => [s, 0, Math.PI / 2] }; Kin.rmin = c => c.len * .9;
  for (const o of [9.3, 11.1, 13]) for (const len of [16, 27, 40]) for (let gap = 6; gap < 140; gap += 7) for (const v of [0, 12]) {
    const c = { len: 16, wid: 7, v: 0, route: { path: P, s: 300 } }, k = { len, wid: 11.5, v, route: { path: P, s: 500 } }, need = 11.1, E = {}, best = gap + (c.len + len) / 2;
    Town.placeFits = (x, P, sp, want, oMin) => x === c && o >= oMin - .01 ? o : null; c.lroom = 9.3;   // (only the one has a place to pull into, o wide)
    Town.passPlan(E, c, k, need, true, best, 5); if (!E.mode) continue; n++; const rest = need - E.o > .5 ? Town.loLen(k, need - E.o) : 0; if (rest) wide++;
    if (E.sp + Town.loLen(c, need) + c.len / 2 + rest + v * v / 24 > 300 + gap) bad++; }
  ok(n > 50 && wide > 10 && !bad, `track: the place to pass leaves room for both to get there: ${bad} of ${n} do not (${wide} where the other one moves over too)`); }
{ let bad = []; const P = { n: 900, at: s => [s, 0, Math.PI / 2] }; for (const far of [60, 120, 200]) for (const at of [6, 15, 30]) for (const swap of [0, 1]) {
    const c = { id: 'c', len: 27, wid: 12, v: 0, route: { path: P, s: 500 } }, k = { id: 'k', len: 11, wid: 4, v: 0, route: { path: P, s: 300 } }, need = 9.5, E = {}, best = 40; c.lroom = 6; k.lroom = 6;
    Town.placeFits = (x, P, sp, want, oMin) => x === c ? sp <= 500 - far ? want : null : sp <= 300 - at && oMin <= 6 ? 6 : null;   // (the one: wide, far behind; the other: a half place close behind)
    if (swap) Town.passPlan(E, k, c, need, true, best, 6); else Town.passPlan(E, c, k, need, true, best, 6);
    if (!E.mode || E.pl !== k) bad.push(`${far} against ${at}: ${E.mode ? E.pl.id : 'nobody'}`); }
  ok(!bad.length, 'near: the one with a place at hand backs up ' + bad.join('; ')); }
{ const bad = [], W = d => ({ n: 900, at: s => [d > 0 ? s : 899 - s, 0, d * Math.PI / 2] }), A = W(1), B = W(-1), need = 10;
  for (const len of [11, 24]) for (const wall of [200, 230, 260]) {   // (walls close to the track beyond x = wall: there nobody can move over)
    const c = { len: 24, wid: 12, v: 0, route: { path: A, s: 250 }, lroom: 6 }, k = { len, wid: 10, v: 0, route: { path: B, s: 899 - 320 }, lroom: 6 }, E = {};
    Town._wayFree = (x, X, Z) => X + x.len / 2 < wall || Math.abs(Z) < .1; Town.placeFits = (x, P, sp, want, oMin) => x === c && sp + 60 < wall ? Math.min(sp < 60 ? want : 6, want) >= oMin ? sp < 60 ? want : 6 : null : null;
    Town.passPlan(E, c, k, need, true, 70, 6); if (!E.mode) { bad.push(`${len}, wall ${wall}: no place`); continue; }
    const rest = E.sp + Town.loLen(c, E.o) + c.len * .6; if (E.o < need - .5 && rest + c.len / 2 + len + Town.loLen(k, need - E.o) * .5 > wall) bad.push(`${len}, wall ${wall}: stands at ${rest.toFixed(0)}`); }
  Town.placeFits = PF; const tried = []; Town._wayFree = () => { tried.push(1); return true; };
  const o = Town.placeFits({ len: 24, wid: 12 }, A, 100, 15, 6.5, 13), F = Town._wayFree; let e = 0; Town._wayFree = (x, X, Z) => Math.abs(Z) < 15.1; e = Town.placeFits({ len: 24, wid: 12 }, A, 100, 15, 6.5, 13);
  if (o !== 15 || e !== 13) bad.push(`a place 13 wide taken for one of ${e}`);
  ok(!bad.length, 'beside: a half place only where the other one can move over ' + bad.join('; ')); }
{ const W = (z0, d) => ({ n: 900, one: true, L: 899, at: s => [d * s + (d < 0 ? 899 : 0), z0, d * Math.PI / 2] }), A = W(0, 1), B = W(0, -1), out = [];
  Pilot.near = () => true; Town.passRoom = () => 5; Town.backLen = () => 20; Town.placeFits = (x, P, sp, want, oMin) => x.seed === 2 && sp < 320 ? want : null; Town._wayFree = () => true;
  for (const yaw of [1.65, 2.4, 3.02, .1]) { const mk = (seed, path, s, y, wid, len) => ({ seed, len, wid, v: 0, y: 0, yaw: y, mode: 'route', kt: { rx: 0, rz: 0 }, route: { path, s }, x: path.at(s)[0], z: 0 });
    const a = mk(1, A, 530, yaw, 10.5, 12.8), b = mk(2, B, 345, -1.57, 3.3, 11); Town.cars = [a, b]; let back = 0;   // (24 cells between them)
    for (let i = 0; i < 120; i++) { Town.pass(a, A, a.route.s, .05); Town.pass(b, B, b.route.s, .05); if (b.pyb === 1) back++; }
    if (back < 60 || a.enc !== b.enc || !a.enc) out.push(yaw + ': backs up in ' + back + ' of 120 steps'); }
  ok(!out.length, 'across: both keep to the meeting whichever way one of them stands ' + out.join('; ')); }
{ const wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), P = way([[0, 0], [150, 0], [290, 45], [420, 20]], 60); let w = 0, off = 0; Kin.wheels = () => {}; Kin.hands = () => 0; Town.hAt = () => 0;
  for (const len of [14, 24, 40]) for (const why of [{ pyb: 1 }, { pyb: 2 }, { ywB: 1 }, {}]) for (const dy of [0, .15]) {
    const c = { len, wid: 10, v: 6, y: 0, off: 0, dist: 0, gait: 0, veh: {}, inst: {}, route: { path: P, s: 300 } }; c.units = [c]; Town.placeRoute(c, 0); let k = 0;
    for (; k < 90; k++) { c.route.s += c.v / 30; Town.placeRoute(c, 1 / 30); }
    c.yaw += dy; Kin.sync(c, false); Object.assign(c, why);   // (it stands a little askew, as after a move the physics made)
    for (; c.route.s > 40; k++) { c.v = Math.max(-5, c.v - .3); c.route.s += c.v / 30; Town.placeRoute(c, 1 / 30); const j = Math.max(0, Math.min(P.n - 2, Math.round(c.route.s))); w = Math.max(w, Math.abs(wrap(c.yaw - Math.atan2(P.x[j + 1] - P.x[j], P.z[j + 1] - P.z[j])))); off = Math.max(off, Math.hypot(c.x - P.x[j], c.z - P.z[j])); } }
  ok(w < .6 && off < 4, `back: a car rolling back keeps its heading (at most ${w.toFixed(2)} off its way) and its way (${off.toFixed(1)} cells)`); }
{ const P = way([[0, 0], [500, 0]], 60), C0 = Town.behind, far = []; P.one = true; Town.placeFits = () => 6; Pilot.arr = P => ({ L: P.n - 1, at: s => { const i = Math.max(0, Math.min(P.n - 1, Math.round(s))); return [P.x[i], P.z[i], Math.PI / 2]; } });
  for (const e of [4, 6.6]) for (const phy of [0, 1]) {
    const c = { seed: 1, len: 18, wid: 9, v: 0, y: 0, yaw: Math.PI / 2, off: 0, dist: 0, gait: 0, veh: {}, inst: {}, mode: 'route', kt: null, route: { path: P, s: 300 } }, k = { seed: 2, len: 11, wid: 4, v: 0, y: 0, yaw: -Math.PI / 2, mode: 'route', x: 340, z: 0, units: [], route: { path: P, s: 200 } };
    c.units = [c]; c.x = 300; c.z = e; c.lo = e; c.loE = e; c.loS = 280; c.loL = 20; k.enc = c.enc = { cars: [c, k], mode: 1, pl: c, sp: 240, o: 6, back: true, over: false, t: 0 }; Town.cars = [c, k]; Kin.sync(c, false);
    for (let i = 0; i < 400 && c.enc && c.enc.back; i++) { Town.pass(c, P, c.route.s, 1 / 30); if (!c.pyb) break; c.v = -5; c.route.s += c.v / 30; if (phy) { const q = Town.loWay(c, P).at(c.route.s); c.x = q[0]; c.z = q[1]; c.yaw = q[2]; } else Town.placeRoute(c, 1 / 30); }
    const z = Math.abs(c.z); if (z > 1.5) far.push(`${e} aside, ${phy ? 'by its line' : 'on rails'}: ${z.toFixed(1)}`); }
  ok(!far.length, 'aside: a car that backs up to a place to pass comes back to the middle of the track ' + far.join('; ')); }
{ for (const up of [0, .17]) { const P = way([[0, 0], [600, 0]], 60), B = way([[600, 0], [0, 0]], 60), out = []; P.one = B.one = true; P.rd = B.rd = {}; Town.hAt = (x, z, P) => x * up; Town.placeFits = () => null; Pilot.arr = P => ({ L: P.n - 1, at: s => { const i = Math.max(0, Math.min(P.n - 2, Math.round(s))); return [P.x[i], P.z[i], Math.atan2(P.x[i + 1] - P.x[i], P.z[i + 1] - P.z[i])]; } });
  for (const far of [60, 150, 215]) {
    const mk = (seed, path, s, len, wid) => { const q = Pilot.arr(path).at(s), c = { seed, len, wid, v: 0, y: 0, x: q[0], z: q[1], yaw: q[2], off: 0, dist: 0, gait: 0, veh: {}, inst: {}, mode: 'route', kt: null, route: { path, s } }; c.units = [c]; Kin.sync(c, false); return c; };
    const c = mk(1, P, 400, 24, 10), k = mk(2, B, P.n - 1 - 440, 11, 4); Town.placeFits = (x, P, sp, want, oMin) => x === c && sp <= 400 - far ? want : null; c.lroom = k.lroom = 3; Town.cars = [c, k];
    let t = 0, n = 0, E = null; for (; t < 90; t += 1 / 30) { Town.pass(c, P, c.route.s, 1 / 30); Town.pass(k, B, k.route.s, 1 / 30); const e = c.enc; for (const x of [c, k]) x.y = x.x * up; if (e && e.mode && e !== E) { E = e; n++; } if (E && E.mode && E.pl === c && !E.back) break; c.v = c.pyb ? -5 : 0; k.v = Math.min(5, Math.max(0, k.phold - 1)); for (const x of [c, k]) { x.route.s += x.v / 30; Town.placeRoute(x, 1 / 30); } }
    if (t > far / 5 + 12 || c.route.s < 400 - far - 6 || n !== 1) out.push(`${far} back: ${t < 90 ? 'after ' + t.toFixed(0) + ' s at ' : 'never there, at '}${(400 - c.route.s).toFixed(0)}, ${n} meetings`); }
  ok(!out.length, (up ? 'slope: up a climb ' : 'long: ') + 'one that backs up far gets to the place it was sent to ' + out.join('; ')); } }
// …and a speed that is not a number spoils no ground: the step of its car mends it later in the same frame (Town.place), the ground is given out before
// (pose.test found ywA0, ywG, ywE and yw1 made of it, when the car it broke was one that yields)
{ const P = way([[0, 0], [600, 0]]), Q = way([[300, -300], [300, 300]]), a = car(P, 200, NaN), b = car(Q, 220, 12); Town.cars = [a, b]; Town.ywT = 0; Town.giveWay(1 / 30);
  const nan = [a, b].flatMap(c => Object.keys(c).filter(k => typeof c[k] === 'number' && k !== 'v' && c[k] !== c[k]));
  ok(!nan.length && a.ywP, 'a speed that is not a number goes into the ground given out: ' + nan.join(', ')); }
console.log(bad.length ? bad.length + ' FAILED' : 'ok'); process.exit(bad.length ? 1 : 0);
