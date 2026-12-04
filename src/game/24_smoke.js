// ---------- smoke: whatever is a gas in the air (smoke, ash, steam, fumes) is a puff of this one law ----------
// SMOKE IS NOT MATTER. A flying cube of 78_crash.js is a piece of the world on its way to the ground: solid, opaque, it lands as a
// block. Smoke is none of that, and drawn as such cubes it reads as bricks leaving a chimney. Every source of smoke in the game (the
// crater of a volcano, steam where lava meets water, the cloud of a blast, a flame that burnt out, a jar of smoke) calls
// Smoke.puff(kind, …) and nothing else; what differs between them is a row of SMOKE.kinds, never code.
//
// The law of a puff (step), after the plume theory of Morton, Taylor & Turner, "Turbulent gravitational convection from maintained
// and instantaneous sources" (Proc. R. Soc. A 234, 1956), and the bent-over plume of Briggs, "Plume Rise" (1969):
//   · it is carried by the air: its speed goes to the wind of the world (22_wind.js, a function of the world clock) and to the rise
//     of its own heat, at the rate SMOKE.drag;
//   · it ENTRAINS the air it moves through: its size grows by SMOKE.ent of the way it has gone against the air (the entrainment
//     constant, about 0.1 for a plume), plus a slow spread in still air (SMOKE.dif). So a column widens as a cone with height, and
//     bends downwind as the rise dies down;
//   · what it carries is conserved, so it THINS as it grows: the same soot in a volume r³ is seen through a depth r, an optical
//     depth of tau·(r0/r)², and the puff covers 1 − exp(−depth) of what is behind it (Beer–Lambert), never more than SMOKE.amax.
//     Diluted, it also rises more slowly ((r0/r)^⅓, the w ∝ z^(−⅓) of a plume);
//   · it is gone when it has thinned below SMOKE.gone or its time is up, and it stops at walls and ceilings near the player (one voxel
//     lookup a frame while its way is free, and none further than SMOKE.near from the player).
// The look (draw): a puff stays voxel-styled, a cube with the axes of the world, but a translucent one, drawn in the blended pass
// after everything solid (depth tested, not written), sorted far to near. It is two nested cubes, the inner one off the middle, so
// its edge is a step of density and not the outline of one block; the shader (MAT_SMOKE in 20_gl.js) takes the cover from the vertex
// and breaks it into coarse texels. No depth read and no extra target: a soft-particle fade (Lorach, NVIDIA 2007) or weighted
// blended transparency (McGuire & Bavoil, JCGT 2013) would need one, and a phone pays for every target.
// Nothing is stored: a puff is the look of a frame (its chance is Math.random, no rule reads it).
const SMOKE = {
  max: 320,      // puffs at once (two cubes of three faces each: 6 quads a puff)
  ent: .12,      // entrainment: growth of the size per cell travelled against the air
  dif: .22,      // growth in still air, cells/s
  drag: 1.1,     // 1/s: how fast a puff takes the speed of the air
  wind: 16,      // cells/s of drift per unit of Wind.s (a fresh breeze of 3 m/s at s = 1)
  amax: .62,     // the most a puff covers: one always sees through smoke
  gone: .014,    // thinner than this it is gone
  tin: .22,      // s a new puff takes to appear
  out: .3,       // the last share of its time, over which it fades
  core: .58,     // the inner cube, of the outer
  far: 3800,     // cells from the eye beyond which a puff is not drawn (the reach of the mesh)
  near: 96,      // cells from the player within which a puff asks the blocks (walls, ceilings)
  // c: the colour; tau: optical depth through a fresh puff; up: the rise of its heat, cells/s
  kinds: {
    ash: { c: [86, 80, 77], tau: 2.6, up: 26 },       // the column of an eruption
    fume: { c: [132, 128, 125], tau: 1.7, up: 6 },    // a resting crater, a jar of smoke
    soot: { c: [66, 62, 59], tau: 1.9, up: 5 },       // what a fire or a blast leaves
    steam: { c: [240, 243, 246], tau: 1.2, up: 6 },   // water on something hot
  },
};
const Smoke = {
  list: [], hold: 0, mesh: null, buf: null, n: 0, M: new Float32Array([1 / 8, 0, 0, 0, 0, 1 / 8, 0, 0, 0, 0, 1 / 8, 0, 0, 0, 0, 1]),
  reset() { this.list.length = 0; },
  // a puff of a kind, its middle at (x, y, z), thrown at (vx, vy, vz) cells/s, r0 cells across, living T seconds at most
  puff(kind, x, y, z, vx, vy, vz, r0, T) {
    const K = SMOKE.kinds[kind]; if (!K || this.list.length >= SMOKE.max) return null;
    const p = { K, x, y, z, vx, vy, vz, r: r0, r0, t: 0, T, h: Math.random(), a: 0 }; this.list.push(p); return p;
  },
  // how much of what is behind it a puff covers now (0..SMOKE.amax)
  alpha(p) {
    const q = p.r0 / p.r;
    return SMOKE.amax * (1 - Math.exp(-p.K.tau * q * q)) * Math.min(1, p.t / SMOKE.tin) * clamp((1 - p.t / p.T) / SMOKE.out, 0, 1);
  },
  // one puff for dt seconds in the wind (wx, wz cells/s); solid(x, y, z) says where it cannot go. False when it is gone
  step(p, dt, wx, wz, solid) {
    const e = 1 - Math.exp(-SMOKE.drag * dt), up = p.K.up * Math.cbrt(p.r0 / p.r);
    p.vx += (wx - p.vx) * e; p.vz += (wz - p.vz) * e; p.vy += (up - p.vy) * e;
    p.r += (SMOKE.ent * Math.hypot(p.vx - wx, p.vy, p.vz - wz) + SMOKE.dif) * dt;
    const X = p.x + p.vx * dt, Y = p.y + p.vy * dt, Z = p.z + p.vz * dt;
    if (!solid || !solid(X, Y, Z)) { p.x = X; p.y = Y; p.z = Z; }   // one lookup while the way is free
    else {   // against a block, axis by axis: under a ceiling it spreads along it
      if (solid(X, p.y, p.z)) p.vx = 0; else p.x = X;
      if (solid(p.x, Y, p.z)) p.vy = 0; else p.y = Y;
      if (solid(p.x, p.y, Z)) p.vz = 0; else p.z = Z;
    }
    p.t += dt; p.a = this.alpha(p);
    return p.t < p.T && (p.t < SMOKE.tin || p.a > SMOKE.gone);
  },
  update(dt) {
    const L = this.list; if (!L.length || this.hold) return;   // hold: frozen (for pictures)
    // THE BLOCKS ARE ASKED ONLY NEAR THE PLAYER (SMOKE.near), where rooms and roofs are and the exact voxels stand. A column of ash a
    // kilometre off rises through open air, and a lookup there is a walk through columns that are not built (measured: three lookups
    // a puff, every puff, cost 2 to 2.6 ms a frame beside a resting volcano). Leaves and plants let smoke through.
    const w = Walk.w, P = Walk.p, near = SMOKE.near;
    const solid = w && P ? (x, y, z) => { const id = w.get(Math.floor(x), Math.floor(y), Math.floor(z)); return !!id && w.transp[id] < 2 && !w.plant[id]; } : null;
    let n = 0;
    for (let i = 0; i < L.length; i++) { const p = L[i], wd = Wind.at ? Wind.at(p.x, p.z) : null, s = (wd ? wd.s : Wind.s) * SMOKE.wind, wx = (wd ? wd.x : Wind.u[0]) * s, wz = (wd ? wd.z : Wind.u[1]) * s; if (this.step(p, dt, wx, wz, solid && Math.abs(p.x - P.x) < near && Math.abs(p.z - P.z) < near ? solid : null)) L[n++] = p; }
    L.length = n;
  },
  // the two cubes of a puff: [size, offset x, y, z of its corner from the middle of the puff, cover] × 2. Together they cover a in
  // the middle (1 − (1 − s)² = a) and about half of it at the rim
  cubes(p, out) {
    const s = 1 - Math.sqrt(1 - p.a), r = p.r, c = r * SMOKE.core, o = (r - c) * .5, h = p.h;
    out[0] = r; out[1] = out[2] = out[3] = -r / 2; out[4] = s;
    out[5] = c; out[6] = -c / 2 + o * (h * 2 - 1); out[7] = -c / 2 + o * ((h * 7 % 1) * 2 - 1); out[8] = -c / 2 + o * ((h * 13 % 1) * 2 - 1); out[9] = s;
    return out;
  },
  // drawn in the blended pass (Walk.scene): the faces turned to the eye, far puffs first, in one buffer (positions in 1/8 of a cell
  // around the cell of the eye)
  draw(cam) {
    const L = this.list; if (!L.length) return;
    if (!this.mesh) { this.mesh = new Mesh(); this.buf = new ArrayBuffer(SMOKE.max * 2 * 3 * 4 * 16); this.i16 = new Int16Array(this.buf); this.u8 = new Uint8Array(this.buf); this.q = new Float32Array(10); }
    const F = Crash.faces(), i16 = this.i16, u8 = this.u8, e = cam.eye, ox = Math.floor(e[0]), oy = Math.floor(e[1]), oz = Math.floor(e[2]), M = this.M, Q = this.q; M[12] = ox; M[13] = oy; M[14] = oz;
    for (const p of L) p.d = (p.x - e[0]) * (p.x - e[0]) + (p.y - e[1]) * (p.y - e[1]) + (p.z - e[2]) * (p.z - e[2]);
    L.sort((a, b) => b.d - a.d);
    let v = 0; const far2 = SMOKE.far * SMOKE.far;
    for (const p of L) {
      if (p.d > far2 || p.a <= 0) continue;
      const K = p.K.c, sh = .9 + .2 * p.h, cr = Math.min(255, K[0] * sh), cg = Math.min(255, K[1] * sh), cb = Math.min(255, K[2] * sh); this.cubes(p, Q);
      for (let k = 0; k < 10; k += 5) {
        const sz = Q[k] * 8, cx = p.x + Q[k + 1], cy = p.y + Q[k + 2], cz = p.z + Q[k + 3], bx = (cx - ox) * 8, by = (cy - oy) * 8, bz = (cz - oz) * 8, al = Math.round(Q[k + 4] * 255), hf = Q[k] / 2;
        for (let ax = 0; ax < 3; ax++) {
          const dir = ax * 2 + (e[ax] > (ax === 0 ? cx : ax === 1 ? cy : cz) + hf ? 0 : 1);
          for (let j = 0; j < 4; j++, v++) {
            const q = v * 16, s8 = v * 8, f3 = (dir * 4 + j) * 3;
            i16[s8] = bx + F[f3] * sz; i16[s8 + 1] = by + F[f3 + 1] * sz; i16[s8 + 2] = bz + F[f3 + 2] * sz; i16[s8 + 3] = 0;
            u8[q + 8] = cr; u8[q + 9] = cg; u8[q + 10] = cb; u8[q + 11] = al; u8[q + 12] = dir; u8[q + 13] = MAT_SMOKE; u8[q + 14] = 255; u8[q + 15] = 0;
          }
        }
      }
    }
    this.n = v / 4; if (!v) return; this.mesh.upload(new Uint8Array(this.buf, 0, v * 16), this.n);
    gl.uniformMatrix4fv(PM.u.uModel, false, M); gl.uniform1f(PM.u.uLit, 1); this.mesh.draw(0, this.n);
  },
};
