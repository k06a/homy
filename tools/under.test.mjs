// The town underground (35_under.js): the whole world generator in a Node vm (tools/doors.test.mjs load()),
// the blocks of each town drawn by Settle.draw from YLO cells under its streets up, and a walker as big as the player (2 × 2 cells,
// 9 of headroom, steps of 2 up and 4 down, as in doors.test.mjs). Checks, per town:
//   · every manhole has its cover in the street, an open shaft down to the tunnel and a floor under it;
//   · from the foot of any shaft the walker reaches the foot of every other shaft of the same part of the tunnel net (nothing walls a
//     tunnel off: junctions, chambers, utility rooms, the stairs of the passages);
//   · from the streets the walker gets down the stairs of a building into its basement; from a basement with a passage it gets to the tunnel
//   · nothing under the ground opens to the sky except the shafts (the cover is solid); no rung of a shaft hangs in the air (none at all)
//   · the things of a utility room stand on its floor or reach its ceiling (a pure check of Under.prop, PROPS=1 runs it alone)
//   node tools/under.test.mjs            — 4 seeds (about 2.5 min), FULL=1 12 seeds; SEEDS=a,b … other ones, V=1 a line per town, GW=n another generator version (at or above the floor)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { load, fakeLand } from './doors.test.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const X = load(), GW = +(process.env.GW || /GENV = \{[^}]*gw: (\d+)/.exec(fs.readFileSync(path.join(ROOT, 'src/game/75_seed.js'), 'utf8'))[1]);
const PW = 2, HEAD = 9, UP = 2, DOWN = 4, YLO = 34, HY = 64;
// The things of a utility room (Under.prop) stand on its floor or reach its ceiling, whatever the size of the room and wherever its
// middle lies between the cells: no block of them in mid-air. (A pump had an elbow of pipe three cells over it, on nothing: in the
// big rooms under the wide streets of a city, gen land, seed 144965597.) A pure check of the generator of one room, before the towns.
const propsHang = fix => {
  const F = 50, C = new Proxy({}, { get: (_, k) => k }), out = [];
  for (const kind of X.UG_ROOMS) for (let hs = 5; hs <= 11; hs++) for (const [ox, oz] of [[0, 0], [.5, .5], [.3, .71], [.9, .13], [.25, .25]]) for (const mq of [null, [1, -1]]) {
    const c = { t: 1, x: 100 + ox, z: 100 + oz, hs, kind, ceil: F + 16, mq, fix }, S = new Map(), k3 = (x, y, z) => x + ',' + y + ',' + z;
    for (let z = 84; z < 118; z++) for (let x = 84; x < 118; x++) X.Under.prop(c, x, z, F, (x, y, z, id) => { if (id) S.set(k3(x, y, z), [x, y, z]); }, C);
    const held = new Set(), st = []; for (const [k, [x, y, z]] of S) if (y === F || y === c.ceil - 1) { held.add(k); st.push([x, y, z]); }
    while (st.length) { const [x, y, z] = st.pop(); for (let dy = -1; dy <= 1; dy++) for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) { const k = k3(x + dx, y + dy, z + dz); if (S.has(k) && !held.has(k)) { held.add(k); st.push(S.get(k)); } } }
    const n = S.size - held.size; if (n) out.push(`${kind} room of ${hs} at +${ox},+${oz}: ${n} of ${S.size} blocks hang in the air`);
  }
  return out;
};
{ const old = propsHang(0), now = propsHang(1); console.log(`room things: ${old.length} kinds of room had blocks in mid-air before UG_PROP_GW, ${now.length} now`); for (const m of now.slice(0, 8)) console.log('  ' + m);
  if (now.length || !old.length) { console.log('FAILED: the things of a utility room hang in the air' + (old.length ? '' : ' (and the old rule shows no fault: the check sees nothing)')); process.exit(1); }
  if (process.env.PROPS) process.exit(0); }
