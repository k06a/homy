// ---------- what is ahead of a car that follows a line (taxi, police, works trucks) ----------
// Town.ahead(c, l, s, o): the highest speed (cells/s) at which car c, at s along line l (a Navi line), still stops in time before whatever is
// in its way, 0 when it must stop and wait. It looks along the line itself (not straight ahead), so a bend is seen the way the car will take it:
//   another car in the corridor of the car (its own width plus the other's), followed at that car's own speed when it goes the same way;
//   the player on foot; solid blocks across the way at body height (a wall, a fence, a fallen tree); and, with o.land, land that is not made
//   yet (a car with the player inside never outruns the world: it brakes before the first column that is still coming in and waits there).
//   Land is there once its blocks are made (Land.cols), meshed or not: the driver's stopping distance at speed reaches far past the exact
//   ring, where the far levels draw the land, and a known way is made ahead of the car as data (Land.road, RIDE in 32_land.js).
// o: { brk: braking (cells/s², the speed comes from v² = 2·brk·gap), land: check the land, off: a sideways shift of the way (+ right, cells),
//      cars: false — do not see the cars (one pushing its way), gap: cells more to keep from what stands, nome: do not stop for the player (they are where the car is going), skip: a car not to see (a trailer, the one being overtaken on purpose) }.
// Sets c.blk ('' | 'car' | 'me' | 'wall' (a person or an animal standing in the way too) | 'life' (one on the move) | 'land'), c.bo (the car in the way) and c.be (how far ahead of the front it is) for whoever wants to react (honk, go round, wait).
const AHEAD = { brk: 21, step: 2, min: 36, pad: 2.5, lat: .85, lv: [1, 2, 3, 5], core: .9, past: 12 };
// core: the part of the width that must stay free (a thin post, a lamp, must not slip between the points checked); past: the pace (cells/s) of the roll past a thing beside the way (Pilot.past); lv: body heights over the ground checked for blocks (DRIVE_STEP + 1 and up; 78_drive.js loads later)
Town.ahead = function (c, l, s, o = {}) { const w = Walk.w, v0 = w && w.veh; if (w) w.veh = 1; try { return Town.ahead1(c, l, s, o); } finally { if (w) w.veh = v0; } };   // a small mushroom in the way is no wall (Land.solid)
Town.ahead1 = function (c, l, s, o = {}) {
  const w = Walk.w, brk = o.brk || AHEAD.brk, off = o.off || 0, v = Math.max(c.v || 0, 0), hl = (c.len || 8) / 2, hw = (c.wid || 6) / 2;
  const look = Math.min(l.L - s, v * v / (2 * brk) + AHEAD.min + hl);
  c.blk = ''; c.bo = null; c.be = 0; if (!w || look <= hl) return 1e9;
  // the cars near enough to matter, once
  const near = [], R = look + 30;
  if (o.cars !== false) for (const q of Town.cars) if (q !== c && q !== o.skip && !q.hid && Math.abs(q.x - c.x) < R && Math.abs(q.z - c.z) < R) near.push(q);
  const p = Walk.p, me = p && !o.nome && !Walk.ride && Math.abs(p.x - c.x) < R && Math.abs(p.z - c.z) < R;
  const made = (x, z) => w.cols.has(ckey(Math.floor(x) >> 4, Math.floor(z) >> 4));   // blocks there to look at (never made here for a look)
  let lim = 1e9, gy = null;   // gy: the ground under the way so far (a step of up to DRIVE_STEP blocks is climbed, as the player's wheels do; higher is a wall), from that under the front (Pilot.foot)
  const hit = (e, vo, what, q) => { const g = Math.max(0, e - AHEAD.pad - (vo < .5 ? o.gap || 0 : 0)), u = Math.sqrt(2 * brk * g + vo * vo); if (u < lim) { lim = u; c.blk = what; c.bo = q || null; c.be = e; } };
  const N = Pilot.navi(l), W = off ? { L: N.L, at: t => { const q = N.at(t); return [q[0] + Math.cos(q[2]) * off, q[1] - Math.sin(q[2]) * off, q[2]]; } } : N;
  // the line runs too near something, but the body gets past it (the driver steers aside, Pilot.wall): no wall. Asked on the line the car is on
  // (not of a shift it only thinks of), near by: farther off there is time to brake, and the look of the driver does not reach there
  const own = Math.abs(off - (c.lo || 0)) < .01, by = e => own && e < AHEAD.min && Pilot.past(c, W, s, AHEAD.min + c.len, Math.max(AHEAD.past, v)) >= e + c.len;
  for (let e = 0; hl + e <= look; e += AHEAD.step) {
    const a = Navi.at(l, s + hl + e), nx = Math.cos(a.yaw), nz = -Math.sin(a.yaw), x = a.x + nx * off, z = a.z + nz * off;   // the front of the car then
    if (gy == null) gy = Pilot.foot(c, x, z, 1);
    if (o.land && !made(x, z)) { hit(e, 0, 'land'); break; }
    for (const q of near) {
      const dx = x - q.x, dz = z - q.z, sy = Math.sin(q.yaw || 0), cy = Math.cos(q.yaw || 0), al = dx * sy + dz * cy, lt = dx * cy - dz * sy;
      if (Math.abs(al) < (q.len || 8) / 2 + 1 && Math.abs(lt) < ((q.wid || 6) / 2 + hw) * AHEAD.lat) {
        const same = Math.cos((q.yaw || 0) - a.yaw); hit(e, same > .7 ? Math.max(0, (q.v || 0) * same) : 0, 'car', q);
      }
    }
    if (me && Math.hypot(x - p.x, z - p.z) < hw + 1.5 && Math.abs(p.y - c.y) < 12) hit(e, 0, 'me');
    // a wall across the way: the ground rises by more than DRIVE_STEP at once (under the middle of the car), or solid blocks at body height over it across the inner part of the car (leaves and petals are no wall: a car brushes through a bough; a railing or a kerb at the edge of a narrow bridge is not in the way: lane cars pass there too); only where blocks are made
    if (lim > 1e8 && made(x, z)) {
      const f = Ground.road(x, z, gy + 1);   // (looks from DRIVE_STEP + 1 up down: a bough or a lamp arm overhead is no ground)
      if (f - gy > DRIVE_STEP) { hit(e, 0, 'wall'); c.wbk = [Math.floor(x), f - 1, Math.floor(z), 'rise', gy]; }
      else {
        gy = f; const cw = AHEAD.core * hw, n = Math.max(1, Math.ceil(cw / .7));   // across: points under .7 apart; along: a cell apart (the step is 2: one more row between)
        wl: for (let de = 0; de < AHEAD.step; de++) {
          const b = de ? Navi.at(l, s + hl + e + de) : a, mx = Math.cos(b.yaw), mz = -Math.sin(b.yaw), bx = b.x + mx * off, bz = b.z + mz * off;
          for (let j = -n; j <= n; j++) { const X = Math.floor(bx + mx * cw * j / n), Z = Math.floor(bz + mz * cw * j / n); const h = made(X, Z) && AHEAD.lv.find(h => { const Y = Math.floor(gy + h), id = w.get(X, Y, Z); return w.solid(X, Y, Z) && !(id && CRASH_S[w.pm[id]] < .2); }); if (h) { if (by(e + de)) break wl; hit(e + de, 0, 'wall'); c.wbk = [X, Math.floor(gy + h), Z]; break wl; } }
        }
      }
    }
    if (lim < 1e8) break;   // the first thing in the way is the one that counts
  }
  // people and animals: let them go, pass only behind one that crosses (Pilot.life, 73_pilot.js), along the way as it is shifted now (going
  // round something). One who stands in the way is gone round as a wall is, after the same short wait: a person on the kerb or a cow on the
  // road does not hold a taxi for good. Nor does one walking along the road ahead (a lane with no sidewalk, a dog walker on the carriageway):
  // a driver does not crawl behind at a walking pace for the whole street, it passes them on the other side when that is free, as it goes
  // round one standing; only one crossing the way is waited for. (Pilot.life names who it waits for in c.wq; c.lq is the taxi's own pose of the frame, 79_taxi.js)
  const lv = Pilot.life(c, W, s, false, o.nome ? Walk.p : null);
  if (lv < lim) { const q = c.wq, vx = q ? q.vx || 0 : 0, vz = q ? q.vz || 0 : 0, a = q && N.at(s), still = !!q && (Math.hypot(vx, vz) < .3 || Math.abs(vx * Math.cos(a[2]) - vz * Math.sin(a[2])) < .35); lim = lv; c.blk = still ? 'wall' : 'life'; c.bo = null; c.be = q ? Math.max(0, Math.hypot(q.x - c.x, q.z - c.z) - hl) : 0; if (still) c.wbk = [Math.floor(q.x), Math.round(q.y), Math.floor(q.z), 'life']; }
  return lim;
};
