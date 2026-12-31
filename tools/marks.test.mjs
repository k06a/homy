// The markings of roads where they meet, on the blocks of made worlds and on plans drawn by hand:   node tools/marks.test.mjs
// @parts ONLY=near,far,streets,threads
//   GW=152 the worlds before the law (every check of the first part must then be red) · V=1 the numbers of every place · ONLY=<name> one place, ONLY=near|far|streets|threads a part
// The nearest road used to paint its cell alone: at a junction the lines of both roads ran into each other, a track cut a notch into the
// asphalt it came to, the edge line broke off at a ramp, an island had no line, a highway ended at a street in a half disc of paint, and
// no line told who gives way. The law (src/game/35_marks.js for the roads, Joints.meet for the streets of a town; docs/ARCHITECTURE.md,
// "Roads are marked where they meet"): the greater road keeps its carriageway and its lines, the lesser one gives way at a line.
// What is checked here is measured on the blocks and on the axes of the roads, never by asking the law itself:
//   · stray: inside the greater road there is no paint but its own (its lines lie at known offsets from its axis);
//   · give way: the second row of dashes stands on the half of the lesser road that comes in, and not on the half that leaves;
//   · notch: the carriageway of an asphalt road has no earth in it where a track comes;
//   · island, rails, median, gate: the line round an island is whole, a stop line stands before the rails on the half that comes, the
//     median is open to a road that crosses, the edge lines close in to a street and none is left behind them.
import { game, world, forget } from './critics/lib.mjs';
import { GW } from './genv.mjs';
// The places below were found in worlds of version 154. A later version moves towns and with them the roads (the crags of 155 did), so each place is
// looked at in the version it was found in; the last argument of junction() names another one
const PLACES = 154;
const W = await game(), gw = +(process.env.GW || PLACES), last = +(process.env.GW || GW), V = process.env.V, ONLY = process.env.ONLY;
const FAR = ['highway', 'ring at a town', 'ramps'], skip = name => ONLY && ONLY !== name && ONLY !== (name === 'streets' || name === 'threads' ? name : FAR.includes(name) ? 'far' : 'near');
let bad = 0, n = 0; const ok = (c, m) => { n++; if (!c) bad++; if (!c || V) console.log((c ? '✓ ' : '✗ ') + m); };

// ---- 1. the blocks of made worlds ----
// (one world at a time: a new one takes the generator over)
let cur = null; const K0 = (seed, v = gw) => { if (!cur || cur.seed !== seed || cur.T.gw !== v) { if (cur) forget(cur); cur = world(W, seed, { spec: { gw: v } }); } return cur; };
// what lies on top of the road at a cell: 'a' asphalt, 'l' a line, 'm' a median, 'd' earth, '.' anything else (snow, grass, a house)
function ground(K) {
  // (by the colour: a block on a slope is a shape of its own, '#4b4d52/156')
  const L = K.L, B = L.B, col = new Map(), hex = i => L.pal[i] ? String(L.pal[i][1]).slice(0, 7) : '', of = new Map([[B.asph, 'a'], [B.line, 'l'], [B.curb, 'm'], [B.dirt, 'd']].map(([i, c]) => [hex(i), c]));
  return (x, z) => {
    x = Math.round(x); z = Math.round(z); const k = x * 1e6 + z; if (col.has(k)) return col.get(k); K.T.q = 0; const h = Math.round(K.T.at(x, z)); let c = '.';
    for (let y = h + 1; y > h - 3; y--) { const v = L.get(x, y, z); if (!v) continue; c = of.get(hex(v)) || '.'; break; }
    col.set(k, c); return c;
  };
}
// the roads round a place, and where a point lies by one of them: { l: off the axis (right of growing t), u: in rows, i, t }
function roadsAt(K, x, z, R) { const S = new Set(); for (let j = -R; j <= R; j += 8) for (let i = -R; i <= R; i += 8) { const b = W.Roads.near(K.T, x + i, z + j); if (b) for (let q = 0; q < b.length; q += 2) if (b[q].cls !== 5) S.add(b[q]); } return [...S]; }
// (a ring by its circle: its list of points does not come round to the first one)
function circle(r) { if (r.crc) return r.crc; const [a, b, c] = [0, r.n / 3 | 0, 2 * r.n / 3 | 0].map(i => [r.px[i], r.pz[i]]), D = 2 * (a[0] * (b[1] - c[1]) + b[0] * (c[1] - a[1]) + c[0] * (a[1] - b[1])), q = p => p[0] * p[0] + p[1] * p[1];
  const x = (q(a) * (b[1] - c[1]) + q(b) * (c[1] - a[1]) + q(c) * (a[1] - b[1])) / D, z = (q(a) * (c[0] - b[0]) + q(b) * (a[0] - c[0]) + q(c) * (b[0] - a[0])) / D; return r.crc = { x, z, R: Math.hypot(a[0] - x, a[1] - z) }; }
