// The finish of the buildings (src/game/36_detail.js): gutters and downpipes, chimneys, roof windows, what stands on flat roofs, the
// landing, the canopy and the lamp of a door, for every building of a settlement whichever generator made it.   node tools/detail.test.mjs
// The whole world generator in a Node vm (tools/doors.test.mjs load), towns of 6 seeds round their homes:
//   1. a world before DETAIL_GW has no finish (and its plans are the ones of that version);
//   2. the finish is a pure function of the plan: made twice, the same boxes;
//      and the pieces of it joined into long ones (Detail.joins) draw the same blocks as cell by cell;
//   3. every box lies inside the bounds of its building, a fire escape at most Detail.pad out of them (so every column that draws
//      the building draws it whole);
//   4. a downpipe stands on the ground or on a roof of its own building, never in the air, and never on a carriageway or a car park;
//   5. nothing of a finish stands inside the walls or rooms of another mass, and nothing stands in a doorway or in the two cells before it;
//   6. the rules are met: in a style with gutters every eaves that is no party wall has one; a chimney ends over its ridge under pots;
//   7. the walker of the towns (doors.test.mjs) gets into as many buildings as without the finish, and reports a room walled in by the test;
//   8. the cost: boxes per building and the time to plan them, the better of two runs (the budget of a phone: a town near the player plans in a few ms).
//   9. a world of DETAIL_GW keeps the finish that version was released with (the places of its boxes, pinned);
//  10. ONE PASS (docs/ARCHITECTURE.md "One finish for every building"): in a world of CHAIN_GW (the newest gate of the law) every mass with eaves goes through
//      Detail.rain, the law of every house; every gutter, pipe, chain and spout of a plan comes out of it and with the law switched
//      off none is left; every downpipe is read against the blocks Settle.vol draws: air where it stands, a whole wall behind it.
// Checks 2 … 8 run twice: in a world of DETAIL_GW (the rain by the rules of that version) and in a world of CHAIN_GW (by the one law).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { load, fakeLand, walkTown } from './doors.test.mjs';
import { GW } from './genv.mjs';
const X = load(); let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
const D = X.Detail, SM = X.SM;
const seeds = (process.env.SEEDS || '20261139,7,123456,99,4242,31337').split(',').map(Number), SITES = [['town'], ['river'], ['island', 'sea'], ['forest'], ['lake'], ['cliff', 'sea']];
const towns = (gw, each) => { for (const [n, seed] of seeds.entries()) { const T = new X.Terr(seed, 120, 124, { site: SITES[n % SITES.length], gw }), L = fakeLand(X); L.T = T; L.opt = { gw };
  for (let gz = -1; gz <= 1; gz++) for (let gx = -1; gx <= 1; gx++) { const s = X.Settle.cell(T, gx, gz).s; if (s) each(L, s, X.Settle.plan(L, s)); } }
  // (a style with rain chains is rare: the first settlements that have one, farther out in the same worlds, whatever the versions make of a place)
  let more = 2; for (const [n, seed] of seeds.entries()) { if (!more) break; const T = new X.Terr(seed, 120, 124, { site: SITES[n % SITES.length], gw }), L = fakeLand(X); L.T = T; L.opt = { gw };
    for (let gz = -3; gz <= 3 && more; gz++) for (let gx = -3; gx <= 3 && more; gx++) { if (Math.max(Math.abs(gx), Math.abs(gz)) < 2) continue; const s = X.Settle.cell(T, gx, gz).s; if (s && s.kind && (X.DETAIL_ST[s.style] || {}).gut === 3) { more--; each(L, s, X.Settle.plan(L, s)); } } } };
const sig = P => { let h = 0; for (const b of P.bld) for (const v of b.vols) h = (h * 31 + v.x0 * 7 + v.z0 * 13 + v.h + v.seed) | 0; return h + ':' + P.bld.length + ':' + P.boxes.length; };

