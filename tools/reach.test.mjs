// The level of a place follows from the distance between the eye and its matter, in three dimensions
// (docs/ARCHITECTURE.md "One law of sight", the reach of the exact voxels): node tools/reach.test.mjs
// The exact voxels used to be switched off for the whole land once the eye stood higher over the GROUND than their radius. A tower is
// matter far above the ground: an eye hovering a few metres from its upper storeys lost every window of it.
//  1. Own.d3 / Own.clear: the distance to a place counts the height of the eye over the TOP of what stands there, never the ground;
//  2. Land.matTop: the top of a tile by the finest thing known of it (built columns, else the finest far tile over it, else the ground);
//  3. Land.aloft: an eye beside a tower is not aloft however high over the ground, an eye over it is, and so is an eye over bare land;
//  4. Land.extra: the tiles asked for as exact voxels are those whose matter is within the radius in three dimensions: the tower
//     beside the eye, not the ground far below it; an eye on the ground gets the round it always had; the map has no height;
//  5. what stands inside a house is drawn where the exact voxels of its place are drawn, never over (or through) a far stand-in of
//     the shell: Land.fkey, Land.shown, Own.things; a thing in the open is shown as far as its size shows (Vis.far);
//  6. and it is drawn by the dither of that shell: the share of a column that is dissolving in and the cut where the exact voxels
//     of its group end (Land.inOn, Land.inOff), so a chair never stands whole in a wall that is half there.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { VM_FAST } from './vmfast.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), SRC = path.join(ROOT, 'src/game');
const src = f => fs.readFileSync(path.join(SRC, f), 'utf8');
const bad = [], ok = (c, s) => { if (!c) bad.push(s); };
const stream = src('32_land_stream.js');
const cut = (s, a, b) => { const i = s.indexOf(a), j = s.indexOf(b, i); if (i < 0 || j < 0) throw new Error('not found: ' + a); return s.slice(i, j + b.length); };
const ctx = vm.createContext({ console });
vm.runInContext(VM_FAST + `const OWN_N = 256, OWN_U = 14, VIS = { born: .45 }, TILE = 64, LODN = 8, WL = 40, AL_UP = 60, SLOT = 4096, TAU = Math.PI * 2;
const ckey = (x, z) => (x + 32768) * 65536 + (z + 32768), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
${src('32_own.js')}
const M = {
${cut(stream, '  matTop(tx, tz) {', '\n  },')}
${cut(stream, '  extra(tx, tz) {', '\n  },')}
${cut(stream, '  aloft(ex, ey, ez) {', '\n  },')}
};
globalThis.X = { Own, M };`, ctx);
const { Own, M } = ctx.X, ckey = (x, z) => (x + 32768) * 65536 + (z + 32768);

// ---- 1. the law ----
ok(Own.d3(30, 100, 100) === 30 && Own.d3(30, 50, 100) === 30, 'an eye level with the matter of a place, or under its top, is as far from it as on the plan');
ok(Math.abs(Own.d3(30, 140, 100) - 50) < 1e-9, 'an eye over the top of a place is as far as the straight line to that top');
for (const [dn, top, r] of [[0, 60, 128], [100, 300, 128], [127, 10, 128]]) {
  const h = Own.clear(dn, top, r);
  ok(Own.d3(dn, h + .01, top) > r && Own.d3(dn, h - .01, top) < r, `Own.clear is the height from which the place is out of reach: ${dn}, ${top}, ${r}`);
}
ok(Own.clear(128, 300, 128) < -1e8 && Own.clear(500, 300, 128) < -1e8, 'a place beyond the radius on the plan is out of reach from every height');

// ---- a land with a tower: ground 60 everywhere, a tower in tile (0, 0) up to 360 ----
const GROUND = 60, TOWER = 360, R = 128;
const land = (o = {}) => Object.assign(Object.create(M), {
  opt: {}, inf: true, tick: 0, cols: new Map(), lods: Array.from({ length: 8 }, () => new Map()), lodC: R / 2, px: 0, py: 0, pz: 0, fx: 0, fz: 1,
  T: { pool: 0, at: () => GROUND, natC: () => GROUND, built: () => false, hutBox: () => null }, lodR(k) { return (2 << k) * this.lodC; }, readyAt: () => false,
}, o);
const far0 = (w, n = 6) => { for (let z = -n; z <= n; z++) for (let x = -n; x <= n; x++) w.lods[0].set(ckey(x, z), { y1: x || z ? GROUND + 2 : TOWER + 2 }); };

