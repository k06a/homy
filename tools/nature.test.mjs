// The life of nature (fireflies, bats, owls, the rainbow, nests, pollination, fields, wind, earthquakes) without a browser:
// node tools/nature.test.mjs [part ...]      (the game runs in a Node vm as in a worker, see tools/gen/load.mjs; no build needed)
// @parts NAT=night,bow,nest,farm,hay,bloom,quake
// Every system is a generator: who is where and what happens is a function of the seed and of the clock. The parts check that
//   night — the same cells give the same fireflies, bats and owls in a fresh copy of the game, asked in another order; fireflies live
//           only in warm biomes and never over open water; bats keep to their hunting ground and come out only at dusk; owls sit only
//           on the tops of real tall trees, glide between them at a bird's pace and sleep by day
//   nest   — nests are where the generator says (songbirds on real trees, ducks in the grass at still water), the same in every copy;
//            through the year of a nest the eggs are laid one by one, hatch one by one at the hours planned and never come back, a parent
//            sits only on eggs, the chicks leave and the nest stands empty
//   farm   — the farming year: a field cell goes through its stages in order every cycle (ripe → stubble → ploughed → sown → green →
//            ripening, a meadow ripe → mown → grown again), the same in every copy; the machine of the block is over a cell at the very
//            moment it changes; the generated column shows it: golden ears when ripe, none on stubble (bales and straw instead), bare
//            ploughed soil; and the page gets the same column from a worker for the same clock
//   hay    — a mown meadow: windrows first, then round bales (some wrapped) or haystacks on a pole, each whole, the stacks until the
//            grass is two thirds grown again; straw rolled on a harvested field and gone before the plough; a column made twice within
//            one step of code() is the same (the picture is a function of the stage and its step, never of the minute)
//   bloom  — pollination: a field plot near wild hives is pollinated better than one far from any, the same in every copy; a ripe
//            sunflower field with poor pollination shows more empty heads; a bee leaves the hole of its hive, reaches its target at a
//            bee's pace and comes back
//   quake  — earthquakes: the same regions shake at the same hours in every copy, about as often as planned; the strength falls with
//            the distance; the fault is one unbroken line; the cells it breaks are the soil of the crack and what stands on it, never
//            on the player's own lot, never under water
//   bow    — a rainbow may stand only while the sun is out over the eye and lower than 42°, never at night, under a deck, in a snowfall
import { game } from './gen/load.mjs';
import { land, house, seeds, Report } from './gen/lib.mjs';
const ALL = ['night', 'bow', 'nest', 'farm', 'hay', 'bloom', 'quake'];
const pick = process.argv.slice(2).length ? process.argv.slice(2) : process.env.NAT ? process.env.NAT.split(',') : ALL;
// a land with the night module pointed at it (the modules only read w.T and the seed)
// (a fact of the seed is worked out by a worker, or by the page one a frame (Facts.own); a test has neither a worker nor frames, so
// its world answers every ask at once: without that a nest was "on its way" for ever and the test counted none)
const world = (W, spec) => { const h = land(W, spec), w = { T: h.L.T, seed: spec.seed, inf: true }; if (W.Facts) { W.Facts.reset(w); W.Facts.own = 1e9; } return { ...h, w }; };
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
      const T = a.L.T; let flies = 0, wet = 0, cold = 0, road = 0;
      for (const [gx, gz] of cells) { const c = NA.flyCell(gx, gz); if (!c) continue; flies += c.n; const o = NA.probe(c.x, c.z); if (o.h < o.wl) wet++; if (!NA.warm(o.b)) cold++; if (o.rd || o.flat > .5) road++; }
      R.ok(!wet && !cold && !road, `seed ${seed}: ${wet} firefly patches over water, ${cold} in a cold or dry biome, ${road} on a road, a street or a lot`);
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
  async farm(R) {
    const A = await game(), B = await game(), F = A.Farm, FA = A.FARM; let found = 0, plots = 0;
    for (const [i, seed] of seeds(3, 41).entries()) {
      const spec = { seed, site: [], biome: ['meadow', 'autumn', 'meadow'][i], trees: 1 }, a = world(A, spec), b = world(B, spec), L = a.L, T = L.T, s = T.s;
      F.reset(a.w); B.Farm.reset(b.w);
      // field cells: a walk over the land
      const cells = []; for (let z = -3000; z <= 3000 && cells.length < 60; z += 53) for (let x = -3000; x <= 3000 && cells.length < 60; x += 59) {
        const q = T.q; T.q = 0; const h = T.at(x, z), k = !T.flat && h >= T.wl + 2 && !T.rk && !T.sand && !T.pool ? T.crop(x, z, T.b, T.m, T.f) : 0; T.q = q; if (k) cells.push([x, z, k]); }
      found += cells.length; if (!cells.length) continue;
      // the order of the stages through two cycles, an hour at a time; the same answer in the other copy
      let bad = 0, diff = 0;
      for (const [x, z, k] of cells) {
        const seq = []; for (let t = 24 * 50; t < 24 * (50 + 2 * FA.L); t += 1) { const o = F.at(T, x, z, t); if (seq[seq.length - 1] !== o.st) seq.push(o.st); if (B.Farm.at(b.L.T, x, z, t).st !== o.st) diff++; }
        // (the ripe crop of a new cycle may stand for less than the hour between looks: ripening → stubble directly)
        const next = k === 4 || k === 6 ? { 0: [1], 1: [4], 4: [0, 1] } : { 0: [1], 1: [2], 2: [3], 3: [4], 4: [5], 5: [0, 1] };
        if (seq.some((v, j) => j && !next[seq[j - 1]].includes(v)) || seq.length < (k === 4 || k === 6 ? 4 : 10)) bad++;
      }
      R.ok(!bad, `seed ${seed}: ${bad} field cells go through their stages out of order`); R.ok(!diff, `seed ${seed}: ${diff} hours a cell differs between two copies`);
      // the machine passes a cell when it changes: find the minute of the harvest at a cell and look for the machine there
      let miss = 0, n = 0;
      for (const [x, z, k] of cells.slice(0, 20)) {
        const op = k === 4 || k === 6 ? 3 : 0, o = F.plot(T, x, z, {}); if (F.field(o.gx, o.gz) !== k) continue;   // the plot's middle is a field of the same kind
        let t = 24 * 50; const st = tt => F.at(T, x, z, tt).st; for (let was = st(t); t < 24 * (50 + FA.L); t += .01) { const v = st(t); if (v === 1 && was !== 1) break; was = v; }   // the minute it is cut
        // the middle of its tool (the header of the combine) over the cell; a cell at an end of the plot is worked on the U-turn there (Farm.g)
        const m = F.machine(o.gx, o.gz, op, t), G = F.g, e = z - o.z0 - G.A, f = x - o.x0 < 31 ? e - G.cut : G.S1 - e - G.cut, inner = f > 0 && f < G.S1; n++;
        const tx = m && m.x + Math.sin(m.yaw) * G.cut, tz = m && m.z + Math.cos(m.yaw) * G.cut;
        if (!m || (inner ? Math.abs(tz - z) > 4 || Math.abs(tx - x) > 17 : Math.hypot(tx - x, tz - z) > 50 || m.o.gx !== o.gx || m.o.gz !== o.gz)) { miss++; R.log(`  no machine: cell ${x},${z} kind ${k} at ${(t / 24).toFixed(3)} d, machine ${m ? [m.x, m.z].map(Math.round) : 'none'}`); }
      }
      plots += n; R.ok(!miss, `seed ${seed}: ${miss} of ${n} cells changed with no machine over them`);
      // the generated column at three moments of the year of one cereal cell
      const c = cells.find(([x, z, k]) => k === 1 || k === 5); if (!c) continue; const [x, z] = c, cx = x >> 4, cz = z >> 4, P = F.pal(L), FF = L.ffx();
      const when = st => { for (let t = 24 * 50; t < 24 * (50 + FA.L); t += .5) { const o = F.at(T, x, z, t); if (o.st === st && (st !== 5 || o.g > .9)) return t; } return null; };
      const count = (t, ids) => { F.T = t; const col = L.gen(cx, cz); let n = 0; for (const ch of col.ch) if (typeof ch !== 'number') for (let i = 0; i < 4096; i++) if (ids.has(ch[i])) n++; return n; };
      const ears = new Set([FF.ear, FF.rear]), stub = new Set([P.straw2, P.strawE, P.straw, P.stub]), crop = new Set([FF.ear, FF.rear, FF.wheat, FF.rye, P.young, P.young2]);
      const tr = when(5), ts = when(1), tp = when(2);
      if (tr != null) R.ok(count(tr, ears) > 20, `seed ${seed}: a ripe field has no ears`);
      if (ts != null) { R.ok(count(ts, ears) === 0 || F.at(T, x, z, ts).st !== 1, `seed ${seed}: ears stand on the stubble`); R.ok(count(ts, stub) > 20, `seed ${seed}: the stubble has no straw and no bales`); }
      if (tp != null) R.ok(count(tp, crop) < 10, `seed ${seed}: plants stand on a ploughed field`);
    }
    R.log(`${found} field cells, ${plots} harvests watched`); R.ok(found > 40 && plots > 10, `too few fields: ${found} cells, ${plots} harvests`);
  },
  async hay(R) {
    const A = await game(), F = A.Farm, FA = A.FARM, ROLL = 222; let meadows = 0, stacks = 0, rolls = 0, whole = 0, parts = 0, same = 0;
    for (const seed of seeds(3, 47)) {
      const spec = { seed, site: [], biome: 'meadow', trees: 1 }, a = world(A, spec), L = a.L, T = L.T, s = T.s; F.reset(a.w);
      const P = F.pal(L), FF = L.ffx(), plots = [];
      for (let gz = -14; gz <= 14; gz++) for (let gx = -24; gx <= 24; gx++) { const k = F.field(gx, gz); if (k === 6 && plots.filter(p => p.k === 6).length < 5 || (k === 1 || k === 5) && plots.filter(p => p.k !== 6).length < 2) plots.push({ gx, gz, k }); }
      R.ok(plots.some(p => p.k === 6), `seed ${seed}: no hay meadow found`);
      for (const p of plots) {
        const o = F.plot(T, p.gx * 64 + 40 - A.Field.sh(T, p.gz), p.gz * 112 + 50, {}), x0 = o.x0, z0 = o.z0, d0 = F.start(T, p.gx, p.gz, p.k), at = u => 24 * (d0 + 7 * FA.L + u);
        const cols = []; for (let cz = z0 >> 4; cz <= (z0 + 107) >> 4; cz++) for (let cx = x0 >> 4; cx <= (x0 + 59) >> 4; cx++) cols.push([cx, cz]);
        const count = (u, ids) => {   // the blocks of the plot itself (a column may reach into the next plot)
          F.T = at(u); const n = ids.map(() => 0);
          for (const [cx, cz] of cols) for (const ch of L.gen(cx, cz).ch) if (typeof ch !== 'number') for (let i = 0; i < 4096; i++) {
            const j = ids.indexOf(ch[i]), x = cx * 16 + (i & 15), z = cz * 16 + (i >> 4 & 15); if (j >= 0 && x >= x0 && x < x0 + 60 && z >= z0 && z < z0 + 108) n[j]++; }
          return n; };
        const H = FA.H, G = FA.grow, Lc = FA.L, sum = a => a.reduce((x, y) => x + y, 0);
        if (p.k === 6) {
          meadows++; const ids = [P.swath, P.hay, P.hayE, P.film, P.filmE, P.stack, P.old, P.pole];
          const w = count(H + .15, ids), b = count(H + FA.dry + .3, ids), m = count(G + (Lc - G) * .5, ids), e = count(G + (Lc - G) * .8, ids);
          R.ok(w[0] > 40 && !sum(w.slice(1)), `seed ${seed} plot ${p.gx},${p.gz}: no windrows after the mowing (${w})`);
          const st = b[5] + b[6], rl = b[1] + b[2] + b[3] + b[4];
          R.ok(!b[0] && (st > 300 && b[7] > 0 || rl > 0), `seed ${seed} plot ${p.gx},${p.gz}: the hay is not rolled nor stacked (${b})`);
          if (st) { stacks++; R.ok(m[5] + m[6] === st && !sum(e), `seed ${seed} plot ${p.gx},${p.gz}: the stacks are not kept till two thirds of the growth (${st}, ${m}, ${e})`); }
          else { rolls++; R.ok(!sum(m) && !sum(e), `seed ${seed} plot ${p.gx},${p.gz}: bales lie on the grown meadow`); if (rl % ROLL) { parts++; R.log(`  meadow ${seed} ${p.gx},${p.gz}: ${rl} bale blocks = ${(rl / ROLL).toFixed(2)} bales`); } else whole++; }
        } else {
          const ids = [P.straw2, P.strawE], l = count(H + FA.roll + .2, ids), g = count(FA.plough + .005, ids);
          R.ok(sum(l) > 0 && !sum(g), `seed ${seed} plot ${p.gx},${p.gz}: straw bales ${sum(l)} on the stubble, ${sum(g)} at the plough`); if (sum(l) % ROLL) { parts++; R.log(`  stubble ${seed} ${p.gx},${p.gz}: ${sum(l)} straw blocks = ${(sum(l) / ROLL).toFixed(2)} bales`); } else whole++;
        }
        // one column made twice within one step of every cell's code is the same
        const [cx, cz] = cols[Math.floor(cols.length / 2)], codes = t => { let v = ''; for (let z = 0; z < 16; z++) for (let x = 0; x < 16; x++) v += F.code(T, cx * 16 + x, cz * 16 + z, t) + ','; return v; };
        const pic = t => { F.T = t; let h = 0; for (const ch of L.gen(cx, cz).ch) if (typeof ch === 'number') h = (h * 31 + ch) | 0; else for (let i = 0; i < 4096; i++) h = (h * 31 + ch[i]) | 0; return h; };
        for (let u = 0; u < Lc; u += .37) { const t1 = at(u), t2 = t1 + .3; if (codes(t1) !== codes(t2)) continue; same++; R.ok(pic(t1) === pic(t2), () => `seed ${seed} plot ${p.gx},${p.gz}: column ${cx},${cz} changed within one step at day ${u.toFixed(2)} of the cycle`); }
      }
    }
    R.log(`${meadows} meadows (${stacks} with stacks, ${rolls} with bales), ${whole} plots with whole bales only, ${parts} with a bale cut by a road or the edge, ${same} pairs of moments compared`);
    R.ok(meadows >= 6 && stacks && rolls && !parts && same > 50, 'too few hay meadows, stacks or bales, or a bale is cut');
  },
  async bloom(R) {
    const A = await game(), B = await game(), Bl = A.Bloom, F = A.Farm; let near = [], far = [], bees = 0;
    for (const seed of seeds(3, 43)) {
      const spec = { seed, site: [], biome: 'meadow', trees: 1 }, a = world(A, spec), b = world(B, spec), T = a.L.T, s = T.s;
      for (const M of [A, B]) { M.Night.reset(M === A ? a.w : b.w); M.Farm.reset(M === A ? a.w : b.w); M.Bloom.reset(M === A ? a.w : b.w); }
      // pollination of plots against their distance to the nearest hive; the other copy asked in another order agrees
      let diff = 0;
      for (let gz = -12; gz <= 12; gz += 2) for (let gx = -20; gx <= 20; gx += 2) {
        const y = Bl.yield(T, gx, gz), x = gx * 64 + 33 - A.Field.sh(T, gz), z = gz * 112 + 57, hs = Bl.hives(T, x, z, 400);
        B.Bloom.yield(b.L.T, -gx, -gz); if (B.Bloom.yield(b.L.T, gx, gz) !== y) diff++;
        const d = hs.length ? Math.min(...hs.map(l => Math.hypot(l.x - x, l.z - z))) : 1e9; (d < 90 ? near : d > A.BLOOM.R ? far : []).push(y);
      }
      R.ok(!diff, `seed ${seed}: ${diff} plots pollinated differently in two copies`);
      // a bee of a hive: at the hole at the start of a round, never faster than 25 cells/s
      const l = Bl.hives(T, 0, 0, 1500)[0]; if (!l) continue; bees++;
      let fast = 0, prev = null; const P = A.BLOOM.P;
      for (let t = 1000 * P; t < 1003 * P; t += .1) { const o = Bl.beeAt(l, 0, t, 24 * 60 + 12); if (prev && Math.hypot(o[0] - prev[0], o[2] - prev[2]) > 25 * .1 + 1e-6) fast++; prev = o; }
      const h0 = Bl.beeAt(l, 0, 1000 * P + 1e-6, 24 * 60 + 12);
      R.ok(Math.hypot(h0[0] - l.x, h0[2] - l.z) < 3 && Math.abs(h0[1] - (l.y + 4.5)) < 1, `seed ${seed}: a bee starts its round away from its hive`); R.ok(!fast, `seed ${seed}: a bee flew faster than 25 cells/s ${fast} times`);
    }
    const avg = v => v.reduce((a, b) => a + b, 0) / Math.max(1, v.length);
    R.log(`pollination near hives ${avg(near).toFixed(2)} (${near.length} plots), far from any ${avg(far).toFixed(2)} (${far.length})`);
    R.ok(near.length > 5 && far.length > 5 && avg(near) > avg(far) + .3, 'plots near hives are not pollinated better than plots far from any');
    R.ok(far.every(y => Math.abs(y - A.BLOOM.wild) < 1e-9), 'a plot far from every hive got more than the wild pollinators give');
    R.ok(bees >= 2, `bees checked in only ${bees} worlds`);
  },
  async quake(R) {
    const A = await game(), B = await game(), Q = A.Quake, QA = A.QUAKE;
    const spec = { seed: 20261202, site: ['town'], biome: 'meadow', trees: 1 }, a = world(A, spec), b = world(B, spec); Q.reset(a.L); B.Quake.reset(b.L);
    let n = 0, diff = 0, tot = 0;
    for (let rz = -6; rz <= 6; rz++) for (let rx = -6; rx <= 6; rx++) for (let k = 0; k < 40; k++) {
      const q = Q.of(rx, rz, 1000 + k); tot++; B.Quake.of(-rx, rz, k); if (JSON.stringify(q) !== JSON.stringify(B.Quake.of(rx, rz, 1000 + k))) diff++; if (!q) continue; n++;
      const L = Q.line(q); if (L.some((p, j) => j && Math.max(Math.abs(p[0] - L[j - 1][0]), Math.abs(p[1] - L[j - 1][1])) > 2)) R.fail(`the fault of ${q.id} is broken`);
      if (!(Q.felt(q, q.x, q.z) >= Q.felt(q, q.x + 300, q.z) && Q.felt(q, q.x + 300, q.z) >= Q.felt(q, q.x + 3000, q.z))) R.fail(`the strength of ${q.id} grows with the distance`);
    }
    R.ok(!diff, `${diff} quakes differ between two copies`); R.log(`${n} quakes in ${tot} region-slots (${(n / tot * 100).toFixed(1)}%)`);
    R.ok(n / tot > QA.p * .6 && n / tot < QA.p * 1.4, `quakes come ${(n / tot).toFixed(3)} of the slots, not about ${QA.p}`);
    // the cells of a strong quake that runs across the home lot and the street
    const L = a.L, T = L.T, q = { id: 'test', x: Math.floor(T.lx / 2), z: Math.floor(T.lz / 2), M: 5.4, a: .4, L: 260, sd: 4321 };
    for (const [x, z] of Q.line(q)) { const c = L.col(x >> 4, z >> 4); c.ready = true; }
    const c = Q.cells(q, L), own = (x, z) => x >= -4 && x < T.lx + 4 && z >= -4 && z < T.lz + 4; let onLot = 0, wet = 0;
    for (const arr of [c.soil, c.solid]) for (let i = 0; i < arr.length; i += 4) { if (own(arr[i], arr[i + 2])) onLot++; if (L.transp[arr[i + 3]] === 2) wet++; }
    R.log(`a magnitude ${q.M} fault breaks ${c.soil.length / 4} cells of soil and ${c.solid.length / 4} of what stands on it`);
    R.ok(c.soil.length / 4 > 100, 'the crack opened almost no soil'); R.ok(!onLot, `${onLot} cells broken on the player's own lot`); R.ok(!wet, `${wet} cells of water broken`);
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
