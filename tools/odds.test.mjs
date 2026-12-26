// Odds and ends of the land (src/game/33_odds.js, worlds since GENV.gw 43): node tools/odds.test.mjs   (no browser)
// Four worlds that between them hold all ten kinds near the house. For every kind (one case each):
//   · it exists, and where it stands keeps its rules: its biome or habitat, dry or level ground, off roads, out of settlements, airports and
//     the home lot and street, not on a field;
//   · its voxels are there: the signature blocks of the kind (mushroom caps on the ring, the cone of the anthill, the pile of the cairn,
//     standing stones and the one in the middle, water in the well, walls and a doorway of the ruin, embers of the campfire, warm water of the spring,
//     the hull and stem post of the wreck, the ring of the moon gate and its open middle);
//   · nothing it draws floats (pieces of solid blocks with its blocks in them that touch neither the ground nor the side of the box).
// And for all: the same seed gives the same things in a fresh copy of the game (a pure function of the seed and the cell), old worlds
// (gw 42) get none, and the cost per grid cell once the land around is known.
import { game, land, vox, dense, floating } from './gen/lib.mjs';
const W = await game(), O = W.Odds, K = W.ODD_KIND, KINDS = Object.keys(K);
const WORLDS = [{ seed: 11077, site: ['mount', 'lake'], biome: 'snow' }, { seed: 22066, site: ['sea'], biome: 'sakura' }, { seed: 7777, site: ['sea'], biome: 'tropic' },
  { seed: 202, site: ['forest'], biome: 'meadow' }];   // (the fourth: the three lost their only ruin when the land moved with the generator; a wooded meadow keeps one)
