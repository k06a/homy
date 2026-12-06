// One owner for every place of the land (src/game/32_own.js, docs/ARCHITECTURE.md "One owner for every place"): node tools/own.test.mjs
// The defect (build 579, a phone): houses that flicker for minutes while the land round them loads. The exact voxels of a house were
// drawn, and so was the coarse far tile of the same place: its cubes stand out in front of every wall set back and lie in the plane
// of the others. This test has no browser. It makes thousands of states of loading (which far tiles are there, which columns are
// built, where the player stands, the far layer on or off, the ray horizon on or off), asks the real decisions (Own.near, Own.tile)
// what is drawn, cuts the answers the way the fragment shader does (CUT below, the text of FS_MAIN is checked to hold the same
// tests) and counts who draws every column:
//  1. never two: no column is drawn by two levels, in any state;
//  2. never none: a column that anything could draw is drawn (the cut of one level is the other's start, no hole between them);
//  3. a built column is drawn by its exact voxels wherever they reach;
//  4. the rule as it was up to build 579 (OLD, kept as it was written) fails 1 on the states of the report: the 0.8 m tile kept near
//     the player after its parent has gone, in the far layer; a tile with a column still to come and no 0.4 m tile yet;
//  5. Land.drawPass asks Own and nobody else, and the shader holds the cuts this test models.
import fs from 'node:fs';
import vm from 'node:vm';
import { VM_FAST } from './vmfast.mjs';
const ROOT = new URL('..', import.meta.url).pathname, src = f => fs.readFileSync(ROOT + 'src/game/' + f + '.js', 'utf8');
const LODN = 8, TILE = 64, LODT = 32, RAYK = 3, OWN_N = 256;
const ctx = vm.createContext({ console, LODN, TILE, RAYK, OWN_N });
vm.runInContext(VM_FAST + src('32_own') + '\n;globalThis.X = { Own };', ctx);
const { Own } = ctx.X;
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('✗ ' + m); } else console.log('✓ ' + m); };
let seed = 1; const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;

