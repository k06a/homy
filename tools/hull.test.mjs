// The one physics of hulls and of hovering bodies, with their agents (src/game/77_hull.js: Hull, Helm; src/game/78_hover.js: Hover):
//   node tools/hull.test.mjs
// No browser: the modules run in node on a flat sea (stubs for the world). Checks:
//  1. the oars: the rowing boat on Hull.phys keeps the pull, the drag, the turn and the astern speed it had (BOAT_ROW);
//  2. a ship of the sea lines (the real voyage of 77_ship.js: off the berth sideways, a turn on the spot, a curved lane with the speed-up
//     and the slow-down, a turn, onto the other berth) driven by the helm through the physics keeps to its timetable: never more than a few
//     cells off it, heading within degrees, and alongside the berth within a cell when the timetable says it is there;
//  3. the island ferry: across and back as the timetable asks, at the quay within a quarter of a cell (the deck meets the quay), never
//     through the quay face;
//  4. land stops a hull (it never passes onto a shore), a heavy hull shoves a light one aside and a light one cannot push a heavy one;
//  5. far away the helm puts the vessel exactly on its plan (Helm.keep), and it carries on from there through the physics without a jump;
//  6. the saucer: Hover.seek gets to a point and stops without overshooting, the thrust never beyond what the body has, the tilt from
//     the thrust; following the round of a visit (79_ufo.js) it stays within a few cells of the plan.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), src = f => fs.readFileSync(path.join(ROOT, 'src/game', f), 'utf8');
const bad = []; let n = 0; const ok = (c, t) => { n++; if (!c) { bad.push(t); console.log('✗ ' + t); } };

// ---- a flat sea: land where land(x, z) says, vessels as discs (Town.hitU) ----
const W = { land: () => false };
const env = {
  TAU: Math.PI * 2, WL0: 60, LG: 64, HOUR_S: 1080 / 14,
  clamp: (v, a, b) => v < a ? a : v > b ? b : v, lerp: (a, b, t) => a + (b - a) * t,
  sstep: (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); },
  _wrap: a => { a = (a + Math.PI) % (Math.PI * 2); return (a < 0 ? a + Math.PI * 2 : a) - Math.PI; },
  _turn: (a, b, k) => { let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; else if (d < -Math.PI) d += Math.PI * 2; return a + Math.min(k, Math.max(-k, d)); },
  Boat: { w: { T: { wl: 60, at(x, z) { return W.land(x, z) ? 70 : 40; } }, solid: () => false } },
  Fauna: { loaded: () => false },
  Town: { cars: [], ride: null, place() {}, hitU(u, x, y, z) { return Math.hypot(x - u.x, z - u.z) < u.len / 2; } },
  Sea: { on: false }, Walk: { p: { x: 1e6, z: 1e6 }, ride: null }, Render: { time: 0 },
  TOWN_EMO: {}, Wx: { clock: () => 0 },
};
const load = (code, names) => new Function(...Object.keys(env), code + `\nreturn { ${names} };`)(...Object.values(env));
const { Hull, Helm, HULL_R } = load(src('77_hull.js'), 'Hull, Helm, HULL_R');
const { Hover, HOVER_G } = load(src('78_hover.js'), 'Hover, HOVER_G');
Object.assign(env, { Hull, Helm, Hover });
const shipSrc = src('77_ship.js'), { Ships, SHIP_ACC, SHIP_HARB } = load(shipSrc.slice(0, shipSrc.indexOf('  // ---- the ships around the player ----')) + '};', 'Ships, SHIP_ACC, SHIP_HARB');
const BOAT_ROW = JSON.parse(src('77_ferry.js').match(/const BOAT_ROW = (\[[^\]]*\])/)[1].replace(/(^|[,[ ])\./g, '$10.'));
const near = () => { env.Walk.p.x = 0; env.Walk.p.z = 0; }, far = () => { env.Walk.p.x = 1e7; env.Walk.p.z = 1e7; };
const vessel = (o, H) => Object.assign({ x: 0, z: 0, yaw: 0, v: 0, vs: 0, r: 0, y: 0, len: H.len, wid: H.wid, units: [], H, veh: {}, crew: [] }, o);

