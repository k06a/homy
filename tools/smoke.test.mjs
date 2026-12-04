// Smoke (src/game/24_smoke.js): node tools/smoke.test.mjs
// SMOKE IS NOT MATTER: whatever is a gas in the air is a puff of one law and is drawn translucent, never a flying block.
// 1. the law of a puff, for every kind: it never covers more than SMOKE.amax, grows and never shrinks, thins as it grows, is all
//    but gone when it leaves, takes the speed of the wind, stops at a ceiling, and comes out the same at any frame rate;
// 2. a column of puffs widens with height (a cone, the entrainment of a plume) and bends downwind;
// 3. the two cubes of a puff: the inner one inside the outer, together they cover what the law says;
// 4. the sources: nobody throws smoke, steam or ash as flying cubes (Crash.dust), every Smoke.puff names a kind of the table, the
//    jet keeps no smoke of its own, and the puffs are drawn in the blended pass by a material no block has.
import fs from 'node:fs';
import assert from 'node:assert';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), '../src/game/');
const read = f => fs.readFileSync(dir + f, 'utf8');
const pre = `const clamp = (x, a, b) => Math.max(a, Math.min(b, x)); const Wind = { s: 0, u: [1, 0, 0, 0] }, Walk = { w: null };\n`;
const { Smoke, SMOKE, MAT, MAT_SMOKE, Wind, Walk } = new Function(pre + read('08_mats.js') + read('24_smoke.js') + '; return { Smoke, SMOKE, MAT, MAT_SMOKE, Wind, Walk };')();
const kinds = Object.keys(SMOKE.kinds), DT = 1 / 60;
// the life of one puff: [t, x, y, z, r, a] every step until it is gone
const life = (kind, v, r0, T, wx = 0, wz = 0, solid = null, dt = DT) => {
  Smoke.reset(); const p = Smoke.puff(kind, 0, 0, 0, v[0], v[1], v[2], r0, T), rows = [];
  for (let i = 0; i < 1e5; i++) { const on = Smoke.step(p, dt, wx, wz, solid); rows.push([p.t, p.x, p.y, p.z, p.r, p.a]); if (!on) return rows; }
  assert.fail(kind + ': a puff never ends');
};
// what the game throws: a resting crater, an eruption, steam, a blast, a burnt-out flame, a puff of a jar
const LAUNCH = [[[0, 8, 0], 5, 14], [[3, 45, -2], 9, 16], [[1, 9, 1], 2.5, 7], [[-6, 8, 5], 3, 5], [[2, 5, 0], 1.2, 3], [[4, 2, 1], .5, 6]];

// 1. the law
assert.ok(SMOKE.amax < .75, 'a puff may cover so much that it reads as a block: SMOKE.amax ' + SMOKE.amax);
for (const kind of kinds) for (const [v, r0, T] of LAUNCH) {
  const R = life(kind, v, r0, T), at = kind + ' ' + JSON.stringify([v, r0, T]); let top = 0;
  for (let i = 0; i < R.length; i++) {
    const [t, , , , r, a] = R[i];
    assert.ok(a >= 0 && a <= SMOKE.amax + 1e-9, at + ': covers ' + a + ' at ' + t);
    if (i) { assert.ok(r >= R[i - 1][4], at + ': a puff shrank at ' + t); if (t > SMOKE.tin + DT) assert.ok(a <= R[i - 1][5] + 1e-9, at + ': a puff grew thicker at ' + t); }
    top = Math.max(top, a);
  }
  const end = R[R.length - 1];
  assert.ok(end[0] <= T + DT, at + ': outlived its time');
  assert.ok(end[5] < .03, at + ': it left while it still covered ' + end[5] + ' (a pop)');
  assert.ok(top > .05, at + ': it was never seen (' + top + ')');
  assert.ok(end[4] > r0 * 1.15, at + ': it hardly grew (' + r0 + ' → ' + end[4] + ')');
}
// it thins as it grows: twice the size covers well under two thirds, four times the size under a fifth
for (const kind of kinds) {
  const K = SMOKE.kinds[kind], a = q => Smoke.alpha({ K, r0: 1, r: q, t: 1, T: 100 });
  assert.ok(a(2) < a(1) * .66 && a(4) < a(1) * .2, kind + ': does not thin with size: ' + [a(1), a(2), a(4)]);
}
// the wind carries it: after a few seconds it moves with the air; in still air it goes straight up
for (const kind of kinds) {
  const R = life(kind, [0, 6, 0], 3, 30, 12, -5), i = R.findIndex(r => r[0] >= 5), d = (R[i][1] - R[i - 1][1]) / DT, e = (R[i][3] - R[i - 1][3]) / DT;
  assert.ok(Math.abs(d - 12) < .6 && Math.abs(e + 5) < .3, kind + ': after 5 s in a wind of (12, −5) it moves at ' + [d, e]);
  const S = life(kind, [0, 6, 0], 3, 30); assert.ok(S.every(r => r[1] === 0 && r[3] === 0 && r[2] > 0), kind + ': drifts in still air');
}
// a ceiling stops it, and it spreads under it with the wind
{ const R = life('soot', [0, 9, 0], 1, 6, 3, 0, (x, y) => y >= 10);
  assert.ok(R.every(r => r[2] < 10), 'a puff went through a ceiling'); assert.ok(R[R.length - 1][1] > 5, 'a puff under a ceiling did not spread along it'); }
