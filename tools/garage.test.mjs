// The garages of the estates (src/game/37_estate.js GAR_GW, src/game/77_folk_cars.js "the garage of a house"): node tools/garage.test.mjs
//   (about 1 min; list: every failure)
// The defect, as it stood in the worlds: the garage of a house was a solid box with a dark face, and the car of the family stood before
// it for good; and whoever lives in a flat had the open car park only. The rules, for every kind of estate (EST_TY) and for towns
// (a quarter of homes of a planned town has a row of garages, 34_settle.js garrow):
//   room    — a garage is a room: the walker of doors.test.mjs gets into it from the street, a roof is over the stall, the stall is on
//             paving (SM.LOT) and the space a car takes there is free (the room the record tells of, G.L × 14 cells, 10 high);
//   opening — the cells of the opening the record names are free up to EST_GDH with a lintel over them, and the way of a car from the
//             stall out through the opening to the way before it (8 cells on at least) is free 14 cells wide (a car is 12.5 at most);
//   old     — a world of the version before has no such record (its garages stay the boxes they were);
//   twice   — the garages of an estate made twice are the same;
//   tables  — FOLK_LEN (the longest look of every class of car the residents drive, cells) is not less than build/scale_items.mjs says
//             (metres × 5), every class of FOLK_CARS has a row, and the door is an item with a part that rolls up (door_garage).
// What the residents do with them (who parks inside, the door up while the car passes) is check 14 of tools/lives.test.mjs.
import fs from 'node:fs';
import { load, fakeLand, town } from './city.mjs';
import { walkTown } from './doors.test.mjs';
const rd = f => fs.readFileSync(new URL(f, import.meta.url), 'utf8');
const cmd = process.argv[2] || 'test', NOW = +/GENV = \{[^}]*gw: (\d+)/.exec(rd('../src/game/75_seed.js'))[1];
const X = load([], { NAVI_CARW: +/const NAVI_CARW = (\d+)/.exec(rd('../src/game/73_navi.js'))[1] }, ';Object.assign(globalThis.X, { Dwell })'); X.Settle.tree = () => {};
const SM = X.SM, KEYS = Object.keys(X.EST_TY), est = rd('../src/game/37_estate.js'), GAR = +/const GAR_GW = (\d+)/.exec(est)[1], GDH = +/EST_GDH = (\d+)/.exec(est)[1];
let fails = 0; const fail = m => { fails++; console.log('✗', m); };
const tot = { garages: 0, 'with a drive before': 0, 'on an alley': 0, 'in a row': 0, shut: 0, low: 0, tight: 0, blind: 0 }, kinds = new Set();
function look(key, style, kind, seed, R, gw) {
  process.env.GW = String(gw); X.Estate.force = key;
  const L = fakeLand(X, null); L.T.gw = L.opt.gw = gw;
  const s = town(X, L, { style, kind, layout: 'grid', seed, R }), P = X.Settle.plan(L, s); X.Estate.force = null;
  if (!(P.est || []).length && !(P.grow || []).length) return null;
  const recs = []; for (const e of P.est || []) for (const p of e.plots) for (const k of p.pk || []) if (k[3]) recs.push([e, p, k]);
  for (const r of P.grow || []) for (const q of r.stalls) recs.push([{ k: 'row' }, null, [q.x, q.z, r.dir, q.gar]]);
  if (gw < GAR) return recs.length;
  const E = walkTown(X, L, s, P, null, 1).env, { S, ox, oz, YB, HY, gy, vox, stand, PW, UP, DOWN } = E, m = P.m, N = S * S, y0 = gy - YB;
  const seen = new Uint8Array(N * HY), Q = []; const push = (lx, lz, yy) => { const i = (lz * S + lx) * HY + yy; if (!seen[i]) { seen[i] = 1; Q.push(i); } };
  for (let lz = 0; lz + PW <= S; lz++) for (let lx = 0; lx + PW <= S; lx++) { const v = m[lz * S + lx]; if (v !== SM.ROAD && v !== SM.WALK && v !== SM.LINE && v !== SM.PLAZA) continue; for (let d = 0; d <= 3; d++) if (stand(lx, lz, y0 + d)) { push(lx, lz, y0 + d); break; } }
  for (const e of P.est || []) for (const [a, b] of e.lanes) { const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1])); for (let i = 0; i <= n; i++) { const lx = Math.round(a[0] + (b[0] - a[0]) * i / (n || 1)) - ox, lz = Math.round(a[1] + (b[1] - a[1]) * i / (n || 1)) - oz; for (let d = 0; d <= 3; d++) if (stand(lx, lz, y0 + d)) { push(lx, lz, y0 + d); break; } } }
  for (let h = 0; h < Q.length; h++) { const i = Q[h], yy = i % HY, c = (i - yy) / HY, lx = c % S, lz = (c - lx) / S; for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) for (let y = yy + UP; y >= yy - DOWN; y--) if (stand(lx + dx, lz + dz, y)) { push(lx + dx, lz + dz, y); break; } }
  const at = (x, z, y) => { const lx = x - ox, lz = z - oz; return lx < 0 || lz < 0 || lx >= S || lz >= S ? 1 : vox[(lz * S + lx) * HY + y0 + y]; };
  const got = (x, z) => { for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) { const lx = x + i - ox, lz = z + j - oz; for (let y = y0 - 1; y <= y0 + 3; y++) if (seen[(lz * S + lx) * HY + y]) return true; } return false; };
  const inT = (x, z) => Math.hypot(x - s.x, z - s.z) < s.R - 40, name = `${key || 'town'} ${style} k${kind} s${seed}`, FX = [0, 1, 0, -1], FZ = [-1, 0, 1, 0];
  for (const [e, p, [x, z, dir, G]] of recs) {
    if (!inT(x, z)) continue; tot.garages++; kinds.add(e.k); tot[e.k === 'row' ? 'in a row' : G.ax == null ? 'on an alley' : 'with a drive before']++;
    const fx = FX[dir], fz = FZ[dir], say = (k, t) => { tot[k]++; if (cmd === 'list' || tot[k] < 4) console.log(`  ${name}: ${e.k} garage at ${x},${z}: ${t}`); };
    // the room and the way out: along the car (a: towards the way) from the back of the room to 8 cells past the opening, 7 cells to either side, 10 high
    const dc = Math.abs((G.x0 + G.x1) / 2 - x) * Math.abs(fx) + Math.abs((G.z0 + G.z1) / 2 - z) * Math.abs(fz);   // from the stall to the line of the opening
    let far = 8; for (let k = 1; k <= 40; k++) { const v = m[(Math.round(z + fz * (dc + k)) - oz) * S + Math.round(x + fx * (dc + k)) - ox]; if (v === SM.ROAD || v === SM.LINE || v === SM.WALK || v === SM.PLAZA || v === SM.PATH) { far = Math.max(8, k + 2); break; } }   // (to the way before it, 8 cells at least)
    let hit = 0; for (let a = -(G.L / 2 - 1); a <= dc + far && !hit; a++) for (let c = -7; c <= 7 && !hit; c++) for (let y = 0; y < 10; y++) if (at(Math.round(x + fx * a - fz * c), Math.round(z + fz * a + fx * c), y)) { hit = [a, c, y]; break; }
    if (hit) say('tight', `something stands in the way of its car (${hit[0]} along, ${hit[1]} across, ${hit[2]} up)`);
    let open = 1, lint = 1; for (let cz = G.z0; cz <= G.z1; cz++) for (let cx = G.x0; cx <= G.x1; cx++) { for (let y = 0; y < GDH; y++) if (at(cx, cz, y)) open = 0; if (!at(cx, cz, GDH)) lint = 0; }
    if (!open || !lint) say('low', !open ? 'its opening is not free up to its height' : 'no lintel over its opening');
    let roof = 0; for (let y = GDH; y < GDH + 8; y++) if (at(x, z, y)) roof = 1;
    if (!roof || m[(z - oz) * S + x - ox] !== SM.LOT) say('blind', !roof ? 'no roof over its stall' : 'its stall is not on paving');
    if (!got(x, z)) say('shut', 'nobody gets inside from the street');
  }
  return JSON.stringify(recs.map(r => r[2]));
}
const t0 = performance.now(), sigs = [];
for (const key of KEYS) for (const seed of X.EST_TY[key].park === 'drive' && X.EST_TY[key].row[1] === 1 ? [11, 23, 5, 7, 9, 13] : [11, 23]) {   // (a detached house has a garage where its plot is wide enough for one: more seeds)
  const sg = look(key, 'euro', 0, seed, 420, NOW); if (sg) sigs.push([key, seed, sg]); }
