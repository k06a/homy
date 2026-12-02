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
  // v118 (the first build with seed strings)
  ["01bc0000000100407c0000a019114a0c01",0,{"type":"any","floors":2,"beds":3,"baths":2,"area":3,"extras":["furnish"],"lot":4,"water":["pool"],"outs":[],"yard":["terrace","flowers"],"trees":1,"fence":1,"roof":"any","style":"any","site":"any","biome":"any","town":1,"life":["pet","wild","people","alien","magic"]}],
  ["0136efcdab0100407c0000a019114a0c01",11259375,{"type":"any","floors":2,"beds":3,"baths":2,"area":3,"extras":["furnish"],"lot":4,"water":["pool"],"outs":[],"yard":["terrace","flowers"],"trees":1,"fence":1,"roof":"any","style":"any","site":"any","biome":"any","town":1,"life":["pet","wild","people","alien","magic"]}],
  ["01f1dae6070100407c0000a019114a0c01800f",520611546,{"type":"any","floors":2,"beds":3,"baths":2,"area":3,"extras":["furnish"],"lot":4,"water":["pool"],"outs":[],"yard":["terrace","flowers"],"trees":1,"fence":1,"roof":"any","style":"any","site":"any","biome":"any","town":1,"life":["pet","wild","people","alien","magic"]}],
  ["01befffffffe00897c1088b0b399930cc3877f",4294967295,{"type":"castle","floors":3,"beds":6,"baths":3,"area":7,"extras":["garage","furnish"],"lot":7,"water":["pool","pond"],"outs":["shed","hut","bath","green","gazebo"],"yard":["terrace","flowers"],"trees":2,"fence":2,"roof":"flat","style":"stone","site":["town","river","lake","sea","cliff","forest","island"],"biome":"mushroom","town":2,"life":["pet","wild","people","alien","magic"]}],
  ["010c5634124800427c1c90a219114a0c01",1193046,{"type":"north","floors":2,"beds":3,"baths":2,"area":3,"extras":["furnish"],"lot":4,"water":["pool"],"outs":[],"yard":["terrace","flowers"],"trees":1,"fence":1,"roof":"gambrel","style":"falu","site":["lake","forest"],"biome":"snow","town":1,"life":["pet","wild","people","alien","magic"]}],
  ["01a9405489800044146020a319114a0c0101",9000000,{"type":"gadang","floors":2,"beds":3,"baths":2,"area":3,"extras":["furnish"],"lot":4,"water":["pool"],"outs":["bath"],"yard":["terrace","flowers"],"trees":1,"fence":1,"roof":"saddle","style":"carved","site":["island"],"biome":"tropic","town":1,"life":["pet","people"]}],
  ["01570100003000060014861188",1,{"type":"japan","floors":1,"beds":1,"baths":1,"area":0,"extras":[],"lot":0,"water":[],"outs":[],"yard":[],"trees":0,"fence":0,"roof":"hip","style":"wood","site":["sea","cliff"],"biome":"sakura","town":0,"life":[]}],
  // v173 (the "relief" row: landforms in sight of the house)
  ["01630903000100407c0000a019114a0c01000004",777,{"site":"any","biome":"any","town":1,"life":["pet","wild","people","alien","magic"],"type":"any","style":"any","roof":"any","floors":2,"area":3,"beds":3,"baths":2,"extras":["furnish"],"lot":4,"fence":1,"trees":1,"yard":["terrace","flowers"],"water":["pool"],"outs":[],"relief":["volcano"]}],
  ["01710a29351200447c0000a019114a0c0180001f",20261130,{"site":["town","sea"],"biome":"tropic","town":1,"life":["pet","wild","people","alien","magic"],"type":"any","style":"any","roof":"any","floors":2,"area":3,"beds":3,"baths":2,"extras":["furnish"],"lot":4,"fence":1,"trees":1,"yard":["terrace","flowers"],"water":["pool"],"outs":[],"relief":["canyon","cave","volcano","rift","sink"]}],
  ["01bc0500000001407c0000a019114a0c01000012",5,{"site":["mount"],"biome":"any","town":1,"life":["pet","wild","people","alien","magic"],"type":"any","style":"any","roof":"any","floors":2,"area":3,"beds":3,"baths":2,"extras":["furnish"],"lot":4,"fence":1,"trees":1,"yard":["terrace","flowers"],"water":["pool"],"outs":[],"relief":["cave","sink"]}],
  // v177: seeds of the house and of the lot beside the seed of the world
  ["01f63279060800411c0800a019114a0c0100000238b49600c42ed301",424242,{"site":["lake"],"biome":"meadow","town":1,"life":["pet","wild","people"],"type":"villa","style":"any","roof":"any","floors":2,"area":3,"beds":3,"baths":2,"extras":["furnish"],"lot":4,"fence":1,"trees":1,"yard":["terrace","flowers"],"water":["pool"],"outs":[],"relief":["cave"],"hs":1234567,"ls":7654321,"gh":0,"gl":0,"gw":0}],
  // v186: the way to the house
  ["018e78cf024000411c0400a019114a0c010000000000000000000000002020",184184,{"site":["forest"],"biome":"meadow","town":1,"life":["pet","wild","people"],"type":"cottage","style":"any","roof":"any","floors":2,"area":3,"beds":3,"baths":2,"extras":["furnish"],"lot":4,"fence":1,"trees":1,"yard":["terrace","flowers"],"water":["pool"],"outs":[],"relief":[],"hs":0,"ls":0,"gh":0,"gl":0,"gw":1,"way":"highway"}],
  // v189: the neighbours as a scale of seclusion
  ["01f21cdf020800411c0400a019114a0c01000000000000000000000000201001",188188,{"site":["lake"],"biome":"meadow","town":1,"life":["pet","wild","people"],"type":"cottage","style":"any","roof":"any","floors":2,"area":3,"beds":3,"baths":2,"extras":["furnish"],"lot":4,"fence":1,"trees":1,"yard":["terrace","flowers"],"water":["pool"],"outs":[],"relief":[],"hs":0,"ls":0,"gh":0,"gl":0,"gw":1,"way":"track","nb":"hamlet"}],
];
const norm = P => JSON.stringify(Object.keys(P).sort().map(k => [k, P[k]]));
// a golden seed knows the settings of its own build: the rows added later must read as "nothing chosen", the rest must be the same
const same = (now, P) => { for (const k in now) if (!(k in P)) assert.ok(Array.isArray(now[k]) ? !now[k].length : !now[k] || now[k] === 'any', 'the new setting "' + k + '" is not empty in an old seed'); return norm(Object.fromEntries(Object.keys(P).map(k => [k, now[k]]))) === norm(P); };
for (const [s, seed, P] of GOLD) {
  const r = Seed.dec(s);
  assert.ok(r.ok && !r.newer, 'golden seed is not read: ' + s);
  assert.equal(r.seed, seed, 'random part of ' + s);
  assert.ok(same(r.P, P), 'settings of ' + s);
  // every golden seed that this layout can still write comes out the same (a later build may write more bits, then only reading is promised)
  if (Seed.enc(P, seed).length === s.length) assert.equal(Seed.enc(P, seed), s);
}
// the layout itself: rows never move or change (the rows known when a golden build was made)
const LAYOUT_118 = 'site:s16:town,river,lake,sea,cliff,forest,island,mount|biome:e6:any,meadow,snow,desert,tropic,autumn,sakura,savanna,swamp,mushroom|town:n3:0,2|life:s9:pet,wild,people,alien,magic|type:e7:any,cottage,villa,chalet,castle,japan,west,north,south,asia,new,tudor,french,dutch,manor,nordic,izba,terem,medit,greek,riad,adobe,china,tropic,gadang,barnhouse,farm,victorian|style:e6:any,brick,modern,wood,stone,log,paper,stucco,falu,dark,clay,timber,white,pastel,grey,bamboo,carved|roof:e5:any,flat,gable,hip,mansard,gambrel,saddle|floors:n3:1,3|area:n4:0,7|beds:n4:1,6|baths:n3:1,3|extras:s5:garage,furnish|lot:n4:0,7|fence:n3:0,2|trees:n3:0,2|yard:s6:terrace,flowers|water:s6:pool,pond|outs:s10:shed,hut,bath,green,gazebo|hi:n8:0,255';
{
  const old = LAYOUT_118.split('|').map(r => r.split(':'));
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
    for (const [k, t, n, a, hi] of Seed.F) { if (k === 'hi' || Seed.LX[k]) continue; P[k] = t === 'e' ? a[rnd(a.length)] : t === 'n' ? a + rnd(hi - a + 1) : k === 'site' && !rnd(4) ? 'any' : a.filter(() => rnd(2)); if (Seed.HX[k] && rnd(2)) P[k] += rnd(64) << 6; }   // the generator numbers go on past 63 (the high rows ghx, glx, gwx)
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
  const all = Math.ceil((40 + Seed.F.reduce((n, f) => n + f[2], 0)) / 8);   // bytes of a seed with every row this build knows
  const more = Seed.dec(fix(b.concat(Array(all - b.length + 1).fill(0), [0x40])));
  assert.ok(more.ok && more.newer && more.seed === seed && same(more.P, P), 'unknown settings must be ignored and reported');
  const pad = Seed.dec(fix(b.concat([0, 0, 0])));
  assert.ok(pad.ok && !pad.newer, 'zero padding is the same seed');
  const b2 = bytes(Seed.enc({ ...P, biome: 'any' }, seed)); { let pos = 40; for (const f of Seed.F) { if (f[0] === 'biome') for (let i = 0; i < f[2]; i++) b2[pos + i >> 3] |= 1 << (pos + i & 7); pos += f[2]; } }   // the highest biome index: a biome this build does not know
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
  has('site', arr('31_terrain.js', 'SITES')); has('biome', arr('31_terrain.js', 'BIOMES')); has('life', arr('72_fauna.js', 'LIFE')); has('relief', arr('31_terrforms.js', 'RELIEF'));
  has('extras', keys('90_ui_start.js', 'EXTRAS')); has('yard', keys('90_ui_start.js', 'YARD')); has('water', keys('90_ui_start.js', 'WATER')); has('outs', keys('90_ui_start.js', 'OUTS'));
  // keys of an object literal of the game, read without running the game (every name it mentions is a stub)
  const obj = (f, name) => { const s = read(f), a = s.indexOf('const ' + name + ' = {') + name.length + 9, nl = s.indexOf('\n', a), end = s.slice(a, nl).trimEnd().endsWith('};') ? nl : s.indexOf('\n};', a) + 3, X = new Proxy(function () {}, { has: () => true, get: (t, k) => k === Symbol.unscopables ? undefined : k === Symbol.toPrimitive ? () => 0 : X, apply: () => X }); return Object.keys(new Function('X', 'with (X) { return ' + s.slice(a, end).replace(/;\s*$/, '') + ' }')(X)); };
  const types = obj('40_house.js', 'HTYPES'), groups = obj('40_house.js', 'HGROUPS'); assert.ok(types.length >= 22 && groups.length >= 5);
  has('type', types); has('type', groups); has('style', obj('40_house.js', 'STYLES')); has('roof', obj('40_house.js', 'ROOFS'));
  // every option of the start screen has a row
  const opts = [...read('90_ui_start.js').matchAll(/(?:\{ k: '|multi\(')(\w+)'/g)].map(x => x[1]);
  assert.ok(opts.length > 10); for (const k of opts) assert.ok(k in F || Seed.F.some(f => f[0] === k), 'start screen option "' + k + '" has no row in Seed.F');
}
console.log('seed: ok,', GOLD.length, 'golden seeds');