function off(r, x, z) {
  if (r.rnd) { const o = circle(r), ex = x - o.x, ez = z - o.z, D = Math.hypot(ex, ez) || 1, l = D - o.R, m = Math.max(Math.abs(ex), Math.abs(ez)) / D; return { d: Math.abs(l), l, m, u: l / m, i: 0, t: 0 }; }
  let b = null; for (let i = 0; i + 1 < r.n; i++) { const ax = r.px[i], az = r.pz[i], dx = r.px[i + 1] - ax, dz = r.pz[i + 1] - az; if (Math.abs(ax - x) + Math.abs(az - z) > 260) continue; const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))), ex = x - ax - dx * t, ez = z - az - dz * t, d = Math.hypot(ex, ez); 
    if (!b || d < b.d) b = { d, l: dx * ez - dz * ex < 0 ? -d : d, i, t, dx, dz }; }
  if (b) b.u = b.l / (b.m = W.Roads.px(r, (b.i + b.t) * W.RD_STEP)); return b;
}
const w = r => W.RD_CLS[r.cls].w, rank = r => r.rail ? 9 : r.rnd ? 8 : r.cls === 6 ? 1.5 : r.cls;
// the offsets where a road of a class has paint of its own
function own(r, l, m) {
  const C = W.RD_CLS[r.cls], a = Math.abs(l), near = (v, e) => Math.abs(a - v) <= e * m; if (r.rnd) return l < -5; if (C.ramp) return false; if (!C.md) return a <= 2 * m + .5;
  const N = C.ln, L = (C.w - 2.6 - C.md - 1.4) / N; if (a <= C.md + 3 * m) return true; for (let k = 1; k < N; k++) if (near(C.md + 1.4 + k * L, 2)) return true; return false;
}
function junction(name, seed, x, z, R, want, v = gw) {
  if (skip(name)) return; const K = K0(seed, v), T = K.T, g = ground(K), rs = roadsAt(K, x, z, R).filter(r => !r.rail), road = c => 'alm'.includes(c);
  let stray = 0, notch = 0; const mouths = new Map();
  for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) {
    const X = x + i, Z = z + j, c = g(X, Z); if (c === '.') continue;
    const at = rs.map(r => { const o = off(r, X, Z); return o && o.d <= w(r) + 4 ? { r, o } : null; }).filter(Boolean).sort((a, b) => rank(b.r) - rank(a.r) || (a.r.key < b.r.key ? -1 : 1)); if (!at.length) continue;
    const G = at[0], m = G.o.m;
    if (G.r.cls !== 1 && G.o.d < w(G.r) - 1.5 && c === 'd') notch++;
    if (at.length > 1 && G.o.d < w(G.r) - 4 && c === 'l' && !own(G.r, G.o.l, m)) { stray++; if (V) console.log('  stray', X, Z, G.r.cls, G.o.l.toFixed(1)); }
    // the second row of the line where a lesser paved road comes in: by the half that comes and the half that leaves
    if (at.length > 1 && at[1].r.cls !== 1 && !at[1].r.rnd) {
      const E = (w(G.r) - 1.2) / m, u = Math.abs(G.o.u), q = at[1]; if (u < E + .8 || u >= E + 2.3 || q.o.d > w(q.r) - 4 || q.o.d < 3) continue;
      if (!q.r.closed && q.r.cls >= 3 && q.r.cls < 5 && Math.min(q.o.i + q.o.t, q.r.n - 1 - q.o.i - q.o.t) < 6) continue;   // (a highway that ends there has closed in to a street, and the street lies on it)
      const N = q.r.n - 1, P = i => { i = q.r.closed ? (i + N) % N : Math.max(0, Math.min(N, i)); const o = off(G.r, q.r.px[i], q.r.pz[i]); return G.r.rnd ? o.l : o.d; }, b = P(q.o.i - 2), f = P(q.o.i + 3);
      const sg = b > f ? 1 : -1, inn = q.o.l * sg > 0, k = q.r.key + (q.o.i > q.r.n / 2) + sg, M = mouths.get(k) || mouths.set(k, { r: q.r, in: new Map(), out: new Map() }).get(k), s = inn ? M.in : M.out, y = Math.floor(q.o.l); s.set(y, s.get(y) || c === 'l');
    }
  }
  const S = [...mouths.values()].filter(M => M.in.size > 5 && M.out.size > 5), sh = m => [...m.values()].filter(Boolean).length / m.size, two = S.filter(M => M.r.cls !== 6);
  if (V) console.log(`  ${name}: ${rs.map(r => r.cls + (r.rnd ? 'o' : '')).join(',')} stray ${stray} notch ${notch} mouths ${S.map(M => `c${M.r.cls} in ${sh(M.in).toFixed(2)} out ${sh(M.out).toFixed(2)}`).join(' ; ')}`);
  ok(stray === 0, `${name}: no line of another road inside the greater one (${stray} cells)`);
  ok(notch === 0, `${name}: no earth in the asphalt (${notch} cells)`);
  ok(two.length >= want, `${name}: ${two.length} mouths of two-way roads measured, ${want} expected`);
  for (const M of two) ok(sh(M.in) > .35 && sh(M.in) < .95 && sh(M.out) < .1, `${name}: the give-way line stands on the half that comes in (${sh(M.in).toFixed(2)} of it) and not on the other (${sh(M.out).toFixed(2)})`);
  return { K, g, rs, mouths: [...mouths.values()], sh };
}
junction('crossroads', 20261129, -3147, -8762, 48, 1);
junction('track', 20261129, -7010, -2847, 90, 0);
// a track that ends at a ring: its verge of earth ran on over the green of the island (Terr.vg stayed where the road itself was taken off)
junction('ring and track', 20261129, 4505, -2983, 60, 0, Math.max(gw, 155));
{ // a highway and the road that joins it: its median is open there, and nowhere else
  const J = junction('highway', 1548020161, 3030, -2654, 100, 1);
  if (J) { const H = J.rs.find(r => r.cls >= 3), q = J.rs.find(r => r.cls === 2); let open = 0, shut = 0, far = 0;
    for (let i = 0; i + 1 < H.n; i++) for (let k = 0; k < 4; k++) { const X = H.px[i] + (H.px[i + 1] - H.px[i]) * k / 4, Z = H.pz[i] + (H.pz[i + 1] - H.pz[i]) * k / 4; if (Math.hypot(X - 3030, Z + 2654) > 90) continue;
      const d = off(q, X, Z).d, c = J.g(X, Z); if (d < w(q) - 8) c === 'm' ? shut++ : open++; else if (d > w(q) + 40) c === 'm' || far++; }
    ok(open > 4 && !shut, `highway: the median is open to the road that crosses it (${open} places open, ${shut} shut)`); ok(!far, `highway: the median is whole away from it (${far} gaps)`); }
}
// a ramp that leaves a highway gives way over its whole width, the one that goes to it does not
{ const J = junction('ramps', 4242, 18760, 1590, 60, 0); if (J) { const s = J.mouths.filter(M => M.r.cls === 6).map(M => J.sh(new Map([...M.in, ...M.out]))).sort((a, b) => a - b); ok(s.length === 2 && s[0] === 0 && s[1] > .35, `ramps: one of the two gives way (${s.map(v => v.toFixed(2))})`); } }
for (const [name, seed, x, z, want] of [['ring', 20261129, 4505, -2983, 2], ['ring at a town', 1548020161, 2808, -2616, 3]]) {
  const J = junction(name, seed, x, z, 100, want); if (!J) continue; const isl = J.K.T._rn.lc && J.rs.find(r => r.rnd); ok(!!isl, `${name}: a ring is there`); if (!isl) continue;
  // the island: walk outwards from its middle at every angle, the first thing after the green is the line
  const { x: cx, z: cz, R } = circle(isl); let miss = 0;
  for (let a = 0; a < 180; a++) { let hit = 0; for (let d = R - 10; d < R - 5; d += .2)   // (the island is 8 cells inside the middle of the lane)
      if (J.g(cx + Math.cos(a / 90 * Math.PI) * d, cz + Math.sin(a / 90 * Math.PI) * d) === 'l') hit = 1; if (!hit) miss++; }
  ok(miss <= 4, `${name}: the line round the island is whole (${miss} of 180 directions without it)`);
}
// a level crossing: a line across the half that comes, on both sides of the rails, and none on the other half
if (!skip('rails')) {
  const K = K0(20261129), g = ground(K), rs = roadsAt(K, -7535, -4458, 60), rail = rs.find(r => r.rail), r = rs.find(q => !q.rail && q.cls > 1), S = {};
  for (let j = -60; j <= 60; j++) for (let i = -60; i <= 60; i++) { const X = -7535 + i, Z = -4458 + j, a = off(rail, X, Z), o = off(r, X, Z), wd = rail.wd ? rail.wd[a.i] : rail.w; if (o.d > w(r) - 5 || o.d < 4 || a.d < wd + 6 || a.d > wd + 14) continue;
    const e = off(rail, X + o.dx, Z + o.dz).d < a.d ? 1 : -1, k = (a.l > 0 ? 'A' : 'B') + (o.l * e > 0 ? 'in' : 'out'), s = S[k] || (S[k] = new Map()), b = Math.floor(o.l); s.set(b, s.get(b) || g(X, Z) === 'l'); }
  for (const k of ['A', 'B']) { const sh = m => m ? [...m.values()].filter(Boolean).length / m.size : -1; ok(sh(S[k + 'in']) > .9 && sh(S[k + 'out']) === 0, `rails: a stop line on the half that comes, side ${k} (${sh(S[k + 'in']).toFixed(2)}, the other half ${sh(S[k + 'out']).toFixed(2)})`); }
}
// a highway that ends at a town: the edge lines come to the width of a street, none on the round end
if (!skip('gate')) for (const [x, z] of [[579, -9193], [-8224, -8647]]) {
  const K = K0(20261129), g = ground(K), at = `gate ${x},${z}`, end = r => Math.min(Math.hypot(r.px[0] - x, r.pz[0] - z), Math.hypot(r.px[r.n - 1] - x, r.pz[r.n - 1] - z));
  const all = roadsAt(K, x, z, 90).filter(r => !r.rail && r.cls > 1 && r.cls < 5), r = all.filter(r => end(r) < 90).sort((a, b) => end(a) - end(b))[0]; ok(!!r, `${at}: a road ends there`); if (!r) continue;
  const N = r.n - 1, ST = W.RD_STEP, e = Math.hypot(r.px[0] - x, r.pz[0] - z) < Math.hypot(r.px[N] - x, r.pz[N] - z) ? 0 : 1, cx = Math.round(r.px[e * N]), cz = Math.round(r.pz[e * N]); let wide = 0, round = 0, row = 0;
  for (let j = -110; j <= 110; j++) for (let i = -110; i <= 110; i++) {
    const o = off(r, cx + i, cz + j); if (!o || o.d > w(r) || g(cx + i, cz + j) !== 'l' || all.some(q => q !== r && off(q, cx + i, cz + j).d < w(q) + 4)) continue;
    const s = (o.i + o.t) * ST, d = e ? N * ST - s : s; if (d <= 0) { if (o.d > 17) round++; } else if (d < 4 && o.d > 21) wide++;
    if (d > 70 && o.d > w(r) - 4) row++;
  }
  ok(round < 10, `${at}: no line on the round end of the road (${round} cells, a dash or two of the street that begins there may be among them)`); ok(!wide, `${at}: the edge lines have closed in at the gate (${wide} cells further out than a street)`); ok(row > 20, `${at}: and stand at the edge further back (${row} cells)`);
}
if (cur) forget(cur); cur = null;

