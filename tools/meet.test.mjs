// A meeting of two makers is settled by needs and forms (src/game/33_meet.js): node tools/meet.test.mjs
//   PART=law|world|order (default all) · SEEDS=n worlds (default 6) · V=1 lists every place
// The rule (docs/ARCHITECTURE.md, World generator: "A meeting is settled by needs and forms"): where the land meets a place neither
// wins by the order of drawing or by a zone of its own. Each states its needs, each has forms, the meeting takes the pair of forms
// that leaves every need whole and asks the least of the side that gives most.
//   law    — Meet.settle on a thousand drawn meetings: the pair it takes leaves the needs whole; no pair asks less of the side that
//            gives most, nor less of both together; none is returned only where none exists; the answer is the same whichever side is
//            named first; and it is not domination: where each side's first form fits only the other's last, the middle pair is taken;
//            the table of needs knows every kind of ground, a footway is kept clear lower than a carriageway, a tree is cut to its room;
//   world  — the towns of SEEDS worlds at the version of now: every tree and bush of the land on the ground of a place leaves every
//            need of the place whole (ground that takes it, off every way by what the way needs, out of every way out of a door, its
//            crown within its room to the walls, apart from other trunks); the land does come in (trees, undergrowth and ground cover
//            on levelled ground that had none); the trees that found no form are a small share (UNMET, a ceiling that only falls);
//            a plan made twice is the same; and a world of the version before the law has none of it.
import { game, world, forget } from './critics/lib.mjs';
import { seeds } from './gen/lib.mjs';
import { GW } from './genv.mjs';
const W = await game(), G = { Sp: W.Sp || W.G.Sp, SP: W.SP || W.G.SP }, Meet = W.Meet, MEET = W.MEET, SM = W.SM || W.G.SM, PART = process.env.PART || '', V = process.env.V;
const UNMET = .05;
let bad = 0; const fail = m => { bad++; if (bad <= 40) console.log('✗ ' + m); }, pass = m => console.log('✓ ' + m);
function law() {
  let r = 12345; const rnd = () => (r = (Math.imul(r, 1103515245) + 12345) >>> 0) / 4294967296;
  let none = 0, some = 0;
  for (let n = 0; n < 1000; n++) {
    const na = 1 + (rnd() * 7 | 0), nb = 1 + (rnd() * 7 | 0), p = rnd() * rnd(), M = Array.from({ length: na }, () => Array.from({ length: nb }, () => rnd() < p));
    const A = M.map((_, i) => i), B = M[0].map((_, j) => j), got = Meet.settle(A, B, (a, b) => M[a][b]), rev = Meet.settle(B, A, (b, a) => M[a][b]);
    let any = false, bw = 1e9, bs = 1e9; for (let i = 0; i < na; i++) for (let j = 0; j < nb; j++) if (M[i][j]) { any = true; const w = Math.max(i, j); if (w < bw || (w === bw && i + j < bs)) { bw = w; bs = i + j; } }
    if (!any) { none++; if (got || rev) fail(`law: a pair is returned where no pair leaves the needs whole (meeting ${n})`); continue; }
    some++;
    if (!got || !M[got[0]][got[1]]) { fail(`law: the pair taken breaks a need (meeting ${n})`); continue; }
    if (Math.max(got[0], got[1]) !== bw) fail(`law: meeting ${n} asks form ${Math.max(got[0], got[1])} of the side that gives most, form ${bw} was enough`);
    else if (got[0] + got[1] !== bs) fail(`law: meeting ${n} asks ${got[0] + got[1]} steps of both, ${bs} were enough`);
    if (!rev || Math.max(rev[0], rev[1]) !== bw || rev[0] + rev[1] !== bs) fail(`law: meeting ${n} is settled otherwise when the other side is named first`);
  }
  if (none < 20 || some < 500) fail(`law: the drawn meetings are lopsided (${some} with a pair, ${none} without)`);
  // each side's first form fits only the last of the other: neither is pushed to its last, the pair in the middle is taken
  const D = [[0, 0, 1], [0, 1, 0], [1, 0, 0]], d = Meet.settle([0, 1, 2], [0, 1, 2], (a, b) => !!D[a][b]);
  if (!d || d[0] !== 1 || d[1] !== 1) fail(`law: where each side's first form fits only the other's last, the pair taken is ${JSON.stringify(d)}, not the middle one`);
  for (const vil of [false, true]) {
    for (const k in SM) { const n = Meet.need(SM[k], vil); if (!n || n.length !== 3) fail(`law: the kind ${k} has no need in the table`); }
    const w = Meet.need(SM.WALK, vil), rd = Meet.need(SM.ROAD, vil);
    if (!(w[0] >= 12 && w[0] < rd[0])) fail(`law: a footway is kept clear to ${w[0]} cells and a carriageway to ${rd[0]}: a walker needs less than a bus`);
    if (w[2] || rd[2] || Meet.need(SM.BLD, vil)[2]) fail('law: paved or built ground takes the cover of the land');
    for (const k of [0, SM.YARD, SM.PARK]) if (!Meet.need(k, vil)[2] || Meet.need(k, vil)[0]) fail(`law: soft ground of kind ${k} does not take the land`);
  }
  for (const sp of ['oak', 'birch', 'spruce', 'pine']) { if (!G.SP[sp]) continue;
    const H = G.SP[sp].H[1], R = G.Sp.reach(sp, H), h = Meet.fitH(sp, H, 0, R - 6);
    if (Meet.fitH(sp, H, 0, R) !== H) fail(`law: a ${sp} with room for its crown is cut`);
    if (h && (h >= H || G.Sp.reach(sp, h) > R - 6)) fail(`law: a ${sp} of ${H} cut to ${h} for a room of ${(R - 6).toFixed(1)} reaches ${G.Sp.reach(sp, h).toFixed(1)}`);
    if (h && h < H - 1 && G.Sp.reach(sp, h + 1) <= R - 6) fail(`law: a ${sp} is cut to ${h} where ${h + 1} fits its room`);
  }
  const F = Meet.forms(); if (F[0].x || F[0].z || F[0].f) fail('law: the first form of a tree is not the tree as the land grows it');
  for (let i = 1; i < F.length; i++) if (F[i].f < F[i - 1].f) fail('law: the forms of a tree are not in the order of their worth');
  if (!bad) pass(`law: ${some} meetings settled by the least asked of the side that gives most, ${none} with no pair told as such; the same from either side; needs of every kind of ground`);
}
function places(K) {
  const T = K.T, out = []; T.q = 0;
  for (let gz = -1; gz <= 1; gz++) for (let gx = -1; gx <= 1; gx++) { if (W.Settle.kmax(T, gx, gz) < 0) continue; const s = W.Settle.cell(T, gx, gz).s; if (s) out.push(s); }
  return out;
}
function worlds() {
  const N = +process.env.SEEDS || 6, SITES = [['town'], ['town', 'river'], ['forest'], ['town', 'sea'], ['lake', 'forest'], ['town', 'mount']], KIND = ['village', 'town', 'city'];
  const list = seeds(N, 4711).map((s, i) => [s, SITES[i % SITES.length]]), sum = { tree: 0, shaped: 0, moved: 0, bush: 0, unmet: 0, under: 0 }; let np = 0, cov = 0, cov0 = 0, flat = 0;
  for (const [seed, site] of list) {
    const K = world(W, seed, { spec: { site, gw: GW } }), T = K.T, L = K.L;
    for (const s of places(K)) {
      const P = W.Settle.plan(L, s), S = P.S, m = P.m, ox = P.ox, oz = P.oz, id = `seed ${seed} ${JSON.stringify(site)} ${KIND[s.kind]} ${s.name}`, vil = s.kind === 0; np++;
      if (!P.meet) { fail(`${id}: the plan has no record of its meeting with the land`); continue; }
      for (const k in sum) sum[k] += P.meet[k];
      if (V) console.log(`  ${id} at ${s.x},${s.z}: ${JSON.stringify(P.meet)}, ${P.trees.length} trees`);
      const at = (x, z) => { const lx = x - ox, lz = z - oz; return lx < 0 || lz < 0 || lx >= S || lz >= S ? -1 : m[lz * S + lx]; };
      const doors = []; for (const o of P.bld) if (!o.out) for (const v of o.vols) if (v.door >= 0 && !v.lo) doors.push(W.Settle.doorRect(v));
      const inDoor = (x, z, p) => doors.some(r => x >= r[0] - p && x <= r[2] + p && z >= r[1] - p && z <= r[3] + p);
      const wild = P.trees.filter(t => t.wild);
      if (wild.length !== P.meet.tree) fail(`${id}: ${wild.length} trees of the land in the plan, its record tells ${P.meet.tree}`);
      for (const t of wild) {
        const w = `${id}: the ${t.sp || 'palm'} of the land at ${t.x},${t.z}`, v = at(t.x, t.z);
        if (v < 0 || !Meet.need(v, vil)[2]) { fail(`${w} stands on ground that does not take it (kind ${v})`); continue; }
        if (inDoor(t.x, t.z, 2)) fail(`${w} stands in the way out of a door`);
        const R = Math.min(60, Math.ceil(t.rr)); let room = 1e9;
        for (let dz = -R; dz <= R; dz++) for (let dx = -R; dx <= R; dx++) { const q = at(t.x + dx, t.z + dz); if (q < 0) continue; const d = Math.hypot(dx, dz), n = Meet.need(q, vil);
          if (n[1] && d < n[1] && Math.abs(dx) <= 4 && Math.abs(dz) <= 4) fail(`${w} stands ${d.toFixed(1)} cells from ground of kind ${q} that keeps a trunk ${n[1]} off`);
          if (q === SM.BLD && d < room) room = d; }
        if (t.sp && G.Sp.reach(t.sp, t.H, t.st ? G.Sp.he(t.sp, t.H, t.seed) : 0) > room * 1.2 + 2) fail(`${w} (${t.H} cells high) reaches ${G.Sp.reach(t.sp, t.H).toFixed(0)} cells with a wall ${room.toFixed(1)} away`);
        if (t.H < MEET.minH) fail(`${w} is ${t.H} cells high: less than the least tree`);
        for (const o of P.trees) if (o !== t && Math.abs(o.x - t.x) <= 2 && Math.abs(o.z - t.z) <= 2) fail(`${w} stands in the trunk of the tree at ${o.x},${o.z}`);
      }
      for (const u of P.und || []) {
        const w = `${id}: the ${u.kind} of the land at ${u.x},${u.z}`, v = at(u.x, u.z);
        if (v < 0 || !Meet.need(v, vil)[2]) { fail(`${w} stands on ground that does not take it (kind ${v})`); continue; }
        if (u.kind === 'log' || u.kind === 'stump') fail(`${w}: the untended wood on the ground of a place`);
        if (inDoor(u.x, u.z, 2)) fail(`${w} stands in the way out of a door`);
        for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) { const q = at(u.x + dx, u.z + dz); if (q >= 0 && Meet.need(q, vil)[0]) fail(`${w} stands at a way (kind ${q})`); }
      }
      // twice the same
      const sig = P => JSON.stringify([P.trees.map(t => [t.x, t.z, t.y, t.H, t.sp || '', t.wild || 0]), (P.und || []).map(u => [u.x, u.z, u.y, u.kind]), P.meet]), a = sig(P);
      s.plan = null; const b = sig(W.Settle.plan(L, s)); if (a !== b) fail(`${id}: the plan made twice differs in its trees and undergrowth`);
    }
    // the cover of the land on levelled ground of kind 0 of the first town: plant cells right over the ground, now and before the law
    const s0 = places(K).find(s => s.kind);
    if (s0) for (const gw of [GW, W.MEET_GW - 1]) {   // (the version before the law, whatever the versions since)
      const K2 = gw === GW ? K : world(W, seed, { spec: { site, gw } }), s = gw === GW ? s0 : places(K2).find(q => q.gx === s0.gx && q.gz === s0.gz); if (!s) continue;
      const P = W.Settle.plan(K2.L, s), T2 = K2.T; let n = 0, f = 0; T2.q = 0;
      for (let z = s.z - 120; z <= s.z + 120 && f < 1500; z += 3) for (let x = s.x - 120; x <= s.x + 120; x += 3) { const lx = x - P.ox, lz = z - P.oz; if (lx < 0 || lz < 0 || lx >= P.S || lz >= P.S || P.m[lz * P.S + lx]) continue;
        T2.at(x, z); if (!(T2.flat > .999)) continue; f++; const id0 = K2.L.get(x, s.y, z); if (id0 && K2.L.plant[id0]) n++; }
      if (gw === GW) { cov += n; flat += f; } else { cov0 += n; if (P.meet || P.und) fail(`seed ${seed}: a world of version ${gw}, before the law, has the land on the ground of its place`); }
      if (gw !== GW) forget(K2);
    }
    forget(K);
  }
  const met = sum.tree + sum.bush + sum.unmet;
  console.log(`  ${np} places of ${list.length} worlds: ${sum.tree} trees of the land (${sum.moved} a step aside, ${sum.shaped} with the crown within its room), ${sum.bush} as a bush, ${sum.unmet} with no form (${(sum.unmet / Math.max(1, met) * 100).toFixed(1)} %), ${sum.under} of the undergrowth; plant cells on ${flat} levelled cells of open ground: ${cov} (before the law ${cov0})`);
  if (np < 6) fail(`only ${np} places in these worlds: the test has lost its places`);
  if (sum.tree < np) fail(`${sum.tree} trees of the land on the ground of ${np} places: the land does not come in`);
  if (sum.under < 3 * np) fail(`${sum.under} of the undergrowth on the ground of ${np} places: the land does not come in`);
  if (sum.unmet > UNMET * met) fail(`${sum.unmet} of ${met} trees of the land found no form: over ${UNMET * 100} %`);
  if (flat >= 200 && cov * 50 < flat) fail(`${cov} plant cells on ${flat} levelled cells of open ground: the cover of the land does not come in`);
  if (cov <= cov0) fail(`the levelled open ground holds ${cov} plant cells, ${cov0} before the law: nothing came`);
  if (!bad) pass(`world: every tree and bush of the land leaves the needs of its place whole in ${np} places`);
}
// A giant stands by its own point. Its checks ask other points (the caves, the ways), which leaves the point state of the land on
// another place; what it reads after them must be what it kept from its own point, or the giant depends on what was asked before
// it (found with a far tile of a canyon world: 7 giants when the tile was made first, 6 when the caves were asked first).
async function order() {
  const { game: game2 } = await import('./gen/load.mjs'), { house, land } = await import('./gen/lib.mjs');
  const spec = { seed: 20261129, site: ['town'], relief: ['canyon'] }, st = 16, sz = 32 * st, X0 = -4 * sz, Z0 = -14 * sz;
  const mk = async () => { const w = await game2(); return land(w, spec, house(w, spec)).L; };
  const list = T => T.giants(X0 - 40, Z0 - 40, X0 + sz + 40, Z0 + sz + 40, []).map(g => [g.x, g.z, g.H].join()).sort().join(' ');
  const A = await mk(); { const T = A.T, q0 = T.q; T.q = 0; for (let z = Z0 - 600; z <= Z0 + sz + 600; z += 100) for (let x = X0 - 600; x <= X0 + sz + 600; x += 100) T.caves(x, z, x + 99, z + 99, []); T.q = q0; }
  const B = await mk(); B.lodData(-4, -14, sz, st, st >> 1, 0);
  const a = list(A.T), b = list(B.T);
  if (a !== b) fail(`order: the giants of one ground differ by what was asked before them: ${a.split(' ').length} after the caves, ${b.split(' ').length} after a far tile`);
  else pass(`order: ${a ? a.split(' ').length : 0} giants of one ground, the same after the caves and after a far tile`);
}
if (!PART || PART === 'law') law();
if (!PART || PART === 'world') worlds();
if (!PART || PART === 'order') await order();
console.log(bad ? `\n${bad} FAILED` : '\nall passed'); process.exit(bad ? 1 : 0);
