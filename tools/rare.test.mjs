// The homes of the creatures of fairy tales (src/game/31_terrain.js RARE_LAIR, Terr.rare): node tools/rare.test.mjs
// Runs the generator without a browser: 1. a home follows from the seed alone, whatever was asked first; 2. dragons, unicorns and fairies
// are rare: counted over 200 km² of two worlds, a dragon's hoard is one per several km² and stands only on mountains, a unicorn's glade
// in a wood or a meadow, a fairy ring in a wood; 3. none of them is near the home or the street; 4. their keys never meet the keys of the
// 64-cell grid of ordinary animal homes and survive the save format (gx, gz in 16 bits each); 5. in worlds with the odds of the land
// (33_odds.js) fairies live over one of its fairy rings.
import assert from 'node:assert';
import { game, land } from './gen/lib.mjs';
const W = await game(), G = W, { RARE_LAIR, RARE_GX, ROAD, SLOT } = W;
const KM = 5000, S = 5 * KM, D = 1.5 * KM;   // 10 × 10 km around the home of each world (the towns of the generator make it a few minutes), 3 × 3 km for the order check
const worlds = [[1, 'mount', 'meadow', W.GFLOOR.gw], [2, 'forest', 'autumn', W.GENV.gw]];   // gw: the oldest world the game still makes (the floor, 75_seed.js GFLOOR) and a new one; both have the odds of the land
const count = {}, lands = {}; let area = 0, rings = 0;
for (const [seed, site, biome, gw] of worlds) {
  const mk = () => land(W, { seed, site: [site], biome, gw }).L.T, T = mk(); area += (2 * S / KM) ** 2;
  const L = T.rares(-S, -S, S, S, []);
  // 1. the same homes when another part of the world was asked first
  const T2 = mk(); T2.rares(0, -D, D, D, []); for (let i = 0; i < 300; i++) T2.at(i * 23 - D, i * 17 - D);
  const L2 = T2.rares(-D, -D, D, D, []), L1 = L.filter(l => l.x + 24 >= -D && l.x - 24 <= D && l.z + 24 >= -D && l.z - 24 <= D);
  assert.deepEqual(L2.map(l => [l.key, l.x, l.z, l.y, l.sp]).sort(), L1.map(l => [l.key, l.x, l.z, l.y, l.sp]).sort(), 'seed ' + seed + ': the rare homes depend on what was asked first');
  for (const l of L) {
    count[l.sp] = (count[l.sp] || 0) + 1;
    // 2. the land at the home
    T.at(l.x, l.z); const q = RARE_LAIR.find(r => r.sp === l.sp);
    if (q.odd) { const o = G.Odds.over(T, l.x - 1, l.z - 1, l.x + 1, l.z + 1, []).find(o => o.kind === q.odd && o.x === l.x && o.z === l.z); assert.ok(o, 'seed ' + seed + ': fairies away from a fairy ring of the odds'); rings++; T.at(l.x, l.z); }
    else assert.ok(q.ok(T) && !T.flat && !T.pool && T.at(l.x, l.z) >= G.WL0 + 3, 'seed ' + seed + ': a ' + l.sp + ' home on land that does not fit at ' + l.x + ',' + l.z);
    (lands[l.sp] || (lands[l.sp] = new Set())).add(T.m > .3 ? 'mountain' : T.f > .45 ? 'wood' : 'open');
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
console.log('over', area, 'km²:', JSON.stringify(count), 'lands:', JSON.stringify(Object.fromEntries(Object.entries(lands).map(([k, v]) => [k, [...v]]))));
console.log('  km² per home: dragon', per('dragon').toFixed(1), 'unicorn', per('unicorn').toFixed(1), 'fairy', per('fairy').toFixed(1));
assert.ok(count.dragon >= 3 && per('dragon') >= 4, 'dragons: ' + count.dragon + ' hoards, one per ' + per('dragon').toFixed(1) + ' km²');
assert.ok(count.unicorn >= 3 && per('unicorn') >= 2, 'unicorns: one per ' + per('unicorn').toFixed(1) + ' km²');
assert.ok(count.fairy >= 5 && per('fairy') >= .6, 'fairies: one per ' + per('fairy').toFixed(1) + ' km²');
assert.deepEqual([...lands.dragon], ['mountain'], 'a dragon lives on a mountain');
assert.ok(rings >= 5, 'fairies over the fairy rings of the odds: ' + rings);
console.log('all passed');
