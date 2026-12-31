// A way under the ground keeps its light and its bore at every distance: node tools/cover.test.mjs      (no build, no browser: the game in a Node vm)
// The rule (docs/ARCHITECTURE.md "A way under the ground keeps its light and its bore at every distance", src/game/35_tunnel.js Cover).
// A tunnel was lit only inside the light volume (a window of 16 m round the player), stood in the light of the open sky as far as the
// exact voxels went and ended there in a hole: the far levels were the outside of the mountain alone. Looked at here, in a world with a
// road tunnel of 220 m and a railway tunnel of 86 m (the picture itself: tools/coverpage.test.mjs):
//   1. the byte: the cover takes 224..255 of the byte a face hands to the shader, no other block of the game is there (the programs
//      of neon end at 223), Cover.lv is the twin of the shader's line and the shader has that line;
//   2. the blocks: what is laid under the crown of a tunnel (the lining, the walkways, the carriageway, the bed of a track) carries
//      the byte of the tunnel's lamps, the stone of its portal and the way outside do not;
//   3. the far levels (cubes of 2, 4 and 8 cells): along the axis of the tunnel, from its middle out through a mouth, no face of a far
//      tile stands across the way, and inside, every 16 cells, a floor, a crown and two walls of the cover stand round the axis;
//      the floor and the crown of the far tile are those of the blocks;
//   4. a body: Cover.spot answers the byte of the tunnel on its way, 0 on the way before the mouth and 0 on the mountain over it.
// On a build before the rule: no block and no face of a far tile is under a cover (0 of 64 places of the road tunnel at every level).
// Knobs: V=1 prints every check, SEED.
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), E = process.env, V = !!E.V;
let bad = 0; const ok = (c, m) => { if (!c) { bad++; console.log('✗ ' + m); } else if (V) console.log('  ✓ ' + m); };
const SPEC = { type: 'cottage', site: ['town'], biome: 'meadow', town: 2, furnish: false }, SEED = +(E.SEED || 20261139);