// the same at any frame rate (the size and the place after three seconds)
for (const kind of kinds) {
  const at3 = dt => { const R = life(kind, [5, 30, 0], 6, 20, 8, 3, null, dt); return R.find(r => r[0] >= 3 - 1e-9); }, a = at3(1 / 30), b = at3(1 / 120);
  for (const k of [1, 2, 3, 4]) assert.ok(Math.abs(a[k] - b[k]) < .04 * Math.max(1, Math.abs(b[k])), kind + ': 30 and 120 frames a second differ: ' + a + ' / ' + b);
}

// 2. a column: puffs thrown alike one after another, seen at one moment. Higher up they are wider (about SMOKE.ent of the way), thinner
// and further downwind
{ const R = life('ash', [0, 45, 0], 8, 16, 10, 0), col = [1, 3, 6, 10].map(t => R.find(r => r[0] >= t));
  for (let i = 1; i < col.length; i++) {
    assert.ok(col[i][2] > col[i - 1][2] && col[i][4] > col[i - 1][4] && col[i][5] < col[i - 1][5] && col[i][1] > col[i - 1][1], 'the column is not a widening, thinning, leaning cone: ' + JSON.stringify(col));
  }
  const k = (col[1][4] - 8) / col[1][2]; assert.ok(k > SMOKE.ent * .7 && k < SMOKE.ent * 2.2, 'the cone opens by ' + k + ' of the height, the entrainment is ' + SMOKE.ent); }

