// World seed strings (src/game/75_seed.js): node tools/seed.test.mjs
// GOLD is the promise to the players: a seed copied from any released build must give the same settings in every later build.
// Never edit or remove a GOLD line. A build that adds settings appends new lines made by that build.
import fs from 'node:fs';
import assert from 'node:assert';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), '../src/game/');
const read = f => fs.readFileSync(dir + f, 'utf8');
const { Seed } = new Function(read('75_seed.js') + '; return { Seed };')();
const GOLD = [
  // v116 (the first build with seed strings)
  ["01510000000100e203003423428921",0,{"type":"any","floors":2,"beds":3,"baths":2,"area":3,"extras":["furnish"],"lot":4,"water":["pool"],"outs":[],"yard":["terrace","flowers"],"trees":1,"fence":1,"roof":"any","style":"any","site":"any","biome":"any","town":1,"life":["pet","wild","people","alien","magic"]}],
  ["01c6efcdab0100e203003423428921",11259375,{"type":"any","floors":2,"beds":3,"baths":2,"area":3,"extras":["furnish"],"lot":4,"water":["pool"],"outs":[],"yard":["terrace","flowers"],"trees":1,"fence":1,"roof":"any","style":"any","site":"any","biome":"any","town":1,"life":["pet","wild","people","alien","magic"]}],
  ["01addae6070100e20300342342892100f001",520611546,{"type":"any","floors":2,"beds":3,"baths":2,"area":3,"extras":["furnish"],"lot":4,"water":["pool"],"outs":[],"yard":["terrace","flowers"],"trees":1,"fence":1,"roof":"any","style":"any","site":"any","biome":"any","town":1,"life":["pet","wild","people","alien","magic"]}],
  ["014bfffffffe48e483507636739261f8f00f",4294967295,{"type":"castle","floors":3,"beds":6,"baths":3,"area":7,"extras":["garage","furnish"],"lot":7,"water":["pool","pond"],"outs":["shed","hut","bath","green","gazebo"],"yard":["terrace","flowers"],"trees":2,"fence":2,"roof":"flat","style":"stone","site":["town","river","lake","sea","cliff","forest","island"],"biome":"mushroom","town":2,"life":["pet","wild","people","alien","magic"]}],
  ["0175010000303000a0cc0211",1,{"type":"japan","floors":1,"beds":1,"baths":1,"area":0,"extras":[],"lot":0,"water":[],"outs":[],"yard":[],"trees":0,"fence":0,"roof":"hip","style":"wood","site":["sea","cliff"],"biome":"sakura","town":0,"life":[]}],
];
const norm = P => JSON.stringify(Object.keys(P).sort().map(k => [k, P[k]]));
for (const [s, seed, P] of GOLD) {
  const r = Seed.dec(s);
  assert.ok(r.ok && !r.newer, 'golden seed is not read: ' + s);
  assert.equal(r.seed, seed, 'random part of ' + s);
  assert.equal(norm(r.P), norm(P), 'settings of ' + s);
  // every golden seed that this layout can still write comes out the same (a later build may write more bits, then only reading is promised)
  if (Seed.enc(P, seed).length === s.length) assert.equal(Seed.enc(P, seed), s);
}
// the layout itself: rows never move or change (the rows known when a golden build was made)
const LAYOUT_116 = 'site:s11:town,river,lake,sea,cliff,forest,island|biome:e6:any,meadow,snow,desert,tropic,autumn,sakura,savanna,swamp,mushroom|town:n3:0,2|life:s9:pet,wild,people,alien,magic|type:e5:any,cottage,villa,chalet,castle,japan|style:e4:any,brick,modern,wood,stone,log,paper|roof:e3:any,flat,gable,hip|floors:n3:1,3|area:n4:0,7|beds:n4:1,6|baths:n3:1,3|extras:s5:garage,furnish|lot:n4:0,7|fence:n3:0,2|trees:n3:0,2|yard:s6:terrace,flowers|water:s6:pool,pond|outs:s10:shed,hut,bath,green,gazebo|hi:n8:0,255';
{
  const old = LAYOUT_116.split('|').map(r => r.split(':'));
  assert.ok(Seed.F.length >= old.length, 'a row was removed from Seed.F');
  old.forEach(([k, tn, list], i) => {
    const f = Seed.F[i], now = f[1] === 'n' ? [f[3], f[4]].join(',') : f[3].join(',');
    assert.equal(f[0] + ':' + f[1] + f[2], k + ':' + tn, 'row ' + i + ' of Seed.F moved or changed');
    assert.ok(f[1] === 'n' ? now === list : now.startsWith(list), 'the list of "' + k + '" must only grow at its end');
  });
  for (const f of Seed.F) if (f[1] !== 'n') assert.ok(f[3].length + (f[1] === 's' ? 1 : 0) <= (f[1] === 's' ? f[2] : 1 << f[2]), 'no room left in "' + f[0] + '": add a new row instead');
}
// round trips over random settings
{
  let x = 12345; const rnd = n => { x = Math.imul(x ^ x >>> 15, 0x2c1b3c6d) + 0x9e3779b9 | 0; return (x >>> 8) % n; };
  for (let i = 0; i < 3000; i++) {
    const P = {};
    for (const [k, t, n, a, hi] of Seed.F) { if (k === 'hi') continue; P[k] = t === 'e' ? a[rnd(a.length)] : t === 'n' ? a + rnd(hi - a + 1) : k === 'site' && !rnd(4) ? 'any' : a.filter(() => rnd(2)); }
    const seed = (rnd(65536) * 65536 + rnd(65536)) >>> (rnd(2) ? 8 : 0), s = Seed.enc(P, seed), r = Seed.dec(s);
    assert.ok(r.ok && !r.newer); assert.equal(r.seed, seed); assert.equal(norm(r.P), norm(P)); assert.ok(Seed.looks(s)); assert.ok(Seed.looks(' ' + s.toUpperCase().replace(/(.{4})/g, '$1 ')));
    // any single wrong character is caught
    const p = rnd(s.length), c = '0123456789abcdef'[(parseInt(s[p], 16) + 1 + rnd(15)) % 16], bad = Seed.dec(s.slice(0, p) + c + s.slice(p + 1));
    assert.ok(!bad.ok, 'a typo went through: ' + s + ' @' + p);
  }
}
// a seed from a future build: more bits at the end, an unknown list entry, an unknown version
{
  const hex = b => b.map(x => x.toString(16).padStart(2, '0')).join(''), bytes = s => s.match(/../g).map(h => parseInt(h, 16)), fix = b => { b[1] = Seed.crc(b); return hex(b); };
  const [s, seed, P] = GOLD[1], b = bytes(s);
  const more = Seed.dec(fix(b.concat([0, 0, 0, 0x40])));
  assert.ok(more.ok && more.newer && more.seed === seed && norm(more.P) === norm(P), 'unknown settings must be ignored and reported');
  const pad = Seed.dec(fix(b.concat([0, 0, 0])));
  assert.ok(pad.ok && !pad.newer, 'zero padding is the same seed');
  const b2 = bytes(Seed.enc({ ...P, biome: 'any' }, seed)); b2[6] |= 0xf8; b2[7] |= 1;   // biome index 63: a biome this build does not know
  const unk = Seed.dec(fix(b2)); assert.ok(unk.ok && unk.newer && unk.P.biome === 'any');
  const v2 = b.slice(); v2[0] = 2; assert.equal(Seed.dec(fix(v2)).err, 'new');
  assert.equal(Seed.dec('hello').err, 'bad'); assert.equal(Seed.dec('').err, 'bad');
  // old number seeds and words are not taken for seed strings
  for (const t of ['520611546', '4294967295', '7', 'home', 'deadbeef', '20261129']) assert.ok(!Seed.looks(t), t);
  assert.equal(Seed.patch(s, { life: [] }), Seed.enc({ ...P, life: [] }, seed));
}
// the lists of the game are all known to the seed (a new option without a place in Seed.F would silently fall out of the seed)
{
  const arr = (f, name) => new Function('return ' + new RegExp('const ' + name + ' = (\\[[^\\]]*\\])').exec(read(f))[1])();
  const keys = (f, name) => { const m = new RegExp('const ' + name + ' = \\{([^\\n]*)').exec(read(f))[1]; return [...m.matchAll(/(\w+): \[/g)].map(x => x[1]); };
  const F = Object.fromEntries(Seed.F.map(f => [f[0], f[3]])), has = (k, ids) => { assert.ok(ids.length, 'list of ' + k + ' not found'); for (const id of ids) assert.ok(F[k].includes(id), '"' + id + '" is missing in the "' + k + '" row of Seed.F: add it at the END of the list'); };
  has('site', arr('31_terrain.js', 'SITES')); has('biome', arr('31_terrain.js', 'BIOMES')); has('life', arr('72_fauna.js', 'LIFE'));
  has('extras', keys('90_ui_start.js', 'EXTRAS')); has('yard', keys('90_ui_start.js', 'YARD')); has('water', keys('90_ui_start.js', 'WATER')); has('outs', keys('90_ui_start.js', 'OUTS'));
  const block = (f, name) => { const s = read(f), i = s.indexOf('const ' + name + ' = {'); return [...s.slice(i, s.indexOf('\n};', i)).matchAll(/^  (\w+): \{/gm)].map(x => x[1]); };
  has('type', block('40_house.js', 'HTYPES')); has('style', block('40_house.js', 'STYLES'));
  // every option of the start screen has a row
  const opts = [...read('90_ui_start.js').matchAll(/(?:\{ k: '|multi\(')(\w+)'/g)].map(x => x[1]);
  assert.ok(opts.length > 10); for (const k of opts) assert.ok(k in F || Seed.F.some(f => f[0] === k), 'start screen option "' + k + '" has no row in Seed.F');
}
console.log('seed: ok,', GOLD.length, 'golden seeds');
