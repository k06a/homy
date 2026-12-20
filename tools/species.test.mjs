// The flora as tables (src/game/33_species.js, worlds since FLORA_GW): species of trees, bushes and climbers are rows, and every row
// makes a plant that holds together. No browser, a few seconds.
//   tables    every name of a biome list is a row; the rows of the older worlds are the ones they were made by (a pinned hash)
//   trees     every species at three sizes: it grows, stays inside its reach, column by column gives the same tree as in one piece
//   rosette   a tree of the form 'r' is one piece that stands on the ground
//   bushes    every row of BUSH2: it grows, stays inside the reach of a bush, is one piece that stands on the ground
//   climbers  every climber on every host form: each of its cells hangs together with the host (docs/ARCHITECTURE.md "A climber
//             has a support"), stays inside the reach of the host, a world older than FLORA_GW has none, the share of hosts is VINE_P
//   node tools/test.mjs species      PART=trees node tools/species.test.mjs
import { load, fakeLand, GY } from './flora.mjs';
import { GW } from './genv.mjs';
const X = load(), PART = process.env.PART || '';
let bad = 0; const fail = m => { bad++; console.log('FAIL ' + m); }, on = p => !PART || PART.split(',').includes(p);
const fnv = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(16); };
// a plant into a sparse set of cells: Map "x,y,z" → id; cols — draw it column by column (16×16, as the game does) or in one piece
const key = (x, y, z) => x + ',' + y + ',' + z;
function grow(draw, R, cols) {
  const M = new Map(); let far = 0;
  const put = (x, y, z, id, soft) => { if (Math.max(Math.abs(x), Math.abs(z)) > R) far++; const k = key(x, y, z); if (soft && M.has(k)) return; M.set(k, id); };
  if (!cols) draw(-R - 8, -R - 8, R + 8, R + 8, put);
  else for (let cz = (-R - 8) >> 4; cz <= (R + 8) >> 4; cz++) for (let cx = (-R - 8) >> 4; cx <= (R + 8) >> 4; cx++) draw(cx * 16, cz * 16, cx * 16 + 15, cz * 16 + 15, put);
  return { M, far };
}
// the cells that hang together (26 neighbours) with the seeds
function reach(M, seeds, pass) {
  const seen = new Set(seeds), q = [...seeds];
  while (q.length) {
    const [x, y, z] = q.pop().split(',').map(Number);
    for (let dy = -1; dy <= 1; dy++) for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) { const k = key(x + dx, y + dy, z + dz); if (!seen.has(k) && M.has(k) && (!pass || pass(M.get(k)))) { seen.add(k); q.push(k); } }
  }
  return seen;
}
const tree = (sp, H, b, o) => Object.assign({ x: 0, z: 0, y: GY, H, sp, seed: (H * 7919 + sp.length * 131 + b) | 0, b, th: 0, k: 0 }, o);
const OLD = 'bb4ee420';   // SP (its first 24 rows), SP_BIOME and BUSH as the worlds before FLORA_GW know them
const sizes = S => [0, .5, 1].map(k => Math.round(S.H[0] + (S.H[1] - S.H[0]) * k));