// ---- 1. the oars ----
{
  const H = Hull.make({ len: 18, wid: 6, vmax: 9, row: BOAT_ROW, draft: .45, fb: 0 }), c = vessel({}, H); c.units = [c];
  for (let i = 0; i < 300; i++) Hull.phys(c, { thr: 1, tw: 0 }, 1 / 60, null);
  ok(Math.abs(c.v - BOAT_ROW[0] / BOAT_ROW[1]) < .05, `oars: full pull gives pull/drag = ${(BOAT_ROW[0] / BOAT_ROW[1]).toFixed(2)} cells/s (got ${c.v.toFixed(2)})`);
  for (let i = 0; i < 60; i++) Hull.phys(c, { thr: 0, tw: 1 }, 1 / 60, null);
  ok(Math.abs(c.r - BOAT_ROW[2]) < .02, `oars: one against the other turn it at ${BOAT_ROW[2]} rad/s (got ${c.r.toFixed(3)})`);
  for (let i = 0; i < 600; i++) Hull.phys(c, { thr: -1, tw: 0 }, 1 / 60, null);
  ok(Math.abs(c.v + BOAT_ROW[3]) < 1e-9, `oars: astern no faster than ${BOAT_ROW[3]} (got ${c.v.toFixed(2)})`);
  for (let i = 0; i < 600; i++) Hull.phys(c, { thr: 0, tw: 0 }, 1 / 60, null);
  ok(c.v === 0, 'oars: let go, the boat drifts to a stop');
}

// ---- 2. a ship on its voyage ----
const voyage = (len, beam, v, P0, P1) => {   // two berths bow out (yaw), the turning basins 300 cells out, a curved lane between them
  const berth = ([x, z, yaw]) => { const l = [Math.cos(yaw), -Math.sin(yaw)], f = [Math.sin(yaw), Math.cos(yaw)], ox = x + l[0] * (beam + 50), oz = z + l[1] * (beam + 50); return { x, z, yaw, ox, oz, sx: ox + f[0] * 300, sz: oz + f[1] * 300 }; };
  const A = berth(P0), B = berth(P1), P = Ships.path([A.sx, A.sz, A.sx + 1500, A.sz + 600, B.sx - 1600, B.sz - 300, B.sx, B.sz]);
  const legs = [{ k: 'dock', T: 30, b: A }, ...Ships.way(A, B, P, false, v, beam * .7 + 40), { k: 'dock', T: 60, b: B }, ...Ships.way(B, A, P, true, v, beam * .7 + 40)];   // a round trip, as a line sails it
  return { legs, T: legs.reduce((s, l) => s + l.T, 0), ph: 0, P };
};
const sail = (G, H, dt, from, to, cb) => {
  const c = vessel({}, H), ref = {}, plan = S => (t, q) => { const r = Ships.pose(G, 0, S + t, [0, 0, 0, 0, 0, 0]); q[0] = r[0]; q[1] = r[1]; q[2] = r[2]; return q; };
  c.units = [c]; env.Town.cars = [c]; Helm.keep(c, Helm.ref(plan(from), 0, ref));
  for (let S = from; S < to; S += dt) { Helm.ref(plan(S + dt), 0, ref); Hull.phys(c, Helm.follow(c, ref, null), dt, null); cb(c, ref, S + dt, Ships.pose(G, 0, S + dt, [0, 0, 0, 0, 0, 0])); }
  return c;
};
for (const [len, beam, v, name] of [[1500, 200, 60, 'a container ship 300 m'], [300, 60, 45, 'a fast catamaran 60 m'], [120, 30, 30, 'a tug 24 m']]) {
  const vm = v, H = Hull.make({ len, wid: beam, vmax: vm, acc: vm * vm / (2 * SHIP_ACC), draft: 20, turn: .22, rud: .14, side: 14 }), G = voyage(len, beam, vm, [0, 0, 0], [6000, 3000, Math.PI]);
  let e = 0, eDock = 0, eYaw = 0, eyDock = 0; near();
  for (const dt of [1 / 60, 1 / 20]) sail(G, H, dt, 0, G.T, (c, ref, S, o) => {
    const d = Math.hypot(c.x - o[0], c.z - o[1]), g = G.legs[o[4]]; e = Math.max(e, d); eYaw = Math.max(eYaw, Math.abs(env._wrap(c.yaw - o[2])));
    if (g.k === 'dock' && o[5] > 5) { eDock = Math.max(eDock, d); eyDock = Math.max(eyDock, Math.abs(env._wrap(c.yaw - o[2]))); }
  });
  console.log(`  ${name}: off the timetable at most ${e.toFixed(2)} cells, heading ${(eYaw * 57.3).toFixed(1)}°; at the berth ${eDock.toFixed(2)} cells, ${(eyDock * 57.3).toFixed(2)}°`);
  ok(e < 6 + len * .004, `${name}: the helm keeps it on the timetable (worst ${e.toFixed(1)} cells)`);
  ok(eYaw < .09, `${name}: heading within 5° of the plan (worst ${(eYaw * 57.3).toFixed(1)}°)`);
  ok(eDock < 1, `${name}: alongside the berth within a cell (worst ${eDock.toFixed(2)})`);
}