{
  const { game } = await import('./gen/load.mjs'), { world, forget } = await import('./critics/lib.mjs');
  const W = await game(), { Tunnel, Cover, COVER, Roads, RD_CLS, RD_STEP } = W;
  ok(!!Cover && !!COVER, 'the game has the cover');   // (a build before the rule: the blocks and the far tiles are still looked at, so the test shows what was wrong)
  const HAS = !!Cover, B0 = HAS ? COVER.b0 : 224, lvOf = b => b >= B0 ? 1 : -1;
  // ---- 1. the byte ----
  if (HAS) {
  ok(COVER.b0 + COVER.n === 255 && Cover.byte(0) === COVER.b0 && Cover.byte(1) === 255, 'the cover takes the bytes ' + COVER.b0 + '..255');
  ok(64 + 32 * (W.G.NEON ? W.G.NEON.kinds.length - 1 : 4) + 31 < COVER.b0, 'the programs of neon end under the cover');
  ok(Cover.lv(Cover.byte(COVER.road)) > COVER.road - .02 && Cover.lv(Cover.byte(COVER.road)) < COVER.road + .02 && Cover.lv(223) === -1 && Cover.lv(0) === -1, 'Cover.lv reads the level back');
  const fs = await import('node:fs'), gl = fs.readFileSync(path.join(ROOT, 'src/game/20_gl.js'), 'utf8'), line = gl.split('\n').find(l => /if \(cov\) lg = /.test(l)) || '', decl = gl.split('\n').find(l => /float cvb = /.test(l)) || '';
  ok(decl.includes('max(vRot, uCov)') && decl.includes('cvb > ' + (COVER.b0 - .5)) && line.includes('(cvb - ' + COVER.b0 + '.)/' + COVER.n + '.') && /lg = vec4\(0\., [^,]+, 0\., 0\.\)/.test(line), 'the shader takes the light of a cover from the byte of a face or of a body: ' + line.trim().slice(0, 120));
  ok(/uniform1f\(u\.uCov, 0\)/.test(gl), 'a frame begins with no body under a cover'); }
  // ---- a world with a long road tunnel ----
  const K = world(W, SEED, { spec: SPEC }), { T, L } = K; T.q = 0; T.at(0, 0); T._rn || Roads.init(T);
  const all = Tunnel.find(T, 0, 0, 9000).sort((a, b) => b.t.L - a.t.L), o = all[0];
  ok(!!o && o.t.L >= 320, 'the world has a road tunnel of 320 cells or more: ' + (o ? o.t.L : 'none'));
  // ---- 5. a railway tunnel: the longest of the world ----
  let rl = null; for (const r of W.Rail.list(T, -6000, -6000, 6000, 6000, 1)) { if (!r.rtun) continue; for (let i = 0, a = -1; i <= r.n; i++) { if (i < r.n && r.rtun[i]) { if (a < 0) a = i; } else if (a >= 0) { if (!rl || i - a > rl.n) rl = { r, i0: a, n: i - a }; a = -1; } } }
  ok(!!rl && rl.n * RD_STEP >= 320, 'the world has a railway tunnel of 320 cells or more: ' + (rl ? rl.n * RD_STEP : 'none'));
  const ways = [];
  if (o) { const C = RD_CLS[o.r.cls]; ways.push({ nm: 'road tunnel', r: o.r, t0: (o.t.i0 - .5) * RD_STEP, L: o.t.L, lane: C.md ? (C.md + 1 + C.w) / 2 : 0, lv: HAS ? COVER.road : 0, P: Tunnel.pal(L), out: 1 }); }
  if (rl) ways.push({ nm: 'railway tunnel', r: rl.r, t0: rl.i0 * RD_STEP, L: (rl.n - 1) * RD_STEP, lane: 0, lv: HAS ? COVER.rail : 0, P: W.Rail.pal(L), out: 1 });
  for (const { nm, r, t0, L: len, lane, lv, P, out: mouth } of ways) {
  console.log('  ' + nm + ', ' + len + ' cells');
  const road = HAS ? Cover.byte(lv) : 235, stone = P.stone ? Object.values(P.stone) : [P.port];
  // a point of the axis of the (first) tube at t cells along the road: [x, z, floor, ux, uz]
  const at = t => { const i = Math.max(0, Math.min(r.n - 2, Math.floor(t / RD_STEP))), f = t / RD_STEP - i, ux = r.px[i + 1] - r.px[i], uz = r.pz[i + 1] - r.pz[i], ul = Math.hypot(ux, uz) || 1;
    return [r.px[i] + ux * f + uz / ul * lane, r.pz[i] + uz * f - ux / ul * lane, r.hy[i] + (r.hy[i + 1] - r.hy[i]) * f, ux / ul, uz / ul]; };
  const t1 = t0 + len, tm = (t0 + t1) / 2;
  // ---- 2. the blocks ----
  { let lit = 0, dark = 0, first = ''; const cover = id => lvOf(L.wave[id]) >= 0;
    for (let t = t0 + 48; t <= t1 - 48; t += 7) { const a = at(t), x = Math.floor(a[0]), z = Math.floor(a[1]); let y = Math.floor(a[2]) + 3; if (L.get(x, y, z)) continue;
      const seen = []; let f = y; while (f > y - 8 && !L.get(x, f, z)) f--; seen.push(L.get(x, f, z)); let c = y; while (c < y + 40 && !L.get(x, c, z)) c++; seen.push(L.get(x, c, z));
      for (const s of [-1, 1]) { let d = 0; while (d < 60 && !L.get(Math.floor(a[0] + a[4] * s * d), y, Math.floor(a[1] - a[3] * s * d))) d += .1;   // (small steps: whole ones slip past the corner of a slanting wall)
        seen.push(L.get(Math.floor(a[0] + a[4] * s * d), y, Math.floor(a[1] - a[3] * s * d))); }
      for (const id of seen) { if (id === P.glow || id === P.tglow) continue; if (cover(id) && L.wave[id] === road) lit++; else { dark++; if (!first) first = `${L.pal[id]} at ${x},${y},${z}`; } } }
    ok(lit > 100 && dark <= lit / 100, `${nm}: the floor, the crown and the walls round the axis carry the lamps of the tunnel (a gap of the lining in a hundred let be): ${lit} do, ${dark} do not${first ? ' (' + first + ')' : ''}`);
    const out = at(t0 - 40), id = L.get(Math.floor(out[0]), L.topOf ? Math.floor(T.at(out[0], out[1])) - 1 : 0, Math.floor(out[1]));
    ok(!cover(id), nm + ': the way before the mouth is an open way: ' + L.pal[id]);
    ok(stone.every(i => !cover(i)), nm + ': the stone of a portal stands under the sky'); forget(K); }
  // ---- 3. the far levels ----
  // the faces of the far tiles as rectangles: [side, the fixed coordinate of the plane, a0, a1, b0, b1, the byte] (side 0/1: plane x, a = y, b = z; 2/3: plane y, a = x, b = z; 4/5: plane z, a = x, b = y)
  const faces = (step, size) => { const tiles = new Map(); return (x, z) => { const tx = Math.floor(x / size), tz = Math.floor(z / size), k = tx + ',' + tz; let F = tiles.get(k);
    if (!F) { const d = L.lodData(tx, tz, size, step, step > 2 ? step : 1, 0), i16 = new Int16Array(d.buf), u8 = new Uint8Array(d.buf); F = [];
      for (let q = 0; q < d.nq; q++) { const x0 = d.x0 + i16[q * 8], y0 = i16[q * 8 + 1], z0 = d.z0 + i16[q * 8 + 2], w = i16[q * 8 + 3], h = i16[q * 8 + 4], s = u8[q * 16 + 13], b = u8[q * 16 + 15];
        F.push(s < 2 ? [s, x0 + (s === 0 ? 1 : 0), y0, y0 + w, z0, z0 + h, b] : s < 4 ? [s, y0 + (s === 2 ? 1 : 0), x0, x0 + h, z0, z0 + w, b] : [s, z0 + (s === 4 ? 1 : 0), x0, x0 + w, y0, y0 + h, b]); }
      tiles.set(k, F); }
    return F; }; };
  // (a ray across the bore may end in the next tile: the tiles round the point are asked together)
  const round = (tile, size, x, z) => { const F = []; for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) for (const f of tile(x + dx * size, z + dz * size)) F.push(f); return F; };
  // the first face the segment p → p + u·len meets from its front: its distance and byte, or null. A face seen from behind is not drawn: where the
  // land over a tunnel is thin, its top in the cubes of a far level lies at the crown or under it, and nobody in the bore sees that
  const hit = (F, p, u, len) => { let best = null; for (const f of F) { const ax = f[0] < 2 ? 0 : f[0] < 4 ? 1 : 2, d = u[ax]; if (Math.abs(d) < 1e-6 || (d > 0) === (f[0] % 2 === 0)) continue; const s = (f[1] - p[ax]) / d; if (s <= 0 || s > len || best && s >= best[0]) continue;
    const q = [p[0] + u[0] * s, p[1] + u[1] * s, p[2] + u[2] * s], a = ax === 0 ? q[1] : q[0], b = ax === 2 ? q[1] : q[2]; if (a >= f[2] && a <= f[3] && b >= f[4] && b <= f[5]) best = [s, f[6], f[0]]; } return best; };
  for (const [step, size] of [[2, 64], [4, 128], [8, 256]]) {
    const tile = faces(step, size); let across = 0, n = 0, miss = 0, wrong = 0, first = '', fy = 0, cy = 0;
    for (let t = tm; t <= Math.min(mouth ? t1 + 48 : t1 - 48, tm + 400); t += step) { const a = at(t), b = at(t + step), p = [a[0], a[2] + 6, a[1]], u = [b[0] - a[0], b[2] - a[2], b[1] - a[1]], l = Math.hypot(...u);
      const h = hit(round(tile, size, a[0], a[1]), p, u.map(v => v / l), l); if (h) { across++; if (!first) first = `a face of side ${h[2]} across the axis ${Math.round(t1 - t)} cells before the mouth at ${a.map(Math.round).slice(0, 2)}`; } }
    for (let t = t0 + 48; t <= t1 - 48; t += 16) { const a = at(t), p = [a[0], a[2] + 6, a[1]], F = round(tile, size, a[0], a[1]); n++;
      const dn = hit(F, p, [0, -1, 0], 12), up = hit(F, p, [0, 1, 0], 40), lf = hit(F, p, [a[4], 0, -a[3]], 60), rt = hit(F, p, [-a[4], 0, a[3]], 60), four = [dn, up, lf, rt];
      if (four.some(h => !h)) { miss++; if (!first) first = `no ${['floor', 'crown', 'wall', 'wall'][four.findIndex(h => !h)]} round the axis at ${a.map(Math.round).slice(0, 3)}`; continue; }
      for (const h of four) if (h[1] !== road) wrong++;
      fy = Math.max(fy, Math.abs(p[1] - dn[0] - Math.floor(a[2]))); let c = Math.floor(p[1]); while (c < p[1] + 40 && !L.get(Math.floor(a[0]), c, Math.floor(a[1]))) c++; cy = Math.max(cy, Math.abs(p[1] + up[0] - c)); forget(K); }
    ok(!across, `${nm}, cubes of ${step}: nothing stands across the axis from the middle of the tunnel out through its mouth${first && across ? ': ' + first : ''}`);
    ok(n >= 10 && !miss && !wrong, `${nm}, cubes of ${step}: the floor, the crown and both walls of the cover stand round the axis at ${n - miss} of ${n} places, ${wrong} faces without the lamps of the tunnel${first && miss ? ': ' + first : ''}`);
    ok(fy <= 1.01 && cy <= 2.01, `${nm}, cubes of ${step}: the floor and the crown of the far tile are those of the blocks (off by ${fy.toFixed(1)} and ${cy.toFixed(1)} cells at most)`);
  }
  // ---- 4. a body ----
  if (HAS) { const m = at(tm), out = at(t0 - 40);
    ok(Cover.spot(L, T, m[0], m[2] + 4, m[1]) === road, nm + ': a body on the way in the middle of the tunnel is under its cover');
    ok(Cover.spot(L, T, out[0], out[2] + 4, out[1]) === 0, nm + ': a body on the way before the mouth is under the sky');
    ok(Cover.spot(L, T, m[0], T.at(m[0], m[1]) + 4, m[1]) === 0, nm + ': a body on the mountain over the tunnel is under the sky'); }
  }
  console.log(bad ? `\n${bad} FAILED` : '\n✓ cover unit'); process.exit(bad ? 1 : 0);
}
