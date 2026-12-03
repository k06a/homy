// One step for everybody on foot, one look up a column for every body (src/game/71_nav.js Nav.feet / Nav.foot, src/game/71_ground.js
// Ground.hit / clear / room; docs/ARCHITECTURE.md "One concept, one way"): node tools/foot.test.mjs   (no browser, a second)
// Animals had a step finder of their own (Fauna.foot), the residents' lots another (Life.feet), the birds of a square a third
// (PlazaLife.free), and two dozen loops looked up a column for something solid by hand. They differed in ways nobody had chosen: a
// resident walked along the bottom of a pond an animal would not enter, a bird stood in the air over a hole, a trailer went through
// glass that stopped the car in front of it. Now the body is data and the loop is in one place. This test keeps it honest:
//  1. the meaning, on columns built by hand: a step, a wall, a drop, headroom, water waded and not, dry feet, a pit fallen into and
//     scrambled out of (and the end of the scramble), what a body goes through (foliage, what crumbles) and what nobody does (furniture);
//  2. the same answer for everybody: where a wall, deep water or a low roof stops one walker it stops the others of its size;
//  3. nothing changed by accident: the finders that were folded in are kept here as they were written (OLD) and asked the same questions
//     on 60 000 random columns of air, blocks, water, leaves, glass, flowers and furniture; the new answers must be theirs but for the
//     differences that were chosen, each counted and named below.
import fs from 'node:fs';
import vm from 'node:vm';
import { VM_FAST } from './vmfast.mjs';
const ROOT = new URL('..', import.meta.url).pathname;
const ctx = vm.createContext({ console, Math, Int16Array, Uint8Array, Uint16Array, Float32Array, WL: 40, LG: 60, GRAV: +fs.readFileSync(ROOT + 'src/game/00_util.js', 'utf8').match(/^const GRAV = (\d+)/m)[1], DRIVE_STEP: 2, PADB: 3, Walk: { w: null }, Town: { loaded: () => true }, ckey: (cx, cz) => cx * 65536 + cz });
vm.runInContext(VM_FAST + ['08_mats', '10_shape', '71_ground', '71_drop', '71_nav'].map(f => fs.readFileSync(ROOT + 'src/game/' + f + '.js', 'utf8')).join('\n') +
  '\n;var LNCY = 16; const CRASH_DUST = (() => { const s = new Uint8Array(64); for (const m of [MAT.glass, MAT.fabric, MAT.leaves, MAT.glow, MAT.flame, MAT.petal, MAT.biolum, MAT.screen]) s[m] = 1; return s; })();   // (78_crash.js)\n' +
  'globalThis.X = { Ground, Nav, MAT };', ctx);
const { Ground, Nav, MAT } = ctx.X;
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('✗ ' + m); } else console.log('✓ ' + m); };

// what a cell holds: 0 air, 1 a block, 2 water, 5 leaves (solid, foliage), 6 a flower on the ground (a block id, not solid), 7 glass (solid,
// crumbles), 8 furniture (solid, no block: the occupancy of an item)
const AIR = 0, BLK = 1, WAT = 2, LEAF = 5, FLOWER = 6, GLASS = 7, FURN = 8;
const world = col => {
  const at = (x, y, z) => y < 0 ? BLK : col(y, x, z);
  const w = {
    get: (x, y, z) => { const c = at(x, y, z); return c === FURN ? 0 : c; }, solid: (x, y, z) => { const c = at(x, y, z); return c === BLK || c === LEAF || c === GLASS || c === FURN; },
    occAt: (x, y, z) => at(x, y, z) === FURN ? 1 : 0, transp: [0, 0, 2, 0, 0, 1, 0, 1, 0], pm: [0, MAT.stone, MAT.water, 0, 0, MAT.leaves, MAT.petal, MAT.glass, 0], shp: null,
    cols: { get: () => ({ ready: true }) }, ed: [], T: { q: 0, at: () => 40 },
  };
  ctx.Walk.w = w; Nav.reset(w); return w;
};
const A = { up: 1, dn: 3, hh: 2 };   // a fox: a step of one, a drop of three, two cells tall (Fauna c.no)
const who = (y, o = A) => ({ y, no: o });
const flat = (h, more) => world((y, x, z) => (more && more(y, x, z)) ?? (y < h ? BLK : AIR));

