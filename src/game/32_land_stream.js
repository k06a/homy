// ---------- endless world streaming: chunk mesh reference, job queue, worker brick ingest, ring planner & update ----------
// Extends Land.prototype with fin, meshJs, quads, populate, JobQ scheduling (meshDue, meshAsk, hereAsk, need, townAsk, readyAt,
// tryCol, jmake, jaim, remesh), packed worker brick ingest (gotGen, gotBase), and streaming ring planner (extra, plan, aloft, update).

const LandStream = Object.assign(Land.prototype, {
  // Pack GPU-ready QMesh buffers (groups + far LODs + RayFar horizon tiles) into a compact binary ViewSnap for ~100ms instant save restore
  packViewSnap() {
    if (typeof gl === 'undefined' || !gl || this.groups.size < 4 || gl.isContextLost()) return null;   // (a lost card gives no bytes back: the snap of the last save stays)
    const groups = [], lods = [], rays = [];
    for (const [gk, g] of this.groups) {
      if (!g || !g.mesh || (!g.no && !g.nt)) continue;
      const bytes = g.mesh.bytes | 0;
      const buf = bytes > 0 ? g.mesh.read(0, bytes) : new Uint8Array(0);
      const ns = g._ns | 0, nq = g._nq != null ? g._nq : Math.max(0, g.no - ns);
      groups.push([gk, nq, g.nt | 0, ns, g.y0, g.y1, buf, g._sbuf || null]);
    }
    for (let k = 0; k < LODN; k++) {
      for (const [key, l] of this.lods[k]) {
        if (!l) continue;
        if (l.f) {
          if (l.buf) rays.push([k, key, l.x0, l.z0, l.x1, l.z1, l.buf.slice(0)]);
          continue;
        }
        if (!l.mesh || (!l.no && !l.nt)) continue;
        const bytes = l.mesh.bytes | 0; if (bytes <= 0) continue;
        const ns = l._ns | 0, nq = l._nq != null ? l._nq : Math.max(0, l.no - ns);
        const lbuf = l.mesh.read(0, bytes);
        lods.push([k, key, nq, l.no | 0, l.nt | 0, ns, l.x0, l.z0, l.x1, l.z1, l.y0, l.y1, lbuf, l._sbuf || null]);
      }
    }
    return {
      v: 1, build: BUILD.n, gen: GEN,
      editRoot: this.editTree ? this.editTree.rootHash >>> 0 : 0,
      px: this.px, py: this.py, pz: this.pz, lodC: this.lodC, fogR: this.fogR,
      groups, lods, rays,
    };
  },
  applyViewSnap(snap, px, py, pz) {
    if (!snap || snap.v !== 1 || snap.gen !== GEN || snap.build !== BUILD.n) return false;
    const curRoot = this.editTree ? this.editTree.rootHash >>> 0 : 0;
    if ((snap.editRoot >>> 0) !== curRoot) return false;
    if (Math.hypot((px ?? snap.px) - snap.px, (pz ?? snap.pz) - snap.pz) > 64) return false;
    const B = this.ownB || (this.ownB = new Uint8Array(OWN_N * OWN_N));
    const sg = this._snapGroups = new Set();
    this._snapTiles = null;
    for (const r of snap.groups) {
      const [gk, nq, nt, ns, y0, y1, buf, sbuf] = r;
      const gx = Math.floor(gk / 65536) - 32768, gz = gk % 65536 - 32768;
      const mesh = new QMesh(1);
      mesh.upload({ buf, nq, nt, sbuf, ns });
      const g = {
        mesh, no: nq + ns, nt, _nq: nq, _ns: ns, _sbuf: sbuf,
        x0: gx * 32, z0: gz * 32, x1: gx * 32 + 32, z1: gz * 32 + 32, y0, y1,
        M: new Float32Array([.25, 0, 0, 0, 0, .25, 0, 0, 0, 0, .25, 0, gx * 32, 0, gz * 32, 1]),
      };
      this.groups.set(gk, g);
      this._grpDirty = 1;
      sg.add(gk);
      for (let kz = 0; kz < 2; kz++) for (let kx = 0; kx < 2; kx++) {
        const cx = gx * 2 + kx, cz = gz * 2 + kz, at = Own.at(B, cx, cz);
        if (B[at] !== 255) {
          B[at] = 255;
          const row = at / OWN_N | 0;
          if (!(row >= this.ownR0)) this.ownR0 = row;
          if (!(row <= this.ownR1)) this.ownR1 = row;
          this._ownVer = (this._ownVer | 0) + 1;
        }
      }
    }
    for (const r of snap.lods) {
      const [k, key, nq, no, nt, ns, x0, z0, x1, z1, y0, y1, buf, sbuf] = r;
      if (k < 0 || k >= LODN) continue;
      const mesh = new QMesh(0);
      mesh.upload({ buf, nq, nt, sbuf, ns });
      this.lods[k].set(key, {
        mesh, no, nt, _nq: nq, _ns: ns, _sbuf: sbuf, x0, z0, x1, z1, y0, y1,
        M: new Float32Array([.25, 0, 0, 0, 0, .25, 0, 0, 0, 0, .25, 0, x0, 0, z0, 1]),
      });
    }
    if (snap.rays && typeof RayFar !== 'undefined' && RayFar.on) {
      const needRs = RayFar.need(this);
      if (needRs !== RayFar.rs) { RayFar.rs = needRs; RayFar.ts = Math.log2(needRs) - 5; }
      for (const r of snap.rays) {
        const [k, key, x0, z0, x1, z1, buf] = r;
        if (k < 0 || k >= LODN || !buf) continue;
        const tx = Math.floor(key / 65536) - 32768, tz = key % 65536 - 32768;
        this.lods[k].set(key, RayFar.put(this, k, tx, tz, { f: 1, x0, z0, x1, z1, buf }));
      }
    }
    this.px = px ?? snap.px; this.py = py ?? snap.py; this.pz = pz ?? snap.pz;
    if (snap.lodC) this.lodC = snap.lodC;
    this._snapHold = null;
    this._snapSaved = true;
    return true;
  },
  // Zero-copy handoff of the already-meshed Start Screen house World (`lot`) + ownB=255 mask so Frame #1 renders the full house in <5ms (never a 1-brick LOD box)
  attachBootLot(lot) {
    if (!lot || this.opt.hole || typeof gl === 'undefined' || !gl) { if (lot) lot.free(); return; }
    lot.remesh(50);
    this._bootLot = lot;
    this._bootLotM = new Float32Array([.25, 0, 0, 0, 0, .25, 0, 0, 0, 0, .25, 0, 0, this.ly, 0, 1]);
    const B = this.ownB || (this.ownB = new Uint8Array(OWN_N * OWN_N));
    const cxEnd = (lot.sx >> 4) - 1, czEnd = (lot.sz >> 4) - 1;
    for (let cz = 0; cz <= czEnd; cz++) for (let cx = 0; cx <= cxEnd; cx++) {
      const at = Own.at(B, cx, cz);
      if (B[at] !== 255) {
        B[at] = 255;
        const row = at / OWN_N | 0;
        if (!(row >= this.ownR0)) this.ownR0 = row;
        if (!(row <= this.ownR1)) this.ownR1 = row;
        this._ownVer = (this._ownVer | 0) + 1;
      }
    }
  },
  buildGroup(gk) {
    const gx = Math.floor(gk / 65536) - 32768, gz = gk % 65536 - 32768, list = [], sl = [];
    let g = this.groups.get(gk), no = 0, nt = 0, ns = 0, y0 = 1e9, y1 = -1, old = 0;
    if (this._snapGroups && this._snapGroups.has(gk)) {
      let allReady = true, anyMod = false;
      for (let k = 0; k < 2; k++) for (let i = 0; i < 2; i++) {
        const col = this.cols.get(ckey(gx * 2 + i, gz * 2 + k));
        if (!col || !col.mesh) allReady = false;
        if (col && col.mod) anyMod = true;
      }
      if (!allReady && !anyMod && LodPool.ok && this.pid) return;
      this._snapGroups.delete(gk);
      if (!allReady) {
        for (let k = 0; k < 2; k++) for (let i = 0; i < 2; i++) {
          const cx = gx * 2 + i, cz = gz * 2 + k, ck = ckey(cx, cz);
          let col = this.cols.get(ck);
          if (!col) col = this.own(cx, cz);
          if (!col.mesh) {
            col.mesh = new Array(LNCY).fill(null);
            for (let cy = 0; cy < LNCY; cy++) this.meshChunk(col, cy);
            col.todo = 0; col.ready = true;
          }
        }
      }
    }
    for (let k = 0; k < 2; k++) for (let i = 0; i < 2; i++) {
      const col = this.cols.get(ckey(gx * 2 + i, gz * 2 + k)); if (!col || !col.mesh) continue;
      for (let cy = 0; cy < LNCY; cy++) {
        const sv = col.sm && col.sm[cy]; if (sv) { sl.push(sv); ns += sv.length >> 6; }
        let m = col.mesh[cy];
        if (m && !m.vo && !(g && m.g === g)) { this.meshChunk(col, cy); m = col.mesh[cy]; if (m && !m.vo) m = null; }
        if (!m && !sv) continue;
        if (m) { list.push(m); no += m.no; nt += m.nt; if (!m.vo) old++; }
        if (cy * 16 < y0) y0 = cy * 16;
        if (cy * 16 + 16 > y1) y1 = cy * 16 + 16;
      }
    }
    this.ownPut(gx, gz);
    this._grpDirty = 1;
    if (!no && !nt && !ns) { if (g) { g.mesh.free(); this.groups.delete(gk); } return; }
    let sbuf = null;
    if (ns) { sbuf = new Uint8Array(ns * 64); let o = 0; for (const v of sl) { sbuf.set(v, o); o += v.length; } }
    if (!g) {
      g = {
        mesh: new QMesh(1), no: 0, nt: 0, x0: gx * 32, z0: gz * 32, x1: gx * 32 + 32, z1: gz * 32 + 32, y0: 0, y1: 0,
        M: new Float32Array([.25, 0, 0, 0, 0, .25, 0, 0, 0, 0, .25, 0, gx * 32, 0, gz * 32, 1]),
      };
      this.groups.set(gk, g);
    }
    const d = { nq: no, nt, sbuf, ns };
    if (old) {
      const parts = []; let run = null;
      for (let t = 0; t < 2; t++) for (const m of list) {
        const n = (t ? m.nt : m.no) * 16; if (!n) continue;
        if (m.vo) { parts.push(t ? m.vt : m.vo); run = null; }
        else { const at = t ? m.ot : m.oo; if (run && run[0] + run[1] === at) run[1] += n; else parts.push(run = [at, n]); }
      }
      g.mesh.join(parts, (no + nt) * 16, d);
    } else {
      const buf = d.buf = new Uint8Array((no + nt) * 16); let o = 0;
      for (const m of list) { buf.set(m.vo, o); o += m.vo.length; }
      for (const m of list) { buf.set(m.vt, o); o += m.vt.length; }
      g.mesh.upload(d);
    }
    let o = 0;
    for (const m of list) { m.oo = o; o += m.no * 16; }
    for (const m of list) { m.ot = o; o += m.nt * 16; m.vo = m.vt = null; m.g = g; }
    g.no = no + ns; g.nt = nt; g._nq = no; g._ns = ns; g._sbuf = sbuf; g.y0 = y0; g.y1 = y1;
  },
  queueColMesh(col, k) {
    const ch = Vox._ch(col);
    let n = 0;
    for (let cy = 0; cy < LNCY; cy++) if (ch[cy] !== 0) n++;
    if (!n) { col.todo = 0; col.ready = true; if (!col.mesh) col.mesh = new Array(LNCY).fill(null); this.gdirty.add(ckey(col.cx >> 1, col.cz >> 1)); return; }
    col.todo = n;
    for (let cy = 0; cy < LNCY; cy++) if (ch[cy] !== 0) this.dirty.add(k * 32 + cy);
  },
  deferBrickIn(cx, cz, cy, b) {
    const k = ckey(cx, cz), M = this._pendBricks || (this._pendBricks = new Map());
    let e = M.get(k);
    if (!e) { e = { cx, cz, list: [] }; M.set(k, e); this.modMark(cx, cz); }
    e.list.push([cy, typeof b === 'number' ? b : new Uint16Array(b)]);
    this.modEdit(cx * 16 + 8, cz * 16 + 8);
  },
  _applyPendBricks(col, k) {
    const M = this._pendBricks; if (!M) return;
    const e = M.get(k); if (!e) return;
    M.delete(k);
    const ch = Vox._ch(this.raw(col));
    if (!col._base) col._base = { ch: ch.map(a => typeof a === 'number' ? a : a.slice()) };
    for (const [cy, b] of e.list) {
      Vox.fill(ch, cy, typeof b === 'number' ? b : new Uint16Array(b));
      Vox.touchBrick(col, cy);
      col.mod |= 1 << cy;
      this.ltCol(col, cy);
    }
    this.markEditCol(col);
  },
  fin(col) { if (col.todo > 0 && --col.todo === 0) col.ready = true; },
  ltSpan(lv) {
    let wyMin = LSY, wyMax = -1;
    for (let cz = lv.oz >> 4; cz <= (lv.oz + LW - 1) >> 4; cz++) {
      for (let cx = lv.ox >> 4; cx <= (lv.ox + LW - 1) >> 4; cx++) {
        const c = this.cols.get(ckey(cx, cz));
        if (!c) continue;
        if (!c.sumOk || !c.top) Vox.sumCol(c);
        if (c.yMin < wyMin) wyMin = c.yMin;
        if (c.yMax > wyMax) wyMax = c.yMax;
      }
    }
    lv.yMin = wyMin <= wyMax ? clamp(wyMin - lv.oy, 0, LH) : LH;
    lv.yMax = wyMin <= wyMax ? clamp(wyMax - lv.oy + 1, 0, LH) : 0;
    lv.colTop = (X, Z) => {
      const c = this.cols.get(ckey(X >> 4, Z >> 4));
      return c && c.sumOk && c.top ? c.top[(Z & 15) << 4 | (X & 15)] : undefined;
    };
  },
  lightTick(ms) {
    const sgSnap = this._snapHold ? this.sg : 0;
    if (sgSnap) this.sg = 0;
    try { return this._lightTickBody(ms); } finally { if (sgSnap) this.sg = sgSnap; }
  },
  _lightTickBody(ms) {
    if (!this.lv) {
      this.lv = new LightVol(LW, LH, LW);
      if (!this.lv.useW()) this.lv.blk = new Uint16Array(LW * LH * LW);
      Mem.setTex('lv', LW * LH * LW * 10); this.lv.gone = new Set();
    }
    const lv = this.lv, r = lv.ready(); if (!r) return false;
    if (r === 2) { this.ltDirty = true; lv.slab = null; }
    const take = (x0, y0, z0, x1, y1, z1) => {
      if (this.box(lv.view() || lv.blk, lv.ox + x0, lv.oy + y0, lv.oz + z0, x1 - x0, y1 - y0, z1 - z0, (y0 * LW + z0) * LW + x0, LW, LW * LW)) lost(x0, z0, x1, z1);
    };
    const lost = (x0, z0, x1, z1) => {
      for (let cz = (lv.oz + z0) >> 4; cz <= (lv.oz + z1 - 1) >> 4; cz++) {
        for (let cx = (lv.ox + x0) >> 4; cx <= (lv.ox + x1 - 1) >> 4; cx++) {
          const k = ckey(cx, cz);
          if (!this.cols.has(k)) { lv.gone.add(k); const x = cx * 16 - lv.ox, z = cz * 16 - lv.oz; lv.blank(x, z, x + 16, z + 16); }
        }
      }
    };
    if (!lv.job && lv.slab && !this.ltDirty) {
      const B = lv.slab; lv.slab = null;
      this.ltSpan(lv); take(B[0], B[1], B[2], B[3], B[4], B[5]); lv.begin(this, B);
    }
    if (!lv.job) {
      const o = Land.lvo(LVS, this.px, this.py, this.pz, this.vx, this.vz, this.vs), ox = o[0], oy = o[1], oz = o[2];
      const dx = ox - lv.ox, dy = oy - lv.oy, dz = oz - lv.oz;
      const moved = !lv.tex || Land.lvm(LVS, o, lv);
      if (!moved && lv.gone.size && !this.ltDirty && now() - this.ltG > 150) {
        this.ltG = now();
        for (const k of lv.gone) if (this.cols.has(k)) { this.ltIn = true; break; }
      }
      if (!this.ltDirty && !this.ltBox && !this.ltIn && !moved) return true;
      if (moved && this.noGen && lv.tex) return true;
      const t = now(); if (!moved && lv.tex && t - this.ltT < LIGHT_GAP) return true;
      this.ltT = t;
      if (!lv.tex || this.ltDirty || Math.abs(dy) >= LVS.dy || Math.abs(dx) > LW / 2 || Math.abs(dz) > LW / 2) {
        if (moved) { lv.ox = ox; lv.oy = oy; lv.oz = oz; }
        this.ltDirty = false; this.ltBox = null; lv.slab = null; lv.gone.clear();
        this.ltSpan(lv);
        if (this.box(lv.view() || lv.blk, lv.ox, lv.oy, lv.oz, LW, LH, LW)) lost(0, 0, LW, LW);
        lv.begin(this);
      } else if (moved) {
        const ax = Math.abs(dx) >= Math.abs(dz), d = ax ? dx : dz;
        lv.shift(ax ? d : 0, ax ? 0 : d); if (ax) lv.ox = ox; else lv.oz = oz;
        for (const k of lv.gone) {
          const cx = Math.floor(k / 65536) - 32768, cz = k % 65536 - 32768;
          if (cx < lv.ox >> 4 || cx >= (lv.ox + LW) >> 4 || cz < lv.oz >> 4 || cz >= (lv.oz + LW) >> 4) lv.gone.delete(k);
        }
        const a = d > 0 ? LW - d : 0, b = d > 0 ? LW : -d, B = ax ? [a, 0, 0, b, LH, LW] : [0, 0, a, LW, LH, b];
        lv.slab = B; if (!lv.ready()) return false;
        lv.slab = null; this.ltSpan(lv); take(B[0], B[1], B[2], B[3], B[4], B[5]); lv.begin(this, B);
      } else if (this.ltIn) {
        let E = null; this.ltIn = false;
        for (const k of lv.gone) if (this.cols.has(k)) {
          lv.gone.delete(k);
          const x = (Math.floor(k / 65536) - 32768) * 16 - lv.ox, z = (k % 65536 - 32768) * 16 - lv.oz;
          if (!E) E = [x, z, x + 16, z + 16];
          else { if (x < E[0]) E[0] = x; if (z < E[1]) E[1] = z; if (x + 16 > E[2]) E[2] = x + 16; if (z + 16 > E[3]) E[3] = z + 16; }
        }
        if (!E) return true;
        this.ltSpan(lv); take(E[0], 0, E[1], E[2], LH, E[3]); lv.begin(this, [E[0], 0, E[1], E[2], LH, E[3]]);
      } else {
        const E = this.ltBox; this.ltBox = null;
        const x0 = Math.max(0, E[0] - lv.ox), y0 = Math.max(0, E[1] - lv.oy), z0 = Math.max(0, E[2] - lv.oz);
        const x1 = Math.min(LW, E[3] - lv.ox), y1 = Math.min(LH, E[4] - lv.oy), z1 = Math.min(LW, E[5] - lv.oz);
        if (x0 >= x1 || z0 >= z1 || y0 >= y1) return true;
        this.ltSpan(lv); take(x0, y0, z0, x1, y1, z1);
        const reach = [Math.max(0, x0 - LIGHT_REACH), 0, Math.max(0, z0 - LIGHT_REACH), Math.min(LW, x1 + LIGHT_REACH), Math.min(LH, y1 + LIGHT_REACH), Math.min(LW, z1 + LIGHT_REACH)];
        lv.begin(this, reach);
      }
    }
    return lv.tick(ms, this);
  },
  ltAt(x0, y0, z0, x1, y1, z1) {
    const lv = this.lv;
    if (lv && lv.tex && (x1 <= lv.ox || x0 >= lv.ox + LW || z1 <= lv.oz || z0 >= lv.oz + LW || y1 <= lv.oy || y0 >= lv.oy + LH)) return;
    const B = this.ltBox;
    if (!B) this.ltBox = [x0, y0, z0, x1, y1, z1];
    else {
      if (x0 < B[0]) B[0] = x0; if (y0 < B[1]) B[1] = y0; if (z0 < B[2]) B[2] = z0;
      if (x1 > B[3]) B[3] = x1; if (y1 > B[4]) B[4] = y1; if (z1 > B[5]) B[5] = z1;
    }
  },
  ltCol(c, cy) { this.ltAt(c.cx * 16, cy * 16, c.cz * 16, c.cx * 16 + 16, cy * 16 + 16, c.cz * 16 + 16); },
  ltInst(inst) {
    const m = inst.it.model, r = Math.max(m.cw, m.cd, m.ch || 0) + 3;
    this.ltAt(inst.x - r, inst.y - r, inst.z - r, inst.x + r, inst.y + r, inst.z + r);
  },
  ownPut(gx, gz) {
    const B = this.ownB || (this.ownB = new Uint8Array(OWN_N * OWN_N));
    for (let k = 0; k < 2; k++) for (let i = 0; i < 2; i++) {
      const cx = gx * 2 + i, cz = gz * 2 + k, col = this.cols.get(ckey(cx, cz)), at = Own.at(B, cx, cz);
      let v = col && col.mesh && col.ready ? 255 : 0;
      if (v && B[at] < 255) { if (B[at]) continue; if (Vis.live) { v = 1; col._ot = -1; (this.ownL || (this.ownL = [])).push(col); } }
      if (B[at] !== v) { B[at] = v; const r = at / OWN_N | 0; if (!(r >= this.ownR0)) this.ownR0 = r; if (!(r <= this.ownR1)) this.ownR1 = r; this._ownVer = (this._ownVer | 0) + 1; }
    }
  },
  ownTick() {
    const B = this.ownB, L = this.ownL; if (!B || !L || !L.length) return;
    for (let i = L.length - 1; i >= 0; i--) {
      const col = L[i], at = Own.at(B, col.cx, col.cz), on = B[at] > 0 && this.cols.get(ckey(col.cx, col.cz)) === col && col.ready;
      if (on && col._ot < 0) col._ot = Vis.t;
      const v = on ? Own.share((Vis.t - col._ot) / VIS.born) : B[at];
      if (!on || v >= 255) L.splice(i, 1);
      if (B[at] !== v) { B[at] = v; const r = at / OWN_N | 0; if (!(r >= this.ownR0)) this.ownR0 = r; if (!(r <= this.ownR1)) this.ownR1 = r; this._ownVer = (this._ownVer | 0) + 1; }
    }
  },
  meshJs(P, ax, ay, az) {
    const tr = this.transp;
    _qo.n = 0; _qt.n = 0;
    greedyQuads(P, 18, PADY, 18, 1, PADB, 1, 17, PADB + 16, 17, tr, _qo, _qt, this.soft);
    if (!_qo.n && !_qt.n) return null;
    for (const q of [_qo, _qt]) for (let i = 0; i < q.n; i++) { q.a[i * 8] += ax; q.a[i * 8 + 1] += ay; q.a[i * 8 + 2] += az; }
    const bo = new ArrayBuffer(_qo.n * 64), bt = new ArrayBuffer(_qt.n * 64);
    quadsToVerts(_qo, 4, this._fill, new Int16Array(bo), new Uint8Array(bo), 0);
    quadsToVerts(_qt, 4, this._fill, new Int16Array(bt), new Uint8Array(bt), 0);
    return { vo: new Uint8Array(bo), vt: new Uint8Array(bt), no: _qo.n, nt: _qt.n };
  },
  quads(col, cy) {
    const m = col.mesh && col.mesh[cy];
    return !m ? null : m.vo ? { vo: m.vo, vt: m.vt } : { vo: m.g.mesh.read(m.oo, m.no * 16), vt: m.g.mesh.read(m.ot, m.nt * 16) };
  },
  populate() {
    const ft = this.ft; if (!ft || (this.opt && this.opt.hole)) return;
    const kept = (cx, cz) => {
      const a = cx >> 2, b = cz >> 2;
      return Math.abs(a - ft[0]) <= 2 && Math.abs(b - ft[1]) <= 2 || !!this.xkeep && this.xkeep.has(ckey(a, b)) || this.lead.has(ckey(a, b));
    };
    const i0 = Math.floor((ft[0] * TILE - 160) / SLOT), i1 = Math.floor((ft[0] * TILE + TILE + 160) / SLOT);
    for (let si = i0; si <= i1; si++) {
      if (this.popped.has(si) || !this.T.built(si)) continue;
      const s = this.slot(si);
      if (s.pop) continue;
      const sz = s.shop ? 104 : (s.P ? s.P.maxZ + 4 : SLOT);
      const cx0 = s.x0 >> 4, cx1 = (s.x0 + s.sx - 1) >> 4, cz1 = (sz - 1) >> 4;
      if (!kept(cx0, 0) || !kept(cx1, 0) || !kept(cx0, cz1) || !kept(cx1, cz1)) continue;
      let gen = 0;
      for (let cz = 0; cz <= cz1; cz++) for (let cx = cx0; cx <= cx1; cx++) {
        if (!this.cols.has(ckey(cx, cz))) { this.need(cx, cz, LODW.due + gen * .05); gen++; }
      }
      if (gen) return;
      const insts = this.slotInsts(s);
      Net.mute++;
      try {
        for (const i of insts) {
          if (i && !(Net.gone.size && Net.gone.has(Net.ik(i.id, i.x + s.x0, i.y + this.ly, i.z, i.r, i.h)))) {
            this.addInst(makeInst(i.it, i.x + s.x0, i.y + this.ly, i.z, i.r, i.slots, i.vo, i.h));
          }
        }
      } finally { Net.mute--; }
      s.pop = true; s._insts = null; this.popped.add(s.i); if (typeof Save !== 'undefined') Save.touch();
      return;
    }
  },
  // ---- the land's own queue (29_jobs.js) ----
  jnow() { return now() / 1000; },
  meshDue(k, t) { const c = this.cols.get(k); return !c || !c.todo ? -1e6 : t + this.dueCol(c.cx, c.cz, this.core(c.cx, c.cz)); },
  meshAsk(k) { const t = this.jnow(); this.jq.put(Jobs.key(JOB.mesh, 0, Math.floor(k / 65536) - 32768, k % 65536 - 32768), this.meshDue(k, t), undefined, 1, t); },
  core(cx, cz) { const t = this.ft; return !!t && cx >= t[0] * 4 - 5 && cx <= t[0] * 4 + 8 && cz >= t[1] * 4 - 5 && cz <= t[1] * 4 + 8; },
  hereAsk(cx, cz, p, draw, who) { const t = this.jnow(), j = this.jq.put(Jobs.key(JOB.here, 0, cx, cz), t + p, undefined, who || JOB_WHO.near, t); if (draw) j.d = 1; return j; },
  need(cx, cz, p) {
    const k = ckey(cx, cz); if (this.cols.has(k)) return;
    this.mneed.add(k); if (this.gpend.has(k)) return;
    if (this.genOk(cx, cz, k)) { LodPool.gen(this, cx, cz, p, p < LODW.due); return; }
    this.hereAsk(cx, cz, p, 0, JOB_WHO.near);
  },
  townDue(s) { const dx = s.x - this.px, dz = s.z - this.pz, d = Math.hypot(dx, dz) || 1, k = Math.max(0, d - s.R - TOWN_NEAR) / d; return k ? this.due(this.px + dx * k, this.pz + dz * k, false) : 0; },
  townAsk(s, p) { if (s.plan) return; const t = this.jnow(), key = Jobs.key(JOB.town, 0, s.gx, s.gz); if (!this.jq.has(key)) this.tjn++; this.jq.put(key, t + p, s, 1, t); },
  townOff(s, px, pz) {
    const vs = this.vs, k = clamp(2 - vs / TOWN_FAST, 0, 1), D = vs * TOWN_LEAD * k;
    let dx = s.x - px, dz = s.z - pz; if (!k) return 1e9;
    if (D > 0) { const t = clamp((dx * this.vx + dz * this.vz) / vs, 0, D); dx -= this.vx / vs * t; dz -= this.vz / vs * t; }
    return Math.hypot(dx, dz) - s.R - TOWN_NEAR - TOWN_AHEAD * Math.max(0, 1 - vs / TOWN_FAST);
  },
  townAhead(px, pz) {
    if (!Settle.on || this.opt.hole || (this.T && this.T._fastHz)) return;
    const r = TOWN_NEAR + TOWN_AHEAD + Math.min(this.vs, TOWN_FAST) * TOWN_LEAD, T = this.T;
    for (let gz = Math.floor((pz - r) / ST_G); gz <= Math.floor((pz + r) / ST_G); gz++) {
      for (let gx = Math.floor((px - r) / ST_G); gx <= Math.floor((px + r) / ST_G); gx++) {
        const c = Settle.known(T, gx, gz), s = c && c.s;
        if (s && !s.plan && this.townOff(s, px, pz) < 0 && !this.jq.has(Jobs.key(JOB.town, 0, s.gx, s.gz))) this.townAsk(s, this.townDue(s));
      }
    }
  },
  readyAt(x0, z0, x1, z1) {
    if (this._deferPool) return false;
    if (!this.inf || !this.pid || !LodPool.ok) return true;
    const T = this.T, M = T._stm;
    const rdOk = Roads.ok(T), N = rdOk ? T._rn : null;
    if (typeof Air !== 'undefined' && this === Facts.w && !Air.olTold(T, x0 - AIR_REACH, z0 - AIR_REACH, x1 + AIR_REACH, z1 + AIR_REACH)) return false;   // (the fields whose approaches bound what grows here: Air.ceil)
    if (this === Facts.w && !T.watersTold(x0, z0, x1, z1)) return false;   // (the brook of a square stops at the settlements and the ways of the whole square: Terr.waters)
    for (let gz = Math.floor(z0 / ST_G); gz <= Math.floor(z1 / ST_G); gz++) {
      for (let gx = Math.floor(x0 / ST_G); gx <= Math.floor(x1 / ST_G); gx++) {
        const sk = (gx + 32768) * 65536 + (gz + 32768), sc = M && M.get(sk);
        if (!sc) return false;
        const s = sc.s;
        if (s && !(s.vg || s.wv) && (s.kind === 0 || Weave.on(T, s))) return false;
        const rk = Roads.key(gx, gz);
        if (rdOk) {
          if (!N || !N.cells.has(rk)) return false;
        } else if (!(this.opt.hole || T._fastHz) && !(T._cprep && T._cprep.has(rk))) {
          return false;
        }
      }
    }
    return true;
  },
  tryCol(cx, cz, j) {
    const t = this.jnow();
    if (!this.pid || !LodPool.ok || this.T.hole || this.T._fastHz) {
      this.own(cx, cz);
      return 0;
    }
    if (j.w0 === undefined) j.w0 = t; else if (t - j.w0 > HERE_WAIT.max) { this.heldOut++; this.own(cx, cz); return 0; }
    const w = this.rwant; if (w && Roads.lacks(this, w[0], w[1])) return t + HERE_WAIT.step;
    this.rwant = null;
    const x0 = cx * 16, z0 = cz * 16;
    if (!this.lotCol(cx, cz) && Settle.lack(this, x0 - 32, z0 - 32, x0 + 48, z0 + 48)) return t + HERE_WAIT.step;
    if (this === Facts.w && !this.T.watersTold(x0 - 32, z0 - 32, x0 + 48, z0 + 48)) return t + HERE_WAIT.step;   // (a column made here reads the land round it: the brook of its square is found by a worker, Terr.waters)
    Roads.hold = this.T;
    try { this.own(cx, cz); }
    catch (e) { if (e !== Roads.WAIT) throw e; this.rwant = [e.gx, e.gz]; this.heldN++; Roads.lacks(this, e.gx, e.gz); return t + HERE_WAIT.step; }
    finally { Roads.hold = null; }
    return 0;
  },
  jmake(j, t0, ms) {
    const key = j.key, cx = Jobs.x(key), cz = Jobs.z(key), k = ckey(cx, cz);
    if (Jobs.kind(key) === JOB.town) {
      const s = j.d;
      if (!s || s.plan) { this.tjn--; return; }
      if (LodPool.ok && this.pid) {
        const ro = s.R + 120;
        let wait = Settle.lack(this, s.x - ro, s.z - ro, s.x + ro, s.z + ro) ? 1 : 0;
        if (Roads.ok(this.T)) {
          for (let gz = Math.floor((s.z - ro) / ST_G); gz <= Math.floor((s.z + ro) / ST_G); gz++) {
            for (let gx = Math.floor((s.x - ro) / ST_G); gx <= Math.floor((s.x + ro) / ST_G); gx++) {
              if (Roads.lacks(this, gx, gz)) wait = 1;
            }
          }
        }
        if (wait) return this.jnow() + HERE_WAIT.step;
      }
      const left = Math.max(0, (ms - (now() - t0)) * TOWN_SHARE);
      if (Settle.step(this, s, j.due <= this.jnow() ? Math.max(left, TOWN_RUSH) : left)) { this.tjn--; return; }
      return Math.max(this.jnow(), j.due);
    }
    if (Jobs.kind(key) === JOB.here) {
      if (Jobs.lv(key) === 1) {
        if (this.noGen) return this.jnow() + 1;
        if (Land.fr && this.jn && now() - t0 > ms * .5) return this.jnow() + .5;
        if (Settle.on) {
          const s = Settle.owed(this.T, cx * 16, cz * 16);
          if (s) { const t = this.jnow(), p = Math.max(0, j.due - t); this.townAsk(s, p); return t + p + .001; }
        }
        if (this._bpend === k) this._bpend = null;
        const c = this.cols.get(k);
        if (c && c.mod && !this.peekBase(cx, cz)) { this.putBase(cx, cz, this.gen(cx, cz)); this.jn++; }
        return;
      }
      if (this.noGen && !this.cols.has(k)) return this.jnow() + 1;
      let col = this.cols.get(k);
      if (!col && Settle.on) {
        const s = Settle.owed(this.T, cx * 16, cz * 16);
        if (s) { const t = this.jnow(), p = Math.max(0, j.due - t); this.townAsk(s, p); return t + p + .001; }
      }
      if (!col) { const w = this.tryCol(cx, cz, j); if (w) return w; col = this.cols.get(k); this.hereN++; GENW.no++; }
      if (j.d && !col.ready && !col.todo) {
        if (GENW.on && LodPool.ok && this.pid) { col.todo = LNCY; this.gwait.add(k); this.gtest(cx, cz, k); }
        else this.queueColMesh(col, k);
      }
      this.gcheck(cx, cz); return;
    }
    const col = this.cols.get(k), D = this.dirty;
    if (!col) { for (let cy = 0; cy < LNCY; cy++) D.delete(k * 32 + cy); return; }
    let miss = 0; const t = this.jnow(), p = Math.max(0, j.due - t);
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
      if ((dx || dz) && !this.cols.has(ckey(cx + dx, cz + dz))) { miss++; if (!this.noGen) this.need(cx + dx, cz + dz, p); }
    }
    if (miss && this.noGen) return t + 1;
    if (miss) { this.meshWait++; return t + p + .001; }
    for (let cy = 0; cy < LNCY; cy++) if (D.has(k * 32 + cy)) {
      if (now() - t0 > ms && this.jn) return t + p;
      D.delete(k * 32 + cy); this.meshChunk(col, cy); this.jn++;
    }
  },
  jaim(kept) {
    const Q = this.jq, t = this.jnow(); if (!Q.size) return;
    const tr = TOWN_NEAR + TOWN_AHEAD + Math.min(this.vs, TOWN_FAST) * TOWN_LEAD + TOWN_GONE;
    this.tjn -= Q.cutIf(j => Jobs.kind(j.key) === JOB.town && !j.d.pj && Math.hypot(this.px - j.d.x, this.pz - j.d.z) > j.d.R + tr);
    Q.cutIf(j => Jobs.kind(j.key) === JOB.here && this.noGen && !(j.w & JOB_WHO.near)
      || Jobs.kind(j.key) === JOB.here && !kept(Jobs.x(j.key) >> 2, Jobs.z(j.key) >> 2) && !this.gnear(Jobs.x(j.key), Jobs.z(j.key)) && !this.mneed.has(ckey(Jobs.x(j.key), Jobs.z(j.key))));
    for (const j of Q.h.slice()) {
      const cx = Jobs.x(j.key), cz = Jobs.z(j.key), kd = Jobs.kind(j.key);
      if (kd === JOB.mesh) Q.aim(j.key, this.meshDue(ckey(cx, cz), t));
      else if (kd === JOB.town) Q.aim(j.key, t + this.townDue(j.d));
      else Q.aim(j.key, t + this.dueCol(cx, cz, this.core(cx, cz)));
    }
  },
  remesh(ms) {
    if (!this.jq.size && !this.gdirty.size) return true;
    const t0 = now(), end = ms + JOB_OVER * ms; this.jn = 0;
    this.jq.run(ms, j => this.jmake(j, t0, j.due <= this.jt + LODW.due ? end : ms), now, this.jt = this.jnow(), JOB_OVER * ms, LODW.due);
    MeshW.flush();
    for (const gk of this.gdirty) this.buildGroup(gk);
    this.gdirty.clear();
    return !this.dirty.size;
  },
  // ---- loading around the player ----
  extra(tx, tz) {
    const list = [], seenX = new Set(), px = this.px, pz = this.pz, fx = this.fx, fz = this.fz, r = this.lodR(0), rm = this.lodR(1) * .9;
    const prevTun = !!this.tun;
    this.tun = (!this.opt.hole && !this.noX && !this.noGen && typeof Cover !== 'undefined' && Cover.focus)
      ? Cover.focus(this, px, this.ey != null ? this.ey : this.py + 6, pz, fx, fz) : null;
    const tunSig = this.tun ? this.tun.n0.size * 1024 + this.tun.n1.size : -1;
    if (!!this.tun !== prevTun || tunSig !== this._tunSig) { this._tunSig = tunSig; this.lplan = null; }
    if (this.tun) {
      for (const [ax, az, d] of this.tun.x0) {
        if (Math.max(Math.abs(ax - tx), Math.abs(az - tz)) < 2) continue;
        seenX.add(ckey(ax, az));
        list.push([ax, az, d * .42, true]);
      }
    }
    const n = this.opt.hole ? 2 : this.noX ? 1 : Math.min(16, Math.max(4, Math.ceil(r * 1.2 / TILE)));
    const ey = this.ey != null && !this.mapR && !this.keepT ? this.ey : -1e9;   // (the map looks straight down from any height, a preview has no eye: the round of the plan)
    for (let k = -n; k <= n; k++) for (let i = -n; i <= n; i++) {
      if (Math.max(Math.abs(i), Math.abs(k)) < 2 || seenX.has(ckey(tx + i, tz + k))) continue;
      const x0 = (tx + i) * TILE, z0 = (tz + k) * TILE, dx = x0 + TILE / 2 - px, dz = z0 + TILE / 2 - pz, d = Math.hypot(dx, dz);
      const dn = Math.hypot(Math.max(x0 - px, 0, px - x0 - TILE), Math.max(z0 - pz, 0, pz - z0 - TILE));
      const df = Math.hypot(Math.max(px - x0, x0 + TILE - px), Math.max(pz - z0, z0 + TILE - pz));
      if (this.opt.hole) {
        const hb = this.T.hutBox();
        if (hb && x0 <= hb[2] && x0 + TILE > hb[0] && z0 <= hb[3] && z0 + TILE > hb[1]) list.push([tx + i, tz + k, d, true]);
        else if (df <= rm && dn <= r * 1.2 && z0 < SLOT && z0 + TILE > 0 && (this.T.built(Math.floor(x0 / SLOT)) || this.T.built(Math.floor((x0 + TILE - 1) / SLOT)))) {
          list.push([tx + i, tz + k, d, dn < r]);
        }
        continue;
      }
      const dm = ey > -1e8 ? Own.d3(dn, ey, this.matTop(tx + i, tz + k)) : dn;   // to the matter of the tile, not to its place on the plan
      if (df > rm || dm > r * 1.2) continue;
      const f = (dx * fx + dz * fz) / d;
      list.push([tx + i, tz + k, d * (f > .5 ? 1 : f > 0 ? 1.7 : 3.2), dm < r]);
    }
    list.sort((a, b) => a[2] - b[2]);
    const keep = new Set(); for (const t of list) keep.add(ckey(t[0], t[1]));
    if (this.xkeep) for (const k of this.xkeep) if (!keep.has(k)) { this.xdrop = true; break; }
    this.xt = list.filter(t => t[3]); this.xkeep = keep;
  },
  trim() {
    const px = this.px, pz = this.pz, far = (x0, z0, x1, z1) => Math.hypot(Math.max(x0 - px, 0, px - x1), Math.max(z0 - pz, 0, pz - z1));
    const maxFb = this.hi ? 360 : 1000;
    for (const [k, b] of this.fb) if (far(b.x0, b.z0, b.x1, b.z1) > maxFb) { b.mesh.free(); this.fb.delete(k); this.fgone.add(k); }
    for (const k of this.fgone) if (this.ffar(k) < 900) { this.fgone.delete(k); this.fdirty.add(k); }
    if (this.slots.size > 48) { const i0 = Math.floor(px / SLOT); for (const [i, s] of this.slots) if (!s.w && Math.abs(i - i0) > 20) this.slots.delete(i); }
    if (this.T) {
      const sh = Mem.share();
      if (typeof Settle !== 'undefined' && Settle.fit) Settle.fit(this.T, sh * ST_KEEP.part);
      if (typeof Roads !== 'undefined' && Roads.fit) Roads.fit(this.T, sh * RD_KEEP.part);
    }
  },
  lotIn() { const l = this.lot, C = this.cols; for (let cz = -1; cz <= ((l.sz - 1) >> 4) + 1; cz++) for (let cx = -1; cx <= ((l.sx - 1) >> 4) + 1; cx++) if (!C.has(ckey(cx, cz))) return false; return true; },   // the columns of the lot and the ring round them are here
  lotCol(cx, cz) { const z0 = cz * 16, x0 = cx * 16; return z0 < this.lot.sz && z0 + 15 >= 0 && x0 < this.lot.sx && x0 + 15 >= 0; },
  have(cx, cz, p, here) {
    const k = ckey(cx, cz); if (this.cols.has(k)) return 1;
    this.held.add(ckey(cx >> 2, cz >> 2));
    if (here) { this.col(cx, cz); return 3; }
    return this.gpend.has(k) ? 2 : !this.genOk(cx, cz, k) ? -1 : LodPool.gen(this, cx, cz, p || 0) ? 2 : 0;
  },
  release() { if (this.held.size) { this.held.clear(); this.xdrop = true; } },
  genOk(cx, cz, k) {
    return GENW.on && LodPool.ok && !!this.pid && (!!this.lotOut || !this.lotCol(cx, cz) || !!this.opt.hole)
      && !this.hot(cx, cz) && !this.gbad.has(k);
  },
  hot(cx, cz) { const x0 = cx * 16 - 16, z0 = cz * 16 - 16; return Lava.over(Lava.pic, x0, z0, x0 + 48, z0 + 48) || Fire.over(x0, z0, x0 + 48, z0 + 48); },
  gotGen(J, m, wk) {
    let M = this.gmaps.get(wk);
    if (!M) { M = { map: new Uint16Array(65536), lo: 65536 }; for (let i = 0; i < this.wpal; i++) M.map[i] = i; this.gmaps.set(wk, M); }
    if (m.add) for (let i = 0; i < m.add.length; i++) { const a = m.at + i, id = M.map[a] = this.bid(m.add[i][0], m.add[i][1]); if (id !== a && a < M.lo) M.lo = a; }
    const k = J.g; if (this.gpend.get(k) !== m.j) return;
    this.gpend.delete(k);
    const need = this.gneed.delete(k);
    if (!m.bad && this.hot(J.cx, J.cz)) m.bad = 'hot';
    if (m.bad && m.bad.startsWith('failed: ') && !m.told) Guard.fail('worker:column', Object.assign(new Error(m.bad.split('\n')[0]), { stack: m.bad }));
    if (m.bad) { if (m.bad !== 'hot') this.gbad.add(k); if (need) this.queue.unshift([J.cx, J.cz, 0]); this.gcheck(J.cx, J.cz); return; }
    let col = this.cols.get(k);
    if (!col) {
      if (GENW.tap) {
        const unp = this.unpackWorkerCol(m, M, true);
        return GENW.tap(k, unp.ch, m);
      }
      const t = this.ft, tk = ckey(J.cx >> 2, J.cz >> 2);
      const farAway = !need && !this.mneed.delete(k) && !this.gnear(J.cx, J.cz)
        && (!t || (Math.abs((J.cx >> 2) - t[0]) > 2 || Math.abs((J.cz >> 2) - t[1]) > 2)
          && !(this.xkeep && this.xkeep.has(tk)) && !this.lead.has(tk) && !this.held.has(tk) && !this.rway.has(tk));
      if (farAway) return;
      const asRaw = !m.directCold && (Grass.byCol.size > 0 || need || this.tick < COLD.age);
      const unp = this.unpackWorkerCol(m, M, asRaw);
      col = {
        cx: J.cx, cz: J.cz, key: k, ch: unp.ch, z: unp.z, occ: null, mod: 0, mesh: null,
        todo: 0, ready: false, t: this.tick, wt: this.tick, fT: J.T,
        top: m.top || null, yMin: m.yMin ?? LSY, yMax: m.yMax ?? -1, sumOk: m.top ? 1 : 0, ver: new Uint32Array(LNCY),
      };
      if (!col.sumOk) Vox.sumCol(col);
      if (this._pendBricks && this._pendBricks.has(k)) this._applyPendBricks(col, k);
      const o = this.occs.get(k); if (o) { col.occ = o; this.occs.delete(k); }
      this.cols.set(k, col); this.genMs += m.ms; this.genN++;
      if (Grass.byCol.size) Grass.got(this, col);
    }
    if (need && !col.ready && !col.todo) { col.todo = LNCY; this.gwait.add(k); }
    this.gcheck(J.cx, J.cz);
  },
  gotBase(J, m, wk) {
    let M = this.gmaps.get(wk);
    if (!M) { M = { map: new Uint16Array(65536), lo: 65536 }; for (let i = 0; i < this.wpal; i++) M.map[i] = i; this.gmaps.set(wk, M); }
    if (m.add) for (let i = 0; i < m.add.length; i++) { const a = m.at + i, id = M.map[a] = this.bid(m.add[i][0], m.add[i][1]); if (id !== a && a < M.lo) M.lo = a; }
    const k = J.g;
    if (this._bpend === k) this._bpend = null;
    if (m.bad) {
      if (m.bad !== 'hot') this.gbad.add(k);
      if (this.jq && typeof Jobs !== 'undefined') {
        this._bpend = k; const t = this.jnow();
        this.jq.put(Jobs.key(JOB.here, 1, J.cx, J.cz), t + 20, undefined, JOB_WHO.held, t);
      }
      return;
    }
    const unp = this.unpackWorkerCol(m, M, true);
    const col = { cx: J.cx, cz: J.cz, ch: unp.ch, top: m.top || null, yMin: m.yMin ?? LSY, yMax: m.yMax ?? -1, sumOk: m.top ? 1 : 0, ver: new Uint32Array(LNCY) };
    if (!col.sumOk) Vox.sumCol(col);
    this.putBase(J.cx, J.cz, col);
  },
  gcheck(cx, cz) { for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) { const k = ckey(cx + dx, cz + dz); if (this.gwait.has(k)) this.gtest(cx + dx, cz + dz, k); } },
  gnear(cx, cz) { for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) if (this.gwait.has(ckey(cx + dx, cz + dz))) return true; return false; },
  gtest(cx, cz, k) {
    let ok = true;
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
      if (!dx && !dz) continue;
      const x = cx + dx, z = cz + dz, nk = ckey(x, z); if (this.cols.has(nk)) continue;
      if (this.gpend.has(nk)) { ok = false; continue; }
      if (this.genOk(x, z, nk)) {
        const t = this.ft, Q = this.queue;
        const p = t && Math.abs((cx >> 2) - t[0]) <= 1 && Math.abs((cz >> 2) - t[1]) <= 1 ? this.dueCol(cx, cz, true) : this.due(cx * 16 + 8, cz * 16 + 8, true);
        if (!(Q.length && Q[0] && Q[0][3] < p)) LodPool.gen(this, x, z, p);
        ok = false; continue;
      }
      this.hereAsk(x, z, this.dueCol(cx, cz, this.core(cx, cz)), 0, JOB_WHO.near); ok = false;
    }
    if (!ok) return;
    this.gwait.delete(k);
    const col = this.cols.get(k);
    if (col) this.queueColMesh(col, k);
  },
  vel(px, pz, t) {
    if (this.vT == null) { this.vT = t; this.vpx = px; this.vpz = pz; }
    const dt = (t - this.vT) / 1000;
    if (dt >= .05) {
      let ix = (px - this.vpx) / dt, iz = (pz - this.vpz) / dt;
      if (dt > 1 || ix * ix + iz * iz > LEAD.jump * LEAD.jump) ix = iz = 0;
      const a = Math.min(1, dt * 4);
      this.vx += (ix - this.vx) * a; this.vz += (iz - this.vz) * a; this.vs = Math.hypot(this.vx, this.vz);
      this.vT = t; this.vpx = px; this.vpz = pz;
    }
    const wk = this.wayTiles(t) * 2 ** 40;
    const S = this.lead; S.clear(); if (this.vs < LEAD.v0 || this.noGen || this.opt.hole) return wk;
    const D = Math.min(LEAD.max, this.vs * LEAD.t), ux = this.vx / this.vs, uz = this.vz / this.vs; let a = 0, b = 0;
    for (let d = 32; d <= D; d += 32) {
      a = Math.floor((px + ux * d) / TILE); b = Math.floor((pz + uz * d) / TILE);
      for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) S.add(ckey(a + i, b + j));
    }
    return wk + (S.size ? ckey(a, b) * 64 + (S.size & 63) + 1 : 0);
  },
  wayTiles(t) {
    const R = this.road, M = this.rway;
    if (!R || !R.l || t - R.t > RIDE.old || this.noGen) { if (M.size) { M.clear(); this.wl = null; this.wayN++; } return M.size ? (this.wayN & 1023) + 1 : 0; }
    if (R.l === this.wl && R.s >= this.ws && R.s - this.ws < RIDE.every) return (this.wayN & 1023) + 1;
    this.wl = R.l; this.ws = R.s; this.wayN++; M.clear();
    const l = R.l, D = Math.min(R.D, l.L - R.s);
    for (let d = 0; d <= D + RIDE.step; d += RIDE.step) {
      const a = Navi.at(l, Math.min(l.L, R.s + d)), nx = Math.cos(a.yaw), nz = -Math.sin(a.yaw);
      for (const o of [-RIDE.side, 0, RIDE.side]) { const k = ckey(Math.floor((a.x + nx * o) / TILE), Math.floor((a.z + nz * o) / TILE)); if (!M.has(k)) M.set(k, d); }
    }
    return (this.wayN & 1023) + 1;
  },
  due(x, z, core) {
    const dx = x - this.px, dz = z - this.pz, d = Math.hypot(dx, dz) || 1, s = this.vs, to = s > 1 ? Math.max(0, (dx * this.vx + dz * this.vz) / (d * s)) : 0;
    if (this.tun && this.tun.x0Set.has(ckey(Math.floor(x / TILE), Math.floor(z / TILE)))) return d * .55 / (LEAD.vref + s * to);
    const c = this.vcam; let f = (dx * this.fx + dz * this.fz) / d;
    if (c && !core) f = this.seen(x - 8, z - 8, x + 8, z + 8) ? 1 : (x - c.eye[0]) * c.f[0] + (z - c.eye[2]) * c.f[2] > 0 ? .25 : -1;
    return d * (core || f > .5 ? 1 : f > 0 ? 1.7 : 3.2) / (LEAD.vref + s * to);
  },
  dueAll() { return Math.max(clamp((Math.max(this.lodR(0), Math.min(this.farR(), 700)) * 1.2 + 2 * TILE) * 3.2 / LEAD.vref, LODW.late + 1, 90), (this._maxDue || 0) + 1); },
  dueCol(cx, cz, core) {
    const x = cx * 16 + 8, z = cz * 16 + 8, u = this.due(x, z, core);
    return core && this.vs <= LEAD.v0 ? Math.min(u, LODW.due * (.2 + .7 * Math.min(1, Math.hypot(x - this.px, z - this.pz) / 192))) : u;
  },
  genFeed() {
    const Q = this.queue; if (!Q.length || !this.pid || !LodPool.ok || this.noGen) return;
    let took = 0;
    for (let i = 0; i < Q.length && i < 96; i++) {
      const q = Q[i], k = ckey(q[0], q[1]);
      if (!q || this.cols.has(k) || !this.genOk(q[0], q[1], k)) continue;
      if (!this.gpend.has(k) && !LodPool.gen(this, q[0], q[1], q[3])) break;
      if (!q[4]) this.gneed.add(k); Q[i] = null; took++;
    }
    if (took) this.queue = Q.filter(Boolean);
  },
  plan(t) {
    this.qT = t; const W = [], seen = new Set(), tx = this.ft[0], tz = this.ft[1], px = this.px, pz = this.pz, q = [], c0 = tx * 4 - 5, d0 = tz * 4 - 5;
    const add = (a, b) => { const k = ckey(a, b); if (!seen.has(k)) { seen.add(k); W.push([a, b, W.length < 9]); } };
    if (this.opt.hole) {
      const txA = Math.floor((px - TILE / 2) / TILE), tzA = Math.floor((pz - TILE / 2) / TILE);
      for (let b = 0; b <= 1; b++) for (let a = 0; a <= 1; a++) add(txA + a, tzA + b);
      for (const x of this.xt) add(x[0], x[1]);
      const pad = [[txA - 1, tzA], [txA + 2, tzA], [txA, tzA - 1], [txA + 1, tzA - 1]];
      for (let i = 0; i < pad.length && W.length < 7; i++) add(pad[i][0], pad[i][1]);
    } else if (this.T && this.T._fastHz) {
      add(tx, tz);
      if (!this.noGen) { for (const k of this.lead) add(Math.floor(k / 65536) - 32768, k % 65536 - 32768); for (const x of this.xt) add(x[0], x[1]); }
    } else {
      for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) add(tx + a, tz + b);
      if (!this.noGen) { for (const k of this.lead) add(Math.floor(k / 65536) - 32768, k % 65536 - 32768); for (const x of this.xt) add(x[0], x[1]); }
    }
    this.want = W; this.wantK = seen;
    if (!this.noGen) for (const [a, b, core] of W) for (let cz = b * 4; cz < b * 4 + 4; cz++) for (let cx = a * 4; cx < a * 4 + 4; cx++) {
      const k = ckey(cx, cz), c = this.cols.get(k);
      if (c ? c.ready || c.todo : this.gneed.has(k) && this.gpend.has(k)) continue;
      const x = cx * 16 + 8, z = cz * 16 + 8;
      q.push([cx, cz, Math.hypot(x - px, z - pz), this.dueCol(cx, cz, core || cx >= c0 && cx <= c0 + 13 && cz >= d0 && cz <= d0 + 13)]);
    }
    if (!this.noGen && this.rway.size) {
      const v = LEAD.vref + Math.max(this.vs, this.road ? this.road.v || 0 : 0);
      for (const [k, d] of this.rway) {
        if (seen.has(k)) continue;
        const a = Math.floor(k / 65536) - 32768, b = k % 65536 - 32768;
        for (let cz = b * 4; cz < b * 4 + 4; cz++) for (let cx = a * 4; cx < a * 4 + 4; cx++) {
          const ck = ckey(cx, cz); if (this.cols.has(ck) || this.gpend.has(ck)) continue;
          const x = cx * 16 + 8, z = cz * 16 + 8, e = Math.hypot(x - px, z - pz);
          q.push([cx, cz, e, Math.max(d, e) / v, 1]);
        }
      }
    }
    if (this.gpend.size && LodPool.ok) {
      const ft = this.ft, fx = this.fx || 0, fz = this.fz || 0;
      const fast = this.hi || Math.hypot(this.vx || 0, this.vz || 0) > 15;
      for (const [k, j] of this.gpend) {
        const cx = Math.floor(k / 65536) - 32768, cz = k % 65536 - 32768, a = cx >> 2, b = cz >> 2, tk = ckey(a, b);
        if (seen.has(tk)) { LodPool.aim(j, this.dueCol(cx, cz, this.core(cx, cz))); continue; }
        if (fast && (fx !== 0 || fz !== 0)) {
          const x = cx * 16 + 8 - px, z = cz * 16 + 8 - pz, d = Math.hypot(x, z);
          if (d > 48 && (x * fx + z * fz) / d < -0.15) { LodPool.cut(j); continue; }
        }
        if (this.mneed.has(k) || this.gnear(cx, cz) || Math.abs(a - ft[0]) <= 2 && Math.abs(b - ft[1]) <= 2
          || this.xkeep && this.xkeep.has(tk) || this.lead.has(tk) || this.held.has(tk) || this.rway.has(tk)) continue;
        LodPool.cut(j);
      }
    }
    if (this.kq) this.jaim(this.kq);
    q.sort((a, b) => a[3] - b[3]); this.queue = q;
  },
  // the top of whatever stands in a tile of exact voxels, by the finest thing known of it: its built columns, else the finest far tile
  // over it (its box holds the houses and the crowns), else the ground with the margin of what may stand on it
  matTop(tx, tz) {
    let t = -1, n = 0;
    for (let k = 0; k < 4; k++) for (let i = 0; i < 4; i++) { const c = this.cols.get(ckey(tx * 4 + i, tz * 4 + k)); if (c && c.sumOk && c.yMax >= 0) { n++; if (c.yMax + 1 > t) t = c.yMax + 1; } }
    if (n === 16) return t;
    for (let k = 0; k < LODN; k++) { const l = this.lods[k].get(ckey(tx >> k, tz >> k)); if (l && l.y1 != null) return Math.max(t, l.y1); }
    const T = this.T, x = tx * TILE + TILE / 2, z = tz * TILE + TILE / 2;
    return Math.max(t, Math.max(T.pool || 0, WL, this.readyAt(x, z, x, z) ? T.at(x, z) : T.natC(x, z)) + AL_UP);
  },
  // no matter of the land is within the reach of the exact voxels (Own.d3): the eye is over everything that stands round it. Measured
  // to the tops of what stands, never to the ground: beside the upper storeys of a tower the eye is as near to a wall as in a street
  aloft(ex, ey, ez) {
    if (this.opt.hole || !this.inf) return this.hi = false;
    const r = this.lodR(0), a = this.hiA || (this.hiA = [1e9, 1e9, -1e9, 0, 0]);
    if (Math.abs(ex - a[0]) > 16 || Math.abs(ez - a[1]) > 16 || Math.abs(r - a[3]) > 4 || this.tick - a[4] > 15 || this.tick < a[4]) {
      const tx = Math.floor(ex / TILE), tz = Math.floor(ez / TILE), n = Math.ceil(r / TILE); let H = -1e9;
      for (let k = -n; k <= n; k++) for (let i = -n; i <= n; i++) {
        const x0 = (tx + i) * TILE, z0 = (tz + k) * TILE, dn = Math.hypot(Math.max(x0 - ex, 0, ex - x0 - TILE), Math.max(z0 - ez, 0, ez - z0 - TILE));
        if (dn < r) H = Math.max(H, Own.clear(dn, this.matTop(tx + i, tz + k), r));
      }
      a[0] = ex; a[1] = ez; a[2] = H; a[3] = r; a[4] = this.tick;
    }
    return this.hi = ey > a[2] + (this.hi ? 0 : r * .15);
  },
  update(px, py, pz, ms, fx, fz) {
    this.px = px; this.py = py; this.pz = pz;
    const par = LodPool.use(this);
    if (!(++this.tick % COLD.every)) this.cool();
    Sea.tick(this, px, pz, 1);
    const t0 = now(), tx = Math.floor(px / TILE), tz = Math.floor(pz / TILE);
    if (fx != null) { this.fx = fx; this.fz = fz; }
    const lk = this.vel(px, pz, t0);
    if (!(this.xtick = (this.xtick + 1) % 12) || Math.hypot(px - this.xpx, pz - this.xpz) > 24 || Math.hypot(this.fx - (this._xfx || 0), this.fz - (this._xfz || 0)) > .18) {
      this.xpx = px; this.xpz = pz; this._xfx = this.fx; this._xfz = this.fz; this.extra(tx, tz); this.qT = 0;
    }
    if (!this.ft || this.ft[0] !== tx || this.ft[1] !== tz || this.xdrop || this.ftG !== !!this.noGen || this.lk !== lk) {
      this.xdrop = false; this.ftG = !!this.noGen; this.lk = lk; this.qT = 0;
      this.ft = [tx, tz];
      const kt = this.keepT;
      const kept = (a, b) => Math.abs(a - tx) <= 2 && Math.abs(b - tz) <= 2 || !!this.xkeep && this.xkeep.has(ckey(a, b))
        || this.lead.has(ckey(a, b)) || this.held.has(ckey(a, b)) || this.rway.has(ckey(a, b))
        || !!kt && Math.abs(a - kt[0]) <= 2 && Math.abs(b - kt[1]) <= 2;
      for (const [k, c] of this.cols) {
        const a = c.cx >> 2, b = c.cz >> 2; if (kept(a, b)) continue;
        if (c.mesh || c.todo) {
          if (c.mesh) this.gdirty.add(ckey(c.cx >> 1, c.cz >> 1));
          c.mesh = null; c.ready = false; c.todo = 0; this.gwait.delete(k);
          for (let cy = 0; cy < LNCY; cy++) this.dirty.delete(k * 32 + cy);
        }
        let nb = false; const i = c.cx & 3, j = c.cz & 3;
        for (let db = j === 0 ? -1 : 0; db <= (j === 3 ? 1 : 0) && !nb; db++) {
          for (let da = i === 0 ? -1 : 0; da <= (i === 3 ? 1 : 0); da++) if ((da || db) && kept(a + da, b + db)) { nb = true; break; }
        }
        if (!nb && !c.mod) this.dropCol(k, c);
      }
      this.lastCol = null; this.trim(); this.kq = kept; this.mneed.clear();
    }
    if (!this.qT || (this.vs > 8 && t0 - this.qT > 250)) this.plan(t0);
    const gw = GENW.on && LodPool.ok && !!this.pid;
    if (this.gwait.size) for (const k of this.gwait) {
      const c = this.cols.get(k);
      if (!c || !c.todo) { this.gwait.delete(k); continue; }
      this.gtest(c.cx, c.cz, k);
    }
    const Q = this.queue, held = [];
    let qi = 0, full = false, hn = this.jq.size - this.dirty.n.size - this.tjn;
    const busy = this.dirty.size >= 400;
    while (qi < Q.length && now() - t0 < ms) {
      const q = Q[qi++], k = ckey(q[0], q[1]), has = this.cols.has(k);
      if (busy && q[3] >= LODW.late) { held.push(q); continue; }
      if (!has && this.gpend.has(k)) { if (!q[4]) this.gneed.add(k); continue; }
      if (!has && this.jq.has(Jobs.key(JOB.here, 0, q[0], q[1]))) continue;
      if (!has && this.genOk(q[0], q[1], k)) {
        if (full && q[2] > GENW.near) { held.push(q); continue; }
        if (LodPool.gen(this, q[0], q[1], q[3], q[2] <= GENW.near)) { if (!q[4]) this.gneed.add(k); continue; }
        full = true;
        held.push(q); continue;
      }
      if (q[4]) { if (!has) { if (q[3] < LODW.late || hn++ < HERE_AHEAD) this.hereAsk(q[0], q[1], q[3], 0, JOB_WHO.way); else held.push(q); } continue; }
      if (!has) {
        const due = (!this._idle && (this.opt.hole || this.T._fastHz)) ? 0 : q[3];
        if (due < LODW.late || hn++ < (this.T._fastHz ? 64 : HERE_AHEAD)) this.hereAsk(q[0], q[1], due, 1, JOB_WHO.plan);
        else held.push(q);
        continue;
      }
      const col = this.cols.get(k);
      if (col.ready || col.todo) continue;
      if (gw) { col.todo = LNCY; this.gwait.add(k); this.gtest(q[0], q[1], k); }
      else this.queueColMesh(col, col.key);
    }
    if (qi) this.queue = held.length ? held.concat(Q.slice(qi)) : Q.slice(qi);
    LodPool.flush();
    const done = this.remesh(Math.max(2, ms - (now() - t0)));
    if (par) { StShare.tick(this, px, pz); FarShare.tick(this); RdShare.tick(this); MemoShare.tick(this); Settle.warm(this, px, pz); Roads.warm(this, px, pz); }
    this.townAhead(px, pz);
    {
      const P = this.lplan;
      if (P && (this.hzMoved(P) || this.jnow() - this.lplanT > LOOK.every && this.lookMoved(P))) { this.lplan = null; this.xtick = -1; }
    }
    {
      const P = this.lplan;
      const stale = !P || (P[5] | 0) !== (this.lodU | 0)
        || this.lodU && (Math.abs(P[6] / this.mapH[0] - 1) > .03 || Math.abs(P[7] / this.mapH[1] - 1) > .03)
        || Math.hypot(P[0] - px, P[1] - pz) > 16 || Math.abs(P[2] / this.lodC - 1) > .03
        || Math.abs(P[3] / this.farR() - 1) > .03 || (!this.ltodo.length && !this.lloc.length && !this.lpend.size && ++P[4] > 40);
      if (stale) this.lodPlan();
    }
    let n = 0;
    if (par) n = this.lodPump(ms, t0) + this.lpend.size + this.lready.length + this.lloc.length;
    else { const lim = done && !this.queue.length ? ms : ms * .4; while ((!n || now() - t0 < lim) && n < 24 && this.lodStep()) n++; }
    if (this.modPump()) n++;
    let more = false;
    if (done && !this.queue.length && !this.noGen) {
      for (const t of this.want) if (!this.fineReady(t[0], t[1])) { more = true; break; }
      if (more && t0 - this.qT > 100) this.qT = 0;
    }
    this._idle = done && !this.queue.length && !n && !more && !this.gpend.size && !this.gwait.size;
    if (done) this.populate();
    return done && !this.queue.length;
  },
});