// ---- 2. the top of a tile ----
{
  const w = land();
  ok(w.matTop(0, 0) === GROUND + 60, `a tile nothing is known of: the ground and the margin of what may stand on it, got ${w.matTop(0, 0)}`);
  w.lods[2].set(ckey(0, 0), { y1: 300 }); ok(w.matTop(3, 2) === 300 && w.matTop(4, 0) === GROUND + 60, 'a coarse far tile gives its top to every tile under it');
  w.lods[0].set(ckey(3, 2), { y1: 90 }); ok(w.matTop(3, 2) === 90 && w.matTop(2, 2) === 300, 'the finest tile known decides');
  w.lods[1].set(ckey(1, 1), { f: 1 }); ok(w.matTop(2, 3) === 300, 'a tile that holds no top is passed over');
  for (let k = 0; k < 4; k++) for (let i = 0; i < 4; i++) w.cols.set(ckey(12 + i, 8 + k), { sumOk: 1, yMax: i === 1 && k === 2 ? 200 : 70 });
  ok(w.matTop(3, 2) === 201, `built columns know their top exactly: ${w.matTop(3, 2)}`);
  w.cols.delete(ckey(12, 8)); ok(w.matTop(3, 2) === 201, 'a tile with a column missing: the far tile, never lower than the columns that are there');
}

// ---- 3. aloft ----
{
  const w = land(); far0(w);
  ok(w.aloft(40, GROUND + 8, 40) === false, 'an eye on the ground is not aloft');
  ok(w.aloft(40, 300, 40) === false, 'an eye beside the upper storeys of a tower, 48 m over the ground, is not aloft: the tower is within reach');
  ok(w.aloft(40, TOWER + 20, 40) === false, 'nor a little over its roof');
  const w2 = land(); far0(w2);
  ok(w2.aloft(40, TOWER + R * 1.3, 40) === true, 'an eye well over the roof is aloft');
  const w3 = land(); far0(w3);
  ok(w3.aloft(300, 300, 300) === true, 'the same height over bare land, the tower beyond the radius: aloft');
  const w4 = land(); far0(w4);   // leaving and coming back: one answer for a height while the eye stays (no flicker at the limit)
  const lim = Own.clear(0, TOWER + 2, R); w4.aloft(32, lim + R * .1, 32); const a = w4.hi; w4.aloft(32, lim + R * .2, 32); const b = w4.hi; w4.aloft(32, lim + R * .1, 32);
  ok(a === false && b === true && w4.hi === true, 'the limit has a hysteresis: what switched the exact voxels off does not switch them on again');
  const w5 = land(); far0(w5); w5.aloft(300, 300, 300); w5.tick += 60; w5.lods[0].set(ckey(5, 5), { y1: 362 });
  ok(w5.aloft(300, 300, 300) === false, 'a tower that becomes known later is seen without the eye moving');
  ok(land({ opt: { hole: 1 } }).aloft(0, 1e4, 0) === false && land({ inf: false }).aloft(0, 1e4, 0) === false, 'a lot and a preview have no such switch');
}

// ---- 4. the tiles asked for ----
{
  const ask = (ex, ey, ez, o) => { const w = land(Object.assign({ px: ex, pz: ez, ey }, o)); far0(w); w.extra(Math.floor(ex / 64), Math.floor(ez / 64)); return w; };
  const has = (w, x, z) => w.xt.some(t => t[0] === x && t[1] === z);
  const g = ask(160, GROUND + 8, 32);   // on the ground, two tiles and a half from the tower
  ok(g.xt.length > 8 && has(g, 0, 0) && has(g, 2, 2) && has(g, 4, 0), `an eye on the ground gets the round of tiles it always had (${g.xt.length})`);
  const h = ask(160, 300, 32);          // the same place on the plan, level with the upper storeys
  ok(has(h, 0, 0), 'level with the upper storeys of the tower: the tile of the tower is asked for as exact voxels');
  ok(h.xt.length === 1, `and the ground 48 m below is not (asked: ${h.xt.map(t => t[0] + ',' + t[1]).join(' ')})`);
  ok(!h.xkeep.has(ckey(4, 2)) && h.xkeep.has(ckey(0, 0)), 'what is out of reach is not kept either');
  const m = ask(160, 3000, 32, { mapR: 400 });
  ok(m.xt.length === g.xt.length, 'the map looks straight down from any height: its round is the one of the plan');
  const p = ask(160, undefined, 32);
  ok(p.xt.length === g.xt.length, 'a land that no eye was given to (a preview) keeps the round of the plan');
}

