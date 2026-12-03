// Nav.out (src/game/71_nav.js) without a browser: a block that appears inside a body moves it to a free floor it could walk to, or on
// top of what was put inside it, never across a gap or a wall it could not cross.   node tools/navkeep.test.mjs   (well under a second)
// Found by walls.test (build 443): a resident stood still on a pillar 21 cells over a square (blocks dropped inside her again and again
// lifted her on top each time); the next drop found no floor within reach around the pillar and Nav.out put her on the nearest floor
// at all, a roof 4.6 cells away across the empty air. The top of the own column comes before that last resort now.
const { load } = await import('./city.mjs');
const X = load(['71_ground', '71_nav'], {}, 'X.Nav = Nav;');
const { Nav } = X;
const fail = m => { console.log('FAIL: ' + m); process.exit(1); };
// a world of cells: ground below y 0, plus whatever a scene adds
const world = () => {
  const S = new Set(), k = (x, y, z) => x + ',' + y + ',' + z;
  const w = { S, transp: new Uint8Array(4), cols: { get: () => ({ ready: true }) }, ed: [],
    solid: (x, y, z) => y < 0 || S.has(k(x, y, z)), get: (x, y, z) => y < 0 || S.has(k(x, y, z)) ? 1 : 0,
    put(x0, x1, y0, y1, z0, z1) { for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) S.add(k(x, y, z)); return w; } };
  Nav.reset(w); return w;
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
console.log(`navkeep: ${n} scenes ok`);
