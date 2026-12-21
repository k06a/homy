// ---------- stock: the food of the shops is made of catalog items ----------
// A venue (47_venue.js) builds its shelves, chillers, crates and display counters out of blocks, but leaves the places of
// the food empty: every such box carries a department (p.dp). Here the departments are filled with the products of the
// "Food" section of the catalog (FOODS, build/items/99_food.mjs): rows of facings on the shelves, piles in the crates.
// The choice is a pure function of the seed of the shop, nothing is stored. All the goods of one shop are baked into one
// mesh (like the furniture batches of 62_items.js), built a little per frame when the player comes near and freed far away.
const Stock = {
  m: new Map(),     // shop → { P, sh, gy, st: 0 none | 1 being built | 2 ready, … }
  R: 520,           // cells: the goods of a shop appear within this distance and go beyond R + 120 (a product is 1–2 pixels there)
  quads: 0,
  // Settle.draw has built a column of this shop next to the player
  seen(P, sh, gy) { if (!IN_WORKER && !this.m.has(sh)) this.m.set(sh, { P, sh, gy, st: 0 }); },
  // the box a product really takes inside its item (items are whole cells), and its colours as vertex data
  dim(it) {
    const m = it.model; if (m.tb) return m.tb;
    const st = m.parts[0], s = m.i16; let x0 = 1e9, y0 = 1e9, z0 = 1e9, x1 = -1e9, y1 = -1e9, z1 = -1e9;
    for (let v = st.q0 * 4, e = (st.q0 + st.no + st.nt) * 4; v < e; v++) { const a = v * 8, x = s[a], y = s[a + 1], z = s[a + 2]; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; if (z < z0) z0 = z; if (z > z1) z1 = z; }
    const c = { slots: defSlots(it), cols: new Float32Array(48), mats: new Float32Array(16) }; instColors(c);
    return m.tb = { x: x0, y: y0, z: z0, w: x1 - x0, h: y1 - y0, d: z1 - z0, cols: c.cols, mats: c.mats };
  },
  // a product of the department list `dps` ('cn,dy') higher than lo and at most hi voxels; n — which stretch of the shelf, r — 0..1
  pick(dps, n, r, hi, lo) {
    const a = dps.split(','), dp = a[n % a.length], L = FOODS[dp]; if (!L) return null;
    for (let i = 0, k = (r * L.length) | 0; i < L.length; i++) { const f = L[(k + i) % L.length], it = Lib.get(f[0]); if (it) { const h = this.dim(it).h; if (h <= hi && h > (lo || 0)) return [it, f[1], dp]; } }
    return lo ? this.pick(dps, n, r, hi, 0) : null;
  },
  // the share of low products (they stand on two tiers) in a department
  low(dp) { const c = this.lo || (this.lo = {}); if (c[dp] == null) { let n = 0; for (const f of FOODS[dp] || []) { const it = Lib.get(f[0]); if (it && this.dim(it).h <= 5) n++; } c[dp] = FOODS[dp] ? n / FOODS[dp].length : 0; } return c[dp]; },
  // where every product of a shop stands: [item, rotation, x, y, z] in voxels of the world
  plan(e) {
    const out = [], gy = e.gy, board = Lib.get('shelf_board'); if (board) this.dim(board);
    for (const b of e.sh.inn.x) {
      const p = b[7]; if (!p || !p.dp) continue;
      const sd = p.sd + b[0] * 131 + b[2] * 17 + b[1] * 7;
      if (p.k === 1) {
        // a shelf is cut into bays of four cells. A bay holds tall products, or two tiers of low ones with a thin board between
        // them; on a tier stand rows of facings, the fronts flush with the edge that looks at the aisle
        const ax = p.ax, A0 = (ax ? b[2] : b[0]) * 4, A1 = ((ax ? b[5] : b[3]) + 1) * 4, C0 = (ax ? b[0] : b[2]) * 4, C1 = ((ax ? b[3] : b[5]) + 1) * 4, f = ax ? p.fx : p.fz, H = b[4] - b[1], dps = p.dp.split(',');
        const rot = p.fz > 0 ? 0 : p.fx < 0 ? 1 : p.fz < 0 ? 2 : 3;
        const tier = (a0, a1, Y, hi, lo, n, key) => {
          for (let a = a0, i = 0; a < a1; i++) {
            const h = hash2(a, key, sd), q = this.pick(p.dp, n, h, hi, lo); if (!q) return;
            const it = q[0], t = this.dim(it), rows = Math.min(3, Math.max(1, (C1 - C0) / t.d | 0)), up = Math.max(1, Math.min(q[1], hi / t.h | 0)), gap = t.w >= 4 ? 0 : 1, nf = (t.w <= 2 ? 4 : t.w <= 3 ? 3 : t.w <= 5 ? 2 : 1) + (h * 977 % 2 | 0);
            if (a + t.w > a1) { if (!i) return; a = a1; break; }
            for (let k = 0; k < nf && a + t.w <= a1; k++, a += t.w + gap) {
              const g = hash2(a, key + 5, sd); if (g < .03) continue;   // sold out
              for (let r = 0; r < rows; r++) { const c = f > 0 ? C1 - t.d * (r + 1) : C0 + t.d * r, m = r ? up : Math.max(1, up - (g * 31 % 2 | 0)); for (let j = 0; j < m; j++) out.push([it, rot, ax ? c : a, Y + j * t.h, ax ? a : c]); }
            }
            a += 1 - gap;
          }
        };
        for (let ry = 0; ry < H; ry += p.p) {
          const mh = (Math.min(ry + p.p, H + 1) - ry - 1) * 4, Y = (gy + b[1] + ry + 1) * 4; if (mh < 4) continue;
          for (let a0 = A0, bay = 0; a0 < A1; a0 += 16, bay++) {
            const a1 = Math.min(A1, a0 + 16), n = (bay / 3 | 0) + ry, key = ry * 16 + 3;
            if (board && mh >= 12 && hash2(bay, ry + 40, sd) < this.low(dps[n % dps.length]) * 1.25) {
              tier(a0, a1, Y, 5, 0, n, key);
              for (let a = a0; a < a1; a += 4) for (let c = C0; c < C1; c += 4) out.push([board, 0, ax ? c : a, Y + 6, ax ? a : c]);
              tier(a0, a1, Y + 7, mh - 7, 0, n, key + 1);
            } else tier(a0, a1, Y, mh, 5, n, key);
          }
        }
      } else {
        // a heap (a crate, a freezer chest, a display counter): stretches of one product each, laid close; fruit lies in two layers
        const lx = b[3] - b[0] >= b[5] - b[2], A0 = (lx ? b[0] : b[2]) * 4, A1 = ((lx ? b[3] : b[5]) + 1) * 4, C0 = (lx ? b[2] : b[0]) * 4, C1 = ((lx ? b[5] : b[3]) + 1) * 4, Y = (gy + b[1]) * 4;
        const ns = Math.max(1, Math.round((A1 - A0) / 14)), sl = (A1 - A0) / ns;
        for (let s = 0; s < ns; s++) {
          const q = this.pick(p.dp, s + (sd & 3), hash2(s, 9, sd), p.mh, 0); if (!q) continue;
          const it = q[0], t = this.dim(it), a0 = Math.round(A0 + s * sl) + (s ? 1 : 0), a1 = Math.round(A0 + (s + 1) * sl), pile = (q[2] === 'fr' || q[2] === 'vg' || q[2] === 'bk') && q[1] < 2 && t.h * 2 - 1 <= p.mh && t.w < 7;
          const na = (a1 - a0) / t.w | 0, nc = (C1 - C0) / t.d | 0, oa = a0 + ((a1 - a0 - na * t.w) >> 1), oc = C0 + ((C1 - C0 - nc * t.d) >> 1);
          for (let i = 0; i < na; i++) for (let k = 0; k < nc; k++) {
            const g = hash2(i * 7 + k, s + 21, sd), a = oa + i * t.w, c = oc + k * t.d, up = pile ? 1 : Math.max(1, Math.min(q[1], p.mh / t.h | 0) - (g * 31 % 2 | 0));
            for (let j = 0; j < up; j++) out.push([it, (g * 4 | 0) & 2, lx ? a : c, Y + j * t.h, lx ? c : a]);
            if (pile && i < na - 1 && k < nc - 1 && g < .62) { const a2 = a + (t.w >> 1), c2 = c + (t.d >> 1); out.push([it, (g * 8 | 0) & 2, lx ? a2 : c2, Y + t.h - (t.h > 2 ? 1 : 0), lx ? c2 : a2]); }
          }
        }
      }
    }
    return out;
  },
  // bake a few products into the vertex buffer of the batch (see bakeInst in 62_items.js)
  bake(e, ms) {
    const t0 = now(), d16 = e.d16, d8 = e.d8, ox = e.ox * 4, oz = e.oz * 4;
    for (; e.i < e.pl.length && now() - t0 < ms; e.i++) {
      const pl = e.pl[e.i], m = pl[0].model, st = m.parts[0], t = m.tb, s16 = m.i16, s8 = m.u8, r = pl[1], X0 = pl[2] - ox, Y0 = pl[3], Z0 = pl[4] - oz, NR = NROT[r], cols = t.cols, mats = t.mats;
      for (let pass = 0; pass < 2; pass++) {
        let d = (pass ? e.qt : e.qo) * 4; const nq = pass ? st.nt : st.no;
        for (let v = (st.q0 + (pass ? st.no : 0)) * 4, end = v + nq * 4; v < end; v++, d++) {
          const a = v * 8, bb = v * 16, p = d * 8, o = d * 16, sx = s16[a] - t.x, sz = s16[a + 2] - t.z;
          d16[p] = X0 + (r === 0 ? sx : r === 1 ? t.d - sz : r === 2 ? t.w - sx : sz);
          d16[p + 1] = Y0 + s16[a + 1] - t.y;
          d16[p + 2] = Z0 + (r === 0 ? sz : r === 1 ? sx : r === 2 ? t.d - sz : t.w - sx);
          d16[p + 3] = 0;
          const sl = s8[bb + 14], sh = s8[bb + 8] * 2; let c;
          c = cols[sl * 3] * sh; d8[o + 8] = c > 255 ? 255 : c; c = cols[sl * 3 + 1] * sh; d8[o + 9] = c > 255 ? 255 : c; c = cols[sl * 3 + 2] * sh; d8[o + 10] = c > 255 ? 255 : c;
          d8[o + 11] = s8[bb + 11]; d8[o + 12] = NR[s8[bb + 12]]; d8[o + 13] = mats[sl]; d8[o + 14] = 255; d8[o + 15] = r & 1;
        }
        if (pass) e.qt += nq; else e.qo += nq;
      }
    }
    if (e.i < e.pl.length) return;
    e.mesh = new Mesh(); e.mesh.upload(e.buf, e.no + e.nt); this.quads += e.no + e.nt;
    e.pl = e.buf = e.d16 = e.d8 = null; e.st = 2;
  },
  free(e) { if (e.mesh) { e.mesh.free(); this.quads -= e.no + e.nt; e.mesh = null; } e.pl = e.buf = e.d16 = e.d8 = null; e.st = 0; },
  // every frame: build the goods of the nearest shop that has none yet (ms of work at most), drop those left far behind
  tick(w, x, z, ms) {
    let best = null, bd = this.R;
    for (const e of this.m.values()) {
      if (e.P.L !== w) { this.free(e); this.m.delete(e.sh); continue; }
      const v = e.sh.v, d = Math.hypot(Math.max(v.x0 - x, 0, x - v.x1), Math.max(v.z0 - z, 0, z - v.z1));
      if (d > this.R + 120) { this.free(e); this.m.delete(e.sh); }   // far behind: forgotten (the entry holds the plan of its town; Settle.draw makes it again when the shop is near)
      else if (e.st < 2 && d < bd && e.sh.inn) { bd = d; best = e; }
    }
    const e = best; if (!e) return;
    if (!e.st) {
      let pl; try { pl = this.plan(e); } catch (err) { console.error('stock', err); pl = []; } e.pl = pl; let no = 0, nt = 0, x0 = 1e9, y0 = 1e9, z0 = 1e9, x1 = -1e9, y1 = -1e9, z1 = -1e9;
      for (const q of pl) { const st = q[0].model.parts[0]; no += st.no; nt += st.nt; if (q[2] < x0) x0 = q[2]; if (q[3] < y0) y0 = q[3]; if (q[4] < z0) z0 = q[4]; if (q[2] > x1) x1 = q[2]; if (q[3] > y1) y1 = q[3]; if (q[4] > z1) z1 = q[4]; }
      if (!pl.length) { e.pl = null; e.st = 2; e.no = e.nt = 0; return; }
      e.ox = Math.floor(x0 / 4); e.oz = Math.floor(z0 / 4); e.no = no; e.nt = nt; e.n = pl.length;
      e.box = [x0 / 4, y0 / 4, z0 / 4, x1 / 4 + 2, y1 / 4 + 3, z1 / 4 + 2];
      e.buf = new ArrayBuffer((no + nt) * 64); e.d16 = new Int16Array(e.buf); e.d8 = new Uint8Array(e.buf); e.qo = 0; e.qt = no; e.i = 0; e.st = 1;
      e.M = new Float32Array([.25, 0, 0, 0, 0, .25, 0, 0, 0, 0, .25, 0, e.ox, 0, e.oz, 1]);
    }
    try { this.bake(e, ms); } catch (err) { console.error('stock', err); this.free(e); e.st = 2; e.no = e.nt = 0; }
  },
  // pass: 0 — opaque, 1 — glass (bottles, jars)
  draw(cam, pass) {
    const wg = typeof Wgpu !== 'undefined' && Wgpu.rec, W = !cam.all && !cam.ortho && typeof Walk !== 'undefined' && Walk.w && Walk.w.inf && Walk.w.shownBox ? Walk.w : null;
    let any = false;
    for (const e of this.m.values()) {
      if (e.st !== 2 || !e.mesh) continue; const n = pass ? e.nt : e.no, b = e.box;
      if (W && !Own.things(1, W.shownBox(b[0], b[2], b[3], b[5], cam), 0, 0)) continue;   // the goods of a shop are its contents: drawn with its shell
      if (n && cam.boxVisible(b[0], b[1], b[2], b[3], b[4], b[5]) && (!cam.take || cam.take(n))) {
        const on = W && W.inOn(ckey((b[0] + b[3]) >> 6, (b[2] + b[5]) >> 6), cam);   // by the dither of the walls of the shop (the group under its middle)
        if (wg) Wgpu.setModel(e.M); else gl.uniformMatrix4fv(PM.u.uModel, false, e.M);
        e.mesh.draw(pass ? e.no : 0, n); any = true;
        if (on) W.inOff();
      }
    }
    if (any) { if (wg) Wgpu.setModel(M_BLOCK); else gl.uniformMatrix4fv(PM.u.uModel, false, M_BLOCK); }
  },
  // for tests: how much is on the shelves
  stat() { let shops = 0, items = 0; for (const e of this.m.values()) if (e.st === 2 && e.mesh) { shops++; items += e.n; } return { seen: this.m.size, shops, items, quads: this.quads }; },
};
