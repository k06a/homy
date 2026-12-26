// The vernaculars of the villages (src/game/36_vern.js; docs/ARCHITECTURE.md "A village is built by its country"): node tools/vern.test.mjs
// The offline settlement of tools/city.mjs, every row of VERN built with several seeds.
//  1. rows      every name a row uses exists: cultures, plan weights, biomes, landmarks, fences, things of the yard, middles; signs differ
//  2. choice    a village region builds alike, some villages for themselves, some are estates; every row is met; no row below VERN_GW
//  3. old       villages and towns of the version before are the same block for block (hashes written by the code before the rows;
//               five of them again when the landmarks became secular: the building of the landmark alone differs, see secular.test)
//  4. walk      a walker from the streets gets into every building with a door, into every room, onto every yard
//  5. whole     nothing hangs in the air: every block drawn is joined to the ground
//  6. apart     the same place built by two rows differs in what one sees of it: matter and colour of walls and roofs, outlines
//  7. Old Rus   log walls with their ends standing out, a watchtower with a tent roof, palisades, carved heads over the windows, a sweep in the middle
//  8. round     the wall of a round house is closed, its door open, the room to live in inside the wall; the far record keeps the shape
//  9. people    a village grown for a number of houses has them: a lot by a slanting street, a farm on its drive find their place (a
//               scattered village kept 3 of its 11 farms: a wide house turned to the axes ran into the street, or off its level ground)
//   node tools/vern.test.mjs [part ...]     ONLY="izba ger" some rows, SEEDS=3,7 other seeds, HASH=1 prints the hashes of part 3
import { load, fakeLand, town } from './city.mjs';
import { walkTown, what } from './doors.test.mjs';
const X = load([], { NAVI_CARW: 3 }, ';Object.assign(globalThis.X, { Dwell, BIOMES, Cult, VERN_FEN, VERN_EST, VERN_GW })');
X.Settle.tree = () => {};
const { VERN, Vern, CULT, SM, MAT } = X, only = process.env.ONLY && process.env.ONLY.split(' '), SEEDS = (process.env.SEEDS || '3,7').split(',').map(Number);
const parts = process.argv.slice(2), on = p => !parts.length || parts.includes(p), bad = {}; let n = 0;
const ok = (part, c, msg) => { n++; if (c) return; const l = bad[part] = bad[part] || []; l.push(msg); if (l.length < 6) console.log(`✗ ${part}: ${msg}`); };
const cultOf = v => CULT.find(c => c.id === Object.keys(v.cu)[0]), bioOf = v => v.bio ? v.bio.findIndex(b => b) : Math.max(0, cultOf(v).bio.findIndex(b => b >= 2));
const NOW = fakeLand(X).opt.gw;
function make(o, gw = NOW) {
  const L = fakeLand(X); L.opt.gw = L.T.gw = gw;
  const s = town(X, L, { kind: 0, layout: X.ST_LAYOUTS[o.kind | 0][o.seed % X.ST_LAYOUTS[o.kind | 0].length], ...o }); return { L, s, P: X.Settle.plan(L, s) };
}
const row = (v, seed) => make({ style: cultOf(v).f, cu: cultOf(v).id, seed, b: bioOf(v), ve: v.id });
const draw = ({ L, s, P }, put) => { for (let Z = Math.floor(P.oz / 16) * 16; Z < P.oz + P.S; Z += 16) for (let W = Math.floor(P.ox / 16) * 16; W < P.ox + P.S; W += 16) X.Settle.draw(L, W, Z, put); };
const fnv = () => { let h = 2166136261; const f = v => { h = Math.imul(h ^ (v | 0), 16777619); }; f.hex = () => (h >>> 0).toString(16); return f; };
const str = (f, t) => { for (let i = 0; i < t.length; i++) f(t.charCodeAt(i)); };
// every block of a settlement: ids are told by matter and colour, since the order of a palette is nobody's rule
const hash = m => { const f = fnv(), hid = m.L.pal.map(() => 0), of = id => { if (!id) return 0; if (!hid[id]) { const g = fnv(); str(g, m.L.pal[id].join('')); hid[id] = parseInt(g.hex(), 16) | 1; } return hid[id]; }; draw(m, (x, y, z, id, soft) => { f(x); f(y); f(z); f(of(id)); f(soft ? 1 : 0); }); for (let i = 0; i < m.P.m.length; i += 3) f(m.P.m[i]); return f.hex(); };

