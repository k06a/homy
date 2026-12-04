// The world of a lot is kept as runs (src/game/32_vox.js Runs, Land.slotWorld in 32_land.js):   node tools/lots.test.mjs
//  1. the kernel: for boxes of any size and filling (empty, full, random, air on top and inside) every cell read from the runs is the
//     cell of the dense box, and the runs of a column end where its last block ends;
//  2. real lots: the dense world of every built lot along the street of a few towns, made here as the land makes it (house or shop,
//     furnished), reads the same from its runs, cell by cell, and the runs take less than an eighth of what the dense worlds held;
//  3. the rule: what the land keeps of a lot has no dense array at all (no blocks, no furniture cells), and the columns the land makes
//     over the lot hold exactly the blocks of the dense world (but for the cells other makers own, roadside and crowns: counted, under 0.6%; the same count before the runs);
//  4. the outline a far tile takes of a lot (Land.slotSky) is the one computed from the dense world.
import { game, house, land, vox } from './gen/lib.mjs';
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('✗ ' + m); } else console.log('✓ ' + m); };
const W = await game(), { Runs } = W, D = W.dbg || W, SLOT = D.SLOT;
// 1 ---------------------------------------------------------------------------------------------------------------------------------
{ let s = 20261203; const rnd = () => (s = (s * 1103515245 + 12345) >>> 0) / 4294967296, ri = (a, b) => a + Math.floor(rnd() * (b - a + 1));
  let bad = 0, cells = 0, tail = 0;
  for (let t = 0; t < 60; t++) {
    const sx = ri(1, 23), sy = ri(1, 40), sz = ri(1, 23), b = new Uint16Array(sx * sy * sz), kind = t % 5;
    if (kind === 1) b.fill(ri(1, 65535));
    else if (kind > 1) for (let z = 0; z < sz; z++) for (let x = 0; x < sx; x++) { let y = 0; while (y < sy) { const v = rnd() < .4 ? 0 : ri(1, kind === 2 ? 3 : 65535), n = ri(1, 9); for (let k = 0; k < n && y < sy; k++, y++) b[(y * sz + z) * sx + x] = v; } }
    const p = Runs.of(b, sx, sy, sz);
    for (let y = 0; y < sy; y++) for (let z = 0; z < sz; z++) for (let x = 0; x < sx; x++) { cells++; if (Runs.at(p, x, y, z) !== b[(y * sz + z) * sx + x]) bad++; }
    for (let q = 0; q < sx * sz; q++) { const e = p.o[q + 1]; if (e > p.o[q] && !p.r[e * 2 - 1]) tail++; }
    if (!kind && p.r.length) bad++;
  }
  ok(!bad, `1. runs read as the dense box: ${cells} cells of 60 boxes, ${bad} differ`);
  ok(!tail, `1. no run of air on top of a column (${tail})`); }
