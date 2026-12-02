// Measures of a town's street network (Boeing, Urban Spatial Order, Applied Network Science 2019; Hillier & Hanson 1984 for T vs X
// junctions), used by tools/weave.test.mjs and tools/weave.mjs. A network is a list of streets, each a polyline [x0, z0, x1, z1, …]
// in cells, with its half width w (asphalt and sidewalk).
//   phi   orientation order: 1 one perfect grid … 0 every bearing alike (from the entropy H of 36 bins of 10°, both directions, by length)
//   bent  the share of the length of streets that bend (the heading along the street leaves its mean by more than 8°, or the street
//         is 3 % longer than its chord)
//   T, X, dead  junctions where a street ends on another, where two cross, and ends that lead nowhere (not at the town's edge)
//   round how much of the disc round the town it fills: 1 a disc, a town stretched along its roads or cut by the land much less
export function stats(st, o = {}) {
  const B = new Float64Array(36); let Lt = 0, Lb = 0;
  for (const q of st) {
    const p = q.p; let L = 0, sx = 0, sz = 0;
    for (let k = 2; k < p.length; k += 2) {
      const dx = p[k] - p[k - 2], dz = p[k + 1] - p[k - 1], l = Math.hypot(dx, dz); if (l < 1e-6) continue;
      let b = Math.atan2(dz, dx); if (b < 0) b += 2 * Math.PI; const i = Math.floor(b / (2 * Math.PI) * 36) % 36; B[i] += l / 2; B[(i + 18) % 36] += l / 2; L += l;
      const b2 = Math.atan2(dz, dx) * 2; sx += Math.cos(b2) * l; sz += Math.sin(b2) * l;   // the mean undirected heading
    }
    if (!L) continue; Lt += L;
    const m = Math.atan2(sz, sx) / 2; let dev = 0;
    for (let k = 2; k < p.length; k += 2) { const dx = p[k] - p[k - 2], dz = p[k + 1] - p[k - 1]; if (Math.hypot(dx, dz) < 1e-6) continue; let d = Math.abs(((Math.atan2(dz, dx) - m) % Math.PI + 1.5 * Math.PI) % Math.PI - .5 * Math.PI); dev = Math.max(dev, d); }
    const chord = Math.hypot(p[p.length - 2] - p[0], p[p.length - 1] - p[1]);
    if (dev > 8 * Math.PI / 180 || L > chord * 1.03) Lb += L;
  }
  let H = 0; for (let k = 0; k < 36; k++) if (B[k] > 0) { const pp = B[k] / Lt; H -= pp * Math.log(pp); }
  const Hmax = Math.log(36), Hg = Math.log(4), phi = Math.max(0, Math.min(1, 1 - ((H - Hg) / (Hmax - Hg)) ** 2));
  // junctions
  let T = 0, X = 0, dead = 0;
  const segs = []; st.forEach((q, i) => { for (let k = 2; k < q.p.length; k += 2) segs.push([q.p[k - 2], q.p[k - 1], q.p[k], q.p[k + 1], i]); });
  const dseg = (x, z, s) => { const dx = s[2] - s[0], dz = s[3] - s[1], ll = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((x - s[0]) * dx + (z - s[1]) * dz) / ll)); return Math.hypot(x - s[0] - dx * t, z - s[1] - dz * t); };
  const cross = (a, b) => { const d = (a[2] - a[0]) * (b[3] - b[1]) - (a[3] - a[1]) * (b[2] - b[0]); if (Math.abs(d) < 1e-9) return false; const t = ((b[0] - a[0]) * (b[3] - b[1]) - (b[1] - a[1]) * (b[2] - b[0])) / d, u = ((b[0] - a[0]) * (a[3] - a[1]) - (b[1] - a[1]) * (a[2] - a[0])) / d; return t > .02 && t < .98 && u > .02 && u < .98; };
  for (let i = 0; i < segs.length; i++) for (let j = i + 1; j < segs.length; j++) if (segs[i][4] !== segs[j][4] && cross(segs[i], segs[j])) X++;
  st.forEach((q, i) => {
    for (const e of [0, q.p.length - 2]) {
      const x = q.p[e], z = q.p[e + 1]; let hit = false;
      for (const s of segs) if (s[4] !== i && dseg(x, z, s) < (q.w || 10) + 6) { hit = true; break; }
      if (hit) T++; else if (!o.edge || !o.edge(x, z)) dead++;
    }
  });
  const J = T + X + dead || 1;
  return { phi, H, bent: Lt ? Lb / Lt : 0, T: T / J, X: X / J, dead: dead / J, n: st.length, L: Lt };
}
// how round the levelled ground is: its area over the disc of the 95th percentile of its distances from the centre
export function roundness(inside, cx, cz, R, step = 8) {
  const ds = []; for (let z = -R; z <= R; z += step) for (let x = -R; x <= R; x += step) if (inside(cx + x, cz + z)) ds.push(Math.hypot(x, z));
  if (!ds.length) return 0; ds.sort((a, b) => a - b); const r = ds[Math.floor(ds.length * .95)] || 1;
  return ds.length * step * step / (Math.PI * r * r);
}
// streets of an old plan (Settle.plan's P.sg pieces [ax, az, bx, bz, w, sw, len, pf]): pieces joined end to start into polylines
export function fromSegs(sg) {
  const used = new Uint8Array(sg.length), key = (x, z) => Math.round(x * 8) + ',' + Math.round(z * 8), from = new Map();
  sg.forEach((g, i) => { const k = key(g[0], g[1]); if (!from.has(k)) from.set(k, []); from.get(k).push(i); });
  const out = [];
  for (let i = 0; i < sg.length; i++) {
    if (used[i]) continue; used[i] = 1; const g = sg[i], p = [g[0], g[1], g[2], g[3]]; let cur = g;
    for (;;) { const nx = (from.get(key(cur[2], cur[3])) || []).find(j => !used[j] && sg[j][4] === g[4] && (sg[j][7] || 0) === (g[7] || 0)); if (nx == null) break; used[nx] = 1; cur = sg[nx]; p.push(cur[2], cur[3]); }
    out.push({ p, w: g[4] + (g[5] || 0) });
  }
  return out;
}