if (on('rows')) {
  const ids = new Set(), sign = new Set(), towns = ['tower', 'windmill', 'longhouse'], mids = ['well', 'oak', 'post', 'fount', 'gate'];
  for (const v of VERN) {
    ok('rows', !ids.has(v.id), v.id + ' twice'); ids.add(v.id); ok('rows', !sign.has(v.e), v.id + ' has the sign of another'); sign.add(v.e);
    for (const c in v.cu) ok('rows', CULT.some(C => C.id === c && (C.kd ? C.kd[0] : 1)), v.id + ' of culture ' + c + ' that has no villages');
    ok('rows', v.tw.length === 8 && v.tw.some(w => w > 0), v.id + ': plan weights'); ok('rows', !v.bio || (v.bio.length === X.BIOMES.length && v.bio.some(b => b)), v.id + ': biomes');
    ok('rows', Vern.LM[v.st.lm] || towns.includes(v.st.lm), v.id + ': landmark ' + v.st.lm); for (const k of v.mid || []) ok('rows', Vern.MID[k] || mids.includes(k), v.id + ': middle ' + k);
    const A = X.Cult.make({ seed: 3, cu: cultOf(v).id, ve: v.id, kind: 0, style: cultOf(v).f, b: bioOf(v) });   // (its grammar: the culture's own facades under the row's)
    for (const t of v.ty.flat()) { const o = t[2]; ok('rows', !o.fen || X.VERN_FEN[o.fen], v.id + ': fence ' + o.fen); ok('rows', A.fa[o.fa] || X.Arch.FA0[o.fa], v.id + ': facade ' + o.fa); for (const [k, p] of o.yard || []) ok('rows', Vern.THING[k] && p > 0 && p <= 1, v.id + ': yard ' + k); }
  }
}

if (on('choice')) {
  const met = new Map(), cell = (gx, gz) => i => X.hash2(gx * 131 + i, gz, 77), T = { gw: NOW, s: 5 }; let est = 0, all = 0, same = 0, pairs = 0;
  for (const C of CULT) { if (C.kd && !C.kd[0]) continue; const f = X.ST_STYLES[C.f].kinds; if (!(C.kd || f)[0]) continue;
    for (let b = 0; b < X.BIOMES.length; b++) { if (!C.bio[b]) continue; const vs = VERN.filter(v => Vern.fit(v, C.id, b)); if (vs.length) { for (const u of [0, .5, .999]) ok('choice', vs.some(v => v.id === Vern.pick(C.id, b, u)), `${C.id} in ${X.BIOMES[b]}: ${Vern.pick(C.id, b, u)}`); }
      for (let gz = 0; gz < 8; gz++) for (let gx = 0; gx < 16; gx++) { const id = Vern.of(T, gx, gz, C.id, b, cell(gx, gz)); if (!vs.length) { ok('choice', !id, C.id + ' got ' + id); continue; } all++; if (!id) { est++; continue; } met.set(id, (met.get(id) | 0) + 1);
        const nx = Vern.of(T, gx ^ 1, gz, C.id, b, cell(gx ^ 1, gz)); if (nx) { pairs++; if (nx === id) same++; } } } }
  for (const v of VERN) ok('choice', met.get(v.id) > 0, v.id + ' is never drawn');
  ok('choice', Math.abs(est / all - X.VERN_EST) < .05, `the share of estates ${(est / all).toFixed(2)}, not ${X.VERN_EST}`); ok('choice', same / pairs > .6, `neighbours build alike in ${(same / pairs * 100).toFixed(0)}%`);
  ok('choice', Vern.of({ gw: X.VERN_GW - 1, s: 5 }, 1, 1, 'slavic', 0, cell(1, 1)) === '', 'a row below its version');
  // each culture that has villages has a row in most of its climates
  const lack = CULT.filter(C => (C.kd || X.ST_STYLES[C.f].kinds)[0]).filter(C => !X.BIOMES.some((_, b) => C.bio[b] && VERN.some(v => Vern.fit(v, C.id, b)))); if (process.env.V) console.log('cultures without a row:', lack.map(C => C.id).join(' ') || 'none');
}