// ---- the lines do not depend on who made the roads ----
// A thread makes some cells of the net itself and is handed the others by another thread (Roads.pack, Roads.take): one road is then two objects
// with one key, and a road of a junction may be no more than its key. A law that compared objects lost the give-way line of a ring on one side of
// the border of two cells (seed 20261129 at 2113, 1633): the land of the page and of its workers differed by 85 cells of paint.
if (!skip('threads')) {
  const R = W.Roads, sp = { spec: { site: ['town'], gw: last } }, at = []; for (let i = -6; i < 6; i++) for (let j = -6; j < 6; j++) at.push([(2113 >> 4) + i, (1633 >> 4) + j]);
  const land = K => at.map(([x, z]) => K.L.gen(x, z).ch.map(a => typeof a === 'number' ? [JSON.stringify(K.L.pal[a])] : Array.from(a, v => JSON.stringify(K.L.pal[v]))));
  const A = world(W, 20261129, sp), a = land(A), packs = [...A.T._rn.cells.values()].map(c => [c.gx, c.gz, structuredClone(R.pack(A.T, c))]);
  for (const side of [0, 1]) {
    const B = world(W, 20261129, sp); if (!B.T._rn) R.init(B.T); for (const [x, z, c] of packs) if ((x + z & 1) === side) R.take(B.T, x, z, structuredClone(c));
    const b = land(B); let diff = 0; a.forEach((ch, k) => ch.forEach((p, cy) => { const q = b[k][cy]; for (let i = 0; i < 4096; i++) if (p[p.length > 1 ? i : 0] !== q[q.length > 1 ? i : 0]) diff++; }));
    ok(packs.length > 4 && !diff, `threads: a ring is the same with every second cell of the net from another thread (${diff} cells differ, ${packs.length} cells of the net)`); forget(B);
  }
}

