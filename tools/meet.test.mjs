// A meeting of two makers is settled by needs and forms (src/game/33_meet.js): node tools/meet.test.mjs
//   PART=law|world|cast|ways|houses|order (default all) · SEEDS=n worlds (default 6) · V=1 lists every place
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
const UNMET = .05, TRUCE = .1;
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
  const list = seeds(N, 4711).map((s, i) => [s, SITES[i % SITES.length]]), sum = { tree: 0, whole: 0, truce: 0, shaped: 0, moved: 0, lifted: 0, kin: 0, bush: 0, unmet: 0, paved: 0, hard: 0, under: 0, weighed: 0 }, open = {}; let np = 0, cov = 0, cov0 = 0, flat = 0, low = 0; const own = { tree: 0, whole: 0, truce: 0, moved: 0, lifted: 0, shaped: 0, unmet: 0, kin: 0 }, openOwn = {};
  for (const [seed, site] of list) {
    const K = world(W, seed, { spec: { site, gw: GW } }), T = K.T, L = K.L;
    for (const s of places(K)) {
      const P = W.Settle.plan(L, s), S = P.S, m = P.m, ox = P.ox, oz = P.oz, id = `seed ${seed} ${JSON.stringify(site)} ${KIND[s.kind]} ${s.name}`, vil = s.kind === 0; np++;
      if (!P.meet) { fail(`${id}: the plan has no record of its meeting with the land`); continue; }
      for (const k in sum) sum[k] += P.meet[k] || 0; for (const k in P.meet.open || {}) open[k] = (open[k] || 0) + P.meet.open[k];
      if (V) console.log(`  ${id} at ${s.x},${s.z}: ${JSON.stringify(P.meet)}, ${P.trees.length} trees`);
      const at = (x, z) => { const lx = x - ox, lz = z - oz; return lx < 0 || lz < 0 || lx >= S || lz >= S ? -1 : m[lz * S + lx]; };
      const doors = []; for (const o of P.bld) if (!o.out) for (const v of o.vols) if (v.door >= 0 && !v.lo) doors.push(W.Settle.doorRect(v, L.T));
      const inDoor = (x, z, p) => doors.some(r => x >= r[0] - p && x <= r[2] + p && z >= r[1] - p && z <= r[3] + p);
      const wild = P.trees.filter(t => t.wild);
      if (wild.length !== P.meet.tree) fail(`${id}: ${wild.length} trees of the land in the plan, its record tells ${P.meet.tree}`);
      const O = P.meet.own; if (!O) fail(`${id}: the plan has no record of the meetings of the trees it plants`); else { for (const k in own) own[k] += O[k] || 0; for (const k in O.open) openOwn[k] = (openOwn[k] || 0) + O.open[k];
        const n = P.trees.filter(t => t.own).length; if (n !== O.tree || O.whole + O.truce !== O.tree) fail(`${id}: ${n} planted trees in the plan, its record tells ${O.tree} (${O.whole} whole, ${O.truce} a truce)`); }
      for (const t of P.trees) if (t.wild || t.own) {
        const pit = t.own && t.pkt, isPit = q => pit && (q === SM.WALK || q === SM.PLAZA);
        const w = `${id}: the ${t.sp || 'palm'} of the ${t.own ? 'place' : 'land'} at ${t.x},${t.z}`, v = at(t.x, t.z);
        if (v < 0 || !Meet.need(v, vil)[2] && !isPit(v)) { fail(`${w} stands on ground that does not take it (kind ${v})`); continue; }
        if (inDoor(t.x, t.z, 2)) fail(`${w} stands in the way out of a door`);
        const R = Math.min(60, Math.ceil(t.rr)); let room = 1e9;
        for (let dz = -R; dz <= R; dz++) for (let dx = -R; dx <= R; dx++) { const q = at(t.x + dx, t.z + dz); if (q < 0) continue; const d = Math.hypot(dx, dz), n = Meet.need(q, vil);
          if (n[1] && !isPit(q) && d < n[1] && Math.abs(dx) <= 4 && Math.abs(dz) <= 4) fail(`${w} stands ${d.toFixed(1)} cells from ground of kind ${q} that keeps a trunk ${n[1]} off`);
          if (q === SM.BLD && d < room) room = d; }
        const he = t.st ? t.he || G.Sp.he(t.sp, t.H, t.seed) : 0;
        if (t.sp && G.Sp.reach(t.sp, t.H, he) > room * 1.2 + 2) fail(`${w} (${t.H} cells high) reaches ${G.Sp.reach(t.sp, t.H).toFixed(0)} cells with a wall ${room.toFixed(1)} away`);
        // the headroom of every way under the crown: the crown begins over it (the crown is lifted, not cut by the way)
        if (t.sp) { const C = he || t.H, r = Math.ceil(G.Sp.cr(t)), b = t.H - C + Meet.base(t.sp, C); let short = 0;
          for (let dz = -r; dz <= r; dz += 2) for (let dx = -r; dx <= r; dx += 2) if (dx * dx + dz * dz <= r * r) { const q = at(t.x + dx, t.z + dz); if (q >= 0 && Meet.need(q, vil)[0] > b + .01) short = Math.max(short, Meet.need(q, vil)[0]); }
          if (short) { low++; fail(`${w}: its crown begins ${b.toFixed(1)} cells up over a way that needs ${short} clear`); } }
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
    if (s0) for (const gw of [GW, W.MEET_GW - 1]) {
      const K2 = gw === GW ? K : world(W, seed, { spec: { site, gw } }), s = gw === GW ? s0 : places(K2).find(q => q.gx === s0.gx && q.gz === s0.gz); if (!s) continue;
      const P = W.Settle.plan(K2.L, s), T2 = K2.T; let n = 0, f = 0; T2.q = 0;
      for (let z = s.z - 120; z <= s.z + 120 && f < 1500; z += 3) for (let x = s.x - 120; x <= s.x + 120; x += 3) { const lx = x - P.ox, lz = z - P.oz; if (lx < 0 || lz < 0 || lx >= P.S || lz >= P.S || P.m[lz * P.S + lx]) continue;
        T2.at(x, z); if (!(T2.flat > .999)) continue; f++; const id0 = K2.L.get(x, s.y, z); if (id0 && K2.L.plant[id0]) n++; }
      if (gw === GW) { cov += n; flat += f; } else { cov0 += n; if (P.meet || P.und) fail(`seed ${seed}: a world of version ${gw}, before the law, has the land on the ground of its place`); }
      if (gw !== GW) forget(K2);
    }
    forget(K);
  }
  const met = sum.tree + sum.bush + sum.unmet, soft = met - sum.paved, softOpen = sum.unmet - sum.hard;
  console.log(`  ${np} places of ${list.length} worlds: ${sum.tree} trees of the land (${sum.whole} whole, ${sum.truce} a truce; ${sum.moved} aside on their patch, ${sum.lifted} with a lifted crown, ${sum.kin} as a kin, ${sum.shaped} younger), ${sum.bush} as a bush, ${sum.unmet} open (${softOpen} of ${soft} whose own point is soft ground: ${(softOpen / Math.max(1, soft) * 100).toFixed(1)} %; ${sum.hard} of ${sum.paved} whose point is paved), ${sum.weighed} variants weighed, ${sum.under} of the undergrowth; plant cells on ${flat} levelled cells of open ground: ${cov} (before the law ${cov0})`);
  if (np < 6) fail(`only ${np} places in these worlds: the test has lost its places`);
  if (sum.tree < np) fail(`${sum.tree} trees of the land on the ground of ${np} places: the land does not come in`);
  if (sum.under < 3 * np) fail(`${sum.under} of the undergrowth on the ground of ${np} places: the land does not come in`);
  console.log('  open meetings by the interests left short: ' + (Object.entries(open).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v}`).join(', ') || 'none'));
  console.log(`  the trees the places plant: ${own.tree} (${own.whole} whole, ${own.truce} a truce; ${own.moved} aside, ${own.lifted} with a lifted crown, ${own.kin} as a kin, ${own.shaped} younger), ${own.unmet} proposals left open: ` + Object.entries(openOwn).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([k, v]) => `${k} ${v}`).join(', '));
  if (own.tree < 10 * np) fail(`${own.tree} trees planted by ${np} places: the places do not plant`);
  if (own.truce > TRUCE * own.tree) fail(`${own.truce} of ${own.tree} planted trees came in by a truce: over ${TRUCE * 100} %`);
  if (softOpen > UNMET * soft) fail(`${softOpen} of ${soft} trees of the land whose own point is soft ground stay open: over ${UNMET * 100} %`);
  if (sum.truce > TRUCE * sum.tree) fail(`${sum.truce} of ${sum.tree} trees came in by a truce (a younger tree): over ${TRUCE * 100} %, the patterns do not integrate`);
  if (sum.whole + sum.truce !== sum.tree) fail(`${sum.tree} trees, ${sum.whole} whole and ${sum.truce} a truce: the record does not add up`);
  if (flat >= 200 && cov * 50 < flat) fail(`${cov} plant cells on ${flat} levelled cells of open ground: the cover of the land does not come in`);
  if (cov <= cov0) fail(`the levelled open ground holds ${cov} plant cells, ${cov0} before the law: nothing came`);
  if (!bad) pass(`world: every tree and bush of the land leaves the needs of its place whole in ${np} places`);
}
// The search by interests. Two sides want one cell each for a different thing; a list of forms gives the cell to one of them.
// With a second variable (the height at which one of them takes its room) both are whole: the third variant is found, not listed.
function seek() {
  const whole = r => r.s.every(x => x >= 1);
  // a walker needs 14 clear over x in 0..10, a crown is 6 wide and wants to hang over x = 5 with its tree within 2 of x = 5
  const walker = v => { const over = Math.abs(v[0] - 5) < 8; return over ? Math.min(1, v[1] / 14) : 1; }, tree = v => Math.abs(v[0] - 5) <= 2 ? 1 : 1 - (Math.abs(v[0] - 5) - 2) / 10;
  const aside = { p: 'aside', i: 0, d: [8, 4, 2, 1], lo: -40, hi: 40 }, lift = { p: 'lift', i: 1, d: [8, 4, 2, 1], lo: 0, hi: 30 };
  const one = Meet.seek([5, 0], [walker, tree], [aside], 200), two = Meet.seek([5, 0], [walker, tree], [aside, lift], 200);
  if (whole(one)) fail('seek: with the stem\'s place as the only variable a walker and a tree over one way cannot both be whole, the search says they are');
  if (!whole(two) || two.v[0] !== 5 || two.v[1] < 14) fail(`seek: with the crown's height as a second variable both are whole where the tree stands; found ${JSON.stringify(two)}`);
  if (Math.min(...one.s) <= 0) fail(`seek: with no integration the search still leaves the worse off as well as it can; found ${JSON.stringify(one.s)}`);
  // leximin, the order of the interests and of the same moves do not matter, the cap holds, the start is kept when it is whole
  if (!(Meet.cmp([.5, 1], [.4, 1]) > 0 && Meet.cmp([1, .5], [.5, .9]) > 0 && Meet.cmp([.5, .9], [.9, .5]) === 0)) fail('seek: leximin compares the least satisfied first, then the next, whoever they are');
  const rev = Meet.seek([5, 0], [tree, walker], [aside, lift], 200); if (JSON.stringify(rev.v) !== JSON.stringify(two.v)) fail('seek: the order in which the interests are named changes the variant');
  const still = Meet.seek([30, 0], [walker, tree], [aside, lift], 200); if (still.n !== 1 && whole(Meet.seek([30, 0], [walker], [aside, lift], 200)) && Meet.seek([30, 0], [walker], [aside, lift], 200).n !== 1) fail('seek: a start that is whole is weighed once and kept');
  if (Meet.seek([5, 0], [walker, tree], [aside, lift], 7).n > 7) fail('seek: the cap of variants weighed does not hold');
  const R = W.RNG ? W.RNG(99) : null; let n = 0, w = 0;
  for (let k = 0; k < 300; k++) { const a = (k * 37) % 21 - 10, b = (k * 53) % 17 + 3, c = (k * 11) % 9 + 1;
    const I = [v => 1 - Math.abs(v[0] - a) / 30, v => Math.min(1, Math.abs(v[0] + v[1] - a) / c + v[1] / b)], r = Meet.seek([a, 0], I, [aside, lift], 120), r2 = Meet.seek([a, 0], I, [aside, lift], 120);
    n++; if (whole(r)) w++; if (JSON.stringify(r) !== JSON.stringify(r2)) { fail('seek: the same meeting searched twice gives two variants'); break; }
    const s0 = I.map(f => Math.max(0, Math.min(1, f([a, 0])))); if (Meet.cmp(r.s, s0) < 0) { fail('seek: the search left the interests worse off than its start'); break; } }
  if (!bad) pass(`seek: a third variant is found where a list has none; ${w} of ${n} drawn meetings end whole, none worse than its start, the same twice`);
}
// The cast: every maker of the world is described by interests the code measures, and every meeting says how it is settled.
async function cast() {
  const { MAKERS, MEETINGS } = await import('./meet.cast.mjs'), fs = await import('node:fs');
  const K = world(W, 4711, { spec: { site: ['town'] } }), T = K.T, has = f => { const [m, k] = f.split('.'); const o = m === 'Terr' ? T : W[m] || (W.G && W.G[m]); return !!o && typeof o[k] === 'function'; };
  const ENGINE = ['32_cold', '32_land', '32_land_gen', '32_land_hall', '32_land_lod', '32_land_pool', '32_land_stream', '32_lodmesh', '32_own', '32_vox', '33_ray', '33_meet', '35_light'];   // (they carry and draw what the makers made)
  const named = new Set(ENGINE); let nw = 0;
  for (const [who, m] of Object.entries(MAKERS)) {
    for (const f of m.files) named.add(f);
    for (const [k, f] of Object.entries(m.wants)) { nw++; if (!has(f)) fail(`cast: ${who} wants "${k}" measured by ${f}, which the game does not have`); }
    if (!Object.keys(m.moves).length) fail(`cast: ${who} has no move it can make: a maker that cannot move can only win or lose`);
  }
  for (const f of fs.readdirSync(new URL('../src/game/', import.meta.url))) { const m = /^(3[1-9]_\w+)\.js$/.exec(f); if (m && !named.has(m[1])) fail(`cast: ${m[1]}.js makes a part of the world and no maker of tools/meet.cast.mjs names it`); }
  const seen = new Set();
  for (const [a, b, how, by] of MEETINGS) {
    if (!MAKERS[a] || !MAKERS[b]) fail(`cast: the meeting ${a} × ${b} names a maker the cast does not have`);
    if (!['ban', 'order', 'forms', 'seek'].includes(how)) fail(`cast: ${a} × ${b} is settled by "${how}"`);
    if (!has(by)) fail(`cast: ${a} × ${b} is settled by ${by}, which the game does not have`);
    const k = [a, b].sort().join('×'); if (seen.has(k)) fail(`cast: ${a} × ${b} is told twice`); seen.add(k);
  }
  const n = h => MEETINGS.filter(m => m[2] === h).length; forget(K);
  if (!bad) pass(`cast: ${Object.keys(MAKERS).length} makers by ${nw} interests the game measures; ${MEETINGS.length} meetings: ${n('seek')} searched, ${n('forms')} by forms, ${n('order')} by order, ${n('ban')} by a ban`);
}
// A giant stands by its own point. Its checks ask other points (the caves, the ways), which leaves the point state of the land on
// another place; what it reads after them must be what it kept from its own point, or the giant depends on what was asked before
// it (found with a far tile of a canyon world: 7 giants when the tile was made first, 6 when the caves were asked first).
// ways — the trees of the open land along the ways of the worlds (Meet.road, MEET5_GW): every trunk stands off the verge; a crown that
//          hangs over a way is whole (carried over the air the way keeps, Roads.over) but for a small share left open (CUT, a ceiling
//          that only falls); the ways took no tree away; the trees are the same asked in another order; the world without the law has none of it
const CUT = +process.env.CUT || .1;
// What a law costs is told by one world made twice, with the law and without it (law = the gate of 33_meet.js it asks: five, six). A
// world of the version before the law differs from today's by every later version too: the fields took woods, the villages of a
// country hold fewer and larger houses, and the law would answer for both.
function without(law, f) {
  const gate = Meet[law], V0 = { five: W.MEET5_GW, six: W.MEET6_GW }[law];
  if (gate.call(Meet, { gw: V0 - 1 }) || !gate.call(Meet, { gw: V0 })) fail(`${law}: the gate does not open at world version ${V0}`);
  Meet[law] = () => false; try { return f(); } finally { Meet[law] = gate; }
}
function ways() {
  const N = +process.env.SEEDS || 4, SITES = [['town'], ['forest'], ['town', 'river'], ['lake', 'forest']], R = +process.env.R || 50;
  const scan = (T, rev) => {
    const out = []; T.q = 0;
    for (let a = 0; a < (2 * R) * (2 * R); a++) {
      const i = rev ? (2 * R) * (2 * R) - 1 - a : a, t = T.small(i % (2 * R) - R, (i / (2 * R) | 0) - R); if (!t) continue;
      const sp = t.sp, C = sp && t.st ? t.he || G.Sp.he(sp, t.H, t.seed) : t.H, r = sp ? G.Sp.cr(t) + 1 : 8, lv = W.Roads.over(T, t.x, t.z, r);
      out.push({ t, lv, gap: W.Roads.gap, r, base: t.y + (t.H - C) + (sp ? Meet.base(sp, C) : C * .7) });
    }
    return out;
  };
  const sum = { n: 0, over: 0, cut: 0, aside: 0, lift: 0, slim: 0, kin: 0 }, old = { n: 0, over: 0, cut: 0, rd: 0 };
  for (const [i, seed] of seeds(N, 9127).entries()) {
    const site = SITES[i % SITES.length], id = `seed ${seed} ${JSON.stringify(site)}`;
    const K = world(W, seed, { spec: { site, gw: GW } }), T = K.T, A = scan(T);
    for (const o of A) {
      const t = o.t; sum.n++; if (t.rd & 1) sum.aside++; if (t.rd & 2) sum.lift++; if (t.rd & 4) sum.slim++; if (t.rd & 8) sum.kin++;
      if (!T.clear(t.x, t.z, 4)) fail(`${id}: the trunk of the tree at ${t.x},${t.z} stands on the verge of a way`);
      if (t.sp && t.H < 6) fail(`${id}: the tree at ${t.x},${t.z} is no tree (H ${t.H})`);
      if (o.lv >= 0) { sum.over++; if (o.base < o.lv) { sum.cut++; if (V) console.log(`  open: ${id} ${t.sp || 'kind ' + t.k} at ${t.x},${t.z} H ${t.H} base ${o.base} < ${o.lv}, gap ${o.gap.toFixed(1)} r ${o.r.toFixed(1)}`); } }
      else if (t.rd & 2 && !(t.rd & 1) && o.gap >= o.r + 8) fail(`${id}: the crown of the tree at ${t.x},${t.z} is lifted though no way is under it`);
    }
    const K1 = world(W, seed, { spec: { site, gw: GW } }), B = scan(K1.T, 1).reverse(); forget(K1);
    const key = L => L.map(o => [o.t.x, o.t.z, o.t.y, o.t.H, o.t.sp, o.t.he | 0, o.t.rd | 0].join()).join(';');
    if (key(A) !== key(B)) fail(`${id}: the trees of the land differ by the order they are asked in`);
    forget(K); const O = without('five', () => { const K0 = world(W, seed, { spec: { site, gw: GW } }), O = scan(K0.T); forget(K0); return O; });
    for (const o of O) { old.n++; if (o.t.rd) old.rd++; if (o.lv >= 0) { old.over++; if (o.base < o.lv) old.cut++; } }
    if (A.length < O.length) fail(`${id}: the ways took trees away: ${O.length} before the law, ${A.length} with it`);
  }
  if (old.rd) fail(`ways: ${old.rd} trees of the world without the law are settled by it`);
  if (!sum.lift || !sum.aside) fail(`ways: no crown lifted over a way (${sum.lift}) or no tree stepped aside (${sum.aside}): the search is not at work`);
  if (sum.over && sum.cut > sum.over * CUT) fail(`ways: ${sum.cut} of ${sum.over} crowns over a way are cut by it (over ${CUT * 100} %)`);
  if (old.over && sum.cut >= old.cut) fail(`ways: as many crowns cut as before the law (${sum.cut}, ${old.cut} before)`);
  pass(`ways: ${sum.n} trees of ${N} worlds (${old.n} before the law); before: ${old.cut} of ${old.over} crowns over a way cut by it; now: ${sum.aside} stepped aside, ${sum.lift} lifted over the way, ${sum.kin} kin, ${sum.slim} younger; ${sum.over} crowns over a way, ${sum.cut} cut`);
}
// houses — the walls of the buildings of the places of SEEDS worlds (Meet.walls and the lot's search in Settle.plan, MEET6_GW), measured
//          from the buildings themselves: no wall keeps its windows against a neighbour it touches; no blind wall looks at open air;
//          the walls short of light (a neighbour nearer than MEET.light) are a small share (SHORT, a ceiling that only falls) and
//          fewer than half of what the world without the law has; the place did not pay with its homes; the record tells the same
const SHORT = +process.env.SHORT || .05;
function houses() {
  const N = +process.env.SEEDS || 6, SITES = [['town'], ['town', 'river'], ['forest'], ['town', 'sea'], ['lake', 'forest'], ['town', 'mount']], FX = [0, 1, 0, -1], FZ = [-1, 0, 1, 0], LT = MEET.light;
  const measure = (K, sum) => {
    for (const s of places(K)) {
      const P = W.Settle.plan(K.L, s), S = P.S, ox = P.ox, oz = P.oz, ID = new Int32Array(S * S), TOP = new Int16Array(S * S), id = `seed ${K.seed} ${s.name}`; sum.homes += P.homes.length; sum.shops += P.shops.length; sum.np++;
      P.bld.forEach((o, bi) => { for (const v of o.vols) { const top = (v.y0 | 0) + v.h; for (let z = Math.max(0, v.z0 - oz); z <= Math.min(S - 1, v.z1 - oz); z++) for (let x = Math.max(0, v.x0 - ox); x <= Math.min(S - 1, v.x1 - ox); x++) { const i = z * S + x; if (top > TOP[i]) { TOP[i] = top; ID[i] = bi + 1; } } } });
      const rec = P.meet && P.meet.walls; if (sum.law && !rec) fail(`${id}: the plan has no record of the meeting of its walls`);
      if (rec) { if (rec.wall !== rec.whole + rec.short) fail(`${id}: the record of the walls does not add up: ${JSON.stringify(rec)}`); sum.rec += rec.short; sum.party += rec.party; sum.opened += rec.opened; }
      P.bld.forEach((o, bi) => {
        if (o.out) return;
        for (const v of o.vols) {
          if (!v.gl || v.lo || v.gt || v.F && v.F.pr || v.h < 9) continue; const y = (v.y0 | 0) + 3;
          for (let sd = 0; sd < 4; sd++) {
            const hz = !(sd & 1), a0 = hz ? v.x0 : v.z0, a1 = hz ? v.x1 : v.z1; if (a1 - a0 < 5 || sd === v.door) continue;
            let ns = 0, own = 0, oth = 0, clear = 0;
            for (let u = a0 + 1; u < a1; u += 2) {
              ns++; let hit = 0;
              for (let d = 1; d <= LT && !hit; d++) { const x = (hz ? u : sd === 1 ? v.x1 : v.x0) + FX[sd] * d - ox, z = (hz ? sd === 2 ? v.z1 : v.z0 : u) + FZ[sd] * d - oz; if (x < 0 || z < 0 || x >= S || z >= S) break; const i = z * S + x; if (ID[i] && TOP[i] > y) { hit = 1; if (d === 1) { if (ID[i] === bi + 1) own++; else oth++; } } }
              if (!hit) clear++;
            }
            if (own * 2 >= ns) continue; const blind = v.pw >> sd & 1, at = `the wall ${sd} of the building at ${v.x0},${v.z0}`; sum.wall++;
            if (oth * 2 >= ns) { if (!blind) { sum.glassOn++; if (sum.law) fail(`${id}: ${at} keeps its windows against the neighbour it touches`); } }
            else if (clear === ns) { if (blind) { sum.blindAir++; if (sum.law) fail(`${id}: ${at} is blind though open air stands before it`); } }
            else sum.short++;
          }
        }
      });
    }
  };
  const mk = law => ({ law, np: 0, homes: 0, shops: 0, wall: 0, short: 0, glassOn: 0, blindAir: 0, rec: 0, party: 0, opened: 0 }), now = mk(1), old = mk(0);
  // (one lot moved by the law moves all that come after it, so a town gains or loses up to ten houses by chance: what the law costs is
  // asked of twice as many worlds, `paid` and `had`)
  const paid = mk(1), had = mk(0);
  for (const [i, seed] of seeds(N * 2, 4711).entries()) {
    const site = SITES[i % SITES.length], a = i < N ? now : paid, b = i < N ? old : had;
    const K = world(W, seed, { spec: { site, gw: GW } }); K.seed = seed; measure(K, a); forget(K);
    without('six', () => { const K0 = world(W, seed, { spec: { site, gw: GW } }); K0.seed = seed; measure(K0, b); forget(K0); });
  }
  for (const k of ['homes', 'shops']) { paid[k] += now[k]; had[k] += old[k]; }
  if (now.rec !== now.short) fail(`houses: the plans count ${now.rec} walls short of light, the buildings show ${now.short}`);
  if (now.short > now.wall * SHORT) fail(`houses: ${now.short} of ${now.wall} walls are short of light (over ${SHORT * 100} %)`);
  if (now.short * 2 > old.short) fail(`houses: ${now.short} walls short of light, ${old.short} before the law: not half as few`);
  // (what the law may cost is a house: a lot it left empty holds neither a home nor a shop. A home that became the grocery of its
  // quarter, 37_urban.js URB_SHOP_GW, is a house still, so the two are counted together: 411 + 344 before the law, 402 + 351 now)
  if (paid.homes + paid.shops < (had.homes + had.shops) * .98) fail(`houses: the places paid with their houses: ${had.homes} homes and ${had.shops} shops before the law, ${paid.homes} and ${paid.shops} with it`);
  if (!now.party && !now.opened) fail('houses: no wall was shared and none opened: the law is not at work');
  pass(`houses: ${now.np} places, ${now.wall} walls; before the law: ${old.glassOn} kept windows against a neighbour, ${old.blindAir} blind before open air, ${old.short} short of light, ${old.homes} homes; now: ${now.party} walls shared, ${now.opened} opened, ${now.short} short of light, ${now.homes} homes`);
}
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
if (!PART || PART === 'law') { law(); seek(); }
if (!PART || PART === 'world') worlds();
if (!PART || PART === 'cast') await cast();
if (!PART || PART === 'ways') ways();
if (!PART || PART === 'houses') houses();
if (!PART || PART === 'order') await order();
console.log(bad ? `\n${bad} FAILED` : '\nall passed'); process.exit(bad ? 1 : 0);