// ---- 3. the island ferry ----
{
  const D = 260, Tc = env.HOUR_S / 4, len = 48, H = Hull.make({ len, wid: 14, vmax: 1.5 * D / Tc, acc: 6 * D / (Tc * Tc), draft: 1, turn: .3, side: 6, both: 1 });
  // the timetable of 77_ferry.js: 15 min at the mainland, 15 across, 15 at the island, 15 back (an hour is HOUR_S seconds); faces at 0 and D + len
  const k = h => { const f = h % 1, ss = t => t * t * (3 - 2 * t); return f < .25 ? 0 : f < .5 ? ss(f * 4 - 1) : f < .75 ? 1 : 1 - ss(f * 4 - 3); }, X = h => len / 2 + .05 + D * k(h);
  const c = vessel({ x: X(0), yaw: Math.PI / 2 }, H), ref = {}, plan = h0 => (t, q) => { q[0] = X(h0 + t / env.HOUR_S); q[1] = 0; q[2] = Math.PI / 2; return q; };
  c.units = [c]; env.Town.cars = [c]; near();
  let e = 0, eq = 0, past = 0;
  for (let t = 0; t < 2 * env.HOUR_S; t += 1 / 30) {
    const h = (t + 1 / 30) / env.HOUR_S; Helm.ref(plan(h), 0, ref); Hull.phys(c, Helm.follow(c, ref, null), 1 / 30, null);
    const d = Math.abs(c.x - X(h)) + Math.abs(c.z); e = Math.max(e, d); const f = h % 1;
    if ((f > .26 && f < .49 || f > .76) === false && (f % .25) > .02) eq = Math.max(eq, d);
    past = Math.max(past, len / 2 - c.x, c.x + len / 2 - (D + len + .1));
  }
  console.log(`  the ferry: off the timetable at most ${e.toFixed(2)} cells, at the quays ${eq.toFixed(3)}; past a quay face ${Math.max(0, past).toFixed(3)}`);
  ok(e < 3, `ferry: keeps its timetable across (worst ${e.toFixed(2)} cells)`);
  ok(eq < .25, `ferry: at the quay within a quarter of a cell (worst ${eq.toFixed(3)})`);
  ok(past <= .05, `ferry: never into a quay face (${past.toFixed(3)})`);
}

// ---- 4. land and other hulls ----
{
  W.land = x => x > 300; near();
  const H = Hull.make({ len: 40, wid: 10, vmax: 20, acc: 2, draft: 2 }), c = vessel({ yaw: Math.PI / 2 }, H); c.units = [c]; env.Town.cars = [c];
  for (let i = 0; i < 60 * 60; i++) Hull.phys(c, { thr: 1 }, 1 / 60, null);
  ok(c.x + c.len * .46 <= 300, `land: the bow stops at the shore (bow at ${(c.x + c.len * .46).toFixed(1)}, shore at 300)`);
  W.land = () => false;
  const big = vessel({ x: 0, z: 0, yaw: Math.PI / 2 }, Hull.make({ len: 200, wid: 40, vmax: 20, acc: 2, draft: 10 })), small = vessel({ x: 140, z: 0, yaw: 0 }, Hull.make({ len: 18, wid: 6, vmax: 9, row: BOAT_ROW, draft: .45 }));
  big.units = [big]; small.units = [small]; env.Town.cars = [big, small];
  for (let i = 0; i < 60 * 20; i++) Hull.phys(big, { thr: 1 }, 1 / 60, null);
  ok(big.x > 150 && Math.hypot(small.x - big.x, small.z - big.z) >= big.len / 2 - 2, `a heavy hull shoves a rowing boat aside (ship at ${big.x.toFixed(0)}, boat ${small.x.toFixed(0)}, ${small.z.toFixed(0)})`);
  const big2 = vessel({ x: 0, z: 0, yaw: 0 }, Hull.make({ len: 200, wid: 40, vmax: 20, acc: 2, draft: 10 })), boat = vessel({ x: -120, z: 0, yaw: Math.PI / 2 }, Hull.make({ len: 18, wid: 6, vmax: 9, row: BOAT_ROW, draft: .45 }));
  big2.units = [big2]; boat.units = [boat]; env.Town.cars = [big2, boat];
  for (let i = 0; i < 60 * 20; i++) Hull.phys(boat, { thr: 1 }, 1 / 60, null);
  ok(big2.x === 0 && boat.x + 9 * .92 < big2.x - 100 + 1, `a rowing boat cannot push a ship (ship at ${big2.x}, boat bow at ${(boat.x + 8.3).toFixed(1)})`);
}

