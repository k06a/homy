// No two aircraft share ground (src/game/38_airslot.js Air.slot, 38_air.js Air.way / AIR_APART_GW, 30_outline.js), without a
// browser: node tools/airground.test.mjs [seeds] [hours]
// An aircraft of a route follows the clock (Air.when), and every route had its start from its own hash: on one field the aircraft
// of four routes taxied through each other, met nose to nose on the one taxiway and on the runway, and landed over one that was
// lining up (measured before: 138 pairs of 38 aircraft in two hours of one world). Now the timetable of an airport is made as one.
// For the airports and seaplane docks of a few worlds, on the field as it is laid now and as it was laid before AIR_APART_GW:
//   - over hours of the clock, a quarter of a second apart, no two aircraft overlap on the ground: asked by another way than the
//     game's own, with the columns of the models themselves (every row of the model a strip) and no margin; the aircraft at the
//     stands and the pilots' own by the hangar count;
//   - the runway holds one aircraft at a time (on its pavement, or low over it);
//   - every aircraft of a field takes off and lands the same way along the runway (nobody meets anybody nose to nose);
//   - the round trips are whole numbers of one period, nobody is at a gate for less than the boarding takes, a route is the same
//     fact whichever end and whichever order it is asked in, and a piece at a time (Air.step) as at once;
//   - what a route waits for is near: its place is found from the routes of a few airports, never from the whole world;
//   - nobody is cut out for it: a floor on the routes that fly, and on the airports.
// And the outlines of the kinds (AIR_K.box) hold every column of their models, and the question of two outlines (Outline.hit)
// is asked of known pairs.
import { game } from './gen/load.mjs';
let W = await game(); const GW = W.GENV.gw, SEEDS = (process.argv[2] || '20261139,7,8,11,16').split(',').map(Number), HRS = +(process.argv[3] || 1), RR = 2, H = .25;
let bad = 0; const say = t => { bad++; if (bad < 40) console.log('✗ ' + t); };
const AIR_K = W.AIR_K, O = W.Outline;

