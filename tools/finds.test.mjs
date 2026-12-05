// The book of finds (src/game/79_finds.js): node tools/finds.test.mjs
// A catalog of everything the player has seen for the first time, put together from the registers of the game. Checked here without a
// browser, on the game's own code:
//   · the book: every item of the library is a kind under its section and shelf of the catalog tree, every table of places is a shelf,
//     every kind has a name and a key of its own, and the counts of shelves and sections add up;
//   · the law of sight, in a small world of blocks: a body is seen when it looks big enough, lies in the view cone and nothing but
//     glass stands before it; a ship is seen from far and a cup only from near; a wall hides, a window does not;
//   · the hold: one glance is no find, half a second is, and a look that broke off starts again;
//   · the one signal: a find is recorded once, with the day, the hour and the place; a body named by the draw call of item models and
//     a place named by the hint line both end in Finds.see; nothing else in the game writes the records;
//   · places: every label the tables give is known by its text, with whatever the hint adds after ' · ', a settlement by how its
//     label begins; the hint line of the walk names the plain places from the same table the book lists;
//   · kept with the world: the records come back through the Ent store as they were, as the player's own kind; the legends an
//     older save had met go into the book.
import fs from 'node:fs';
import path from 'node:path';
import { game, ROOT } from './gen/load.mjs';
const W = await game(), { Finds: F, FINDS, FINDS_PLACES, PLACE_UI, CAT_TREE, Lib, Ent, Walk, World, MAT, makeInst, LEGENDS, Life } = W;
let bad = 0, n = 0; const ok = (c, ...m) => { n++; if (!c) { bad++; console.log('✗', ...m); } return c; };
F.say = () => { F.said = (F.said || 0) + F.fresh.length; F.fresh = []; };   // the message needs a page

// ---- 1. the book ----
F.book();
const labels = FINDS_PLACES.flatMap(p => p[2]().map(q => String(q[1])));
ok(F.kinds.length === Lib.items.length + new Set(labels).size, 'the book holds every item and every place (a label two tables give is one place)', F.kinds.length);
ok(new Set(F.kinds.map(k => k.key)).size === F.kinds.length, 'every kind has a key of its own');
for (const it of Lib.items) { const k = F.by.get(it.id); if (!ok(k && k.it === it && k.sh.k === it.cat && F.kinds[it.fi] === k, it.id, 'is not a kind under its shelf')) break; }
ok(F.secs.length === CAT_TREE.length + 1 && CAT_TREE.every((t, i) => F.secs[i].k === t[0] && F.secs[i].sh.length === t[3].length), 'the sections and shelves are those of the catalog tree, then the places');
for (const s of F.secs) {
  ok(s.e && s.n, s.k, 'a section has a picture and a name');
  ok(s.all === s.sh.reduce((a, q) => a + q.kinds.length, 0) && s.all > 0, s.k, 'a section counts its shelves');
  for (const sh of s.sh) ok(sh.n, sh.k, 'a shelf has a name');
}
for (const k of F.kinds) if (!ok(k.n && String(k.n).length > 1, k.key, 'has no name')) break;
ok(F.lab.size + F.pre.length === F.secs.at(-1).all, 'no two places share a label');
ok(F.count()[0] === 0 && F.count()[1] === F.kinds.length && F.count('animal')[1] === F.secs.find(s => s.k === 'animal').all && F.count(null, 'legend')[1] === Object.keys(LEGENDS).length, 'count: the book, a section, a shelf');