// 2, 3, 4 ---------------------------------------------------------------------------------------------------------------------------
const SPECS = [{ seed: 20261129, site: ['town'] }, { seed: 9000001, type: 'castle', site: ['town'], nb: 'dense' }, { seed: 5150, site: ['town', 'sea'] }];
let lots = 0, dense = 0, kept = 0, diff = 0, cellsL = 0, apart = 0, cellsG = 0, skyBad = 0, noArr = 0, worst = 0;
const hash = [];
for (const spec of SPECS) {
  const L = land(W, spec).L, T = L.T, ly = L.ly; let h = 2166136261 >>> 0;
  for (let i = -3; i <= 3; i++) {
    if (!i || !T.built(i)) continue; const s = L.slot(i); lots++;
    const w = s.shop ? D.buildShop(s.seed, s.shop, !T.noRoad, (T.gw | 0) >= W.FOUND_GW) : D.buildHouse(s.plan, s.P); if (s.shop) D.furnishShop(w); else D.furnishWorld(w, s.P);
    const p = Runs.of(w.blk, w.sx, w.sy, w.sz); dense += w.blk.byteLength + (w.occ ? w.occ.byteLength : 0); worst = Math.max(worst, Runs.bytes(p) / w.blk.byteLength);
    for (let y = 0; y < w.sy; y++) for (let z = 0; z < w.sz; z++) for (let x = 0; x < w.sx; x++) { cellsL++; if (Runs.at(p, x, y, z) !== w.blk[(y * w.sz + z) * w.sx + x]) diff++; }
    // the outline from the dense world, as the code before the runs took it
    const m = new Uint16Array(w.pal.length); for (let k = 1; k < w.pal.length; k++) m[k] = L.bid(w.pal[k][0], w.pal[k][1]);
    const sky = L.slotSky(s), k = L.slotWorld(s); const kb = k.o ? Runs.bytes(k) : k.blk.byteLength + (k.occ ? k.occ.byteLength : 0); kept += kb;
    if (k.blk || k.occ || kb > w.blk.byteLength / 4) noArr++;
    { const b = w.blk, sx = w.sx, sz = w.sz, sy = w.sy, out = [], GY = W.GY;
      const at = (x, y, z) => { let v = b[(y * sz + z) * sx + x]; if (!v && x + 1 < sx) v = b[(y * sz + z) * sx + x + 1]; if (!v && z + 1 < sz) { v = b[(y * sz + z + 1) * sx + x]; if (!v && x + 1 < sx) v = b[(y * sz + z + 1) * sx + x + 1]; } return v; };
      for (let z = 0; z < sz; z += 2) { let run = null;
        for (let x = 0; x < sx; x += 2) {
          let y = sy - 1; while (y >= GY && !at(x, y, z)) y--;
          if (y < GY) { run = null; continue; }
          const y1 = y + 1, id = m[at(x, y, z)]; let y0 = y, id2 = 0; while (y0 > GY && (id2 = m[at(x, y0 - 1, z)]) === id) y0--;
          if (run && run[3] === y0 && run[4] === y1 && run[5] === id && run[0] + run[2] === x) run[2] += 2; else out.push(run = [x, z, 2, y0, y1, id]);
          if (y0 > GY && id2) { let y2 = y0 - 1; while (y2 > GY && m[at(x, y2 - 1, z)] === id2) y2--; out.push([x, z, 2, y2, y0, id2]); run = null; }
        } }
      if (JSON.stringify(out) !== JSON.stringify(sky)) skyBad++; }
    // the columns of the land over the lot
    for (let z = 0; z < w.sz; z++) for (let x = 0; x < w.sx; x++) for (let y = 0; y < w.sy; y++) {
      const v = vox(L, x + s.x0, y + ly, z), e = m[w.blk[(y * w.sz + z) * w.sx + x]]; cellsG++; if (v !== e) apart++;
      const pk = v ? L.pal[v] : null; h = Math.imul(h ^ (pk ? pk[0] * 16777216 ^ parseInt(String(pk[1]).slice(1, 7), 16) : 0), 16777619) >>> 0; }
  }
  hash.push(h.toString(16));
}
ok(lots >= 8, `2. lots walked: ${lots}`);
ok(!diff, `2. the runs of a real lot read as its dense world: ${cellsL} cells, ${diff} differ`);
ok(worst < 1 / 4 && kept < dense / 8, `2. runs against the dense world: the worst lot ${(worst * 100).toFixed(1)}% of its blocks (under 25%), all lots ${(kept / dense * 100).toFixed(1)}% of blocks and furniture cells (under 12.5%)`);
ok(!noArr, `3. the land keeps no dense array of a lot (${noArr})`);
ok(apart / cellsG < +(process.env.APART || .006), `3. the land's columns over the lots hold the blocks of the dense worlds: ${apart} of ${cellsG} cells apart (${(apart / cellsG * 100).toFixed(3)}%)`);
ok(!skyBad, `4. the outline of a lot for the far tiles is the one of the dense world (${skyBad} of ${lots} differ)`);
console.log(`  kept per lot ${(kept / lots / 1024).toFixed(0)} KB, dense per lot ${(dense / lots / 1048576).toFixed(2)} MB; hashes of the columns: ${hash.join(' ')}`);
if (fails) { console.log(`✗ lots: ${fails} failed`); process.exit(1); } console.log('✓ lots');
