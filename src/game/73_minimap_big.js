// ---------- the big map: a tap on the minimap opens it over the whole screen ----------
// North is up. Drag moves the map (it glides on after a flick), + − (wheel, pinch) change the scale, 🎯 returns to the player.
// A tap sets a point 📍: the minimap then shows an arrow to it and the distance (w.way, kept in the save), until the player gets there or removes it.
// The picture is the minimap's own sampler (the top blocks of loaded columns, the landscape function further out) on a second
// 256 × 256 bitmap: BigMap inherits Minimap and only has buffers, an origin and a scale of its own.
// SMOOTH BY CONSTRUCTION: what the fingers do never waits for the picture.
//  · The scale z (cells per texel on screen) is continuous. The bitmap is sampled at one of the levels BM_SC, the smallest that is not finer
//    than z, and the canvas is stretched by sc / z (at most 2×), so a pinch or the wheel scales the ready picture at once.
//  · When z crosses a level, the old picture stays on the screen on its own canvas, stretched as needed, and the new level is drawn over it
//    from the centre outwards, a few milliseconds per frame; the old one fades out when the new one is complete.
//  · A drag only moves the canvas; the bitmap follows in steps of 8 texels and is put on the canvas in the same frame, so the picture never
//    jumps. Pointer events only record where the map should be, the canvas is moved once per frame (tick).
const BM_SC = [4, 8, 16, 32, 64];   // cells per texel: 205 m … 3.3 km across the bitmap
const BigMap = Object.assign(Object.create(Minimap), {
  on: false, el: null, si: 2, cx: 0, cz: 0, k: 1, vw: 0, vh: 0, follow: true, lsig: '', z: 16, zt: 16, vx: 0, vz: 0, held: false, moved: true, old: null, zT: 0,
  isOpen() { return this.on; },
  toggle() { this.on ? this.close() : this.open(); },
  make() {
    const S = MM_S, e = this.el = el(`<div id="bmap" class="hidden"><div class="bmc"><canvas width="${S}" height="${S}"></canvas><canvas width="${S}" height="${S}"></canvas></div><i class="bml"></i><i class="bmh">🏠</i><i class="bmy hidden">📍</i><i class="bmp"></i>
      <div class="bmt"><b class="bmd"></b><span class="bmi"></span></div>
      <div class="bmb"><button class="xb btn" data-bm="x"><i class="xx"></i></button><button class="btn" data-bm="me">🎯</button><button class="btn" data-bm="-">−</button><button class="btn" data-bm="+">+</button><button class="xb btn red hidden" data-bm="del">📍<i class="xx"></i></button></div></div>`);
    Walk.hud.appendChild(e);
    this.cvs = [...e.querySelectorAll('canvas')]; this.ctxs = this.cvs.map(c => c.getContext('2d')); this.ci = 0; this.cv = this.cvs[0]; this.ctx = this.ctxs[0]; this.cvs[1].style.opacity = 0;
    this.img = this.ctx.createImageData(S, S); this.out = new Uint32Array(this.img.data.buffer);
    this.rgb = new Uint32Array(S * S); this.hgt = new Int16Array(S * S); this.src = new Uint8Array(S * S); this.hex = new Map();
    this.R = S; this.nv = this.nf = S * S;
    // one finger drags the map, a tap without a drag sets the point; two fingers change the scale around the point between them
    const P = new Map(), box = $('.bmc', e); let moved = 0, pinch = 0, z0 = 0, lt = 0;
    const mid = () => { const q = [...P.values()]; return [(q[0][0] + q[1][0]) / 2, (q[0][1] + q[1][1]) / 2, Math.hypot(q[0][0] - q[1][0], q[0][1] - q[1][1])]; };
    box.addEventListener('pointerdown', ev => { box.setPointerCapture(ev.pointerId); P.set(ev.pointerId, [ev.clientX, ev.clientY]); this.held = true; this.vx = this.vz = 0; lt = now(); if (P.size === 1) moved = 0; else { pinch = mid()[2]; z0 = this.z; moved = 99; } });
    box.addEventListener('pointermove', ev => {
      const a = P.get(ev.pointerId); if (!a) return; const dx = ev.clientX - a[0], dz = ev.clientY - a[1]; a[0] = ev.clientX; a[1] = ev.clientY;
      if (P.size === 1) {
        moved += Math.abs(dx) + Math.abs(dz); if (moved <= 8) return;
        const f = this.z / this.k, t = now(), dt = Math.max(4, t - lt); lt = t; this.follow = false; this.cx -= dx * f; this.cz -= dz * f; this.moved = true;
        this.vx = lerp(this.vx, -dx * f / dt, .5); this.vz = lerp(this.vz, -dz * f / dt, .5);   // cells per ms, for the glide after the finger lifts
      } else if (P.size === 2 && pinch) { const m = mid(); this.zoom(z0 * pinch / Math.max(20, m[2]), m[0], m[1], true); }
    });
    const up = ev => { const a = P.get(ev.pointerId); if (!a) return; P.delete(ev.pointerId); this.held = P.size > 0; if (P.size) { this.vx = this.vz = 0; pinch = 0; } else if (now() - lt > 90) this.vx = this.vz = 0;
      if (ev.type === 'pointerup' && moved <= 8 && !P.size) this.point(this.cx + (a[0] - this.vw / 2) / this.k * this.z, this.cz + (a[1] - this.vh / 2) / this.k * this.z); };
    box.addEventListener('pointerup', up); box.addEventListener('pointercancel', up);
    box.addEventListener('wheel', ev => { ev.preventDefault(); this.zoom(this.zt * Math.exp(clamp(ev.deltaY, -240, 240) * .0022), ev.clientX, ev.clientY); }, { passive: false });
    e.addEventListener('click', ev => { const b = ev.target.closest('[data-bm]'); if (!b) return; ev.stopPropagation(); Sfx.play('ui'); const a = b.dataset.bm; if (a === 'x') this.close(); else if (a === 'me') { this.follow = true; this.vx = this.vz = 0; this.lsig = ''; } else if (a === 'del') this.point(null); else this.scale(a === '+' ? -1 : 1); });
    addEventListener('resize', () => { if (this.on) this.size(); });
  },
  open() {
    const w = Walk.w, p = Walk.p; if (!w || !w.inf) return; if (!this.el) this.make();
    if (typeof Catalog !== 'undefined' && Catalog.isOpen()) Catalog.close(); Walk.pet(false);
    this.on = true; this.follow = true; this.w = w; this.el.classList.remove('hidden'); Walk.hud.classList.add('bmap');
    this.cx = p.x; this.cz = p.z; this.vx = this.vz = 0; this.z = this.zt = clamp(this.zt, BM_SC[0], BM_SC[BM_SC.length - 1]); this.ax = null; this.drop(); this.size(); this.level(true); Sfx.play('ui');
    if (!w.way) toast(tr('📍 Тапни по карте, чтобы поставить точку', '📍 Tap the map to set a point'), 2200);
  },
  close() { if (!this.on) return; this.on = false; this.el.classList.add('hidden'); Walk.hud.classList.remove('bmap'); },
  size() { this.vw = this.el.clientWidth; this.vh = this.el.clientHeight; this.k = Math.max(this.vw, this.vh) / (MM_S - 24); this.lsig = ''; this.moved = true; },
  // the level the bitmap is sampled at: the smallest that is not finer than the scale on screen (so the bitmap always covers the screen)
  // (on the way out the scale it is easing to counts already: the coarser level starts at once)
  want() { const z = Math.max(this.z, this.zt); let i = 0; while (i < BM_SC.length - 1 && BM_SC[i] < z * .999) i++; return i; },
  drop() { if (this.old) { this.old.cv.style.opacity = 0; this.old = null; } },
  // another level (or a new world): the picture on the screen moves to the back canvas and stays until the new one is complete
  level(clean) {
    const S = MM_S, had = !clean && this.fp > 0;
    if (had) { this.drop(); this.old = { cv: this.cv, ox: this.ox, oz: this.oz, sc: this.sc }; this.ci ^= 1; this.cv = this.cvs[this.ci]; this.ctx = this.ctxs[this.ci]; this.old.cv.style.transition = 'none'; this.old.cv.style.opacity = 1; }
    this.cv.style.transition = 'none'; this.cv.style.opacity = 1; this.ctx.clearRect(0, 0, S, S);
    this.si = this.want(); this.sc = BM_SC[this.si]; this.src.fill(0); this.fp = this.rp = this.f0 = 0; this.dirty = true; this.drawT = 0;
    // closer: the finer picture grows over the old one from the centre. Farther: the old one stays on top and the new, coarser one
    // appears around it first (the texels beyond the old picture's edge are sampled before the ones under it)
    const far = had && this.sc > this.old.sc; this.cv.style.zIndex = far ? 0 : 1;
    if (had) { this.old.cv.style.zIndex = far ? 1 : 0; if (far) { const r = S / 2 * this.old.sc / this.sc * .8, od = this.od; let a = 0, b = this.nf; while (a < b) { const m = (a + b) >> 1; if (od[m] < r) a = m + 1; else b = m; } this.f0 = a; } }
    this.ox = Math.round((this.cx / this.sc - S / 2) / 8) * 8; this.oz = Math.round((this.cz / this.sc - S / 2) / 8) * 8; this.lsig = ''; this.moved = true;
  },
  fresh() { this.level(true); },
  // + and − : one step of the scale, eased; zoom(): any scale, around a point of the screen (the cursor, the middle of a pinch)
  scale(d) { this.zoom(this.zt * (d > 0 ? 1.7 : 1 / 1.7)); },
  zoom(z, sx, sy, now_) {
    this.zt = clamp(z, BM_SC[0], BM_SC[BM_SC.length - 1]); this.ax = sx == null || this.follow ? null : [sx - this.vw / 2, sy - this.vh / 2];
    if (now_) this.setZ(this.zt);
  },
  setZ(z) {
    const a = this.ax, f = (this.z - z) / this.k; if (a) { this.cx += a[0] * f; this.cz += a[1] * f; }   // the point under the fingers stays where it is
    this.z = z; this.moved = true; this.zT = now(); this.lsig = '';
  },
  // where the canvases lie on the screen; the bitmap follows the centre in steps of 8 texels and is redrawn at once, so nothing jumps
  place() {
    const S = MM_S, sc = this.sc; if (!sc) return;
    if (Math.abs(this.cx / sc - this.ox - S / 2) > 8 || Math.abs(this.cz / sc - this.oz - S / 2) > 8) { this.shift(Math.round((this.cx / sc - S / 2) / 8) * 8, Math.round((this.cz / sc - S / 2) / 8) * 8); this.compose(); this.drawT = now(); this.dirty = false; }
    const put = (cv, ox, oz, c) => { const s = this.k * c / this.z; cv.style.transform = `translate(${(this.vw / 2 - (this.cx / c - ox) * s).toFixed(2)}px,${(this.vh / 2 - (this.cz / c - oz) * s).toFixed(2)}px) scale(${s.toFixed(5)})`; };
    put(this.cv, this.ox, this.oz, sc); if (this.old) put(this.old.cv, this.old.ox, this.old.oz, this.old.sc);
    this.lsig = '';
  },
  // set (x, z in cells) or remove (null) the point
  point(x, z) {
    const w = Walk.w; if (!w) return;
    if (x == null) { if (w.way) { w.way = null; toast(tr('📍 Точка убрана', '📍 Point removed'), 1200); } }
    else { w.way = { x: Math.round(x), z: Math.round(z) }; Sfx.play('ok'); }
    this.lsig = ''; Minimap.lx = NaN;
  },
  at(x, z) { return [this.vw / 2 + (x - this.cx) / this.z * this.k, this.vh / 2 + (z - this.cz) / this.z * this.k]; },
  dist(m) { return m < 1000 ? tr('{0} м', '{0} m', Math.round(m)) : tr('{0} км', '{0} km', (m / 1000).toFixed(1)); },
  tick(w, p) {
    if (!this.on) return; if (w !== this.w || !w.inf) return this.close();
    const t0 = now(), dt = Math.min(50, t0 - (this.tk || t0)); this.tk = t0;
    if (this.follow) { if (p.x !== this.cx || p.z !== this.cz) { this.cx = p.x; this.cz = p.z; this.moved = true; } }
    else if (!this.held && (this.vx || this.vz)) { this.cx += this.vx * dt; this.cz += this.vz * dt; const f = Math.pow(.994, dt); this.vx *= f; this.vz *= f; if (Math.hypot(this.vx, this.vz) * this.k / this.z < .02) this.vx = this.vz = 0; this.moved = true; }   // the glide after a flick
    if (Math.abs(this.zt - this.z) > this.z * .002) this.setZ(this.z * Math.pow(this.zt / this.z, 1 - Math.pow(.985, dt))); else if (this.z !== this.zt) this.setZ(this.zt);   // + − and the wheel ease to their scale
    // the scale has settled on another level: sample it, the old picture stays below meanwhile
    if (this.want() !== this.si && !this.held && this.z === this.zt && t0 - this.zT > 120) this.level();
    else if (this.want() !== this.si && (this.want() > this.si || this.z / this.sc < .45 && t0 - this.zT > 250)) this.level();   // zooming out past the level: the bitmap would not cover the screen; a pinch held far inside it
    if (this.moved) { this.moved = false; this.place(); }
    if (this.old && this.fp >= this.nf && !this.dirty) { const o = this.old; this.old = null; o.cv.style.transition = 'opacity .25s'; o.cv.style.opacity = 0; }
    // fill the empty texels from the centre outwards, then keep refreshing what is there
    const n = this.nf, t = now(), ord = this.order, src = this.src;
    if (this.fp < n) { const f0 = this.f0, ms = this.old ? 8 : 5; do { for (let b = 0; b < 64 && this.fp < n; b++) { const q = ord[(this.fp++ + f0) % n]; if (!src[q]) { this.sample(q); this.dirty = true; } } } while (this.fp < n && now() - t < ms); }
    else for (let b = 0; b < 512; b++) { if (this.sample(ord[this.rp])) this.dirty = true; if (++this.rp >= n) this.rp = 0; }
    if (this.dirty && t - this.drawT > (this.old ? 50 : 140)) { this.dirty = false; this.drawT = t; this.compose(); }
    // the player, the home, the point and the line to it
    const way = w.way, sig = [p.x | 0, p.z | 0, (p.yaw * 40) | 0, way ? way.x + ':' + way.z : '', this.cx.toFixed(1), this.cz.toFixed(1), this.z.toFixed(3)].join(); if (sig === this.lsig) return; this.lsig = sig;
    const e = this.el, put = (q, x, z, rot) => { const a = this.at(x, z); $(q, e).style.transform = `translate(${a[0].toFixed(1)}px,${a[1].toFixed(1)}px)` + (rot != null ? ` rotate(${rot.toFixed(3)}rad)` : ''); return a; };
    const a = put('.bmp', p.x, p.z, Math.PI - p.yaw), hb = w.meta.box, sp = w.meta.spawn, hx = hb ? (hb.x0 + hb.x1) / 2 : sp.x, hz = hb ? (hb.z0 + hb.z1) / 2 : sp.z; put('.bmh', hx, hz);
    const y = $('.bmy', e), l = $('.bml', e); y.classList.toggle('hidden', !way); l.classList.toggle('hidden', !way); $('[data-bm=del]', e).classList.toggle('hidden', !way);
    const home = (hb ? dRect(p.x, p.z, hb.x0, hb.z0, hb.x1, hb.z1) : Math.hypot(hx - p.x, hz - p.z)) / 5;
    let txt = '🏠 ' + (home < .5 ? tr('дома', 'home') : this.dist(home));
    if (way) { const b = put('.bmy', way.x, way.z), dx = b[0] - a[0], dz = b[1] - a[1]; l.style.width = Math.hypot(dx, dz).toFixed(1) + 'px'; l.style.transform = `translate(${a[0].toFixed(1)}px,${a[1].toFixed(1)}px) rotate(${Math.atan2(dz, dx).toFixed(4)}rad)`; txt = '📍 ' + this.dist(Math.hypot(way.x - p.x, way.z - p.z) / 5) + ' · ' + txt; }
    $('.bmd', e).textContent = txt; $('.bmi', e).textContent = '↔ ' + this.dist(this.vw / this.k * this.z / 5);
  },
});
