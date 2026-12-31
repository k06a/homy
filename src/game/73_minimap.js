// ---------- minimap: a round top-down view around the player, an arrow and the distance to the home ----------
// Cheap by design: there is no extra GL pass. The map is a small north-up bitmap (MM_S × MM_S texels) sampled under a strict <1 ms
// frame budget from data already in memory: O(1) column summaries (col.top, Vox.sumCol) near the player, cached 64×64 tile rasters,
// and coarse Lv / Settle.far / T.natC records with stride interpolation while uncached regions warm in workers (never stalling T.at).
const MM_S = 256;
const MM_SEA = [0xd0a34a, 0xc0802f, 0x9f5f1f, 0x824a17];
const MM_LV = [[1, 52, 4], [1.7, 70, 4], [2.6, 92, 4], [2.6, 92, 8], [2.6, 92, 16]];
const MM_TILE = 64, MM_TILE_MAX = 192;

const Minimap = {
  zi: clamp(store.get('mml', 0) | 0, 0, MM_LV.length - 1), sc: 4, R: 52, nf: 0, od: null,
  root: null, cv: null, ctx: null, img: null, out: null, arrow: null, mark: null, dist: null, rc: null, rctx: null, rt: null, rtT: 0, rtD: true,
  rgb: new Uint32Array(MM_S * MM_S), hgt: new Int16Array(MM_S * MM_S), src: new Uint8Array(MM_S * MM_S),
  order: null, nv: 0, fp: 0, rp: 0, ox: 0, oz: 0, w: null, dirty: false, drawT: 0, px: 0, hex: new Map(),
  tiles: new Map(), tileSeed: null,
  lx: NaN, lz: NaN, lyaw: NaN, lday: -1, ltxt: '', lhome: -1,
  build() {
    const inner = `<span class="mmc"><canvas width="${MM_S}" height="${MM_S}"></canvas><canvas class="mmrt" width="${MM_S * 2}" height="${MM_S * 2}"></canvas>` +
      `<i class="mmh">🏠</i><i class="mmh mmy hidden">📍</i></span><i class="mma"></i><i class="mmq hidden"></i><i class="mmp"></i>`;
    const r = this.root = el(`<div id="mm"><button class="mmw" data-act="mm">${inner}</button>` +
      `<div class="mmr"><button class="mmz" data-act="mm-">−</button><b class="mmd"></b><button class="mmz" data-act="mm+">+</button></div></div>`);
    $('#tl', Walk.hud).prepend(r);
    this.cv = $('canvas', r); this.ctx = this.cv.getContext('2d'); this.img = this.ctx.createImageData(MM_S, MM_S); this.out = new Uint32Array(this.img.data.buffer);
    this.arrow = $('.mma', r); this.parrow = $('.mmq', r); this.mark = $('.mmh', r); this.wmark = $('.mmy', r); this.dist = $('.mmd', r);
    this.rc = $('.mmrt', r); this.rctx = this.rc.getContext('2d'); this.btns();
    const n = MM_S * MM_S, c = MM_S / 2 - .5, d = new Float32Array(n), o = Array.from({ length: n }, (_, i) => i);
    for (let q = 0; q < n; q++) d[q] = Math.hypot(q % MM_S - c, Math.floor(q / MM_S) - c);
    o.sort((a, b) => d[a] - d[b]); this.order = new Uint16Array(o); this.od = Float32Array.from(o, q => d[q]);
    addEventListener('resize', () => { this.px = 0; });
  },
  reset(w, p) {
    const lv = MM_LV[this.zi], od = this.od; this.w = w; this.R = lv[1]; this.sc = lv[2]; this.px = 0;
    if (Minimap.tileSeed !== w.seed) { Minimap.tiles.clear(); Minimap.tileSeed = w.seed; }
    $('#tl', Walk.hud).style.setProperty('--mmk', lv[0]); $('#tl', Walk.hud).classList.toggle('big', this.zi > 0);
    this.nv = this.nf = 0;
    while (this.nv < od.length && od[this.nv] <= this.R + 10) this.nv++;
    this.nf = this.nv;
    while (this.nf < od.length && od[this.nf] <= this.R + 24) this.nf++;
    this.src.fill(0); this.fp = this.rp = 0; this.dirty = true; this.lx = NaN; this.hex.clear(); this.rtT = 0; this.rtD = true;
    this.ox = Math.round((p.x / this.sc - MM_S / 2) / 8) * 8; this.oz = Math.round((p.z / this.sc - MM_S / 2) / 8) * 8;
  },
  zoom(d) {
    const n = MM_LV.length, zi = d ? clamp(this.zi + d, 0, n - 1) : (this.zi + 1) % n; if (zi === this.zi) return;
    this.zi = zi; store.set('mml', zi); this.w = null; this.btns(); toast('🗺️ ' + tr('{0} м', '{0} m', Math.round(MM_LV[zi][1] * MM_LV[zi][2] / 5)), 900);
  },
  btns() {
    if (!this.root) return;
    $('[data-act="mm-"]', this.root).classList.toggle('dim', this.zi === 0);
    $('[data-act="mm+"]', this.root).classList.toggle('dim', this.zi === MM_LV.length - 1);
  },
  // 64x64-texel LRU raster tile cache shared across Minimap & BigMap so panning/re-visiting reuses ready rasters in O(1)
  tileOf(sc, gx, gz, make) {
    const M = Minimap.tiles;
    if (Minimap.tileSeed !== this.w.seed) { M.clear(); Minimap.tileSeed = this.w.seed; }
    const tx = gx >> 6, tz = gz >> 6, key = sc + ':' + tx + ':' + tz;
    let t = M.get(key);
    if (t) { M.delete(key); M.set(key, t); return t; }
    if (!make) return null;
    if (M.size >= MM_TILE_MAX) M.delete(M.keys().next().value);
    t = { rgb: new Uint32Array(4096), hgt: new Int16Array(4096), ok: new Uint8Array(4096) };
    M.set(key, t);
    return t;
  },
  shift(nox, noz) {
    const S = MM_S, dx = nox - this.ox, dz = noz - this.oz, src = this.src;
    this.ox = nox; this.oz = noz; this.fp = 0; this.dirty = true;
    if (Math.abs(dx) >= S || Math.abs(dz) >= S) { src.fill(0); return; }
    const off = dz * S + dx; this.rtD = true;
    for (const a of [this.rgb, this.hgt, src]) { if (off > 0) a.copyWithin(0, off); else if (off < 0) a.copyWithin(-off, 0, S * S + off); }
    for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
      const si = i + dx, sj = j + dz;
      if (si < 0 || si >= S || sj < 0 || sj >= S) src[j * S + i] = 0;
    }
  },
  pack(hex) {
    let c = this.hex.get(hex);
    if (c === undefined) { const v = hex2rgb(hex); c = v[2] << 16 | v[1] << 8 | v[0]; this.hex.set(hex, c); }
    return c;
  },
  // Non-blocking coarse landscape sample using T.natC + Settle.known + FarShare/Lv records when readyAt is still warming in workers
  sampleCoarse(w, x, z, sc) { const T = w.T; T.blind = w; try { return this.coarse(w, x, z, sc); } finally { T.blind = null; } },
  coarse(w, x, z, sc) {
    const T = w.T, B = w.B, q0 = T.q, w0 = WL;
    T.q = Math.max(16, sc);
    const h = T.natC(x, z), wl = Math.max(T.pool || 0, WL);
    T.q = q0; WL = w0;
    let y = Math.floor(h), id = 0, sd = 0;
    // Check shared Settle.far / Settle.known records or Lv rank records already held in memory without blocking
    const gx = Math.floor(x / ST_G), gz = Math.floor(z / ST_G);
    const kc = typeof Settle !== 'undefined' && Settle.known ? Settle.known(T, gx, gz) : null, st = kc && kc.s;
    if (st && Math.hypot(x - st.x, z - st.z) < st.R) {
      const fr = T._fr && T._fr.get((gx + 32768) * 65536 + (gz + 32768));
      if (fr && fr.bx !== undefined && x >= fr.bx && z >= fr.bz && x < fr.bx + fr.bw * 4 && z < fr.bz + fr.bh * 4) {
        const sv = fr.s && fr.s[((z - fr.bz) >> 2) * fr.bw + ((x - fr.bx) >> 2)];
        if (sv && fr.p && fr.p[sv]) id = w.bid(fr.p[sv][0], fr.p[sv][1]);
      } else if (st.plan && x >= st.plan.ox && z >= st.plan.oz && x < st.plan.ox + st.plan.S && z < st.plan.oz + st.plan.S) {
        id = st.plan.lf[st.plan.m[(z - st.plan.oz) * st.plan.S + x - st.plan.ox]] || 0;
      }
    }
    if (!id) {
      if (h < wl && !(sc >= 1024 && !T.sea && !T.pool)) {
        id = T.b === 1 && !T.pool ? B.ice : T.b === 7 ? B.swater : B.water;
        y = wl - 1;
        if (T.sea && sc >= 64 && id === B.water) sd = Math.min(3, Math.floor((wl - h) / 12)) + 1;
      } else if (h < wl) id = w.surf(x, z, wl + 1, 0, T.b, T.m, T.f, T.rk, 0, sc, 0, false);
      else id = w.surf(x, z, h, h > LG + 60 ? 2 : 0, T.b, T.m, T.f, T.rk, T.sand, sc, T.lf, false, T.sea);
    }
    const c = sd ? MM_SEA[sd - 1] : w.pb[id] << 16 | w.pg[id] << 8 | w.pr[id];
    return [c, y];
  },
  // one texel: O(1) col.top summary of a loaded column, cached 64x64 tile raster, coarse non-blocking stand-in, or full landscape sample
  sample(q) {
    const w = this.w, sc = this.sc, i = q % MM_S, j = (q - i) / MM_S;
    const gx = this.ox + i, gz = this.oz + j, x = gx * sc + (sc >> 1), z = gz * sc + (sc >> 1);
    const col = w.cols.get(ckey(x >> 4, z >> 4));
    let c, y = 0;
    if (col) {
      const o = (z & 15) << 4 | (x & 15);
      y = w.topOf(col, o);
      const id = y < 0 ? 0 : w.cell(col, o, y);
      if (y < 0) y = 0;
      c = id ? w.pb[id] << 16 | w.pg[id] << 8 | w.pr[id] : 0x202020;
      if (this.src[q] === 2 && this.rgb[q] === c && this.hgt[q] === y) return false;
      this.src[q] = 2;
      this.rgb[q] = c; this.hgt[q] = y;
      return true;
    }
    if (this.src[q] && this.src[q] !== 3) return false;
    const sub = ((gz & 63) << 6) | (gx & 63), tl = this.tileOf(sc, gx, gz, false);
    if (tl && tl.ok[sub]) {
      this.rgb[q] = tl.rgb[sub]; this.hgt[q] = tl.hgt[sub]; this.src[q] = 1;
      return true;
    }
    // When regional records are still warming in workers, never block on synchronous T.at!
    if (sc < 512 && w.readyAt && !(w.readyAt(x, z, x, z) && Field.told(w, x, z))) {
      if (this.src[q] === 3) return false;
      const cr = this.sampleCoarse(w, x, z, sc);
      this.rgb[q] = cr[0]; this.hgt[q] = cr[1]; this.src[q] = 3;
      return true;
    }
    const T = w.T, B = w.B, q0 = T.q; T.q = sc > 8 ? sc : 0;
    const h = T.at(x, z), wl = Math.max(T.pool, WL), st = T._stl && T._stl.s, P = st && st.plan; let id; T.q = q0;
    let sd = 0;
    const sv = P && x >= P.ox && z >= P.oz && x < P.ox + P.S && z < P.oz + P.S ? P.lf[P.m[(z - P.oz) * P.S + x - P.ox]] : 0;
    y = Math.floor(h);
    const rs = T.flat > .999 || ((T.isl || T.rv) && z >= ROAD.side0 && z <= ROAD.side1 && T.brg(x)) ? T.road(x, z) : 0;
    if (rs) id = rs === 2 || rs === 3 ? B.walk : rs === 5 ? B.dirt : B.asph;
    else if (sv) id = sv;
    else if (T.lk) id = B.asph;
    else if (T.rd && 2 * RD_CLS[T.rd].w >= sc * .75) { id = T.rd === 1 || T.rd === 5 ? B.dirt : B.asph; if (T.rdb > y) y = Math.floor(T.rdb); }
    else if (h < wl && !(sc >= 1024 && !T.sea && !T.pool)) {
      id = T.b === 1 && !T.pool ? B.ice : T.b === 7 ? B.swater : B.water; y = wl - 1;
      if (T.sea && sc >= 64 && id === B.water) sd = Math.min(3, Math.floor((wl - h) / 12)) + 1;
    } else if (h < wl) id = w.surf(x, z, wl + 1, 0, T.b, T.m, T.f, T.rk, 0, sc, 0, false);
    else id = w.surf(x, z, h, h > LG + 60 ? 2 : 0, T.b, T.m, T.f, T.rk, T.sand, sc, T.lf, T.lf === 4 && T.lq <= (T.vq ? Volc.reach(T.vq) : 1), T.sea);
    c = sd ? MM_SEA[sd - 1] : w.pb[id] << 16 | w.pg[id] << 8 | w.pr[id];
    let hb = w.meta.box;
    if (!(hb && x >= hb.x0 - 2 && x < hb.x1 + 2 && z >= hb.z0 - 2 && z < hb.z1 + 2)) {
      hb = null;
      if (z >= 0 && z < SLOT) {
        const k = Math.floor(x / SLOT);
        if (k && T.built(k)) { const b = w.slot(k).box; if (x >= b.x0 - 2 && x < b.x1 + 2 && z >= b.z0 - 2 && z < b.z1 + 2) hb = b; }
      }
    }
    if (hb && hb.rc) { c = this.pack(hb.rc); y = LG + hb.h + hb.rh; }
    else { const r = T.hutRect(); if (r && x >= r[0] && x <= r[2] && z >= r[1] && z <= r[3]) { c = this.pack('#4a5a52'); y = T.hutPlan().fy + 12; } }
    this.src[q] = 1;
    this.rgb[q] = c; this.hgt[q] = y;
    const wt = tl || this.tileOf(sc, gx, gz, true);
    wt.rgb[sub] = c; wt.hgt[sub] = y; wt.ok[sub] = 1;
    return true;
  },
  // Instant tile-cache sweep for newly exposed texels on shift/zoom (< 0.1 ms)
  fillCached(lo, hi) {
    const S = MM_S, sc = this.sc, src = this.src, rgb = this.rgb, hgt = this.hgt;
    let ltx = 1e9, ltz = 1e9, tl = null, hit = 0;
    for (let j = lo; j < hi; j++) {
      const gz = this.oz + j, tz = gz >> 6;
      for (let i = lo; i < hi; i++) {
        const q = j * S + i; if (src[q]) continue;
        const gx = this.ox + i, tx = gx >> 6;
        if (tx !== ltx || tz !== ltz) { ltx = tx; ltz = tz; tl = this.tileOf(sc, gx, gz, false); }
        if (!tl) { i = Math.min(hi - 1, ((tx + 1) << 6) - this.ox - 1); continue; }
        const sub = ((gz & 63) << 6) | (gx & 63);
        if (tl.ok[sub]) { rgb[q] = tl.rgb[sub]; hgt[q] = tl.hgt[sub]; src[q] = 1; hit = 1; }
      }
    }
    if (hit) this.dirty = true;
  },
  // colours + a simple relief shading → canvas
  compose() {
    const S = MM_S, out = this.out, rgb = this.rgb, hgt = this.hgt, src = this.src, g = 40 / this.sc;
    const lo = Math.max(0, S / 2 - this.R - 34), hi = Math.min(S, S / 2 + this.R + 34);
    for (let j = lo; j < hi; j++) for (let q = j * S + lo, e = j * S + hi; q < e; q++) {
      if (!src[q]) { out[q] = 0; continue; }
      const c = rgb[q]; let k = 256;
      if (q > S && q % S && src[q - S - 1]) k += clamp((hgt[q] - hgt[q - S - 1]) * g, -72, 56);
      const r = (c & 255) * k >> 8, gg = (c >> 8 & 255) * k >> 8, b = (c >> 16 & 255) * k >> 8;
      out[q] = 0xff000000 | (b > 255 ? 255 : b) << 16 | (gg > 255 ? 255 : gg) << 8 | (r > 255 ? 255 : r);
    }
    this.ctx.putImageData(this.img, 0, 0, lo, lo, hi - lo, hi - lo);
  },
  drawRoute() {
    const c = this.rctx, r = this.rt, sc = this.sc, ox = this.ox, oz = this.oz; this.rtD = false;
    c.clearRect(0, 0, MM_S * 2, MM_S * 2); c.lineJoin = c.lineCap = 'round';
    const line = (r, edge, col) => {
      c.beginPath();
      for (let i = 0; i < r.pts.length; i++) {
        const q = r.pts[i], u = (q[0] / sc - ox) * 2, v = (q[1] / sc - oz) * 2;
        if (i) c.lineTo(u, v); else c.moveTo(u, v);
      }
      c.strokeStyle = edge; c.lineWidth = 10; c.stroke(); c.strokeStyle = col; c.lineWidth = 6; c.stroke();
    };
    if (Walk.w && Walk.w.way && Navi.rt) line(Navi.rt, '#06262e', '#2ce8f5');
    else if (r) line(r, '#3a0a30', '#ff5ad2');
    const N = this.net; if (!N) return; if (N.rt) line(N.rt, '#0b2a33', N.col);
  },
  // every frame while walking (< 0.7 ms budget)
  tick(w, p) {
    if (!w.inf || Walk.hud.classList.contains('clean')) return;
    if (!this.root) this.build();
    if (w !== this.w) this.reset(w, p);
    const S = MM_S, sc = this.sc, n = this.nf, t = now();
    if (Math.abs(p.x / sc - this.ox - S / 2) > 8 || Math.abs(p.z / sc - this.oz - S / 2) > 8) {
      this.shift(Math.round((p.x / sc - S / 2) / 8) * 8, Math.round((p.z / sc - S / 2) / 8) * 8);
      this.fillCached(Math.max(0, S / 2 - this.R - 28), Math.min(S, S / 2 + this.R + 28));
    }
    const ord = this.order, src = this.src;
    if (this.fp < n) {
      do {
        for (let b = 0; b < 16 && this.fp < n; b++) { const q = ord[this.fp++]; if (!src[q]) { this.sample(q); this.dirty = true; } }
      } while (this.fp < n && now() - t < .65);
    } else {
      for (let b = 0; b < 192 && now() - t < .65; b++) {
        if (this.sample(ord[this.rp])) this.dirty = true;
        if (++this.rp >= this.nv) this.rp = 0;
      }
    }
    if (this.dirty && t - this.drawT > 110 && now() - t < .85) { this.dirty = false; this.drawT = t; this.compose(); }
    if (!this.px) { this.px = $('.mmc', this.root).clientWidth; this.lx = NaN; if (!this.px) return; }
    const net = Net.role && Net.players.size > 0;
    if (!net && this.net) { this.net = null; this.rtD = true; this.lx = NaN; this.parrow.classList.add('hidden'); }
    if (!net && p.x === this.lx && p.z === this.lz && p.yaw === this.lyaw) return;
    this.lx = p.x; this.lz = p.z; this.lyaw = p.yaw;
    const k = this.px / (2 * this.R), sy = Math.sin(p.yaw), cy = Math.cos(p.yaw), a = -cy * k, b = -sy * k;
    const pu = p.x / sc - this.ox, pv = p.z / sc - this.oz;
    const ex = (-(a * pu - b * pv)).toFixed(2), ez = (-(b * pu + a * pv)).toFixed(2);
    this.cv.style.transform = `matrix(${a.toFixed(4)},${b.toFixed(4)},${(-b).toFixed(4)},${a.toFixed(4)},${ex},${ez})`;
    this.rc.style.transform = `matrix(${(a / 2).toFixed(4)},${(b / 2).toFixed(4)},${(-b / 2).toFixed(4)},${(a / 2).toFixed(4)},${ex},${ez})`;
    if (t - this.rtT > 160) { this.rtT = t; this.rt = MMRoute.find(w, p); this.net = net ? Net.onMap(w, p) : null; this.rtD = true; }
    if (this.rtD) this.drawRoute();
    const day = Math.round(Render.day * 20);
    if (day !== this.lday) { this.lday = day; this.cv.style.filter = day >= 20 ? '' : `brightness(${(.5 + day / 40).toFixed(2)})`; }
    const hb = w.meta.box, sp = w.meta.spawn, hx = hb ? (hb.x0 + hb.x1) / 2 : sp.x, hz = hb ? (hb.z0 + hb.z1) / 2 : sp.z;
    const dx = hx - p.x, dz = hz - p.z;
    let m = (hb ? dRect(p.x, p.z, hb.x0, hb.z0, hb.x1, hb.z1) : Math.hypot(dx, dz)) / 5;
    const rx = (dz * sy - dx * cy) * k / sc, ru = (dx * sy + dz * cy) * k / sc, R = this.px / 2;
    const st = m < .5 ? 0 : Math.hypot(rx, ru) < R - 9 ? 1 : 2;
    if (st !== this.lhome) { this.lhome = st; this.arrow.classList.toggle('hidden', !st); this.mark.classList.toggle('hidden', st !== 1); }
    if (st) this.arrow.style.transform = `rotate(${Math.atan2(rx, ru).toFixed(3)}rad) translateY(${-(R + 2).toFixed(1)}px)`;
    if (st === 1) this.mark.style.transform = `translate(${rx.toFixed(1)}px,${(-ru).toFixed(1)}px)`;
    if (this.rt && m >= .5) m = this.rt.len / 5;
    const nfo = this.net && this.net.to, wp = w.way, fo = nfo || wp || null; let pin = false, won = false;
    if (fo) {
      const fx = fo.x - p.x, fz = fo.z - p.z, qx = (fz * sy - fx * cy) * k / sc, qu = (fx * sy + fz * cy) * k / sc;
      pin = Math.hypot(qx, qu) >= R - 9;
      if (pin) {
        this.parrow.style.transform = `rotate(${Math.atan2(qx, qu).toFixed(3)}rad) translateY(${-(R + 2).toFixed(1)}px)`;
        this.parrow.style.borderBottomColor = nfo ? this.net.col : '#2ce8f5';
      }
      m = (nfo && this.net.rt ? this.net.rt.len : !nfo && Navi.rt ? Navi.rt.len : Math.hypot(fx, fz)) / 5;
      if (!nfo) {
        won = !pin;
        if (won) this.wmark.style.transform = `translate(${qx.toFixed(1)}px,${(-qu).toFixed(1)}px)`;
        const mk = Navi.marks(w)[w.mark], ic = mk ? NAVI_IC[mk.ic] : '📍';
        if (this.wic !== ic) this.wmark.textContent = this.wic = ic;
        if (Math.hypot(fx, fz) / 5 < 2.5) { Navi.arrive(w); this.lx = NaN; toast(tr('📍 На месте', '📍 You are there'), 1500); }
      }
    }
    if (won !== this.lwon) { this.lwon = won; this.wmark.classList.toggle('hidden', !won); }
    if (pin !== this.lpin) { this.lpin = pin; this.parrow.classList.toggle('hidden', !pin); }
    const M = this.net ? Net.marks() : [], pm = this.pm || (this.pm = []), box = this.arrow.parentNode;
    for (let i = 0; i < M.length; i++) {
      let e = pm[i]; if (!e) { e = pm[i] = el('<i class="mmpl"></i>'); box.appendChild(e); }
      const q = M[i], fx = q.x - p.x, fz = q.z - p.z, qx = (fz * sy - fx * cy) * k / sc, qu = (fx * sy + fz * cy) * k / sc;
      const h = Math.hypot(qx, qu), out = h > R - 11, s = out ? (R - 3) / h : 1;
      const cls = 'mmpl' + (out ? ' out' : '') + (q.id === Net.track ? ' on' : '');
      if (e._e !== q.e) e.textContent = e._e = q.e;
      if (e._c !== cls) e.className = e._c = cls;
      e.style.transform = `translate(${(qx * s).toFixed(1)}px,${(-qu * s).toFixed(1)}px)`;
    }
    for (let i = M.length; i < pm.length; i++) if (pm[i]._c !== 'mmpl hidden') pm[i].className = pm[i]._c = 'mmpl hidden';
    const distLbl = m < .5 && fo ? tr('рядом', 'here') : m < .5 ? tr('дома', 'home')
      : m < 1000 ? tr('{0} м', '{0} m', Math.round(m)) : tr('{0} км', '{0} km', (m / 1000).toFixed(1));
    const txt = (nfo ? '🧭 ' : fo ? (this.wic || '📍') + ' ' : '🏠 ') + distLbl;
    if (txt !== this.ltxt) this.dist.textContent = this.ltxt = txt;
  },
};
// ---------- the route home along the roads ----------
const MMRoute = {
  OFF: 110, fields: new WeakMap(), key: '', path: null,
  find(w, p) {
    const T = w.T, sp = w.meta.spawn, gx = sp.x, gz = sp.z, zs = (ROAD.z0 + ROAD.z1) / 2, px = p.x, pz = p.z;
    if (Math.hypot(px - gx, pz - gz) < 140 || T.noRoad) return null;
    let best = null, bc = 1e18;
    const tryIt = pts => {
      const off = Math.hypot(pts[0][0] - px, pts[0][1] - pz); if (off > this.OFF) return;
      let len = off; for (let i = 1; i < pts.length; i++) len += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
      const c = len + off * 2; if (c < bc) { bc = c; best = { pts, len }; }
    };
    const tail = x => [[x, zs], [gx, zs], [gx, gz]];
    tryIt([[clamp(px, T.rdx0, T.rdx1), zs], [gx, zs], [gx, gz]]);
    if (T.rdk === 'grid') {
      const zb = T.gz + 30.5, xs = []; for (let i = -12; i <= 13; i++) if (T.gridX(i)) xs.push(i * SLOT + 88);
      for (const x of xs) if (Math.abs(x - px) < this.OFF) tryIt([[x, clamp(pz, zs, zb)], ...tail(x)]);
      if (xs.length && Math.abs(pz - zb) < this.OFF) {
        const ex = clamp(px, -12 * SLOT + 68, 13 * SLOT + 108); let bx = xs[0];
        for (const x of xs) if (Math.abs(ex - x) + Math.abs(x - gx) < Math.abs(ex - bx) + Math.abs(bx - gx)) bx = x;
        tryIt([[ex, zb], [bx, zb], ...tail(bx)]);
      }
    }
    const k = T.link;
    if (k) {
      if (pz < zs + this.OFF && pz > k.z1 - this.OFF) tryIt([[k.x, clamp(pz, k.z1, zs)], ...tail(k.x)]);
      const s = k.s, P = s.plan;
      if (P && Math.hypot(px - s.x, pz - s.z) < s.R + 30) { const t = this.town(P, k, px, pz); if (t) tryIt([...t, [k.x, k.z1], ...tail(k.x)]); }
    }
    if (best) best.pts.unshift([px, pz]);
    return best;
  },
  between(w, a, b) {
    const d = Math.hypot(a.x - b.x, a.z - b.z), line = { pts: [[a.x, a.z], [b.x, b.z]], len: d }; if (d < 200) return line;
    const ra = this.find(w, a), rb = this.find(w, b); if (!ra || !rb) return line;
    const A = ra.pts.slice(), B = rb.pts.slice(); let last = null;
    while (A.length > 1 && B.length > 1 && A[A.length - 1][0] === B[B.length - 1][0] && A[A.length - 1][1] === B[B.length - 1][1]) { last = A.pop(); B.pop(); }
    if (!last) return line;
    const pa = A[A.length - 1], pb = B[B.length - 1];
    const mid = (pa[0] === pb[0] && pa[0] === last[0]) || (pa[1] === pb[1] && pa[1] === last[1]) ? [] : [last];
    const pts = [...A, ...mid, ...B.reverse()];
    let len = 0; for (let i = 1; i < pts.length; i++) len += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    return len > d * 3 + 300 ? line : { pts, len };
  },
  field(P, k) {
    let f = this.fields.get(P); if (f) return f;
    const G = 4, n = Math.ceil(P.S / G), S = P.S, m = P.m, ok = new Uint8Array(n * n), par = new Int32Array(n * n).fill(-1), M = SM;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const x = Math.min(S - 1, i * G + 2), z = Math.min(S - 1, j * G + 2), v = m[z * S + x];
      ok[j * n + i] = v === M.ROAD || v === M.LINE || v === M.PATH || v === M.PLAZA ? 1 : 0;
    }
    const si = clamp(Math.floor((k.x - P.ox) / G), 0, n - 1), sj = clamp(Math.floor((k.z1 - P.oz) / G), 0, n - 1); let seed = -1;
    for (let r = 0; r < 12 && seed < 0; r++) {
      for (let j = Math.max(0, sj - r); j <= Math.min(n - 1, sj + r) && seed < 0; j++) {
        for (let i = Math.max(0, si - r); i <= Math.min(n - 1, si + r); i++) if (ok[j * n + i]) { seed = j * n + i; break; }
      }
    }
    f = { G, n, par, ok };
    if (seed >= 0) {
      const qu = new Int32Array(n * n); let h = 0, t = 0; qu[t++] = seed; par[seed] = seed;
      while (h < t) {
        const c = qu[h++], ci = c % n, cj = (c - ci) / n;
        for (let d = 0; d < 8; d++) {
          const i = ci + [1, -1, 0, 0, 1, 1, -1, -1][d], j = cj + [0, 0, 1, -1, 1, -1, 1, -1][d];
          if (i < 0 || j < 0 || i >= n || j >= n) continue;
          const q = j * n + i; if (ok[q] && par[q] < 0) { par[q] = c; qu[t++] = q; }
        }
      }
    }
    this.fields.set(P, f); return f;
  },
  town(P, k, px, pz) {
    const f = this.field(P, k), G = f.G, n = f.n, par = f.par, pi = Math.floor((px - P.ox) / G), pj = Math.floor((pz - P.oz) / G);
    let c = -1, bd = 1e9;
    for (let j = Math.max(0, pj - 24); j <= Math.min(n - 1, pj + 24); j++) {
      for (let i = Math.max(0, pi - 24); i <= Math.min(n - 1, pi + 24); i++) {
        const q = j * n + i; if (par[q] < 0) continue;
        const d = (i - pi) * (i - pi) + (j - pj) * (j - pj);
        if (d < bd) { bd = d; c = q; }
      }
    }
    if (c < 0) return null;
    const key = k.x + ':' + c; if (key === this.key) return this.path;
    const raw = [];
    for (let q = c, g = 0; g < 20000; g++) {
      const i = q % n; raw.push([P.ox + i * G + 2, P.oz + (q - i) / n * G + 2]);
      if (par[q] === q) break;
      q = par[q];
    }
    const S = P.S, m = P.m, M = SM;
    const free = (a, b) => {
      const d = Math.hypot(b[0] - a[0], b[1] - a[1]), st = Math.ceil(d / 2);
      for (let i = 1; i < st; i++) {
        const x = Math.round(lerp(a[0], b[0], i / st)) - P.ox, z = Math.round(lerp(a[1], b[1], i / st)) - P.oz;
        const v = x < 0 || z < 0 || x >= S || z >= S ? 0 : m[z * S + x];
        if (v !== M.ROAD && v !== M.LINE && v !== M.PATH && v !== M.PLAZA && v !== M.WALK) return false;
      }
      return true;
    };
    const out = [raw[0]];
    for (let i = 0, j; i < raw.length - 1; i = j) {
      j = i + 1;
      while (j + 1 < raw.length && j - i < 60 && free(raw[i], raw[j + 1])) j++;
      out.push(raw[j]);
    }
    this.key = key; this.path = out; return out;
  },
};
for (const k of ['mm', 'mmz', 'autoday', 'wind', 'spd', 'ray']) store.del(k);