// ---- the models: their columns row by row, and the outlines the game plans with ----
const ROWS = {};
{
  const Lib = W.Lib || W.G.Lib;
  for (const [ty, id] of [['jet', 'plane'], ['prop', 'plane_prop'], ['sea', 'plane_sea']]) {
    const it = Lib.need ? Lib.need(id) : Lib.byId[id], m = it.model, rows = [];
    for (let k = 0; k < m.cd; k++) { let i0 = -1, i1 = -1; for (let i = 0; i < m.cw; i++) if (m.hmap[k * m.cw + i]) { if (i0 < 0) i0 = i; i1 = i; } if (i0 >= 0) rows.push([k - m.cd / 2, k + 1 - m.cd / 2, Math.max(m.cw / 2 - i0, i1 + 1 - m.cw / 2)]); }
    // rows of one width joined: the strips of the true outline
    const S = []; for (const r of rows) { const l = S[S.length - 1]; if (l && l[2] === r[2] && l[1] === r[0]) l[1] = r[1]; else S.push(r.slice()); }
    ROWS[ty] = S; const B = AIR_K[ty].box; let area = 0, mine = 0;
    for (const r of rows) { area += 2 * r[2]; if (!B.some(b => b[0] <= r[0] && b[1] >= r[1] && b[2] >= r[2])) say(`${ty}: the row ${r[0]} of the model, ${r[2]} cells to a side, is outside the outline AIR_K.${ty}.box`); }
    for (let a = -m.cd / 2; a < m.cd / 2; a++) { let w = 0; for (const b of B) if (b[0] <= a && b[1] >= a + 1) w = Math.max(w, b[2]); mine += 2 * w; }
    if (mine > area * 1.35) say(`${ty}: the outline covers ${mine} cells, the model ${area}: it is no outline any more`);
  }
}
// ---- the question of two outlines ----
{
  const J = AIR_K.jet.box, hit = (dx, dz, yb, gap) => O.hit(J, 0, 0, 0, J, dx, dz, yb, gap);
  if (!hit(0, 0, 0, 0)) say('hit: two jets on one spot do not overlap');
  if (hit(141, 0, 0, 0)) say('hit: two jets wing tip to wing tip, a cell apart, overlap');
  if (!hit(139, 0, 0, 0)) say('hit: two jets wing tip to wing tip, a cell into each other, do not overlap');
  if (!hit(141, 0, 0, 5)) say('hit: two jets a cell apart are not nearer than 5');
  if (hit(146, 0, 0, 5)) say('hit: two jets 6 cells apart are nearer than 5');
  if (hit(60, -110, 0, 0)) say('hit: the wing of a jet over the ground beside the tail of another (no fuselage, no tailplane there) overlaps: the outline is one box');
  if (!hit(0, -140, Math.PI / 2, 0)) say('hit: a jet across the tail of another does not overlap');
  // against the corners of the rectangles, on many poses
  const rect = (x, z, y, b) => { const s = Math.sin(y), k = Math.cos(y); return [[b[1], b[2]], [b[1], -b[2]], [b[0], -b[2]], [b[0], b[2]]].map(([a, c]) => [x + s * a + k * c, z + k * a - s * c]); };
  let dif = 0; const rnd = W.hash2, P = AIR_K.prop.box;
  for (let i = 0; i < 3000; i++) { const dx = (rnd(i, 1, 7) - .5) * 400, dz = (rnd(i, 2, 7) - .5) * 400, ya = rnd(i, 3, 7) * 6.28, yb = rnd(i, 4, 7) * 6.28; let o = false; for (const a of J) for (const b of P) if (over(rect(0, 0, ya, a), rect(dx, dz, yb, b))) o = true; if (o !== O.hit(J, 0, 0, ya, P, dx, dz, yb, 0)) dif++; }
  if (dif) say(`hit: ${dif} of 3000 pairs of outlines answered otherwise than their corners say`);
}
// two convex quadrilaterals overlap: the separating axes of both
function over(A, B) { for (const Q of [A, B]) for (let i = 0; i < 4; i++) { const nx = Q[(i + 1) % 4][1] - Q[i][1], nz = -(Q[(i + 1) % 4][0] - Q[i][0]); let a0 = 1e9, a1 = -1e9, b0 = 1e9, b1 = -1e9; for (const p of A) { const d = p[0] * nx + p[1] * nz; a0 = Math.min(a0, d); a1 = Math.max(a1, d); } for (const p of B) { const d = p[0] * nx + p[1] * nz; b0 = Math.min(b0, d); b1 = Math.max(b1, d); } if (a1 < b0 || b1 < a0) return false; } return true; }
// the strips of a model at a pose, and two aircraft overlap (the box round each first)
const strips = (ty, x, z, y) => { const s = Math.sin(y), k = Math.cos(y); return ROWS[ty].map(b => [[b[1], b[2]], [b[1], -b[2]], [b[0], -b[2]], [b[0], b[2]]].map(([a, c]) => [x + s * a + k * c, z + k * a - s * c])); };
const REACH = {}; for (const ty in ROWS) REACH[ty] = Math.max(...ROWS[ty].map(b => Math.hypot(Math.max(Math.abs(b[0]), Math.abs(b[1])), b[2])));
const touch = (a, b) => { if (Math.hypot(a.x - b.x, a.z - b.z) > REACH[a.ty] + REACH[b.ty]) return false; const A = strips(a.ty, a.x, a.z, a.yaw), B = strips(b.ty, b.x, b.z, b.yaw); for (const p of A) for (const q of B) if (over(p, q)) return true; return false; };