Land.prototype.bid = World.prototype.bid;
for (const k of ['update', 'remesh', 'lightTick']) {
  const f = Land.prototype[k];
  Land.prototype[k] = function () { this.sg++; try { return f.apply(this, arguments); } finally { this.sg--; } };
}
// where the window of light S stands for a player at (px, py, pz) moving at (vx, vz) of speed vs, and whether a window at lv has to follow
Land.lvo = (S, px, py, pz, vx = 0, vz = 0, vs = 0) => { const fast = vs > 75, lx = fast ? vx / vs * 16 : 0, lz = fast ? vz / vs * 16 : 0, g = v => (Math.floor(v) >> 4) << 4; return [g(px + lx - S.w / 2), clamp(g(py - S.dn), 0, LSY - S.h), g(pz + lz - S.w / 2), fast ? S.st + 16 : S.st]; };
Land.lvm = (S, o, lv) => Math.abs(o[0] - lv.ox) >= o[3] || Math.abs(o[2] - lv.oz) >= o[3] || Math.abs(o[1] - lv.oy) >= S.dy;
Land.fr = 0;
Land.spy = null;
// The home lot in a worker (LodPool.hello → serve1 't: land'): its blocks come as runs and are spread out when the first column of
// the lot is asked of this worker, and given back LOT_IDLE ms after the last one (a worker that makes no column of the lot holds
// the runs only).
const LOT_IDLE = 20000;
Land.wlot = m => ({ pal: m.lp || [null], sx: m.sx, sy: m.sy || 0, sz: m.sz, meta: m.meta, blk: null, rle: m.lr || null, t: 0,
  get(x, y, z) { return this.blk ? this.blk[(y * this.sz + z) * this.sx + x] : 0; } });
Land.wlotUse = (L, lot) => {
  const l = L.lot, t = now();
  if (lot) { if (!l.blk) { const a = l.blk = new Uint16Array(l.sx * l.sy * l.sz), u = l.rle; let o = 0; for (let i = 0; i < u.length; i += 2) { a.fill(u[i + 1], o, o + u[i]); o += u[i]; } } l.t = t; }
  else if (l.blk && t - l.t > LOT_IDLE) l.blk = null;
};
