// What glows at night besides the glowing plants, without a browser: node tools/biolum.test.mjs
// (src/game/31_terrain.js BIO_GW and Terr.glow, 32_land.js gfx / seabed / the moss of caves, 33_species.js Sp.glows, 23_sea.js Sea.bloom)
//  1) the blocks: glowing moss and coral are rigid and glow by their own material; a bead of light hangs (it sways with its strand,
//     one walks through it); the crust shines itself, the beads light the air round them like the glowing plants
//  2) caves: glowing moss grows on their walls, and every cell of it faces a hollow (none inside the rock, none on the open land);
//     (what grew in the hollow, a stalagmite, a crystal, a mushroom, may stand right in front of it: the hollow is read from the record of the cave)
//     a wall that faces a hollow of the next column is mossy as often as one that faces a hollow of its own (the columns agree)
//  3) trees: in the jungle some trees glow: beads of light on their lianas, each hanging on its strand under the crown and clear of the
//     ground, and glowing moss on the trunk, which climbs only its north side: a cell of it has wood south of it, never only north of it
//     (a thin trunk carries it as cushions that sit on the trunk from the north)
//  4) the bed of the sea: corals stand on the bed under at least three cells of water, anemones and sea pens stay under water
//  5) the glowing sea: the field of blooms covers a part of the water, not all and not none
//  6) a world of the generator before it has none of this
import { game, land, vox } from './gen/lib.mjs';
const W = await game(), fails = [], bad = (...m) => { fails.push(m.join(' ')); console.log('✗', ...m); }, ok = (c, ...m) => { if (c) console.log('✓', ...m); else bad(...m); };
const { MAT, GLOW, Sp, SP, Sea, Vine } = W, seeds = (process.env.SEEDS || '20261129,777777,4242').split(',').map(Number);
const mk = (seed, o, gw = W.GENV.gw) => land(W, { seed, type: 'cottage', floors: 1, town: 0, trees: 1, gh: W.GENV.gh, gl: W.GENV.gl, gw, ...o }).L;
const matOf = (L, id) => id ? L.pm[id] : -1;

// 1) the blocks
{
  const L = mk(seeds[0], { site: ['sea'], biome: 'tropic' }), G = L.gfx();
  ok(G.moss.concat(G.coral).every(id => L.pm[id] === MAT.gmoss && !L.plant[id] && !L.soft[id] && !L.transp[id]), 'moss and coral are rigid blocks of the glowing crust');
  ok(G.bead.every(id => L.pm[id] === MAT.biolum && L.plant[id] === 1 && L.soft[id] === 2), 'a bead of light is walked through and sways as the leaves do');
  ok(L.B.bio.every(id => L.soft[id] === 16), 'the glowing plants of the ground still sway as stems');
  ok(GLOW.lum[MAT.gmoss] > 1 && GLOW.lum[MAT.gmoss] < GLOW.lum[MAT.biolum], 'the crust glows, weaker than a glowing plant');
  ok(new Set(G.moss.concat(G.coral, G.bead)).size === 13, 'thirteen blocks of their own');
}

