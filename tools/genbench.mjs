// World generator speed in a worker, measured through the real worker protocol (LodPool.serve), no browser and no build:
//   node tools/genbench.mjs            (SEEDS: the three worlds below; STEPS=n how far the drive goes, 48 cells a step)
// A drive: the player moves along a line; every step the worker gets the far tiles of levels 0–3 around the player that are new (5×5 tiles
// a level) and the columns of exact voxels that are new (9×9 around), the way a worker of LodPool gets them. Two set-ups are timed:
//   one  — the worker as it is (LodPool.serve: one Land per world, far tiles and columns share the plans of its Terr);
//   two  — the worker of builds ≤ 393, rebuilt here: a Land for the far tiles and another one for the columns, each planning the region again.
// Both must send the same thing: the far tiles byte for byte and the columns colour for colour (a worker's ids are mapped by the page).
// Prints ms of far tiles and of columns for each, and the hashes. Also the cost per column and per far tile of each level.
import { game } from './gen/load.mjs';
import { land, fnv } from './gen/lib.mjs';
const WORLDS = [
  { seed: 5150, type: 'medit', site: ['town', 'sea'], biome: 'desert', nb: 'street' },
  { seed: 20261201, type: 'cottage', site: ['town', 'river'], biome: 'meadow' },
  { seed: 8086, type: 'any', site: ['forest', 'lake'], biome: 'autumn', relief: ['rift', 'sink'] },
];
const STEPS = +(process.env.STEPS || 40), STEP = 48;
function drive(W, spec, mode) {
  const h = land(W, spec), L = h.L, m = L.meta, sp = m.spawn, P = W.LodPool;
  const msg = { t: 'land', id: 1, seed: L.seed, opt: L.opt, pal: L.pal.slice(1), sx: L.lot.sx, sz: L.lot.sz, meta: { ox: m.ox, oz: m.oz, nf: m.nf, fh: m.fh, box: m.box, trees: m.trees, flora: m.flora || null, outs: m.outs || null, spawn: { x: sp.x, y: sp.y - L.ly, z: sp.z, yaw: sp.yaw } } };
  let tile, col;
  if (mode === 'one') { P.serve(structuredClone(msg)); tile = q => P.serve(q).d; col = q => P.serve(q); }
  else {   // the old worker: the far-tile land without the page's palette, the column land with it
    const mk = pal => { const x = structuredClone(msg), A = new W.Land(x.seed, { pal: [null], sx: x.sx, sz: x.sz, meta: x.meta }, pal ? x.pal : null, x.opt); A.meta.outs = x.meta.outs; A.gsent = x.pal.length + 1; return A; };
    const LT = mk(false), LC = mk(true);
    tile = q => { const st = 2 << q.k; return LT.lodData(q.tx, q.tz, 32 * st, st, Math.max(1, st >> 1), 0); };
    col = q => { const c = LC.gen(q.cx, q.cz), at = LC.gsent, add = LC.pal.length > at ? LC.pal.slice(at) : null; if (add) LC.gsent = LC.pal.length; return { ch: c.ch, at, add }; };
  }
  const ft = fnv(), fc = fnv(), wpal = [null, ...msg.pal], seen = new Set(), lv = [0, 0, 0, 0], ln = [0, 0, 0, 0];
  let tL = 0, tG = 0, nG = 0;
  const key = id => { const p = wpal[id]; return id ? (p ? p[0] * 16777216 ^ parseInt(p[1].slice(1, 7), 16) : -id) : 0; };
  for (let s = 0; s < STEPS; s++) {
    const px = 200 + s * STEP, pz = -300 + (s * STEP >> 2);
    for (let k = 0; k < 4; k++) { const st = 2 << k, size = 32 * st, cx = Math.floor(px / size), cz = Math.floor(pz / size);
      for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) { const id = k + ':' + (cx + a) + ':' + (cz + b); if (seen.has(id)) continue; seen.add(id);
        const t0 = performance.now(), d = tile({ t: 'lod', id: 1, j: 0, k, tx: cx + a, tz: cz + b, f: 0 }), dt = performance.now() - t0; tL += dt; lv[k] += dt; ln[k]++;
        for (const v of Object.values(d)) { if (v instanceof ArrayBuffer) { const u = new Int32Array(v, 0, v.byteLength >> 2); for (let i = 0; i < u.length; i += 7) ft(u[i]); } else if (typeof v === 'number') ft(v); } } }
    const ccx = Math.floor(px / 16), ccz = Math.floor(pz / 16);
    for (let b = -4; b <= 4; b++) for (let a = -4; a <= 4; a++) { const id = 'c' + (ccx + a) + ':' + (ccz + b); if (seen.has(id)) continue; seen.add(id);
      const t0 = performance.now(), r = col({ t: 'gen', id: 1, j: 0, cx: ccx + a, cz: ccz + b, T: 0 }); tG += performance.now() - t0; nG++;
      if (r.add) r.add.forEach((p, i) => wpal[r.at + i] = p);
      if (r.ch) for (const c of r.ch) { if (typeof c === 'number') fc(key(c)); else for (let i = 0; i < 4096; i += 13) fc(key(c[i])); } else fc(-7); }
  }
  return { tiles: Math.round(tL), cols: Math.round(tG), all: Math.round(tL + tG), perCol: +(tG / nG).toFixed(2), perTile: lv.map((t, k) => +(t / ln[k]).toFixed(1)), tileHash: ft.hex(), colHash: fc.hex(), colours: wpal.length };
}
let ok = true; const rows = [];
for (const spec of WORLDS) {
  const r2 = drive(await game(), spec, 'two'), r1 = drive(await game(), spec, 'one');   // a fresh copy of the game each: no plans carried over
  const same = r1.tileHash === r2.tileHash && r1.colHash === r2.colHash; ok = ok && same;
  rows.push({ world: spec.seed + ' ' + spec.site.join('+'), 'two lands ms': r2.all, 'one land ms': r1.all, 'all ×': +(r2.all / r1.all).toFixed(2), 'cols two': r2.cols, 'cols one': r1.cols, 'cols ×': +(r2.cols / r1.cols).toFixed(2), 'ms/col one': r1.perCol, 'ms/tile k0-3': r1.perTile.join(' '), same });
}
console.table(rows);
console.log(ok ? '✓ the same far tiles and columns' : '✗ the two set-ups sent different far tiles or columns');
process.exit(ok ? 0 : 1);