// ---- a state of loading ----
const key = (k, tx, tz) => k + ',' + tx + ',' + tz, size = k => LODT * (2 << k);
const state = o => {
  const S = { tiles: new Map(), built: new Set(), px: o.px, pz: o.pz, C: o.C, top: o.top, far: o.far, ray: o.ray, farM: .01 };
  S.E = { px: S.px, pz: S.pz, top: S.top, far: S.far, farM: S.farM, ex: true, R: k => (2 << k) * S.C,
    has: (k, tx, tz) => S.tiles.get(key(k, tx, tz)) || 0,
    fine: (tx, tz) => { for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) if (!S.built.has((tx * 4 + i) + ',' + (tz * 4 + j))) return false; return true; } };
  return S;
};
// the shader's cuts, for the point (x, z) of a far tile or of a group (the dither is ±5% of the radius: points that near a ring are not asked)
const CUT = {
  tile(S, x0, z0, sz, o, x, z) {
    const d = Math.hypot(x - S.px, z - S.pz); let lin = Math.abs(o[0]);
    if (lin > 0) { const qb = (x >= x0 + sz / 2 ? 1 : 0) + (z >= z0 + sz / 2 ? 2 : 0); if (!(o[2] >> qb & 1)) lin = 0; }
    if (d < lin || d >= o[1]) return false;
    if (o[3] !== 0 && d < Math.abs(o[3]) && Math.max(Math.abs(x - S.px), Math.abs(z - S.pz)) < OWN_N * 8 - 32 && S.built.has(Math.floor(x / 16) + ',' + Math.floor(z / 16))) return false;
    return true;
  },
  group(S, c, x, z) { return Math.hypot(x - S.px, z - S.pz) < c; },
};
// who draws the column whose middle is (x, z): a list of names
const NEW = (S, x, z) => {
  const who = [], o = [0, 0, 0, 0], E = S.E, cx = Math.floor(x / 16), cz = Math.floor(z / 16);
  if (S.built.has(cx + ',' + cz)) { const gx = Math.floor(x / 32) * 32, gz = Math.floor(z / 32) * 32, c = Own.near(E, gx, gz, gx + 32, gz + 32); if (c >= 0 && CUT.group(S, c, x, z)) who.push('exact'); }
  for (let k = 0; k < LODN; k++) { const sz = size(k), tx = Math.floor(x / sz), tz = Math.floor(z / sz); if (E.has(k, tx, tz) !== 1) continue;
    if (Own.tile(E, k, tx * sz, tz * sz, sz, o) && CUT.tile(S, tx * sz, tz * sz, sz, o, x, z)) who.push('level ' + k); }
  return who;
};
// the rule of build 579 as Land.drawPass had it (the groups loop and the levels loop), with the shader as it was: a hard cut
// (a negative inner radius) was made only when the tile also had an outer cut
const OLD = (S, x, z) => {
  const who = [], E = S.E, px = S.px, pz = S.pz, r1 = E.R(1), has = (k, a, b) => !!E.has(k, a, b), cx = Math.floor(x / 16), cz = Math.floor(z / 16), d = Math.hypot(x - px, z - pz);
  if (S.built.has(cx + ',' + cz)) {
    const g = { x0: Math.floor(x / 32) * 32, z0: Math.floor(z / 32) * 32 }; g.x1 = g.x0 + 32; g.z1 = g.z0 + 32; const tx = Math.floor(g.x0 / TILE), tz = Math.floor(g.z0 / TILE);
    if (!(!E.fine(tx, tz) && has(0, tx, tz))) {
      const c = Math.hypot(Math.max(px - g.x0, g.x1 - px), Math.max(pz - g.z0, g.z1 - pz)) > r1 * .94 && has(1, Math.floor(g.x0 / 128), Math.floor(g.z0 / 128)) ? r1 : 1e9;
      if (!(c < 1e9 && Math.hypot(Math.max(g.x0 - px, 0, px - g.x1), Math.max(g.z0 - pz, 0, pz - g.z1)) > r1 * 1.06) && d < c) who.push('exact');
    }
  }
  for (let k = S.far ? 0 : 0; k < LODN; k++) {
    const sz = size(k), half = sz / 2, tx = Math.floor(x / sz), tz = Math.floor(z / sz); if (E.has(k, tx, tz) !== 1) continue;
    const l = { x0: tx * sz, z0: tz * sz, x1: tx * sz + sz, z1: tz * sz + sz }, rin = E.R(k), rout = E.R(k + 1);
    const d0 = Math.hypot(Math.max(l.x0 - px, 0, px - l.x1), Math.max(l.z0 - pz, 0, pz - l.z1)), co = k < S.top && has(k + 1, tx >> 1, tz >> 1);
    if (co && d0 > rout * 1.06) continue;
    let cin = 0, mask = 0;
    if (!k) { if (E.fine(tx, tz)) continue; }
    else {
      for (let j = 0; j < 4; j++) { const x0 = l.x0 + (j & 1) * half, z0 = l.z0 + (j >> 1) * half;
        if (Math.hypot(Math.max(x0 - px, 0, px - x0 - half), Math.max(z0 - pz, 0, pz - z0 - half)) > rin * 1.06 || has(k - 1, x0 / half, z0 / half) || (k === 1 && E.fine(x0 / TILE, z0 / TILE))) mask |= 1 << j; }
      if (mask) cin = S.far && k === 1 ? -rin * (.95 - S.farM) : rin;
      if (mask === 15 && Math.hypot(Math.max(px - l.x0, l.x1 - px), Math.max(pz - l.z0, l.z1 - pz)) < Math.abs(cin) * (cin < 0 ? 1 : .94)) continue;
    }
    const uy = co ? rout : 1e9;
    if (cin > 0 || uy < 1e8) { let lin = Math.abs(cin); if (lin > 0) { const qb = (x >= l.x0 + half ? 1 : 0) + (z >= l.z0 + half ? 2 : 0); if (!(mask >> qb & 1)) lin = 0; } if (d < lin || d >= uy) continue; }
    who.push('level ' + k);
  }
  return who;
};
// the columns asked: every column of the square, but for those the dither of a ring (or the far layer's margin under the near one) reaches
const columns = (S, half, f) => {
  const rings = []; for (let k = 1; k <= Math.min(S.top + 1, LODN - 1); k++) rings.push(S.E.R(k));
  const c0 = Math.floor((S.px - half) / 16), c1 = Math.floor((S.px + half) / 16), d0 = Math.floor((S.pz - half) / 16), d1 = Math.floor((S.pz + half) / 16);
  for (let cz = d0; cz <= d1; cz++) for (let cx = c0; cx <= c1; cx++) {
    const x = cx * 16 + 8, z = cz * 16 + 8, d = Math.hypot(x - S.px, z - S.pz); if (rings.some(r => d > r * .86 && d < r * 1.14)) continue;
    f(x, z, cx, cz, d);
  }
};