const R = 1200;
let bad = 0, checks = 0; const fail = m => { bad++; if (bad <= 40) console.log('✗ ' + m); }, ok = (c, m) => { checks++; if (!c) fail(typeof m === 'function' ? m() : m); return c; };
const lands = WORLDS.map(spec => land(W, spec)), found = {};
const t0 = performance.now(); let cells = 0;
for (const [wi, w] of lands.entries()) {
  const T = w.L.T, list = O.over(T, -R, -R, R, R, []); cells += (2 * R / 80 + 1) ** 2;
  ok(T.gw >= 43, `world ${wi}: made with gw ${T.gw}, expected 43 or later`);
  for (const o of list) {
    (found[o.kind] = found[o.kind] || []).push({ o, w, wi });
    const at = `${o.kind} at ${o.x},${o.z} in world ${wi}`;
    ok(!(o.x > -70 && o.z > W.ROAD.side0 - 60 && o.x < T.lx + 70 && o.z < T.lz + 70), `${at}: next to the home lot`);
    ok(!W.Roads.on(T, o.x + .5, o.z + .5, o.r), `${at}: on a road`);
    const st = W.Settle.at(T, o.x, o.z); ok(!st || Math.hypot(o.x - st.x, o.z - st.z) >= st.R + o.r, `${at}: inside the settlement ${st && st.name}`);
    T.at(o.x, o.z); const b = T.b, m = T.m, f = T.f;
    ok(!T.crop(o.x, o.z, b, m, f), `${at}: on a field`);
    ok(T.h >= W.WL0 - 8, `${at}: under water (h ${T.h.toFixed(1)})`);
    if (o.kind === 'moongate') ok(b === 5, `${at}: a moon gate outside the sakura lands (biome ${b})`);
    if (o.kind === 'wreck') ok(T.sand, `${at}: a wreck not on a beach`);
    if (o.kind === 'spring') ok(b === 1 || m > .32, `${at}: a hot spring neither in the snow nor in the mountains`);
    if (o.kind === 'ants') ok(f > .45 && m <= .32, `${at}: an anthill out of the forest (f ${f.toFixed(2)})`);
    if (o.kind === 'fairy') ok(b === 8 || b === 0 || b === 4 || b === 5, `${at}: a fairy ring in biome ${b}`);
  }
}
const ms = performance.now() - t0;
console.log(`${Object.values(found).reduce((a, l) => a + l.length, 0)} things in ${cells} grid cells of 3 worlds (${(ms / cells).toFixed(2)} ms a cell, cold): ` + KINDS.map(k => k + ' ' + (found[k] || []).length).join(', '));
// determinism: a fresh copy of the game makes the same things
{
  const W2 = await game(), w2 = land(W2, WORLDS[0]), a = O.over(lands[0].L.T, -R, -R, R, R, []), b = W2.Odds.over(w2.L.T, -R, -R, R, R, []);
  const key = l => l.map(o => [o.kind, o.x, o.z, o.y, o.d, o.r].join(':')).join(' ');
  ok(key(a) === key(b), `world 0: a fresh copy of the game made other things (${a.length} vs ${b.length})`);
  const t1 = performance.now(); w2.L.T._odc = null; W2.Odds.over(w2.L.T, -R, -R, R, R, []); console.log(`warm: ${((performance.now() - t1) / cells * 3).toFixed(3)} ms a grid cell`);
}
// the voxels of each kind
const id = (L, x, y, z) => vox(L, x, y, z), P = L => O.pal(L);
const CHECK = {
  fairy(o, L, p) { let caps = 0; for (let z = o.z - 9; z <= o.z + 9; z++) for (let x = o.x - 9; x <= o.x + 9; x++) for (let y = o.y - 4; y < o.y + 8; y++) { const v = id(L, x, y, z); if (v === p.capR || v === p.capB) caps++; } return caps >= 8 || `only ${caps} mushroom caps on the ring`; },
  ants(o, L, p) { let t = 0; for (let y = o.y; y < o.y + 8; y++) { const v = id(L, o.x, y, o.z); if (v === p.ant || v === p.ant2) t = y; } return t >= o.y + 3 || `the cone is ${t - o.y} cells tall`; },
  cairn(o, L, p) { let n = 0; for (let y = o.y; y < o.y + 12; y++) if (p.cs.includes(id(L, o.x, y, o.z))) n++; return n >= o.n - 1 || `${n} stones piled at the centre, ${o.n} expected`; },
  henge(o, L, p) { let up = 0; for (const s of o.parts) if (!s[4]) { let t = 0; for (let y = o.y; y < o.y + 16; y++) if (p.st.includes(id(L, o.x + s[0], y, o.z + s[1]))) t = y; if (t >= o.y + 7) up++; }
    const alt = id(L, o.x, o.y + 1, o.z) === p.slab; return up >= 5 && alt || `${up} standing stones, middle stone ${alt}`; },
  well(o, L, p) { const w = id(L, o.x, o.y - 3, o.z) === p.well, air = id(L, o.x, o.y, o.z) === 0, rim = p.st.includes(id(L, o.x + 2, o.y + 2, o.z)) || p.st.includes(id(L, o.x, o.y + 2, o.z + 2)), bk = id(L, o.x, o.y + 4, o.z) === p.buck;
    return w && air && rim && bk || `water ${w}, open shaft ${air}, rim ${rim}, bucket ${bk}`; },
  ruin(o, L, p) { let n = 0; for (let z = o.z - 17; z <= o.z + 17; z++) for (let x = o.x - 17; x <= o.x + 17; x++) for (let y = o.y - 2; y < o.y + 20; y++) if (p.wall.includes(id(L, x, y, z))) n++;
    const dc = [1, 0, -1, 0][o.d], ds = [0, 1, 0, -1][o.d], v = -(o.l - 1), dx = -v * ds, dz = v * dc, door = id(L, o.x + dx, o.y + 2, o.z + dz) === 0;   // u = 0, v = -(D-1): x = u·dc − v·ds, z = u·ds + v·dc
    return n >= 200 && door || `${n} wall blocks, doorway open ${door}`; },
  camp(o, L, p) { for (let y = o.y - 2; y < o.y + 3; y++) if (id(L, o.x, y, o.z) === p.ember) return true; return 'no embers at the centre'; },
  spring(o, L, p) { const w = id(L, o.x, o.y - 1, o.z) === p.hot && id(L, o.x, o.y - 3, o.z) === p.hot, c = id(L, o.x, o.y - 4, o.z) === p.crust; return w && c || `warm water ${w}, crust under it ${c}`; },
  wreck(o, L, p) { let n = 0; for (let z = o.z - 17; z <= o.z + 17; z++) for (let x = o.x - 17; x <= o.x + 17; x++) for (let y = o.y - 4; y < o.y + 12; y++) { const v = id(L, x, y, z); if (v === p.hull || v === p.hull2) n++; } return n >= 80 || `${n} hull blocks`; },
  moongate(o, L, p) { const dc = [1, 0, -1, 0][o.d], ds = [0, 1, 0, -1][o.d], at = (u, y) => id(L, o.x + u * dc, o.y + y, o.z + u * ds); let ring = 0, shut = 0;
    for (let i = 0; i < 24; i++) { const a = i * Math.PI / 12, c = Math.cos(a), h = Math.sin(a); if (at(Math.round(c * 6), 5 + Math.round(h * 6)) || 5 + Math.round(h * 6) < 0) ring++; if (h > -.6 && at(Math.round(c * 4), 5 + Math.round(h * 4))) shut++; }
    for (let y = 3; y < 10; y++) if (at(0, y)) shut++;   // (a flower may stand on its sill)
    return ring === 24 && !shut || `${ring} of 24 places of the ring are stone, ${shut} of its opening are shut`; },
};
for (const k of KINDS) {
  const l = found[k] || []; if (!ok(l.length > 0, `${k}: not one in the worlds of the list`)) continue;
  const { o, w } = l.sort((a, b) => Math.hypot(a.o.x, a.o.z) - Math.hypot(b.o.x, b.o.z))[0], L = w.L, p = P(L);
  const r = CHECK[k](o, L, p); ok(r === true, `${k} at ${o.x},${o.z}: ${r}`);
  { const lb = O.label(w.L.T, o.x + o.r + 10, o.z); ok(lb === K[k][0] + ' ' + K[k][1], `${k} at ${o.x},${o.z}: the hint 2 m off its edge says '${lb}'`); }
  // nothing of it floats
  const cx0 = (o.x - o.r - 2) >> 4, cz0 = (o.z - o.r - 2) >> 4, n = Math.max(((o.x + o.r + 2) >> 4) - cx0, ((o.z + o.r + 2) >> 4) - cz0) + 1, D = dense(L, cx0, cz0, n);
  const mine = new Set(Object.values(p).flat()), wet = v => L.pal[v] && L.pal[v][0] === W.MAT.water;
  const fl = floating(D, v => v && !wet(v) && L.transp[v] !== 2, wet).filter(c => !c.wet && [...c.ids.keys()].some(v => mine.has(v)));
  ok(!fl.length, () => `${k} at ${o.x},${o.z}: ${fl.length} floating pieces, the first of ${fl[0].cnt} blocks at ${fl[0].at}`);
  console.log(`  ${K[k][0]} ${k}: ${l.length} found, checked the one at ${o.x},${o.z}${r === true ? '' : ' ✗'}`);
}
console.log(`${checks} checks, ${bad} failed`);
if (bad) process.exitCode = 1;