// ---- 2. the law of sight ----
const world = () => { const w = new World(200, 40, 40); w.insts = []; w.lot = null; return w; };
const eye = (x, y, z, fx, fy, fz, fov = 1.3) => { F.E = Float64Array.from([x, y, z, fx, fy, fz, fov / 2]); F.rays = 99; };
{
  const w = world(); F.reset(w); F.w = w;
  eye(10, 20, 20, 1, 0, 0);
  ok(F.sight(40, 20, 20, 2), 'a body 6 m ahead, 0.8 m across, in the open is seen');
  ok(!F.sight(40 + 200, 20, 20, 2), 'the same body 46 m away looks smaller than ' + FINDS.ANG + ' rad: not seen');
  ok(F.sight(190, 20, 20, 150), 'a ship is seen from where a cup is not');
  ok(!F.sight(14, 20, 20, .25) === false && !F.sight(40, 20, 20, .25), 'a cup is seen from a step away and not from 6 m');
  ok(!F.sight(-20, 20, 20, 2), 'a body behind the back is not seen');
  ok(!F.sight(20, 20, 39, 2), 'a body at the edge, outside the cone, is not seen');
  ok(F.sight(10.5, 20, 20.5, 2), 'the body the player stands in is seen whichever way they look');
  const wall = w.bid(MAT.brick, '#a05030'), glass = w.bid(MAT.glass, '#c0e0ff');
  for (let y = 10; y < 30; y++) for (let z = 10; z < 30; z++) w.put(25, y, z, wall);
  eye(10, 20, 20, 1, 0, 0);
  ok(!F.sight(40, 20, 20, 2), 'a wall hides the body');
  for (let y = 18; y < 23; y++) for (let z = 18; z < 23; z++) w.put(25, y, z, glass);
  eye(10, 20, 20, 1, 0, 0);
  ok(F.sight(40, 20, 20, 2), 'a window does not');
  F.rays = 0; ok(!F.sight(40, 20, 20, 2), 'no more rays this frame: the look waits for the next');
}