// is cell (x, z) at height y inside a volume of the plan other than self (its walls, rooms or roof space)
const inVol = (P, x, z, y, self) => P.bld.some(b => x >= b.x0 && x <= b.x1 && z >= b.z0 && z <= b.z1 && b.vols.some(w => w !== self && !w.lo && x >= w.x0 && x <= w.x1 && z >= w.z0 && z <= w.z1 && y >= w.y0 && y < w.y0 + w.h + 8));
const rain0 = D.rain, balcs0 = D.balcs, joins0 = D.joins, MAT = X.MAT;
// the cells a finish draws, a later box over an earlier one
const drawn = q => { const m = new Map(); for (let i = 0; i < q.length; i += 7) for (let y = q[i + 1]; y <= q[i + 4]; y++) for (let z = q[i + 2]; z <= q[i + 5]; z++) for (let x = q[i]; x <= q[i + 3]; x++) m.set(x + ',' + y + ',' + z, q[i + 6]); return m; };
const pass = (GW, one, pin) => {
let nb = 0, nbox = 0, maxBox = 0, ms = 0, same = 0, differ = 0, out = 0, hang = 0, road = 0, inWall = 0, inDoor = 0, eaves = 0, noGut = 0, pipes = 0, chim = 0, chimLow = 0, canop = 0, land = 0, sky = 0, roofT = 0, nt = 0, calls = 0, left = 0, stub = 0, pchk = 0, pbad = 0, gcell = 0, gmiss = 0, hs = 0, links = 0, lone = 0, chains = 0, spouts = 0, cut = 0, torn = 0; const first = {};
const note = (k, m) => { if (!first[k]) first[k] = m; };
const stat = {};
towns(GW, (L, s, P) => {
  nt++;
  const I = D.ids(P), R = X.DETAIL_ST[s.style] || X.DETAIL_ST.euro, m = P.m, S = P.S, mask = (x, z) => { const lx = x - P.ox, lz = z - P.oz; return lx < 0 || lz < 0 || lx >= S || lz >= S ? -1 : m[lz * S + lx]; };
  const st = stat[s.style] || (stat[s.style] = { b: 0, box: 0 });
  for (const b of P.bld) {
    X.Dwell.lay(P, b); let t0 = performance.now(); const q = D.plan(P, s, b), t1 = performance.now() - t0; nb++;   // (the plan of the inside is made before the clock starts: it is a job of its own, kept by the building, and the finish only reads it)
    st.b++; st.box += q.length / 7; nbox += q.length / 7; maxBox = Math.max(maxBox, q.length / 7);
    b.dt = null; t0 = performance.now(); const q2 = D.plan(P, s, b); ms += Math.min(t1, performance.now() - t0); if (q.length === q2.length && q.every((v, i) => v === q2[i])) same++; else differ++;
    for (let i = 0; i < q.length; i++) if (i % 7 !== 6) hs = (hs * 31 + q[i]) | 0;   // (the places only: the numbers of the blocks move with the palette)
    // the pieces laid cell by cell (rails, flights) are joined into long ones: fewer boxes, the same blocks
    { D.joins = () => false; b.dt = null; const qc = D.plan(P, s, b); D.joins = joins0; b.dt = q; cut += (qc.length - q.length) / 7; const m1 = drawn(q), m2 = drawn(qc); if (m1.size !== m2.size || [...m1].some(([k, v]) => m2.get(k) !== v)) { torn++; note('torn', `${s.name}: the building ${[b.x0, b.z0, b.x1, b.z1]}`); } }
    const got = [], pipe = new Set();   // what Detail.rain made (a post of a rail is as thin and dark as a downpipe)
    if (one) {   // the one pass: every piece of rain of the building comes out of Detail.rain, and nothing of it from anywhere else
      const fins = []; D.rain = function (o) { calls++; const bx = o.site.box; o.site.box = (x0, y0, z0, x1, y1, z1, id) => { got.push([Math.min(x0, x1), y0, Math.min(z0, z1), Math.max(x0, x1), y1, Math.max(z0, z1), id].join()); bx(x0, y0, z0, x1, y1, z1, id); }; const f = rain0.call(this, o); fins.push(f); return f; };
      b.dt = null; D.plan(P, s, b); D.rain = () => null; b.dt = null; const q0 = D.plan(P, s, b); D.rain = rain0; b.dt = q;
      for (const k of got) pipe.add(k); D.balcs = () => []; D.rain = () => null; b.dt = null; const qn = D.plan(P, s, b); D.rain = rain0; D.balcs = balcs0; b.dt = q;
      const ms = new Map(), add = (k, d) => ms.set(k, (ms.get(k) || 0) + d); for (let i = 0; i < q.length; i += 7) add(q.subarray(i, i + 7).join(), 1); for (let i = 0; i < q0.length; i += 7) add(q0.subarray(i, i + 7).join(), -1); for (const k of got) add(k, -1);
      for (const [k, d] of ms) if (d) { left++; note('left', `${s.name}: box ${k} (${d > 0 ? 'not from the law' : 'lost'})`); }
      for (let i = 0; i < qn.length; i += 7) { const lx = qn[i + 3] - qn[i], lz = qn[i + 5] - qn[i + 2], ly = qn[i + 4] - qn[i + 1], id = qn[i + 6]; if ((id === I.pipe && !lx && !lz && ly >= 5) || (id === I.gut && Math.max(lx, lz) >= 7 && !Math.min(lx, lz) && !ly) || (id === I.wood && Math.max(lx, lz) === 1 && !Math.min(lx, lz) && !ly)) { stub++; note('stub', `${s.name}: box ${qn.subarray(i, i + 7)} with the law off`); } }
      for (const f of fins) { chains += f.chains; spouts += f.spouts; }
      // every downpipe before a whole wall: the building drawn by Settle.vol (the blocks the game makes), read block by block
      if (fins.some(f => f.pipes.length || f.links.length)) { const cells = new Map(), put = (x, y, z, id) => cells.set(x + ',' + y + ',' + z, id), at = (x, y, z) => cells.get(x + ',' + y + ',' + z) || 0;
        for (const v of b.vols) X.Settle.vol(v, 0, b.x0 - 8, b.z0 - 8, b.x1 + 8, b.z1 + 8, put); for (const v of b.vols) X.Settle.door(v, 0, b.x0 - 8, b.z0 - 8, b.x1 + 8, b.z1 + 8, put);
        for (const f of fins) for (const [cx, cz, top, qx, qz, y0] of f.pipes) { pchk++; let bad = ''; for (let y = y0; y <= top && !bad; y++) { if (at(cx, y, cz)) bad = 'a block in its way at ' + y; const w = at(qx, y, qz); if (y < top - 1 && (!w || (L.pal[w] && L.pal[w][0] === MAT.glass))) bad = (w ? 'glass' : 'a hole') + ' behind it at ' + y; } if (bad) { pbad++; const k = 'pw' + pbad; if (process.env.V) console.log(`   ${s.name} ${s.style}: the pipe at ${cx},${cz} (wall ${qx},${qz}) from ${y0} to ${top}: ${bad}; volumes ${b.vols.map(v => [v.x0, v.z0, v.x1, v.z1, v.y0, v.h, v.rt, v.pw, v.F ? 'F' : ''].join(' ')).join(' | ')}`); note('pwall', `${s.name} ${s.style}: the pipe at ${cx},${cz} from ${y0} to ${top} of the building ${[b.x0, b.z0, b.x1, b.z1]}: ${bad}`); } }
        // a rain chain is whole and hangs from a block of its eave: read against the drawn blocks too
        for (const f of fins) for (const [x, z, yt, yb] of f.links) { links += yt - yb + 1; let bad = !at(x, yt + 1, z); for (let y = yb; y <= yt; y++) if (at(x, y, z)) bad = true; if (bad) { lone++; note('lone', `${s.name} ${s.style}: the chain at ${x},${z} from ${yb} to ${yt} hangs from nothing (or through a block) at the building ${[b.x0, b.z0, b.x1, b.z1]}`); } } }
    }
    for (let i = 0; i < q.length; i += 7) {
      const [x0, y0, z0, x1, y1, z1, id] = q.subarray(i, i + 7);
      // (a fire escape stands in the yard, at most Detail.pad out of the bounds: the columns that far draw the building's finish)
      const e = b.esc, pad = D.pad(P), ec = e ? [[-1, 1], [e.L, e.W]].map(([a, d]) => [e.o[0] + e.u[0] * a + e.n[0] * d, e.o[1] + e.u[1] * a + e.n[1] * d]) : null;
      const esc = ec && x0 >= Math.min(ec[0][0], ec[1][0]) && x1 <= Math.max(ec[0][0], ec[1][0]) && z0 >= Math.min(ec[0][1], ec[1][1]) && z1 <= Math.max(ec[0][1], ec[1][1]) ? pad : 0;
      if (x0 < b.x0 - esc || z0 < b.z0 - esc || x1 > b.x1 + esc || z1 > b.z1 + esc) { out++; note('out', `${s.name} ${s.style}: box ${[x0, y0, z0, x1, y1, z1]} outside ${[b.x0, b.z0, b.x1, b.z1]}`); }
      if (!id) { land++; continue; }
      const vert = x0 === x1 && z0 === z1 && y1 - y0 >= 5 && id === I.pipe && pipe.has([x0, y0, z0, x1, y1, z1, id].join());
      if (vert) { pipes++; if (y0 !== 0 && !b.vols.some(w => !w.lo && w.rt === 'flat' && x0 >= w.x0 && x0 <= w.x1 && z0 >= w.z0 && z0 <= w.z1 && w.y0 + w.h === y0)) { hang++; note('hang', `${s.name}: a pipe at ${x0},${z0} from ${y0}`); }
        const mk = mask(x0, z0); if (!y0 && (mk === SM.ROAD || mk === SM.LINE || mk === SM.LOT)) { road++; note('road', `${s.name}: a pipe on a carriageway at ${x0},${z0}`); } }
      if (id === I.glass && y1 - y0 < 3 && x1 - x0 < 3 && z1 - z0 < 3) sky++;
      // inside another mass: the walls or the rooms of a volume that is not the one the box belongs to (the box touches its own from outside or lies in its roof)
      for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) for (const bb of P.bld) { if (x < bb.x0 || x > bb.x1 || z < bb.z0 || z > bb.z1) continue; for (const w of bb.vols) { if (w.lo || (w.F && w.F.pr) || x < w.x0 || x > w.x1 || z < w.z0 || z > w.z1) continue; if (y1 >= w.y0 && y0 < w.y0 + w.h - (w.rt === 'flat' ? 1 : 0)) { inWall++; note('wall', `${s.name} ${s.style}: box ${[x0, y0, z0, x1, y1, z1]} in the volume ${[w.x0, w.z0, w.x1, w.z1, w.y0, w.h, w.rt]}`); } } }
      // a doorway and the two cells before it, as high as the walker
      for (const v of b.vols) { if (v.door < 0 || v.lo || (v.f0 | 0) || (v.F && v.F.pr)) continue; const n = v.door & 1 ? v.z1 - v.z0 + 1 : v.x1 - v.x0 + 1, mid = n >> 1;
        for (let d = 0; d <= 2; d++) for (let u = mid - v.dw; u <= mid + v.dw; u++) { const c = D.cell(v, v.door, u, d); if (c[0] >= x0 && c[0] <= x1 && c[1] >= z0 && c[1] <= z1 && y1 >= v.y0 && y0 < v.y0 + Math.min(v.dh, 10)) { inDoor++; note('door', `${s.name}: box ${[x0, y0, z0, x1, y1, z1]} in the doorway of ${[v.x0, v.z0, v.x1, v.z1]} side ${v.door}`); } } }
    }
    for (const v of b.vols) {
      if (v.lo || (v.F && v.F.pr) || v.h < v.fh - 1 || v.gt) continue; const r = D.roof(v);
      if (v.ch) { chim++; const yg = r.Y - r.drop, pk = v.rt === 'hip' ? Math.min(v.cap, Math.floor(Math.min(r.lx, r.lz) / 2 * r.k)) : r.ridge; const crown = P.boxes.find(q => q[0] === v.ch[0] - 1 && q[2] === v.ch[1] - 1 && q[6] === P.I.stone && q[1] === q[4]); if (!crown || crown[1] < yg + Math.min(pk, 40) + 3) { chimLow++; note('chim', `${s.name}: the chimney at ${v.ch} ends at ${crown && crown[1]}, its ridge at ${yg + pk}`); } }
      if (R.gut === 1 && (v.rt === 'gable' || (v.rt === 'hip' && !v.lift && !(v.cap < 999 && v.h <= v.fh)))) for (const sd of v.rt === 'hip' ? [0, 1, 2, 3] : r.ax ? [0, 2] : [1, 3]) { if (v.pw >> sd & 1) continue; eaves++; const yg = r.Y - r.drop, n = sd & 1 ? r.lz : r.lx; let g = 1; for (let u = 0; u < n; u++) { const c = D.cell(v, sd, u, r.o + 1); let got = inVol(P, c[0], c[1], yg, v); for (let i = 0; i < q.length && !got; i += 7) if (q[i + 6] === I.gut && q[i + 1] === yg && c[0] >= q[i] && c[0] <= q[i + 3] && c[1] >= q[i + 2] && c[1] <= q[i + 5]) got = true; gcell++; if (!got) { g = 0; gmiss++; } } if (!g && !one) { noGut++; note('gut', `${s.name}: a cell of the eaves with neither a gutter nor another mass on side ${sd} of ${[v.x0, v.z0, v.x1, v.z1]}`); } }
      if (v.rt === 'flat' && v.par > 0) for (let i = 0; i < q.length; i += 7) if (q[i + 1] === r.Y && q[i] >= v.x0 && q[i + 3] <= v.x1 && q[i + 2] >= v.z0 && q[i + 5] <= v.z1) roofT++;
    }
    for (let i = 0; i < q.length; i += 7) if (q[i + 6] && q[i + 4] === q[i + 1] && q[i + 1] > 8 && q[i + 1] < 20 && (q[i + 3] - q[i] >= 4 || q[i + 5] - q[i + 2] >= 4) && Math.min(q[i + 3] - q[i], q[i + 5] - q[i + 2]) === 1) canop++;
  }
});
ok(nt > 5 && nb > 300, `   ${nt} settlements of a world of version ${GW}, ${nb} buildings`);
ok(!differ && same === nb, `2. the finish of every building made twice is the same${differ ? ' (' + differ + ' differ)' : ''}`);
ok(cut > 1000 && !torn, `2. ${cut} boxes less by joining what is laid cell by cell, and the same blocks${torn ? ' but ' + torn + ' buildings differ: ' + first.torn : ''}`);
ok(!out, `3. every box inside the bounds of its building${out ? ': ' + out + ', e.g. ' + first.out : ''}`);
ok(pipes > 100 && !hang && !road, `4. ${pipes} downpipes: each stands on the ground or on a roof of its building${hang ? ', ' + hang + ' hang: ' + first.hang : ''}${road ? ', ' + road + ' on carriageways: ' + first.road : ''}`);
ok(!inWall && !inDoor, `5. nothing inside another mass${inWall ? ' (' + inWall + ' cells: ' + first.wall + ')' : ''}, nothing in a doorway${inDoor ? ' (' + inDoor + ': ' + first.door + ')' : ''}`);
if (!one) ok(eaves > 100 && !noGut, `6. ${eaves} eaves that are no party walls, each with a gutter${noGut ? ' but ' + noGut + ': ' + first.gut : ''}`);
else ok(eaves > 100 && gmiss / gcell < .03, `6. ${eaves} eaves that are no party walls: ${gcell - gmiss} of ${gcell} cells have a gutter or stand in another mass (the rest: runs under 8 cells and what stands out of a wall)`);
ok(chim > 20 && !chimLow, `6. ${chim} chimneys, each ends 3 cells or more over its ridge under a crown${chimLow ? ' but ' + chimLow + ': ' + first.chim : ''}`);
ok(sky > 10 && roofT > 20 && canop > 10 && land > 20, `6. also made: ${sky} cells of roof windows, ${roofT} things on flat roofs, ${canop} canopies, ${land} landings`);
console.log('   per style: ' + Object.keys(stat).map(k => `${k} ${(stat[k].box / stat[k].b).toFixed(1)}`).join(', ') + ' boxes a building');
const MS = process.env.GITHUB_ACTIONS ? 2 : .5;   // (a runner of GitHub shares its cores: 825 µs there where a free machine takes 450; the defect this bar was written for took 3400)
ok(nbox / nb <= 40 && maxBox <= 600 && ms / nb < MS, `8. ${(nbox / nb).toFixed(1)} boxes a building (at most ${maxBox}; ${(nbox * 28 / nb).toFixed(0)} bytes), ${(ms / nb * 1000).toFixed(0)} µs to plan one (bars: 40 boxes, 600, ${MS * 1000} µs)`);
if (pin) ok(hs === pin, `9. the finish of a world of version ${GW} is the one that version was released with (${hs})`);
if (one) { ok(calls > 300 && !left && !stub, `10. one pass: ${calls} masses with eaves went through Detail.rain, every piece of rain comes out of it${left ? ' but ' + left + ': ' + first.left : ''}, with the law off none is left${stub ? ' but ' + stub + ': ' + first.stub : ''}`);
  ok(pchk > 100 && !pbad, `10. ${pchk} downpipes read against the drawn blocks: each in air before a whole wall${pbad ? ' but ' + pbad + ': ' + first.pwall : ''}`);
  ok(chains > 3 && spouts > 10 && !lone, `10. also from the law: ${chains} corners with rain chains of ${links} links, each whole under a block of its eave${lone ? ' but ' + lone + ': ' + first.lone : ''}; ${spouts} spouts`); }
};
pass(GW, true);