for (const [style, kind, seed] of [['euro', 2, 3], ['modern', 2, 11], ['brick', 2, 29], ['euro', 1, 3]]) look(null, style, kind, seed, undefined, NOW);
{ const big = sigs.filter(s => s[2].length > 4)[0]; if (!big) fail('no estate of the sample has a garage'); else { if (look(big[0], 'euro', 0, big[1], 420, NOW) !== big[2]) fail(`${big[0]}: the garages of an estate differ when it is made twice`); const old = look(big[0], 'euro', 0, big[1], 420, GAR - 1); if (old) fail(`${big[0]}: a world of version ${GAR - 1} has ${old} garages a car drives into`); } }
if (tot.garages < 40) fail(`only ${tot.garages} garages in the sample`);
if (!tot['with a drive before'] || !tot['on an alley'] || !tot['in a row']) fail(`the sample has ${tot['with a drive before']} garages beside a house, ${tot['on an alley']} on an alley and ${tot['in a row']} in the rows of the quarters: every kind is wanted`);
for (const [k, t] of [['shut', 'nobody gets into'], ['low', 'have no free opening under a lintel:'], ['tight', 'have something in the way of the car:'], ['blind', 'have no roof or no paving:']]) if (tot[k]) fail(`${t} ${tot[k]} of ${tot.garages} garages`);
// the tables
{ const cars = rd('../src/game/77_folk_cars.js'), LEN = new Function('return ' + /const FOLK_LEN = (\{[^}]*\})/.exec(cars)[1])(), CL = new Function('return ' + /const FOLK_CARS = (\[[^\]]*\])/.exec(cars)[1])(), sc = rd('../build/scale_items.mjs');
  for (const k of new Set(CL)) { const m = new RegExp('^' + (k === 'car_tri' ? 'car_trike' : k) + ' ([\\d.]+)-([\\d.]+)$', 'm').exec(sc); if (LEN[k] == null) fail(`FOLK_LEN has no row for ${k}`); else if (!m) fail(`build/scale_items.mjs has no size for ${k}`); else if (LEN[k] < +m[2] * 5) fail(`FOLK_LEN.${k} = ${LEN[k]} cells, the longest look of the class is ${+m[2]} m = ${+m[2] * 5} cells`); }
  const out = rd('../build/items/84_out.mjs'), d = /^I\('door_garage'.*$/m.exec(out); if (!d || !/t: 'draw', axis: 'y'/.test(d[0])) fail('the item door_garage with a part that rolls up is gone'); }
console.log(`${fails ? 'FAILED' : 'ok'}: ${tot.garages} garages of ${[...kinds].join(', ')} (${tot['with a drive before']} beside a house, ${tot['on an alley']} on an alley, ${tot['in a row']} in the rows of the quarters of towns): a room under a roof with a free opening ${GDH} cells high, the way of a car out of it free, somebody on foot gets inside; none in a world of version ${GAR - 1}; ${((performance.now() - t0) / 1000).toFixed(0)} s`);
process.exit(fails ? 1 : 0);
