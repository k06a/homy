// The woods as numbers (tools/woods.test.mjs, tools/critics/woods.mjs): a stand as the generator answers and as it is built.
// trunk radius of a tree at breast height, in cells (a bamboo grove: the radius of the grove)
export const trunkR = (W, t) => { const S = W.SP[t.sp], g = S.g; return S.f === 'b' ? Math.max(.6, t.H * g[5]) : S.f === 'c' ? Math.max(.55, t.H * g[4]) : Math.max(2, t.H * g[0]); };
// a place deep in a wood: a wood (Wood.w = 1) on dry ground at the point and R cells round it → the biome, or -1
export function deep(W, T, x, z, R) {
  let b0 = -1;
  for (const [dx, dz] of [[0, 0], [-R, -R], [R, -R], [-R, R], [R, R], [0, R], [R, 0], [-R, 0], [0, -R]]) {
    const h = T.at(x + dx, z + dz); if (T.flat > 0 || T.rk || T.sand || T.pool || T.lf || h < T.wl + 3 || T.m > .28 || T.rd) return -1;
    W.Wood.stand(T, x + dx, z + dz, T.b, T.f, T.m); if (W.Wood.w < 1) return -1; b0 = T.b;
  }
  return b0;
}
// the trees of the square [x0, x0 + N) × [z0, z0 + N) as Terr.smalls answers: how many, how tall, how far apart, how much of the
// ground their crowns cover (discs of Sp.cr), the narrowest way between two barks (and the pair)
export function stand(W, T, x0, z0, N) {
  const all = T.smalls(x0 - 40, z0 - 40, x0 + N + 39, z0 + N + 39, []).filter(t => t.sp), ts = all.filter(t => t.x >= x0 && t.x < x0 + N && t.z >= z0 && t.z < z0 + N);
  const cov = new Uint8Array(N * N); let minGap = 1e9, pair = null; const nn = [];
  for (const t of all) {
    const cr = W.Sp.cr(t); t._tr = trunkR(W, t);
    for (let z = Math.max(0, Math.floor(t.z - cr - z0)); z <= Math.min(N - 1, Math.ceil(t.z + cr - z0)); z++) for (let x = Math.max(0, Math.floor(t.x - cr - x0)); x <= Math.min(N - 1, Math.ceil(t.x + cr - x0)); x++) if (Math.hypot(x + x0 - t.x, z + z0 - t.z) <= cr) cov[z * N + x] = 1;
  }
  for (const a of ts) { let d = 1e9; for (const b of all) if (a !== b) { const q = Math.hypot(a.x - b.x, a.z - b.z); if (q < d) d = q; const g = q - a._tr - b._tr; if (g < minGap) { minGap = g; pair = [a, b]; } } nn.push(d); }
  let c = 0; for (let i = 0; i < cov.length; i++) c += cov[i];
  const Hs = ts.filter(t => t.st).map(t => t.H).sort((a, b) => a - b), q = p => Hs.length ? Hs[Math.floor((Hs.length - 1) * p)] : 0; nn.sort((a, b) => a - b);
  return { n: ts.length, st: Hs.length, perHa: ts.length / (N * N * .04 / 1e4), cover: c / cov.length, H10: q(.1), H50: q(.5), H90: q(.9), nn50: nn[nn.length >> 1] || 0, minGap, pair, ts };
}
// places deep in woods of a world, drawn from the seed: [{ x, z, b }]
export function woods(W, T, seed, n, R = 120, span = 40000, tries = 20000) {
  const out = [];
  for (let k = 0; k < tries && out.length < n; k++) {
    const x = Math.round((W.hash2(k, 1, seed) - .5) * span), z = Math.round((W.hash2(k, 2, seed) - .5) * span), b = deep(W, T, x, z, R);
    if (b >= 0) out.push({ x, z, b });
  }
  return out;
}