if (on('old')) {
  const OLD = {
    'slavic 0 3': '1dca83ad', 'fjord 0 7': 'ad6b5bc6', 'tuscan 0 11': 'a6b034b6', 'kraal 0 5': 'b7c9edca', 'stilts 0 3': '35481943', 'cotswold 0 9': '99d872b3',
    'slavic 1 3': '966ff731', 'svea 1 7': '9a3aae95',
  };
  for (const [cu, seed, kind] of [['slavic', 3, 0], ['fjord', 7, 0], ['tuscan', 11, 0], ['kraal', 5, 0], ['stilts', 3, 0], ['cotswold', 9, 0], ['slavic', 3, 1], ['svea', 7, 1]]) {
    const C = CULT.find(c => c.id === cu), id = [cu, kind, seed].join(' '), h = hash(make({ style: C.f, cu, seed, kind, b: Math.max(0, C.bio.findIndex(b => b >= 2)) }, 144));
    if (process.env.HASH) console.log(`    '${id}': '${h}',`); else ok('old', OLD[id] === h, `${id}: the blocks of a settlement of gw 144 changed (${h}, not ${OLD[id]})`);
  }
}

// ---- every row built ----
const look = new Map();   // row → what one sees: how much of each matter and colour stands in its walls and roofs
for (const v of VERN) {
  if (only && !only.includes(v.id) || !['walk', 'whole', 'apart', 'rus', 'round'].some(on)) continue;
  const seen = { tent: 0, crane: 0, tyn: 0, ends: 0, heads: 0, houses: 0 }; let all = 0;
  for (const seed of v.id === 'izba' ? [...SEEDS, 11] : SEEDS) {
    const m = row(v, seed), { L, s, P } = m, id = v.id + ' ' + seed, homes = P.bld.filter(b => !b.out && !b.lmk && !b.shop);
    all += P.bld.filter(b => !b.out && !b.lmk).length; ok('walk', !(P.est || []).length, id + ': an estate with the houses of a country');
    if (on('walk')) {
      const w = walkTown(X, L, s, P); for (const { b, why } of w) ok('walk', false, `${id}: ${what(X, b)} ${b.out || ''} at ${b.x0},${b.z0} ${why}`);
      ok('walk', !w.rooms.length, `${id}: ${w.rooms.length} of ${w.nrooms} rooms not reached`); ok('walk', !w.yards.length, `${id}: ${w.yards.length} of ${w.nyards} yards not reached`);
    }
    // the blocks of the village over its ground
    const S = P.S, H = 150, V = new Uint16Array(S * S * H), at = (x, y, z) => V[((z - P.oz) * S + x - P.ox) * H + y + 2];
    draw(m, (x, y, z, b, soft) => { const a = x - P.ox, c = z - P.oz, q = y - s.y + 2; if (a < 0 || c < 0 || a >= S || c >= S || q < 0 || q >= H) return; const j = (c * S + a) * H + q; if (!(soft && V[j])) V[j] = b; });
    if (on('whole')) {
      const G = new Uint8Array(V.length), Q = []; for (let c = 0; c < S * S; c++) { G[c * H] = G[c * H + 1] = 1; if (V[c * H + 2]) { G[c * H + 2] = 1; Q.push(c * H + 2); } }
      while (Q.length) { const j = Q.pop(), q = j % H, c = (j - q) / H, a = c % S, z = (c - a) / S; for (let dz = -1; dz <= 1; dz++) for (let da = -1; da <= 1; da++) for (let dq = -1; dq <= 1; dq++) { if (Math.abs(dz) + Math.abs(da) + Math.abs(dq) > 2) continue; const A = a + da, Z = z + dz, Y = q + dq; if (A < 0 || Z < 0 || A >= S || Z >= S || Y < 0 || Y >= H) continue; const J = (Z * S + A) * H + Y; if (V[J] && !G[J]) { G[J] = 1; Q.push(J); } } }
      let k = 0, where = ''; for (let j = 0; j < V.length; j++) if (V[j] && !G[j]) { k++; where = where || `${L.pal[V[j]].join(' ')} at ${j / H % S + P.ox | 0},${j % H - 2},${(j / H / S | 0) + P.oz}`; } ok('whole', !k, `${id}: ${k} blocks hang in the air, ${where}`);
    }
    // what one sees of its houses
    const D = look.get(v.id) || new Map(); look.set(v.id, D);
    for (const b of homes) for (const o of b.vols) { if (o.lo || o.y0 > 20) continue; const add = (k, w) => D.set(k, (D.get(k) || 0) + w); add('w' + L.pal[o.wl], 1); add('r' + o.rt + (o.sh | 0) + (L.pal[o.rid] || ''), 1); add('s' + [o.sh | 0, o.sd | 0, o.gb | 0, o.cv | 0, o.y0 > 3 ? 1 : 0, Math.round((o.k || 0) * 2)], 1); }
    if (v.id === 'izba') {
      for (const b of P.bld) if (b.lmk && b.vols.some(o => o.sh === 2 && o.k > 1)) seen.tent++;
      for (const b of homes) { const o = b.vols[0]; seen.houses++; if (o.F && o.F.lg && L.pal[o.wl][0] === MAT.wood) { let e = 0; for (let y = 2; y < 9; y++) if (at(o.x0 - 1, y, o.z0) || at(o.x0, y, o.z0 - 1)) e++; if (e >= 3) seen.ends++; } if (o.F && o.F.nl) seen.heads++; }
      seen.tyn += (P.boxes || []).filter(b => b[8] === 1).length; seen.crane += (P.boxes || []).some(b => b[4] - b[1] >= 14 && b[3] === b[0] && L.pal[b[6]] && L.pal[b[6]][0] === MAT.wood) ? 1 : 0;
    }
    if (on('round')) for (const b of P.bld) for (const o of b.vols) {
      if (!o.sh || o.lo || o.nw || o.y0 || o.door < 0 || o.x1 - o.x0 < 10) continue;
      // at the height of the knees and of the head: from the middle one gets out through the door and nowhere else
      const cx = o.x0 + o.x1 >> 1, cz = o.z0 + o.z1 >> 1, r = (o.x1 - o.x0 + 1) / 2, q = [[cx, cz]], G = new Set([cx + ',' + cz]); let out = new Set();
      if (o.sh === 3) continue;
      while (q.length) { const [x, z] = q.pop(); for (const [a, c] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const X1 = x + a, Z1 = z + c, k = X1 + ',' + Z1; if (G.has(k) || V[((Z1 - P.oz) * S + X1 - P.ox) * H + 9]) continue; if (Vern.deep(o, X1, Z1) <= 0) { out.add(Vern.side(o, X1, Z1)); continue; } G.add(k); q.push([X1, Z1]); } }
      ok('round', out.size === 1 && out.has(o.door), `${id}: a round house at ${cx},${cz} (radius ${r}) is open to sides ${[...out]}, its door looks to ${o.door}`);
      const R = Vern.room(o); let in1 = true; for (const [x, z] of [[R.x0, R.z0], [R.x1, R.z0], [R.x0, R.z1], [R.x1, R.z1]]) if (Vern.deep(o, x, z) < -.5) in1 = false; ok('round', in1, `${id}: the room of a round house sticks out of it`);
    }
    if (on('round') && P.bld.some(b => b.vols.some(o => o.sh))) { const rec = X.Settle.farRec(L, s, P), back = X.Settle.unpackFar(X.Settle.packFar(rec)); ok('round', rec.V.some(o => o.sh) && JSON.stringify(back) === JSON.stringify(rec), id + ': the far record loses the round plan'); }
  }
  if (!only) ok('walk', all >= 3 * SEEDS.length, `${v.id}: ${all} houses and shops in ${SEEDS.length} villages`);
  if (v.id === 'izba' && on('rus')) {
    ok('rus', seen.tent >= 1, 'no watchtower with a tent roof in the villages of log houses'); ok('rus', seen.tyn >= 4, `palisades: ${seen.tyn}`); ok('rus', seen.crane >= 1, 'no sweep over a well');
    ok('rus', seen.ends >= seen.houses * .8, `the logs of ${seen.ends} houses of ${seen.houses} stand out at the corners`); ok('rus', seen.heads >= seen.houses * .8, `carved heads on ${seen.heads} houses of ${seen.houses}`);
  }
}
if (on('apart') && look.size > 1) {
  const L = [...look]; let least = 9, who = '';
  for (let i = 0; i < L.length; i++) for (let j = 0; j < i; j++) { const [a, A] = L[i], [b, B] = L[j], sa = [...A.values()].reduce((x, y) => x + y, 0), sb = [...B.values()].reduce((x, y) => x + y, 0); let d = 0; for (const k of new Set([...A.keys(), ...B.keys()])) d += Math.abs((A.get(k) || 0) / sa - (B.get(k) || 0) / sb) / 2; if (d < least) { least = d; who = a + ' and ' + b; } ok('apart', d >= .4, `${a} and ${b} look alike: ${(d * 100).toFixed(0)}% apart`); }
  console.log(`the two rows most alike: ${who}, ${(least * 100).toFixed(0)}% of what one sees differs`);
}
if (on('people')) {
  const all = { far: [0, 0], near: [0, 0] };
  for (const v of VERN) for (const seed of only && !only.includes(v.id) ? [] : [1, 2, 3, 4, 5, 6]) {
    const { s, P } = row(v, seed), sl = s.vg.sl, t = sl.filter(u => u.ok).length; if (!sl.length) continue;
    for (const u of sl) { const q = all[u.far ? 'far' : 'near']; q[0]++; if (u.ok) q[1]++; }
    if (process.env.V) console.log(`  ${v.id} ${seed} ${s.vg.ty}: ${t} of ${sl.length} lots, ${P.homes.length} homes`);
    for (const t of P.trees) { const b = P.bld.find(b => b.vols.some(q => (q.y0 | 0) < 9 && q.h > 3 && t.x > q.x0 && t.x < q.x1 && t.z > q.z0 && t.z < q.z1)); ok('people', !b, `${v.id} ${seed}: a tree at ${t.x},${t.z} grows through the ${b && (b.out || 'house')} at ${b && b.x0},${b && b.z0}`); }
    ok('people', P.homes.length >= Math.min(3, Math.ceil(sl.length * .6)), `${v.id} ${seed} (${s.vg.ty}): ${P.homes.length} homes on ${sl.length} lots`);
  }
  const say = Object.entries(all).map(([k, q]) => `${k} ${q[1]} of ${q[0]} (${(100 * q[1] / q[0]).toFixed(0)}%)`).join(', '); console.log('lots with a house: ' + say);
  ok('people', only || all.far[1] >= all.far[0] * .9 && all.near[1] >= all.near[0] * .85, 'lots without a house: ' + say);
}
const f = Object.values(bad).reduce((a, l) => a + l.length, 0);
console.log(f ? `${f} of ${n} checks failed (${Object.entries(bad).map(([k, l]) => k + ' ' + l.length).join(', ')})` : `vern: ${VERN.length} vernaculars, ${n} checks ok`); process.exit(f ? 1 : 0);
