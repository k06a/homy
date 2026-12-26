// Fire escapes, one law for every walk-up of flats (src/game/36_detail.js Detail.escape, ESCAPE_GW):
// node tools/fireescape.test.mjs      (SEEDS=1,2 for other worlds; V=1 lists every escape)
// Towns and their cultures before and since the gate, drawn block by block (Settle.draw, the blocks the game makes):
//   1. before the gate no building has one, and the finish of a building is the same asked twice since;
//   2. an escape stands on a wall that is no front and no party wall, no farther out of the bounds of its building than the columns
//      draw it (Detail.pad); the footprint of one with a flight to the ground is all yard, a hanging one is over no carriageway, line,
//      car park or water and nothing of it is lower than ESCAPE.clear over the pavement; no two escapes of a town share a cell;
//      the dice of a tradition decide whether a house carries one, never where or how (the same escape with the dice forced);
//   3. every deck lies at the floor of its storey with a deck under every cell of both landings and of the lane along the wall,
//      head room over them, a guard BALC.rail high round it; every flight has a tread of one cell to a riser of one cell, a lane
//      ESCAPE.lane wide and head room under the flight above;
//   4. a door is open from a room on at least one deck, and every door is as wide and as high as the law says;
//   5. the walker who starts in the streets stands on the ground before the bottom flight, on every flight and on every deck (on
//      a hanging one the way is through the house and out of its door);
//   6. the measures answer the codes for exterior fire escape stairs.
import assert from 'node:assert';
import { load, fakeLand, walkTown } from './doors.test.mjs';
import { GW } from './genv.mjs';
const X = load([], {}, 'X.BALC = BALC; X.ESCAPE = ESCAPE; X.ESCAPE_GW = ESCAPE_GW; X.DETAIL_ST = DETAIL_ST;'), D = X.Detail, SM = X.SM, BALC = X.BALC, E = X.ESCAPE, EGW = X.ESCAPE_GW;
// (77 is a world with a northern city and a new district of walk-ups: the villages of a country build low, few of them carry an escape)
const seeds = (process.env.SEEDS || '123456,99,31337,4242,77').split(',').map(Number), SITES = [['town'], ['river'], ['island', 'sea'], ['forest'], ['lake'], ['cliff', 'sea']];
const towns = (gw, each) => { for (const [n, seed] of seeds.entries()) { const T = new X.Terr(seed, 120, 124, { site: SITES[n % SITES.length], gw }), L = fakeLand(X); L.T = T; L.opt = { gw };
  for (let gz = -1; gz <= 1; gz++) for (let gx = -1; gx <= 1; gx++) { const s = X.Settle.cell(T, gx, gz).s; if (s) each(L, s, X.Settle.plan(L, s)); } } };
let bad = 0; const say = t => { bad++; if (bad < 40) console.log('✗ ' + t); };

// 6
assert(E.lane * .2 >= .5588 && E.land >= E.lane, 'a flight and its landings are at least 22 in wide (New York City code), a landing as long as the flight is wide');
assert(BALC.rail * .2 >= .9144, 'the guard is at least 36 in high');
assert(E.fh - 3 >= 9, 'a storey that carries a flight leaves head room under the flight above');
assert(GW >= EGW, 'the gate is not above the generator version of the build');

// 1
{ let old = 0, n = 0; towns(EGW - 1, (L, s, P) => { for (const b of P.bld) { D.plan(P, s, b); n++; if (b.esc) old++; } }); assert((process.env.SEEDS || n > 100) && !old, `worlds made before the rule keep their buildings (${old} escapes at world version ${EGW - 1})`); }

