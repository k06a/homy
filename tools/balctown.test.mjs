// Balconies, one law for every house (src/game/36_detail.js Detail.balcony), part 2: the buildings of settlements (Detail.balcs):
// node tools/balctown.test.mjs      (SEEDS=1,2 for other worlds)
// Towns, villages and their cultures before and since BALC_GW:
//   1. before the gate no building has a record of balconies and the facades keep theirs (Arch.out);
//   2. since the gate the facades draw none (F.bl) and every piece of a balcony comes out of the one law: with Detail.balcony
//      off the finish of a building has no box the law gave, and the plan of a building is the same asked twice;
//   3. the town drawn block by block (Settle.draw, the blocks the game makes): a large balcony has a deck under every cell, head
//      room, a guard BALC.rail high all round but at its doors, a wall behind it that holds it, and the walker who starts in the
//      streets stands on it (through the house, up its stairs, out of the door of the balcony);
//   4. no deck over a carriageway, a tram line or a car park; every box inside the bounds of its building;
//   5. a door is cut only for a large balcony.
import assert from 'node:assert';
import { load, fakeLand, walkTown } from './doors.test.mjs';
const X = load([], {}, 'X.BALC = BALC; X.BALC_GW = BALC_GW; X.Arch = Arch;'), D = X.Detail, SM = X.SM, BALC = X.BALC, GW = X.BALC_GW;
const seeds = (process.env.SEEDS || '123456,99,31337,4242').split(',').map(Number), SITES = [['town'], ['river'], ['island', 'sea'], ['forest'], ['lake'], ['cliff', 'sea']];
const towns = (gw, each) => { for (const [n, seed] of seeds.entries()) { const T = new X.Terr(seed, 120, 124, { site: SITES[n % SITES.length], gw }), L = fakeLand(X); L.T = T; L.opt = { gw };
  for (let gz = -1; gz <= 1; gz++) for (let gx = -1; gx <= 1; gx++) { const s = X.Settle.cell(T, gx, gz).s; if (s) each(L, s, X.Settle.plan(L, s)); } } };
let bad = 0; const say = t => { bad++; if (bad < 40) console.log('✗ ' + t); };

// 1. before the gate
let n0 = 0, old = 0, rec = 0;
towns(GW - 1, (L, s, P) => { n0++; for (const b of P.bld) { D.plan(P, s, b); if (b.bal) rec++; for (const v of b.vols) if (v.F && v.F.bk && !v.F.bl && v.F.dp >= 2) old++; } });
assert(n0 > 3 && !rec, 'a record of balconies before the gate'); assert(old > (process.env.SEEDS ? 0 : 20), 'old ' + old + ': ' + 'the worlds before the gate lost the balconies of their facades');
console.log(`1. ${n0} settlements of a world of version ${GW - 1}: ${old} volumes with balconies of their facades, none of the law`);

