// Nav.out (src/game/71_nav.js) without a browser: a block that appears inside a body moves it to a free floor it could walk to, or on
// top of what was put inside it, never across a gap or a wall it could not cross.   node tools/navkeep.test.mjs   (well under a second)
// Found by walls.test (build 443): a resident stood still on a pillar 21 cells over a square (blocks dropped inside her again and again
// lifted her on top each time); the next drop found no floor within reach around the pillar and Nav.out put her on the nearest floor
// at all, a roof 4.6 cells away across the empty air. The top of the own column comes before that last resort now.
const { load } = await import('./city.mjs');
const WALK = { w: null };   // (the world the ground is asked of: Ground.at reads Walk.w)
const X = load(['10_shape', '71_ground', '71_drop', '71_nav'], { ckey: (cx, cz) => (cx + 32768) * 65536 + (cz + 32768), Walk: WALK }, 'X.Nav = Nav;');   // (ckey: of 32_land.js, Nav.loaded asks it; 71_drop: the fall of a kept place, Nav.fall)
const { Nav } = X;
const fail = m => { console.log('FAIL: ' + m); process.exit(1); };
// a world of cells: ground below y 0, plus whatever a scene adds
const world = () => {
  const S = new Set(), k = (x, y, z) => x + ',' + y + ',' + z;
  const w = { S, transp: new Uint8Array(4), cols: { get: () => ({ ready: true }) }, ed: [],
    solid: (x, y, z) => y < 0 || S.has(k(x, y, z)), get: (x, y, z) => y < 0 || S.has(k(x, y, z)) ? 1 : 0,
    put(x0, x1, y0, y1, z0, z1) { for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) S.add(k(x, y, z)); return w; } };
  Nav.reset(w); WALK.w = w; return w;
};
const MAN = Nav.MAN;
// may a body of profile MAN get from a to b on its feet? (the same rule as Nav.pass, written again: up to ju cells, down to 8, room hh-2)
const walk = (a, b) => Nav.pass(a.x, a.z, Math.round(a.y), b.x, b.z, MAN) >= 0;
let n = 0;
{ // 1. a block inside somebody on open ground: to the next free cell, walkable from the top of the block
  const w = world().put(0, 0, 0, 2, 0, 0), o = { x: .5, y: 0, z: .5 };
  if (!Nav.inside(o, MAN)) fail('1: not inside'); if (!Nav.out(o, MAN)) fail('1: not moved');
  if (Nav.inside(o, MAN)) fail('1: still inside'); if (Math.hypot(o.x - .5, o.z - .5) > 1.5) fail(`1: moved ${o.x},${o.z}`); n++;
}
{ // 2. the pillar of walls.test: a body on a 1×1 pillar 21 high, a roof 4 cells away a little higher, 3 blocks put inside the body
  const w = world().put(0, 0, 0, 20, 0, 0).put(-5, -3, 0, 23, -1, 1), o = { x: .5, y: 21, z: .4 }, was = { ...o };
  w.put(0, 0, 21, 23, 0, 0);
  if (!Nav.inside(o, MAN)) fail('2: not inside'); if (!Nav.out(o, MAN)) fail('2: not moved');
  if (Nav.inside(o, MAN)) fail('2: still inside');
  if (Math.floor(o.x) !== 0 || Math.floor(o.z) !== 0) { if (!walk({ x: was.x, y: 24, z: was.z }, o)) fail(`2: put across the gap at ${o.x},${o.y},${o.z} (from the pillar at 0,21,0)`); }
  if (o.y !== 24) fail(`2: not on top of the pillar: y ${o.y}`); n++;
}
{ // 3. a body in a pit walled in by 9 high walls, a free floor 2 cells away behind the wall: on top of what was put inside, not behind the wall
  const w = world().put(-1, 1, 0, 8, -1, 1); w.S.delete('0,0,0'); for (let y = 0; y <= 8; y++) w.S.delete('0,' + y + ',0');
  const o = { x: .5, y: 0, z: .5 }; w.put(0, 0, 0, 2, 0, 0);
  if (!Nav.out(o, MAN)) fail('3: not moved'); if (Nav.inside(o, MAN)) fail('3: still inside');
  if (Math.floor(o.x) !== 0 || Math.floor(o.z) !== 0) fail(`3: put behind the wall at ${o.x},${o.y},${o.z}`); if (o.y !== 3) fail(`3: y ${o.y}`); n++;
}
{ // 4. buried in a big mass (nothing on top within reach): the nearest free floor at all is all that is left
  const w = world().put(-3, 3, 0, 40, -3, 3), o = { x: .5, y: 0, z: .5 };
  if (!Nav.out(o, MAN)) fail('4: not moved'); if (Nav.inside(o, MAN)) fail('4: still inside'); if (Math.hypot(o.x - .5, o.z - .5) > 6) fail(`4: too far ${o.x},${o.z}`); n++;
}
{ // 5. Nav.keep: what a frame does to a body is one walk. A slot three cells wide between two houses, a cash machine on one wall with
  // its shelf over the middle row (walls.test, world 4242, Chiang Nan at 8.66 h: the day of a customer leads along the other wall, a
  // fifth of a cell off it; every frame the wall pushes them back into the free row). The step of the plan passed and the push passed,
  // each on its own, and the two together crossed the corner of the column under the shelf: through a wall between two frames
  const w = world().put(-12, 12, 0, 9, 2, 2).put(-12, 12, 0, 9, -2, -2).put(1, 3, 0, 8, -1, -1).put(1, 3, 4, 4, 0, 0).put(2, 2, 5, 7, 0, 0);
  const room = (X, Z) => { for (let k = 1; k <= 5; k++) if (w.solid(X, k, Z)) return false; return true; };   // (the rule of walls.test, written again)
  const through = (a, o) => { let pX = Math.floor(a.x), pZ = Math.floor(a.z); const m = Math.ceil(Math.hypot(o.x - a.x, o.z - a.z) * 3);
    for (let i = 1; i <= m; i++) { const t = i / m, X = Math.floor(a.x + (o.x - a.x) * t), Z = Math.floor(a.z + (o.z - a.z) * t); if (X === pX && Z === pZ) continue; if (X !== pX && Z !== pZ && !room(X, pZ) && !room(pX, Z)) return true; if (!room(X, Z)) return true; pX = X; pZ = Z; }
    return false; };
  let worst = null, back = null, stuck = null, n5 = 0;
  for (let zi = 0; zi < 16; zi++) for (let ph = 0; ph < 40; ph++) {   // (how far off the wall the day runs, never inside it, and where along the slot the frames fall: every phase of the step against the cells)
    Nav.reset(w); const o = { x: 0, y: 0, z: 0 }; let last = null;
    for (let f = 0; f < 30; f++) {
      o.x = -5 + ph * .0105 + f * .417; o.z = 1.70 + zi * .012 + f * .0027; if (!o._d) o.y = 0;   // the place of the plan, given anew every frame
      Nav.mind(o, MAN, 1); Nav.keep(1 / 30); n5++;
      if (Nav.inside(o, MAN)) fail(`5: inside the blocks at ${o.x.toFixed(2)},${o.z.toFixed(2)} (row ${zi}, phase ${ph}, frame ${f})`);
      const at = last && `row ${zi} phase ${ph} frame ${f}: ${last.x.toFixed(2)},${last.z.toFixed(2)} -> ${o.x.toFixed(2)},${o.z.toFixed(2)}`;
      if (last && !worst && through(last, o)) worst = at;
      if (last && !back && (o.x < last.x - 1e-6 || o.x - last.x > .417 * 1.5)) back = at;   // (the day goes on by .417 of a cell a frame)
      last = { x: o.x, z: o.z };
    }
    if (o.x < 6 && !stuck) stuck = `${o.x.toFixed(2)},${o.z.toFixed(2)} (row ${zi}, phase ${ph})`;
  }
  if (worst) fail('5: across the corner of a column with no room between two frames, ' + worst);
  // …and why: a flat wall shoved a body along itself. The cells of the wall beside the nearest one each pushed away from their own
  // corner, to one side more than to the other, so somebody walking along a wall went a third of a cell forth and back every frame
  if (back) fail('5: shoved along the wall (a step back, or one longer than a step and a half of the day), ' + back);
  if (stuck) fail('5: stuck in the slot at ' + stuck + ': one row of it is free'); n++;
}
{ // 6. a flat wall pushes straight off itself, wherever along it the body stands; the corner of a wall that ends pushes off the corner
  const w = world().put(-12, 12, 0, 9, 2, 2);
  for (let i = 0; i < 50; i++) { Nav.reset(w); const o = { x: -3 + i * .083, y: 0, z: 1.6 }, x0 = o.x; Nav.mind(o, MAN, 1); Nav.keep(1 / 30); if (Math.abs(o.x - x0) > 1e-9) fail(`6: a flat wall moved a body along itself by ${(o.x - x0).toFixed(3)} at x ${x0.toFixed(2)}`); if (Math.abs(o.z - 1.1) > 1e-6) fail(`6: not at its radius off the wall: z ${o.z.toFixed(3)}`); }
  const v = world().put(0, 12, 0, 9, 2, 2); Nav.reset(v); const o = { x: -.3, y: 0, z: 1.7 }; Nav.mind(o, MAN, 1); Nav.keep(1 / 30);
  if (!(o.x < -.3 && o.z < 1.7) || Math.abs(Math.hypot(o.x, o.z - 2) - .9) > 1e-6) fail(`6: the corner of a wall does not push off itself: ${o.x.toFixed(3)},${o.z.toFixed(3)}`); n++;
}
{ // 7. …and wherever: a yard of pillars, short walls and steps up to three cells high, bodies that walk on their own and bodies on a day
  // of the clock cross it every way at three speeds. Between two frames nobody is over a column it cannot stand in, and nobody is ever
  // inside the blocks (the rule of walls.test written again: a floor within 3 up and 8 down of the last one, 5 cells of room over it).
  // With every cell of a wall pushing off its own corner such a sweep found steps across a corner (16 of 720 000 on a flat yard)
  const w = world(); let sd = 7; const rnd = () => (sd = (sd * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
  for (let i = 0; i < 60; i++) { const x = Math.floor(rnd() * 30) - 15, z = Math.floor(rnd() * 30) - 15, l = Math.floor(rnd() * 4), dir = rnd() < .5; w.put(x, x + (dir ? l : 0), 0, 9, z, z + (dir ? 0 : l)); }
  for (let i = 0; i < 80; i++) { const x = Math.floor(rnd() * 30) - 15, z = Math.floor(rnd() * 30) - 15, h = Math.floor(rnd() * 3); if (!w.solid(x, 0, z)) w.put(x, x + Math.floor(rnd() * 3), 0, h, z, z + Math.floor(rnd() * 3)); }
  const stand = (X, Z, y) => { for (let Y = y + 3; Y >= y - 8; Y--) if (w.solid(X, Y - 1, Z) && !w.solid(X, Y, Z)) { for (let k = 1; k <= 5; k++) if (w.solid(X, Y + k, Z)) return -1; return Y; } return -1; };
  const through = (a, o) => { let pX = Math.floor(a.x), pZ = Math.floor(a.z), y = stand(pX, pZ, Math.round(a.y)); if (y < 0) return false; const m = Math.ceil(Math.hypot(o.x - a.x, o.z - a.z) * 3);
    for (let i = 1; i <= m; i++) { const t = i / m, X = Math.floor(a.x + (o.x - a.x) * t), Z = Math.floor(a.z + (o.z - a.z) * t); if (X === pX && Z === pZ) continue; if (X !== pX && Z !== pZ && stand(X, pZ, y) < 0 && stand(pX, Z, y) < 0) return true; const f = stand(X, Z, y); if (f < 0) return true; y = f; pX = X; pZ = Z; }
    return false; };
  let steps = 0;
  for (const fol of [0, 1]) for (const step of [.25, .42, .7]) for (let run = 0; run < 1500; run++) {
    Nav.reset(w); const a = rnd() * 6.283, x0 = rnd() * 24 - 12, z0 = rnd() * 24 - 12, o = { x: x0, y: 0, z: z0 }; let last = null, px = x0, pz = z0;
    for (let f = 0; f < 40; f++) {
      if (fol) { px += Math.sin(a) * step; pz += Math.cos(a) * step; o.x = px; o.z = pz; } else { o.x += Math.sin(a) * step; o.z += Math.cos(a) * step; }
      Nav.mind(o, MAN, fol); Nav.keep(1 / 30); steps++; const at = `${fol ? 'on a day of the clock' : 'on its own'}, ${step} of a cell a frame, run ${run} frame ${f}`;
      if (Nav.inside(o, MAN)) fail(`7: inside the blocks at ${o.x.toFixed(2)},${o.y.toFixed(2)},${o.z.toFixed(2)} (${at})`);
      if (last && Math.hypot(o.x - last.x, o.z - last.z) < 8 && through(last, o)) fail(`7: over a column it cannot stand in between two frames, ${last.x.toFixed(2)},${last.y.toFixed(2)},${last.z.toFixed(2)} -> ${o.x.toFixed(2)},${o.y.toFixed(2)},${o.z.toFixed(2)} (${at})`);
      last = { x: o.x, y: o.y, z: o.z };
    }
  }
  n++;
}
{ // 8. a wall never pushes a body into blocks, at whatever height it is: sinking to the foot of a step (a goat .06 of a cell under the floor of the
  // column it was pushed back to went into that column) or in the air (it was pushed under a balcony over a floor three cells lower, its head in it)
  const w = world(); let sd = 11, up = 0, air = 0, went = 0; const rnd = () => { sd = sd + 0x6d2b79f5 | 0; let t = Math.imul(sd ^ sd >>> 15, 1 | sd); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }, GOAT = { up: 2, hh: 5, rad: 3 };
  for (let i = 0; i < 90; i++) { const x = Math.floor(rnd() * 30) - 15, z = Math.floor(rnd() * 30) - 15; w.put(x, x + Math.floor(rnd() * 3), 0, Math.floor(rnd() * 3), z, z + Math.floor(rnd() * 3)); }
  for (let i = 0; i < 60; i++) { const x = Math.floor(rnd() * 30) - 15, z = Math.floor(rnd() * 30) - 15, y = 3 + Math.floor(rnd() * 5); w.put(x, x + Math.floor(rnd() * 3), y, y + Math.floor(rnd() * 5), z, z + Math.floor(rnd() * 2)); }
  for (let i = 0; i < 60000; i++) {
    const o = { x: rnd() * 28 - 14, y: rnd() * 6 - .5, z: rnd() * 28 - 14 }, pf = i & 1 ? GOAT : MAN; if (o.y < 0 || Nav.inside(o, pf)) continue; const a = { ...o };
    Nav.wall(o, pf, .3 + rnd() * 1.2, Math.round(o.y)); if (o.x === a.x && o.z === a.z) continue; went++; if (o.y !== a.y) up++; if (a.y > 3) air++;
    if (Nav.inside(o, pf)) fail(`8: pushed into the blocks, ${a.x.toFixed(2)},${a.y.toFixed(2)},${a.z.toFixed(2)} -> ${o.x.toFixed(2)},${o.y.toFixed(2)},${o.z.toFixed(2)}`);
    if (o.y - a.y > 1.6) fail(`8: lifted ${(o.y - a.y).toFixed(2)} by a push`); }
  if (went < 3000 || up < 50 || air < 300) fail(`8: the sample says nothing: ${went} pushes, ${up} up a step, ${air} in the air`); n++;
}
{ // 9. whoever walks and gets nowhere is told so (Nav.go is never 1 for good on one spot). A way leads through the middles of cells, the walls
  // keep shoulders further off than half a cell: in the corner of two walls the point of a way is never reached, the step goes in and the wall
  // (Nav.wall) puts the body back, and every frame counted as a step made. A builder stood so for 45 s before a wall (fixhand.test)
  let sd = 5, runs = 0, there = 0, held = 0, told = 0; const rnd = () => { sd = sd + 0x6d2b79f5 | 0; let t = Math.imul(sd ^ sd >>> 15, 1 | sd); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  let bad = null;
  for (let yard = 0; yard < 40; yard++) {
    const w = world(); for (let i = 0; i < 24; i++) { const x = Math.floor(rnd() * 30) - 15, z = Math.floor(rnd() * 30) - 15, l = Math.floor(rnd() * 6), dir = rnd() < .5; w.put(x, x + (dir ? l : 0), 0, 9, z, z + (dir ? 0 : l)); }
    for (let run = 0; run < 25; run++) {
      const o = { x: rnd() * 28 - 14, y: 0, z: rnd() * 28 - 14 }, tx = rnd() * 28 - 14, tz = rnd() * 28 - 14; if (Nav.inside(o, MAN) || Nav.inside({ x: tx, y: 0, z: tz }, MAN)) continue;
      Nav.reset(w); runs++; let ax = o.x, az = o.z, s = 0, no = 0;
      for (let f = 0; f < 600; f++) {   // (20 s)
        if (Math.hypot(tx - o.x, tz - o.z) < 1.2) { there++; break; }
        Nav.crowd(1 / 30); const r = Nav.go(o, tx, tz, 4 / 30, MAN); Nav.mind(o, MAN, 0); Nav.keep(1 / 30);
        if (r < 0) { no++; told++; s = 0; continue; }
        if (Math.hypot(o.x - ax, o.z - az) > 1) { ax = o.x; az = o.z; s = 0; } else if (r === 1 && ++s > 75) { held++; bad = bad || `yard ${yard} run ${run}: at ${o.x.toFixed(2)},${o.z.toFixed(2)} on the way to ${tx.toFixed(2)},${tz.toFixed(2)}, next ${JSON.stringify(o.nv && o.nv.p && o.nv.p[o.nv.i])}`; break; }
      }
    }
  }
  if (process.env.SAY || held) console.log(`9: ${runs} walks, ${there} got there, ${held} walked on one spot, told ${told}`);
  if (held) fail(`9: walks on one spot and is told he moves, ${bad}`); if (runs < 700 || there < runs * .95) fail(`9: only ${there} of ${runs} walks end where they were to`); n++;
}
console.log(`navkeep: ${n} scenes ok`);
