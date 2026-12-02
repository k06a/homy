// What sharing the far look of towns between workers saves (FarShare, 32_land.js; docs/WORLDGEN.md phase 6), without a browser.
// The page land of a scene and NW worker copies of the game; the far tiles of levels 2..5 around a point go to the workers in turns
// (as LodPool hands them out), each worker answering in order. With SHARE=1 the records a worker makes reach the others before their next
// tile (the page forwards them on the answer). Prints per worker: time, town plans made; the slowest worker is the time to the full ring.
//   node tools/farshare.bench.mjs            (both modes, Anton's two scenes)     NW=3 workers by default
import { game } from './gen/load.mjs';
const { house, land } = await import('./gen/lib.mjs');
const NW = +(process.env.NW || 3);
const SCENES = [['desert', { seed: 20261202, site: ['town'], biome: 'desert' }, null], ['canyon', { seed: 20261129, site: ['town'], relief: ['canyon'] }, [55, 2641]]];
for (const [name, spec, at] of SCENES) for (const share of [0, 1]) {
  const W = await game(), L = land(W, spec, house(W, spec)).L, m = L.meta, sp = m.spawn, cx = at ? at[0] : L.T.lx / 2, cz = at ? at[1] : L.T.lz / 2;
  const msg = { t: 'land', id: 1, st: W.StShare.all(L.T), seed: L.seed, opt: L.opt, pal: L.pal.slice(1), sx: L.lot.sx, sz: L.lot.sz, meta: { ox: m.ox, oz: m.oz, nf: m.nf, box: m.box, trees: m.trees, flora: m.flora || null, outs: m.outs || null, spawn: { x: sp.x, y: sp.y - L.ly, z: sp.z, yaw: sp.yaw } } };
  const ws = []; for (let i = 0; i < NW; i++) { const K = await game(); K.Settle.farOn = !!share; K.LodPool.serve(structuredClone(msg)); let plans = 0; const pf = K.Settle.plan; K.Settle.plan = function (L, s) { if (!s.plan) plans++; return pf.call(this, L, s); }; ws.push({ K, ms: 0, get plans() { return plans; } }); }
  const tiles = []; for (let k = 2; k <= 5; k++) { const sz = 32 * (2 << k); for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) tiles.push([k, Math.floor(cx / sz) + dx, Math.floor(cz / sz) + dz]); }
  tiles.forEach((t, i) => {
    const w = ws[i % NW], t0 = performance.now(), r = w.K.LodPool.serve({ t: 'lod', id: 1, j: i + 1, k: t[0], tx: t[1], tz: t[2], f: 0 }); w.ms += performance.now() - t0;
    if (share && r.fr) for (const o of ws) if (o !== w) o.K.LodPool.serve(structuredClone({ t: 'frc', id: 1, c: r.fr }));
    if (r.st) for (const o of ws) if (o !== w) o.K.LodPool.serve(structuredClone({ t: 'stc', id: 1, c: r.st }));
  });
  const slow = Math.max(...ws.map(w => w.ms)), sum = ws.reduce((a, w) => a + w.ms, 0);
  console.log(`${name} ${["plans (before)", "records shared"][share]}: ${tiles.length} far tiles on ${NW} workers · slowest worker ${Math.round(slow)} ms · all workers ${Math.round(sum)} ms · town plans ${ws.map(w => w.plans).join('+')} = ${ws.reduce((a, w) => a + w.plans, 0)}`);
}
