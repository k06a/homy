// ---------- the big map: a tap on the minimap opens it over the whole screen ----------
// North is up. Drag moves the map (it glides on after a flick), + − (wheel, pinch) change the scale, 🎯 returns to the player.
// A tap puts a mark (up to NAVI_MAX, each with a sign from a picker) and makes it the current one: the navigator (73_navi.js) lays the way to it
// along the roads, drawn here and on the minimap, until the player gets there. A tap on a mark opens the picker for it: another sign,
// 🧭 the way to it (or no way), 🚕 a taxi there (79_taxi.js), 🗑️ remove. The marks are kept in the save.
// The picture is the minimap's own sampler (the top blocks of loaded columns, the landscape function further out) on a second
// 256 × 256 bitmap: BigMap inherits Minimap and only has buffers, an origin and a scale of its own.
// SMOOTH BY CONSTRUCTION: what the fingers do never waits for the picture.
//  · The scale z (cells per texel on screen) is continuous. The bitmap is sampled at one of the levels BM_SC, the smallest that is not finer
//    than z, and the canvas is stretched by sc / z (at most 2×), so a pinch or the wheel scales the ready picture at once.
//  · When z crosses a level, the old picture stays on the screen on its own canvas, stretched as needed, and the new level is drawn over it
//    from the centre outwards, a few milliseconds per frame; the old one fades out when the new one is complete.
//  · A drag only moves the canvas; the bitmap follows in steps of 8 texels and is put on the canvas in the same frame, so the picture never
//    jumps. Pointer events only record where the map should be, the canvas is moved once per frame (tick).
// ZOOMING FAR OUT: the world is a function of the coordinates, so any scale can be drawn. A coarse level asks the landscape
// for its own scale (Terr.q); it appears at once in 4 × 4 blocks and then sharpens, a few milliseconds per frame. The roads and the settlements
// are not texels but lines and dots on a canvas of their own (drawRoads), with the hierarchy of the network as levels of detail: close up every
// road along its real line, further out the roads and motorways, further still the motorways as straight edges between the cities, then the land alone.
// THE MAP IS THE WORLD SEEN FROM ABOVE: at every scale the picture is the land itself drawn by the renderer of the game with an
// orthographic camera straight down (draw3d): blocks, furniture, people, animals, cars, water and the sun's shadows close in, the far
// levels of the land further out, always in the game's own pixels. While the map is open the land is made around the middle of the map
// and the scale sets its levels of detail (focus): a cube covers at most BM_CUBE pixels of the map, so the detail follows the zoom.
// The map covers the view of the walk, which is not drawn meanwhile: the map costs no more than walking.
// The schematic picture above (the sampler) lies inside the render as an underlay (under): where the land is not made yet (a long drag,
// a big zoom out) it shows instead of a hole until the land covers it. On top stay the roads as lines further out (a street
// is thinner than a pixel there), the way, the marks, the player and the names of the places.
// Indoors (a ceiling over the head) everything above that ceiling is lifted away around the player, so the map shows the room
// with its furniture, the walls as dark lines between the rooms, like a floor plan.
// PLAYING FROM ABOVE (🎮, the other mode of the map; 👁 is the map to look at): the same body walks, drives and flies with the same
// physics, only the camera is the map. It follows the player with a lead in the direction of travel and rises with the speed (close on foot,
// higher in a car, high on a plane or a dragon); + − and the fingers only correct that height. The keys are those of the body or the
// seat: ↑ forward where it faces, ↓ back, ← → turn, on foot and at the wheel; the stick on foot runs where it is pushed (steer()); the map stays north up; moving while just looking at the map switches to play mode. A finger anywhere on the map is the joystick. Whatever rises over the player near them (a crown, a roof, a bridge, the floor
// above) is drawn through a screen door that lets the body show, and the floor cut leaves the floor above as a ghost (FS_MAIN uOcc).
// IT IS A WAY TO LOOK, NOT A STATE OF THE WORLD: nothing that is saved or sent to the other players knows about it (the body, its turn and the
// vehicle are what they are in any view), so in a shared world one player may play from above while another walks in a headset.
// cells per texel: 51 m … 210 km across the bitmap. The last three show the continents, the oceans and the islands
// (31_terrgeo.js)
const BM_SC = [1, 2, 4, 8, 16, 32, 64, 128, 256, 512, 1024, 2048, 4096];
// The lines over the picture (roads, the way, the names) lie on a canvas BM_RM times the screen, drawn for one view (rd0) and moved
// and scaled by CSS like the bitmap: a drag or a pinch does not draw them again until the view leaves its margin (drawing them every
// frame of a drag was the slowest part of the map on a software renderer: a full-screen canvas of paths and text).
const BM_RM = 1.5;
const BM_RD = [40, 120, 520], BM_ZMIN = .15, BM_TOWN = 6, BM_CUBE = 6, BM_LIFE = 2;   // BM_LIFE: from this many cells per pixel of the game in, the map shows the life around its middle (a person is about 3 cells across)
// play from above: cells across the screen standing still, more per cell per second over a walk, the lead (seconds of travel ahead),
// how far the lead may take the player from the middle (a share of the way to the nearer edge), the zoom the player may add or take away
const BM_FR = 9, BM_FN = 40, BM_POUT = 2.2, BM_TURN = 3.2, BM_PV = 110, BM_PS = 6, BM_PL = .9, BM_PM = .45, BM_PZ = [.3, 4];
let BM_UNDER = null;   // the program that lays the schematic picture under the real one
const bmSm = x => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
// The flight between the eyes and the map: BM_FLY ms on Apple's ease-in-out time curve, cubic-bezier(.42, 0, .58, 1)
// (x(t) is solved by Newton's method; y(t) of that curve is 3t² − 2t³)
const BM_FLY = 800, bmEase = iosEase;
const BigMap = Object.assign(Object.create(Minimap), {
  on: false, play: !!store.get('bmplay', 0), pz: 1, sp: 0, ld: [0, 0], vel: [0, 0], lp: null, jy: null, el: null, ra: 0, cut: null, cutT: 0, si: 2, cx: 0, cz: 0, k: 1, vw: 0, vh: 0, follow: true, lsig: '', z: 16, zt: 16, vx: 0, vz: 0, held: false, moved: true, old: null, zT: 0,
  isOpen() { return this.on; },
  // playing from above right now: the map is open in 🎮 (never in a headset, which always looks with the eyes)
  top() { return this.on && this.play && !VR.two; },
  // the controls follow the screen: whenever the map is open, in both modes (not in a headset)
  scr() { return this.on && !VR.two; },
  toggle() { this.on ? this.close() : this.open(); },
  make() {
    const S = MM_S, e = this.el = el(`<div id="bmap" class="hidden"><div class="bmc"><canvas width="${S}" height="${S}"></canvas><canvas width="${S}" height="${S}"></canvas></div><canvas class="bmr"></canvas><i class="bml"></i><i class="bmh">🏠</i><i class="bmy hidden">📍</i><b class="bmk"></b><i class="bmp"></i><i class="bmz"></i><i class="bme hidden"><b></b><span></span></i>
      <div class="bmq hidden"><div class="bmqi">${NAVI_IC.map((c, i) => `<button class="btn" data-bm="ic" data-i="${i}">${c}</button>`).join('')}</div><div class="bmqa"><button class="btn" data-bm="go">🧭</button><button class="btn" data-bm="taxi">🚕</button><button class="btn red" data-bm="rm">🗑️</button><button class="btn" data-bm="ok">✓</button></div></div>
      <div class="bmt"><span class="bmw"></span><b class="bmd"></b><span class="bmi"></span></div>
      <div class="bms hidden"><div class="bmsl"></div></div>
      <div class="bmx"><button class="btn" data-bm="play" data-k="P">🗺️</button><button class="xb btn" data-bm="x"><i class="xx"></i></button></div>
      <button class="btn bmg" data-bm="game" data-k="P">🎮 ${tr('Играть', 'Play')}</button>
      <div class="bmb"><button class="btn" data-bm="+">+</button><button class="btn" data-bm="-">−</button><button class="btn" data-bm="me">🎯</button><button class="btn" data-bm="find">🔍</button><button class="xb btn red hidden" data-bm="del">📍<i class="xx"></i></button></div></div>`);
    Walk.hud.appendChild(e);
    this.cvs = [...e.querySelectorAll('.bmc canvas')]; this.rcv = $('.bmr', e); this.rcx = this.rcv.getContext('2d'); this.ctxs = this.cvs.map(c => c.getContext('2d')); this.ci = 0; this.cv = this.cvs[0]; this.ctx = this.ctxs[0]; this.cvs[1].style.opacity = 0;
    this.img = this.ctx.createImageData(S, S); this.out = new Uint32Array(this.img.data.buffer);
    this.rgb = new Uint32Array(S * S); this.hgt = new Int16Array(S * S); this.src = new Uint8Array(S * S); this.hex = new Map();
    this.R = S; this.nv = this.nf = S * S;
    // one finger drags the map, a tap without a drag sets the point; two fingers change the scale around the point between them
    const P = new Map(), box = $('.bmc', e); let moved = 0, pinch = 0, z0 = 0, lt = 0;
    const mid = () => { const q = [...P.values()]; return [(q[0][0] + q[1][0]) / 2, (q[0][1] + q[1][1]) / 2, Math.hypot(q[0][0] - q[1][0], q[0][1] - q[1][1])]; };
    // playing (🎮): a finger in the thumb's corner (zone) is the joystick (it starts where the finger lands), two change the height of the
    // camera. A finger dragging the map anywhere else, the mouse dragging it, or two fingers pulling it far out turn it into the map (🗺)
    const zone = (x, y) => { const r = this.el.getBoundingClientRect(), lx = (x - r.left) / this.vw, ly = (y - r.top) / this.vh; return ly > .35 && (Walk.lh ? lx > .45 : lx < .55); };
    box.addEventListener('pointerdown', ev => {
      try { box.setPointerCapture(ev.pointerId); } catch (e) {}
      P.set(ev.pointerId, [ev.clientX, ev.clientY]); this.held = true; this.vx = this.vz = 0; this._pan = null; lt = now();
      if (P.size === 1) {
        moved = 0;
        if (this.top() && ev.pointerType !== 'mouse' && zone(ev.clientX, ev.clientY)) this.stick(ev.pointerId, ev.clientX, ev.clientY);
      } else { this.stick(null); pinch = mid()[2]; z0 = this.top() ? this.pz : this.z; moved = 99; }
    });
    box.addEventListener('pointermove', ev => {
      const a = P.get(ev.pointerId); if (!a) return; const dx = ev.clientX - a[0], dz = ev.clientY - a[1]; a[0] = ev.clientX; a[1] = ev.clientY;
      if (this.top()) {
        if (this.jy && this.jy.id === ev.pointerId) return this.stick(ev.pointerId, ev.clientX, ev.clientY);
        if (P.size === 2 && pinch) { const pz = z0 * pinch / Math.max(20, mid()[2]); if (pz <= BM_POUT) { this.pz = clamp(pz, BM_PZ[0], BM_PZ[1]); return; } this.browse(); z0 = this.z; pinch = mid()[2]; return; }
        if (P.size !== 1) return; moved += Math.abs(dx) + Math.abs(dz); if (moved <= 8) return; this.browse();   // the map dragged: from here on as on the map
      }
      if (P.size === 1) {
        moved += Math.abs(dx) + Math.abs(dz); if (moved <= 8) return;
        const f = this.z / this.k, t = now(), dt = Math.max(4, t - lt); lt = t; this.follow = false; this.cx -= dx * f; this.cz -= dz * f; this.moved = true;
        this.vx = lerp(this.vx, -dx * f / dt, .5); this.vz = lerp(this.vz, -dz * f / dt, .5);   // cells per ms, for the glide after the finger lifts
      } else if (P.size === 2 && pinch) { const m = mid(); this.zoom(z0 * pinch / Math.max(20, m[2]), m[0], m[1], true); }
    });
    const up = ev => { const a = P.get(ev.pointerId); if (!a) return; P.delete(ev.pointerId); this.held = P.size > 0; if (this.jy && this.jy.id === ev.pointerId) this.stick(null); if (P.size) { this.vx = this.vz = 0; pinch = 0; } else if (now() - lt > 90) this.vx = this.vz = 0;
      if (ev.type === 'pointerup' && moved <= 8 && !P.size && !this.top()) this.tap(a[0], a[1]); };
    box.addEventListener('pointerup', up); box.addEventListener('pointercancel', up);
    box.addEventListener('wheel', ev => { ev.preventDefault(); this.zoom(this.zt * Math.exp(clamp(ev.deltaY, -240, 240) * .0022), ev.clientX, ev.clientY); }, { passive: false });
    e.addEventListener('click', ev => {
      const b = ev.target.closest('[data-bm]'); if (!b) return;
      ev.stopPropagation(); Sfx.play('ui'); const a = b.dataset.bm;
      if (a === 'x') this.close();
      else if (a === 'play') this.setPlay(!this.play);
      else if (a === 'game') this.setPlay(true);
      else if (a === 'me') { this.vx = this.vz = 0; this.lsig = ''; const p = Walk.p; if (p && !this.top()) this.panTo(p.x, p.z, this.zt, true); else this.follow = true; }
      else if (a === 'del') this.point(null);
      else if (a === 'find') this.find(!this.fOn);
      else if (a === 'fi') this.goTo(this.fl[+b.dataset.i]);
      else if (a === 'ic') { Navi.sign(this.w, this.sel, +b.dataset.i); this.edit(this.sel); }
      else if (a === 'go') { Navi.pick(this.w, this.w.mark === this.sel ? -1 : this.sel); this.edit(this.sel); }
      else if (a === 'taxi') { const m = Navi.marks(this.w)[this.sel]; if (m) { this.edit(-1); Taxi.call(m.x, m.z); } }
      else if (a === 'rm') { Navi.del(this.w, this.sel); this.edit(-1); }
      else if (a === 'ok') this.edit(-1);
      else this.scale(a === '+' ? -1 : 1);
    });
    addEventListener('resize', () => { if (this.on) this.size(); });
  },
  open() {
    const w = Walk.w, p = Walk.p; if (!w || !w.inf) return; if (!this.el) this.make(); Log.add('ui', 'bigmap open · ' + Log.snap());
    if (typeof Catalog !== 'undefined' && Catalog.isOpen()) Catalog.close(); Walk.pet(false);
    this.on = true; this.follow = true; this.w = w; this.el.classList.remove('hidden'); Walk.hud.classList.add('bmap'); Walk.layoutHud(); if (this.flyTo(1)) this.el.style.opacity = 0;
    this.rds = new Map(); this.rcd = new Map(); this.rdD = true; this.cx = p.x; this.cz = p.z; this.vx = this.vz = 0; this.z = this.zt = clamp(this.zt, BM_ZMIN, BM_SC[BM_SC.length - 1]); this.ax = null; this.sel = -1; this.edit(-1); this.drop(); this.size(); this.level(true); Sfx.play('ui');
    this.lp = null; this.sp = 0; this.ld[0] = this.ld[1] = 0; this.vel[0] = this.vel[1] = 0; this.mode();
    if (this.play) return this.hint();
    if (!w.way) toast(tr('📍 Тапни по карте, чтобы поставить метку: 🧭 путь к ней или 🚕 такси', '📍 Tap the map to set a mark: 🧭 the way there or 🚕 a taxi'), 2600);
  },
  // cut: at once, with no flight (another world, the walk is left)
  close(cut) { if (!this.on) return; this.on = false; this.pin = null; Sim.E = null; this.stick(null); this.find(false); Walk.hud.classList.remove('bmap', 'bmplay'); Walk.layoutHud(); if (cut || !this.flyTo(0)) { this.flt = null; this.flk = -1; this.el.classList.add('hidden'); this.el.style.opacity = this.el.style.pointerEvents = ''; } },
  // ---- the flight out of the body to the map and back ----
  // Anton: the view flies out of the body to show the map and back, easing in and out along a curve as Apple does. The view of the walk
  // turns to look down, glides over the middle of the map and rises until its picture is the map's own: k = 0 is the eyes, 1 the map.
  // From there the straight-down picture without perspective (draw3d) takes over. Reversing in the middle starts from where it is.
  flt: null, flk: -1, flHold: null, flR: 0,
  flyTo(k1) {
    if (VR.two || Game.state !== 'walk' || !this.el || !Walk.w || !Walk.w.inf) return false;
    const k0 = this.flt ? this.flk : 1 - k1;
    this.flt = { t0: now(), k0, k1, ms: BM_FLY * Math.abs(k1 - k0) }; this.flk = k0; Log.add('ui', 'map flight ' + k0.toFixed(2) + ' → ' + k1); this.el.style.pointerEvents = k1 ? '' : 'none'; return true;
  },
  // once a frame from the walk before its camera is set: where the flight is (−1: none). flHold holds it still (the shots of the flight)
  flyTick() {
    const f = this.flt; if (!f) return this.flk = -1;
    if (VR.two || Game.state !== 'walk') { this.flt = null; this.el.style.opacity = this.el.style.pointerEvents = ''; if (!this.on) this.el.classList.add('hidden'); return this.flk = -1; }
    const u = f.ms > 0 ? (now() - f.t0) / f.ms : 1, k = this.flHold != null ? this.flHold : f.k0 + (f.k1 - f.k0) * bmEase(u);
    this.el.style.opacity = bmSm((k - .6) / .4).toFixed(3);   // the marks, the roads drawn over it and the buttons come at the end
    if (u >= 1 && this.flHold == null) { Log.add('ui', 'map flight done ' + f.k1); this.flt = null; this.el.style.opacity = this.el.style.pointerEvents = ''; if (!f.k1) this.el.classList.add('hidden'); return this.flk = -1; }
    return this.flk = k;
  },
  // the camera of the walk on its way: it turns to look straight down (north up, as the map), its pivot glides from the eyes to the ground
  // in the middle of the map, then it rises. The height grows and the field of view narrows at constant rates against k (log scale), so the
  // ground seems to move away at one speed; at the end the view is so narrow that from that height it is the map's picture without perspective
  // (the error of a thing LSY high at the edge is about a pixel). Returns how far the camera is from the pivot.
  flyCam(cam, k, w) {
    const e = cam.eye, f = cam.f, r = Render.cur, g = Render.rt.k / Render.dpr * this.z / this.k, Hh = r[3] * g / 2, T = w.T, q0 = T.q, w0 = WL;
    T.q = 0;
    const rawH = w.readyAt && !w.readyAt(this.cx, this.cz, this.cx, this.cz) ? T.natC(this.cx, this.cz) : T.at(this.cx, this.cz);
    const gy = Math.max(rawH, WL); T.q = q0; WL = w0;
    const o = bmSm(k / .7), t0 = Math.tan(cam.fov / 2), t1 = Math.min(t0, Math.max(.002, g / 80)), D1 = Hh / t1, d0 = 2, D = d0 * Math.pow(D1 / d0, k) - d0 * (1 - k);
    if (!(D >= 0 && D < 1e7 && gy > -1e6 && k >= 0 && k <= 1)) { Log.add('ui', 'map flight: broken camera k ' + k + ' D ' + D + ' gy ' + gy); this.flt.ms = 0; return 0; }   // never a broken camera: the flight ends on the next frame instead
    const y0 = Math.atan2(f[0], f[2]), p0 = Math.asin(clamp(f[1], -1, 1)); let dy = Math.PI - y0; dy -= TAU * Math.round(dy / TAU);
    const yw = y0 + dy * o, pt = p0 + (1e-3 - Math.PI / 2 - p0) * o, cp = Math.cos(pt);
    f[0] = cp * Math.sin(yw); f[1] = Math.sin(pt); f[2] = cp * Math.cos(yw);
    e[0] += (this.cx - e[0]) * o - f[0] * D; e[1] += (gy - e[1]) * o - f[1] * D; e[2] += (this.cz - e[2]) * o - f[2] * D;
    cam.fov = 2 * Math.atan(t0 * Math.pow(t1 / t0, k)); cam.roll *= 1 - o; cam.near = Math.max(.35, D * .02); cam.far += D; Render.far = cam.far; Render.near = cam.near;
    this.flA = Math.max(0, e[1] - gy); this.flR = D * Math.tan(cam.fov / 2) / Hh; return D;   // flR: the ground a pixel covers against the map's (1 at the end)
  },
  // the fog of war and the curve of the little planet move out with the height: from above the map shows the land as it is
  // the weather fades on the way up (the map shows the land under the clouds); its strength in the shader (Wx.bind)
  flyWx() { return 1 - bmSm((this.flk - .3) / .6); },
  flyFog(ro) { const a = this.flA || 0; ro.fogR += a * 3; if (Render.fogD) Render.fogD = ro.fogR; Render.fogA *= 1 - bmSm(this.flk / .5); },
  // 🗺 the map ↔ 🎮 play on it. Only this device: the world and the other players never know (see the top of the file).
  // keep: the player moved the map away (a drag, a zoom far out): it stays where it is, at its scale. Back to play the camera lands
  // on the player smoothly (land, see cam())
  setPlay(on, keep) {
    const was = this.play; this.play = !!on; store.set('bmplay', on ? 1 : 0); this.stick(null); this.vx = this.vz = 0; this.edit(-1); this.find(false);
    if (on) { this.land = this.on && !this.follow; this.follow = true; this.pz = 1; this.lp = null; this.ld[0] = this.ld[1] = 0; if (!this.zt0) this.zt0 = this.zt; }
    else if (keep) { this.follow = false; this.zt0 = 0; }
    else { this.follow = true; if (this.zt0) { this.zoom(this.zt0); this.zt0 = 0; } }   // back to the map: the scale it had before
    this.mode(); if (this.on && was !== this.play) this.hint(keep);
  },
  browse() { if (this.top()) this.setPlay(false, true); },
  mode() {
    const on = this.on && this.play;
    this.el.classList.toggle('play', on); this.el.classList.toggle('desk', !!Mouse.desk); Walk.hud.classList.toggle('bmplay', this.on && on);
    Walk.layoutHud();   // the rows the map hides (visibility) no longer push the buttons of play mode up: the column goes back to its corner
  },
  // a word on the mode switched to: the full hint of play the first times on this device, then only its name
  hint(auto) {
    if (!this.play) return toast(auto ? tr('🗺️ Карта: смотри, ищи 🔍, ставь метки · 🎮 вернёт к игре', '🗺️ Map: look around, search 🔍, set marks · 🎮 takes you back to playing') : tr('🗺️ Карта', '🗺️ Map'), auto ? 2400 : 1200);
    const n = store.get('bmh', 0); if (n >= 3) return toast(tr('🎮 Игра сверху', '🎮 Playing from above'), 1200); store.set('bmh', n + 1);
    const deskMsg = tr(
      '🎮 Игра сверху: ↑ вперёд, куда смотришь, ↓ назад, ← → поворот (WASD так же), пешком и за рулём. Потяни карту мышью или отдали колесом — откроется 🗺️',
      '🎮 Playing from above: ↑ goes forward where you face, ↓ back, ← → turn (WASD alike), on foot and driving. Drag the map or zoom out with the wheel to open 🗺️'
    );
    const touchMsg = tr(
      '🎮 Игра сверху: палец у кольца внизу — джойстик. Куда тащишь, туда и бежишь или едешь. Потянешь карту — откроется 🗺️',
      '🎮 Playing from above: a finger by the ring below is the joystick. You run or drive where you drag it. Drag the map to open 🗺️'
    );
    toast(Mouse.desk ? deskMsg : touchMsg, 3600);
  },
  // the joystick of play mode: it starts where the finger lands (null: let go). Walk.update reads Walk.joy, as from the walking joystick
  stick(id, x, y) {
    const W = Walk, jb = W.hud && $('#joyb', W.hud), jk = W.hud && $('#joyk', W.hud);
    if (id == null) { if (this.jy) { this.jy = null; W.stick(0, 0); if (jb) jb.classList.add('hidden'); this.el.classList.remove('jy'); } return; }
    if (!this.jy || this.jy.id !== id) { this.jy = { id, x0: x, y0: y }; this.el.classList.add('jy'); if (jb) { jb.classList.remove('hidden'); jb.style.left = x + 'px'; jb.style.top = y + 'px'; } }
    W.stick((x - this.jy.x0) / 56, (y - this.jy.y0) / 56);   // past the edge of the ring: running, as with the walking joystick
  },
  // The input on the map (mx right, mz up) → what Walk.update moves with. The keys are those of the body or the seat (Anton: up is
  // forward where it faces, on foot and at the wheel): ↑ forward where the body or the car faces, ↓ back, ← → turn (on foot the body
  // turns BM_TURN rad/s, at the wheel ← → is the wheel); the stick is of the screen, on foot (below) and at the wheel (Drive.input, 73_aim.js: the vehicle goes where it is pulled).
  // The map never turns and stays north up. A dragon or a plane flies the same way: the rider's gaze stays along its own way (they
  // follow the gaze, see Drive.fly, Plane.fly), so the input alone steers and pulls it.
  steer(mx, mz, dt) {
    const W = Walk, p = W.p, v = W.ride;
    if (v) {
      const c = v.car || v;
      if (c.kind === 'dragon' || c.kind === 'plane') { p.yaw = c.yaw; p.pitch = c.kind === 'plane' && !c.air && mz > .2 ? .3 : 0; }   // a plane on the runway: the nose comes up by itself at the speed of the take-off
      return [mx, mz];
    }
    if (Sit.on) return [mx, mz];
    // on foot the joystick (a finger, a gamepad stick) is of the screen (Anton: the body runs where you drag): the body turns to where
    // it is pushed and runs there, north up; the keys stay those of the body
    if (Math.hypot(W.joy[0], W.joy[1]) > .05) {
      if (Math.hypot(mx, mz) < .05) return [0, 0];
      p.yaw = _turn(p.yaw, Math.atan2(mx, -mz), dt * 12); p.pitch += (-.35 - p.pitch) * Math.min(1, dt * 4);
      const s = Math.sin(p.yaw), q = Math.cos(p.yaw), dz = -mz;
      return [dz * s - mx * q, mx * s + dz * q];   // [sideways, ahead] of the body's turn
    }
    p.yaw -= mx * BM_TURN * dt; p.pitch += (-.35 - p.pitch) * Math.min(1, dt * 4);   // → turns the body to its right (the yaw falls, as a car's wheel to the right); the eyes a little down (what is at hand: the green button)
    return [0, mz];
  },
  // the camera of play mode: over the player with a lead along the way, as high as the speed asks (the player's + − correct it)
  cam(p, s) {
    const L = this.lp || (this.lp = [p.x, p.z]), dx = p.x - L[0], dz = p.z - L[1], V = this.vel; L[0] = p.x; L[1] = p.z;
    const jump = Math.hypot(dx, dz) > 40, vx = s > 0 && !jump ? dx / s : 0, vz = s > 0 && !jump ? dz / s : 0, a = 1 - Math.exp(-s * 5);   // carried somewhere else in one frame (a frame is at most 50 ms: 40 cells is faster than anything flies): no speed
    V[0] += (vx - V[0]) * a; V[1] += (vz - V[1]) * a;
    const v = Math.hypot(V[0], V[1]); this.sp += (v - this.sp) * (1 - Math.exp(-s / (v > this.sp ? .8 : 2.4)));   // up at once, down slowly: a stop at the lights does not zoom in
    this.zt = clamp((BM_PV + BM_PS * Math.max(0, this.sp - 12)) / (MM_S - 24) * this.pz, BM_ZMIN, BM_SC[BM_SC.length - 1]);
    const lim = Math.min(this.vw, this.vh) / 2 * Math.max(this.z, this.zt) / this.k * BM_PM; let tx = V[0] * BM_PL, tz = V[1] * BM_PL; const tl = Math.hypot(tx, tz); if (tl > lim) { tx *= lim / tl; tz *= lim / tl; }
    if (jump) { this.ld[0] = this.ld[1] = 0; } const b = 1 - Math.exp(-s * 2.2); this.ld[0] += (tx - this.ld[0]) * b; this.ld[1] += (tz - this.ld[1]) * b;
    let cx = p.x + this.ld[0], cz = p.z + this.ld[1];
    if (this.land) { if (jump || Math.hypot(cx - this.cx, cz - this.cz) < this.z * 3) this.land = false; else { const k = 1 - Math.exp(-s * 4); cx = this.cx + (cx - this.cx) * k; cz = this.cz + (cz - this.cz) * k; } }   // back from the map: the camera glides down to the player
    if (cx !== this.cx || cz !== this.cz) { this.cx = cx; this.cz = cz; this.moved = true; }
  },
  size() { this.vw = this.el.clientWidth; this.vh = this.el.clientHeight; const d = Math.min(2, devicePixelRatio || 1); this.rcv.width = Math.round(this.vw * BM_RM * d); this.rcv.height = Math.round(this.vh * BM_RM * d); this.rd0 = null; this.rdF = true; this.rdp = d; this.rdD = true; this.k = Math.max(this.vw, this.vh) / (MM_S - 24); this.lsig = ''; this.moved = true; },
  // the level the bitmap is sampled at: the smallest that is not finer than the scale on screen (so the bitmap always covers the screen)
  // (on the way out the scale it is easing to counts already: the coarser level starts at once)
  want() { const z = Math.max(this.z, this.zt); let i = 0; while (i < BM_SC.length - 1 && BM_SC[i] < z * .999) i++; return i; },
  drop() { if (this.old) { this.old.cv.style.opacity = 0; this.old = null; } },
  // another level (or a new world): the picture on the screen moves to the back canvas and stays until the new one is complete
  level(clean) {
    const S = MM_S, had = !clean && this.fp > 0;
    if (had) { this.drop(); this.old = { cv: this.cv, ox: this.ox, oz: this.oz, sc: this.sc }; this.ci ^= 1; this.cv = this.cvs[this.ci]; this.ctx = this.ctxs[this.ci]; this.old.cv.style.transition = 'none'; this.old.cv.style.opacity = 1; }
    this.cv.style.transition = 'none'; this.cv.style.opacity = 1; this.ctx.clearRect(0, 0, S, S);
    this.si = this.want(); this.sc = BM_SC[this.si]; this.src.fill(0); this.fp = this.rp = this.f0 = 0; this.ph = this.sc >= 16 ? 0 : 1; this.dirty = true; this.drawT = 0;
    // closer: the finer picture grows over the old one from the centre. Farther: the old one stays on top and the new, coarser one
    // appears around it first (the texels beyond the old picture's edge are sampled before the ones under it)
    const far = had && this.sc > this.old.sc; this.cv.style.zIndex = far ? 0 : 1;
    if (had) { this.old.cv.style.zIndex = far ? 1 : 0; if (far) { const r = S / 2 * this.old.sc / this.sc * .8, od = this.od; let a = 0, b = this.nf; while (a < b) { const m = (a + b) >> 1; if (od[m] < r) a = m + 1; else b = m; } this.f0 = a; } }
    this.ox = Math.round((this.cx / this.sc - S / 2) / 8) * 8; this.oz = Math.round((this.cz / this.sc - S / 2) / 8) * 8;
    this.fillCached(0, S);
    this.lsig = ''; this.moved = true;
  },
  fresh() { this.level(true); },
  // + and − : one step of the scale, eased; zoom(): any scale, around a point of the screen (the cursor, the middle of a pinch)
  scale(d) { this.zoom(this.zt * (d > 0 ? 1.7 : 1 / 1.7)); },
  zoom(z, sx, sy, now_) {
    if (this.top()) { const pz = this.pz * z / Math.max(1e-6, this.zt); if (pz <= BM_POUT) { this.pz = clamp(pz, BM_PZ[0], BM_PZ[1]); return; } this.browse(); }   // playing: the camera keeps its own height, the player only corrects it; far out it is the map
    this.zt = clamp(z, BM_ZMIN, BM_SC[BM_SC.length - 1]); this.ax = sx == null || this.follow ? null : [sx - this.vw / 2, sy - this.vh / 2];
    if (now_) this.setZ(this.zt);
  },
  setZ(z) {
    const a = this.ax, f = (this.z - z) / this.k; if (a) { this.cx += a[0] * f; this.cz += a[1] * f; }   // the point under the fingers stays where it is
    this.z = z; this.moved = true; this.zT = now(); this.lsig = '';
  },
  // where the canvases lie on the screen; the bitmap follows the centre in steps of 8 texels and is redrawn at once, so nothing jumps
  place() {
    const S = MM_S, sc = this.sc; if (!sc) return;
    if (Math.abs(this.cx / sc - this.ox - S / 2) > 8 || Math.abs(this.cz / sc - this.oz - S / 2) > 8) {
      this.shift(Math.round((this.cx / sc - S / 2) / 8) * 8, Math.round((this.cz / sc - S / 2) / 8) * 8);
      this.fillCached(0, S);
      this.compose(); this.drawT = now(); this.dirty = false;
    }
    const put = (cv, ox, oz, c) => { const s = this.k * c / this.z; cv.style.transform = `translate(${(this.vw / 2 - (this.cx / c - ox) * s).toFixed(2)}px,${(this.vh / 2 - (this.cz / c - oz) * s).toFixed(2)}px) scale(${s.toFixed(5)})`; };
    put(this.cv, this.ox, this.oz, sc); if (this.old) put(this.old.cv, this.old.ox, this.old.oz, this.old.sc);
    this.lsig = '';
  },
  // set (x, z in cells) or remove (null) the point
  point(x, z) {
    const w = Walk.w; if (!w) return;
    if (x == null) { if (w.way) { if (w.mark >= 0) Navi.del(w, w.mark); else Navi.pick(w, -1); this.edit(-1); toast(tr('📍 Точка убрана', '📍 Point removed'), 1200); } }
    else { const i = Navi.add(w, x, z); if (i < 0) { toast(`📍 ${NAVI_MAX} / ${NAVI_MAX} 🗑️`, 1600); return; } Sfx.play('ok'); this.edit(i); }
    this.lsig = ''; Minimap.lx = NaN;
  },
  // a tap without a drag: on a mark it opens the picker for that mark, with the picker open it closes it, else a new mark goes there
  tap(sx, sy) {
    if (this.fOn) return this.find(false);
    const w = this.w, M = Navi.marks(w); let best = -1, bd = 26;
    for (let i = 0; i < M.length; i++) { const a = this.at(M[i].x, M[i].z), d = Math.hypot(a[0] - sx, a[1] - sy + 12); if (d < bd) { bd = d; best = i; } }
    if (best >= 0) { Sfx.play('ui'); this.edit(best === this.sel ? -1 : best); return; }
    if (this.sel >= 0) { this.edit(-1); return; }
    this.point(this.cx + (sx - this.vw / 2) / this.k * this.z, this.cz + (sy - this.vh / 2) / this.k * this.z);
  },
  // the picker for the mark i (-1: closed)
  edit(i) {
    const q = $('.bmq', this.el), m = Navi.marks(this.w)[i]; this.sel = m ? i : -1; q.classList.toggle('hidden', !m); this.lsig = '';
    if (!m) return; for (const b of q.querySelectorAll('[data-bm=ic]')) b.classList.toggle('on', +b.dataset.i === m.ic);
    $('[data-bm=go]', q).classList.toggle('on', this.w.mark === i);
    // 🚕 says how long a taxi takes there (real minutes:seconds) and the time of the game clock on arrival
    const tb = $('[data-bm=taxi]', q); tb.textContent = '🚕'; const g = this.eg = (this.eg || 0) + 1;
    Taxi.eta(m.x, m.z, (s, h) => { if (g !== this.eg || this.sel !== i) return; const S = Math.round(s), hh = Math.floor(h), hm = Math.floor((h - hh) * 60); tb.textContent = `🚕 ⏱${Math.floor(S / 60)}:${String(S % 60).padStart(2, '0')} 🕐${hh}:${String(hm).padStart(2, '0')}`; });
  },
  // the marks as signs on the map: the current one larger, the one being edited ringed
  marks() {
    const box = $('.bmk', this.el), M = Navi.marks(this.w), E = box.children;
    while (E.length < M.length) box.appendChild(el('<i class="bmm"></i>'));
    for (let i = 0; i < E.length; i++) {
      const e = E[i], m = M[i]; if (!m) { e.className = 'bmm hidden'; continue; }
      const a = this.at(m.x, m.z), c = 'bmm' + (i === this.w.mark ? ' on' : '') + (i === this.sel ? ' sel' : ''); if (e.className !== c) e.className = c;
      if (e._i !== m.ic) e.textContent = NAVI_IC[e._i = m.ic]; e.style.transform = `translate(${a[0].toFixed(1)}px,${a[1].toFixed(1)}px)`;
    }
    const q = this.pin, pe = this.pe || (this.pe = box.parentNode.appendChild(el('<i class="bmm on bmpin hidden"></i>')));   // the place shown by show()
    pe.classList.toggle('hidden', !q); if (q) { const a = this.at(q.x, q.z); if (pe.textContent !== q.e) pe.textContent = q.e; pe.style.transform = `translate(${a[0].toFixed(1)}px,${a[1].toFixed(1)}px)`; }
  },
  // the way to the current mark, over the roads
  drawWay(f, ox, oz) {
    const R = Navi.rt, c = this.rcx, d = this.rdp; if (!R || !this.w.way) return;
    c.beginPath(); R.pts.forEach((q, i) => i ? c.lineTo(q[0] * f + ox, q[1] * f + oz) : c.moveTo(q[0] * f + ox, q[1] * f + oz));
    c.setLineDash(R.road ? [] : [6 * d, 5 * d]); c.strokeStyle = '#06262e'; c.lineWidth = 8 * d; c.stroke(); c.strokeStyle = '#2ce8f5'; c.lineWidth = 4.5 * d; c.stroke(); c.setLineDash([]);
  },
  // ---- the roads and the settlements: lines and dots over the picture ----
  // What is in view is asked from the generator cell by cell, nearest to the middle first, one cell per frame (rcd: the cells that are done,
  // rds: their roads by key). The canvas is redrawn in the frame the view or the data changed.
  roads(w, t, t0) {
    const T = w.T, z = this.z;
    if (!Roads.ok(T) || z > BM_RD[2]) {
      if (this.rdOn || this.rdD) { this.rdOn = false; this.rdD = false; this.drawRoads(-1, 0, 0); }
      return;
    }
    this.rdOn = true;
    const mode = z > BM_RD[1] ? 1 : 0, hw = this.vw / this.k * z / 2, hh = this.vh / this.k * z / 2, g = v => Math.floor(v / ST_G);
    const canAsk = (!this.held && this.z === this.zt && !this.vx && !this.vz || t - (this.rcT || 0) > 250) && now() - t0 < .7;
    if (canAsk) {
      let best = null, bd = 1e9; const cx = g(this.cx), cz = g(this.cz);
      for (let gz = g(this.cz - hh); gz <= g(this.cz + hh); gz++) {
        for (let gx = g(this.cx - hw); gx <= g(this.cx + hw); gx++) {
          const k = Roads.key(gx, gz), c = this.rcd.get(k);
          if (c !== undefined && (c & 1 << mode)) continue;
          const x0 = gx * ST_G, z0 = gz * ST_G;
          if (w.readyAt && !w.readyAt(x0, z0, x0 + ST_G - 1, z0 + ST_G - 1)) {
            const kc = Settle.known && Settle.known(T, gx, gz);
            if (kc && kc.s && !this.rds.has('s' + k)) { this.rds.set('s' + k, { dot: kc.s }); this.rdD = true; }
            continue;
          }
          const d = Math.hypot(gx - cx, gz - cz);
          if (d < bd) { bd = d; best = [gx, gz, k, c | 0]; }
        }
      }
      if (best) {
        const [gx, gz, k, c] = best, x0 = gx * ST_G, z0 = gz * ST_G, s = Settle.cell(T, gx, gz).s;
        this.rcT = t; if (this.rds.size > 4000) { this.rds.clear(); this.rcd.clear(); }
        if (mode) {
          if (s && s.kind === 2) {
            this.rds.set('s' + k, { dot: s });
            for (const e of Roads.own(T, T._rn || Roads.init(T), gx, gz)) if (e.cls > 2) {
              this.rds.set('q' + e.key, {
                cls: e.cls, a: e.a, b: e.b, via: e.via,
                x0: Math.min(e.a.x, e.b.x), x1: Math.max(e.a.x, e.b.x), z0: Math.min(e.a.z, e.b.z), z1: Math.max(e.a.z, e.b.z),
              });
            }
          }
        } else {
          if (s) this.rds.set('s' + k, { dot: s });
          for (const r of Roads.list(T, x0, z0, x0 + ST_G, z0 + ST_G, 0)) this.rds.set(r.key, r);
          for (const r of Rail.list(T, x0, z0, x0 + ST_G, z0 + ST_G, 0)) this.rds.set(r.key, r);
          if (z <= BM_RD[0] / 2) for (const r of Roads.paths(T, x0, z0, x0 + ST_G, z0 + ST_G)) this.rds.set(r.key, r);
        }
        this.rcd.set(k, c | 1 << mode); this.rdD = true;
      }
    }
    if (z <= BM_TOWN && !this.held && now() - t0 < .7) this.plans(w, hw, hh);
    if (this.rdD && (this.rdF || !this.moving() || t - (this.rdT || 0) > 600)) {
      this.rdD = this.rdF = false; this.rdT = t; this.drawRoads(mode, hw, hh);
    }
  },
  // close in: the towns in view are planned (one per frame, the nearest first), so that their streets, buildings and shops can be drawn;
  // the texels over a town that were drawn as bare land are sampled again
  plans(w, hw, hh) {
    let best = null, bd = 1e18;
    for (const r of this.rds.values()) { const s = r.dot; if (!s || s.plan || s.x + s.R < this.cx - hw || s.x - s.R > this.cx + hw || s.z + s.R < this.cz - hh || s.z - s.R > this.cz + hh) continue; const d = Math.hypot(s.x - this.cx, s.z - this.cz); if (d < bd) { bd = d; best = s; } }
    if (!best) return; const P = Settle.soon(w, best); if (!P) return;   // (made in steps by the land's queue: drawn the frame it is whole)
    const S = MM_S, sc = this.sc, src = this.src;
    const i0 = Math.max(0, Math.floor(P.ox / sc) - this.ox), i1 = Math.min(S - 1, Math.ceil((P.ox + P.S) / sc) - this.ox), j0 = Math.max(0, Math.floor(P.oz / sc) - this.oz), j1 = Math.min(S - 1, Math.ceil((P.oz + P.S) / sc) - this.oz);
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) if (src[j * S + i] === 1) src[j * S + i] = 0;
    this.rdD = true;
  },
  // the buildings of the planned towns as their roof boxes (where the columns are loaded the picture has the real blocks), and the shops' signs
  drawTowns(f, ox, oz, x0, z0, x1, z1) {
    const c = this.rcx, d = this.rdp, w = this.w, z = this.z, sh = [];
    for (const r of this.rds.values()) {
      const s = r.dot, P = s && s.plan; if (!P || s.x + s.R < x0 || s.x - s.R > x1 || s.z + s.R < z0 || s.z - s.R > z1) continue;
      const B = P.boxes.filter(b => b[3] >= x0 && b[0] <= x1 && b[5] >= z0 && b[2] <= z1 && !w.cols.has(ckey(((b[0] + b[3]) / 2) >> 4, ((b[2] + b[5]) / 2) >> 4))).sort((a, b) => a[4] - b[4]);
      for (const b of B) { const id = b[6]; c.fillStyle = `rgb(${w.pr[id]},${w.pg[id]},${w.pb[id]})`; c.fillRect(b[0] * f + ox, b[2] * f + oz, (b[3] - b[0] + 1) * f, (b[5] - b[2] + 1) * f); }
      if (z < 2.5) { c.strokeStyle = 'rgba(20,18,30,.55)'; c.lineWidth = d; for (const b of B) if (b[4] - b[1] > 6) c.strokeRect(b[0] * f + ox, b[2] * f + oz, (b[3] - b[0] + 1) * f, (b[5] - b[2] + 1) * f); }
      // the buildings: each volume as its roof seen from above, a pitched roof in two halves (the far one darker) with its ridge
      const loaded = (x, z) => w.cols.has(ckey(x >> 4, z >> 4)), V = [];
      for (const bd of P.bld) if (bd.x1 >= x0 && bd.x0 <= x1 && bd.z1 >= z0 && bd.z0 <= z1 && !loaded((bd.x0 + bd.x1) >> 1, (bd.z0 + bd.z1) >> 1)) for (const v of bd.vols) V.push(v);
      V.sort((a, b) => a.y0 + a.h - b.y0 - b.h);
      const rgb = (id, k) => `rgb(${w.pr[id] * k | 0},${w.pg[id] * k | 0},${w.pb[id] * k | 0})`;
      for (const v of V) {
        const o = v.o | 0, X = (v.x0 - o) * f + ox, Z = (v.z0 - o) * f + oz, W = (v.x1 - v.x0 + 1 + 2 * o) * f, H = (v.z1 - v.z0 + 1 + 2 * o) * f, rt = v.rt, pit = rt === 'gable' || rt === 'hip', id = pit || rt === 'dome' ? v.rid : v.acc === 3 ? P.I.lodGlass : v.rid || v.wl;
        if (!pit) { c.fillStyle = rgb(id, 1); c.fillRect(X, Z, W, H); if (z < 2.5) { c.strokeStyle = 'rgba(20,18,30,.5)'; c.lineWidth = d; c.strokeRect(X, Z, W, H); } continue; }
        const ax = v.gx != null ? !!v.gx : v.x1 - v.x0 >= v.z1 - v.z0;
        c.fillStyle = rgb(id, 1); if (ax) c.fillRect(X, Z + H / 2, W, H / 2); else c.fillRect(X + W / 2, Z, W / 2, H);
        c.fillStyle = rgb(id, .72); if (ax) c.fillRect(X, Z, W, H / 2); else c.fillRect(X, Z, W / 2, H);
        if (z < 2.5) { c.strokeStyle = 'rgba(20,18,30,.55)'; c.lineWidth = d; c.strokeRect(X, Z, W, H); c.beginPath(); if (ax) { const m = rt === 'hip' ? Math.min(H / 2, W / 2) : 0; c.moveTo(X + m, Z + H / 2); c.lineTo(X + W - m, Z + H / 2); } else { const m = rt === 'hip' ? Math.min(H / 2, W / 2) : 0; c.moveTo(X + W / 2, Z + m); c.lineTo(X + W / 2, Z + H - m); } c.stroke(); }
      }
      for (const q of P.shops) if (q.x >= x0 && q.x <= x1 && q.z >= z0 && q.z <= z1 && VENUES[q.kind]) sh.push(q);
    }
    if (z > 3 || !sh.length) return; c.globalAlpha = 1;
    c.font = `${Math.round(16 * d)}px sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle';
    for (const q of sh) { const x = q.x * f + ox, y = q.z * f + oz; c.beginPath(); c.arc(x, y, 12 * d, 0, TAU); c.fillStyle = 'rgba(255,255,255,.92)'; c.fill(); c.strokeStyle = '#2a2433'; c.lineWidth = 1.5 * d; c.stroke(); c.fillStyle = '#000'; c.fillText(VENUES[q.kind].e, x, y + d); }
  },
  // the canvas of the lines follows the view by CSS; it is drawn again when the view leaves its margin, the scale went too far from
  // the one it was drawn at, or the map came to rest at another scale (the text sharp again)
  rdMove(t) {
    const r = this.rd0; if (!r) { this.rdD = this.rdF = true; return; }
    const s = r[2] / this.z, k = this.k / this.z, dx = (r[0] - this.cx) * k, dz = (r[1] - this.cz) * k, m = (BM_RM - 1) / 2 * .8;
    if (s < .8 || s > 1.25 || Math.abs(dx) > this.vw * m || Math.abs(dz) > this.vh * m || s !== 1 && !this.moving()) { this.rdD = this.rdF = true; return; }
    const tf = `translate(${dx.toFixed(2)}px,${dz.toFixed(2)}px) scale(${s.toFixed(5)})`; if (tf !== this.rdTf) this.rcv.style.transform = this.rdTf = tf;
  },
  drawRoads(mode, hw, hh) {
    hw *= BM_RM; hh *= BM_RM; this.rd0 = [this.cx, this.cz, this.z]; if (this.rdTf !== 'none') this.rcv.style.transform = this.rdTf = 'none';
    const c = this.rcx, d = this.rdp, z = this.z, f = this.k / z * d, ox = this.vw * BM_RM / 2 * d - this.cx * f, oz = this.vh * BM_RM / 2 * d - this.cz * f, x0 = this.cx - hw, x1 = this.cx + hw, z0 = this.cz - hh, z1 = this.cz + hh;
    c.clearRect(0, 0, this.rcv.width, this.rcv.height); c.lineJoin = c.lineCap = 'round';
    if (mode < 0) return this.drawWay(f, ox, oz);
    c.globalAlpha = 1 - this.ra;   // the buildings of the towns: the real picture has them
    if (z <= BM_TOWN) this.drawTowns(f, ox, oz, x0, z0, x1, z1);
    c.globalAlpha = this.ra ? this.roadK() : 1;
    const min = z > BM_RD[0] ? 2 : 1, CAS = [0, '#5a4630', '#3a3c42', '#7a4a10', '#7a2a10', '#4a3a26'], COL = [0, '#c9a878', '#f6f3e8', '#ffb030', '#ff7a3a', '#e9dcc0'], PX = [0, 1.2, 2, 3.2, 4, 1];
    for (let pass = 0; pass < 2; pass++) for (const cls of [5, 1, 2, 3, 4]) {
      if (cls === 5 ? z > BM_RD[0] / 2 || !pass : cls < min) continue; let any = false; c.beginPath();   // footpaths: thin dashes under the roads, close up only
      for (const r of this.rds.values()) {
        if (r.dot || r.cls !== cls || r.x0 > x1 || r.x1 < x0 || r.z0 > z1 || r.z1 < z0) continue;
        if (r.px) { if (mode) continue; const st = z > 24 ? 3 : 1, n = r.n; c.moveTo(r.px[0] * f + ox, r.pz[0] * f + oz); for (let i = st; i < n - 1; i += st) c.lineTo(r.px[i] * f + ox, r.pz[i] * f + oz); c.lineTo(r.px[n - 1] * f + ox, r.pz[n - 1] * f + oz); }
        else { if (!mode) continue; c.moveTo(r.a.x * f + ox, r.a.z * f + oz); if (r.via) for (const v of r.via) c.lineTo(v[0] * f + ox, v[1] * f + oz); c.lineTo(r.b.x * f + ox, r.b.z * f + oz); }
        any = true;
      }
      if (!any) continue; const wd = Math.max(PX[cls] * d, 2 * RD_CLS[cls].w * f);
      c.strokeStyle = pass ? COL[cls] : CAS[cls]; c.lineWidth = pass ? wd : wd + 2 * d; if (cls === 1 && pass) c.setLineDash([4 * d, 3 * d]); else if (cls === 5) c.setLineDash([2 * d, 2.5 * d]); else c.setLineDash([]); c.stroke();
    }
    // the railways (35_track.js): a dark line with white dashes, the stations as white bars across it
    if (!mode) { let any = false; c.beginPath(); for (const r of this.rds.values()) { if (!r.rail || r.x0 > x1 || r.x1 < x0 || r.z0 > z1 || r.z1 < z0) continue; const st = z > 24 ? 3 : 1, n = r.n; c.moveTo(r.px[0] * f + ox, r.pz[0] * f + oz); for (let i = st; i < n; i += st) c.lineTo(r.px[i] * f + ox, r.pz[i] * f + oz); c.lineTo(r.px[n - 1] * f + ox, r.pz[n - 1] * f + oz); any = true; }
      if (any) { const wd = Math.max(2.4 * d, 2 * RL_W * f); c.setLineDash([]); c.strokeStyle = '#26262c'; c.lineWidth = wd + 1.5 * d; c.stroke(); c.strokeStyle = '#f4f1ea'; c.lineWidth = wd * .55; c.setLineDash([5 * d, 5 * d]); c.stroke(); c.setLineDash([]);
        c.fillStyle = '#fff'; c.strokeStyle = '#26262c'; c.lineWidth = 1.5 * d; for (const r of this.rds.values()) if (r.rail && r.st) for (const q of r.st) { const x = r.px[q.i] * f + ox, y = r.pz[q.i] * f + oz, q2 = Math.max(3 * d, RL_PW[1] * f); c.beginPath(); c.arc(x, y, q2, 0, TAU); c.fill(); c.stroke(); } } }
    c.setLineDash([]); c.globalAlpha = 1; this.drawWay(f, ox, oz);
    // the settlements: a dot by size (close up the town itself is on the picture) and the name
    c.textAlign = 'center'; c.textBaseline = 'bottom'; c.lineWidth = 3 * d;
    for (const r of this.rds.values()) {
      const s = r.dot; if (!s || s.x < x0 - 600 || s.x > x1 + 600 || s.z < z0 - 600 || s.z > z1 + 600 || (mode ? s.kind < 2 : z > BM_RD[0] && s.kind < 1)) continue;
      const x = s.x * f + ox, y = s.z * f + oz, rr = s.R * f; let top = y - rr;
      if (rr < 7 * d) { const q = (s.kind + 2) * 1.5 * d; c.beginPath(); c.arc(x, y, q, 0, TAU); c.fillStyle = s.kind === 2 ? '#fff' : '#f0ead8'; c.fill(); c.strokeStyle = '#2a2433'; c.lineWidth = 1.5 * d; c.stroke(); c.lineWidth = 3 * d; top = y - q; }
      if (z > 300) continue;
      c.font = `${s.kind === 2 ? 'bold ' : ''}${Math.round((11 + s.kind * 2) * d)}px sans-serif`; c.strokeStyle = 'rgba(18,19,31,.85)'; c.strokeText(s.name, x, top - 2 * d); c.fillStyle = '#fff'; c.fillText(s.name, x, top - 2 * d);
    }
  },
  // ---- the real picture (see the top of the file) ----
  // The map is the land seen from above at every scale. While it is open the land is made around the middle of the map instead of
  // the player (the columns around the player stay loaded: they carry the player, the people and the cars), and the scale sets
  // its levels of detail by the same rule as the walk: a cube may cover at most BM_CUBE pixels of the map at the edge of the screen,
  // finer towards the middle (lodC), and the rings reach the corners of the screen (R). → [x, y, z, lodC, R], or null.
  focus(w, p) {
    if (!this.on && this.flk < 0 || VR.two || !this.vw || this.flk >= 0 && !(this.flR > .35)) return Sim.E = null;   // in flight: the land of the map once a pixel covers about as much ground as on the map (its cubes are no coarser than the pixels then)
    const f = this.mf || (this.mf = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0]), T = w.T, q0 = T.q, w0 = WL; T.q = 0;
    const h = w.readyAt && !w.readyAt(this.cx, this.cz, this.cx, this.cz) ? T.natC(this.cx, this.cz) : T.at(this.cx, this.cz), wl = WL; T.q = q0; WL = w0;
    const H = Math.hypot(this.vw, this.vh) / 2;   // from the middle to a corner, in pixels
    // playing: the land is made a little ahead of the camera along the way, so a fast car or a plane does not run into the unmade land
    const V = this.vel, v = this.top() ? Math.hypot(V[0], V[1]) : 0, ah = Math.min(v * .7, Math.min(this.vw, this.vh) / 2 * this.z / this.k * .5), ax = v > 1 ? V[0] / v : 0, az = v > 1 ? V[1] / v : 0;
    f[0] = this.cx + ax * ah; f[1] = Math.max(h, wl) + 8; f[2] = this.cz + az * ah; f[3] = H / BM_CUBE; f[4] = Math.min(60000, H * this.z / this.k * 1.05 + 64 + ah); f[5] = v > 1 ? ax : undefined; f[6] = az;
    // further out than a cell a pixel (the walk's exact voxels are not drawn, Land.noX) one far level covers the whole screen: from straight
    // above every pixel is the same size, so the cube is the largest power of two not larger than a pixel of the game's picture (times
    // the allowed error): one cube per pixel, the detail no eye could tell apart and no more (Land.lodR). f[8], f[9]: half the screen
    // in cells around f[0], f[2] (widened by the lead)
    const g = Render.rt.k / Render.dpr * this.z / this.k * Quality.err();   // cells per game pixel
    f[7] = this.z / this.k > .8 ? Math.min(LODN - 1, Math.max(0, Math.floor(Math.log2(g)) - 1)) + 1 : 0;
    f[8] = this.vw / 2 * this.z / this.k + Math.abs(ax * ah); f[9] = this.vh / 2 * this.z / this.k + Math.abs(az * ah); if (this.on) this.eye(f[1] - 8, H); else Sim.E = null; return f;   // flying back into the body: the life is the player's again
  },
  // the life under the map: once a person is a few pixels of the game, the people, animals and cars are made around the middle of the map
  // (Sim.E) — the same ones that would be there for the player, since they follow from the seed and the clock
  eye(y, H) {
    const rt = Render.rt, g = rt ? rt.k / Render.dpr * this.z / this.k : 1e9;
    if (g > BM_LIFE) return Sim.E = null;
    const E = Sim.E || (Sim.E = { x: 0, y: 0, z: 0, r: 0, yaw: 0 }); E.x = this.cx; E.y = y; E.z = this.cz; E.r = Math.min(1200, H * this.z / this.k + 24);
  },
  // the map moved in the last moments (a drag, a glide, a zoom): the land waits with its exact voxels and light until it rests
  moving() { return now() - (this.mvT || 0) < 350; },
  // how much of the real picture shows: all of it (where the land is not made yet, the schematic picture shows inside it, see under())
  realK() { return VR.two || !Walk.w || !Walk.w.inf ? 0 : 1; },
  // the roads drawn over it: none close in (the real ones are seen), stronger further out where a street is thinner than a pixel
  roadK() { return bmSm((this.z - 1.5) / 3) * .9; },
  // indoors: the ceiling over the head and how far around the player the place goes (rays along the floor to the walls), or null under the open sky
  roof(w, p) {
    const t = now(); if (t - this.cutT < 300 && Math.abs(p.x - this.cutX) < 2 && Math.abs(p.z - this.cutZ) < 2 && Math.abs(p.y - this.cutY) < 2) return this.cut;
    this.cutT = t; this.cutX = p.x; this.cutY = p.y; this.cutZ = p.z;
    if (Under.inn) { const U = Under.U(p); if (U) return this.cut = [p.x, p.z, U.gy - 2.05, 1e5]; }   // under a town (35_under.js): everything over the tunnels and basements goes, the whole map is the plan of the underground
    // a ceiling: blocks over the head and over the floor around it (a lintel, a sign or a branch alone is not one)
    const e = Walk.eyeY; let top = 1e9, n = 0;
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const h = w.raycast(p.x + i * 6, e, p.z + j * 6, 0, 1, 0, 48, 0); if (h) { n++; top = Math.min(top, e + h.t); } }
    if (n < 7) return this.cut = null;
    // how far the place goes: rays along the floor to the walls (the own house: all of it)
    let R = 0;
    for (let i = 0; i < 16; i++) { const a = i * TAU / 16, h = w.raycast(p.x, e - 2, p.z, Math.sin(a), 0, Math.cos(a), 160, 0); if (h) R = Math.max(R, h.t); else R = Math.max(R, 24); }
    const b = w.meta.box; if (b && p.x > b.x0 && p.x < b.x1 && p.z > b.z0 && p.z < b.z1) R = Math.max(R, Math.hypot(Math.max(p.x - b.x0, b.x1 - p.x), Math.max(p.z - b.z0, b.z1 - p.z)));
    return this.cut = [p.x, p.z, top - .05, R + 6];
  },
  // the schematic picture also goes to the graphics card: it lies under the real one, so a place the land has not made yet
  // (dragged far away, still loading) shows it instead of a hole
  compose() { Minimap.compose.call(this); this.texD = true; },
  under(c) {
    const P = BM_UNDER || (BM_UNDER = compile(`#version 300 es
uniform mat4 uVP; uniform vec4 uR; uniform float uY; out vec2 vT;
void main(){ vec2 c = vec2(gl_VertexID & 1, gl_VertexID >> 1); vT = c; gl_Position = uVP*vec4(mix(uR.x, uR.z, c.x), uY, mix(uR.y, uR.w, c.y), 1.); }`, `#version 300 es
precision mediump float; uniform sampler2D uT; uniform float uK; in vec2 vT; out vec4 o;
void main(){ vec4 t = texture(uT, vT); if (t.a < .5) discard; o = vec4(t.rgb*uK, 1.); }`)), u = P.u;
    gl.activeTexture(gl.TEXTURE0);
    if (!this.tex) {
      this.tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, this.tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, MM_S, MM_S, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
      this.texD = true;
    }
    gl.bindTexture(gl.TEXTURE_2D, this.tex);
    if (this.texD) { this.texD = false; gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, MM_S, MM_S, gl.RGBA, gl.UNSIGNED_BYTE, this.img.data); }
    const sc = this.sc, d = Render.day;
    gl.useProgram(P.p); gl.uniformMatrix4fv(u.uVP, false, c.vp); gl.uniform4f(u.uR, this.ox * sc, this.oz * sc, (this.ox + MM_S) * sc, (this.oz + MM_S) * sc); gl.uniform1f(u.uY, .5); gl.uniform1i(u.uT, 0); gl.uniform1f(u.uK, d >= 1 ? 1 : .5 + d / 2);
    gl.disable(gl.CULL_FACE); gl.bindVertexArray(null); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); gl.enable(gl.CULL_FACE);
  },
  // the picture of this frame, in place of the view of the walk: the real one where it shows, else only the background under the map
  draw3d(w, p, vis) {
    const r = Render.cur; gl.clearColor(.071, .075, .122, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    if (this.ra <= 0) return;
    // the game's pixels lie on a grid fixed in the world, so a drag moves the picture by whole pixels and nothing shimmers
    const g = Render.rt.k / Render.dpr * this.z / this.k, x0 = Math.round((this.cx - this.vw / 2 * this.z / this.k) / g) * g, zb = Math.round((this.cz + this.vh / 2 * this.z / this.k) / g) * g;
    const c = this.rcam || (this.rcam = new Camera()), o = this.ro3 || (this.ro3 = { fog: 0, fogR: 0, planet: false, grid: null, uw: null, sh: true });
    c.orthoTop(x0, x0 + r[2] * g, zb - r[3] * g, zb, 0, LSY + 8); this.under(c);
    o.light = w; o.cut = this.roof(w, p); o.occ = null; Render.occP = null;
    if (this.top()) {   // playing: what rises over the player (over the vehicle they sit in) near them is screened, the floor above stays as a ghost
      const v = Walk.ride, y = Math.max(Walk.eyeY + 1.5, v ? v.y + (v.ht || 8) + 1 : 0), R = Math.max(16, Math.max(this.vw, this.vh) * this.z / this.k * .07), cr = o.cut ? o.cut[3] : 0;
      const q = o.occ = this.occ || (this.occ = new Float32Array(4)), k = o.occK = this.occK || (this.occK = new Float32Array(3)); q[0] = p.x; q[1] = y; q[2] = p.z; q[3] = R; k[0] = .3; k[1] = .2; k[2] = 1 / g;
      const P = Render.occP = this.occP || (this.occP = new Float32Array(4)); P[0] = (p.x - x0) / g + r[0]; P[1] = (zb - p.z) / g + r[1]; P[2] = Math.max(R, cr) / g; P[3] = LSY + 8 - y;   // the same circle for the outlines (FS_POST)
    }
    Render.ortho = c.ortho; Render.fogD = 0; Render.fogA = 0; Render.uw = null; Wx.live = 0;
    Walk.scene(c, o, vis); Render.blend(false);
  },
  // 🔍 the places around: home, the marks, the other players, the villages and towns (nearest first). The settlements are found ring by
  // ring around the player, a few milliseconds a frame (findTick), so the list grows while it is open
  find(on) {
    if (!this.el) return; this.fOn = !!on; $('.bms', this.el).classList.toggle('hidden', !on); $('[data-bm=find]', this.el).classList.toggle('on', !!on); if (!on) return;
    const p = Walk.p, w = this.w, g0x = Math.floor(p.x / ST_G), g0z = Math.floor(p.z / ST_G), R = BM_FR, C = [];
    for (let gz = -R; gz <= R; gz++) for (let gx = -R; gx <= R; gx++) C.push([g0x + gx, g0z + gz, gx * gx + gz * gz]);
    C.sort((a, b) => a[2] - b[2]); this.fc = C; this.fi = 0; this.fst = [];
    const hb = w.meta.box, sp = w.meta.spawn, L = [{ e: '🏠', n: loc(tr('Дом', 'Home')), x: hb ? (hb.x0 + hb.x1) / 2 : sp.x, z: hb ? (hb.z0 + hb.z1) / 2 : sp.z, k: 0 }];
    Navi.marks(w).forEach((m, i) => L.push({ e: NAVI_IC[m.ic], n: i === w.mark ? tr('Цель', 'Destination') : tr('Метка', 'Mark'), x: m.x, z: m.z, k: 0 }));
    { const d = r => Math.hypot(r.x - p.x, r.z - p.z); for (const r of Rent.near(p.x, p.z, 2000).sort((a, b) => d(a) - d(b)).slice(0, 3)) L.push({ e: '🛶', n: tr('Прокат каяков', 'Kayak rental'), x: r.x, z: r.z, k: 0 }); }   // 77_rent.js
    if (Net.role) for (const pl of Net.players.values()) { const a = pl.to; if (a) L.push({ e: '👤', n: String(Net.label(pl)).replace(/<[^>]*>/g, ''), x: a[1], z: a[3], k: 0 }); }
    this.fb = L; this.fdraw();
  },
  findTick() {
    if (!this.fOn || this.fi >= this.fc.length) return;
    const T = this.w.T, t = now(); let got = 0;
    while (this.fi < this.fc.length && now() - t < .65) {
      const [gx, gz] = this.fc[this.fi++];
      if (Settle.kmax(T, gx, gz) < 0) continue;
      const kc = this.w.pid && LodPool.ok && Settle.known ? Settle.known(T, gx, gz) : Settle.cell(T, gx, gz);
      const st = (kc || Settle.cell(T, gx, gz)).s;
      if (st && st.name) { this.fst.push({ e: ST_KIND_UI[st.kind][1], n: st.name, x: st.x, z: st.z, k: st.R }); got = 1; }
    }
    if (got || this.fi >= this.fc.length) this.fdraw();
  },
  fdraw() {
    const p = Walk.p, d = q => Math.hypot(q.x - p.x, q.z - p.z), L = this.fl = [...this.fb, ...this.fst.slice().sort((a, b) => d(a) - d(b)).slice(0, BM_FN)];
    $('.bmsl', this.el).innerHTML = L.map((q, i) => `<button class="btn" data-bm="fi" data-i="${i}"><i>${q.e}</i><span>${esc(q.n)}</span><b>${this.dist(d(q) / 5)}</b></button>`).join('') + (this.fi < this.fc.length ? '<div class="bmsw">…</div>' : '');
  },
  // the map flies to a place of the list: a settlement fills the screen, a point keeps a close scale
  panTo(x1, z1, z1t, followEnd) {
    const d = Math.hypot(x1 - this.cx, z1 - this.cz), z0 = this.z, zEnd = clamp(z1t || this.zt, BM_ZMIN, BM_SC[BM_SC.length - 1]);
    if (d < 4 && Math.abs(zEnd - z0) < .05) { this.cx = x1; this.cz = z1; this.zoom(zEnd); this.follow = !!followEnd; this.moved = true; return; }
    const dur = clamp(380 + Math.log2(1 + d / 160) * 65, 380, 820);
    const zArc = Math.max(z0, zEnd, clamp(d * this.k / Math.max(120, Math.min(this.vw, this.vh)) * .65, BM_ZMIN, BM_SC[BM_SC.length - 1]));
    this.follow = false; this.vx = this.vz = 0;
    this._pan = { t0: now(), dur, x0: this.cx, z0: this.cz, x1, z1, s0: z0, s1: zEnd, sMid: zArc, followEnd: !!followEnd };
  },
  show(q) { this.open(); if (!this.on) return; this.goTo(q, true); this.pin = q; },   // open on a place and stand a sign there until the map is closed: q { x, z, k, e: the sign }
  goTo(q, instant) {
    if (!q) return; this.find(false); this.browse(); this.follow = false; this.vx = this.vz = 0;
    const zt = q.k ? q.k * 2.6 * this.k / Math.min(this.vw, this.vh) : Math.min(this.zt, 2);
    if (instant) { this._pan = null; this.cx = q.x; this.cz = q.z; this.moved = true; this.zoom(zt); }
    else this.panTo(q.x, q.z, zt, false);
    Sfx.play('ui');
  },
  at(x, z) { return [this.vw / 2 + (x - this.cx) / this.z * this.k, this.vh / 2 + (z - this.cz) / this.z * this.k]; },
  dist(m) { return m < 1000 ? tr('{0} м', '{0} m', Math.round(m)) : tr('{0} км', '{0} km', (m / 1000).toFixed(1)); },
  tick(w, p) {
    if (!this.on) return; if (w !== this.w || !w.inf) return this.close(true);
    const t0 = now(), dt = Math.min(50, t0 - (this.tk || t0)); this.tk = t0;
    if (this._pan) {
      const P = this._pan, u = clamp((t0 - P.t0) / P.dur, 0, 1), e = bmEase(u);
      const tx = P.followEnd ? p.x : P.x1, tz = P.followEnd ? p.z : P.z1;
      this.cx = P.x0 + (tx - P.x0) * e; this.cz = P.z0 + (tz - P.z0) * e; this.moved = true;
      const arch = Math.sin(Math.PI * e), sLin = P.s0 * Math.pow(P.s1 / P.s0, e);
      const sNow = sLin * Math.pow(Math.max(1, P.sMid / sLin), arch * .55);
      this.zt = u >= 1 ? P.s1 : sNow; this.setZ(this.zt);
      if (u >= 1) { this._pan = null; if (P.followEnd) this.follow = true; }
    } else if (this.top()) this.cam(p, dt / 1000);
    else if (this.follow) { if (p.x !== this.cx || p.z !== this.cz) { this.cx = p.x; this.cz = p.z; this.moved = true; } }
    else if (!this.held && (this.vx || this.vz)) { this.cx += this.vx * dt; this.cz += this.vz * dt; const f = Math.pow(.994, dt); this.vx *= f; this.vz *= f; if (Math.hypot(this.vx, this.vz) * this.k / this.z < .02) this.vx = this.vz = 0; this.moved = true; }   // the glide after a flick
    if (Math.abs(this.zt - this.z) > this.z * .002) this.setZ(this.z * Math.pow(this.zt / this.z, 1 - Math.pow(.985, dt))); else if (this.z !== this.zt) this.setZ(this.zt);   // + − and the wheel ease to their scale
    // the scale has settled on another level: sample it, the old picture stays below meanwhile
    if (this.want() !== this.si && !this.held && this.z === this.zt && t0 - this.zT > 120) this.level();
    else if (this.want() !== this.si && (this.want() > this.si || this.z / this.sc < .45 && t0 - this.zT > 250)) this.level();   // zooming out past the level: the bitmap would not cover the screen; a pinch held far inside it
    if (this.moved) { this.moved = false; this.place(); if (!this.top() && (!this.follow || this.held || this.z !== this.zt)) this.mvT = t0; }   // moved by the fingers, a glide or a zoom (not following the player, not playing: there the land must keep up)
    this.rdMove(t0);
    const ra = this.realK(); if (ra !== this.ra) { const q = Math.round(ra * 50) !== Math.round(this.ra * 50) || !ra !== !this.ra || (ra === 1) !== (this.ra === 1); this.ra = ra; if (q) { this.el.style.background = `rgba(18,19,31,${(1 - ra).toFixed(2)})`; $('.bmc', this.el).style.opacity = (1 - ra).toFixed(2); this.rdD = true; } }
    if (this.old && (this.fp >= this.nf || this.ph && this.sc >= 16) && !this.dirty) { const o = this.old; this.old = null; o.cv.style.transition = 'opacity .25s'; o.cv.style.opacity = 0; }
    // fill the empty texels from the centre outwards (< 0.7 ms CPU budget + 4x4 stride interpolation), then refresh
    const n = this.nf, t = now(), ord = this.order, src = this.src, ms = .65;
    if (this.fp < n) {
      const f0 = this.f0, S = MM_S, rgb = this.rgb, hgt = this.hgt;
      if (!this.ph) {
        do {
          for (let b = 0; b < 32 && this.fp < n; b++) {
            const q = ord[(this.fp++ + f0) % n], i = q % S, j = (q - i) / S;
            if ((i & 3) || (j & 3) || src[q]) continue;
            this.sample(q); this.dirty = true;
            const c0 = rgb[q], h0 = hgt[q];
            const hx = i + 4 < S && src[q + 4] ? hgt[q + 4] : h0, hz = j + 4 < S && src[q + 4 * S] ? hgt[q + 4 * S] : h0;
            for (let v = 0; v < 4 && j + v < S; v++) for (let u = 0; u < 4 && i + u < S; u++) {
              const o = q + v * S + u;
              if (!src[o]) { rgb[o] = c0; hgt[o] = h0 + (((hx - h0) * u + (hz - h0) * v) >> 2); src[o] = 3; }
            }
          }
        } while (this.fp < n && now() - t < ms);
        if (this.fp >= n) { this.ph = 1; this.fp = 0; }
      } else {
        do {
          for (let b = 0; b < 16 && this.fp < n; b++) {
            const q = ord[(this.fp++ + f0) % n];
            if (!src[q] || src[q] === 3) { this.sample(q); this.dirty = true; }
          }
        } while (this.fp < n && now() - t < ms);
      }
    } else {
      for (let b = 0, nb = this.ra >= 1 ? 96 : 256; b < nb && now() - t < ms; b++) {
        if (this.sample(ord[this.rp])) this.dirty = true;
        if (++this.rp >= n) this.rp = 0;
      }
    }
    if (this.dirty && t - this.drawT > (this.old ? 50 : 140) && now() - t0 < .85) { this.dirty = false; this.drawT = t; this.compose(); }
    this.roads(w, t, t0); this.over(w, p); this.others(); if (now() - t0 < .85) this.findTick();
    if (t - (this.whT || 0) > 400) { this.whT = t; const h = $('#hint', Walk.hud), tx = h ? h.textContent : '', q = $('.bmw', this.el); if (q.textContent !== tx) q.textContent = tx; }   // where am I: the line of the walk (town, district, room)
  },
  // The other players of a shared world, at every scale: an arrow of their colour where they look and their name (Net.label).
  // One that is off the screen sits on its edge in their direction. Close in their bodies and vehicles are in the picture too (Net.bodies, Town.draw).
  others() {
    const L = this.opl || (this.opl = []), W = this.vw, H = this.vh, m = 22; let i = 0;
    if (Net.role) for (const pl of Net.players.values()) {
      const a = pl.to; if (!a) continue; const c = pl.c && pl.e ? pl.c : null, yaw = c ? c.yaw : a[4];
      let [x, y] = this.at(c ? c.x : a[1], c ? c.z : a[3]); const dx = x - W / 2, dy = y - H / 2, f = Math.max(Math.abs(dx) / (W / 2 - m), Math.abs(dy) / (H / 2 - m)), out = f > 1;
      if (out) { x = W / 2 + dx / f; y = H / 2 + dy / f; }
      let t = L[i++]; if (!t) { t = el('<div class="bmo"><i></i><span></span></div>'); L.push(t); this.el.insertBefore(t, $('.bmp', this.el)); }
      const lb = Net.label(pl), col = Net.col(pl.id), cls = 'bmo' + (out ? ' out' : '') + (pl.id === Net.track ? ' on' : '');
      if (t._l !== lb) { t._l = lb; t.lastChild.innerHTML = lb; } if (t._c !== col) { t._c = col; t.firstChild.style.borderBottomColor = col; } if (t.className !== cls) t.className = cls;
      t.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`; t.firstChild.style.transform = `rotate(${(out ? Math.atan2(dy, dx) + Math.PI / 2 : Math.PI - yaw).toFixed(3)}rad)`;
    }
    for (; i < L.length; i++) if (L[i].className !== 'bmo hidden') L[i].className = 'bmo hidden';
  },
  // the player, the home, the point and the line to it
  over(w, p) {
    const way = w.way, M = Navi.marks(w), sig = [p.x | 0, p.z | 0, (p.yaw * 40) | 0, way ? way.x + ':' + way.z : '', this.cx.toFixed(1), this.cz.toFixed(1), this.z.toFixed(3), M.length, w.mark, this.sel, this.vw, this.vh, Navi.rt ? Navi.rt.len | 0 : 0, this.play].join(); if (sig === this.lsig) return; this.lsig = sig; this.marks();
    const e = this.el, put = (q, x, z, rot) => { const a = this.at(x, z); $(q, e).style.transform = `translate(${a[0].toFixed(1)}px,${a[1].toFixed(1)}px)` + (rot != null ? ` rotate(${rot.toFixed(3)}rad)` : ''); return a; };
    // playing close in the body itself is seen, but from straight above a body is a round head: where it faces cannot be read, and with the
    // controls of the body (← → turn it) that is what the player needs. So close in the arrow shrinks to a small mark just ahead of the body
    const near = this.top() && this.z < 1.6, bp = $('.bmp', e); bp.classList.toggle('near', near);
    const a = put('.bmp', p.x, p.z, Math.PI - p.yaw); if (near) { const b = this.at(p.x + 1, p.z), ahead = Math.max(18, 3 * Math.hypot(b[0] - a[0], b[1] - a[1])); bp.style.transform += ` translateY(${(-ahead).toFixed(1)}px) scale(.55)`; }
    const hb = w.meta.box, sp = w.meta.spawn, hx = hb ? (hb.x0 + hb.x1) / 2 : sp.x, hz = hb ? (hb.z0 + hb.z1) / 2 : sp.z; put('.bmh', hx, hz);
    const ym = !!way && w.mark < 0, y = $('.bmy', e), l = $('.bml', e); y.classList.toggle('hidden', !ym); l.classList.toggle('hidden', !way || !!Navi.rt); $('[data-bm=del]', e).classList.toggle('hidden', !way);
    const home = (hb ? dRect(p.x, p.z, hb.x0, hb.z0, hb.x1, hb.z1) : Math.hypot(hx - p.x, hz - p.z)) / 5;
    let txt = '🏠 ' + (home < .5 ? tr('дома', 'home') : this.dist(home));
    if (way) {
      const b = put('.bmy', way.x, way.z), dx = b[0] - a[0], dz = b[1] - a[1];
      l.style.width = Math.hypot(dx, dz).toFixed(1) + 'px';
      l.style.transform = `translate(${a[0].toFixed(1)}px,${a[1].toFixed(1)}px) rotate(${Math.atan2(dz, dx).toFixed(4)}rad)`;
      const dWay = (Navi.rt ? Navi.rt.len : Math.hypot(way.x - p.x, way.z - p.z)) / 5;
      txt = (M[w.mark] ? NAVI_IC[M[w.mark].ic] : '📍') + ' ' + this.dist(dWay) + ' · ' + txt;
    }
    $('.bmd', e).textContent = txt; $('.bmi', e).textContent = '↔ ' + this.dist(this.vw / this.k * this.z / 5);
    // the destination off the screen: an arrow on the edge towards it with the distance (in play mostly: drive by it without the map)
    const E = $('.bme', e); let off = false;
    if (way) { const b = this.at(way.x, way.z), W = this.vw, H = this.vh, m = this.top() ? 96 : 46, dx = b[0] - W / 2, dy = b[1] - H / 2, f = Math.max(Math.abs(dx) / (W / 2 - m), Math.abs(dy) / (H / 2 - m)); off = f > 1;
      if (off) { E.style.transform = `translate(${(W / 2 + dx / f).toFixed(1)}px,${(H / 2 + dy / f).toFixed(1)}px)`; E.firstChild.style.transform = `rotate(${(Math.atan2(dy, dx) + Math.PI / 2).toFixed(3)}rad)`; E.lastChild.textContent = this.dist((Navi.rt ? Navi.rt.len : Math.hypot(way.x - p.x, way.z - p.z)) / 5); } }
    E.classList.toggle('hidden', !off);
  },
});