// ---- 3. the hold, the signal, a body through tick() ----
{
  const w = world(); F.reset(w); F.w = w; Walk.w = w; Walk.p = { x: 10, y: 18, z: 20 };
  Walk.cam = { eye: [10, 20, 20], f: [1, 0, 0], fov: 1.3 };
  const fox = Lib.byId.fox, inst = makeInst(fox, 30, 18, 20, 0); ok(fox._model, 'a body that was made has a model');
  const o = F.ball(inst, [0, 0, 0, 0]), m = fox._model;
  ok(Math.abs(o[0] - (30 + m.cw / 2)) < 1e-9 && Math.abs(o[1] - (18 + m.ch / 2)) < 1e-9 && Math.abs(o[2] - (20 + m.cd / 2)) < 1e-9 && o[3] === Math.max(m.cw, m.ch, m.cd) / 2, 'the middle and the radius of a body come from its matrix', o);
  const turned = F.ball(makeInst(fox, 30, 18, 20, 1), [0, 0, 0, 0]); ok(Math.abs(turned[0] - (30 + m.cd / 2)) < 1e-9 && Math.abs(turned[2] - (20 + m.cw / 2)) < 1e-9, 'also when it is turned', turned);
  F.body(inst); F.tick(.1, Walk.p);
  ok(!F.rec('fox'), 'one glance is no find');
  for (let i = 0; i < 3; i++) { F.body(inst); F.tick(.1, Walk.p); }
  ok(!F.rec('fox'), 'nor 0.3 s');
  for (let i = 0; i < 3; i++) { F.body(inst); F.tick(.1, Walk.p); }
  const r = F.rec('fox');
  ok(r && Math.abs(r.x - o[0]) <= .5 && Math.abs(r.z - o[2]) <= .5 && r.h === Life.h, 'held for ' + FINDS.HOLD + ' s it is a find, with the hour and the place', r);
  ok(F.count()[0] === 1 && F.count('animal')[0] === 1 && F.count(null, 'wild')[0] === 1, 'the counts of its shelf, its section and the book went up');
  ok(F.see('fox', 1, 2, 3) === false && F.rec('fox') === r && F.count()[0] === 1, 'a kind is found once');
  ok(F.see('no such kind', 0, 0, 0) === false && F.count()[0] === 1, 'what is in no register is no find');
  F.body(inst); ok(F.q.length === 0, 'a kind already found is not looked at again');
  // a look that breaks off starts again
  const cat = Lib.byId.cat || Lib.items.find(i => i.cat === 'pets'), ci = makeInst(cat, 30, 18, 20, 0);
  F.body(ci); F.tick(.1, Walk.p); F.tick(FINDS.GAP + 1, Walk.p); F.body(ci); F.tick(.1, Walk.p);
  ok(!F.rec(cat.id), 'a look that broke off for ' + (FINDS.GAP + 1) + ' s starts again');
  for (let i = 0; i < 6; i++) { F.body(ci); F.tick(.1, Walk.p); } ok(F.rec(cat.id), 'and then holds');
  // Aim-only rule: off-centre furniture is NOT auto-discovered until the crosshair/cursor aims directly at it
  const sofa = Lib.items.find(i => i.cat === 'sofa');
  const offSofa = makeInst(sofa, 26, 18, 8, 0);
  w.insts.push(offSofa);
  for (let i = 0; i < 8; i++) { F.body(offSofa); F.tick(.1, Walk.p); }
  ok(!F.rec(sofa.id), 'off-centre furniture not under crosshair is NOT passively discovered');
  const aimedSofa = makeInst(sofa, 26, 18, 19, 0);
  for (let i = 0; i < 8; i++) { F.body(aimedSofa); F.tick(.1, Walk.p); }
  ok(F.rec(sofa.id), 'furniture aimed at by crosshair IS discovered');
  // a body behind the back is drawn by nobody; even if named it is not found
  const owl = Lib.items.find(i => i.cat === 'birds'), bi = makeInst(owl, -40, 18, 20, 0);
  for (let i = 0; i < 8; i++) { F.body(bi); F.tick(.1, Walk.p); } ok(!F.rec(owl.id), 'a body out of view is not found');
  // another size of a known item is the kind of its id
  const big = Object.create(sofa); delete big.fi; ok(big.fi === sofa.fi);   // (shares the prototype's index)
  const sized = { id: 'fox', _model: fox._model }; F.has[fox.fi] = 0; F.body({ it: sized, M: inst.M }); ok(sized.fi === fox.fi && F.q.length === 1, 'an item made later is the kind of its id'); F.q.length = 0; F.has[fox.fi] = 1;
  F.tick(FINDS.SAY + 1, Walk.p); ok(F.said === 3 && F.fresh.length === 0, 'the three finds were said, no more often than every ' + FINDS.SAY + ' s', F.said);
}