if (on('tables')) {
  const old = Object.keys(X.SP).slice(0, 24).map(k => k + JSON.stringify(X.SP[k])).join() + JSON.stringify(X.SP_BIOME) + JSON.stringify(X.BUSH), h = fnv(old);
  if (h !== OLD) fail(`the rows of the worlds before FLORA_GW changed (${h}, was ${OLD}): a new species is a new row behind a version, an old row stays`);
  if (GW < X.FLORA_GW) fail(`GENV.gw ${GW} is below FLORA_GW ${X.FLORA_GW}: a new world would not get the flora`);
  for (const b in X.SP_BIOME2) {
    const B = X.SP_BIOME2[b]; if (!X.SP_BIOME[b]) fail(`biome ${b} has trees only in the new table`);
    for (const k of ['t', 's', 'w', 'a', 'd']) for (const sp of B[k] || []) { if (!X.SP[sp]) fail(`biome ${b}.${k}: unknown species ${sp}`); else if (k === 't' && X.SP[sp].f === 'r') fail(`biome ${b}: the rosette ${sp} cannot rule a stand`); }
  }
  const used = new Set(Object.values(X.SP_BIOME2).flatMap(B => ['t', 's', 'w', 'a', 'd'].flatMap(k => B[k] || [])));
  for (const sp in X.SP) if (!used.has(sp)) fail(`species ${sp} grows in no biome`);
  for (const b in X.VINE_BIOME) for (const v of X.VINE_BIOME[b]) if (!X.VINE[v]) fail(`biome ${b}: unknown climber ${v}`);
  for (const v in X.VINE) if (!Object.values(X.VINE_BIOME).some(L => L.includes(v))) fail(`climber ${v} grows in no biome`);
  for (const b in X.BUSH2) X.BUSH2[b].forEach((r, i) => { if (!(r[0] >= 0 && r[0] <= 6) || r[2] > 5 || r[1] > r[2] || r.length !== 8) fail(`bush ${b}/${i}: a bad row ${JSON.stringify(r)}`); });
  console.log(`tables: ${Object.keys(X.SP).length} species of trees, ${Object.values(X.BUSH2).reduce((n, B) => n + B.length, 0)} bushes, ${Object.keys(X.VINE).length} climbers`);
}
if (on('trees') || on('rosette')) {
  let n = 0;
  for (const sp in X.SP) {
    const S = X.SP[sp]; if (!on('trees') && S.f !== 'r') continue;
    for (const H of sizes(S)) for (const b of S.f === 'r' ? [3] : [0, 4]) {
      const t = tree(sp, H, b), L = fakeLand(), R = Math.ceil(X.Sp.reach(sp, H)), d = (x0, z0, x1, z1, put) => X.Sp.draw(L, t, x0, z0, x1, z1, put), A = grow(d, R, true); n++;
      if (!A.M.size || A.far) { fail(`${sp} H ${H}: ${A.M.size} blocks, ${A.far} beyond its reach ${R}`); continue; }
      const L2 = fakeLand(), B = grow((x0, z0, x1, z1, put) => X.Sp.draw(L2, t, x0, z0, x1, z1, put), R, false);
      if (S.f === 'r') {   // (the other forms draw soft cells in the order of their columns: a rosette is asked for the very same cells)
        if (A.M.size !== B.M.size || [...A.M.keys()].some(k => !B.M.has(k))) fail(`${sp} H ${H}: column by column ${A.M.size} blocks, in one piece ${B.M.size}`);
        const foot = [...A.M.keys()].filter(k => +k.split(',')[1] === GY), got = reach(A.M, foot);
        if (!foot.length || got.size !== A.M.size) fail(`${sp} H ${H}: ${A.M.size - got.size} of ${A.M.size} blocks do not hang together with the trunk`);
        // lifted over a way (the meeting of a tree and a place): the same fronds on a longer stem, none lower than the law tells (Meet.base)
        const UP = 20, t2 = tree(sp, H + UP, b, { seed: t.seed, st: 1, he: H }), R2 = Math.ceil(X.Sp.reach(sp, H + UP, H)), L3 = fakeLand(), C = grow((x0, z0, x1, z1, put) => X.Sp.draw(L3, t2, x0, z0, x1, z1, put), R2, true);
        const rt = Math.max(.5, (H + UP) * S.g[0]) + 1.5, lo = GY + UP + X.Meet.base(sp, H) - 1, wide = M => Math.max(...[...M.keys()].map(k => { const p = k.split(','); return Math.hypot(+p[0], +p[2]); }));
        let low = 1e9; for (const k of C.M.keys()) { const p = k.split(',').map(Number); if (Math.hypot(p[0], p[2]) > rt && p[1] < low) low = p[1]; }
        if (C.far || R2 > R) fail(`${sp} H ${H} lifted ${UP}: ${C.far} blocks beyond its reach ${R2} (unlifted ${R})`);
        if (low < lo) fail(`${sp} H ${H} lifted ${UP}: a frond comes down to ${low - GY} cells, the law tells its crown begins at ${(lo + 1 - GY).toFixed(1)}`);
        if (Math.abs(wide(C.M) - wide(A.M)) > 1.5 || Math.abs(X.Sp.cr(t2) - X.Sp.cr(t)) > .01) fail(`${sp} H ${H} lifted ${UP}: its crown is ${wide(C.M).toFixed(1)} wide, unlifted ${wide(A.M).toFixed(1)}`);
      } else if (A.M.size !== B.M.size) fail(`${sp} H ${H}: column by column ${A.M.size} blocks, in one piece ${B.M.size}`);
    }
  }
  console.log(`trees: ${n} grown`);
}
if (on('bushes')) {
  let n = 0;
  for (const b in X.BUSH2) X.BUSH2[b].forEach((row, i) => {
    for (const sd of [1, 77, 4242]) {
      const L = fakeLand(), p = { x: 0, z: 0, y: GY, b: +b, th: 0, seed: sd * 2654435761 | 0, v: (i + .5) / X.BUSH2[b].length, a: 0, R: 6, kind: 'bush', g2: 1 };
      const A = grow((x0, z0, x1, z1, put) => X.Sp.under(L, p, x0, z0, x1, z1, put, () => GY), 6, true); n++;
      if (A.M.size < 4 || A.far) { fail(`bush ${b}/${i} (form ${row[0]}): ${A.M.size} blocks, ${A.far} beyond its reach`); continue; }
      const foot = [...A.M.keys()].filter(k => +k.split(',')[1] === GY), got = reach(A.M, foot), top = Math.max(...[...A.M.keys()].map(k => +k.split(',')[1])) - GY;
      if (got.size !== A.M.size) fail(`bush ${b}/${i} (form ${row[0]}), seed ${sd}: ${A.M.size - got.size} of ${A.M.size} blocks hang in the air`);
      if (top > 12) fail(`bush ${b}/${i} (form ${row[0]}): ${top} cells tall, a bush is no tree`);
    }
  });
  const L = fakeLand(), old = grow((x0, z0, x1, z1, put) => X.Sp.under(L, { x: 0, z: 0, y: GY, b: 0, th: 0, seed: 5, v: .99, a: 0, R: 6, kind: 'bush' }, x0, z0, x1, z1, put, () => GY), 6, true);
  const ids = new Set(old.M.values()), want = new Set(X.BUSH[0][3].slice(4, 7).filter(c => c).concat('#7a5a34'));   // (and the twigs of a spray)
  for (const id of ids) if (!want.has(L.pal[id][1])) fail(`a bush of an older world took the colour ${L.pal[id][1]} of the new table`);
  console.log(`bushes: ${n} grown`);
}
if (on('climbers')) {
  let n = 0;
  const hosts = [['oak', 70], ['oak', 30], ['birch', 50], ['spruce', 80], ['juniper', 30], ['kapok', 120], ['snag', 50], ['cypress', 60], ['baobab', 60], ['sequoia', 130]];
  for (const v in X.VINE) for (const [sp, H] of hosts) for (const b of [0, 4]) {
    const t = tree(sp, H, b, { vn: v }), L = fakeLand(), R = Math.ceil(X.Sp.reach(sp, H)), A = grow((x0, z0, x1, z1, put) => X.Sp.draw(L, t, x0, z0, x1, z1, put), R, true), I = X.Vine.ids(L, v, b), mine = new Set([...I.lf, I.fl].filter(Boolean)); n++;
    const cells = [...A.M.keys()].filter(k => mine.has(A.M.get(k)));
    if (A.far) fail(`${v} on ${sp} ${H}: ${A.far} blocks beyond the reach of the host`);
    if (cells.length < 6) { fail(`${v} on ${sp} ${H}: only ${cells.length} cells of the climber`); continue; }
    // a cell of the climber is held when it touches the host (wood or leaves) or a held cell of the climber
    const host = k => { const [x, y, z] = k.split(',').map(Number); for (let dy = -1; dy <= 1; dy++) for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) { const q = A.M.get(key(x + dx, y + dy, z + dz)); if (q && !mine.has(q)) return true; } return false; };
    const held = reach(A.M, cells.filter(host), id => mine.has(id)), loose = cells.filter(k => !held.has(k));
    if (loose.length) fail(`${v} on ${sp} ${H} (biome ${b}): ${loose.length} of ${cells.length} cells hang in the air, the first at ${loose[0]}`);
    if (X.Vine.of({ gw: X.FLORA_GW - 1 }, t)) fail(`${v} on ${sp}: a world before FLORA_GW got a climber`);
  }
  for (const b in X.VINE_BIOME) {
    let c = 0; const N = 6000, P = [.1, .03, 0, .4, .14, .16, .05, .3][b];
    for (let i = 0; i < N; i++) if (X.Vine.of({ gw: X.FLORA_GW }, { sp: 'oak', H: 60, b: +b, seed: Math.imul(i + 1, 2654435761) | 0 })) c++;
    if (Math.abs(c / N - P) > .03) fail(`biome ${b}: ${(c / N * 100).toFixed(1)}% of the trees carry a climber, the table says ${P * 100}%`);
    if (X.Vine.of({ gw: X.FLORA_GW - 1 }, { sp: 'oak', H: 60, b: +b, seed: 1 }) || X.Vine.of({ gw: X.FLORA_GW }, { sp: 'oak', H: 60, b: +b, seed: 1, lot: 1 })) fail(`biome ${b}: a climber in an older world or on a tree of a lot`);
  }
  for (const sp of ['bamboo', 'tfern']) for (let i = 0; i < 300; i++) if (X.Vine.of({ gw: X.FLORA_GW }, { sp, H: 30, b: 3, seed: i * 7919 })) { fail(`a climber on ${sp}: it has no trunk to climb`); break; }
  console.log(`climbers: ${n} hosts`);
}
console.log(bad ? `${bad} failed` : 'ok'); process.exit(bad ? 1 : 0);