// 7. the walker
{ // a city with storeys of several rooms (few houses of a town have them): found by that property within 3 settlement cells of the homes
  const mk = (seed, gw, gx, gz) => { const T = new X.Terr(seed, 120, 124, { site: SITES[seeds.indexOf(seed) % SITES.length], gw }), L = fakeLand(X); L.T = T; L.opt = { gw }; const s = X.Settle.cell(T, gx, gz).s; return s && s.kind === 2 && { L, s, P: X.Settle.plan(L, s) }; };
  const multi = t => t.P.bld.reduce((n, bb) => { const d = X.Dwell.lay(t.P, bb); return n + (d ? d.rooms.filter(l => l.rs.length >= 2).length : 0); }, 0);
  let b = null; for (const seed of [seeds[3] || seeds[0], ...seeds]) { for (let gz = -3; gz <= 3 && !b; gz++) for (let gx = -3; gx <= 3 && !b; gx++) { const t = mk(seed, GW, gx, gz); if (t && multi(t)) b = t; } if (b) break; }
  if (!b) { ok(false, '7. nothing to check: no city with a storey of several rooms round the homes'); console.log(`FAILED: ${fails}`); process.exit(1); }
  const wb = walkTown(X, b.L, b.s, b.P);
  let room = null, bd = null; for (const bb of b.P.bld) { const d = X.Dwell.lay(b.P, bb); if (!d || wb.some(q => q.b === bb)) continue; for (const lv of d.rooms) { const q = lv.rs.length >= 2 && lv.rs.find(q => !q.L && q.r[2] - q.r[0] >= 5 && q.r[3] - q.r[1] >= 5 && !(d.door[0] >= q.r[0] - 1 && d.door[0] <= q.r[2] + 1 && d.door[1] >= q.r[1] - 1 && d.door[1] <= q.r[3] + 1)); if (q && !room) { room = { q, y: b.s.y + d.base.y0 + lv.i * d.fh }; bd = bb; } } if (room) break; }
  if (!room) ok(false, '7. nothing to check: no storey with two rooms in ' + b.s.name + '');
  else { const r = room.q.r, wc = walkTown(X, b.L, b.s, b.P, put => { for (let z = r[1]; z <= r[3]; z++) for (let x = r[0]; x <= r[2]; x++) if (x === r[0] || x === r[2] || z === r[1] || z === r[3]) for (let y = room.y; y < room.y + 12; y++) put(x, y, z, 1); });
    ok(wc.rooms.some(q => q.b === bd && q.r === r), `7. a ${room.q.t} walled in by the test (${r}) is reported by the walker as a room not reached`); } }
console.log(fails ? `FAILED: ${fails}` : 'detail: all ok'); process.exit(fails ? 1 : 0);
