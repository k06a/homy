// ---------- the big map: a tap on the minimap opens it over the whole screen ----------
// North is up. Drag moves the map, + − (wheel, pinch) change the scale, 🎯 returns to the player.
// A tap sets a point 📍: the minimap then shows an arrow to it and the distance (w.way, kept in the save), until the player gets there or removes it.
// The picture is the minimap's own sampler (the top blocks of loaded columns, the landscape function further out) on a second
// 256 × 256 bitmap: BigMap inherits Minimap and only has buffers, an origin and a scale of its own. It is filled from the centre
// outwards within a few milliseconds per frame, so opening the map never stalls the game.
const BM_SC = [4, 8, 16, 32, 64];   // cells per texel: 205 m … 3.3 km across the bitmap
const BigMap = Object.assign(Object.create(Minimap), {
  on: false, el: null, si: 2, cx: 0, cz: 0, k: 1, vw: 0, vh: 0, follow: true, ptr: null, lsig: '',
  isOpen() { return this.on; },
  toggle() { this.on ? this.close() : this.open(); },
  make() {
    const S = MM_S, e = this.el = el(`<div id="bmap" class="hidden"><div class="bmc"><canvas width="${S}" height="${S}"></canvas></div><i class="bml"></i><i class="bmh">🏠</i><i class="bmy hidden">📍</i><i class="bmp"></i>
      <div class="bmt"><b class="bmd"></b><span class="bmi"></span></div>
      <div class="bmb"><button class="xb btn" data-bm="x"><i class="xx"></i></button><button class="btn" data-bm="me">🎯</button><button class="btn" data-bm="-">−</button><button class="btn" data-bm="+">+</button><button class="xb btn red hidden" data-bm="del">📍<i class="xx"></i></button></div></div>`);
    Walk.hud.appendChild(e);
    this.cv = $('canvas', e); this.ctx = this.cv.getContext('2d'); this.img = this.ctx.createImageData(S, S); this.out = new Uint32Array(this.img.data.buffer);
    this.rgb = new Uint32Array(S * S); this.hgt = new Int16Array(S * S); this.src = new Uint8Array(S * S); this.hex = new Map();
    this.R = S; this.nv = this.nf = S * S;
    // one finger drags the map, a tap without a drag sets the point; two fingers change the scale by steps
    const P = new Map(), box = $('.bmc', e); let moved = 0, pinch = 0;
    box.addEventListener('pointerdown', ev => { box.setPointerCapture(ev.pointerId); P.set(ev.pointerId, [ev.clientX, ev.clientY]); if (P.size === 1) moved = 0; else { const q = [...P.values()]; pinch = Math.hypot(q[0][0] - q[1][0], q[0][1] - q[1][1]); moved = 99; } });
    box.addEventListener('pointermove', ev => {
      const a = P.get(ev.pointerId); if (!a) return; const dx = ev.clientX - a[0], dz = ev.clientY - a[1]; a[0] = ev.clientX; a[1] = ev.clientY;
      if (P.size === 1) { moved += Math.abs(dx) + Math.abs(dz); if (moved > 8) { this.follow = false; this.cx -= dx / this.k * this.sc; this.cz -= dz / this.k * this.sc; this.place(); } }
      else if (P.size === 2) { const q = [...P.values()], d = Math.hypot(q[0][0] - q[1][0], q[0][1] - q[1][1]); if (pinch && d > pinch * 1.35) { this.scale(-1); pinch = d; } else if (pinch && d < pinch / 1.35) { this.scale(1); pinch = d; } }
    });
    const up = ev => { const a = P.get(ev.pointerId); if (!a) return; P.delete(ev.pointerId); if (ev.type === 'pointerup' && moved <= 8 && !P.size) this.point(this.cx + (a[0] - this.vw / 2) / this.k * this.sc, this.cz + (a[1] - this.vh / 2) / this.k * this.sc); };
    box.addEventListener('pointerup', up); box.addEventListener('pointercancel', up);
    box.addEventListener('wheel', ev => { ev.preventDefault(); this.scale(ev.deltaY > 0 ? 1 : -1); }, { passive: false });
    e.addEventListener('click', ev => { const b = ev.target.closest('[data-bm]'); if (!b) return; ev.stopPropagation(); Sfx.play('ui'); const a = b.dataset.bm; if (a === 'x') this.close(); else if (a === 'me') { this.follow = true; this.lsig = ''; } else if (a === 'del') this.point(null); else this.scale(a === '+' ? -1 : 1); });
    addEventListener('resize', () => { if (this.on) this.size(); });
  },
  open() {
    const w = Walk.w, p = Walk.p; if (!w || !w.inf) return; if (!this.el) this.make();
    if (typeof Catalog !== 'undefined' && Catalog.isOpen()) Catalog.close(); Walk.pet(false);
    this.on = true; this.follow = true; this.w = w; this.el.classList.remove('hidden'); Walk.hud.classList.add('bmap');
    this.cx = p.x; this.cz = p.z; this.size(); this.fresh(); Sfx.play('ui');
    if (!w.way) toast(tr('📍 Тапни по карте, чтобы поставить точку', '📍 Tap the map to set a point'), 2200);
  },
  close() { if (!this.on) return; this.on = false; this.el.classList.add('hidden'); Walk.hud.classList.remove('bmap'); },
  size() { this.vw = this.el.clientWidth; this.vh = this.el.clientHeight; this.k = Math.max(this.vw, this.vh) / (MM_S - 24); this.lsig = ''; this.place(); },
  // a new scale or a new world: the bitmap starts empty around the centre
  fresh() { this.sc = BM_SC[this.si]; this.src.fill(0); this.fp = this.rp = 0; this.dirty = true; this.ox = Math.round((this.cx / this.sc - MM_S / 2) / 8) * 8; this.oz = Math.round((this.cz / this.sc - MM_S / 2) / 8) * 8; this.lsig = ''; this.place(); },
  scale(d) { const si = clamp(this.si + d, 0, BM_SC.length - 1); if (si === this.si) return; this.si = si; this.fresh(); },
  // where the bitmap lies on the screen; it follows the centre in steps of 8 texels like the minimap
  place() {
    const S = MM_S, sc = this.sc; if (!sc) return;
    if (Math.abs(this.cx / sc - this.ox - S / 2) > 8 || Math.abs(this.cz / sc - this.oz - S / 2) > 8) this.shift(Math.round((this.cx / sc - S / 2) / 8) * 8, Math.round((this.cz / sc - S / 2) / 8) * 8);
    this.cv.style.transform = `translate(${(this.vw / 2 - (this.cx / sc - this.ox) * this.k).toFixed(1)}px,${(this.vh / 2 - (this.cz / sc - this.oz) * this.k).toFixed(1)}px) scale(${this.k.toFixed(4)})`;
    this.lsig = '';
  },
  // set (x, z in cells) or remove (null) the point
  point(x, z) {
    const w = Walk.w; if (!w) return;
    if (x == null) { if (w.way) { w.way = null; toast(tr('📍 Точка убрана', '📍 Point removed'), 1200); } }
    else { w.way = { x: Math.round(x), z: Math.round(z) }; Sfx.play('ok'); }
    this.lsig = ''; Minimap.lx = NaN;
  },
  at(x, z) { return [this.vw / 2 + (x - this.cx) / this.sc * this.k, this.vh / 2 + (z - this.cz) / this.sc * this.k]; },
  dist(m) { return m < 1000 ? tr('{0} м', '{0} m', Math.round(m)) : tr('{0} км', '{0} km', (m / 1000).toFixed(1)); },
  tick(w, p) {
    if (!this.on) return; if (w !== this.w || !w.inf) return this.close();
    if (this.follow && (p.x !== this.cx || p.z !== this.cz)) { this.cx = p.x; this.cz = p.z; this.place(); }
    // fill the empty texels from the centre outwards, then keep refreshing what is there
    const n = this.nf, t = now(), ord = this.order, src = this.src;
    if (this.fp < n) { do { for (let b = 0; b < 64 && this.fp < n; b++) { const q = ord[this.fp++]; if (!src[q]) { this.sample(q); this.dirty = true; } } } while (this.fp < n && now() - t < 5); }
    else for (let b = 0; b < 512; b++) { if (this.sample(ord[this.rp])) this.dirty = true; if (++this.rp >= n) this.rp = 0; }
    if (this.dirty && t - this.drawT > 140) { this.dirty = false; this.drawT = t; this.compose(); }
    // the player, the home, the point and the line to it
    const way = w.way, sig = [p.x | 0, p.z | 0, (p.yaw * 40) | 0, way ? way.x + ':' + way.z : ''].join(); if (sig === this.lsig) return; this.lsig = sig;
    const e = this.el, put = (q, x, z, rot) => { const a = this.at(x, z); $(q, e).style.transform = `translate(${a[0].toFixed(1)}px,${a[1].toFixed(1)}px)` + (rot != null ? ` rotate(${rot.toFixed(3)}rad)` : ''); return a; };
    const a = put('.bmp', p.x, p.z, Math.PI - p.yaw), hb = w.meta.box, sp = w.meta.spawn, hx = hb ? (hb.x0 + hb.x1) / 2 : sp.x, hz = hb ? (hb.z0 + hb.z1) / 2 : sp.z; put('.bmh', hx, hz);
    const y = $('.bmy', e), l = $('.bml', e); y.classList.toggle('hidden', !way); l.classList.toggle('hidden', !way); $('[data-bm=del]', e).classList.toggle('hidden', !way);
    const home = (hb ? dRect(p.x, p.z, hb.x0, hb.z0, hb.x1, hb.z1) : Math.hypot(hx - p.x, hz - p.z)) / 5;
    let txt = '🏠 ' + (home < .5 ? tr('дома', 'home') : this.dist(home));
    if (way) { const b = put('.bmy', way.x, way.z), dx = b[0] - a[0], dz = b[1] - a[1]; l.style.width = Math.hypot(dx, dz).toFixed(1) + 'px'; l.style.transform = `translate(${a[0].toFixed(1)}px,${a[1].toFixed(1)}px) rotate(${Math.atan2(dz, dx).toFixed(4)}rad)`; txt = '📍 ' + this.dist(Math.hypot(way.x - p.x, way.z - p.z) / 5) + ' · ' + txt; }
    $('.bmd', e).textContent = txt; $('.bmi', e).textContent = '↔ ' + this.dist(this.vw / this.k * this.sc / 5);
  },
});