// ---- 2. the streets of a plan ----
const ROAD = 1, LINE = 2, S = 260, STR = (id, c, more = {}) => Object.assign({ id, c, n: 1, lw: 11, cl: 0, pk: 0, w: 14, mk: 2, ow: 0 }, more);
// streets given by their points → the plan with its lines: { m, lines }
function plan(streets, law = true, zeb = null) {
  const m = new Uint8Array(S * S), own = new Uint16Array(S * S), segs = [];
  for (const { p, pts } of streets) for (let k = 0; k + 1 < pts.length; k++) { const [ax, az] = pts[k], [bx, bz] = pts[k + 1], len = Math.hypot(bx - ax, bz - az); segs.push([ax, az, bx, bz, p.w, 0, len, p]);
    for (let z = 0; z < S; z++) for (let x = 0; x < S; x++) { const t = Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / len / len)); 
      if (Math.hypot(x - ax - (bx - ax) * t, z - az - (bz - az) * t) > p.w) continue; const q = z * S + x; m[q] = ROAD; own[q] = !own[q] || own[q] === p.id ? p.id : 65535; } }
  // (the pieces of a plan come mixed: the order of the list says nothing)
  segs.sort((a, b) => (a[0] * 7 + a[1] * 13) % 11 - (b[0] * 7 + b[1] * 13) % 11); const o = { segs, m, S, own, ROAD, LINE, zeb, ox: 0, oz: 0 }; W.Street.paint(o); return { m, own, lines: law ? W.Joints.meet(o) : [] };
}
const who = P => P.lines.map(l => l.p.id).sort().join(','), H = (id, c, z = 130, more) => ({ p: STR(id, c, more), pts: [[10, z], [130, z], [250, z]] }), Vv = (id, c, z0, z1, more) => ({ p: STR(id, c, more), pts: [[130, z0], [130, (z0 + z1) / 2], [130, z1]] });
if (!skip('streets')) {
  let P = plan([H(1, 2), Vv(2, 2, 10, 250)]); ok(who(P) === '1,1' || who(P) === '2,2', `streets: at a crossing of two equal streets one of them gives way, from both sides (${who(P)})`);
  P = plan([H(1, 2), Vv(2, 1, 10, 250)]); ok(who(P) === '1,1', `streets: the lesser class gives way (${who(P)})`);
  P = plan([H(1, 2), Vv(2, 1, 10, 130)]); ok(who(P) === '2', `streets: the street that ends gives way, be it the greater class (${who(P)})`);
  { const l = P.lines[0]; ok(l && Math.abs(l.x - 130) < 1 && l.z < 130 - 14 && l.z > 130 - 26 && l.uz > .99, 'streets: its line lies just before the other street, across the way there');
    const at = (x, z) => P.m[z * S + x], z = Math.round(l.z), cnt = (a, b, zz) => { let k = 0; for (let x = a; x <= b; x++) if (at(x, zz) === LINE) k++; return k; };
    ok(cnt(118, 128, z) >= 5 && cnt(132, 142, z) === 0, `streets: on the right-hand half only (${cnt(118, 128, z)} and ${cnt(132, 142, z)} cells)`);
    let sol = 0; for (let k = 5; k < 35; k++) if (at(130, z - k) === LINE) sol++; ok(sol === 30, `streets: the centre line before it is solid (${sol} of 30)`);
    let past = 0; for (let k = 1; k < 20; k++) if (at(130, z + k) === LINE) past++; ok(!past, `streets: and does not go past it (${past})`); }
  P = plan([{ p: STR(1, 2), pts: [[10, 130], [130, 130]] }, { p: STR(2, 2), pts: [[130, 130], [220, 60]] }]); ok(who(P) === '', `streets: two streets that continue one another are a bend, nobody gives way (${who(P)})`);
  { const pts = []; for (let a = 0; a <= 24; a++) pts.push([130 + Math.cos(a / 12 * Math.PI) * 60, 130 + Math.sin(a / 12 * Math.PI) * 60]);
    P = plan([{ p: STR(1, 2), pts }, { p: STR(2, 1), pts: [[190, 130], [250, 130]] }, { p: STR(3, 2), pts: [[130, 70], [130, 10]] }]); ok(who(P) === '2,3', `streets: a ring gives way to nobody, wherever its own list of points starts (${who(P)})`); }
  P = plan([H(1, 1), { p: STR(2, 2, { ow: 1 }), pts: [[130, 130], [130, 10]] }]); ok(who(P) === '', `streets: a one-way street that leaves the junction has no line (${who(P)})`);
  P = plan([H(1, 1), { p: STR(2, 2, { ow: 1 }), pts: [[130, 10], [130, 130]] }]); ok(who(P) === '2', `streets: and one that comes to it has (${who(P)})`);
  P = plan([H(1, 1), Vv(2, 2, 10, 130, { mk: 1 })]); ok(who(P) === '', `streets: a lane without markings gets none (${who(P)})`);
  P = plan([H(1, 1), Vv(2, 2, 10, 130)], true, [[130, 108, 0, 1, 14]]); ok(P.lines[0] && P.lines[0].z <= 102, `streets: the line stands behind a zebra (at ${P.lines[0] && P.lines[0].z}, the zebra at 108)`);
  P = plan([H(1, 1), Vv(2, 2, 10, 124), { p: STR(3, 2), pts: [[146, 124], [146, 250]] }]); ok(who(P) === '2,3', `streets: two joints with no room for a car between them are one (${who(P)})`);
  P = plan([H(1, 1), H(2, 1, 172), Vv(3, 2, 130, 250), { p: STR(4, 2), pts: [[130, 151], [10, 151]] }, { p: STR(5, 2), pts: [[160, 130], [160, 172]] }]); ok(!P.lines.some(l => l.x > 100 && l.z > 130 && l.z < 172), `streets: no line inside a knot of joints (${P.lines.map(l => [l.p.id, l.x, l.z].join(' '))})`);
  { const a = plan([H(1, 2), Vv(2, 1, 10, 250)]), b = plan([Vv(2, 1, 10, 250), H(1, 2)]); ok(Buffer.compare(Buffer.from(a.m), Buffer.from(b.m)) === 0, 'streets: the same plan whatever the order of its streets'); }
}
console.log(bad ? `✗ ${bad} of ${n} checks failed` : `✓ roads and streets are marked where they meet (${n} checks)`); process.exit(bad ? 1 : 0);