// ---- 4. places ----
{
  const w = world(); F.reset(w); F.w = w; const p = { x: 5, y: 6, z: 7 };
  const twice = s => { F.T += 1; F.named(s, p); F.T += 1; F.named(s, p); };
  for (const [sh, , list] of FINDS_PLACES) for (const [id, label, starts] of list()) {
    const key = sh + '.' + id; if (!F.by.has(key)) { ok(F.lab.has(label), key, 'is left out without another place of the same label'); continue; }
    twice(starts ? label + 'Riverton 🏰 · 🏬 Centre' : label + ' · 120 m');
    if (!ok(F.rec(key), key, 'is not found by its label')) break;
  }
  ok(F.count('place')[0] === F.count('place')[1], 'every place of the book can be named');
  const r = F.rec('land.forest'); ok(r && r.x === 5 && r.y === 6 && r.z === 7, 'a place is found where the player stood');
  F.reset(w); F.w = w; F.T += 1; F.named(PLACE_UI.forest, p); ok(!F.rec('land.forest'), 'passing through is no find'); F.T += 1; F.named(PLACE_UI.forest, p); ok(F.rec('land.forest'), 'standing there is');
  twice('🧭 somewhere the book does not know'); twice(''); ok(F.count()[0] === 1, 'a name the book does not hold is no find');
  // the hint line and the book read the plain places from one table
  const walk = fs.readFileSync(path.join(ROOT, 'src/game/70_walk.js'), 'utf8'), wh = /\n  where\(\) \{[\s\S]*?\n  \},/.exec(walk);
  ok(wh && Object.keys(PLACE_UI).every(k => wh[0].includes('PLACE_UI.' + k)), 'Walk.where names the plain places from PLACE_UI');
  ok(wh && !/\btr\(/.test(wh[0]), 'and has no name of its own the book could not list');
  ok(/txt = this\.where\(\)/.test(walk), 'the hint line shows what Walk.where says');
}

// ---- 5. kept with the world ----
{
  const w = world(); F.reset(w); F.w = w;
  F.see('fox', 1234567, 20, -7654321); F.see('land.forest', 5, 6, 7); F.see('art_' + (Lib.items.find(i => i.cat === 'art').id.slice(4)), 100, 30, 200);
  const before = JSON.stringify([...F.got]), packed = Ent.pack(w);
  ok(Ent.kinds.finds.own === 1, 'the book is the player\'s own kind of the store');
  const copy = structuredClone(packed); F.reset(w); ok(F.count()[0] === 0, 'a new world starts with an empty book');
  Ent.load(copy, w);
  ok(JSON.stringify([...F.got].map(([k, r]) => [k, { ...r, h: Math.round(r.h * 10) / 10 }])) === JSON.stringify(JSON.parse(before).map(([k, r]) => [k, { ...r, u: 0, h: Math.round(r.h * 10) / 10 }])), 'the records come back as they were', [...F.got]);
  ok(F.count()[0] === 3 && F.has[Lib.byId.fox.fi] === 1 && F.count('animal')[0] === 1, 'and the counts with them');
  const mine = Ent.mine(packed); F.reset(w); Ent.load(null, w, mine); ok(F.count()[0] === 3, 'the player takes their book along (a guest, a world made again)');
  // the legends an older save had met
  const lg = Object.keys(LEGENDS)[0]; F.reset(w);
  Ent.load({ v: 1, k: { legends: Object.assign(Ent.cols([{ sp: lg, t: 50.5 }], { t: 10 }), { v: 1 }) } }, w);
  const r = F.rec(lg); ok(r && r.u === 1 && r.d === 2 && F.count(null, 'legend')[0] === 1, 'a legend met before the book is in the book, its place unknown', r);
  ok(Ent.kinds.legends.save().length === 0, 'and is kept in the book from now on');
}

// ---- 6. one signal, no rule of a kind ----
{
  const dir = path.join(ROOT, 'src/game'), src = Object.fromEntries(fs.readdirSync(dir).filter(f => f.endsWith('.js')).map(f => [f, fs.readFileSync(path.join(dir, f), 'utf8')]));
  for (const f in src) if (f !== '79_finds.js') ok(!/Finds\.(got|has|look|fresh)\b/.test(src[f]), f, 'reaches into the records of the book: a find is made by Finds.see');
  const it = src['62_items.js'];
  ok(!/Finds\.body\(/.test(it), 'drawInst and drawInstAnim never passively discover off-aim items');
  const own = src['79_finds.js'].replace(/\/\/[^\n]*/g, '');
  ok(!/\b(fox|dragon|legend|ship|plane)\b/i.test(own.replace(/'legend'/g, '')), 'the book names no kind of thing in its code');
  ok(!/\bseen\b/.test(src['72_legend.js'].replace(/\/\/[^\n]*/g, '').replace(/const seen = [^\n]*/, '').replace(/\bseen &&|&& seen\b|!seen\b/g, '')), 'the legends keep no record of their own');
  ok(/\baimFind\(sx, sy\)/.test(src['70_walk.js']) && /\bWalk\.aimFind\b/.test(src['79_finds.js']), 'bodies are discovered strictly when aimed at by crosshair/cursor (never passively by thumbnails, picker, or peripheral view)');
}

console.log(bad ? `finds: ${bad} of ${n} checks failed` : `finds: ${n} checks passed`);
process.exit(bad ? 1 : 0);