// 3. the two cubes
for (const a of [.05, .3, SMOKE.amax]) for (const h of [0, .37, .99]) {
  const Q = Smoke.cubes({ a, r: 4, h }, []), [r, ox, oy, oz, s, c, ix, iy, iz, s2] = Q;
  assert.ok(Math.abs(1 - (1 - s) * (1 - s2) - a) < 1e-9, 'the two cubes cover ' + (1 - (1 - s) * (1 - s2)) + ', the law says ' + a);
  assert.ok(c < r && s < a, 'the rim is as thick as the middle');
  for (const [o, i] of [[ox, ix], [oy, iy], [oz, iz]]) assert.ok(i >= o - 1e-9 && i + c <= o + r + 1e-9, 'the inner cube sticks out of the outer one');
}
// the table: full, and a new puff is refused past the limit (the frame never pays for more)
Smoke.reset(); for (let i = 0; i < SMOKE.max + 50; i++) Smoke.puff('fume', 0, 0, 0, 0, 1, 0, 1, 5);
assert.strictEqual(Smoke.list.length, SMOKE.max); assert.strictEqual(Smoke.puff('brick', 0, 0, 0, 0, 1, 0, 1, 5), null);
// update: the wind of the world, the blocks of the world
{ Smoke.reset(); Wind.s = .5; Wind.u[0] = 0; Wind.u[1] = 1; Walk.p = { x: 0, y: 0, z: 0 }; let asked = 0; Walk.w = { get: (x, y) => (asked++, y >= 20 ? 1 : 0), transp: [0, 0], plant: [0, 0] };
  const p = Smoke.puff('fume', 0, 0, 0, 0, 5, 0, 1, 60); for (let i = 0; i < 600 && Smoke.list.length; i++) Smoke.update(DT);
  assert.ok(p.y < 20 && p.z > 20 && Math.abs(p.x) < 1e-6, 'update: the puff is at ' + [p.x, p.y, p.z]);
  // the blocks are asked once a puff and frame while its way is free, and never far from the player
  Smoke.reset(); Walk.w.get = () => (asked++, 0); Smoke.puff('fume', 3, 0, 3, 0, 5, 0, 1, 60); const far = Smoke.puff('fume', SMOKE.near + 40, 0, 0, 0, 5, 0, 1, 60); asked = 0;
  for (let i = 0; i < 100; i++) Smoke.update(DT);
  assert.strictEqual(asked, 100, 'a near puff with a free way asks the blocks once a frame, a far one never: ' + asked + ' lookups in 100 frames');
  Walk.w.get = (x, y) => y >= 20 ? 1 : 0; for (let i = 0; i < 900; i++) Smoke.update(DT);
  assert.ok(far.y > 20 || !Smoke.list.includes(far), 'a far puff asked the blocks');
  Smoke.reset(); Smoke.list.push(p); p.t = 1;
  Smoke.hold = 1; const y = p.y; Smoke.update(1); assert.strictEqual(p.y, y, 'hold does not freeze the smoke'); Smoke.hold = 0; }

// 4. the sources
const files = fs.readdirSync(dir).filter(f => f.endsWith('.js'));
const calls = (src, name) => {   // the argument texts of every call of name( in src
  const out = []; for (let i = src.indexOf(name + '('); i >= 0; i = src.indexOf(name + '(', i + 1)) { let d = 0, j = i + name.length; for (; j < src.length; j++) { if (src[j] === '(') d++; else if (src[j] === ')' && !--d) break; } out.push(src.slice(i + name.length + 1, j)); }
  return out;
};
let puffs = 0;
for (const f of files) {
  const src = read(f);
  for (const a of calls(src, 'Crash.dust')) assert.ok(!/smoke|steam|soot|fume|\bash\b/i.test(a), f + ': smoke thrown as flying cubes: Crash.dust(' + a.slice(0, 90));
  for (const a of calls(src, 'Smoke.puff')) {
    if (f === '24_smoke.js') continue; puffs++;
    const names = a.split(',')[0].match(/'[a-z]+'/g); assert.ok(names && names.every(n => SMOKE.kinds[n.slice(1, -1)]), f + ': Smoke.puff of no kind of the table: ' + a.slice(0, 60));
  }
}
assert.ok(puffs >= 6, 'the sources of smoke call Smoke.puff: found ' + puffs);
for (const f of ['79_volc.js', '79_boom.js', '79_jet.js', '79_art.js']) assert.ok(read(f).includes('Smoke.puff('), f + ' makes smoke of its own');
assert.ok(!/k === 1|k: 1\b/.test(read('79_jet.js')), 'the jet still keeps smoke bits of its own (kind 1)');
// a material of its own that no block has; the shader takes the cover from the vertex; drawn blended, after everything solid
assert.ok(!Object.values(MAT).includes(MAT_SMOKE), 'MAT_SMOKE is the id of a block material');
const gl = read('20_gl.js'), walk = read('70_walk.js');
assert.ok(new RegExp('m == ' + MAT_SMOKE + '\\) \\{[^\\n]*\\n\\s*al = vAO').test(gl), 'the shader does not take the cover of smoke from the vertex');
const iB = walk.indexOf('Render.blend(true); w.layer = 0;'), iS = walk.indexOf('Smoke.draw(cam)'), iO = walk.indexOf('Crash.draw();');
assert.ok(iO > 0 && iB > iO && iS > iB, 'Smoke.draw is not in the blended pass of the scene');
assert.ok(walk.includes('Smoke.update(dt)'), 'nobody moves the smoke');
console.log('smoke.test ok: ' + kinds.length + ' kinds × ' + LAUNCH.length + ' launches, ' + puffs + ' sources');