// ---- 4. the states of the report, by hand: the old rule draws them twice, the new one once ----
{
  // a phone: the far layer is on. The player stands in a town reached on a drive: the 0.8 m tile over the houses is kept (one of its
  // quarters is not covered yet), its parent has gone (all four of its places count as covered), every column of the houses is built
  const S = state({ px: 100, pz: 100, C: 190, top: 4, far: 1, ray: 1 });
  S.tiles.set(key(1, 0, 0), 1); S.tiles.set(key(0, 0, 0), 1); S.tiles.set(key(0, 1, 0), 1); S.tiles.set(key(0, 0, 1), 1);
  for (let cz = 0; cz < 8; cz++) for (let cx = 0; cx < 8; cx++) if (cx < 4 || cz < 4 || (cx + cz) % 3) S.built.add(cx + ',' + cz);   // the quarter (1, 1): a third of its columns still to come, no 0.4 m tile
  let two = 0, twoN = 0, none = 0, n = 0, own = 0;
  for (let cz = 0; cz < 8; cz++) for (let cx = 0; cx < 8; cx++) { const x = cx * 16 + 8, z = cz * 16 + 8, a = OLD(S, x, z), b = NEW(S, x, z); n++; if (a.length > 1) two++; if (b.length > 1) twoN++; if (!b.length) none++; if (S.built.has(cx + ',' + cz) && b[0] === 'exact') own++; }
  ok(two > 0, `the report, far layer on: the old rule draws ${two} of ${n} columns twice (the 0.8 m tile with no parent was never cut)`);
  ok(twoN === 0 && none === 0, `the same state by the new rule: every column once (twice ${twoN}, none ${none})`);
  ok(own === S.built.size, `and every built column by its exact voxels (${own} of ${S.built.size})`);
  // the far layer off (a computer): the same tile, the quarter with columns to come and no 0.4 m tile
  S.far = S.E.far = 0; two = twoN = none = 0;
  for (let cz = 4; cz < 8; cz++) for (let cx = 4; cx < 8; cx++) { const x = cx * 16 + 8, z = cz * 16 + 8; if (OLD(S, x, z).length > 1) two++; const b = NEW(S, x, z); if (b.length > 1) twoN++; if (!b.length) none++; }
  ok(two > 0, `the report, a quarter with columns still to come and no 0.4 m tile: the old rule draws ${two} of its 16 columns twice`);
  ok(twoN === 0 && none === 0, `the new rule: once, the built ones by the exact voxels and the rest by the 0.8 m tile (twice ${twoN}, none ${none})`);
}