// 2 … 5
const st = { towns: 0, b: 0, esc: 0, gr: 0, real: 0, doors: 0, decks: 0, walked: 0, high: 0, tall: 0 }, by = {}, RATE = {}; for (const k in X.DETAIL_ST) RATE[k] = X.DETAIL_ST[k].esc;
const WHY = {};
towns(GW, (L, s, P) => {
  // by the dice of the traditions first, then with the dice forced: the towns of a test are small, every house that can carry one is judged
  D.why = null; const real = new Map(), k = s.style + (s.kind ? '' : ' village'), o = by[k] || (by[k] = { b: 0, esc: 0, walked: 0, real: 0 }); for (const b of P.bld) { b.dt = null; D.plan(P, s, b); if (b.esc) { real.set(b, JSON.stringify(b.esc)); st.real++; o.real++; } }
  for (const k in RATE) X.DETAIL_ST[k].esc = RATE[k] ? 1 : 0; D.why = WHY;
  for (const b of P.bld) { b.dt = null; D.plan(P, s, b); if (real.has(b) && real.get(b) !== JSON.stringify(b.esc)) say(`${s.name}: the dice moved an escape`); }
  const taken = new Map();
  st.towns++; const S = P.S, m = P.m, mask = (x, z) => { const lx = x - P.ox, lz = z - P.oz; return lx < 0 || lz < 0 || lx >= S || lz >= S ? -1 : m[lz * S + lx]; };
  const withE = [];
  for (const b of P.bld) {
    const q = D.plan(P, s, b), e1 = JSON.stringify(b.esc); b.dt = null; const q2 = D.plan(P, s, b);
    if (q.length !== q2.length || !q.every((v, i) => v === q2[i]) || e1 !== JSON.stringify(b.esc)) say(`${s.name}: the finish of a building differs asked twice`);
    st.b++; o.b++; if (b.vols.some(v => !v.lo && Math.round(v.h / v.fh) >= E.lo && v.y0 <= 3)) st.tall++;
    if (b.esc) withE.push(b);
  }
  if (!withE.length) return;
  const W = walkTown(X, L, s, P, null, 1).env, { vox, seen, HY, YB, gy, ox, oz, HEAD } = W;
  const at = (x, y, z) => { const lx = x - ox, lz = z - oz, yy = gy + y - YB; return lx < 0 || lz < 0 || lx >= S || lz >= S || yy < 0 || yy >= HY ? 0 : vox[(lz * S + lx) * HY + yy]; };
  // does the walker stand with its feet at height y somewhere in the cells a0…a1 × d0…d1 of escape e
  for (const b of withE) { const q = b.dt;
    const e = b.esc, C = (a, d) => [e.o[0] + e.u[0] * a + e.n[0] * d, e.o[1] + e.u[1] * a + e.n[1] * d], id = `${s.name} (${s.style}) escape at ${e.o} side ${e.sd}, ${e.nf} storeys of ${e.fh}`;
    st.esc++; o.esc++; st.doors += e.doors.length; if (process.env.V) console.log(id + `, doors on ${e.doors.map(q => (q.y - e.y0) / e.fh)}`);
    const stood = (a0, d0, a1, d1, y) => { const p = C(a0, d0), q = C(a1, d1), yy = gy + y - YB; if (yy < 0 || yy >= HY) return false;
      for (let z = Math.min(p[1], q[1]); z < Math.max(p[1], q[1]); z++) for (let x = Math.min(p[0], q[0]); x < Math.max(p[0], q[0]); x++) if (seen[((z - oz) * S + x - ox) * HY + yy]) return true; return false; };
    const v = b.vols.find(w => !w.lo && w.y0 === e.y0 && Math.round(w.h / w.fh) === e.nf && w.fh === e.fh), g = E.lane + 1, A1 = E.land - 1, B0 = e.fh + E.land - 1;
    if (!v) { say(`${id}: no mass of the building carries it`); continue; }
    if (e.sd === v.door || v.pw >> e.sd & 1) say(`${id}: on the front or on a party wall`);
    if (e.nf < E.lo || e.nf > E.hi || e.fh < E.fh || e.L !== e.fh + 2 * E.land - 1 || e.W !== 2 * E.lane + 2) say(`${id}: not the measures of the law`);
    let out = 0, off = 0, two = 0, low = 0; const pad = D.pad(P), fx = [1e9, 1e9, -1e9, -1e9]; if (e.gr) st.gr++;
    for (let a = -1; a <= e.L; a++) for (let d = 1; d <= e.W; d++) { const c = C(a, d), mk = mask(c[0], c[1]), key = c[0] + ',' + c[1]; if (c[0] < b.x0 - pad || c[0] > b.x1 + pad || c[1] < b.z0 - pad || c[1] > b.z1 + pad) out++;
      if (e.gr ? mk !== SM.YARD && mk !== SM.PARK && mk !== 0 : mk < 0 || mk === SM.ROAD || mk === SM.LINE || mk === SM.LOT || mk === SM.WATER) off++; if (taken.has(key)) two++; taken.set(key, b);
      fx[0] = Math.min(fx[0], c[0]); fx[1] = Math.min(fx[1], c[1]); fx[2] = Math.max(fx[2], c[0]); fx[3] = Math.max(fx[3], c[1]); }
    if (!e.gr) for (let i = 0; i < q.length; i += 7) if (q[i + 6] && q[i] >= fx[0] && q[i + 3] <= fx[2] && q[i + 2] >= fx[1] && q[i + 5] <= fx[3] && q[i + 1] < e.y0 + E.clear) low++;
    if (out || off || two || low) say(`${id}: ${out} cells of its footprint out of the reach of its building, ${off} on ground it may not be over, ${two} shared with another escape, ${low} pieces lower than a head over the pavement`);
    if (!e.doors.length) say(`${id}: no door opens onto it`);
    for (const q of e.doors) { let shut = 0; const f = (q.y - e.y0) / e.fh; if (!(f >= 1 && f < e.nf) || q.dw !== E.dw || q.dh !== BALC.door) say(`${id}: a door that is not of the law at ${q.y}`);
      if (gy + q.y + BALC.door < YB + HY) for (let i = 0; i < E.dw; i++) for (let y = q.y; y < q.y + q.dh; y++) { const c = C(q.a + i, 0); if (at(c[0], y, c[1])) shut++; } if (shut) say(`${id}: the door at ${q.y} is shut in ${shut} cells`); }
    if (gy + e.y0 + (e.nf - 1) * e.fh + HEAD + 2 >= YB + HY) { st.high++; continue; }   // (over the slab of the town the walker is drawn in)
    let ok = 1;
    for (let f = 0; f < e.nf; f++) { const Y = e.y0 + f * e.fh, last = f === e.nf - 1; let deck = 0, head = 0, gap = 0, tread = 0;
      if (f) { st.decks++;
        const cells = []; for (let a = 0; a < e.L; a++) for (let d = 1; d <= e.W - 1; d++) if (d < g || a >= B0 || (a <= A1 && !last) || (f === 1 && !e.gr && !last && a < E.land)) cells.push([a, d]);
        for (const [a, d] of cells) { const c = C(a, d); if (at(c[0], Y - 1, c[1]) !== 1) deck++; if (d !== g) for (let y = Y; y < Y + HEAD; y++) if (at(c[0], y, c[1])) head++; }
        // the guard: the ends, the outer edge of the landings, the edge of the well
        const edge = []; for (let d = 1; d <= e.W; d++) { edge.push([e.L, d]); if (d <= g || !last) edge.push([-1, d]); } for (let a = B0; a < e.L; a++) edge.push([a, e.W]); if (!last) for (let a = 0; a <= A1; a++) edge.push([a, e.W]); for (let a = last ? 0 : A1 + 1; a < B0; a++) edge.push([a, g]);
        for (const [a, d] of edge) { const c = C(a, d); if (at(c[0], Y + BALC.rail - 1, c[1]) !== 1) gap++; }
        if (!stood(0, 1, e.L - 1, E.lane, Y)) { ok = 0; say(`${id}: the walker never stands on the lane of deck ${f}`); }
        if (!stood(B0, g + 1, e.L - 1, e.W - 1, Y)) { ok = 0; say(`${id}: the walker never stands on landing B of deck ${f}`); }
      } else if (e.gr && !stood(-1, g + 1, A1, e.W - 1, e.y0 > 0 ? 0 : Y) && !stood(-1, g + 1, A1 + 3, e.W - 1, 0)) { ok = 0; say(`${id}: the walker never stands on the ground before the bottom flight`); }
      if (!last && (f || e.gr)) { for (let i = f ? 1 : 1 - e.y0; i < e.fh; i++) { const y = Y - 1 + i, a = A1 + i;
          for (let d = g + 1; d < e.W; d++) { const c = C(a, d); if (at(c[0], y, c[1]) !== 1) tread++; for (let yy = y + 1; yy <= y + HEAD + 2; yy++) if (at(c[0], yy, c[1]) && !(i >= e.fh - 2 && yy === Y + e.fh - 1)) head++; }
          for (const d of [g, e.W]) { const c = C(a, d); if (at(c[0], y + BALC.rail, c[1]) !== 1) gap++; } }
        const h = e.fh >> 1; if (!stood(A1 + h - 1, g + 1, A1 + h + 2, e.W - 1, Y + h) && !stood(A1 + h - 1, g + 1, A1 + h + 2, e.W - 1, Y + h + 1) && !stood(A1 + h - 1, g + 1, A1 + h + 2, e.W - 1, Y + h - 1)) { ok = 0; say(`${id}: the walker never stands in the middle of flight ${f}`); } }
      if (deck || tread || head || gap) say(`${id}, storey ${f}: ${deck} cells without a deck, ${tread} without a tread, ${head} blocks in the head room, ${gap} cells of the guard open`);
    }
    if (ok) { st.walked++; o.walked++; }
    else if (process.env.MAP) console.log(walkTown(X, L, s, P, null, 1).map2(b, +process.env.MAP || 0));
  }
  for (const k in RATE) X.DETAIL_ST[k].esc = RATE[k];
});
for (const k of Object.keys(by)) console.log(`${k}: ${by[k].b} buildings, ${by[k].real} fire escapes by its dice, ${by[k].esc} with the dice forced (walked ${by[k].walked})`);
console.log(`why a walk-up carries none: ${JSON.stringify(WHY)}`);
console.log(`${st.towns} settlements, ${st.b} buildings (${st.tall} of ${E.lo} storeys and more): ${st.real} fire escapes by the dice of the traditions; with the dice forced ${st.esc} (${st.gr} with a flight to the ground) with ${st.decks} decks and ${st.doors} doors, the walker climbs ${st.walked} (${st.high} more rise over the slab the walker is drawn in)`);
assert(process.env.SEEDS || st.esc >= 8, 'too few fire escapes to judge');
assert(bad === 0, 'the fire escapes of settlements are broken');
console.log('fireescape: all ok');
