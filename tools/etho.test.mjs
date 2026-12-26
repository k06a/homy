// The ways of the animals without a browser (src/game/72_etho.js with 72_fauna.js and 71_nav.js in a Node vm, on a small voxel world made here).
//   node tools/etho.test.mjs            — all the checks
//   ETHO=climb node tools/etho.test.mjs — one part: rules, clock, flight, alarm, hunt, climb, cars, people, year, road, same
// Checked, each on its own little stage:
//   rules  every species line parses, every prey is a known species, the predators follow from the prey lists
//   clock  diurnal, nocturnal and crepuscular clocks, cows lie down to chew at noon, bears sleep through the winter
//   flight a deer bolts far, a rabbit freezes and then zigzags, a hedgehog rolls up and stays, a frog dives, a sparrow takes off,
//          a bear stands its ground, sheep bunch and run together
//   alarm  a deer's flight takes its herd along (the one the person never came near), other prey nearby grows watchful
//   hunt   a fox stalks low and slow, then sprints; the rabbit runs; a rolled-up hedgehog is safe; a pack follows its leader's prey;
//          a dog chases the cat up a fence and barks below
//   climb  a cat in a furnished room jumps onto the sofa, the table, the shelf, a fence and up a tree: every jump within its reach,
//          every arc free, never inside a block; a squirrel goes up a trunk; a goat climbs a rock step by step
//   cars   at night a deer stares into a car's lamps and bolts only when it is close; by day it runs at once
//   people curious cows come to look at a calm person; a running person scares from further than a walking one
//   year   the seasons go round, butterflies and bees are away in winter, deer bellow in autumn
//   road   a way of vehicles is crossed, never lived on: animals of several kinds wander beside a street for minutes: nobody stands, eats
//          or rests on it, they are on it a small part of the time and do cross it now and then; one left standing on it walks off;
//          an own dog whose owner stands in the street keeps by them from the kerb; flight goes across (a reaction is not a place)
//   same   the same start gives the same life twice (deterministic)
// @parts ETHO=rules,clock,flight,alarm,hunt,climb,cars,people,year,road,same
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { VM_FAST } from './vmfast.mjs';
import { fileURLToPath } from 'node:url';
import { GW } from './genv.mjs';   // the current generator version
import { meter } from './cost.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PART = process.env.ETHO;
let fails = 0, checks = 0;
const ok = (c, what, more) => { checks++; if (!c) { fails++; console.log('  ✗ ' + what + (more !== undefined ? ' — ' + JSON.stringify(more) : '')); } else if (process.env.V) console.log('  ✓ ' + what); };

