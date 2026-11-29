// ---------- minimap: a round top-down view around the player, an arrow and the distance to the home ----------
// Cheap by design: there is no extra GL pass. The map is a small north-up bitmap (MM_S × MM_S texels) that is sampled
// a few hundred texels per frame from data already in memory: the top blocks of the loaded columns near the player
// and the landscape function further away. Walking and turning only move that bitmap with a CSS transform
// (the compositor does it), the bitmap itself is re-uploaded a few times a second.
const MM_S = 128, MM_R = 52, MM_ZOOMS = [2, 4, 8];   // bitmap size, visible radius (texels), cells per texel for each zoom
const Minimap = {
  zi: clamp(store.get('mmz', 1) | 0, 0, MM_ZOOMS.length - 1), sc: 4,
  root: null, cv: null, ctx: null, img: null, out: null, arrow: null, mark: null, dist: null,
  rgb: new Uint32Array(MM_S * MM_S), hgt: new Int16Array(MM_S * MM_S), src: new Uint8Array(MM_S * MM_S),   // colour, top height, source (0 empty, 1 landscape function, 2 real blocks)
  order: null, nv: 0, fp: 0, rp: 0, ox: 0, oz: 0, w: null, dirty: false, drawT: 0, px: 0, hex: new Map(),
  lx: NaN, lz: NaN, lyaw: NaN, lday: -1, ltxt: '', lhome: -1,
  build() {
    const r = this.root = el(`<button id="mm" data-act="mm"><span class="mmw"><span class="mmc"><canvas width="${MM_S}" height="${MM_S}"></canvas><i class="mmh">🏠</i></span><i class="mma"></i><i class="mmp"></i></span><b class="mmd"></b></button>`);
    $('#tl', Walk.hud).prepend(r);
    this.cv = $('canvas', r); this.ctx = this.cv.getContext('2d'); this.img = this.ctx.createImageData(MM_S, MM_S); this.out = new Uint32Array(this.img.data.buffer);
    this.arrow = $('.mma', r); this.mark = $('.mmh', r); this.dist = $('.mmd', r);
    // texels in the order of their distance from the centre: the map fills from the player outwards
    const n = MM_S * MM_S, c = MM_S / 2 - .5, d = new Float32Array(n), o = Array.from({ length: n }, (_, i) => i);
    for (let q = 0; q < n; q++) d[q] = Math.hypot(q % MM_S - c, Math.floor(q / MM_S) - c);
    o.sort((a, b) => d[a] - d[b]); this.order = new Uint16Array(o);
    this.nv = 0; while (this.nv < n && d[o[this.nv]] <= MM_R + 10) this.nv++;   // only the visible part is refreshed
    addEventListener('resize', () => { this.px = 0; });
  },
  reset(w, p) {
    this.w = w; this.sc = MM_ZOOMS[this.zi]; this.src.fill(0); this.fp = this.rp = 0; this.dirty = true; this.lx = NaN; this.hex.clear();
    this.ox = Math.round((p.x / this.sc - MM_S / 2) / 8) * 8; this.oz = Math.round((p.z / this.sc - MM_S / 2) / 8) * 8;
  },
  // tap on the map: the next zoom level
  zoom() { this.zi = (this.zi + 1) % MM_ZOOMS.length; store.set('mmz', this.zi); this.w = null; toast(`🗺️ ${Math.round(MM_R * MM_ZOOMS[this.zi] / 5)}${tr(' м', ' m')}`, 900); },
  // the bitmap follows the player in steps of 8 texels: the kept part is moved, the exposed strips are sampled again
  shift(nox, noz) {
    const S = MM_S, dx = nox - this.ox, dz = noz - this.oz, src = this.src; this.ox = nox; this.oz = noz; this.fp = 0; this.dirty = true;
    if (Math.abs(dx) >= S || Math.abs(dz) >= S) { src.fill(0); return; }
    const off = dz * S + dx;
    for (const a of [this.rgb, this.hgt, src]) { if (off > 0) a.copyWithin(0, off); else if (off < 0) a.copyWithin(-off, 0, S * S + off); }
    for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) { const si = i + dx, sj = j + dz; if (si < 0 || si >= S || sj < 0 || sj >= S) src[j * S + i] = 0; }
  },
  pack(hex) { let c = this.hex.get(hex); if (c === undefined) { const v = hex2rgb(hex); c = v[2] << 16 | v[1] << 8 | v[0]; this.hex.set(hex, c); } return c; },
  // one texel: the top block of a loaded column (the house, trees and everything the player has built),
  // otherwise the landscape function plus the roofs of the houses along the street. Returns true when the texel changed.
  sample(q) {
    const w = this.w, sc = this.sc, i = q % MM_S, x = (this.ox + i) * sc + (sc >> 1), z = (this.oz + (q - i) / MM_S) * sc + (sc >> 1);
    const col = w.cols.get(ckey(x >> 4, z >> 4));
    let c, y = 0;
    if (col) {
      const o = (z & 15) << 4 | (x & 15), ch = col.ch; let id = 0;
      for (let cy = LNCY - 1; cy >= 0 && !id; cy--) {
        const a = ch[cy]; if (a === 0) continue;
        if (typeof a === 'number') { id = a; y = cy * 16 + 15; } else for (let ly = 15; ly >= 0; ly--) { const v = a[ly << 8 | o]; if (v) { id = v; y = cy * 16 + ly; break; } }
      }
      c = id ? w.pb[id] << 16 | w.pg[id] << 8 | w.pr[id] : 0x202020;
      if (this.src[q] === 2 && this.rgb[q] === c && this.hgt[q] === y) return false;
      this.src[q] = 2;
    } else {
      if (this.src[q]) return false;   // the landscape does not change; texels of unloaded columns keep their last real look
      const T = w.T, B = w.B, h = T.at(x, z), wl = Math.max(T.pool, WL); let id;
      y = Math.floor(h);
      const rs = T.flat > .999 || (T.isl && z >= ROAD.side0 && z <= ROAD.side1 && T.brg(x)) ? T.road(x, z) : 0;
      if (rs) id = rs === 2 || rs === 3 ? B.walk : rs === 5 ? B.dirt : B.asph;
      else if (h < wl) { id = T.b === 1 && !T.pool ? B.ice : T.b === 7 ? B.swater : B.water; y = wl - 1; }
      else id = w.surf(x, z, h, h > LG + 60 ? 2 : 0, T.b, T.m, T.f, T.rk, T.sand, 1);
      c = w.pb[id] << 16 | w.pg[id] << 8 | w.pr[id];
      // roofs: the home and the neighbours' houses and shops
      let hb = w.meta.box;
      if (!(hb && x >= hb.x0 - 2 && x < hb.x1 + 2 && z >= hb.z0 - 2 && z < hb.z1 + 2)) { hb = null; if (z >= 0 && z < SLOT) { const k = Math.floor(x / SLOT); if (k && T.built(k)) { const b = w.slot(k).box; if (x >= b.x0 - 2 && x < b.x1 + 2 && z >= b.z0 - 2 && z < b.z1 + 2) hb = b; } } }
      if (hb && hb.rc) { c = this.pack(hb.rc); y = LG + hb.h + hb.rh; }
      this.src[q] = 1;
    }
    this.rgb[q] = c; this.hgt[q] = y; return true;
  },
  // colours + a simple relief shading (a texel is lighter when it is higher than its north-west neighbour) → canvas
  compose() {
    const S = MM_S, out = this.out, rgb = this.rgb, hgt = this.hgt, src = this.src, g = 40 / this.sc;
    for (let q = 0; q < S * S; q++) {
      if (!src[q]) { out[q] = 0; continue; }
      const c = rgb[q]; let k = 256;
      if (q > S && q % S && src[q - S - 1]) k += clamp((hgt[q] - hgt[q - S - 1]) * g, -72, 56);
      const r = (c & 255) * k >> 8, gg = (c >> 8 & 255) * k >> 8, b = (c >> 16 & 255) * k >> 8;
      out[q] = 0xff000000 | (b > 255 ? 255 : b) << 16 | (gg > 255 ? 255 : gg) << 8 | (r > 255 ? 255 : r);
    }
    this.ctx.putImageData(this.img, 0, 0);
  },
  // every frame while walking
  tick(w, p) {
    if (!w.inf || Walk.hud.classList.contains('clean')) return;
    if (!this.root) this.build();
    if (w !== this.w) this.reset(w, p);
    const S = MM_S, sc = this.sc, n = S * S, t = now();
    if (Math.abs(p.x / sc - this.ox - S / 2) > 8 || Math.abs(p.z / sc - this.oz - S / 2) > 8) this.shift(Math.round((p.x / sc - S / 2) / 8) * 8, Math.round((p.z / sc - S / 2) / 8) * 8);
    // sampling with a time budget: first the empty texels (from the centre outwards), then a rolling refresh of the visible part
    const ord = this.order, src = this.src;
    if (this.fp < n) {
      do { for (let b = 0; b < 32 && this.fp < n; b++) { const q = ord[this.fp++]; if (!src[q]) { this.sample(q); this.dirty = true; } } } while (this.fp < n && now() - t < 1.5);
    } else for (let b = 0; b < 384; b++) { if (this.sample(ord[this.rp])) this.dirty = true; if (++this.rp >= this.nv) this.rp = 0; }
    if (this.dirty && t - this.drawT > 110) { this.dirty = false; this.drawT = t; this.compose(); }
    // the bitmap is turned so that "up" is where the player looks
    if (!this.px) { this.px = $('.mmc', this.root).clientWidth; this.lx = NaN; if (!this.px) return; }
    if (p.x === this.lx && p.z === this.lz && p.yaw === this.lyaw) return;
    this.lx = p.x; this.lz = p.z; this.lyaw = p.yaw;
    const k = this.px / (2 * MM_R), sy = Math.sin(p.yaw), cy = Math.cos(p.yaw), a = -cy * k, b = -sy * k, pu = p.x / sc - this.ox, pv = p.z / sc - this.oz;
    this.cv.style.transform = `matrix(${a.toFixed(4)},${b.toFixed(4)},${(-b).toFixed(4)},${a.toFixed(4)},${(-(a * pu - b * pv)).toFixed(2)},${(-(b * pu + a * pv)).toFixed(2)})`;
    const day = Math.round(Render.day * 20); if (day !== this.lday) { this.lday = day; this.cv.style.filter = day >= 20 ? '' : `brightness(${(.5 + day / 40).toFixed(2)})`; }
    // home: an arrow on the rim, a marker when the house is within the map, and the distance to its walls in metres
    const hb = w.meta.box, sp = w.meta.spawn, hx = hb ? (hb.x0 + hb.x1) / 2 : sp.x, hz = hb ? (hb.z0 + hb.z1) / 2 : sp.z, dx = hx - p.x, dz = hz - p.z;
    const m = (hb ? dRect(p.x, p.z, hb.x0, hb.z0, hb.x1, hb.z1) : Math.hypot(dx, dz)) / 5, rx = (dz * sy - dx * cy) * k / sc, ru = (dx * sy + dz * cy) * k / sc, R = this.px / 2;
    const st = m < .5 ? 0 : Math.hypot(rx, ru) < R - 9 ? 1 : 2;
    if (st !== this.lhome) { this.lhome = st; this.arrow.classList.toggle('hidden', !st); this.mark.classList.toggle('hidden', st !== 1); }
    if (st) this.arrow.style.transform = `rotate(${Math.atan2(rx, ru).toFixed(3)}rad) translateY(${-(R + 2).toFixed(1)}px)`;
    if (st === 1) this.mark.style.transform = `translate(${rx.toFixed(1)}px,${(-ru).toFixed(1)}px)`;
    const txt = '🏠 ' + (m < .5 ? tr('дома', 'home') : m < 1000 ? Math.round(m) + tr(' м', ' m') : (m / 1000).toFixed(1) + tr(' км', ' km'));
    if (txt !== this.ltxt) this.dist.textContent = this.ltxt = txt;
  },
};
for (const k of ['mm', 'autoday', 'wind', 'spd']) store.del(k);   // settings that are gone: the minimap is always shown, day and night always cycle, the wind comes from the world, walking has one speed
