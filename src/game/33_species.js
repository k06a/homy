// ---------- species of trees: rule sets instead of stored shapes ----------
// A species is one row: f — the form it grows by, H — its range of heights in cells (a cell is 20 cm), g — the measures of the
// form as fractions of the height, the colours of bark and leaves, and a few traits. A tree is { x, y, z, H, sp, seed, b, th }
// (b — biome, th — how deep in a thicket it stands, 0..1); Sp.draw writes it into a column cell by cell, the same on every device.
// Forms:
//   'b' a branching tree, Flora.grow fills its crown volume: g = [bare trunk, crown centre, crown radius, crown half height,
//       lobes around the main crown, trunk radius, upward pull of the branches]
//   'c' a conifer, tiers of drooping boughs: g = [bare trunk, radius of the lowest tier, tier spacing, droop, trunk radius]
//   'g' a grove of culms (bamboo): g = [radius of the grove, culms per cell of height]
// Traits: al — leaves in the autumn biome · st [chance, shortest, longest (of H), colour, wood] hanging strands (weeping twigs,
//   lianas, beard lichen, aerial roots) · fr [colour, share] fruit or blossom among the leaves · mk — colour of the bark marks ·
//   b2 — colour of the upper trunk · gap — share of leaf blocks left out (an airy crown) · dead — no leaves · vine — a climber
//   winds up the trunk · lean · rt — roots [how many, length, radius] in place of the usual ones
// the glowing moss of trunks (MAT.gmoss; its own shades: these blocks are a tree's, 79_fix.js)
const SP_GMOSS = ['#52e6a8', '#86f08a', '#62c0f0', '#b498f0'];
const SP = {
  // temperate
  oak: { f: 'b', H: [30, 112], g: [.24, .66, .4, .25, 4, .034, .03], bark: '#5a3d28', lf: ['#3f8a3a', '#4f9a3c', '#357a36'], al: ['#c98a2e', '#a8702a', '#d9a23a'] },
  maple: { f: 'b', H: [26, 92], g: [.32, .68, .33, .29, 2, .026, .08], bark: '#5e4630', lf: ['#4f9a3c', '#6bb04a', '#479040'], al: ['#d9772b', '#c8502c', '#e2a33a'] },
  linden: { f: 'b', H: [30, 100], g: [.28, .64, .27, .34, 1, .026, .12], bark: '#54402e', lf: ['#5aa844', '#6bb04a', '#4c9a3e'], al: ['#e2c23a', '#d9a833', '#c9c04a'] },
  birch: { f: 'b', H: [24, 92], g: [.36, .68, .19, .31, 0, .017, .25], bark: '#e6e2d6', mk: '#3a3530', lf: ['#8fc75a', '#a4d468', '#7ab650'], al: ['#ecc83a', '#f0d75a', '#d9a833'], st: [.3, .03, .1, '#8fc75a'] },
  aspen: { f: 'b', H: [30, 110], g: [.2, .6, .12, .4, 0, .018, .4], bark: '#b9b8a4', lf: ['#6fae4a', '#84bd58', '#5f9e40'], al: ['#e8b83a', '#f0cf4e', '#d99a2e'] },
  elm: { f: 'b', H: [36, 104], g: [.5, .8, .38, .17, 3, .028, .16], bark: '#5a4632', lf: ['#3f8a3a', '#4f9a3c', '#5aa844'], al: ['#d9b23a', '#c99a34', '#b8862e'] },
  willow: { f: 'b', H: [20, 70], g: [.3, .66, .4, .26, 3, .035, -.04], bark: '#5e4a2e', lf: ['#7fae4a', '#93bd58', '#6f9e40'], al: ['#c9c04a', '#d9c95a', '#a8b044'], st: [.95, .25, .6, '#8dbb52'] },
  apple: { f: 'b', H: [9, 24], g: [.3, .68, .44, .3, 0, .04, 0], bark: '#6b4a2e', lf: ['#4f9a3c', '#5aa844', '#3f8a3a'], fr: ['#e43b44', .05] },
  pine: { f: 'b', H: [34, 118], g: [.6, .86, .27, .1, 3, .022, .06], bark: '#5b3d27', b2: '#b56a3a', lf: ['#2f6b3a', '#3a7a44', '#2a5f3f'], gap: .12 },
  spruce: { f: 'c', H: [14, 128], g: [.1, .21, .085, .3, .02], bark: '#4e3524', lf: ['#2a5f3f', '#2f6b3a', '#24523a'] },
  fir: { f: 'c', H: [14, 112], g: [.06, .15, .07, .16, .018], bark: '#57483a', lf: ['#2f6b4a', '#377a52', '#285a40'] },
  larch: { f: 'c', H: [20, 100], g: [.18, .2, .1, .1, .018], bark: '#6a4a34', lf: ['#6fa844', '#84b852', '#5c983c'], al: ['#e2b23a', '#eac24e', '#d09a2e'], gap: .3 },
  snag: { f: 'b', H: [14, 70], g: [.3, .62, .26, .26, 1, .03, .05], bark: '#8c8274', lf: ['#8c8274'], dead: 1 },
  // tropics
  kapok: { f: 'b', H: [56, 140], g: [.6, .85, .32, .13, 3, .03, .05], bark: '#6a5a48', lf: ['#2f8a3a', '#48a040', '#2a7a34'], st: [.3, .15, .6, '#2e6e34'], vine: '#2e6e34', rt: [7, .3, .9] },
  jtree: { f: 'b', H: [22, 72], g: [.4, .72, .34, .26, 2, .026, .08], bark: '#5a3d28', lf: ['#2f8a3a', '#48a040', '#3a9440'], st: [.22, .1, .5, '#2e6e34'], fr: ['#ff7ad0', .012] },
  fig: { f: 'b', H: [30, 84], g: [.24, .62, .46, .2, 5, .04, 0], bark: '#6b5236', lf: ['#2f8a3a', '#3a9440', '#48a040'], st: [.13, .9, 1, '#6b5236', 1] },
  bamboo: { f: 'g', H: [20, 66], g: [.07, .34], bark: '#7fa83c', mk: '#5c8430', lf: ['#8fc75a', '#a4d468', '#7ab650'] },
  // sakura gardens
  sakura: { f: 'b', H: [14, 62], g: [.28, .66, .48, .2, 3, .03, -.06], bark: '#5a3a30', lf: ['#f4a6c8', '#f7b9d2', '#ee8fb8'], fr: ['#ffffff', .06] },
  jmaple: { f: 'b', H: [10, 32], g: [.3, .66, .5, .2, 2, .032, -.02], bark: '#4f3524', lf: ['#c8372d', '#e0563a', '#a82e2a'] },
  bpine: { f: 'b', H: [14, 46], g: [.4, .8, .44, .09, 4, .032, 0], bark: '#3f3028', lf: ['#2a5f3f', '#2f6b3a', '#24523a'], gap: .1, lean: .22 },
  ginkgo: { f: 'b', H: [24, 86], g: [.26, .62, .22, .34, 1, .022, .2], bark: '#6a5a48', lf: ['#e8c93a', '#f0d75a', '#d9b233'] },
  // savanna and swamp
  acacia: { f: 'b', H: [16, 48], g: [.55, .88, .5, .07, 2, .026, -.05], bark: '#5a3d28', lf: ['#7f9a3c', '#a8a04a', '#6f8a34'], gap: .1 },
  baobab: { f: 'b', H: [30, 72], g: [.6, .84, .34, .1, 4, .1, 0], bark: '#8a7460', lf: ['#7f9a3c', '#6f8a34', '#8fa844'], gap: .3 },
  cypress: { f: 'b', H: [26, 96], g: [.42, .7, .28, .26, 1, .04, -.04], bark: '#6a5644', lf: ['#4a7a3a', '#6a8f44', '#3f6e34'], st: [.5, .08, .3, '#9aa88a'], rt: [7, .16, 1.1] },
};
// who grows where: t — the trees of the biome (a slow noise picks the one that rules a stand, the rest mix in), w — at the water,
// a — in the mountains, d — in a thicket
const SP_BIOME = {
  0: { t: ['oak', 'birch', 'pine', 'maple', 'spruce', 'linden', 'aspen', 'oak', 'elm'], w: 'willow', a: 'spruce', d: 'spruce' },
  1: { t: ['spruce', 'fir', 'pine', 'spruce', 'larch', 'birch'], a: 'fir', d: 'spruce' },
  3: { t: ['kapok', 'jtree', 'jtree', 'bamboo', 'jtree', 'fig'], d: 'kapok' },
  4: { t: ['maple', 'oak', 'birch', 'larch', 'maple', 'linden', 'spruce'], w: 'willow', a: 'larch', d: 'spruce' },
  5: { t: ['sakura', 'bamboo', 'sakura', 'jmaple', 'bpine', 'ginkgo'], w: 'willow' },
  6: { t: ['acacia', 'acacia', 'baobab', 'acacia', 'snag'] },
  7: { t: ['cypress', 'willow', 'cypress', 'snag', 'cypress'], d: 'cypress' },
};
// bushes per biome: [form (0 a dome, 1 a spray of arching stems, 2 a low mat), radius from, to, height / radius, two leaf colours,
// colour of flowers or berries (0 — none), their share]
const BUSH = {
  0: [[0, 2.5, 4.5, 1.1, '#3f8a3a', '#4f9a3c', 0, 0], [0, 2, 3.5, 1, '#4a9440', '#5aa844', '#e43b6a', .1], [2, 3, 5, .35, '#2f6b4a', '#377a52', '#3b4f9a', .05], [1, 3, 4.5, 1.5, '#5aa844', '#6bb04a', '#f6f1e6', .14]],
  1: [[2, 3, 5, .35, '#2f6b4a', '#377a52', '#3b4f9a', .05], [0, 2, 3, .9, '#6a8f44', '#7fa04a', 0, 0]],
  3: [[0, 3, 5, 1, '#2f8a3a', '#48a040', '#ff4a6a', .1], [1, 3, 5, 1.4, '#3a9440', '#58b04a', 0, 0], [0, 2.5, 4, 1, '#2f8a3a', '#3a9440', '#ffc24a', .08]],
  4: [[0, 2.5, 4.5, 1.1, '#d9772b', '#e2a33a', 0, 0], [0, 2, 3.5, 1, '#a8702a', '#c98a2e', '#c8372d', .12], [2, 3, 5, .35, '#2f6b4a', '#377a52', '#3b4f9a', .05]],
  5: [[0, 2.5, 4, .85, '#3f8a3a', '#4f9a3c', '#f77bba', .32], [0, 2, 3, 1, '#2f6b3a', '#3a7a44', 0, 0], [0, 2.5, 4, .85, '#3f8a3a', '#4f9a3c', '#ffffff', .3], [0, 2.5, 4, .85, '#3a7a44', '#4f9a3c', '#e43b44', .28]],
  6: [[1, 2.5, 4, 1.2, '#8a6a3a', '#a8a04a', 0, 0], [0, 2, 3, .8, '#7f9a3c', '#a8a04a', '#feae34', .06]],
  7: [[0, 2.5, 4, .9, '#4a7a3a', '#6a8f44', 0, 0], [2, 3, 5, .3, '#4f7a3c', '#3f6e34', 0, 0]],
};
// a strand (a liana, a weeping twig, beard lichen) hangs right under a leaf of its clump: it was put under the smooth outline of
// the clump, and where the ragged rim had no leaf there it hung in the air (tools/gen land: a liana of a kapok, seed 144965597)
const Sp = {
  // ---- the undergrowth: bushes, ferns, tussocks, stumps, fallen trunks, young trees (Terr.under gives p) ----
  uids(L, b) {
    const M = L._ub || (L._ub = new Map()); let I = M.get(b);
    if (!I) { const lv = c => L.bid(MAT.leaves, c);
      I = { bush: (BUSH[b] || BUSH[0]).map(r => [lv(r[4]), lv(r[5]), r[6] ? L.bid(MAT.petal, r[6]) : 0]), fern: [lv(b === 4 ? '#a8963a' : '#3f8f3a'), lv(b === 4 ? '#c9a83e' : '#57a03e')],
        tuss: [lv(b === 6 ? '#a8a04a' : b === 4 ? '#b8a84a' : '#6fae4a'), lv(b === 6 ? '#c9bb5a' : '#8fc75a'), L.bid(MAT.petal, '#e9dcc0')], moss: treeId(L, L.bid(MAT.grass, '#4a7a34')), snow: lv('#eef3f7'),
        bark: treeId(L, L.bid(MAT.wood, '#5a3d28')), dead: treeId(L, L.bid(MAT.wood, '#8c8274')), cap: L.bid(MAT.plain, '#d8a23a'), twig: treeId(L, L.bid(MAT.wood, '#7a5a34')) };
      M.set(b, I); }
    return I;
  },
  under(L, p, X0, Z0, X1, Z1, put, gh) {
    const k = p.kind; if (k === 'sap') return this.draw(L, p, X0, Z0, X1, Z1, put);
    const I = this.uids(L, p.b), sd = p.seed, v = p.v;
    if (k === 'log') {   // a fallen trunk: it lies along the slope, moss on its back, the plate of its roots stands at one end, a few stubs of branches
      if (!p.sk) {
        const ca = Math.cos(p.a), sa = Math.sin(p.a), n = p.len, r = p.rad, ax = p.x + .5 - ca * n, az = p.z + .5 - sa * n, bx = p.x + .5 + ca * n, bz = p.z + .5 + sa * n, ay = p.y0 + r * .7, by = p.y1 + r * .6, S = [ax, ay, az, bx, by, bz, r, r * .75];
        for (let i = 0; i < 5; i++) { const q = i / 5 * TAU + v * 6, c = Math.cos(q) * r * 2.3, u = Math.sin(q) * r * 2.3; S.push(ax, ay, az, ax - sa * c - ca * .8, ay + u, az + ca * c - sa * .8, r * .55, .5); }
        for (let i = 0; i < 3; i++) { const t = .35 + i * .22, q = hash2(i, 5, sd) * 2 - 1, m = 2 + r * 1.5; S.push(ax + (bx - ax) * t, ay + (by - ay) * t, az + (bz - az) * t, ax + (bx - ax) * t - sa * q * m + ca, ay + (by - ay) * t + m * (1 - Math.abs(q) * .6), az + (bz - az) * t + ca * q * m + sa, .55, .45); }
        const e = n + r * 3 + 2; p.sk = { seg: new Float32Array(S), leaf: new Float32Array(0), box: [p.x - e, 0, p.z - e, p.x + e + 1, 999, p.z + e + 1] }; p.cy = (ay + by) / 2 + r * .15;
      }
      const wood = p.th > .5 || (sd & 4) ? I.dead : I.bark, ms = .3 + p.th * .5;
      return Flora.draw(p.sk, X0, Z0, X1, Z1, put, (x, y, z) => y >= p.cy && hash2(x, z + y * 3, sd) < ms ? I.moss : wood, null, 1, true);   // trees hang together (Flora.draw tie)
    }
    const B = k === 'bush' ? BUSH[p.b] || BUSH[0] : null, bi = B ? Math.floor(v * B.length) % B.length : 0, row = B ? B[bi] : null, ids = B ? I.bush[bi] : null, q2 = hash2(sd & 1023, 7, 3);
    const r = B ? row[1] + (row[2] - row[1]) * q2 : k === 'fern' ? 2.6 + q2 * 2 + p.th * 2 : k === 'tuss' ? 1.4 + q2 * 1.4 : 1.5 + q2 * 1.3, R = Math.ceil(r) + 1, snow = p.b === 1;
    for (let z = Math.max(Z0, p.z - R); z <= Math.min(Z1, p.z + R); z++) for (let x = Math.max(X0, p.x - R); x <= Math.min(X1, p.x + R); x++) {
      const dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz); if (d > r) continue;
      const g = gh(x, z), n = hash2(x, z, sd); if (g > p.y + 3 || g < p.y - 4) continue;
      if (k === 'bush') {
        const f = row[0], qq = 1 - d * d / (r * r);
        if (f === 1) {   // a spray: stems arch out of one root
          const an = (Math.atan2(dz, dx) + Math.PI) / TAU * 7, c = Math.abs(an - Math.floor(an) - .5) * d; if (c > .75 && d > 1) continue;
          const y = g + Math.round(r * row[3] * (1 - (1 - d / r) * (1 - d / r))); if (d < r * .45) put(x, y - 1, z, I.twig, true);
          put(x, y, z, ids[2] && n < row[7] * 2 ? ids[2] : ids[0], true); put(x, y + 1, z, ids[2] && n > 1 - row[7] ? ids[2] : ids[1], true);
        } else {
          if (f === 2 && qq < n * .4) continue;
          const hh = Math.max(1, Math.round(r * row[3] * Math.sqrt(qq) * (.8 + .4 * n)));
          for (let Y = g; Y < g + hh; Y++) { const h2 = hash2(x + Y * 7, z, sd); put(x, Y, z, ids[2] && Y >= g + hh - 2 && h2 < row[7] ? ids[2] : snow && Y === g + hh - 1 ? I.snow : h2 > .7 ? ids[1] : ids[0], true); }
        }
      } else if (k === 'fern') {   // fronds rise from the middle and bow down at the tips
        const an = (Math.atan2(dz, dx) + Math.PI) / TAU * 6 + (sd & 3) * .2, c = Math.abs(an - Math.floor(an) - .5) * d; if (c > .6 && d > 1) continue;
        put(x, g + Math.round(r * .55 * Math.sin(Math.min(1, d / r) * 2.6)), z, I.fern[n < .4 ? 1 : 0], true); if (d < 1) put(x, g, z, I.fern[0], true);
      } else if (k === 'tuss') {   // a tussock of tall grass, some blades carry a plume
        const hh = 2 + Math.floor(n * 3.4 * (1 - d / (r + 1))); for (let Y = g; Y < g + hh; Y++) put(x, Y, z, I.tuss[Y === g + hh - 1 ? 1 : 0], true); if (n > .8 && hh > 3) put(x, g + hh, z, I.tuss[2], true);
      } else {   // a stump: a mossy top, a bracket fungus on its side
        const hh = 2 + Math.floor(n * 2 + q2 * 2); for (let Y = Math.min(g, p.y - 2); Y < p.y + hh; Y++) put(x, Y, z, Y === p.y + hh - 1 && n < .6 ? I.moss : I.bark); if (d > r - 1 && n < .14) put(x + Math.sign(dx), p.y + 1, z + Math.sign(dz), I.cap, true);
      }
    }
  },
  // block ids of a species in a land (made on first use: the palette of an old world keeps its order)
  ids(L, t) {
    const S = SP[t.sp], au = t.b === 4 && S.al, key = t.sp + (au ? 'a' : t.b === 1 ? 's' : ''), M = L._sp || (L._sp = new Map()); let I = M.get(key);
    if (!I) {
      const tb = (m, c) => treeId(L, L.bid(m, c));   // (marked as a tree's: 79_fix.js; not t, which is the tree)
      I = { bark: tb(MAT.wood, S.bark), lf: (au ? S.al : S.lf).map(c => tb(S.dead ? MAT.wood : MAT.leaves, c)), b2: S.b2 ? tb(MAT.wood, S.b2) : 0, mk: S.mk ? tb(MAT.wood, S.mk) : 0,
        fr: S.fr ? tb(MAT.petal, S.fr[0]) : 0, st: S.st ? tb(S.st[4] ? MAT.wood : MAT.leaves, au && !S.st[4] ? S.al[0] : S.st[3]) : 0, vine: S.vine ? tb(MAT.leaves, S.vine) : 0,
        moss: tb(MAT.grass, '#4a7a34'), lich: tb(MAT.leaves, '#9aa88a'), snow: tb(MAT.leaves, '#eef3f7') };
      if (L.T.gw >= BIO_GW) { I.gmo = SP_GMOSS.map(c => tb(MAT.gmoss, c)); I.bead = L.gfx().bead.map(id => treeId(L, id)); I.lia = tb(MAT.leaves, '#2e6e34'); }   // what glows on a tree at night: moss on the trunk, beads of light on its strands, the liana they hang on
      if (t.b === 1 && S.f === 'b' && !S.dead) I.lf[1] = I.snow;   // snow dusts the crowns in the snowy land
      M.set(key, I);
    }
    return I;
  },
  // Does the tree glow at night (since BIO_GW)? 0 — no, else 1 + the colour of its beads (the moss takes it modulo its own colours). Every
  // tree of a night garden (Terr.glow) does, and some elsewhere: two in five in the jungle, one in three in the swamp, one in eight in a
  // thicket; the colour belongs to the place (128 cells), so a wood glows in one colour and the next one in another.
  glows(L, t) {
    const T = L.T; if (T.gw < BIO_GW || t.lot) return 0;
    const u = hash2(t.seed, 5, 792), p = t.b === 3 ? .4 : t.b === 7 ? .33 : (t.th || 0) > .3 ? .125 : 0;
    if (u >= p && T.glow(t.x, t.z) < .15) return 0;
    return 1 + ((hash2(t.x >> 7, t.z >> 7, T.s + 793) * 5) | 0);
  },
  // radius of the crown (for the woods seen from afar) and how far from the trunk the tree may reach (crown, roots)
  cr(t) { const S = SP[t.sp], g = S.g; return S.dead ? 0 : S.f === 'b' ? t.H * g[2] * (g[4] ? 1.12 : 1) : S.f === 'c' ? t.H * g[1] * .7 : 2 + t.H * .08; },
  reach(sp, H) { const S = SP[sp], g = S.g; return S.f === 'b' ? Math.max(H * g[2] * 1.5 + 8, H * (S.rt ? S.rt[1] : .22) + 4) : S.f === 'c' ? H * g[1] + 3 : H * (g[0] + .22) + 5; },
  // the skeleton of a branching tree (memoised)
  skel(T, t) {
    return Flora.get('s' + Flora.wid(T) + ':' + t.seed + t.sp + ':' + t.H + ':' + t.x + ',' + t.y + ',' + t.z + (t.lot ? 'l' : ''), () => {
      const S = SP[t.sp], g = S.g, H = t.H, x = t.x + .5, z = t.z + .5, y = t.y, R = RNG(t.seed + 5), big = clamp((H - 30) / 80, 0, 1);
      const rx = Math.max(3, H * g[2]), ry = Math.max(2.5, H * g[3]), cy = y + H * g[1], n = g[4], env = [[x, cy, z, rx * (n ? .72 : 1), ry]];
      for (let i = 0; i < n; i++) { const a = (i + R() * .7) / n * TAU, d = rx * (.5 + R() * .2); env.push([x + Math.cos(a) * d, cy + (R() - .6) * ry * .8, z + Math.sin(a) * d, rx * (.48 + R() * .14), ry * (.6 + R() * .3)]); }
      const r0 = Math.max(.6, H * g[5]), rt = S.rt || [H > 15 ? 3 + (t.seed >>> 7) % 3 : 0, .22, .75], D = 2 + 2 * big;
      return Flora.grow({ x: t.x, y, z: t.z, seed: t.seed, top: H * g[0], env, n: Math.round(70 + H * 3 + 340 * big), D, di: Math.max(7, H * (.3 - .1 * big)), dk: 2.4 + 4.6 * big, r0, lean: S.lean || .05,
        tropism: [0, g[6], 0], leaf: 2.6 + H * .035 + (S.dead ? -1 : 0), roots: t.lot ? 0 : rt[0], rootL: H * rt[1], rootR: r0 * rt[2], ground: (x, z) => Math.floor(T.at(x, z)) });
    });
  },
  // write the part of a tree that falls into the columns X0..X1 × Z0..Z1 (inclusive) through put(x, y, z, id, soft)
  draw(L, t, X0, Z0, X1, Z1, put) {
    const S = SP[t.sp], I = this.ids(L, t), H = t.H, sd = t.seed, far = this.far = (L._lt | 0) >= 4;   // far tiles in cubes of 4 cells and more: one leaf colour per tree, so that their faces merge into long runs
    if (S.f === 'c') return this.conic(t, S, I, X0, Z0, X1, Z1, put, true);
    if (S.f === 'g') return this.grove(t, S, I, X0, Z0, X1, Z1, put);
    const sk = this.skel(L.T, t), b = sk.box; if (b[3] < X0 || b[0] > X1 + 1 || b[5] < Z0 || b[2] > Z1 + 1) return;
    // bark: marks of a birch, the orange upper trunk of a pine, a climber that winds up a jungle trunk, moss on the foot of the
    // trunk and on the roots (thick in a thicket, in the swamp and in the jungle; on some trees elsewhere)
    // (since BIO_GW the moss of a tree that glows (Sp.glows) glows: all round only at the very foot and on the roots (gf), in cushions of
    // two cells; above that it glows on the north side of the trunk alone, up to two fifths of its height: at night it shows where north is.
    // The moss of a thicket that covers a trunk to half its height stays the ordinary one on the other sides)
    const gv = this.glows(L, t), gmo = gv ? I.gmo[(gv - 1) % I.gmo.length] : 0;
    const th = t.th || 0, ms = t.lot ? 0 : H * Math.max(gv ? .14 : 0, th > 0 || t.b === 7 || t.b === 3 ? .16 + th * .3 : (sd >>> 9) % 4 === 0 ? .1 : 0), y0 = t.y, cxv = t.x + .5, czv = t.z + .5, gf = Math.min(ms, Math.max(3, H * .06));
    const bark = (x, y, z, qx, qz, up) => {
      const dy = y - y0;
      if (gmo && dy > 1 && dy < H * .4 && up > .8 && qz < -.5 && -qz > Math.abs(qx) * .7 && hash2(x + y * 31, z, sd + 9) < .8 * (1 - dy / (H * .4)) + .12) return gmo;   // (north of the axis of a limb that stands upright, the cell south of it is wood: a leaning trunk keeps its moss on the north, a buttress or a bough that slants carries none: its north is its underside or its top)
      if (ms && dy < ms && hash2(x + y * 3, z * 5 + y, sd) < (1 - dy / ms) * .85) return gmo && dy < gf && hash2((x >> 1) + (y >> 1) * 31, z >> 1, sd + 7) < .55 ? gmo : I.moss;   // (it glows all round only at the very foot and on the roots)
      if (I.vine && dy > 1 && dy < H * .62 && ((Math.atan2(z + .5 - czv, x + .5 - cxv) + Math.PI + dy * .32) % TAU) < .7) return I.vine;
      if (I.mk && hash2(x * 5 + y, z + y * 3, sd) < .13) return I.mk;
      return I.b2 && dy > H * .45 + hash2(x, z, sd) * 6 ? I.b2 : I.bark;
    };
    const gap = S.dead ? 2 : S.gap || 0, fr = S.fr, lf = far ? (x, y, z) => hash2(x, y * 3 + z * 5, sd) < gap ? 0 : I.lf[0] : (x, y, z) => { const q = hash2(x, y * 3 + z * 5, sd); return q < gap ? 0 : fr && q > 1 - fr[1] ? I.fr : q < gap + .26 ? I.lf[1] : q > .93 ? I.lf[2] : I.lf[0]; };
    const mac = H >= 36 ? 2 : 1;
    Flora.draw(sk, X0, Z0, X1, Z1, put, bark, lf, mac, true);
    // a trunk too thin to have a north side of its own cells carries the moss as cushions that sit on it from the north
    if (gmo) for (let i = 0, Sg = sk.seg, top = y0 + H * .4; i < Sg.length; i += 8) {
      const ax = Sg[i], ay = Sg[i + 1], az = Sg[i + 2], dx = Sg[i + 3] - ax, dy = Sg[i + 4] - ay, dz = Sg[i + 5] - az, ra = Sg[i + 6], rb = Sg[i + 7];
      if (dy < .2 || ay > top || dx * dx + dz * dz > dy * dy * .25) continue;   // (what stands upright below two fifths of the height: the trunk)
      for (let y = Math.max(y0 + 2, Math.ceil(ay - .5)); y + .5 <= ay + dy && y < top; y++) {
        const u = (y + .5 - ay) / dy, cx = ax + dx * u, cz = az + dz * u, rr = ra + (rb - ra) * u, x = Math.floor(cx), z = Math.floor(cz) - 1;
        if (x < X0 || x > X1 || z < Z0 || z > Z1) continue;
        const ex = x + .5 - cx, ez = z + .5 - cz; if (ex * ex + ez * ez <= rr * rr) continue;   // (wood: a thick trunk, its own north cells carry the moss)
        if (hash2(x + y * 31, z, sd + 9) < .8 * (1 - (y - y0) / (H * .4)) + .12) put(x, y, z, gmo, true);
      }
    }
    // strands hang from the leaf clumps: weeping twigs, lianas, aerial roots; in a thicket beard lichen hangs from everything
    // (since BIO_GW the strands of a tree that glows carry beads of light: at the tip and every sixth cell; a tree of a night garden that has
    // no strands of its own grows lianas for them)
    const st = S.st || (th > .3 && !S.dead ? [.3, .02, .07, 0] : gv && !S.dead && L.T.glow(t.x, t.z) >= .15 ? [.28, .06, .2, 0] : null); if (!st || (far && L._lt >= 8)) return;
    const F = sk.leaf, sid = S.st ? I.st : th > .3 ? I.lich : I.lia, m = H >= 48 ? 3 : 2, bd = gv && !st[4] ? I.bead[(gv - 1) % I.bead.length] : 0;
    for (let i = 0; i < F.length; i += 4) {
      const r = F[i + 3]; if (F[i] + r < X0 || F[i] - r > X1 + 1 || F[i + 2] + r < Z0 || F[i + 2] - r > Z1 + 1) continue;
      for (let j = 0; j < m; j++) {
        if (hash2(i, j, sd) > st[0]) continue;
        const a = hash2(i, j + 7, sd) * TAU, q = .35 + .6 * hash2(i, j + 13, sd), x = Math.floor(F[i] + Math.cos(a) * r * q), z = Math.floor(F[i + 2] + Math.sin(a) * r * q);
        if (x < X0 || x > X1 || z < Z0 || z > Z1) continue;
        let yb = Math.floor(F[i + 1] - r * .75 * Math.sqrt(1 - q * q)), len = Math.min(yb - y0 - 3, Math.round(H * (st[1] + (st[2] - st[1]) * hash2(i, j + 19, sd))));
        if (len > 0) {   // the strand starts right under the lowest leaf of its clump in its column (the rim is ragged), none where the column has no leaf
          const lo = Flora.bottom(sk, i, x, z, lf, mac, true); if (lo == null) continue;
          const bot = yb - len + 1; yb = lo - 1; len = Math.min(Math.max(yb - bot + 1, 1), yb - y0 - 3);
        }
        for (let k = 0; k < len; k++) put(x, yb - k, z, bd && (k === len - 1 || (k + i) % 6 === 1) ? bd : sid, true);
        if (S.st && st[4] && len > 4) for (let k = len; k < len + 6; k++) put(x, yb - k, z, sid, true);   // an aerial root goes down into the ground
      }
    }
  },
  // (in a thicket the lower boughs have died off in the shade: the trunks stand bare to a third of their height, one can walk and see between them)
  // a conifer: a tapering trunk and tiers of boughs that droop outwards; every tier is cut into boughs, snow lies on them in the snowy land
  // tie: a green leader runs on from the top of the trunk to the tip, so the top tier does not hang above a gap
  conic(t, S, I, X0, Z0, X1, Z1, put, tie) {
    const H = t.H, g = S.g, cx = t.x + .5, cz = t.z + .5, R0 = Math.max(2.2, H * g[1]), rt = Math.max(.55, H * g[4]), y0 = Math.max(2, Math.round(H * (g[0] + ((t.th || 0) > 0 && !t.lot ? .2 + t.th * .15 : 0)))), sp = clamp(Math.round(H * g[2]), 3, 7), dr = g[3];
    const x0 = Math.max(X0, Math.floor(cx - R0 - 1)), x1 = Math.min(X1, Math.ceil(cx + R0)), z0 = Math.max(Z0, Math.floor(cz - R0 - 1)), z1 = Math.min(Z1, Math.ceil(cz + R0)); if (x0 > x1 || z0 > z1) return;
    const sd = t.seed, snow = t.b === 1, gap = S.gap || 0, span = H + 1 - y0, ns = H > 40 ? 9 : 7, th = t.th || 0, ms = t.lot ? 0 : H * (th > 0 ? .12 + th * .2 : 0);
    const far = this.far, mb = H >= 56 ? 1 : 0;   // a tall conifer is made of 2-cell blocks (like the crowns of big broadleaf trees): four times fewer faces
    for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) {
      const dx = x + .5 - cx, dz = z + .5 - cz, d = Math.hypot(dx, dz);
      if (tie && d <= .55) for (let y = Math.ceil(H * .94); y <= H + 1; y++) put(x, t.y + y, z, I.lf[0], true);
      if (d <= rt * 1.8 + 1) for (let y = -3; y < H * .94; y++) { if (d <= Math.max(.55, rt * (1 - y / H * .8) + (y < 3 ? (3 - y) * rt * .25 : 0))) put(x, t.y + y, z, ms && y < ms && hash2(x + y * 3, z * 5 + y, sd) < (1 - y / ms) * .85 ? I.moss : I.bark); }
      const ex = mb ? (x | 1) - cx : dx, ez = mb ? (z | 1) - cz : dz, e = mb ? Math.hypot(ex, ez) : d;
      if (e > R0 + 1) continue;
      const an = (Math.atan2(ez, ex) + Math.PI) / TAU * ns;
      for (let y = y0; y <= H + 1; y++) {
        const yy = (mb ? (y | 1) : y) + e * dr - y0, k = yy / span; if (k >= 1) break;
        const tier = Math.floor(yy / sp), p = yy / sp - tier; if (p > .58) continue;   // the gap between two tiers
        const sec = Math.floor(an + tier * .37) % ns, r = R0 * Math.pow(1 - k, .85) * (1 - p * .5) * (.72 + .4 * hash2(sec, tier, sd)) + .8;
        if (e > r || (gap && hash2((x >> mb) + (y >> mb) * 7, z >> mb, sd) < gap)) continue;
        put(x, t.y + y, z, snow && p + 1 / sp > .58 ? I.snow : far ? I.lf[0] : hash2(sec, tier + 9, sd) < .3 ? I.lf[1] : th > .3 && e > r - 1.2 && p < .2 && hash2(x >> mb, (z >> mb) + (y >> mb), sd) < .12 ? I.lich : I.lf[0], true);
      }
    }
  },
  // a grove of bamboo: thin culms with darker joints that arch outwards at the top, tufts of leaves on their upper half
  grove(t, S, I, X0, Z0, X1, Z1, put) {
    const H = t.H, rg = 1.5 + H * S.g[0], rr = rg + H * .22 + 3; if (t.x + rr < X0 || t.x - rr > X1 || t.z + rr < Z0 || t.z - rr > Z1) return;
    const R = RNG(t.seed + 9), n = Math.round(4 + H * S.g[1]), P = (x, y, z, id, soft) => { if (x >= X0 && x <= X1 && z >= Z0 && z <= Z1) put(x, y, z, id, soft); };
    for (let i = 0; i < n; i++) {
      const a = R() * TAU, d = Math.sqrt(R()) * rg, bx = t.x + .5 + Math.cos(a) * d, bz = t.z + .5 + Math.sin(a) * d, h = Math.round(H * (.5 + R() * .5)), la = a + (R() - .5) * 1.2, ln = (.08 + R() * .22) * h, ph = (R() * 6) | 0;
      let x = 0, z = 0;
      for (let y = -3; y <= h; y++) {
        const k = Math.max(0, y / h), o = ln * k * k * k; x = Math.floor(bx + Math.cos(la) * o); z = Math.floor(bz + Math.sin(la) * o);
        P(x, t.y + y, z, (y + ph) % 6 === 5 ? I.mk : I.bark);
        if (k > .42 && hash2(i * 31 + y, 3, t.seed) < .42) { const q = (hash2(i * 31 + y, 4, t.seed) * 4) | 0, ox = [1, -1, 0, 0][q], oz = [0, 0, 1, -1][q], id = I.lf[(i + y) % 3]; P(x + ox, t.y + y, z + oz, id, true); if (k > .6) P(x + ox * 2, t.y + y - 1, z + oz * 2, id, true); }
      }
      for (let j = 1; j <= 3; j++) P(Math.floor(bx + Math.cos(la) * (ln + j)), t.y + h + 1 - j, Math.floor(bz + Math.sin(la) * (ln + j)), I.lf[j % 3], true);   // the nodding tip
    }
  },
};