// ---- 1. the meaning ----
flat(50);
ok(Nav.foot(who(50), .5, .5) === 50, 'level ground: the feet stay on it');
flat(50, (y, x) => x === 1 && y === 50 ? BLK : undefined);
ok(Nav.foot(who(50), 1.5, .5) === 51, 'a step of one cell is taken');
flat(50, (y, x) => x === 1 && y >= 50 && y < 52 ? BLK : undefined);
ok(Nav.foot(who(50), 1.5, .5) === null, 'a wall of two is not');
flat(50, (y, x) => x === 1 && y >= 47 ? AIR : undefined);
ok(Nav.foot(who(50), 1.5, .5) === 47, 'a drop of three is stepped down');
flat(50, (y, x) => x === 1 && y === 52 ? BLK : undefined);
ok(Nav.foot(who(50), 1.5, .5) === 50 && Nav.foot(who(50, { up: 1, dn: 3, hh: 3 }), 1.5, .5) === null, 'a roof two cells up: a body of two passes under it, a body of three does not');
flat(50, (y, x) => x === 1 && y === 49 ? WAT : x === 1 && y === 48 ? BLK : undefined);
ok(Nav.foot(who(50), 1.5, .5) === 49, 'water a cell deep is waded');
flat(50, (y, x) => x === 1 && (y === 49 || y === 48) ? WAT : undefined);
ok(Nav.foot(who(50), 1.5, .5) === null, 'water two cells deep is not entered');
ok(Nav.feet(1, 0, 50, Nav.LOT) === -1, 'nor by a resident on the grid of a lot (a pond in the garden is walked round)');
flat(50, (y, x) => x === 1 && y === 49 ? WAT : x === 1 && y === 48 ? BLK : undefined);
ok(Nav.feet(1, 0, 49, { up: 0, dn: 0, hh: 2, wade: 0 }) === -1 && Nav.feet(0, 0, 50, { up: 0, dn: 0, hh: 2, wade: 0 }) === 50, 'dry feet (a bird of a square): not in water a cell deep, on the pavement next to it yes');
flat(50, (y, x) => x === 1 && y === 50 ? FURN : x === 2 && y === 50 ? FLOWER : undefined);
ok(Nav.feet(1, 0, 50, { up: 0, dn: 0, hh: 2, wade: 0 }) === -1 && Nav.feet(2, 0, 50, { up: 0, dn: 0, hh: 2, wade: 0 }) === 50, 'a bench is in its way, a flower on the ground is not');
{ // a crater: the floor 20 cells down under x 1..3, its wall three cells high at x 4 (a ledge at 33), the rim at x 5
  const crater = (more) => flat(50, (y, x) => { const m = more && more(y, x); return m !== undefined ? m : x >= 1 && x <= 3 && y >= 30 ? AIR : x === 4 && y >= 33 ? AIR : x === 5 && y >= 36 ? AIR : undefined; });
  crater(); const c = who(50); c.x = 1.5; c.z = .5; let y = Nav.foot(c, 1.5, .5);
  ok(y === 30 && c.ldg === 9 && c.ld === 20 && c.lx === 1.5, 'the floor fell away under it: down to the bottom of the pit, and the deeper the pit the higher the ledge it may take (20 cells: 9)');
  c.y = 30; ok(Nav.foot(c, 4.5, .5) === 33, 'out of the pit it scrambles onto a ledge higher than a step');
  c.y = 33; ok(Nav.foot(c, 5.5, .5) === 36, 'and onto the next one');
  ok(Nav.foot(who(30), 4.5, .5) === null, 'one that did not fall takes the same wall for a wall');
  crater((y, x) => x === 4 && y >= 30 && y < 40 ? BLK : x === 4 && y >= 40 ? AIR : undefined); c.y = 30; ok(Nav.foot(c, 4.5, .5) === null, 'a wall higher than that (10 cells) is a wall for it too');
  crater((y, x) => x === 4 && (y === 30 || y === 31) ? AIR : undefined);   // a shelf at 32 with air under it
  c.y = 30; ok(Nav.foot(c, 4.5, .5) === 30, 'a shelf over its head is not a ledge: it walks under it');
  flat(50); c.y = 50; c.x = 1.5 + 26; ok(Nav.foot(c, c.x, .5) === 50 && c.ldg === 9, 'near the pit it is still on its way out');
  c.x = 1.5 + 27; ok(Nav.foot(c, c.x, .5) === 50 && c.ldg === 0, 'the pit behind it (its depth and six cells more from where it fell), the scramble ends');
  flat(50, (y, x) => x === 1 && y >= 50 && y < 53 ? BLK : undefined); ok(Nav.foot(c, 1.5, .5) === null, 'and a wall of three is a wall again');
  // nothing at all under the feet and no way down that the step knows: water at the bottom
  crater((y, x) => x >= 1 && x <= 3 && (y === 28 || y === 29) ? WAT : undefined);
  const d = who(50); d.x = 1.5; d.z = .5; ok(Nav.foot(d, 1.5, .5) === null && Nav.sink(d) === 30 && d.ldg === 9, 'a pit with water at its bottom is no step, but a body with nothing under it comes down to the water all the same (it never hangs in the air)');
  const e = who(50); e.x = .5; e.z = .5; ok(Nav.sink(e) === null && !e.ldg, 'one that stands on something does not fall');
}
{ // what a body goes through
  const w = flat(50, y => y === 52 ? LEAF : y === 54 ? GLASS : y === 56 ? FURN : undefined);
  ok(Ground.hit(w, 0, 0, 50, 60) === 52 && Ground.hit(w, 0, 0, 50, 60, 1) === 54 && Ground.hit(w, 0, 0, 50, 60, 2) === 56, 'a column of leaves, glass and a shelf: who goes through nothing meets the leaves, through foliage the glass, through what crumbles the shelf');
  ok(Ground.clear(w, 0, 0, 50, 52) && !Ground.clear(w, 0, 0, 50, 53) && Ground.clear(w, 0, 0, 50, 56, 2) && !Ground.clear(w, 0, 0, 50, 57, 2), 'clear: up to the cell before the first one in the way');
  ok(Ground.room(w, 0, 50, 0, 2) && !Ground.room(w, 0, 50, 0, 3), 'room: a body of two fits under the leaves, a body of three does not');
  ok(Ground.hard(w, 0, 56, 0, 2) && !Ground.hard(w, 0, 55, 0, 0), 'furniture is in the way of everybody, air of nobody');
}