// 2 … 5
const law = D.balcony, st = { towns: 0, b: 0, small: 0, large: 0, walked: 0, doors: 0, cut: 0, boxes: 0, high: 0, branch: 0 }, by = {};
towns(GW, (L, s, P) => {
  st.towns++; const S = P.S, m = P.m, mask = (x, z) => { const lx = x - P.ox, lz = z - P.oz; return lx < 0 || lz < 0 || lx >= S || lz >= S ? -1 : m[lz * S + lx]; };
  const k = s.style + (s.kind ? '' : ' village'), o = by[k] || (by[k] = { b: 0, small: 0, large: 0, walked: 0 });
  const withB = [];
  for (const b of P.bld) {
    for (const v of b.vols) if (v.F && v.F.bk && !v.F.bl) say(`${s.name}: a facade draws its own balconies since the gate`);
    const got = []; D.balcony = function (q) { const bx = q.site.box; q.site.box = (x0, y0, z0, x1, y1, z1, id) => { got.push([Math.min(x0, x1), y0, Math.min(z0, z1), Math.max(x0, x1), y1, Math.max(z0, z1), id]); bx(x0, y0, z0, x1, y1, z1, id); }; return law.call(this, q); };
    b.dt = null; const q = D.plan(P, s, b), f = b.bal; D.balcony = () => ({ small: 0, large: [] }); b.dt = null; const q0 = D.plan(P, s, b); D.balcony = law; b.dt = null; const q2 = D.plan(P, s, b);
    if (q.length !== q2.length || !q.every((v, i) => v === q2[i])) say(`${s.name}: the finish of a building differs asked twice`);
    if (!f) { say(`${s.name}: a building without a record of balconies`); continue; }
    st.b++; o.b++; st.small += f.small; st.large += f.large.length; o.small += f.small; o.large += f.large.length; st.boxes += got.length;
    // the one pass: the finish less what the law gave is the finish with the law off (pipes may stand elsewhere: they keep out of decks)
    if (!got.length && (q.length !== q0.length || !q.every((v, i) => v === q0[i]))) say(`${s.name}: a building without a balcony differs with the law off`);
    const ids = new Set(got.map(g => g.join())); let lawIn = 0; for (let i = 0; i < q.length; i += 7) if (ids.has(q.subarray(i, i + 7).join())) lawIn++;
    if (lawIn < ids.size) say(`${s.name}: ${ids.size - lawIn} boxes of the law are not in the finish`);
    for (const g of got) { if (g[0] < b.x0 || g[3] > b.x1 || g[2] < b.z0 || g[5] > b.z1) say(`${s.name}: a box of a balcony ${g} outside the bounds of its building ${[b.x0, b.z0, b.x1, b.z1]}`); if (!g[6]) st.cut += (g[3] - g[0] + 1) * (g[5] - g[2] + 1); }
    let dc = 0; for (const q of f.large) { dc += q.da.length * q.dw; st.doors += q.da.length; if (!q.da.length) say(`${s.name}: a large balcony without a door`); }
    if (dc !== got.filter(g => !g[6]).reduce((a, g) => a + (g[3] - g[0] + 1) * (g[5] - g[2] + 1), 0)) say(`${s.name}: cells are cut that are no door of a large balcony`);
    if (f.large.length) withB.push(b);
  }
  if (!withB.length) return;
  const E = walkTown(X, L, s, P, null, 1).env, { vox, seen, HY, YB, gy, ox, oz, HEAD } = E, at = (x, y, z) => { const lx = x - ox, lz = z - oz, yy = gy + y - YB; return lx < 0 || lz < 0 || lx >= S || lz >= S || yy < 0 || yy >= HY ? 0 : vox[(lz * S + lx) * HY + yy]; };
  for (const b of withB) for (const q of b.bal.large) {
    if (gy + q.y + 14 >= YB + HY) { st.high++; continue; }   // (over the slab of the town the walker is drawn in)
    const id = `${s.name} (${s.style}) balcony ${[q.x0, q.z0, q.x1, q.z1]} at ${q.y} side ${q.sd}`; let deck = 0, head = 0, on = 0, road = 0, gap = 0, hold = 0;
    for (let z = q.z0; z <= q.z1; z++) for (let x = q.x0; x <= q.x1; x++) { if (at(x, q.y - 1, z) !== 1) deck++; for (let y = q.y; y < q.y + HEAD; y++) if (at(x, y, z)) { if (y >= q.y + 5 && P.trees.some(t => Math.hypot(t.x - x, t.z - z) <= (t.rr || 12))) st.branch++; else head++; }   // (a branch of a tree may reach over a deck, above the heads) const mk = mask(x, z); if (mk === SM.ROAD || mk === SM.LINE || mk === SM.LOT || mk < 0) road++;
      const lx = x - ox, lz = z - oz, yy = gy + q.y - YB; if (x < q.x1 && z < q.z1 && seen[(lz * S + lx) * HY + yy]) on++; }
    for (let z = q.z0 - 1; z <= q.z1 + 1; z++) for (let x = q.x0 - 1; x <= q.x1 + 1; x++) { if (x >= q.x0 && x <= q.x1 && z >= q.z0 && z <= q.z1) continue;
      const wall = q.sd === 0 ? z > q.z1 : q.sd === 2 ? z < q.z0 : q.sd === 1 ? x < q.x0 : x > q.x1;
      let top = 0; for (let y = q.y; y < q.y + 12; y++) if (at(x, y, z)) top = y - q.y + 1;
      if (top < BALC.rail && !q.door.some(d => Math.abs(d[0] - x) + Math.abs(d[1] - z) <= (q.dw >> 1) + 1)) gap++;
      if (wall && x >= q.x0 && x <= q.x1 + 0 && z >= q.z0 && z <= q.z1 + 0 && at(x, q.y - 1, z) !== 1) hold++; }
    if (deck || head) say(`${id}: ${deck} cells without a deck, ${head} blocks in its air`);
    if (head && process.env.DBG) { const c = {}; for (let z = q.z0; z <= q.z1; z++) for (let x = q.x0; x <= q.x1; x++) for (let y = q.y; y < q.y + HEAD; y++) { const i = E.ids[((z - oz) * S + x - ox) * HY + gy + y - YB]; if (i) { const k = JSON.stringify(L.pal[i]) + ' @' + [x, y, z]; c[k] = 1; } } console.log(Object.keys(c).slice(0, 20).join('\n'), '\ntrees', P.trees.filter(t => Math.abs(t.x - q.x0) < 16 && Math.abs(t.z - q.z0) < 16).map(t => [t.x, t.z, t.H, t.rr]).join(' | ')); }
    if (gap) say(`${id}: its guard is open or low in ${gap} cells`);
    if (road) say(`${id}: ${road} cells over a carriageway, a line or a car park`);
    if ((q.x1 - q.x0 + 1) * (q.z1 - q.z0 + 1) < (BALC.min - 1) * (BALC.narrow - 2)) say(`${id}: too small to stand on`);
    if (on) { st.walked++; o.walked++; } else say(`${id}: the walker never stands on it (door ${q.door.join(' ')})`);
  }
});
for (const k of Object.keys(by)) console.log(`${k}: ${by[k].b} buildings, large ${by[k].large} (walked ${by[k].walked}), small ${by[k].small}`);
console.log(`${st.towns} settlements, ${st.b} buildings: ${st.large} large balconies with ${st.doors} doors, the walker stands on ${st.walked} (${st.high} more stand over the slab the walker is drawn in); ${st.small} small ones; ${st.branch} cells of branches over decks; ${st.boxes} boxes of the law; ${bad} problems`);
assert(process.env.SEEDS || st.large > 20 && st.small > 20, 'too few balconies to judge');
assert(bad === 0, 'the balconies of settlements are broken');
console.log('balctown: all ok');