const fields = (Air, T) => { const L = []; for (let rz = -RR; rz < RR; rz++) for (let rx = -RR; rx < RR; rx++) { const A = Air.site(T, rx, rz); if (A) L.push(A); const D = Air.dok(T) && Air.dsite(T, rx, rz); if (D) L.push(D); } return L; };
const fact = R => R ? [R.A.key, R.B.key, R.k, R.P, R.ph, R.g, R.ty].join(' ') : 'none';
let nAir = 0, nRt = 0, nPl = 0, far = 0; const sum = {};
for (const gw of [GW, W.AIR_APART_GW - 1]) {
  const old = gw < W.AIR_APART_GW, S = sum[gw] = { air: 0, raw: 0, fly: 0, g: 0, moved: 0 };
  for (const seed of SEEDS) {
    const Air = W.Air, T = new W.Terr(seed, 120, 124, { site: ['town'], gw }), tag = `gw ${gw} seed ${seed}`, t0 = performance.now(), L = fields(Air, T), RS = new Map();
    S.air += L.length; const RAW = new Set();
    // what one route waits for: the facts of how many routes, the first one asked in a fresh world
    { const raw = Air.raw; let n = 0; Air.raw = function (T2, A, k) { const f = !(A.rw && A.rw[k] !== undefined); const R = raw.call(this, T2, A, k); if (f && R) n++; return R; };
      for (const A of L) for (let k = 0; k < 2; k++) { const n0 = n; Air.route(T, A, k); far = Math.max(far, n - n0); } Air.raw = raw; }
    for (const A of L) for (let k = 0; k < 4; k++) {
      const Ow = k < 2 ? A : Air.nb(T, A, k), R0 = Ow ? Air.raw(T, Ow, k % 2) : null, R = Air.route(T, A, k); if (R0) RAW.add(R0); if (!R) continue; RS.set(R.id + (R.A.dock ? 'd' : ''), R);
      const B = R.A === A ? R.B : R.A, Rb = Air.route(T, B, (k + 2) % 4); if (Rb !== R) say(`${tag} ${A.name} → ${B.name}: its two ends tell different routes`);
    }
    S.raw += RAW.size;
    for (const R of RS.values()) {
      S.fly++; if (R.g) S.g++;
      if (Math.abs(R.P / W.AIR_P0 - Math.round(R.P / W.AIR_P0)) > 1e-9) say(`${tag} ${R.A.name} → ${R.B.name}: its round trip of ${R.P} s is no whole number of ${W.AIR_P0} s`);
      if (Math.abs(R.ab.dur + R.ba.dur + 2 * R.G - R.P) > 1e-6) say(`${tag} ${R.A.name} → ${R.B.name}: the flights and the gates do not add up to its round trip`);
      if (R.G - Math.abs(R.g) < W.AIR_GATE - 1e-6) say(`${tag} ${R.A.name} → ${R.B.name}: at a gate for ${(R.G - Math.abs(R.g)).toFixed(0)} s, less than the boarding of ${W.AIR_GATE} s`);
      // the runway in use: every flight leaves a field and comes to it the one way
      for (const [p, X, k] of [[R.ab, R.A, Math.round(R.ab.tOff / H) - 4], [R.ba, R.B, Math.round(R.ba.tOff / H) - 4], [R.ab, R.B, Math.round(R.ab.tTd / H) + 4], [R.ba, R.A, Math.round(R.ba.tTd / H) + 4]]) {
        const du = (p.x[k + 1] - p.x[k]) * X.dx + (p.z[k + 1] - p.z[k]) * X.dz, w = Air.way(T, X); if (du * w <= 0) say(`${tag} ${R.A.name} → ${R.B.name}: on the runway of ${X.name} against the way of the field`);
      }
    }
    // the same facts in a fresh copy of the game asked the other way round, and a piece at a time
    {
      const W2 = await game(), T2 = new W2.Terr(seed, 120, 124, { site: ['town'], gw }), L2 = fields(W2.Air, T2).reverse(); let steps = 0, most = 0;
      for (let j = 0; j < L2.length; j++) for (let k = 3; k >= 0; k--) {
        const A = L2[j]; let R;
        if (j % 2) { let n = 0; while (!W2.Air.step(T2, A, k)) { const t1 = performance.now(); n++; if (n > 4000) { say(`${tag} ${A.name}: a route is not known after 4000 pieces`); break; } most = Math.max(most, performance.now() - t1); } steps = Math.max(steps, n); R = W2.Air.route(T2, A, k); }
        else R = W2.Air.route(T2, A, k);
        const A1 = L.find(q => q.key === A.key), R1 = Air.route(T, A1, k); if (fact(R) !== fact(R1)) say(`${tag} ${A.name} direction ${k}: asked the other way round it is another route: ${fact(R)} and ${fact(R1)}`);
      }
      S.steps = Math.max(S.steps || 0, steps);
      // the places a worker tells (Air.places) are those of the chain, and a page that is told makes only the flights it shows
      const W3 = await game(), T3 = new W3.Terr(seed, 120, 124, { site: ['town'], gw }), L3 = fields(W3.Air, T3), A3 = L3.find(q => !q.dock && [0, 1].some(k => Air.route(T, L.find(a => a.key === q.key), k)));
      if (A3) {
        const A1 = L.find(q => q.key === A3.key), pl = Air.places(T, A3.rx, A3.rz); W3.Air.take(T3, A3.rx, A3.rz, JSON.parse(JSON.stringify(pl)));
        const raw = W3.Air.raw; let n = 0; W3.Air.raw = function (t, a, k) { const f = !(a.rw && a.rw[k] !== undefined); const R = raw.call(this, t, a, k); if (f && R) n++; return R; };
        for (let k = 0; k < 2; k++) { const R = W3.Air.route(T3, A3, k), R1 = Air.route(T, A1, k); if (fact(R) !== fact(R1)) say(`${tag} ${A3.name} direction ${k}: told its place it is another route: ${fact(R)} and ${fact(R1)}`); }
        if (n > 2) say(`${tag} ${A3.name}: told the places of its two routes, the page still made the flights of ${n} routes`);
        W3.Air.raw = raw;
      }
    }
    // the clock: every aircraft of every route, and those that stand
    const pl = []; for (const R of RS.values()) for (let i = 0; i < 2; i++) pl.push({ R, i, ty: R.ty, x: 0, z: 0, yaw: 0, at: null, st: 0, rw: 0 });
    nRt += RS.size; nPl += pl.length; nAir += L.length;
    const still = []; for (const A of L) if (!A.dock) { const [x, z] = Air.xz(A, W.AIR_PU, W.AIR_PV); still.push({ ty: 'jet', x, z, yaw: Air.yaw(A, 0, -1), at: A, st: 1, name: 'the pilots\' plane' }); }
    const seen = new Map(), o = [0, 0, 0, 0, 0, 0, 0], note = (k, t, w) => { const e = seen.get(k) || { n: 0, t, w }; e.n++; seen.set(k, e); };
    const nm = a => a.name || `${a.R.A.name} → ${a.R.B.name} #${a.i}`;
    for (let t = 0; t < HRS * 3600; t += H) {
      for (const a of pl) {
        const q = Air.when(a.R, a.i, t), k = Math.min(q.p.n - 1, Math.round(q.t / H)), X = q.gate || (q.t < q.p.tOff + 30 ? q.p.A : q.t > q.p.tTd - 30 ? q.p.B : null); a.at = null; if (!X) continue;
        Air.pose(q.p, q.t, o); const uv = Air.uv(X, o[0], o[2]), low = o[1] < X.y + 30 && Math.abs(uv[0]) <= W.AIR_RL;
        if (!q.p.gnd[k] && !low) continue; a.at = X; a.x = o[0]; a.z = o[2]; a.yaw = o[3]; a.st = q.gate ? 1 : 0; a.gnd = q.p.gnd[k];
        a.rw = (a.gnd ? Math.abs(uv[1] - X.rv) <= W.AIR_RW && Math.abs(uv[0]) <= W.AIR_RL : low) ? 1 : 0;
      }
      for (let i = 0; i < pl.length; i++) {
        const a = pl[i]; if (!a.at) continue;
        for (let j = i + 1; j < pl.length; j++) { const b = pl[j]; if (b.at !== a.at) continue;
          if (a.rw && b.rw) note(`${a.at.name}: ${nm(a)} and ${nm(b)} on the runway at once`, t, 'rw');
          if (a.gnd && b.gnd && touch(a, b)) note(`${a.at.name}: ${nm(a)} in ${nm(b)}`, t, 'in'); }
        if (a.gnd && !a.st) for (const b of still) if (b.at === a.at && touch(a, b)) note(`${a.at.name}: ${nm(a)} in ${b.name}`, t, 'in');
      }
    }
    for (const [k, e] of seen) say(`${tag} ${k}: ${(e.n * H).toFixed(0)} s, first at ${e.t} s`);
    if (process.env.V) console.log(`${tag}: ${L.length} fields, ${RS.size} routes, ${pl.length} aircraft, ${seen.size} faults, ${Math.round(performance.now() - t0)} ms`);
  }
  if (S.fly < S.raw * (old ? .8 : .97)) say(`gw ${gw}: only ${S.fly} of ${S.raw} routes found a place in the timetables`);
}
// nobody is cut out: the fields of these worlds (28 fields and docks of 5 worlds when written; 29 on the field as it was laid before)
if (process.argv.length < 3) { if (sum[GW].air < 26) say(`only ${sum[GW].air} airports and docks in these worlds (28 when written)`); }
if (far > 60) say(`one route waited for the facts of ${far} routes: its place is no longer found near it`);
console.log(`${nAir} fields, ${nRt} routes, ${nPl} aircraft over ${HRS} h; ` + Object.entries(sum).map(([g, s]) => `gw ${g}: ${s.air} fields, ${s.fly} of ${s.raw} routes fly, ${s.g} with uneven gates, ${s.steps} pieces at most`).join('; ') + `; a route waits for ${far} routes at most`);
console.log(bad ? `✗ ${bad} faults` : '✓ no two aircraft share ground');
process.exit(bad ? 1 : 0);