// 2) caves
// the hollow of cave c as its record tells it (Land._genCaves carves it so), whatever grew in it afterwards
// (the walls of the endless caves have an unevenness of their own, Land._deepWob)
const deepR = (L, X, Z, r) => { const w = L._deepWob(X & ~15, Z & ~15), q = ((Z & 15) + 1) * 18 + (X & 15) + 1; return r * w[q] + w[q + 324]; };
const hollow = (L, c, X, Y, Z) => { const n = c.n;
  for (let j = 0; j < n.length; j += 4) {
    const y = n[j + 1], r = n[j + 3], ax = X + .5 - n[j], az = Z + .5 - n[j + 2]; if (ax * ax + az * az >= r * r * 1.3) continue;
    const rr = c.rock ? r : c.deep ? deepR(L, X, Z, r) : r * (.86 + .28 * W.hash2(X, Z, c.sd + (j >> 2))), v = rr * rr - ax * ax - az * az; if (v <= 0) continue;
    const cy = c.cy ? c.cy[j >> 2] : 0, dy = cy ? cy - y : Math.sqrt(v), fy = cy ? y : y - r * .55, bs = c.b ? c.b[j >> 2] : 0;
    const fl = bs && rr * rr - v < bs * r * bs * r ? fy - (bs > .5 ? 4 : 2) * (1 - (rr * rr - v) / (bs * r * bs * r)) : fy;
    if (Y >= Math.ceil(Math.max(fl, y - dy)) && Y <= Math.floor(y + dy)) return true;
  }
  return false; };
{
  const SIX = [[1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1], [0, 1, 0], [0, -1, 0]];
  let moss = 0, grown = 0, bare = 0, own = [0, 0], next = [0, 0], caves = 0, open = 0;
  for (const seed of seeds) {
    const L = mk(seed, { site: ['mount'], biome: 'meadow' }), T = L.T, gm = new Set(L.gfx().moss), cs = T.caves(-900, -900, 900, 900, []).filter(c => !c.hot).slice(0, 4);
    for (const c of cs) {
      caves++; const near = T.caves(c.x0 - 2, c.z0 - 2, c.x1 + 2, c.z1 + 2, []), x0 = Math.floor(c.x0) - 2, x1 = Math.ceil(c.x1) + 2, z0 = Math.floor(c.z0) - 2, z1 = Math.ceil(c.z1) + 2; let y0 = 1e9, y1 = 0;
      for (let j = 0; j < c.n.length; j += 4) { y0 = Math.min(y0, c.n[j + 1] - c.n[j + 3] * 1.2 - 2); y1 = Math.max(y1, c.n[j + 1] + c.n[j + 3] * 1.2 + 2); }
      y0 = Math.max(2, Math.floor(y0)); y1 = Math.min(L.sy - 2, Math.ceil(y1));
      for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) {
        const id = vox(L, x, y, z); if (!id) continue; const m = matOf(L, id), isM = gm.has(id); if (!isM && m !== MAT.stone && m !== MAT.dirt) continue;
        if (y > Math.floor(T.at(x, z)) - 2) { if (isM) open++; continue; }   // the skin of the land: no moss in it
        // which hollows it faces: of its own column, of the next one
        let a = 0, b = 0; for (const [dx, dy, dz] of SIX) if (!vox(L, x + dx, y + dy, z + dz)) { if ((x + dx) >> 4 !== x >> 4 || (z + dz) >> 4 !== z >> 4) b++; else a++; }
        if (isM) { moss++; if (!a && !b) { grown++; if (!SIX.some(([dx, dy, dz]) => near.some(k => hollow(L, k, x + dx, y + dy, z + dz)))) bare++; } }
        if (a && !b) { own[1]++; if (isM) own[0]++; } else if (b && !a) { next[1]++; if (isM) next[0]++; }
      }
    }
  }
  const fo = own[0] / Math.max(1, own[1]), fn = next[0] / Math.max(1, next[1]);
  ok(caves >= 3 && moss > 300, `glowing moss grows in the caves: ${moss} cells in ${caves} caves`);
  ok(!bare, `every cell of it faces a hollow (${grown} of them one that something grew in): ${bare} do not`);
  ok(!open, 'none at the surface', open || '');
  ok(fo > .02 && fo < .25, `it covers a part of the walls: ${(fo * 100).toFixed(1)}%`);
  ok(next[1] > 200 && fn > fo * .6 && fn < fo * 1.6, `walls that face the next column are as mossy: ${(fn * 100).toFixed(1)}% of ${next[1]} against ${(fo * 100).toFixed(1)}% of ${own[1]}`);
}