// ---- 5. far: exactly on the plan, then on through the physics without a jump ----
{
  const len = 300, vm = 45, H = Hull.make({ len, wid: 60, vmax: vm, acc: vm * vm / (2 * SHIP_ACC), draft: 10, turn: .22, rud: .14, side: 14 }), G = voyage(len, 60, vm, [0, 0, 0], [6000, 3000, Math.PI]);
  const c = vessel({}, H), ref = {}, plan = S => (t, q) => { const r = Ships.pose(G, 0, S + t, [0, 0, 0, 0, 0, 0]); q[0] = r[0]; q[1] = r[1]; q[2] = r[2]; return q; };
  c.units = [c]; env.Town.cars = [c]; far(); let off = 0, jump = 0, px = 0, pz = 0;
  for (let S = 0; S < G.T; S += .05) {
    if (S > G.T * .4) near(); Helm.ref(plan(S), 0, ref);
    if (Hull.near(c, env.Walk.p)) Hull.phys(c, Helm.follow(c, ref, null), .05, null); else { Helm.keep(c, ref); off = Math.max(off, Math.hypot(c.x - ref.x, c.z - ref.z)); }
    if (S > .05) jump = Math.max(jump, Math.hypot(c.x - px, c.z - pz) - vm * 1.5 * .05); px = c.x; pz = c.z;
  }
  ok(off === 0, 'far away a vessel lies exactly on its plan');
  ok(jump < .5, `from the plan into the physics without a jump (worst extra step ${jump.toFixed(3)} cells)`);
}

// ---- 6. the saucer ----
{
  const B = Hover.make({ aH: 80, aV: 160, kd: .5, vV: 300 }), s = { x: 0, y: 100, z: 0, vx: 0, vy: 0, vz: 0 };
  let over = 0, amax = 0, t = 0, d = 1e9;
  for (; t < 30 && !(d < .2 && Math.hypot(s.vx, s.vz) < .2); t += 1 / 60) { d = Hover.seek(s, B, 200, 100, 0, 30, 1 / 60, null); over = Math.max(over, s.x - 200); amax = Math.max(amax, Math.hypot(s.ax, s.az)); }
  ok(t < 12, `saucer: to a point 200 cells off at 30 cells/s and stopped in ${t.toFixed(1)} s`);
  ok(over < .5, `saucer: no overshoot (${over.toFixed(3)} cells)`);
  ok(amax <= B.aH + 1e-9, `saucer: never more thrust than it has (${amax.toFixed(1)} ≤ ${B.aH})`);
  s.ax = B.kd * 30; s.az = 0; s.ay = 0; const tl = Hover.tilt(s);
  ok(Math.abs(tl[1] + Math.atan2(15, HOVER_G)) < 1e-9 && tl[0] === 0, 'saucer: the disc leans into its thrust (flatness: atan(a / g))');
  // the round of a visit: in from the sky, hovers at three stops, the flights between them (smoothstep), out again
  const st = [[0, 0], [400, 150], [100, 500]], hv = [30, 30, 30], mv = [427 / 30, 522 / 30], IN = 14;
  const at = u => { if (u < IN) { const k = 1 - env.sstep(0, 1, u / IN); return [st[0][0] + .8 * k * 900, 100 + k * k * 520, st[0][1] + .6 * k * 900]; } u -= IN;
    for (let i = 0; i < 3; i++) { if (u < hv[i]) return [st[i][0], 100, st[i][1]]; u -= hv[i]; if (i < 2) { if (u < mv[i]) { const k = env.sstep(0, 1, u / mv[i]); return [env.lerp(st[i][0], st[i + 1][0], k), 100 + Math.sin(k * Math.PI) * 14, env.lerp(st[i][1], st[i + 1][1], k)]; } u -= mv[i]; } }
    return [st[2][0], 100, st[2][1]]; };
  const L = IN + 90 + mv[0] + mv[1], q0 = at(0), S = { x: q0[0], y: q0[1], z: q0[2], vx: 0, vy: 0, vz: 0 }; let e = 0, ey = 0;
  for (let u = 0; u < L; u += 1 / 30) { const a = at(u + 1 / 30), b = at(u + 1 / 30 + .2), r = { vx: (b[0] - a[0]) / .2, vy: (b[1] - a[1]) / .2, vz: (b[2] - a[2]) / .2 }; Hover.seek(S, B, a[0], a[1], a[2], u < IN ? 140 : 66, 1 / 30, r); if (u > IN) { e = Math.max(e, Math.hypot(S.x - a[0], S.z - a[2])); ey = Math.max(ey, Math.abs(S.y - a[1])); } }
  console.log(`  the saucer on its round: at most ${e.toFixed(2)} cells off sideways, ${ey.toFixed(2)} up or down`);
  ok(e < 4, `saucer: keeps to its round within 4 cells (worst ${e.toFixed(2)})`);
  ok(ey < 4, `saucer: keeps its height within 4 cells (worst ${ey.toFixed(2)})`);
}

console.log(bad.length ? `FAIL: ${bad.length} of ${n}` : `ok: ${n} checks`);
process.exit(bad.length ? 1 : 0);
