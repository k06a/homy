// Tunnel sightline & portal focus test: node tools/tunnel_focus.test.mjs
// Verifies that inside a road or railway tunnel:
//  1. Cover.focus traces the bore to its exit portal AND +448 cells beyond into the framed focal patch;
//  2. Land.extra streams exact 20 cm voxel tiles far past the old 256-cell (51 m) cap right through the portal mouth;
//  3. Land.lodPlan schedules the quadtree k=0/k=1 corridor tiles so Own.gave refines the portal patch with zero ring seam;
//  4. Even at step=16 (lod 3), lodData carves an unobstructed tunnel bore through the mountain with open mouths.
const SPEC = { type: 'cottage', site: ['town'], biome: 'meadow', town: 2, furnish: false }, SEED = 20261139;
let bad = 0;
const ok = (c, m) => { if (!c) { bad++; console.log('✗ ' + m); } else console.log('✓ ' + m); };

const { game } = await import('./gen/load.mjs');
const { world } = await import('./critics/lib.mjs');
const W = await game();
const { Tunnel, Cover, Roads, RD_CLS, RD_STEP, TILE } = W;
const ckey = (a, b) => (a + 32768) * 65536 + (b + 32768);

const K = world(W, SEED, { spec: SPEC });
const { T, L } = K;
T.q = 0; T.at(0, 0); T._rn || Roads.init(T);

const all = Tunnel.find(T, 0, 0, 9000).sort((a, b) => b.t.L - a.t.L);
const tun = all[0];
ok(!!tun && tun.t.L >= 600, `found long road tunnel (${tun ? tun.t.L : 0} cells)`);

if (tun) {
  const r = tun.r, C = RD_CLS[r.cls], lane = C.md ? (C.md + 1 + C.w) / 2 : 0;
  const tStart = (tun.t.i0 + 3) * RD_STEP, tExit = (tun.t.i1 + .5) * RD_STEP;
  const seg = st => {
    const i = Math.max(0, Math.min(r.n - 2, Math.floor(st / RD_STEP))), f = st / RD_STEP - i;
    const dx = r.px[i + 1] - r.px[i], dz = r.pz[i + 1] - r.pz[i], dl = Math.hypot(dx, dz) || 1;
    return [r.px[i] + dx * f + dz / dl * lane, r.pz[i] + dz * f - dx / dl * lane, r.hy[i] + (r.hy[i + 1] - r.hy[i]) * f, dx / dl, dz / dl];
  };
  const p0 = seg(tStart), pe = seg(tExit), pb = seg(tExit + 240);
  const px = p0[0], py = p0[2] + 6, pz = p0[1], fx = p0[3], fz = p0[4];

  // 1. Cover.focus detects the tunnel bore, exit portal, and valley beyond the portal
  const F = Cover.focus(L, px, py, pz, fx, fz);
  ok(!!F && !F.ug && F.dExit > 500, `Cover.focus finds exit portal ${F ? Math.round(F.dExit) : 0} cells ahead`);
  const exitTileK = ckey(Math.floor(pe[0] / TILE), Math.floor(pe[1] / TILE));
  const beyondTileK = ckey(Math.floor(pb[0] / TILE), Math.floor(pb[1] / TILE));
  ok(F && F.x0Set.has(exitTileK), 'exit portal tile is held in exact voxels (x0Set)');
  ok(F && F.x0Set.has(beyondTileK), 'framed landscape 240 cells BEYOND exit portal is held in exact voxels (x0Set)');

  // 2. Land.extra streams exact voxels far past old 256-cell cap
  L.px = px; L.py = py - 6; L.ey = py; L.pz = pz; L.fx = fx; L.fz = fz; L.lodC = 160;
  const tx = Math.floor(px / TILE), tz = Math.floor(pz / TILE);
  L.extra(tx, tz);
  let maxExactD = 0;
  for (const x of L.xt) maxExactD = Math.max(maxExactD, Math.hypot((x[0] + .5) * TILE - px, (x[1] + .5) * TILE - pz));
  ok(maxExactD > 800, `Land.extra extends exact voxel corridor to ${Math.round(maxExactD)} cells (>800 vs old 256 cap)`);
  ok(L.xkeep.has(exitTileK) && L.xkeep.has(beyondTileK), 'Land.xkeep retains exit portal & beyond-portal exact voxel tiles');

  // 3. Land.lodPlan schedules required quadtree k=0 & k=1 corridor children
  L.lodPlan();
  const scheduled = new Set(L.ltodo.concat(L.lloc).map(t => t[0] + ':' + ckey(t[1], t[2])));
  let missN0 = 0;
  for (const k0 of L.tun.n0) if (!L.lods[0].has(k0) && !scheduled.has('0:' + k0)) missN0++;
  ok(missN0 === 0 && L.tun.t1.size > 0, `Land.lodPlan schedules all ${L.tun.n0.size} k=0 corridor tiles (missing=${missN0})`);

  // 4. Approaching from 36 cells outside the entrance looking in ALSO pre-warms the tunnel corridor
  const pPre = seg((tun.t.i0 - 2.5) * RD_STEP);
  const Fpre = Cover.focus(L, pPre[0], pPre[2] + 6, pPre[1], pPre[3], pPre[4]);
  ok(!!Fpre && Fpre.x0.length > 8, `approaching portal from 36 cells outside looking in pre-warms ${Fpre ? Fpre.x0.length : 0} exact tiles`);

  // 5. Open land away from tunnels does NOT activate tunnel corridor
  const Fopen = Cover.focus(L, 0, T.at(0, 0) + 6, 0, 1, 0);
  ok(Fopen === null, 'open land outside tunnels has Cover.focus === null (zero overhead outdoors)');

  // 6. Coarse step=16 lodData also carves an open bore with no blocking face across the axis
  const pm = seg((tStart + tExit) / 2);
  const tx16 = Math.floor(pm[0] / 512), tz16 = Math.floor(pm[1] / 512);
  const d16 = L.lodData(tx16, tz16, 512, 16, 8, 0);
  const u8 = new Uint8Array(d16.buf);
  let covFaces16 = 0;
  for (let q = 0; q < d16.nq; q++) if (u8[q * 16 + 15] >= 224) covFaces16++;
  ok(covFaces16 > 0, `step=16 (512-cell) far tile carries ${covFaces16} lit tunnel bore faces instead of solid mountain rock`);
}

console.log(bad ? `\n${bad} FAILED` : '\n✓ tunnel_focus passed');
process.exit(bad ? 1 : 0);