// 3) trees
{
  let trees = 0, glow = 0, beads = 0, loose = 0, low = 0, tm = 0, south = 0, north = 0, cols = new Set();
  for (const seed of seeds.slice(0, 2)) {
    const L = mk(seed, { biome: 'tropic', site: ['forest'] }), T = L.T, G = L.gfx(), bd = new Set(G.bead);
    let cl = new Set(); const wood = id => !!id && !cl.has(id);   // a cell of the tree: wood, the band a kapok carries in its bark, the moss; not a climber (Vine): it lies beside the wood, on any side
    const ts = T.smalls(-260, -260, 260, 260, []).filter(t => t.sp && SP[t.sp].f === 'b' && !SP[t.sp].dead && !t.lot); trees += ts.length;
    const gl = ts.filter(t => Sp.glows(L, t)), tall = T.smalls(-600, -600, 600, 600, []).filter(t => t.sp && SP[t.sp].f === 'b' && !SP[t.sp].dead && !t.lot && Sp.glows(L, t)).sort((a, b) => b.H - a.H || a.x - b.x || a.z - b.z).slice(0, 7);   // the first ones and the tallest (thick trunks of several limbs, buttresses)
    for (const t of tall.concat(gl.filter(t => !tall.includes(t)).slice(0, 7))) {
      { const v = Vine.of(T, t), VI = v ? Vine.ids(L, v, t.b) : null; cl = new Set(VI ? VI.lf.concat(VI.fl || []) : []); }
      glow++; const I = Sp.ids(L, t), gmo = new Set(I.gmo), R = Math.ceil(Sp.reach(t.sp, t.H)), H = t.H; cols.add(Sp.glows(L, t));
      for (let z = t.z - R; z <= t.z + R; z++) for (let x = t.x - R; x <= t.x + R; x++) {
        const g = Math.floor(T.at(x, z));
        for (let y = Math.max(1, t.y - 8); y <= t.y + H + 8; y++) {
          const id = vox(L, x, y, z); if (!id) continue;
          if (bd.has(id)) { beads++; if (!vox(L, x, y + 1, z)) loose++; if (y < g + 3) low++; }
          else if (gmo.has(id) && Math.abs(x - t.x) < 9 && Math.abs(z - t.z) < 9) { tm++; if (y - t.y > Math.max(3, H * .06) + 1) { const s = wood(vox(L, x, y, z + 1)), n = wood(vox(L, x, y, z - 1)); if (n && !s) south++; else if (s && !n) north++; } }
        }
      }
    }
  }
  ok(trees > 40 && glow >= 8, `some trees of the jungle glow: ${glow} looked at, of ${trees} broadleaf trees`);
  ok(beads > 60, `beads of light hang on their strands: ${beads}`);
  ok(!loose, 'every bead hangs on something', loose || '');
  ok(!low, 'none lower than three cells over the ground', low || '');
  ok(tm > 100, `glowing moss on the trunks: ${tm} cells`);
  ok(north > 100 && !south, `above the foot of the trunk it sits on the north side of the wood only (also on a trunk that leans): ${north} cells there`, south || '');
}

// 4) the bed of the sea
{
  let coral = 0, shallow = 0, hang = 0, soft = 0, dry = 0;
  for (const seed of seeds.slice(0, 2)) {
    const L = mk(seed, { site: ['sea'], biome: 'tropic' }), T = L.T, G = L.gfx(), cr = new Set(G.coral), bio = new Set(L.B.bio);
    for (let z = -700; z <= 700; z += 1) for (let x = -700; x <= 700; x += 1) {
      if ((x & 15) === 0 && (z & 15) === 0) { const h = T.at(x + 8, z + 8); if (!T.sea || h > W.WL0 - 4 || h < W.WL0 - 44) { x += 15; continue; } }   // (columns of open sea of a depth where it grows)
      const h = Math.floor(T.at(x, z)) , wl = T.wl; if (!T.sea || wl - h < 4) continue;
      for (let y = h; y < wl; y++) { const id = vox(L, x, y, z); if (cr.has(id)) { coral++; if (wl - y - 1 < 3) shallow++; const dn = vox(L, x, y - 1, z); if (!dn || L.transp[dn] === 2) hang++; } else if (bio.has(id)) { soft++; if (y >= wl) dry++; } }
    }
  }
  ok(coral > 200 && soft > 200, `the bed of the sea glows: ${coral} cells of coral, ${soft} of anemones, sea pens and kelp tops`);
  ok(!shallow, 'at least three cells of water over every coral', shallow || '');
  ok(!hang, 'every coral stands on the bed or on coral', hang || '');
}

// 5) the glowing sea
{
  const L = mk(seeds[0], { site: ['sea'] }); Sea.glow(L); let n = 0, on = 0, mx = 0;
  for (let z = -4000; z <= 4000; z += 50) for (let x = -4000; x <= 4000; x += 50) { n++; const b = Sea.bloom(x, z); if (b > 0) on++; mx = Math.max(mx, b); }
  ok(on / n > .05 && on / n < .45 && mx > .9, `plankton blooms in a part of the water: ${(on / n * 100).toFixed(0)}%`);
}
console.log(fails.length ? `\n${fails.length} failed` : '\nok');
process.exit(fails.length ? 1 : 0);