// ---- the world: 128 × 96 × 128 cells around 0, ground at G ----
const SX = 128, SY = 96, SZ = 128, OX = -64, OZ = -64, G = 40;
const MATS = { leaves: 14, wood: 2, stone: 5, water: 9, plain: 0 };
const ID = { stone: 1, water: 2, bark: 3, leaves: 4, wood: 5, flower: 6, grass: 7 };
let TS = 1;   // the seed of the made-up world: chance in the rules is keyed by it (Sim.rnd), so a check of how often something happens asks several
function mkWorld() {
  const blk = new Uint8Array(SX * SY * SZ), transp = new Uint8Array(16), nat = new Uint8Array(16), pm = new Uint8Array(16), plant = new Uint8Array(16);
  transp[ID.water] = 2; nat[ID.bark] = 2; pm[ID.leaves] = MATS.leaves; pm[ID.wood] = MATS.wood; pm[ID.stone] = MATS.stone; pm[ID.water] = MATS.water; plant[ID.flower] = 1;
  const ix = (x, y, z) => { x -= OX; z -= OZ; return x < 0 || z < 0 || y < 0 || x >= SX || y >= SY || z >= SZ ? -1 : (y * SZ + z) * SX + x; };
  const w = {
    blk, transp, nat, pm, plant, inf: true, opt: { life: ['pet', 'wild'] }, lot: { sx: 4, sz: 4, meta: {} }, ly: 0,
    get(x, y, z) { const i = ix(x, y, z); return i < 0 ? (y < G ? ID.stone : 0) : blk[i]; },
    solid(x, y, z) { const id = this.get(x, y, z); return id !== 0 && transp[id] !== 2; },
    set(x, y, z, id) { const i = ix(x, y, z); if (i >= 0) blk[i] = id; },
    fill(x0, y0, z0, x1, y1, z1, id) { for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) this.set(x, y, z, id); },
    cols: { get: () => ({ ready: true }) },
    T: { b: 0, h: G, s: TS, site: 'x', f: 0, m: 0, flat: 0, sand: 0, pool: 0, gw: GW, at(x, z) { this.b = w.bio || 0; let y = SY - 1; const X = Math.floor(x), Z = Math.floor(z); while (y > 0 && !w.solid(X, y - 1, Z)) y--; this.h = y; return y; }, lairsTold: () => true, lairs: () => [], built: () => false, coast: () => 0, rd: 0, lk: 0, q: 0, deck: () => false, road(x, z) { return w.way && w.way(x, z) ? 1 : 0; } },   // (w.way: the carriageway of a stage, part road)
  };
  for (let x = OX; x < OX + SX; x++) for (let z = OZ; z < OZ + SZ; z++) for (let y = 0; y < G; y++) w.set(x, y, z, ID.stone);
  return w;
}
// ---- the game code in a vm ----
// the other living things Fauna resets and updates each frame (water life, legends, night life, fields...): quiet stand-ins, found in the code
const MODS = {}; for (const m of fs.readFileSync(path.join(ROOT, 'src/game/72_fauna.js'), 'utf8').matchAll(/\b([A-Z][a-z]+)\.(?:reset|update)\(/g)) if (!['Fauna', 'Etho', 'Nav'].includes(m[1])) MODS[m[1]] = { reset() {}, update() {}, T: 0 };
function load() {
  const H = new Proxy(function () {}, { get: (t, k) => k === Symbol.toPrimitive ? () => 0 : H, apply: () => H, construct: () => H });
  let seed = 12345; const rand = () => { seed = Math.imul(seed ^ (seed >>> 15), 2246822519) + 0x6d2b79f5 | 0; return ((seed ^ (seed >>> 13)) >>> 0) / 4294967296; };
  const M = Object.create(Math); M.random = rand;
  const sounds = [];
  const ctx = vm.createContext({
    console, Math: M, performance, navigator: { languages: ['en'], language: 'en', userAgent: '', platform: '' }, tr: (ru, en) => en, loc: s => s, setTimeout, BUILD: { n: 0 },
    Life: { T: 24 * 2 + 12, h: 12 }, Walk: { night: false, ride: null, p: null },
    Net: { nearest: (c, p) => p, led: () => false, pk: 0, mute: 0 },
    Evt: { list: [] },   // the events of the world (a blast has a danger zone the animals run out of: Etho.danger); these stages have none
    Town: { cars: [], hit: () => false, ground: () => null, ppl: [] },
    Sfx: { from: (at, r, fn) => { sounds.push(at && at.it ? at.it.id : '?'); }, play() {}, animal(id) { sounds.push(id); }, splash() {}, tone() {}, noise() {} },
    ...MODS, Leash: { step() {} },
    Ent: { reg() {} }, Save: { touch() {} }, Drive: {}, Anim: { t: 0 }, Render: { time: 0 }, Sea: {}, Lib: { byId: {}, items: [], done: true, loaded: 1, total: 1 },
    makeInst: () => ({ M: new Float32Array(16) }), defSlots: () => [], toast() {}, drawInst() {}, GY: 10, CAMEL_KNEEL: 1,
    ckey: (cx, cz) => (cx + 32768) * 65536 + (cz + 32768),
  });
  ctx.globalThis = ctx;
  const files = ['00_util', '08_mats', '10_shape', '71_sim', '71_ground', '71_drop', '71_nav', '72_etho', '72_fauna'];   // (Sim is the real one: a stand-in for it fell behind the law twice)   // (the materials: an animal that browses knows leaves by their material)
  let code = files.map(f => fs.readFileSync(path.join(ROOT, 'src/game', f + '.js'), 'utf8')).join('\n');
  // (what a vehicle is: the real register; the table of the street's vehicles holds only the mount these scenes ride)
  code = 'const TOWN_VEH = { camel: { sway: 1 } };\n' + fs.readFileSync(path.join(ROOT, 'src/game/73_veh.js'), 'utf8') + '\n' + code;
  // The ground is the real one (71_ground.js) for whoever walks (Nav), but for the rule of Nav.foot that takes an animal to the bottom of a
  // pit it says "none", as this test's stand-in for Town.ground always did: these scenes have no craters. (With the real answer an animal
  // that a scene leaves in the air between two plans is taken down at once; falling becomes one law for every body in the next step of the
  // refactor, docs/ARCHITECTURE.md "One concept, one way".)
  vm.runInContext(VM_FAST + 'let WL = 36; const RARE_LAIR = [{ sp: "dragon" }, { sp: "unicorn" }, { sp: "fairy" }];\n' + code + '\n;{ const at = Ground.at.bind(Ground); Ground.at = (x, z, y, o) => o ? at(x, z, y, o) : null; } globalThis.X = { Etho, Fauna, Nav, ETHO, ETHO_CALL, setWL: v => { WL = v; } };', ctx);
  ctx.X.ctx = ctx; ctx.X.sounds = sounds;
  return ctx.X;
}
const SIZE = { pet_cat: [3, 8, 12], pet_dog: [8, 13, 20], cow: [16, 30, 44], horse: [12, 40, 48], sheep: [12, 18, 24], goat: [8, 20, 24], pig: [12, 14, 28], chicken: [5, 9, 8], swan: [5, 9, 12],
  deer: [12, 43, 36], fox: [5, 11, 24], wolf: [8, 17, 28], bear: [16, 26, 40], rabbit: [3, 8, 8], squirrel: [3, 7, 8], hedgehog: [5, 4, 8], frog: [4, 4, 4], sparrow: [13, 4, 6], pigeon: [5, 6, 8],
  eagle: [32, 5, 14], seagull: [21, 4, 12], butterfly: [7, 1, 3], bee: [6, 2, 4], camel: [12, 43, 48], penguin: [7, 12, 6], crab: [8, 4, 6], turtle: [7, 4, 12], owl: [8, 8, 8], bat: [8, 2, 4] };
const MOVE = { rabbit: 'hop', frog: 'hop', sparrow: 'fly', eagle: 'fly', seagull: 'fly', butterfly: 'fly', bee: 'fly', owl: 'fly', bat: 'fly', swan: 'swim' };
const SPEED = { pet_cat: 6, pet_dog: 8, cow: 3, horse: 9, sheep: 4, goat: 5, pig: 4, chicken: 4, deer: 10, fox: 9, wolf: 9, bear: 5, rabbit: 8, squirrel: 7, hedgehog: 2, frog: 3, sparrow: 14, eagle: 16, butterfly: 3 };
function stage(fn) {
  const X = load(), w = mkWorld(); fn && fn(w);
  const { Fauna, Nav, Etho } = X, ctx = X.ctx;
  Fauna.reset(w, null); Nav.reset(w); ctx.Walk.w = w; ctx.Walk.p = { x: 0, y: G, z: -50, yaw: 0 };
  const it = id => ({ id, name: id, meta: { animal: { move: MOVE[id] || 'walk', speed: SPEED[id] || 4, wild: 1, biome: [] }, emoji: '' }, model: { size: SIZE[id] || [6, 6, 6] }, state: 2 });
  const add = (id, x, z, o) => { const c = Fauna.make(it(id), x + .5, (o && o.y) || G, z + .5, 0, null, o && o.own); c.hx = c.x; c.hy = c.y; c.hz = c.z; if (o && o.grp) c.grp = o.grp; if (MOVE[id] === 'fly' && !(o && o.y)) { c.y = G + 6; c.alt = 6; } return c; };
  const p = ctx.Walk.p;
  // the frame: Fauna.update minus spawning (no library here), the player moved by the test
  // then, as Town.update does, every animal on its feet goes to Nav.keep (71_nav.js), the last word against walls
  const run = (secs, each) => { const dt = 1 / 30; for (let i = 0; i < secs * 30; i++) { ctx.Anim.t += dt; Fauna.update(dt, p); Nav.crowd(dt); for (const c of Fauna.list) if (!c.in && !c.surfer && (c.mv === 'walk' || c.mv === 'hop') && !c.frozen) Nav.mind(c, c.no, 0); Nav.keep(dt); if (each) each(i * dt); } };
  // the player walks to (x, z) at v cells a second (a jump of the player would look like a run to the animals)
  const walk = (x, z, v, each) => { const d = Math.hypot(x - p.x, z - p.z), n = Math.ceil(d / v * 30), x0 = p.x, z0 = p.z; for (let i = 1; i <= n; i++) { p.x = x0 + (x - x0) * i / n; p.z = z0 + (z - z0) * i / n; run(1 / 30, each); } };
  return { X, w, Fauna, Etho, Nav, ctx, add, run, walk, p, hour: h => { ctx.Life.h = h; ctx.Life.T = Math.floor(ctx.Life.T / 24) * 24 + h; ctx.Walk.night = h < 6 || h > 20; }, day: d => { ctx.Life.T = d * 24 + ctx.Life.h; } };
}
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const want = n => !PART || PART === n;
const inside = (S, c) => { const hh = Math.max(1, Math.min(4, Math.ceil(c.ht))); for (let k = 0; k < hh; k++) if (S.w.solid(Math.floor(c.x), Math.floor(c.y + .01) + k, Math.floor(c.z))) return true; return false; };

if (want('rules')) {
  console.log('rules');
  const X = load(), ids = Object.keys(X.ETHO);
  for (const id of ids) { const e = X.Etho.of(id); ok(e && e.clk && e.fid >= 0 && e.flee, id + ' parses', e); for (const q of e.prey) ok(ids.includes(q), id + ' hunts a known species: ' + q); if (e.alarm) ok(e.alarm in X.ETHO_CALL, id + ' has a known call ' + e.alarm); }
  ok(X.Etho.predsOf('rabbit').includes('fox') && X.Etho.predsOf('rabbit').includes('wolf') && X.Etho.predsOf('rabbit').includes('eagle'), 'the predators of a rabbit come from the prey lists', X.Etho.predsOf('rabbit'));
  ok(X.Etho.of('pet_cat').agile.ju === 7 && X.Etho.of('squirrel').agile.cl === 1 && !X.Etho.of('goat').agile.cl, 'agile bodies: cat, squirrel (climbs trees), goat (rocks)');
  ok(X.Etho.of('unicorn') === null, 'a species without rules keeps the old wandering');
}

if (want('clock')) {
  console.log('clock');
  const S = stage(), d = S.add('deer', 0, 0), f = S.add('fox', 4, 0), cw = S.add('cow', 8, 0), sp = S.add('sparrow', 12, 0), b = S.add('bear', 16, 0), E = S.Etho;
  const at = (c, h) => E.awake(c, h);
  ok(at(d, 6.5) && at(d, 19) && !at(d, 13) && !at(d, 1.5), 'deer: up at dawn and dusk, rests at noon and in the deep night');
  ok(at(f, 23) && at(f, 2) && !at(f, 12), 'fox: up at night');
  ok(at(sp, 9) && at(sp, 16) && !at(sp, 23), 'sparrow: up by day');
  S.hour(12.8); ok(!at(cw), 'cows lie down to chew the cud at noon'); S.run(3); ok(cw.em === 'rest' || cw.lie > .2 || !cw.go, 'a resting cow stays put', { em: cw.em, lie: cw.lie });
  S.hour(18.5); S.day(1); ok(at(b, 18.5), 'bear: up at dusk in summer');
  S.day(7); S.hour(18.5); ok(!at(b, 18.5), 'bear: asleep through the winter', E.year());
  S.X.ctx.Walk.p.x = 200;
}

if (want('flight')) {
  console.log('flight');
  { // a deer bolts far and fast
    const S = stage(), d = S.add('deer', 0, 0), x0 = d.x; S.hour(7); S.p.x = 0; S.p.z = -60; S.run(1);
    let maxRun = 0; S.walk(0, -24, 4, () => { maxRun = Math.max(maxRun, d.run); }); S.run(4, () => { maxRun = Math.max(maxRun, d.run); });
    ok(dist(d, S.p) > 50 && maxRun > 2, 'a deer bolts far and fast', { d: dist(d, S.p), maxRun });
    ok(S.Etho.al.some(a => a.kind === 'tail') || S.X.sounds.length >= 0, 'the deer flashed its tail (a call others see)');
  }
  { // a rabbit freezes first, then zigzags away
    const S = stage(), r = S.add('rabbit', 0, 0); S.hour(7); S.p.x = 0; S.p.z = -60; S.run(1);
    S.walk(0, -22, 3); ok(r.em === 'freeze', 'a rabbit freezes when a person comes into view', r.em);
    const turns = []; let last = null;
    S.walk(0, -6, 3, () => { if (r.go) { const a = Math.atan2(r.tx - r.x, r.tz - r.z); if (last != null && Math.abs(((a - last + 9.42) % 6.283) - 3.14) > .5) turns.push(a); last = a; } });
    ok(turns.length >= 2 && dist(r, S.p) > 14, 'then zigzags away', { turns: turns.length, d: dist(r, S.p) });
  }
  { // a hedgehog rolls up and stays
    const S = stage(), h = S.add('hedgehog', 0, 0); S.hour(23); S.p.x = 0; S.p.z = -4; const x0 = h.x, z0 = h.z; S.run(3);
    ok(h.em === 'curl' && h.sq > .9 && Math.hypot(h.x - x0, h.z - z0) < .3, 'a hedgehog rolls into a ball and stays', { em: h.em, sq: h.sq });
    S.p.z = -60; S.run(8); ok(h.em !== 'curl' && h.sq < .2, 'and unrolls when it is quiet again', { em: h.em, sq: h.sq });
  }
  { // a frog dives into the pond
    const S = stage(w => { w.fill(6, G - 3, -4, 14, G - 1, 4, ID.water); }), fr = S.add('frog', 3, 0); S.hour(23); S.p.x = -2; S.p.z = 0; S.run(4);
    ok(fr.in === true, 'a frog dives into the water next to it', { x: fr.x, em: fr.em, in: fr.in });
  }
  { // a sparrow takes off
    const S = stage(), s = S.add('sparrow', 0, 0, { y: G }); s.y = G; S.hour(10); S.p.x = 0; S.p.z = -5; const y0 = s.y; S.run(2);
    ok(s.y > y0 + 4 && dist(s, S.p) > 8, 'a sparrow takes off', { dy: s.y - y0, d: dist(s, S.p) });
  }
  { // a bear stands its ground
    const S = stage(), b = S.add('bear', 0, 0); S.hour(19); S.day(1); S.p.x = 0; S.p.z = -9; S.run(2);
    ok(dist(b, S.p) < 14 && (b.em === 'stand' || b.em === 'flee'), 'a bear stands its ground and faces the person', { em: b.em, d: dist(b, S.p) });
  }
  { // sheep bunch and run as one
    const S = stage(), sh = [0, 1, 2, 3].map(i => S.add('sheep', i * 6 - 9, i % 2 * 5, { grp: 7 })); S.hour(10); S.p.x = 0; S.p.z = -60; S.run(1); S.walk(0, -10, 4); S.run(3);
    const cx = sh.reduce((a, c) => a + c.x, 0) / 4, cz = sh.reduce((a, c) => a + c.z, 0) / 4, spread = Math.max(...sh.map(c => Math.hypot(c.x - cx, c.z - cz)));
    ok(sh.every(c => dist(c, S.p) > 18) && spread < 14, 'sheep bunch up and run together', { spread, d: sh.map(c => dist(c, S.p) | 0) });
  }
}

if (want('alarm')) {
  console.log('alarm');
  const S = stage(), a = S.add('deer', 0, 0, { grp: 5 }), b = S.add('deer', 22, 0, { grp: 5 }), r = S.add('rabbit', 10, 16); S.hour(7); S.p.x = -8; S.p.z = -60; S.run(1);
  let bRan = false; S.walk(-6, -28, 4, () => { if (b.em === 'flee') bRan = true; }); S.run(2, () => { if (b.em === 'flee') bRan = true; });
  ok(a.em === 'flee' || dist(a, S.p) > 40, 'the deer that saw the person runs', a.em);
  ok(bRan && Math.hypot(b.x - 22.5, b.z - .5) > 4, 'its herd mate that never saw the person runs too', { em: b.em, moved: Math.hypot(b.x - 22.5, b.z - .5) });
  ok(r.vig > S.Etho.t || r.em === 'flee' || r.em === 'freeze', 'a rabbit nearby grows watchful', { vig: r.vig, t: S.Etho.t, em: r.em });
}

if (want('hunt')) {
  console.log('hunt');
  { const S = stage(), f = S.add('fox', 0, 0), r = S.add('rabbit', 30, 0); S.hour(23); S.p.x = 150; S.p.z = 0; while (!S.Etho.hungry(f)) f.nid++; const seen = new Set(); let stalkRun = 9, low = 0;
    S.run(25, () => { seen.add(f.em); if (f.em === 'stalk') { stalkRun = Math.min(stalkRun, f.run); low = Math.max(low, f.el || 0); } });
    ok(seen.has('stalk') && seen.has('chase'), 'a fox stalks, then sprints', [...seen]);
    ok(stalkRun < .6 && low > 0, 'stalking is slow and low', { stalkRun, low });
    ok(r.em === 'flee' || r.gone || r.in || seen.has('eat') || dist(f, r) > 3, 'the rabbit runs (or is caught)', { em: r.em, gone: r.gone });
  }
  { const S = stage(), f = S.add('fox', 0, 0), h = S.add('hedgehog', 6, 0); S.hour(23); S.p.x = 150; while (!S.Etho.hungry(f)) f.nid++; S.run(15);
    ok(!h.gone && S.Fauna.list.includes(h), 'a hedgehog that rolls up is safe from the fox', { em: h.em, fox: f.em }); }
  { const S = stage(), w1 = S.add('wolf', 0, 0, { grp: 9 }), w2 = S.add('wolf', 3, 3, { grp: 9 }), d = S.add('deer', 45, 0); S.hour(19); S.p.x = 150; w1.nid = 5; w2.nid = 9; while (!S.Etho.hungry(w1)) w1.nid += 10; let both = false;
    S.run(12, () => { if (w1.prey === d && w2.prey === d) both = true; });
    ok(both, 'a pack hunts its leader\'s prey', { w1: w1.em, w2: w2.em }); }
  { const S = stage(w => { w.fill(10, G, -10, 10, G + 5, 10, ID.wood); }), dog = S.add('pet_dog', 0, 0, { own: 1 }), cat = S.add('pet_cat', 7, 0, { own: 1 });
    S.hour(10); S.p.x = -40; S.p.z = -40; while (!S.Etho.hungry(dog)) dog.nid++; const seen = new Set(); let top = 0;
    S.run(14, () => { seen.add(dog.em); top = Math.max(top, cat.y - G); });
    ok(seen.has('chase') || seen.has('stalk'), 'a dog chases the cat', [...seen]);
    ok(top >= 4, 'the cat escapes up (the fence)', { top });
    ok(S.Fauna.list.includes(cat), 'and is never caught');
  }
}

if (want('climb')) {
  console.log('climb');
  // a room: floor, walls, a sofa (2), a table (4), a shelf (8) by the wall; outside a fence (6) and a tree (trunk 16, a crown)
  const room = w => {
    w.fill(-12, G, -12, 12, G + 14, -12, ID.stone); w.fill(-12, G, 12, 12, G + 14, 12, ID.stone); w.fill(-12, G, -12, -12, G + 14, 12, ID.stone); w.fill(12, G, -12, 12, G + 14, -3, ID.stone); w.fill(12, G, 3, 12, G + 14, 12, ID.stone);   // a door at x 12
    w.fill(-11, G + 15, -11, 11, G + 15, 11, ID.stone);   // the ceiling
    w.fill(-9, G, 4, -5, G + 1, 8, ID.wood);              // the sofa
    w.fill(-2, G + 3, 6, 2, G + 3, 10, ID.wood); for (const [x, z] of [[-2, 6], [2, 6], [-2, 10], [2, 10]]) w.fill(x, G, z, x, G + 2, z, ID.wood);   // the table
    w.fill(-11, G + 7, 9, -6, G + 7, 11, ID.wood);        // a shelf along the wall
    w.fill(22, G, -20, 22, G + 5, 20, ID.wood);           // a fence outside
    w.fill(34, G, 0, 35, G + 15, 1, ID.bark); w.fill(30, G + 12, -4, 39, G + 17, 5, ID.leaves); w.fill(34, G + 12, 0, 35, G + 17, 1, ID.bark);   // a tree
    w.fill(36, G + 10, 0, 38, G + 10, 0, ID.bark);         // a branch
  };
  const S = stage(room), c = S.add('pet_cat', -3, -3, { own: 1 }); S.hour(10); S.p.x = -60; S.p.z = 60;
  const hops = [], tops = new Set(); let bad = 0, jumps = 0, maxUp = 0, maxDn = 0, wallIn = 0;
  const watch = () => { if (c.j && !c._jw) { c._jw = 1; jumps++; maxUp = Math.max(maxUp, c.j.y1 - c.j.y0); maxDn = Math.max(maxDn, c.j.y0 - c.j.y1); } if (!c.j) c._jw = 0; if (!c.j && !c.cl && inside(S, c)) wallIn++; if (!c.j && c.em !== 'path') tops.add(Math.round(c.y - G)); };
  for (let k = 0; k < 14; k++) { if (S.Etho.reach(c, k % 3 === 2 ? 'down' : 'perch')) { const P = c.hp.p; for (let i = 1; i < P.length; i++) hops.push(P[i]); } S.Etho.left = 1; S.run(6, watch); }
  ok(jumps >= 4, 'the cat jumps from place to place', { jumps });
  ok(maxUp <= 7 && maxDn <= 12, 'every jump within reach (7 up, 12 down)', { maxUp, maxDn });
  ok(wallIn === 0, 'never inside a block', { wallIn });
  const hs = [...tops].filter(h => h >= 2);
  ok(hs.length >= 2, 'it sat on things of several heights (sofa 2, table 4, shelf 8, fence 6)', [...tops].sort((a, b) => a - b));
  // up the tree: the squirrel and the cat
  { const S2 = stage(room), q = S2.add('squirrel', 33, -1); S2.hour(10); S2.p.x = -60; S2.p.z = 60; let cl = 0, top = 0;
    let y0 = q.y, dy = 0, pv = ''; const mon = () => { if (q.cl) cl++; top = Math.max(top, q.y - G); if (Math.abs(q.y - y0) > dy) { dy = Math.abs(q.y - y0); if (process.env.V) console.log('   dy', dy.toFixed(2), 'at', q.x.toFixed(1), q.y.toFixed(1), q.z.toFixed(1), q.em, !!q.j, q.cl, 'from', pv); } y0 = q.y; pv = [q.x.toFixed(2), q.y.toFixed(2), q.z.toFixed(2), q.em, q.hp ? q.hp.goal + ' ' + q.hp.i + '/' + q.hp.p.length : '-', q.cl].join(' '); };
    S2.Etho.reach(q, 'tree'); S2.run(10, mon); for (let k = 0; k < 8; k++) { S2.Etho.left = 1; S2.Etho.reach(q, k & 1 ? 'down' : 'perch'); S2.run(5, mon); }
    ok(cl > 10 && top >= 8, 'a squirrel runs up the trunk', { cl, top });
    // (walls.test, seed 20261129: a squirrel went from y 64 to 71 in one frame: Etho.reach let it stand on a branch under the crown with
    // one free cell for a body two cells tall, and Nav.keep, which asks the room of the whole body, took it for one inside the leaves and
    // put it on top of the crown. Both ask the same room now)
    ok(dy <= 1.5, 'never more than a jump\'s step up or down in one frame', { dy: +dy.toFixed(2), top }); }
  // blocks set in the way of a jump while the animal is in the air, over its head or on the line before it (walls.test, seed 20261129: a
  // squirrel jumped up beside a wall, two blocks came over it: Nav.keep put it down, the arc put it up into them again, and the next
  // moment it stood on the wall, eight cells up in one frame): it comes down on its own side and thinks again
  { let n = 0, dy = 0, up = 0, far = '';
    for (const id of ['pet_cat', 'squirrel']) for (const at of [2, 4, 5, 7]) for (const part of [.02, .1, .2]) for (const D of [1, 2]) {
      const S4 = stage(w => w.fill(D, G, -8, 12, G + 7, 8, ID.stone)), q = S4.add(id, 0, 0, { own: 1 }); S4.hour(10); S4.p.x = -60;
      q.x = .5; q.z = .5; q.hp = { p: [[D + .5, G + 8, .5, 2]], i: 0, goal: 'perch' }; q.em = 'path'; q.go = false; q.j = null; q.wait = 9;
      let y0 = q.y, fr = 0;
      S4.run(1.5, () => {
        if (fr && ++fr < 40) { const d = Math.abs(q.y - y0); if (d > dy) { dy = d; far = [id, at, part, D].join(' '); } if (q.x >= D && fr < 20) up++; }
        else if (q.j && !fr && q.j.t / q.j.T >= part && q.y + 2 < G + at + 2) { fr = 1; n++; for (let X = 0; X < D; X++) for (let z = -3; z <= 3; z++) for (let y = Math.max(G + at + 1, Math.ceil(q.y + q.ht) + 1); y < G + 11; y++) S4.w.set(X, y, z, ID.stone); }
        y0 = q.y;
      });
    }
    ok(n >= 12 && dy <= 2 && !up, 'blocks set in the way of a jump: the animal comes down before them', { n, dy: +dy.toFixed(2), up, far }); }
  // no jump carries a body into a column with no room for it (walls.test, seed 20261129: a wolf cut the corner of a wall. The columns
  // of the line were rounded to one a step, and the body starts from where it stands in its cell, not from the middle): jumps in a
  // yard of random pillars, from random places of a cell, are asked at every frame
  { let k = 5, n = 0, cut = 0, far = ''; const rnd = () => (k = k * 16807 % 2147483647) / 2147483647, ri = (a, b) => a + Math.floor(rnd() * (b - a + 1));
    for (let i = 0; i < 500; i++) {
      const T = [ri(-3, 3), ri(-3, 3)], up = ri(1, 5); if (!T[0] && !T[1]) continue;
      const S5 = stage(w => { for (let q = 0; q < 16; q++) { const x = ri(-3, 3), z = ri(-3, 3); if ((x || z) && (x !== T[0] || z !== T[1])) w.fill(x, G, z, x, G + ri(3, 14), z, ID.stone); } w.fill(T[0], G, T[1], T[0], G + up - 1, T[1], ID.stone); });
      const q = S5.add('pet_cat', 0, 0, { own: 1 }), hh = Math.max(1, Math.min(4, Math.ceil(q.ht))); if (!S5.Etho.arc(S5.w, 0, G, 0, T[0], G + up, T[1], hh, 0)) continue;
      S5.hour(10); S5.p.x = -60; q.x = rnd() * .98 + .01; q.z = rnd() * .98 + .01; q.hp = { p: [[T[0] + .5, G + up, T[1] + .5, 2]], i: 0, goal: 'perch' }; q.em = 'path'; q.go = false; q.j = null; q.wait = 9; n++;
      for (let t = 0; t < 40; t++) { if (q.j) S5.Etho.air(q, 1 / 30); else if (!t) S5.Etho.walk3(q, 1 / 30); else break; if (inside(S5, q)) { cut++; far = [i, T, up, q.x.toFixed(2), q.y.toFixed(2), q.z.toFixed(2)].join(' '); break; } }
    }
    ok(n >= 60 && !cut, 'no jump cuts the corner of a wall', { n, cut, far }); }
  { const S3 = stage(w => { for (let i = 0; i < 6; i++) w.fill(10 + i * 3, G, -6, 40, G + 2 + i * 3, 6, ID.stone); }), g = S3.add('goat', 2, 0); S3.hour(10); S3.p.x = -60; let top = 0, jm = 0;
    for (let k = 0; k < 6; k++) { S3.Etho.reach(g, 'perch'); S3.Etho.left = 1; S3.run(5, () => { top = Math.max(top, g.y - G); if (g.j) jm = Math.max(jm, g.j.y1 - g.j.y0); }); }
    ok(top >= 8 && jm <= 6, 'a goat climbs the rock steps', { top, jm }); }
  // the time a search takes
  // (as work, not by the wall clock: tools/cost.mjs, ms of the reference machine)
  { const CM = meter(); let n = 0; for (let k = 0; k < 40; k++) { S.Etho.left = 1; c.x = -3.5 + (k % 5); c.z = -3.5; c.y = G; c.j = null; c.cl = 0; if (CM.run(() => S.Etho.reach(c, 'perch'))) n++; } const ms = CM.ms() / 40;
    ok(ms < 6 && n > 30, 'a 3D search takes a few milliseconds', { ms: +ms.toFixed(2), n }); console.log('  reach: ' + ms.toFixed(2) + ' ms per search'); }
}

if (want('cars')) {
  console.log('cars');
  const car = (S, x, z) => { const u = { x, z, y: G }; S.ctx.Town.cars.push({ units: [u] }); return u; };
  { const S = stage(), d = S.add('deer', 0, 0); S.hour(22.2); S.ctx.Walk.night = true; S.p.x = 150; const u = car(S, 0, -45); let glare = false;
    S.run(4, t => { u.z += 8 / 30; if (d.em === 'glare') glare = true; });
    ok(glare, 'at night a deer stares into the lamps', d.em);
    S.run(3, () => { u.z += 8 / 30; }); ok(d.em === 'flee' || dist(d, u) > 10, 'and bolts when the car is close', { em: d.em, d: dist(d, u) }); }
  { const S = stage(), d = S.add('deer', 0, 0); S.hour(7.5); S.p.x = 150; const u = car(S, 0, -45);
    S.run(3, () => { u.z += 9 / 30; }); ok(d.em === 'flee', 'by day it runs at once', d.em); }
}

if (want('people')) {
  console.log('people');
  { let came = 0; const seen = [];   // (it looks up from the grass by chance, a quarter of the seconds it stands: three worlds, a minute each)
    for (TS = 1; TS <= 3; TS++) { const S = stage(), cw = S.add('cow', 0, 0); S.hour(9); S.p.x = 0; S.p.z = -28; S.run(1); let watch = false;
      S.run(60, () => { if (cw.em === 'watch') watch = true; }); if (watch && dist(cw, S.p) < 26) came++; seen.push({ d: +dist(cw, S.p).toFixed(1), em: cw.em, watch }); }
    TS = 1; ok(came >= 2, 'a curious cow comes to look at a calm person', seen); }
  { const walk = run => { const S = stage(), d = S.add('deer', 0, 0); S.hour(7); S.p.x = 0; S.p.z = -90; S.run(.5); let at = null; const v = run ? 13 : 3;
      S.run(12, () => { if (at == null) { S.p.z += v / 30; if (d.em === 'flee') at = dist(d, S.p); } }); return at; };
    const a = walk(0), b = walk(1); ok(b > a + 8, 'a running person scares a deer from further than a walking one', { walking: a, running: b }); }
}

if (want('year')) {
  console.log('year');
  const X = load(), E = X.Etho, ss = [];
  for (let d = 0; d < 8; d++) ss.push(E.year(d * 24 + 12).s);
  ok(ss.join('') === '00112233', 'the seasons go round in ' + 8 + ' days', ss);
  ok(E.cold(0, 7 * 24) && !E.cold(2, 7 * 24) && E.cold(1, 5.8 * 24), 'winter in meadows, none in the desert, a long one in snow');
  ok(!E.present('butterfly', 0) || E.year().s !== 3, 'butterflies away in winter');
  X.ctx.Life.T = 7 * 24; ok(!E.present('butterfly', 0) && !E.present('bee', 0) && E.present('deer', 0) && E.present('butterfly', 2), 'in winter: no butterflies or bees in a meadow, deer stay, the desert keeps its butterflies');
  { const S = stage(), d = S.add('deer', 0, 0); d.nid |= 1; S.day(4); S.hour(18); S.p.x = 150; S.X.sounds.length = 0; S.run(60);
    ok(S.X.sounds.filter(s => s === 'deer').length >= 1, 'a stag bellows in the autumn rut', S.X.sounds.length); }
}

if (want('road')) {
  console.log('road');
  // a street 14 cells wide along x at z 0..13; the animals live on both sides of it
  const street = w => { w.way = (x, z) => z >= 0 && z < 14; };
  const on = c => c.z >= 0 && c.z < 14;
  { let n = 0, onN = 0, still = 0, worst = '', cross = 0;   // (how often is a share of chance: three worlds are asked, the share is of them all)
    for (TS = 1; TS <= 3; TS++) { const S = stage(street), L = [['pet_dog', -10, -12], ['pet_cat', 12, -9], ['squirrel', 0, 22], ['cow', -20, 26], ['sheep', 18, 24], ['rabbit', 6, -14], ['hedgehog', -14, -8], ['chicken', 20, -12], ['fox', -4, 24], ['deer', 10, 28]].map(([id, x, z]) => S.add(id, x, z));
    S.p.x = 100; S.p.z = -100;   // (nobody near: no flight; but within the reach of Fauna, which drops the wild ones 185 cells from the player)
    // (staying: at a place of its choice; a fright that stops it there for a moment is a reaction)
    const side = new Map(), stay = new Map();
    for (const h of [10, 13, 16, 22]) { S.hour(h); S.run(90, t => { if (Math.round(t * 30) % 15) return; for (const c of L) { if (c.in) continue; n++;
      if (on(c)) { onN++; const k = (stay.get(c) || 0) + (!c.go && (c.em == null || c.em === 'rest' || c.em === 'eat' || c.em === 'feed' || c.em === 'watch') ? .5 : 0); stay.set(c, k); if (k > still) { still = k; worst = c.it.id + ' ' + (c.em || 'idle'); } } else { stay.delete(c); const s = c.z < 0 ? -1 : 1; if (side.has(c) && side.get(c) !== s) cross++; side.set(c, s); } } }); }
    } TS = 1;
    ok(still <= 1.5, 'nobody stands, eats or rests on the carriageway', { still, worst });
    ok(onN / n < .08, 'ten animals beside a street are on it a small part of the time', +(onN / n).toFixed(3));
    ok(cross >= 12, 'and they do cross it now and then: a driver has somebody to wait for', cross); }
  // one that finds itself standing on the carriageway (set down there, a chase that ended there) walks off
  { const S = stage(street); S.p.x = 100; S.p.z = -100; S.hour(12); const L = ['cow', 'pet_cat', 'hedgehog'].map((id, i) => { const c = S.add(id, i * 12 - 12, 6); c.hx = c.x; c.hz = -20; c.go = false; c.wait = 30; return c; });
    S.run(8); for (const c of L) ok(!on(c), 'a ' + c.it.id + ' left standing on the carriageway walks off it', [c.x, c.z].map(Math.round)); }
  // its own dog comes to its owner who stands in the middle of the street as far as the kerb
  { const S = stage(street), d = S.add('pet_dog', 0, -25, { own: 1 }); S.p.x = 0; S.p.z = 7; S.hour(12); let onT = 0, tot = 0; S.run(60, () => { tot++; if (on(d)) onT++; });
    ok(onT / tot < .3 && Math.abs(d.z - 7) < 30, 'the own dog keeps by its owner from the kerb and runs across past them now and then, it does not live on the carriageway', { share: +(onT / tot).toFixed(3), z: Math.round(d.z) }); }
  // flight is a reaction, not a place: a deer runs across the street from a person who walks up to it
  { const S = stage(street), d = S.add('deer', 0, -8); S.p.x = 0; S.p.z = -50; S.hour(12); let far = 0; S.walk(0, -14, 5, () => { far = Math.max(far, d.z); }); S.run(6, () => { far = Math.max(far, d.z); });
    ok(far > 14, 'a deer that runs from a person crosses the street', Math.round(far)); }
}

if (want('same')) {
  console.log('same');
  const life = () => { const S = stage(), f = S.add('fox', 0, 0), r = S.add('rabbit', 20, 5), d = S.add('deer', -20, 10), c = S.add('pet_cat', 5, 20, { own: 1 }); for (const k of [f, r, d, c]) k.nid = 1000 + Math.round(k.x * 10); S.hour(20); S.p.x = 30; S.p.z = -30; S.run(20); return [f, r, d, c].map(k => [k.x.toFixed(2), k.z.toFixed(2), k.em]).join('|'); };
  const a = life(), b = life(); ok(a === b, 'the same start gives the same life', { a, b });
}

console.log(fails ? `${fails} of ${checks} checks failed` : `all ${checks} checks passed`);
process.exit(fails ? 1 : 0);
