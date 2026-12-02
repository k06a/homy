// ---------- dents: the body of a vehicle pushed in where it was hit ----------
// One rule for every vehicle, whatever drew its model (the car generator, a hand-made bus, a tractor): a dent is where the blow landed and
// how hard, in the voxels of the model, and the model is drawn again from its own description with the dents pressed into it.
// A dent is [cx, cy, cz, ex, ey, ez, nx, ny, nz, d]: the box of the contact (its middle and half sizes, model voxels: the part of the body the
// obstacle got into), the inward normal of the blow (× 100) and the depth of the crush (voxels). The normal is split into the axes of the model:
// a blow straight at the front pushes the front back, one at a corner pushes the front back and the side in (the corner is cut off), a car
// that fell on its roof gets the roof pressed down. Along each axis the body is a set of columns; in every column of the patch (and a margin
// around it that fades out) the outer skin moves inwards by the depth there, so the panel keeps its paint and its thickness and whatever was in
// front of it is now outside. The depth is ragged from column to column (a crumpled panel, not a stamp), the pushed skin is a shade darker in
// the folds, and the glass in the middle of a blow is gone (a smashed window, a broken lamp). Where two neighbouring columns end up far apart,
// the shallower one is extended down to the deeper one, so the side of the dent is a wall and never a hole into the cabin.
// Moving parts are pressed with the body (a door is part of the side); the wheels and the steering are not (they turn). Pure and deterministic:
// the same dents give the same model on every device (a reload, the other players).
const DENT_T = 3;   // voxels of the skin carried in with it (a panel, its paint and what is right behind it)
// m — a Model drawn from its description (59_dsl.js), D — the dents in the order they happened, glass[slot] — a slot that shatters
function dentModel(m, D, glass) {
  if (m.big || !D || !D.length) return;
  const dim = [m.W, m.H, m.D], W = m.W, DD = m.D, at = (x, y, z) => (y * DD + z) * W + x;
  const parts = m.parts.filter(p => p.g && !(p.anim && (p.anim.t === 'spin' || p.anim.t === 'wheel')));
  if (!parts.length) return;
  const h3 = (a, b, c) => { let h = Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263) ^ Math.imul(c | 0, 2246822519); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  // a moving part (a door, a lid, a mirror) is crushed but never crushed away: one the dents would empty keeps its shape (an empty moving
  // part is no model, bakeItem)
  const mov = parts.filter(p => p.anim).map(p => [p, p.g.slice()]);
  D.forEach((q, qi) => {
    const n = [q[6], q[7], q[8]], mx = Math.max(Math.abs(n[0]), Math.abs(n[1]), Math.abs(n[2])); if (!(mx > 0) || !(q[9] > 0)) return;
    for (let A = 0; A < 3; A++) {
      const wA = Math.abs(n[A]) / mx; if (wA < .4) continue;
      push(A, n[A] > 0 ? 1 : -1, q[9] * wA, q, qi * 3 + A);
    }
  });
  for (const [p, g0] of mov) if (!p.g.some(v => v)) p.g.set(g0);
  // one axis of one dent: A — the axis the body is crushed along, sg — which way (+1: towards +A), k0 — the depth in the middle of the patch.
  // The obstacle's face is a surface across the columns: the front of the struck part (the outermost skin in the patch) plus the depth there,
  // ragged. What of the body is in front of it goes, and the skin that was outermost is laid on that surface instead (a part that the
  // surface does not reach is not touched: the windscreen behind a bonnet that took the blow)
  function push(A, sg, k0, q, seed) {
    const U = A === 0 ? 1 : 0, V = A === 2 ? 1 : 2, L = dim[A], R = Math.max(3, k0 * 1.3);
    const u0 = Math.max(0, Math.floor(q[U] - q[3 + U] - R)), u1 = Math.min(dim[U] - 1, Math.ceil(q[U] + q[3 + U] + R));
    const v0 = Math.max(0, Math.floor(q[V] - q[3 + V] - R)), v1 = Math.min(dim[V] - 1, Math.ceil(q[V] + q[3 + V] + R));
    if (u1 < u0 || v1 < v0) return;
    const nu = u1 - u0 + 1, nv = v1 - v0 + 1, top = new Int32Array(nu * nv).fill(-1), dep = new Uint8Array(nu * nv), P = [0, 0, 0];
    const idx = t => { P[A] = sg > 0 ? t : L - 1 - t; return at(P[0], P[1], P[2]); };   // t counts inwards from the outside
    const dist = (u, v) => Math.hypot(Math.max(0, Math.abs(u + .5 - q[U]) - q[3 + U]), Math.max(0, Math.abs(v + .5 - q[V]) - q[3 + V]));
    // the outer skin of every column (-1: the column misses the body), and the front of the struck part: the outermost skin in the patch
    let ref = 1e9;
    for (let v = v0; v <= v1; v++) for (let u = u0; u <= u1; u++) {
      P[U] = u; P[V] = v; let s0 = -1; for (let t = 0; t < L && s0 < 0; t++) { const i = idx(t); for (const p of parts) if (p.g[i]) { s0 = t; break; } }
      top[(u - u0) + (v - v0) * nu] = s0; if (s0 >= 0 && !dist(u, v) && s0 < ref) ref = s0;
    }
    if (ref > 1e8) for (const s0 of top) if (s0 >= 0 && s0 < ref) ref = s0;
    if (ref > 1e8) return;
    for (let v = v0; v <= v1; v++) for (let u = u0; u <= u1; u++) {
      const c = (u - u0) + (v - v0) * nu, s0 = top[c], r = dist(u, v) / R; if (s0 < 0 || r >= 1) continue;
      const jag = .72 + .56 * h3(u >> 1, v >> 1, seed) + .2 * (h3(u, v, seed + 7) - .5), zc = Math.min(L - 2, ref + Math.round(k0 * (1 - r * r) ** 2 * jag));
      if (s0 >= zc) continue;
      P[U] = u; P[V] = v;
      // the skin laid on the face: the outermost voxel that goes (paint before glass: a smashed window leaves the frame), a shade darker in the folds
      let own = null, val = 0, gl = null, gv = 0;
      for (let t = s0; t < zc; t++) { const i = idx(t); for (const p of parts) { const x = p.g[i]; if (!x) continue; if (glass && glass[(x - 1) >> 3]) { if (!gl) { gl = p; gv = x; } } else if (!own) { own = p; val = x; } p.g[i] = 0; } }
      const core = r < .35;
      if (!own && gl && !core && h3(u, v, seed + 3) >= .4) { own = gl; val = gv; }
      if (!own) continue;
      if (!(glass && glass[(val - 1) >> 3])) { const sh = Math.max(0, ((val - 1) & 7) - 1 - (h3(u, v, seed + 11) < .45 ? 1 : 0)); val = (val - 1 & ~7) + sh + 1; }
      const i = idx(zc); for (const p of parts) if (p !== own) p.g[i] = 0; own.g[i] = val; top[c] = zc; dep[c] = 1;
    }
    // the walls of the dent: a column much shallower than a neighbour that was crushed is filled down to it (not deeper than the crush), so
    // nothing opens into the cabin between them
    const lim = Math.ceil(k0 * 1.4) + 1;
    for (let v = v0; v <= v1; v++) for (let u = u0; u <= u1; u++) {
      const c = (u - u0) + (v - v0) * nu, s = top[c]; if (s < 0) continue;
      let need = s;
      for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const uu = u + a, vv = v + b; if (uu < u0 || uu > u1 || vv < v0 || vv > v1) continue;
        const e = (uu - u0) + (vv - v0) * nu; if (dep[e] && top[e] - 1 > need) need = top[e] - 1;
      }
      need = Math.min(need, s + lim); if (need <= s) continue;
      P[U] = u; P[V] = v; const i0 = idx(s); let own = null, val = 0; for (const p of parts) if (p.g[i0]) { own = p; val = p.g[i0]; break; }
      if (!own || glass && glass[(val - 1) >> 3]) continue;   // a smashed window has no wall
      for (let t = s + 1; t <= need; t++) { const i = idx(t); let any = false; for (const p of parts) if (p.g[i]) { any = true; break; } if (!any) own.g[i] = val; }
    }
  }
}