// ---- 5. the contents of a house go with its shell ----
{
  const land = src('32_land.js'), items = src('62_items.js');
  const c2 = vm.createContext({ console });
  vm.runInContext(VM_FAST + `const ckey = (x, z) => (x + 32768) * 65536 + (z + 32768);
class L { constructor() { this.groups = new Map(); }
${cut(land, '  fkey(inst) {', '\n')}${cut(land, '  forg(key) {', '\n')}${cut(land, '  shown(key, cam) {', '\n')}${cut(land, '  shownBox(x0, z0, x1, z1, cam) {', '\n')}}
globalThis.X = { L, ckey };`, c2);
  const w = new c2.X.L(), cam = { _fi: 2, _dv: 7 }, sun = { _fi: 3, _dv: 1 };
  const a = w.fkey({ x: 70, z: -40 }), b = w.fkey({ x: 70, z: -40, inside: true });
  ok(a !== b && Math.floor(b) === a && a === ckey(2, -2), 'what stands inside a house is a batch of its own, in the group of exact voxels of its place');
  ok(w.forg(a)[0] === 64 && w.forg(a)[1] === -64 && w.forg(b)[0] === 64 && w.forg(b)[1] === -64, `both batches have the corner of that group: ${w.forg(b)}`);
  ok(w.shown(b, cam) === false, 'no group of exact voxels there: the contents are not drawn');
  w.groups.set(a, { _ds: [, , 6] }); ok(w.shown(b, cam) === false, 'a group that was not drawn in this pass of the camera (cut by a coarser level, out of reach, the land aloft): not drawn');
  w.groups.get(a)._ds[2] = 7; ok(w.shown(b, cam) === true && w.shown(b, sun) === false, 'drawn in this pass of this camera: drawn; every camera has books of its own');
  ok(w.shownBox(0, -60, 200, -40, cam) === true && w.shownBox(0, 0, 200, 60, cam) === false, 'the goods of a shop: with any group of exact voxels under the shop');
  ok(Own.things(1, true, 1e9, 0) === true && Own.things(1, false, 0, 1e9) === false, 'the contents of a house are drawn with its shell and by nothing else, however near');
  ok(Own.things(0, false, 99, 100) === true && Own.things(0, true, 101, 100) === false, 'a thing in the open goes by its size alone');
  ok(/if \(dv\) \(g\._ds \|\| \(g\._ds = \[\]\)\)\[ci\] = dv;/.test(land) && /dv = !pass && ly !== 2 \? cam\._dv = \(cam\._dv \| 0\) \+ 1 : 0/.test(land), 'Land.drawPass keeps the books: a group drawn in the opaque pass of a camera is marked with the number of that pass');
  ok(/Own\.things\(b\.in, b\.in && this\.shown\(b\.key, cam\), Math\.hypot\(dx, dy, dz\), Vis\.far\(b\.s\)\)/.test(items) && !/640000/.test(items), 'the batches of things ask the one law (no distance of their own in metres)');
  ok(/inst\.inside && !Own\.things\(1, w\.shown\(inst\.fk, cam\), 0, 0\)/.test(src('70_walk.js')), 'the moving things inside a house ask it too');
  ok(/Own\.things\(1, W\.shownBox\(/.test(src('48_stock.js')), 'and the goods of a shop');
}

// ---- 6. the contents of a house are drawn by the dither of its shell ----
{
  const land = src('32_land.js'), items = src('62_items.js'), walk = src('70_walk.js'), stock = src('48_stock.js');
  ok(/\n  inOn\(key, cam\) \{/.test(land) && /\n  inOff\(\) \{/.test(land), 'Land.inOn and Land.inOff exist');
  if (/\n  inOn\(key, cam\) \{/.test(land)) {
    const c3 = vm.createContext({ console });
    vm.runInContext(VM_FAST + `const ckey = (x, z) => (x + 32768) * 65536 + (z + 32768), OWN_N = 256, log = [];
const PM = { u: { uOwn: 'own', uLod: 'lod' } }, gl = { uniform4f: (...a) => log.push(a), uniform2f: (...a) => log.push(a) };
class L { constructor() { this.groups = new Map(); }
${cut(land, '  inOn(key, cam) {', '\n  }')}
${cut(land, '  inOff() {', '\n')}}
globalThis.X = { L, ckey, log };`, c3);
    const { L, log } = c3.X, w = new L(), cam = { _fi: 2 }, k = ckey(2, -2);
    w._oc = false; ok(w.inOn(k + .5, cam) === false && !log.length, 'no map of built columns in this pass (a lot, a coarse picture): nothing is set');
    w._oc = true; w._of = -9; ok(w.inOn(k + .5, cam) === false && !log.length, 'a picture taken on purpose shows the exact voxels whole: so their contents');
    w._of = 0; w._oz = 1; w.groups.set(k, { _dc: [, , 96] });
    ok(w.inOn(k + .5, cam) === true, 'a pass that dithers the exact voxels dithers what they hold');
    const o = log.find(a => a[0] === 'own'), l = log.find(a => a[0] === 'lod');
    ok(o && o[1] === 0 && o[2] === 1 && o[3] === 256 * 8 - 32 && o[4] === 255, 'the side of the exact voxels in the map of shares, as Land.drawPass sets it for the walls: ' + o);
    ok(l && l[1] === 0 && l[2] === 96, 'and the cut of the group of the batch, where its exact voxels end: ' + l);
    log.length = 0; w._oz = 3; w.inOn(ckey(9, 9) + .5, cam); const o2 = log.find(a => a[0] === 'own'), l2 = log.find(a => a[0] === 'lod');
    ok(o2[2] === 3 && l2[2] === 1e9, 'the cell of the pattern is that of the layer the walls were drawn in; a group with no cut has none');
    log.length = 0; w.inOff(); const o3 = log.find(a => a[0] === 'own'), l3 = log.find(a => a[0] === 'lod');
    ok(o3 && !o3[1] && !o3[2] && !o3[3] && !o3[4] && l3 && l3[1] === 0 && l3[2] === 1e9, 'Land.inOff leaves the state every other thing is drawn in');
  }
  ok(/\(g\._dc \|\| \(g\._dc = \[\]\)\)\[ci\] = c;/.test(land) && /this\._oz = oz/.test(land) && /this\._of = of/.test(land), 'Land.drawPass keeps the cut of every group it drew and the side it drew the walls by');
  ok(/const on = b\.in && this\.inOn\(b\.key, cam\);/.test(items) && /if \(on\) this\.inOff\(\);/.test(items), 'a batch of things inside a house is drawn between Land.inOn and Land.inOff');
  ok(/w\.inOn\(/.test(walk) && /w\.inOff\(\)/.test(walk), 'the moving things inside a house too');
  ok(/W\.inOn\(/.test(stock) && /W\.inOff\(\)/.test(stock), 'and the goods of a shop');
}

// ---- the rule is asked, not rewritten ----
ok(/const hi = !mf && w\.aloft\(cam\.eye\[0\], cam\.eye\[1\], cam\.eye\[2\]\)/.test(src('70_walk.js')), 'Walk.draw asks Land.aloft for the switch');
ok(!/T\.natC\(qx, qz\)/.test(cut(stream, '  aloft(ex, ey, ez) {', '\n  },')), 'Land.aloft does not measure the height of the eye over the ground');

if (bad.length) { console.error('reach.test: ' + bad.length + ' failed\n  ' + bad.join('\n  ')); process.exit(1); }
console.log('reach.test: ok');
