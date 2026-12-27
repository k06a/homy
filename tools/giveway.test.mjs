// Two drivers whose ways meet (src/game/74_town_meet.js; docs/ARCHITECTURE.md, "Two bodies never want one place"): node tools/giveway.test.mjs
// Cars on ways of plain geometry, the ground given out by the game (Town.giveWay) and the pedals of a plain driver (it stops before the limit).
//  1. bend    a narrow street with a sharp bend, a car from each end, each in its own lane: the bodies would touch in the bend. One
//             waits before it, both get through, and nothing ever overlaps;
//  2. cross   a crossroads of four streets, streams from all sides, straight on, left and right: no overlap, everybody leaves;
//  3. ring    four cars that come to the crossroads at one moment, each with another on its right: nobody waits for ever;
//  4. stuck   two that stand head to head in one another's way: one backs up and both leave;
//  5. twins   two cars put on one spot: one goes, the other follows;
//  6. order   the same pair asked in the other order gives the same car the way;
//  7. track   two that meet on a track of one lane (Town.passPlan): the place beside it that one of them pulls into is so far from the
//             other one that both get there: with a place not wide enough for both the other one needs its length to move over too;
//  8. across  one of two that meet on such a track stands across it: both of them keep to the meeting (the one that is to back up does so);
//  9. back    a car that rolls back along its way keeps its heading, whoever told it to back up (Town.placeRoute, not the pose of this file):
//             the rear axle leads as soon as it rolls back. Pushed back by the front one a car folds up and turns about;
//  10. aside  a car that has moved over and backs up to a place to pass comes back to the middle of the track as it goes: that is the ground
//             the place was tried from. It kept to the side, forty cells along a bank nobody had looked at, and stuck there for good.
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
  + '\nconst clamp = (v, a, b) => v < a ? a : v > b ? b : v, PILOT_CTL = {}, KICK_VEH = {}, Pilot = { arr: P => P }, Ent = { reg() {} };\n' + src('74_town_draw.js') 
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
const run = (cars, secs, feed) => {
  Town.cars = cars.slice(); const dt = 1 / 30; let hit = 0, t = 0, stand = 0; const st = new Map();
  for (; t < secs && (Town.cars.length || feed); t += dt) { Anim.t += dt; Town.giveWay(dt);
    if (feed && !feed(t)) feed = null;
    for (const c of Town.cars.slice()) {
      const R = c.route; let lim = 1e9; if (c.yw1 != null) lim = Math.max(0, c.yw1 - R.s);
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
const arms = [[-130, 0], [0, -130], [130, 0], [0, 130]], turn = (i, j) => { const P = lane([arms[i], [0, 0], arms[j]], 10), inn = []; for (let k = 0; k < P.n; k++) if (Math.hypot(P.x[k], P.z[k]) < 24) inn.push(k); P.jx = [[inn[0] - 14, inn[inn.length - 1] + 14]]; return P; };   // (the crossing: Urban.lane gives it, P.jx)
{ let k = 11; const rnd = () => (k = k * 16807 % 2147483647) / 2147483647; let n = 0, next = [0, 0, 0, 0];
  const feed = t => { for (let i = 0; i < 4; i++) if (t >= next[i] && t < 120) { const c = car(turn(i, (i + 1 + Math.floor(rnd() * 3)) % 4), 12, 14, rnd() < .15 ? 44 : 23); if (Town.cars.some(o => over(c, o, 30))) { next[i] = t + 1; continue; } Town.cars.push(c); n++; next[i] = t + 5 + rnd() * 9; } return t < 120; };
  const q = run([], 260, feed); ok(!q.left && q.hit === 0 && n > 24, `cross: ${n} cars from four sides, all through, no touch ` + JSON.stringify(q)); }
{ const q = run([0, 1, 2, 3].map(i => car(turn(i, (i + 2) % 4), 70)), 90); ok(!q.left && !q.hit, 'ring: four at one moment ' + JSON.stringify(q)); }
{ const A = way([[-60, 0], [60, 0]]), B = way([[60, 14], [20, 14], [0, 0], [-20, -14], [-60, -14]]), a = car(A, 45, 0), b = car(B, 50, 0); const q = run([a, b], 90); ok(!q.left, 'stuck: head to head, one backs up ' + JSON.stringify(q)); }
{ const P = () => way([[0, 0], [150, 0]]), q = run([car(P(), 20), car(P(), 20)], 60); ok(!q.left, 'twins: two on one spot part ' + JSON.stringify(q)); }
{ let n = 0; for (const off of [0, 3, 9]) { const first = rev => { seed = 100; const M = [[-120, 0], [0, 0], [0, 120]], a = car(lane(M, 6), 50 + off), b = car(lane(M.slice().reverse(), 6), 50); 
  Town.cars = rev ? [b, a] : [a, b]; Town.ywT = 0; Town.giveWay(0); return a.ywC ? 'b' : b.ywC ? 'a' : '-'; }; const p = first(0), q = first(1); if (p !== q || p === '-') n++; } ok(!n, 'order: the same car goes first whoever asks first'); }
{ let n = 0, bad = 0, wide = 0; const P = { n: 900 }; Kin.rmin = c => c.len * .9;
  for (const o of [9.3, 11.1, 13]) for (const len of [16, 27, 40]) for (let gap = 6; gap < 140; gap += 7) for (const v of [0, 12]) {
    const c = { len: 16, wid: 7, v: 0, route: { path: P, s: 300 } }, k = { len, wid: 11.5, v, route: { path: P, s: 500 } }, need = 11.1, E = {}, best = gap + (c.len + len) / 2;
    Town.placeFits = (x, P, sp, want, oMin) => x === c && o >= oMin - .01 ? o : null; c.lroom = 9.3;   // (only the one has a place to pull into, o wide)
    Town.passPlan(E, c, k, need, true, best, 5); if (!E.mode) continue; n++; const rest = need - E.o > .5 ? Town.loLen(k, need - E.o) : 0; if (rest) wide++;
    if (E.sp + Town.loLen(c, need) + c.len / 2 + rest + v * v / 24 > 300 + gap) bad++; }
  ok(n > 50 && wide > 10 && !bad, `track: the place to pass leaves room for both to get there: ${bad} of ${n} do not (${wide} where the other one moves over too)`); }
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
console.log(bad.length ? bad.length + ' FAILED' : 'ok'); process.exit(bad.length ? 1 : 0);