// ---- 2. the same answer for everybody ----
{
  let n = 0, bad = 0;
  for (const [name, col] of [['a wall', (y, x) => x === 1 && y >= 50 && y < 60 ? BLK : undefined], ['deep water', (y, x) => x === 1 && y >= 46 && y < 50 ? WAT : undefined], ['a low roof', (y, x) => x === 1 && y >= 51 && y < 57 ? BLK : undefined]]) {
    flat(50, col);
    const a = Nav.foot(who(50), 1.5, .5), d = Nav.free(1.5, .5, 50, Nav.DOG), m = Nav.free(1.5, .5, 50, Nav.MAN), l = Nav.feet(1, 0, 50, Nav.LOT), b = Nav.feet(1, 0, 50, { up: 0, dn: 0, hh: 2, wade: 0 });
    n++; if (a !== null || d || m || l !== -1 || b !== -1) { bad++; console.log(`  ${name}: animal ${a}, dog ${d}, person ${m}, lot ${l}, bird ${b}`); }
  }
  ok(!bad, `a wall, deep water and a low roof stop the animal, the dog, the person, the resident on a lot and the bird alike (${n} scenes)`);
}

// ---- 3. nothing changed by accident ----
const OLD = {
  // Fauna.foot (72_fauna.js), as it was; pit: the ledge it takes after a fall (its `c.pit` once, 3 for ever; `c.ldg` since)
  foot(w, c, x, z, pit) {
    const X = Math.floor(x), Z = Math.floor(z), Y = Math.floor(c.y + .01), hh = Math.min(3, Math.ceil(c.ht));
    let y = null;
    if (w.solid(X, Y, Z)) { const top = pit || 1; let s = 1; while (s <= top && w.solid(X, Y + s, Z)) s++; if (s > top) return null; y = Y + s; }
    else for (let d = 1; d <= 4; d++) if (w.solid(X, Y - d, Z)) { y = Y - d + 1; break; }
    if (y === null && !w.solid(X, Y - 5, Z)) { const g = Ground.at(x, z, Y); if (g != null && g < Y - 4) y = g; }
    if (y === null) return null;
    for (let k = 1; k < hh; k++) if (w.solid(X, y + k, Z)) return null;
    const id = w.get(X, y + 1, Z); if (id !== 0 && w.transp[id] === 2) return null;
    return y;
  },
  // Life.feet (76_life.js): the floor of a cell of a lot round the level y0 of its door
  lot(w, X, Z, y0) { let Y = -1; for (let q = y0 + 3; q >= y0 - 4; q--) if (w.solid(X, q - 1, Z) && !w.solid(X, q, Z)) { Y = q; break; } if (Y < 0) return -1; for (let k = 1; k < 8; k++) if (w.solid(X, Y + k, Z)) return -1; return Y; },
  // PlazaLife.free (79_plaza_life.js): may a bird stand at the level y of the square
  bird(w, x, y, z) { return !w.get(Math.floor(x), y, Math.floor(z)) && !w.get(Math.floor(x), y + 1, Math.floor(z)) && !w.occAt(Math.floor(x), y, Math.floor(z)); },
  // the loops that looked up a column by hand: through nothing (most of them), through foliage (Occ.foot, Occ.solid), through what crumbles (Hitch.fits, Drive.tool)
  hit(w, X, Z, y0, y1, soft) {
    for (let Y = y0; Y < y1; Y++) {
      if (!w.solid(X, Y, Z)) continue; const m = w.pm[w.get(X, Y, Z)];
      if (soft === 1 && (m === MAT.leaves || m === MAT.petal || m === MAT.biolum)) continue;
      if (soft === 2 && [MAT.glass, MAT.fabric, MAT.leaves, MAT.glow, MAT.flame, MAT.petal, MAT.biolum, MAT.screen].includes(m)) continue;
      return Y;
    }
    return -1;
  },
};
{
  let sd = 20261203; const rnd = () => ((sd = (sd * 1664525 + 1013904223) >>> 0) / 4294967296), ri = (a, b) => a + Math.floor(rnd() * (b - a + 1));
  // a random column: the ground at 34..46 (now and then the bottom of a pit far below), on it a pond, a flower, a bench, a slab or a crown over a gap, a pane of glass
  const N = 60000, C = new Array(N);
  for (let i = 0; i < N; i++) {
    const c = new Uint8Array(96), h = rnd() < .08 ? ri(4, 30) : ri(34, 46); c.fill(BLK, 0, h); let t = h;
    const r = rnd();
    if (r < .2) { const d = ri(1, 4); c.fill(WAT, t, t + d); t += d; }
    else if (r < .3) c[t++] = FLOWER;
    else if (r < .4) { const d = ri(1, 2); c.fill(FURN, t, t + d); t += d; }
    if (rnd() < .35) { const g = ri(0, 5), d = ri(1, 3), k = [BLK, LEAF, GLASS, FURN][ri(0, 3)]; c.fill(k, t + g, t + g + d); t += g + d; if (rnd() < .3) { const g2 = ri(1, 4); c.fill([BLK, LEAF, GLASS][ri(0, 2)], t + g2, t + g2 + 1); } }
    C[i] = c;
  }
  const w = world((y, x) => y >= 96 ? AIR : C[((x % N) + N) % N][y]);
  const count = {}, note = k => { count[k] = (count[k] || 0) + 1; }; let bad = 0; const say = m => { if (bad++ < 6) console.log('  ' + m); };
  for (let i = 0; i < N; i++) {
    const x = i + .5, Y = ri(36, 46), hh = ri(1, 3), o = { up: 1, dn: 3, hh };
    // an animal: as it was, and scrambling out of a pit
    for (const pit of [0, 3]) {
      const c = { y: Y, no: o, ht: hh, ldg: pit }, was = OLD.foot(w, c, x, .5, pit), now = Nav.foot(c, x, .5);
      if (now === was) continue;
      if (was === null && now !== null && now < Y && w.solid(i, Y, 0)) note('animal: a floor under a ledge, within its drop and with room for it, where the old rule saw only the wall before its nose');
      else if (was !== null && now === null && w.solid(i, Y, 0) && was > Y + 1) say(`animal ${i}: scramble ${was} lost (y ${Y}, hh ${hh})`);
      else say(`animal ${i} pit ${pit}: was ${was}, now ${now} (y ${Y}, hh ${hh})`);
    }
    // the grid of a lot
    { const was = OLD.lot(w, i, 0, Y), now = Nav.feet(i, 0, Y, Nav.LOT); if (now !== was) { const id = was >= 0 ? w.get(i, was + 1, 0) : 0; if (now === -1 && id === WAT) note('lot: a pond deeper than a cell is no way for a resident (the old grid walked its bottom)'); else say(`lot ${i}: was ${was}, now ${now} (y ${Y})`); } }
    // a bird of a square
    { const was = OLD.bird(w, x, Y, .5), now = Nav.feet(i, 0, Y, { up: 0, dn: 0, hh: 2, wade: 0 }) >= 0;
      if (now !== was) {
        if (was && !w.solid(i, Y - 1, 0)) note('bird: no floor under it at the level of the square (the old rule stood it in the air, or on water)');
        else if (was && w.solid(i, Y + 1, 0)) note('bird: a bench or a shelf at the height of its head is in its way');
        else if (!was && (w.get(i, Y, 0) === FLOWER || w.get(i, Y + 1, 0) === FLOWER)) note('bird: a flower on the ground is not in its way');
        else say(`bird ${i}: was ${was}, now ${now} (y ${Y})`);
      } }
    // the look up a column
    { const y0 = ri(30, 50), y1 = y0 + ri(1, 12); for (const soft of [0, 1, 2]) { const was = OLD.hit(w, i, 0, y0, y1, soft), now = Ground.hit(w, i, 0, y0, y1, soft); if (now !== was) say(`hit ${i} soft ${soft}: was ${was}, now ${now}`); if ((now < 0) !== Ground.clear(w, i, 0, y0, y1, soft)) say(`clear ${i}`); } }
  }
  ok(!bad, `${N} random columns: the step of an animal, the grid of a lot, a bird of a square and the look up a column answer as the old finders did (${bad} unexplained)`);
  for (const [k, n] of Object.entries(count)) console.log(`  chosen, ${n}: ${k}`);
  ok(Object.keys(count).length <= 6, 'the differences are the chosen ones');
}
// ---- 4. a field of a body has one meaning ----
// `c.pit` is the pitch a creature is drawn with (72_fauna.js; a fish that dives, a pet that sits). The old step finder kept its "fell into
// a pit" mark under the same name, set to 3: an animal that fell into a crater was drawn turned over for ever. Only what poses a body
// writes its pitch; the walker's mark is `c.ldg` and lives in Nav (foot, sink, pit) alone.
// (38_air: the pitch of an aeroplane; 31_terr*: the record of a sinkhole of the land, not a body.)
{
  const SRC = ROOT + 'src/game/', pose = new Set(['72_aqua.js', '72_herd.js', '79_pen.js', '72_fauna.js', '79_leash.js']), bad = [], rim = [];
  for (const f of fs.readdirSync(SRC).filter(f => f.endsWith('.js'))) {
    const t = fs.readFileSync(SRC + f, 'utf8');
    for (const m of t.matchAll(/\b[a-z]\w*\.pit\s*(?:[-+*]?=)(?!=)\s*([^;,)]*)/g)) if (!pose.has(f) && !/^38_air|^31_terr/.test(f)) bad.push(`${f}: ${m[0]}`);
    if (/\.ldg\s*=(?!=)/.test(t)) rim.push(f);
  }
  ok(!bad.length, 'the pitch of a body (c.pit) is written only by what poses it' + (bad.length ? ': ' + bad.join('; ') : ''));
  ok(rim.length === 1 && rim[0] === '71_nav.js', `the mark of a walker that fell into a pit (c.ldg) is written by Nav alone (${rim.join(', ')})`);
}
if (fails) { console.log(`${fails} failed`); process.exit(1); }
console.log('ok: one step for everybody on foot');