// ---- 1-3. thousands of states ----
// A state is made the way the game makes one: the rings of the plan hold their tiles (each level from 0.92 of its ring out to 1.08
// of the next), the tiles nearer than a ring are kept by chance (on their way out), a share of every level is missing (on its way
// in), and the columns round the player are built by chance, whole tiles and single columns.
const make = (far, ray) => {
  const C = 40 + Math.floor(rnd() * 60), S = state({ px: Math.floor((rnd() - .5) * 4000), pz: Math.floor((rnd() - .5) * 4000), C, top: ray ? 3 + Math.floor(rnd() * 2) : 2 + Math.floor(rnd() * 2), far, ray });
  const miss = rnd() * .5, keep = rnd(), E = S.E, meshTop = ray ? RAYK - 1 : S.top;
  for (let k = 0; k <= S.top; k++) {
    const sz = size(k), rin = k ? E.R(k) : 0, rout = E.R(k + 1), n = Math.ceil(rout * 1.08 / sz) + 1, tx0 = Math.floor(S.px / sz), tz0 = Math.floor(S.pz / sz);
    for (let b = -n; b <= n; b++) for (let a = -n; a <= n; a++) {
      const x0 = (tx0 + a) * sz, z0 = (tz0 + b) * sz, dn = Math.hypot(Math.max(x0 - S.px, 0, S.px - x0 - sz), Math.max(z0 - S.pz, 0, S.pz - z0 - sz)), df = Math.hypot(Math.max(S.px - x0, x0 + sz - S.px), Math.max(S.pz - z0, z0 + sz - S.pz));
      if (dn > rout * 1.08 || rnd() < miss) continue;
      if (df < rin * .92 && rnd() > keep) continue;
      S.tiles.set(key(k, tx0 + a, tz0 + b), k > meshTop ? 2 : 1);
    }
  }
  const rb = E.R(1) * (.3 + rnd() * .9), pt = rnd(), pc = rnd(), t0 = Math.floor((S.px - rb) / TILE), t1 = Math.floor((S.px + rb) / TILE), u0 = Math.floor((S.pz - rb) / TILE), u1 = Math.floor((S.pz + rb) / TILE);
  for (let tz = u0; tz <= u1; tz++) for (let tx = t0; tx <= t1; tx++) { const whole = rnd() < pt; for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) if (whole || rnd() < pc) S.built.add((tx * 4 + i) + ',' + (tz * 4 + j)); }
  return S;
};
for (const [far, ray, name] of [[0, 1, 'the ray horizon, one layer'], [1, 1, 'the ray horizon, the far layer on (a phone)'], [0, 0, 'meshes only (the ray failed)'], [1, 0, 'meshes only, the far layer on']]) {
  let n = 0, two = 0, none = 0, lost = 0, first = '', oldTwo = 0; seed = 7 + far * 2 + ray;
  for (let t = 0; t < 400; t++) {
    const S = make(far, ray), E = S.E, half = E.R(Math.min(S.top, ray ? RAYK : S.top)) * .8;
    columns(S, half, (x, z, cx, cz, d) => {
      const who = NEW(S, x, z), built = S.built.has(cx + ',' + cz); n++;
      if (who.length > 1) { two++; first = first || `state ${t}: column ${cx}, ${cz} at ${Math.round(d)} cells drawn by ${who.join(' and ')}`; }
      if (OLD(S, x, z).length > 1) oldTwo++;
      // could anything draw it: a mesh tile of any level over it, or its exact voxels
      let any = built; for (let k = 0; k < LODN && !any; k++) { const sz = size(k); if (E.has(k, Math.floor(x / sz), Math.floor(z / sz)) === 1) any = true; }
      // (beyond the first ring of the ray horizon the ray draws: not counted here)
      if (any && !who.length && !(ray && d > E.R(RAYK) * .86)) {
        // a place that only finer levels beyond their ring could draw, with a coarser tile over it that has not come: the plan asks
        // for that tile, and until it comes the finer one is cut at the ring only when a coarser tile is there to take over (above)
        none++; first = first || `state ${t}: column ${cx}, ${cz} at ${Math.round(d)} cells drawn by nobody (built ${built})`;
      }
      if (built && who.length && who[0] !== 'exact' && d < Own.above(E, 0, Math.floor(x / TILE), Math.floor(z / TILE)) * .86) lost++;
    });
  }
  ok(two === 0, `${name}: 400 states, ${n} columns, none drawn twice (${two})${two ? ' — ' + first : ''} [the old rule: ${oldTwo}]`);
  ok(none === 0, `${name}: none left undrawn that something could draw (${none})${none && !two ? ' — ' + first : ''}`);
  ok(lost === 0, `${name}: a built column is drawn by its exact voxels as far as they reach (${lost} by a far level)`);
}

// ---- the pieces ----
{
  const S = state({ px: 0, pz: 0, C: 80, top: 3, far: 0, ray: 0 }), E = S.E;
  S.tiles.set(key(2, 0, 0), 1); S.tiles.set(key(0, 0, 0), 1);
  ok(!Own.place(E, 0, 0, 0), 'place: a 0.4 m tile under a 1.6 m tile with no 0.8 m tile and its three neighbours missing is not drawn (the quarter is kept)');
  S.tiles.set(key(0, 1, 0), 1); S.tiles.set(key(0, 0, 1), 1); S.tiles.set(key(0, 1, 1), 1);
  ok(Own.covered(E, 1, 0, 0) && Own.place(E, 0, 0, 0), 'covered: four 0.4 m tiles cover the place of the 0.8 m tile, and then each is drawn');
  S.tiles.set(key(3, 0, 0), 2);
  ok(Own.place(E, 2, 0, 0), 'place: a field of the ray horizon over a mesh tile keeps nothing (the ray draws in its own ring)');
  ok(Own.above(E, 2, 0, 0) === E.R(RAYK) && Own.above(E, 0, 0, 0) === E.R(2), 'above: a tile ends where the first tile over it starts (a field: where the ray horizon starts)');
  const B = new Uint8Array(OWN_N * OWN_N); B[Own.at(B, -1, -1)] = 255;
  ok(Own.at(B, -1, -1) === OWN_N * OWN_N - 1 && Own.at(B, OWN_N - 1, OWN_N - 1) === OWN_N * OWN_N - 1 && Own.at(B, 3, 2) === 2 * OWN_N + 3, 'at: the map of built columns wraps, also below zero');
}

