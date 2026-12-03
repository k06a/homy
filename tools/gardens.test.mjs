// Back yards of the estates (src/game/37_estate.js, YARD_GW): node tools/gardens.test.mjs   (about 1 min; GW=n another generator version,
//   list: every failure, PIC=n: a map of the first n)
// The defect, as it stood in the worlds: two rows of terraced houses back to back, the gardens behind them fenced on every side and each
// with a shed that was a solid box. Nobody could get into a garden (a terraced house has one door, to the street), and a shed had no
// door, no window and no inside. The rules, for every kind of estate (EST_TY) and for a town that has estates in it:
//   garden — a person gets from a street into the garden of every plot on foot: the walker of doors.test.mjs (2 × 2 cells, 9 of
//            headroom, steps of 2 up and 4 down) is let loose from the streets, the pavements, the squares and the lanes of the
//            estates only (not from the footpaths: a passage between the yards has to hang on a street itself) and stands in
//            every garden;
//   gate   — the rows of plots that stand back to back have a passage between their back fences, and every garden opens onto the way
//            behind it by a gate (a gap of GATE cells in the back fence between two posts, a leaf standing open);
//   out    — whatever is built in a garden (a shed, an outhouse, a bath house, a greenhouse) is a building: the walker stands inside
//            it, and its walls hold glass;
//   find   — some sheds hold a find and some do not: a pure function of the seed (Estate.find), the same twice, with a share that is
//            neither nothing nor everything, and more than a few kinds of finds.
import fs from 'node:fs';
import { load, fakeLand, town } from './city.mjs';
import { walkTown } from './doors.test.mjs';
const cmd = process.argv[2] || 'test', NOW = +/GENV = \{[^}]*gw: (\d+)/.exec(fs.readFileSync(new URL('../src/game/75_seed.js', import.meta.url), 'utf8'))[1];
const GW = +(process.env.GW || NOW); process.env.GW = String(GW);
const X = load([], { NAVI_CARW: +/const NAVI_CARW = (\d+)/.exec(fs.readFileSync(new URL('../src/game/73_navi.js', import.meta.url), 'utf8'))[1] }, ';Object.assign(globalThis.X, { Dwell })'); X.Settle.tree = () => {};   // (the least street a car takes, 73_navi.js: the squares of a village ask for it)
const SM = X.SM, KEYS = Object.keys(X.EST_TY), ROW = KEYS.filter(k => X.EST_TY[k].row[1] > 1 && X.EST_TY[k].park !== 'rear');
let fails = 0, pics = 0; const fail = m => { fails++; console.log('✗', m); };
const tot = { plots: 0, garden: 0, gates: 0, nogate: 0, outs: 0, shut: 0, blind: 0, sheds: 0, finds: 0 }, kinds = new Set(), sigs = [];
function look(key, style, kind, seed, R) {
  X.Estate.force = key;
  const L = fakeLand(X, null); L.T.gw = L.opt.gw = GW;
  const s = town(X, L, { style, kind, layout: 'grid', seed, R }), P = X.Settle.plan(L, s); X.Estate.force = null;
  if (!P.est || !P.est.length) return null;
  const E = walkTown(X, L, s, P, null, 1).env, { S, ox, oz, YB, HY, gy, vox, ids, stand, PW, UP, DOWN } = E, m = P.m, N = S * S;
  // the walker from the streets (not from the footpaths)
  const seen = new Uint8Array(N * HY), Q = []; const push = (lx, lz, yy) => { const i = (lz * S + lx) * HY + yy; if (!seen[i]) { seen[i] = 1; Q.push(i); } };
  for (let lz = 0; lz + PW <= S; lz++) for (let lx = 0; lx + PW <= S; lx++) { const v = m[lz * S + lx]; if (v !== SM.ROAD && v !== SM.WALK && v !== SM.LINE && v !== SM.PLAZA) continue; for (let d = 0; d <= 3; d++) if (stand(lx, lz, gy - YB + d)) { push(lx, lz, gy - YB + d); break; } }
  for (const e of P.est) for (const [a, b] of e.lanes) { const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1])); for (let i = 0; i <= n; i++) { const lx = Math.round(a[0] + (b[0] - a[0]) * i / (n || 1)) - ox, lz = Math.round(a[1] + (b[1] - a[1]) * i / (n || 1)) - oz; for (let d = 0; d <= 3; d++) if (stand(lx, lz, gy - YB + d)) { push(lx, lz, gy - YB + d); break; } } }   // (and from the lanes of the estates: those of a dacha partnership are gravel)
  for (let h = 0; h < Q.length; h++) { const i = Q[h], yy = i % HY, c = (i - yy) / HY, lx = c % S, lz = (c - lx) / S; for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) for (let y = yy + UP; y >= yy - DOWN; y--) if (stand(lx + dx, lz + dz, y)) { push(lx + dx, lz + dz, y); break; } }
  const got = (x0, z0, x1, z1) => { for (let z = z0; z <= z1 - PW + 1; z++) for (let x = x0; x <= x1 - PW + 1; x++) { const lx = x - ox, lz = z - oz; if (lx < 0 || lz < 0 || lx >= S || lz >= S) continue; for (let y = gy - YB - 1; y <= gy - YB + 3; y++) if (seen[(lz * S + lx) * HY + y]) return true; } return false; };
  const pic = (x0, z0, x1, z1) => { const rows = []; for (let z = z0 - 12; z <= z1 + 12; z++) { let l = ''; for (let x = x0 - 12; x <= x1 + 12; x++) { const lx = x - ox, lz = z - oz; if (lx < 0 || lz < 0 || lx >= S || lz >= S) { l += '?'; continue; } const o = (lz * S + lx) * HY, yb = gy - YB; let top = -1, r = 0; for (let yy = yb + 11; yy >= yb; yy--) if (vox[o + yy] === 1) { top = yy - yb; break; } for (let y = yb - 1; y <= yb + 3; y++) if (seen[o + y]) r = 1; const mm = m[lz * S + lx]; l += top >= 8 ? '#' : top >= 0 ? String(Math.min(9, top + 1)) : r ? (mm === SM.PATH ? ':' : '.') : mm === SM.PATH ? '!' : ' '; } rows.push(l); } return rows.join('\n') + '\n   (# a wall · 1-9 a thing that high · . reached · : a footpath reached · ! a footpath not reached)'; };
  const inT = (x0, z0, x1, z1) => [[x0, z0], [x1, z0], [x0, z1], [x1, z1]].every(([x, z]) => Math.hypot(x - s.x, z - s.z) < s.R - 8);   // (the walker keeps to the levelled disc of the settlement: what a test village leaves outside it is not looked at)
  const name = `${key || 'town'} ${style} k${kind} s${seed}`;
  for (const e of P.est) {
    const T = X.EST_TY[e.k], back = T.row[1] > 1 && T.park !== 'rear';
    for (const p of e.plots) {
      if (!p.gd || !inT(p.x0, p.z0, p.x1, p.z1)) continue; tot.plots++;
      const ok = got(p.gd[0], p.gd[1], p.gd[2], p.gd[3]); if (!ok) { tot.garden++; if (cmd === 'list') console.log(`  ${name}: ${e.k} plot at ${p.x0},${p.z0}: nobody gets into its garden`); if (pics < +(process.env.PIC || 0)) { pics++; console.log(pic(p.x0, p.z0, p.x1, p.z1)); } }
      if (back) { if (p.gate) { tot.gates++; const g = p.gate, lx = g[0] - ox, lz = g[1] - oz; let free = 1; for (let y = gy - YB; y < gy - YB + 9; y++) if (vox[(lz * S + lx) * HY + y]) free = 0; if (!free) { tot.nogate++; if (cmd === 'list') console.log(`  ${name}: ${e.k} plot at ${p.x0},${p.z0}: its gate at ${g} is shut`); } } else tot.nogate++; }
    }
    for (const o of e.outs || []) {
      if (!inT(o.x0 - 30, o.z0 - 30, o.x1 + 30, o.z1 + 30)) continue; tot.outs++; kinds.add(o.k);
      if (!got(o.x0 + 1, o.z0 + 1, o.x1 - 1, o.z1 - 1)) { tot.shut++; if (cmd === 'list') console.log(`  ${name}: ${e.k}: ${o.k} at ${o.x0},${o.z0}..${o.x1},${o.z1}: nobody gets inside`); if (pics < +(process.env.PIC || 0)) { pics++; console.log(pic(o.x0, o.z0, o.x1, o.z1)); } }
      let glass = 0; for (let z = o.z0; z <= o.z1; z++) for (let x = o.x0; x <= o.x1; x++) { if (x > o.x0 && x < o.x1 && z > o.z0 && z < o.z1) continue; const q = ((z - oz) * S + x - ox) * HY; for (let y = gy - YB + 3; y < gy - YB + 12; y++) { const id = ids[q + y]; if (id && L.pal[id] && L.pal[id][0] === X.MAT.glass) glass++; } }
      if (!glass) { tot.blind++; if (cmd === 'list') console.log(`  ${name}: ${e.k}: ${o.k} at ${o.x0},${o.z0}: no window`); }
      if (o.k === 'shed') { tot.sheds++; const f = X.Estate.find ? X.Estate.find(o.seed) : ''; if (f) { tot.finds++; kinds.add('find:' + f); } }
    }
  }
  return JSON.stringify(P.est.map(e => [e.k, e.plots.map(p => [p.gd, p.gate]), (e.outs || []).map(o => [o.k, o.x0, o.z0, o.x1, o.z1, o.seed])]));
}
const t0 = performance.now();
for (const key of KEYS) for (const seed of [11, 23]) { const sg = look(key, 'euro', 0, seed, 420); if (!sg) fail(`${key} s${seed}: no estate to look at`); else sigs.push([key, seed, sg]); }
for (const [style, kind, seed] of [['euro', 2, 3], ['modern', 2, 11], ['brick', 2, 29], ['euro', 1, 3]]) look(null, style, kind, seed);
{ const [key, seed, sg] = sigs[4]; if (look(key, 'euro', 0, seed, 420) !== sg) fail(`${key}: the yards of an estate differ when it is made twice`); }
const finds = [...kinds].filter(k => k.startsWith('find:')), outs = [...kinds].filter(k => !k.startsWith('find:'));
console.log(`gw ${GW}: ${tot.plots} gardens, ${tot.gates} back gates, ${tot.outs} garden buildings (${outs.join(', ')}), ${tot.sheds} sheds with ${tot.finds} finds (${finds.map(f => f.slice(5)).join(', ')})`);
console.log(`  garden nobody gets into ${tot.garden} · back yard without an open gate ${tot.nogate} · building nobody gets into ${tot.shut} · building without a window ${tot.blind}`);
if (tot.plots < 300) fail(`only ${tot.plots} gardens looked at: the test has lost its estates`);
if (tot.garden) fail(`${tot.garden} of ${tot.plots} gardens cannot be entered from a street`);
if (tot.nogate) fail(`${tot.nogate} back yards of the rows (${ROW.join(', ')}) have no open gate onto the way behind them`);
if (tot.outs < 60) fail(`only ${tot.outs} garden buildings looked at`);
if (tot.shut) fail(`${tot.shut} of ${tot.outs} garden buildings cannot be entered`);
if (tot.blind) fail(`${tot.blind} of ${tot.outs} garden buildings have no window`);
if (tot.sheds < 40) fail(`only ${tot.sheds} sheds looked at`);
else { const sh = tot.finds / tot.sheds; if (sh < .2 || sh > .7) fail(`${tot.finds} of ${tot.sheds} sheds hold a find (${(sh * 100).toFixed(0)} %): a chance is between 20 and 70 %`); if (finds.length < 4) fail(`only ${finds.length} kinds of finds in ${tot.sheds} sheds`); }
console.log(fails ? `FAILED: ${fails}` : `ok: every garden has its gate and every garden building its door ${Math.round((performance.now() - t0) / 1000)} s`);
process.exit(fails ? 1 : 0);
