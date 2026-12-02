// The homes of the creatures of fairy tales (src/game/31_terrain.js RARE_LAIR, Terr.rare): node tools/rare.test.mjs
// Runs the generator without a browser: 1. a home follows from the seed alone, whatever was asked first; 2. dragons, unicorns and fairies
// are rare: counted over 400 km² of several worlds, a dragon's hoard is one per several km² and stands only on mountains, a unicorn's glade
// in a wood or a meadow, a fairy ring in a wood; 3. none of them is near the home or the street; 4. their keys never meet the keys of the
// 64-cell grid of ordinary animal homes and survive the save format (gx, gz in 16 bits each).
import fs from 'node:fs';
import assert from 'node:assert';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), '../src/game/');
const read = f => fs.readFileSync(dir + f, 'utf8');
const pre = 'const clamp = (x, a, b) => Math.max(a, Math.min(b, x)), lerp = (a, b, t) => a + (b - a) * t, TAU = Math.PI * 2, tr = (ru, en) => en, IN_WORKER = true;' +
  'const ST_G = 1600, Settle = { on: false, pad: () => false, cell: () => ({ s: null }) };';
const G = new Function(pre + read('31_terrain.js') + read('31_terrforms.js') + '; return { Terr, RARE_LAIR, RARE_GX, RARE_GW, ROAD, SLOT, WL0 };')();
const { Terr, RARE_LAIR, RARE_GX, ROAD, SLOT } = G;
const KM = 5000, S = 10 * KM;   // 10 × 10 km around the home of each world
const worlds = [[1, 'mount', 'meadow'], [2, 'forest', 'meadow'], [3, 'town', 'meadow'], [4, 'lake', 'autumn']];
const count = {}, land = {}; let area = 0;
for (const [seed, site, biome] of worlds) {
  const T = new Terr(seed, 150, 200, { site: [site], biome, town: 1, relief: [] }); area += (2 * S / KM) ** 2;
  const L = T.rares(-S, -S, S, S, []);
  // 1. the same homes when another part of the world was asked first
  const T2 = new Terr(seed, 150, 200, { site: [site], biome, town: 1, relief: [] }); T2.rares(3000, -9000, 9000, 9000, []); for (let i = 0; i < 300; i++) T2.at(i * 97 - 9000, i * 61 - 5000);
  const L2 = T2.rares(-S, -S, S, S, []);
  assert.deepEqual(L2.map(l => [l.key, l.x, l.z, l.y, l.sp]), L.map(l => [l.key, l.x, l.z, l.y, l.sp]), 'seed ' + seed + ': the rare homes depend on what was asked first');
  for (const l of L) {
    count[l.sp] = (count[l.sp] || 0) + 1;
    // 2. the land at the home
    T.at(l.x, l.z); const q = RARE_LAIR.find(r => r.sp === l.sp);
    assert.ok(q.ok(T) && !T.flat && !T.pool && T.at(l.x, l.z) >= G.WL0 + 3, 'seed ' + seed + ': a ' + l.sp + ' home on land that does not fit at ' + l.x + ',' + l.z);
    (land[l.sp] || (land[l.sp] = new Set())).add(T.m > .3 ? 'mountain' : T.f > .45 ? 'wood' : 'open');
    // 3. far from the home and the street
    assert.ok(Math.hypot(l.x - 75, l.z - 100) > 300 && !(l.z > ROAD.side0 - 60 && l.z < SLOT + 60), 'seed ' + seed + ': a ' + l.sp + ' home by the home or the street');
    // 4. the key: beyond the ordinary grid, the same after the save round trip
    const gx = Math.floor(l.key / 65536) - 32768, gz = l.key % 65536 - 32768;
    assert.ok(gx >= RARE_GX - 450 && gx < 32768 && gz > -32768 && gz < 32768 && (gx + 32768) * 65536 + gz + 32768 === l.key, 'a key out of the save format: ' + l.key);
  }
  const plain = T.lairs(-1500, -1500, 1500, 1500, []).filter(l => !l.rare); assert.ok(plain.length > 50, 'seed ' + seed + ': the ordinary animal homes are still there');
  const keys = new Set(plain.map(l => l.key)); for (const l of L) assert.ok(!keys.has(l.key), 'a rare key equals an ordinary one');
}
const per = sp => area / Math.max(1, count[sp] || 0);
console.log('over', area, 'km²:', JSON.stringify(count), 'lands:', JSON.stringify(Object.fromEntries(Object.entries(land).map(([k, v]) => [k, [...v]]))));
console.log('  km² per home: dragon', per('dragon').toFixed(1), 'unicorn', per('unicorn').toFixed(1), 'fairy', per('fairy').toFixed(1));
assert.ok(count.dragon >= 3 && per('dragon') >= 4, 'dragons: ' + count.dragon + ' hoards, one per ' + per('dragon').toFixed(1) + ' km²');
assert.ok(count.unicorn >= 3 && per('unicorn') >= 2, 'unicorns: one per ' + per('unicorn').toFixed(1) + ' km²');
assert.ok(count.fairy >= 5 && per('fairy') >= .6, 'fairies: one per ' + per('fairy').toFixed(1) + ' km²');
assert.deepEqual([...land.dragon], ['mountain'], 'a dragon lives on a mountain');
console.log('all passed');