// ---- 5. the game asks Own, and the shader cuts as this test does ----
{
  const land = src('32_land') + '\n' + src('32_land_stream'), a = land.indexOf('  drawPass(cam, pass) {'), b = land.indexOf('\n  drawU(', a), dp = land.slice(a, b), gl = src('20_gl');
  ok(a > 0 && /Own\.near\(OE, g\.x0, g\.z0, g\.x1, g\.z1\)/.test(dp) && /Own\.tile\(OE, k, l\.x0, l\.z0, size, o\)/.test(dp), 'Land.drawPass asks Own.near for every group and Own.tile for every far tile');
  ok(!/mask \|=|fineReady\(|lods\[\d\]\.has/.test(dp.replace(/has: \(k, tx, tz\) =>[^\n]*/, '').replace(/own\.set\(k, v = this\.fineWhole\(tx, tz\)\)/, '')), 'and decides nothing about owners by itself (no mask, no look at the levels in drawPass)');
  ok(/gl\.uniform4f\(u\.uOwn, o\[3\], of, OWN_N \* 8 - 32, OWN_N - 1\)/.test(dp) && /this\.ownPut\(gx, gz\)/.test(land), 'the columns cut goes to the shader with every far tile, and the map is written when a group is built or goes');
  ok(gl.includes('if (uLod.x != 0. || uLod.y < 1e8 || uOwn.x != 0. || uOwn.y > 0.) {') && gl.includes('if ((uLod.x < 0. ? dw : ld) < lin || ld >= uLod.y) discard;'), 'FS_MAIN makes the inner cut whenever one is given, hard or dithered (up to build 579: only a dithered one, or with an outer cut)');
  ok(gl.includes('uOwn.x != 0. && (uOwn.x < 0. ? dw : ld) < abs(uOwn.x))') && gl.includes('float os = texelFetch(uOwnT, ivec2(floor(oq/16.)) & int(uOwn.w), 0).r;') && gl.includes('uOwn.y < -8. ? os > 0. : os >= od) discard;'), 'FS_MAIN cuts a far level out of every built column inside the radius given');
}

// ---- 6. tunnel sight corridor (Own.gave / E.tun): exact voxels & level 0 reach far down the bore with zero overlap or gap ----
{
  let two = 0, none = 0, coarseInTun = 0, checked = 0; seed = 99;
  for (let t = 0; t < 120; t++) {
    const S = make(t & 1, 1), E = S.E;
    const t1 = new Set(), t2 = new Set();
    const txBase = Math.floor(S.px / 128), tzBase = Math.floor(S.pz / 128);
    for (let step = 1; step <= 7; step++) {
      const tx1 = txBase + step, tz1 = tzBase;
      const bx = tx1 * 128, bz = tz1 * 128;
      if (Math.hypot(Math.max(Math.abs(bx - S.px), Math.abs(bx + 128 - S.px)), Math.max(Math.abs(bz - S.pz), Math.abs(bz + 128 - S.pz))) > E.R(RAYK) * .85) break;
      t1.add(tx1 + ',' + tz1);
      for (let b = 0; b < 2; b++) for (let a = 0; a < 2; a++) {
        const tx0 = 2 * tx1 + a, tz0 = 2 * tz1 + b;
        if (rnd() < .75) {
          for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) S.built.add((tx0 * 4 + i) + ',' + (tz0 * 4 + j));
        } else {
          S.tiles.set(key(0, tx0, tz0), 1);
        }
      }
      if (step >= 3) {
        const tx2 = tx1 >> 1, tz2 = tz1 >> 1;
        t2.add(tx2 + ',' + tz2);
        for (let b = 0; b < 2; b++) for (let a = 0; a < 2; a++) S.tiles.set(key(1, 2 * tx2 + a, 2 * tz2 + b), 1);
      }
    }
    E.tun = (k, tx, tz) => k === 1 ? t1.has(tx + ',' + tz) : k === 2 ? t2.has(tx + ',' + tz) : false;
    columns(S, E.R(RAYK) * .8, (x, z, cx, cz, d) => {
      const who = NEW(S, x, z), built = S.built.has(cx + ',' + cz); checked++;
      if (who.length > 1) two++;
      let any = built; for (let k = 0; k < LODN && !any; k++) { const sz = size(k); if (E.has(k, Math.floor(x / sz), Math.floor(z / sz)) === 1) any = true; }
      if (any && !who.length && d <= E.R(RAYK) * .86) none++;
      const tx1 = Math.floor(x / 128), tz1 = Math.floor(z / 128);
      if (t1.has(tx1 + ',' + tz1) && Own.gave(E, 1, tx1, tz1) && (!t2.size || Own.gave(E, 2, tx1 >> 1, tz1 >> 1) || d < E.R(2) * .86)) {
        if (built && who[0] !== 'exact') coarseInTun++;
      }
    });
  }
  ok(two === 0 && none === 0 && coarseInTun === 0, `tunnel sight corridor: 120 states, ${checked} columns, twice=${two}, none=${none}, built tunnel columns drawn by coarse=${coarseInTun}`);
}
console.log(fails ? `\n${fails} FAILED` : '\nall passed');
process.exit(fails ? 1 : 0);