// Under the ground or under the sky (Under.sky): somebody is under the ground of a town only where the air round them is shut off from
// the sky, not wherever they stand lower than its streets. (A player on the ice of a river under a tall road bridge, inside the disc of a
// town, was told they were under the ground: the sky went black and the far land was not drawn, by day.) Pure scenes first: the old rule
// (lower than the streets by 6 cells) calls every one of them the underground. SKY=1 runs them alone.
const skyScenes = () => {
  const GY = 100, mk = (solid, opt = {}) => ({ transp: [0, 0, 2], get: (x, y, z) => y < 0 ? 1 : opt.water && opt.water(x, y, z) ? 2 : solid(x, y, z) ? 1 : 0, has: opt.has || (() => true) });
  const bed = 40, deck = (y0, y1, hw) => (x, y, z) => y <= bed || (y >= y0 && y <= y1 && Math.abs(x) <= hw) || (Math.abs(z) > 300 && y <= GY);   // a river bed with a bridge across it, banks far away
  const tube = sh => (x, y, z) => y <= GY && !(Math.abs(x) <= 6 && y > 70 && y <= 82) && !(sh && Math.abs(x) <= 1 && Math.abs(z) <= 1 && y > 82);   // a tunnel under the street (sh: an open shaft at z = 0)
  const S = [
    ['the ice of a river under a tall bridge', mk(deck(96, 100, 18)), [0, bed + 1, 0], true],
    ['a stream under a low and wide bridge', mk(deck(52, 55, 30)), [0, bed + 1, 0], true],
    ['under a viaduct higher than a roof can be', mk(deck(120, 124, 40)), [0, bed + 1, 0], true],
    ['a pit dug in a street', mk((x, y, z) => y <= GY && !(Math.abs(x) <= 2 && Math.abs(z) <= 2 && y > 60)), [0, 61, 0], true],
    ['the slope of a canyon inside a town, under a crown', mk((x, y, z) => y <= Math.min(GY, 40 + Math.max(0, x)) || (y >= 60 && y <= 75 && Math.abs(x - 10) <= 8 && Math.abs(z) <= 8)), [10, 51, 0], true],
    ['a diver in a pond under the open sky', mk((x, y, z) => y <= 60, { water: (x, y, z) => y > 60 && y <= 90 }), [0, 70, 0], true],
    ['a tunnel under a street', mk(tube(0)), [0, 71, 40], false],
    ['a flooded tunnel', mk(tube(0), { water: (x, y, z) => Math.abs(x) <= 6 && y > 70 && y <= 82 }), [0, 75, 40], false],
    ['the foot of an open shaft', mk(tube(1)), [0, 71, 0], true],
    ['the same tunnel far from the shaft', mk(tube(1)), [0, 71, 70], false],
    ['a basement: a shut room', mk((x, y, z) => y <= GY && !(Math.abs(x) <= 10 && Math.abs(z) <= 10 && y > 80 && y <= 95)), [3, 81, 3], false],
    ['under a bridge whose land is not loaded yet', mk(deck(52, 55, 30), { has: (x, z) => Math.abs(x) <= 10 }), [0, bed + 1, 0], false],
  ];
  const bad = [], old = []; let ms = 0;
  for (const [name, w, [x, y, z], want] of S) { const got = X.Under.sky(w, x, y, z), t = performance.now(); X.Under.sky(w, x, y, z); ms = Math.max(ms, performance.now() - t); if (got !== want) bad.push(`${name}: ${got ? 'under the sky' : 'under the ground'}`); if (want && y < GY - 6) old.push(name); }
  // the answer kept per cube (Under.lit) is the answer of the flood, and is asked once per cube
  { const w = S[0][1]; let n = 0; const w2 = { transp: w.transp, has: w.has, get: (x, y, z) => { n++; return w.get(x, y, z); } }; const a = X.Under.lit(w2, 0, bed + 1, 0), n1 = n, b = X.Under.lit(w2, 1, bed + 1, 1); if (a !== true || b !== true || n !== n1) bad.push('the kept answer is asked again inside its cube'); }
  // a dark answer serves the cells of its flood near its start without a new flood, and never a cell behind a wall or far away
  { const w = S.find(s => s[0] === 'a tunnel under a street')[1]; let n = 0; const w2 = { transp: w.transp, has: w.has, get: (x, y, z) => { n++; return w.get(x, y, z); } }; X.Under.lit(w2, 0, 71, 40); const n1 = n, a = X.Under.lit(w2, 2, 72, 44), n2 = n, b = X.Under.lit(w2, 0, 71, 60);
    if (a !== false || n2 !== n1) bad.push('a step in a tunnel floods again'); if (b !== false || n === n2) bad.push('a dark answer is taken far from where it was made'); }
  return { bad, old, n: S.length, ms };
};
{ const r = skyScenes(); console.log(`sky: ${r.n} scenes, ${r.old.length} of them under the open sky and under the ground by the old rule, ${r.bad.length} wrong now; slowest flood ${r.ms.toFixed(1)} ms`); for (const m of r.bad) console.log('  ' + m);
  if (r.bad.length || !r.old.length) { console.log('FAILED: under the ground is where the sky is shut off'); process.exit(1); }
  if (process.env.SKY) process.exit(0); }
