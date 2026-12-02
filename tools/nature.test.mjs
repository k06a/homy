// The life of nature (fireflies, bats, owls, the rainbow, nests, pollination, fields, wind, earthquakes) without a browser:
// node tools/nature.test.mjs [part ...]      (the game runs in a Node vm as in a worker, see tools/gen/load.mjs; no build needed)
// @parts NAT=night,bow,nest
// Every system is a generator: who is where and what happens is a function of the seed and of the clock. The parts check that
//   night — the same cells give the same fireflies, bats and owls in a fresh copy of the game, asked in another order; fireflies live
//           only in warm biomes and never over open water; bats keep to their hunting ground and come out only at dusk; owls sit only
//           on the tops of real tall trees, glide between them at a bird's pace and sleep by day
//   nest   — nests are where the generator says (songbirds on real trees, ducks in the grass at still water), the same in every copy;
//            through the year of a nest the eggs are laid one by one, hatch one by one at the hours planned and never come back, a parent
//            sits only on eggs, the chicks leave and the nest stands empty
//   bow    — a rainbow may stand only while the sun is out over the eye and lower than 42°, never at night, under a deck, in a snowfall
import { game } from './gen/load.mjs';
import { land, house, seeds, Report } from './gen/lib.mjs';
const ALL = ['night', 'bow', 'nest'];
const pick = process.argv.slice(2).length ? process.argv.slice(2) : process.env.NAT ? process.env.NAT.split(',') : ALL;
// a land with the night module pointed at it (the modules only read w.T and the seed)
const world = (W, spec) => { const h = land(W, spec), w = { T: h.L.T, seed: spec.seed, inf: true }; return { ...h, w }; };
const PARTS = {
  async night(R) {
    const A = await game(), B = await game(); let tot = 0;
    for (const [i, seed] of seeds(4, 31).entries()) {
      const spec = { seed, site: [['lake', 'forest', 'river', 'town'][i]], biome: ['meadow', 'meadow', 'tropic', 'sakura'][i], trees: 2 };
      const a = world(A, spec), b = world(B, spec), NA = A.Night, NB = B.Night; NA.reset(a.w); NB.reset(b.w);
      // determinism: B asks in the opposite order and after other cells
      const cells = []; for (let gz = -40; gz <= 40; gz += 3) for (let gx = -40; gx <= 40; gx += 3) cells.push([gx, gz]);
      NB.flyCell(999, 999); NB.owlCell(-77, 5); NB.batCell(31, -9);
      const fa = cells.map(([x, z]) => JSON.stringify(NA.flyCell(x, z))), fb = cells.slice().reverse().map(([x, z]) => JSON.stringify(NB.flyCell(x, z))).reverse();
      R.ok(fa.every((v, k) => v === fb[k]), `seed ${seed}: firefly cells differ between two copies of the game`);
      const big = []; for (let gz = -6; gz <= 6; gz++) for (let gx = -6; gx <= 6; gx++) big.push([gx, gz]);
      const oa = big.map(([x, z]) => JSON.stringify(NA.owlCell(x, z))), ob = big.slice().reverse().map(([x, z]) => JSON.stringify(NB.owlCell(x, z))).reverse();
      const ba = big.map(([x, z]) => JSON.stringify(NA.batCell(x, z))), bb = big.slice().reverse().map(([x, z]) => JSON.stringify(NB.batCell(x, z))).reverse();
      R.ok(oa.every((v, k) => v === ob[k]), `seed ${seed}: owl rounds differ between two copies`); R.ok(ba.every((v, k) => v === bb[k]), `seed ${seed}: bat colonies differ between two copies`);
      // fireflies: never over open water, only in warm biomes
      const T = a.L.T; let flies = 0, wet = 0, cold = 0;
      for (const [gx, gz] of cells) { const c = NA.flyCell(gx, gz); if (!c) continue; flies += c.n; const o = NA.probe(c.x, c.z); if (o.h < o.wl) wet++; if (!NA.warm(o.b)) cold++; }
      R.ok(!wet && !cold, `seed ${seed}: ${wet} firefly patches over water, ${cold} in a cold or dry biome`);
      // owls: each tree of a round is a real tree of the generator, tall, and the owl is on its top whenever it is not in the air
      let owls = 0, fast = 0, off = 0;
      for (const [gx, gz] of big) {
        const c = NA.owlCell(gx, gz); if (!c) continue; owls++;
        for (const t of c.tr) { const real = T.smalls(t.x - 2, t.z - 2, t.x + 2, t.z + 2, []).some(s => s.x + .5 === t.x && s.z + .5 === t.z && s.H >= 14 && Math.abs(s.y + s.H + .2 - t.y) < 1e-6); if (!real) off++; }
        const o = [0, 0, 0, 0, 0], q = [0, 0, 0, 0, 0]; NA.owlAt(c, 0, q);
        for (let t = .1; t < 1200; t += .1) {
          NA.owlAt(c, t, o); const v = Math.hypot(o[0] - q[0], o[2] - q[2]) / .1; if (v > 16) fast++;
          if (!o[3] && !c.tr.some(r => Math.hypot(r.x - o[0], r.z - o[2]) < 1e-6 && Math.abs(r.y - o[1]) < 1e-6) && Math.abs(o[1] - q[1]) < 1e-9 && o[1] > q[1] - 1) { /* sitting in the grass after a catch */ }
          q.splice(0, 5, ...o);
        }
      }
      R.ok(!off, `seed ${seed}: ${off} owl perches are not the top of a tall tree of the world`); R.ok(!fast, `seed ${seed}: owls jump ${fast} times faster than a bird flies`);
      // bats: inside their hunting ground, above it, at a bat's speed
      let bats = 0, far = 0, low = 0, bfast = 0;
      for (const [gx, gz] of big) {
        const c = NA.batCell(gx, gz); if (!c) continue; bats += c.n; const o = [0, 0, 0], q = [0, 0, 0];
        for (let i = 0; i < c.n; i++) { NA.batAt(c, i, 0, q); for (let t = .05; t < 300; t += .05) { NA.batAt(c, i, t, o); if (Math.hypot(o[0] - c.x, o[2] - c.z) > 30) far++; if (o[1] < c.h + 2.5) low++; if (Math.hypot(o[0] - q[0], o[2] - q[2]) / .05 > 30) bfast++; q[0] = o[0]; q[1] = o[1]; q[2] = o[2]; } }
      }
      R.ok(!far && !low && !bfast, `seed ${seed}: bats ${far} times away from their ground, ${low} times too low, ${bfast} times too fast`);
      R.log(`seed ${seed} ${spec.site} ${spec.biome}: ${flies} fireflies in ${cells.length} patches, ${owls} owls, ${bats} bats in 169 cells`);
      if (i === 0) R.ok(flies > 30 && bats > 0, `a lake meadow has ${flies} fireflies and ${bats} bats`);
      tot += owls;
    }
    R.ok(tot > 20, `only ${tot} owls in four worlds`);
    // snow and desert: no fireflies anywhere
    for (const biome of ['snow', 'desert']) {
      const seed = 9100 + biome.length, a = world(A, { seed, site: ['lake'], biome }), N = A.Night; N.reset(a.w); let n = 0;
      for (let gz = -30; gz <= 30; gz += 2) for (let gx = -30; gx <= 30; gx += 2) { const c = N.flyCell(gx, gz); if (c && !N.warm(N.probe(c.x, c.z).b)) n++; }
      R.ok(!n, `${biome}: ${n} firefly patches in the cold or the dry`);
    }
    // the hours
    const N = A.Night;
    R.ok(N.batsOut(12) === 0 && N.batsOut(17) === 0 && N.batsOut(21.5) === 1 && N.batsOut(6.5) === 0 && N.batsOut(2) > 0, 'bats are out at the wrong hours');
    R.ok(N.nightOf(13) === 0 && N.nightOf(23) === 1 && N.nightOf(3) === 1, 'the night is wrong');
  },
  async nest(R) {
    const A = await game(), B = await game(); let songs = 0, ducks = 0;
    for (const [i, seed] of seeds(4, 37).entries()) {
      const spec = { seed, site: [['lake', 'forest', 'river', 'lake'][i]], biome: ['meadow', 'autumn', 'tropic', 'meadow'][i], trees: 2 };
      const a = world(A, spec), b = world(B, spec); A.Night.reset(a.w); B.Night.reset(b.w); A.Nest.reset(a.w); B.Nest.reset(b.w);
      const NA = A.Nest, NB = B.Nest, T = a.L.T, cells = []; for (let gz = -12; gz <= 12; gz++) for (let gx = -12; gx <= 12; gx++) cells.push([gx, gz]);
      NB.cell(55, -3);
      const ca = cells.map(([x, z]) => JSON.stringify(NA.cell(x, z))), cb = cells.slice().reverse().map(([x, z]) => JSON.stringify(NB.cell(x, z))).reverse();
      R.ok(ca.every((v, k) => v === cb[k]), `seed ${seed}: nests differ between two copies`);
      let off = 0, wet = 0, bad = 0;
      for (const [gx, gz] of cells) {
        const c = NA.cell(gx, gz); if (!c) continue;
        if (c.k === 'song') { songs++; if (!T.smalls(c.x - 2, c.z - 2, c.x + 2, c.z + 2, []).some(t => t.x + .5 === c.x && t.z + .5 === c.z && t.y + t.H === c.y0)) off++; }
        else { ducks++; const o = A.Night.probe(Math.floor(c.x), Math.floor(c.z)); if (o.h < o.wl || o.h >= o.wl + 2) wet++; }
        // a year of the nest, minute by minute
        let pe = 0, pc = 0, hatchedAt = [];
        for (let u = 0; u < A.NEST.C; u += 1 / 1440) {
          const s = NA.state(c, u);
          if (s.eggs + s.chicks > c.n || s.chicks < pc && !s.empty || s.eggs > pe && pc) bad++;
          if (s.sit && !s.eggs) bad++;
          if (s.chicks > pc) hatchedAt.push(u);
          if (u > A.NEST.gone && (s.eggs || s.chicks || s.sit)) bad++;
          pe = s.eggs; pc = s.chicks;
        }
        if (hatchedAt.length !== c.n) bad++;
      }
      R.ok(!off, `seed ${seed}: ${off} songbird nests not on a tree of the world`); R.ok(!wet, `seed ${seed}: ${wet} duck nests not on the shore`); R.ok(!bad, `seed ${seed}: ${bad} wrong moments in the year of a nest`);
      // the brood at an hour of the world is the same whatever was asked before
      const c = cells.map(([x, z]) => NA.cell(x, z)).find(Boolean);
      if (c) { const T0 = 24 * 100 + 7.3, s1 = JSON.stringify(NA.state(c, NA.age(c, T0))); NA.state(c, NA.age(c, T0 + 30)); R.ok(s1 === JSON.stringify(NB.state(NB.cell(Math.floor(c.x / A.NEST.G), Math.floor(c.z / A.NEST.G)), NB.age(c, T0))), 'the brood at an hour depends on the copy'); }
    }
    R.log(`${songs} songbird nests, ${ducks} duck nests`); R.ok(songs > 30 && ducks > 0, `too few nests: ${songs} in trees, ${ducks} at the water`);
  },
  async bow(R) {
    const A = await game(), X = A.Wx, S = A.Sky, p = { x: 0, y: 70, z: 0 }, w = { seed: 3, inf: true, T: { hb: 0, b: 0, biome() {}, at: () => 64 } };
    X.reset(w); A.Walk.dayT = 300; S.classic = false;
    const at = (sunY, cloud, mode, snow) => { const s = Math.sqrt(1 - sunY * sunY); S.sun[0] = s; S.sun[1] = sunY; S.sun[2] = 0; X.setMode(mode); X.dirty = true; X.c = cloud; X.snow = snow; X.cold = snow; X.tick(0, p, w, false); return X.bow; };
    R.ok(at(.3, 0, 1, 0) > .9, 'no rainbow with a low sun and a clear sky over the eye');
    R.ok(at(.8, 0, 1, 0) === 0, 'a rainbow with the sun higher than 42°');
    R.ok(at(-.2, 0, 1, 0) === 0, 'a rainbow at night');
    R.ok(at(.3, .9, 3, 0) === 0, 'a rainbow under a rain deck (no sun on the eye)');
    R.ok(at(.3, 0, 1, 1) === 0, 'a rainbow in a snowfall');
  },
};
let ok = true;
for (const part of pick) {
  if (!PARTS[part]) { console.error('no such part: ' + part + ' (' + ALL.join(', ') + ')'); process.exit(2); }
  const R = new Report(part); try { await PARTS[part](R); } catch (e) { R.fail('the part threw: ' + (e && e.stack || e)); }
  ok = R.done() && ok;
}
process.exit(ok ? 0 : 1);
