// ---------- what is ahead of a car that follows a line (taxi, police, works trucks) ----------
// Town.ahead(c, l, s, o): the highest speed (cells/s) at which car c, at s along line l (a Navi line), still stops in time before whatever is
// in its way, 0 when it must stop and wait. It looks along the line itself (not straight ahead), so a bend is seen the way the car will take it:
//   another car in the corridor of the car (its own width plus the other's), followed at that car's own speed when it goes the same way;
//   the player on foot; solid blocks across the way at body height (a wall, a fence, a fallen tree); and, with o.land, land that is not made
//   yet (a car with the player inside never outruns the world: it brakes before the first column that is still coming in and waits there).
// o: { brk: braking (cells/s², the speed comes from v² = 2·brk·gap), land: check the land, off: a sideways shift of the way (+ right, cells),
//      cars: false — do not see the cars (one pushing its way), gap: cells more to keep from what stands, nome: do not stop for the player (they are where the car is going), skip: a car not to see (a trailer, the one being overtaken on purpose) }.
// Sets c.blk ('' | 'car' | 'me' | 'wall' | 'land'), c.bo (the car in the way) and c.be (how far ahead of the front it is) for whoever wants to react (honk, go round, wait).
const AHEAD = { brk: 21, step: 2, min: 36, pad: 2.5, lat: .85, lv: [2, 5] };
Town.ahead = function (c, l, s, o = {}) {
  const w = Walk.w, brk = o.brk || AHEAD.brk, off = o.off || 0, v = Math.max(c.v || 0, 0), hl = (c.len || 8) / 2, hw = (c.wid || 6) / 2;
  const look = Math.min(l.L - s, v * v / (2 * brk) + AHEAD.min + hl);
  c.blk = ''; c.bo = null; c.be = 0; if (!w || look <= hl) return 1e9;
  // the cars near enough to matter, once
  const near = [], R = look + 30;
  if (o.cars !== false) for (const q of Town.cars) if (q !== c && q !== o.skip && !q.hid && Math.abs(q.x - c.x) < R && Math.abs(q.z - c.z) < R) near.push(q);
  const p = Walk.p, me = p && !o.nome && !Walk.ride && Math.abs(p.x - c.x) < R && Math.abs(p.z - c.z) < R;
  let lim = 1e9, gy = Math.round(c.y);   // gy: the ground under the way so far (a step of one block is climbed, two and more are a wall)
  const hit = (e, vo, what, q) => { const g = Math.max(0, e - AHEAD.pad - (vo < .5 ? o.gap || 0 : 0)), u = Math.sqrt(2 * brk * g + vo * vo); if (u < lim) { lim = u; c.blk = what; c.bo = q || null; c.be = e; } };
  for (let e = 0; hl + e <= look; e += AHEAD.step) {
    const a = Navi.at(l, s + hl + e), nx = Math.cos(a.yaw), nz = -Math.sin(a.yaw), x = a.x + nx * off, z = a.z + nz * off;   // the front of the car then
    if (o.land) { const k = w.cols.get(ckey(Math.floor(x) >> 4, Math.floor(z) >> 4)); if (!k || !k.ready) { hit(e, 0, 'land'); break; } }
    for (const q of near) {
      const dx = x - q.x, dz = z - q.z, sy = Math.sin(q.yaw || 0), cy = Math.cos(q.yaw || 0), al = dx * sy + dz * cy, lt = dx * cy - dz * sy;
      if (Math.abs(al) < (q.len || 8) / 2 + 1 && Math.abs(lt) < ((q.wid || 6) / 2 + hw) * AHEAD.lat) {
        const same = Math.cos((q.yaw || 0) - a.yaw); hit(e, same > .7 ? Math.max(0, (q.v || 0) * same) : 0, 'car', q);
      }
    }
    if (me && Math.hypot(x - p.x, z - p.z) < hw + 1.5 && Math.abs(p.y - c.y) < 12) hit(e, 0, 'me');
    // a wall across the way: the ground rises by two blocks or more at once (in the middle or under a side: a high kerb), or solid blocks at body height over it (only where blocks are made)
    if (lim > 1e8 && Town.loaded(x, z)) {
      const f = Law.ground(x, z, gy + 2);
      if (f - gy >= 2) { hit(e, 0, 'wall'); c.bw = [Math.floor(x), f - 1, Math.floor(z), 'rise', gy]; }
      else { gy = f; for (const k of [-.8, 0, .8]) { const X = Math.floor(x + nx * hw * k), Z = Math.floor(z + nz * hw * k); if (k && Law.ground(X + .5, Z + .5, gy + 2) - gy >= 2) { hit(e, 0, 'wall'); c.bw = [X, gy, Z, 'side']; break; } const h = AHEAD.lv.find(h => w.solid(X, Math.floor(gy + h), Z)); if (h) { hit(e, 0, 'wall'); c.bw = [X, Math.floor(gy + h), Z]; break; } } }
    }
    if (lim < 1e8) break;   // the first thing in the way is the one that counts
  }
  return lim;
};