const seeds = (process.env.SEEDS || (process.env.FULL ? '20261139,20261140,7,123456,99,20261133,4242,31337,555,8080,2718,161803' : '20261139,7,99,8080')).split(',').map(Number), SITES = [['town'], ['river'], ['island', 'sea'], ['forest'], ['lake'], ['cliff', 'sea']];
const tot = { towns: 0, tun: 0, km: 0, mh: 0, ch: 0, room: 0, bm: 0, pas: 0, badMh: 0, badNet: 0, badBm: 0, badPas: 0, sky: 0, bmAll: 0, hang: 0, skN: 0, skLit: 0, skB: 0, skBl: 0, skLow: 0, skDark: 0 }, fails = [];
const t0 = performance.now();
for (const [n, seed] of seeds.entries()) for (const site of process.env.ALL ? SITES : [SITES[n % SITES.length]]) {
  const T = new X.Terr(seed, 120, 124, { site, gw: GW }), L = fakeLand(X); L.T = T; L.opt = { gw: GW };
  for (let gz = -2; gz <= 2; gz++) for (let gx = -2; gx <= 2; gx++) {
    const s = X.Settle.cell(T, gx, gz).s; if (!s || s.kind < 1) continue;
    const t1 = performance.now(), P = X.Settle.plan(L, s), U = X.Under.lay(P); tot.towns++;
    if (!U) { fails.push(`${seed} ${s.name}: no underground`); continue; }
    const S = P.S, ox = P.ox, oz = P.oz, gy = s.y, YB = gy - YLO, N = S * S, F = U.F, m = P.m, SM = X.SM;
    const vox = new Uint8Array(N * HY), WATER = L.B.water, SW = L.B.swater, R2 = s.R * s.R, inn = new Uint8Array(N);
    for (let lz = 0; lz < S; lz++) for (let lx = 0; lx < S; lx++) { const q = lz * S + lx, dx = ox + lx - s.x, dz = oz + lz - s.z; if (dx * dx + dz * dz <= R2) { inn[q] = 1; vox.fill(1, q * HY, q * HY + YLO); } }
    const put = (x, y, z, id, soft) => { if (soft) return; const lx = x - ox, lz = z - oz, yy = y - YB; if (lx < 0 || lz < 0 || lx >= S || lz >= S || yy < 0 || yy >= HY) return; vox[(lz * S + lx) * HY + yy] = !id ? 0 : id === WATER || id === SW ? 2 : 1; };
    for (let Z0 = Math.floor(oz / 16) * 16; Z0 < oz + S; Z0 += 16) for (let X0 = Math.floor(ox / 16) * 16; X0 < ox + S; X0 += 16) X.Settle.draw(L, X0, Z0, put);
    const V = (x, y, z) => { const lx = x - ox, lz = z - oz, yy = y - YB; return lx < 0 || lz < 0 || lx >= S || lz >= S || yy < 0 || yy >= HY ? 1 : vox[(lz * S + lx) * HY + yy]; };
    const stand = (lx, lz, yy) => {
      if (lx < 0 || lz < 0 || lx + PW > S || lz + PW > S || yy < 1 || yy + HEAD > HY) return false; let sup = 0;
      for (let a = 0; a < PW; a++) for (let c = 0; c < PW; c++) { const q = (lz + c) * S + lx + a, o = q * HY; if (!inn[q]) return false; for (let y = yy; y < yy + HEAD; y++) if (vox[o + y] === 1) return false; if (vox[o + yy - 1] === 1) sup = 1; }
      return sup;
    };
    const seen = new Int32Array(N * HY); let comp = 0;
    const flood = (starts) => {
      comp++; const Q = []; for (const i of starts) if (!seen[i]) { seen[i] = comp; Q.push(i); }
      for (let h = 0; h < Q.length; h++) {
        const i = Q[h], yy = i % HY, c = (i - yy) / HY, lx = c % S, lz = (c - lx) / S;
        for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = lx + dx, nz = lz + dz; for (let y = yy + UP; y >= yy - DOWN; y--) if (stand(nx, nz, y)) { const j = (nz * S + nx) * HY + y; if (!seen[j]) { seen[j] = comp; Q.push(j); } break; } }
      }
      return comp;
    };
    const near = (x, z, y, r) => { for (let d = 0; d <= r; d++) for (let j = -d; j <= d; j++) for (let i = -d; i <= d; i++) { if (Math.max(Math.abs(i), Math.abs(j)) !== d) continue; const lx = x + i - ox, lz = z + j - oz; for (let dy = 0; dy <= 2; dy++) for (const sy of [y + dy, y - dy]) { if (stand(lx, lz, sy - YB)) return (lz * S + lx) * HY + sy - YB; } } return -1; };
    const at = (x0, z0, x1, z1, ya, yb, c) => { for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) { const lx = x - ox, lz = z - oz; if (lx < 0 || lz < 0 || lx >= S || lz >= S) continue; for (let y = Math.max(0, ya - YB); y <= Math.min(HY - 1, yb - YB); y++) { const v = seen[(lz * S + lx) * HY + y]; if (v && (c == null || v === c)) return v; } } return 0; };
    // 1. the shafts
    for (const M of U.M) {
      let why = '';
      for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) { const x = M.x0 + i, z = M.z0 + j; if (V(x, gy - 1, z) !== 1) why ||= 'no cover'; if (V(x, gy - 2, z) === 1 && V(x + (i < 2 ? 1 : -1), gy - 2, z) === 1) why ||= 'filled shaft'; }
      if (!why && near(M.x, M.z, F, 3) < 0) why = 'no floor at the foot';
      // the rungs on the outer side of the shaft hold on to something (a lining, a ladder down to the floor): never a bar in mid-air, as
      // when a shaft came down into a tunnel or a utility room 16 cells high (1206 of 1355 shafts before UG_LADDER_GW; GW=65 shows them)
      { const R = []; for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) { const out = M.sx > 0 ? i === 3 : M.sx < 0 ? i === 0 : M.sz > 0 ? j === 3 : j === 0, mid = M.sx ? j === 1 || j === 2 : i === 1 || i === 2; if (out && mid) R.push([M.x0 + i, M.z0 + j]); }
        const own = (x, z) => R.some(r => r[0] === x && r[1] === z);   // a rung is two cells side by side: they do not hold each other
        for (let y = F + 2; y <= gy - 3; y += 3) if (R.every(([x, z]) => V(x, y, z) === 1) && !R.some(([x, z]) => V(x, y - 1, z) === 1 || V(x, y + 1, z) === 1 || [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, c]) => !own(x + a, z + c) && V(x + a, y, z + c) === 1))) { tot.hang++; fails.push(`${seed} ${s.name}: manhole ${M.i} (${M.how}) at ${M.x},${M.z}: a rung hangs in the air at ${R[0][0]},${y},${R[0][1]}`); break; } }
      if (why) { tot.badMh++; fails.push(`${seed} ${s.name}: manhole ${M.i} (${M.how}) at ${M.x},${M.z} is shut (${why})`); }
    }
    // 2. the net: the foot of each shaft, the parts of the street net (by the nodes the tunnels join)
    const part = U.N.map((q, i) => i); const fd = i => part[i] === i ? i : (part[i] = fd(part[i])); for (const e of U.E) part[fd(e.a)] = fd(e.b);
    const mpart = M => { let best = null, bd = 1e9; for (const e of U.E) { const px = M.x - e.ax, pz = M.z - e.az, t = Math.max(0, Math.min(e.len, px * e.ux + pz * e.uz)), d = Math.hypot(px - e.ux * t, pz - e.uz * t); if (d < bd) { bd = d; best = e; } } return fd(best.a); };
    const byPart = new Map();
    for (const M of U.M) { const i = near(M.x, M.z, F, 3); if (i < 0) continue; const c = seen[i] || flood([i]), k = mpart(M); if (!byPart.has(k)) byPart.set(k, c); else if (byPart.get(k) !== c) { tot.badNet++; fails.push(`${seed} ${s.name}: manhole ${M.i} (${M.how}) at ${M.x},${M.z} cut off from the rest of its tunnels`); } }
    // 3. the basements from the streets, and their passages to the tunnels
    const st = []; for (let lz = 0; lz + PW <= S; lz++) for (let lx = 0; lx + PW <= S; lx++) { const v = m[lz * S + lx]; if (v !== SM.ROAD && v !== SM.WALK && v !== SM.PLAZA && v !== SM.PATH && v !== SM.LINE) continue; for (let d = 0; d <= 3; d++) if (stand(lx, lz, YLO + d)) { st.push((lz * S + lx) * HY + YLO + d); break; } }
    const top = flood(st.filter(i => !seen[i]));
    for (const B of U.B) {
      tot.bmAll++; const inB = at(B.x0 + 1, B.z0 + 1, B.x1 - 1, B.z1 - 1, B.Bs - 1, B.Bs + 1);
      if (!at(B.x0 + 1, B.z0 + 1, B.x1 - 1, B.z1 - 1, B.Bs - 1, B.Bs + 1, top)) { const up = at(B.x0 + 1, B.z0 + 1, B.x1 - 1, B.z1 - 1, B.yb - 1, B.yb + 1, top); if (up) { tot.badBm++; fails.push(`${seed} ${s.name}: basement under ${B.x0},${B.z0} not reached by its stairs${inB ? '' : ' (nobody gets down at all)'}`); } continue; }
      if (!B.q) continue;
      const i = near(B.q.ex, B.q.ez, F, 4), c = i >= 0 ? seen[i] : 0;
      if (!c || !at(B.x0 + 1, B.z0 + 1, B.x1 - 1, B.z1 - 1, B.Bs - 1, B.Bs + 1, c)) { tot.badPas++; fails.push(`${seed} ${s.name}: the passage of the basement at ${B.x0},${B.z0} does not lead to the tunnel`); }
    }
    // 4. the sky: under the ground nothing is open to the street but the shafts
    for (const e of U.E) for (let t = 0; t < e.len; t += 2) { const x = Math.floor(e.ax + e.ux * t), z = Math.floor(e.az + e.uz * t); if (V(x, gy - 1, z) !== 1 && V(x, gy - 1, z) !== 2 && !U.M.some(M => x >= M.x0 && x < M.x0 + 4 && z >= M.z0 && z < M.z0 + 4) && V(x, F + 5, z) === 0) { let open = true; for (let y = F + 5; y < gy - 1; y++) if (V(x, y, z)) { open = false; break; } if (open) { tot.sky++; if (tot.sky < 6) fails.push(`${seed} ${s.name}: a tunnel open to the sky at ${x},${z}`); } } }
    // 5. under the ground or under the sky (Under.sky on the blocks of the town): the foot of every shaft and the floor of every basement are
    // shut off from the sky; whoever stands lower than the streets outside every tunnel, chamber, basement and passage (a quay, the bed of
    // a canal, the ice under a bridge) is under the sky
    { const W = { transp: [0, 0, 2], get: (x, y, z) => V(x, y, z), has: (x, z) => x >= ox && z >= oz && x < ox + S && z < oz + S };
      for (const M of U.M) { const i = near(M.x, M.z, F, 3); if (i < 0) continue; const yy = i % HY, c = (i - yy) / HY; tot.skN++; if (X.Under.sky(W, ox + c % S, YB + yy + 1, oz + (c - c % S) / S)) { tot.skLit++; if (tot.skLit < 6) fails.push(`${seed} ${s.name}: the foot of the shaft of manhole ${M.i} at ${M.x},${M.z} is under the sky`); } }
      for (const B of U.B) { const x = (B.x0 + B.x1) >> 1, z = (B.z0 + B.z1) >> 1; let y = B.Bs; while (y < B.yb && V(x, y, z) === 1) y++; tot.skB++; if (X.Under.sky(W, x, y, z)) tot.skBl++; }
      for (let lz = 2; lz + PW <= S; lz += 3) for (let lx = 2; lx + PW <= S; lx += 3) for (let yy = 1; yy < YLO - X.UG.D; yy++) {
        if (!stand(lx, lz, yy)) continue; const x = ox + lx, z = oz + lz; if (X.Under.what(U, x, z)) break;
        tot.skLow++; if (!X.Under.sky(W, x, YB + yy + 1, z)) { tot.skDark++; if (tot.skDark < 6) fails.push(`${seed} ${s.name}: ${x},${YB + yy},${z} (${gy - YB - yy} cells under the streets, outside the underground) is shut off from the sky`); } break;
      } }
    tot.tun += U.E.length; tot.km += U.E.reduce((a, e) => a + e.len, 0) * .2 / 1000; tot.mh += U.M.length; tot.ch += U.C.length; tot.room += U.C.filter(c => c.kind).length; tot.bm += U.B.length; tot.pas += U.Q.length;
    if (process.env.V) console.log(seed, site + '', s.name, 'kind', s.kind, 'tunnels', U.E.length, `(${U.E.filter(e => e.k).length} collectors)`, 'manholes', U.M.length, 'chambers', U.C.length, 'basements', U.B.length, 'passages', U.Q.length, Math.round(performance.now() - t1), 'ms');
  }
}
for (const f of fails.slice(0, 30)) console.log('  ' + f);
const bad = tot.badMh + tot.badNet + tot.badBm + tot.badPas + tot.sky, fail = (tot.skLit + tot.skDark > 0 || tot.skBl > tot.skB * .02 || bad > Math.max(2, tot.mh * .01) || tot.towns && !tot.mh || tot.badBm > tot.bmAll * .01 || (GW >= X.UG_LADDER_GW && tot.hang > 0));   // a rung in mid-air: none at all
console.log(`${fail ? 'FAILED' : 'ok'}: ${tot.towns} towns, ${tot.tun} tunnels (${tot.km.toFixed(1)} km), ${tot.mh} manholes, ${tot.ch} chambers (${tot.room} utility rooms), ${tot.bm} basements, ${tot.pas} passages; shut shafts ${tot.badMh}, cut-off shafts ${tot.badNet}, basements without stairs ${tot.badBm}, dead passages ${tot.badPas}, rungs in the air ${tot.hang}, open to the sky ${tot.sky}; shaft feet under the sky ${tot.skLit} of ${tot.skN}, basements under the sky ${tot.skBl} of ${tot.skB}, places lower than the streets outside the underground ${tot.skLow} (the underground by the old rule), shut off from the sky ${tot.skDark}`, Math.round((performance.now() - t0) / 1000) + ' s');
process.exit(fail ? 1 : 0);
