// ---------- walking, movement physics, third-person camera & world scene rendering ----------
// Holds player kinematics, crouch/run/climb/ramp/water physics, world arrival staging, ray picking,
// shadow caster & main scene passes (with InstBatch frustum/horizon culling), and third-person camera.
// Building tools, furniture placement, HUD layout and menu live in 70_walk_build.js.
const PW = .8, PH = 8.6, EYE = 8;
const PHC = 5.6, EYEC = 5, DUCK = .45;
const RUN = 1.8;
const TAP2 = .3;
const STEP = 2, KNEE = 2, HAND = 7;
const REACH = 70;
const FLY_SPEEDS = [.5, 1, 2, 3, 4, 6, 8, 12, 16];
const ARRIVE_S = 6, ARRIVE_MS = 8, ARRIVE_TOWN = 300;
const ARRIVE_SHARE = .25, ARRIVE_SLOW = 60;
const TIME_SPEEDS = [1, 2, 4, 8, 15, 30, 60, 120];
const PLACE_UI = {
  nb: tr('🏘️ Соседи', '🏘️ Neighbours'), street: tr('🛣️ Улица', '🛣️ Street'), water: tr('💧 Вода', '💧 Water'), summit: tr('🏔️ Вершина', '🏔️ Summit'),
  mount: tr('⛰️ Горы', '⛰️ Mountains'), beach: tr('🏖️ Пляж', '🏖️ Beach'), forest: tr('🌲 Лес', '🌲 Forest'), meadow: tr('🌿 Луг', '🌿 Meadow'),
};

const Walk = {
  w: null, cam: new Camera(), p: null, joy: [0, 0], joyId: null, jr: false, runL: false, runK: 0, keys: {}, hud: null,
  eyeY: 0, fvx: 0, fvy: 0, fvz: 0, fsp: 0, _flR: null, _flD: [0, 0, 1], pending: null, actT: 0, roomT: 0, stepD: 0, vis: [], grid: [0, 0, 0, 0], ro: { grid: null, light: null, fogR: 0 },
  tp: store.get('tp', 0), tpD: 0, me: null, ride: null, body: false, tpP: [0, 0, 0], tpL: null, tpZ: store.get('tpz', 1),
  fov: 84, zm: store.get('zm', null), zmL: .35, lh: store.get('lh', 0), st: store.get('st', null), mtab: store.get('mtab', 'w'),
  planet: store.get('planet', 1) ? 1 : 0, foc: null, fhit: null, focT: 0, fc: null, petOn: false,
  sens: store.get('sens', 1), fspd: store.get('fspd', 1), dayT: 0, tk: 1, dayK: .25, _night: false, helpOn: false,
  get night() { return this._night; },
  set night(v) { if (!!v !== this._night) this.setNight(v); },
  enter(w, saved) {
    this.w = w; w.initOcc(); Game.state = 'walk';
    const s = (saved && saved.player) || w.meta.spawn;
    this.p = { x: s.x, y: s.y, z: s.z, vy: 0, yaw: s.yaw || 0, pitch: s.pitch || 0, ground: false, fly: false };
    this.duck = false; this.okP = null; this.arr = { t0: now(), n: 0 }; this._wWarm = false; this._wWarmT = now();
    this.eyeY = this.p.y + (this.p.duck ? EYEC : EYE);
    this.joy = [0, 0]; this.jr = this.runL = false; this.runK = 0; this.keys = {}; this.ride = null;
    this.flyReset();
    Sit.reset(); Jam.reset(); Taxi.reset(); Under.reset(); this.tpD = 0; this.tpL = null;
    if (this.me) this.me.yaw = this.p.yaw;
    Lock.reset();
    if (saved && saved.insts) {
      const spx = this.p.x, spz = this.p.z;
      this.pending = saved.insts.slice().sort((a, b) => ((a[1] - spx) ** 2 + (a[3] - spz) ** 2) - ((b[1] - spx) ** 2 + (b[3] - spz) ** 2));
    } else this.pending = null;
    Wind.world(w.seed); Wx.reset(w); this.dayT = 2 * HOUR_S; this.tk = 1;
    Finds.reset(w); Fauna.reset(w, saved && saved.fauna); Town.reset(w); Ice.reset(w);
    Ent.load(saved && saved.ent || null, w, saved && 'mine' in saved ? saved.mine : undefined);
    this.buildHud(); this.shut(); this.hud.classList.remove('hidden'); this.hud.classList.toggle('lh', !!this.lh);
    Build.reset(); this.refreshHist(); this.foc = null; this.setSlot(); this.setMode('look');
    this.setZoom(this.zm == null ? (this.tp ? clamp((this.tpZ - .4) / 2.6, .08, 1) : 0) : this.zm);
    this._night = false; this.syncButtons(); Net.entered(); Net.ui();
    if (Mouse.desk && Mouse.can()) {
      if (!store.get('ml')) toast(tr('🖱️ Клик по миру захватывает мышь · WASD — ходить · E — действие', '🖱️ Click the world to capture the mouse · WASD to walk · E to use'), 5000);
    } else if (!saved) toast(tr('🕹️ Слева — ходить, справа — смотреть', '🕹️ Left side — move, right side — look'), 3500);
  },
  exit() {
    try { Render.frame(now() / 1000, 0); Save.grab(); } catch (e) {}
    Net.left(); Lock.stop(); Me.close(); if (this.ride) Drive.exit(true); Jam.end(); Sit.end();
    Save.now(); store.del('cur'); Save.id = Save.cp = null; if (Build.ghost) Build.cancel();
    Sfx.wind(0); Sfx.rain(0); Sfx.deaf();
    Mouse.unlock(); this.shut(); this.hud.classList.add('hidden');
    if (typeof Catalog !== 'undefined') Catalog.close();
    Sky.reset(); Shadow.off();
    this.w.free(); this.w = null; this.starterQ = null; Game.toStart();
  },
  shut() {
    $('#menu', this.hud).classList.add('hidden'); this.helpOn = false; Finds.close();
    if (typeof BigMap !== 'undefined' && BigMap.on) BigMap.close(true);
  },
  stick(jx, jy) {
    const l = Math.hypot(jx, jy), run = this.jr = l > (this.jr ? 1.25 : 1.45); if (l > 1) { jx /= l; jy /= l; }
    this.joy[0] = jx; this.joy[1] = jy;
    const jb = this.hud && $('#joyb', this.hud), jk = jb && $('#joyk', jb); if (!jk) return;
    const r = run ? 56 : 44;
    jk.style.transform = `translate(-50%,-50%) translate(${jx * r}px,${jy * r}px)`;
    jb.classList.toggle('run', run);
  },
  keyMap(k, s) {
    const sh = !!(k.ShiftLeft || k.ShiftRight), ct = !!(k.ControlLeft || k.ControlRight), foot = !s.ride && !s.sit;
    return {
      duck: foot && !!(k.KeyC || ct && !s.fly),
      run: foot && !s.fly && !!(sh && !s.own || s.ww || s.jr || s.runL),
      down: !!s.fly && !s.ride && sh,
    };
  },
  shiftOwn() { return false; },
  ctrlGuard(on) {
    if (IN_WORKER || /Mac|iPhone|iPad/.test(navigator.platform || '')) return;
    if (on && !this.cg) addEventListener('beforeunload', this.cg = e => { if (Game.state === 'walk') { e.preventDefault(); e.returnValue = ''; } });
    else if (!on && this.cg) { removeEventListener('beforeunload', this.cg); this.cg = null; }
  },
  fwdTap(code, down, rep, t) {
    if (code !== 'KeyW' && code !== 'ArrowUp') return false;
    if (!down) return this.ww = false;
    if (rep) return false;
    this.ww = t - (this.wT == null ? -1e9 : this.wT) < TAP2; this.wT = this.ww ? null : t; return this.ww;
  },
  runHint(dt, ml, runQ, wet) {
    if (this.runT < 0) return;
    if (runQ || this.runK > .5) { this.runT = -1; store.set('runH3', 1); return; }
    if (this.runT == null) this.runT = store.get('runH3') ? -1 : 0;
    if (this.runT < 0 || VR.two) return;
    this.runT = ml > .9 && this.p.ground && !this.p.fly && !wet && !this.ride ? this.runT + dt : Math.max(0, this.runT - dt);
    if (this.runT > 4) {
      this.runT = -1; store.set('runH3', 1);
      toast(
        Mouse.desk && !this.joyId
          ? tr('🏃 Бег: Shift или W дважды', '🏃 To run, hold Shift or tap W twice')
          : tr('🏃 Бег: дотяни джойстик за край круга', '🏃 To run, push the joystick past the edge of its ring'),
        3600
      );
    }
  },
  roomKey() {
    const m = this.w && this.w.meta, p = this.p; if (!m || !m.rooms) return null;
    const f = Math.floor((p.y - (m.ly || 0) - GY + .5) / (m.fh || FH)), x = p.x - m.ox, z = p.z - m.oz;
    for (const r of m.rooms) if (r[0] === f && x > r[2] && x < r[4] + 1 && z > r[3] && z < r[5] + 1) return r[1];
    return '';
  },
  where() {
    const w = this.w, p = this.p, lot = w && w.lot;
    if (!lot || !w.T || !(p.x < 0 || p.z < 0 || p.x >= lot.sx || p.z >= lot.sz)) return '';
    if (w.readyAt && !w.readyAt(p.x, p.z, p.x, p.z)) return p.z >= ROAD.side0 && p.z <= ROAD.side1 + 1 ? PLACE_UI.street : PLACE_UI.meadow;
    const T = w.T; T.at(p.x, p.z);
    const warm = this._wWarm || (!w.pid && !w._deferPool) || (!LodPool.ok && !w._deferPool);
    const si = Math.floor(p.x / SLOT), sl = warm && p.z >= 0 && p.z < SLOT && T.built(si) ? w.slot(si) : null;
    return Cavern.label() || Under.hint(p) || Plane.hint() || (warm && (Air.label(T, p.x, p.z) || Settle.label(T, p.x, p.z)
      || Mill.label(T, p.x, p.z) || Odds.label(T, p.x, p.z) || (T.isleName && T.isleName(p.x, p.z))))
      || (sl ? (sl.shop ? SHOPS[sl.shop].e + ' ' + SHOPS[sl.shop].n : PLACE_UI.nb)
        : p.z >= ROAD.side0 && p.z <= ROAD.side1 + 1 && T.flat > .9 ? PLACE_UI.street
        : T.pool || T.h < WL ? PLACE_UI.water
        : T.cr === 'slab' ? CRAG_UI.slab.join(' ')
        : p.y < T.h - 5 && T.wl ? RELIEF_UI.cave.join(' ')
        : T.cr ? CRAG_UI[T.cr].join(' ')
        : T.vo ? RELIEF_UI.volcano.join(' ') : T.dry ? RELIEF_UI.rift.join(' ') : T.snk ? RELIEF_UI.sink.join(' ')
        : T.lf === 1 ? RELIEF_UI.canyon.join(' ')
        : T.m > .3 ? (p.y > LG + 230 ? PLACE_UI.summit : PLACE_UI.mount)
        : T.sand ? PLACE_UI.beach : T.b ? BIOME_UI[BIOMES[T.b]].join(' ')
        : T.f > .45 ? PLACE_UI.forest : PLACE_UI.meadow);
  },
  roomHint() {
    if (Build.mode !== 'look') return;
    const m = this.w.meta, p = this.p, h = $('#hint', this.hud); let txt = '';
    const lot = this.w.lot, out = lot && (p.x < 0 || p.z < 0 || p.x >= lot.sx || p.z >= lot.sz);
    if (out) {
      txt = this.where() + ' · ' + tr('{0} м от дома', '{0} m from home', Math.round(Math.hypot(p.x - lot.sx / 2, p.z - lot.sz / 2) / 5));
    } else if (m.rooms) {
      const f = Math.floor((p.y - (m.ly || 0) - GY + .5) / (m.fh || FH)), x = p.x - m.ox, z = p.z - m.oz;
      txt = tr('🌳 Сад', '🌳 Garden');
      for (const r of m.rooms) if (r[0] === f && x > r[2] && x < r[4] + 1 && z > r[3] && z < r[5] + 1) {
        const d = ROOM[r[1]];
        txt = (d.e || '🚶') + ' ' + d.n + (m.nf > 1 ? ' · ' + tr('{0} эт.', 'floor {0}', f + 1) : '');
        break;
      }
    }
    if (h.textContent !== txt) h.textContent = txt;
  },
  overlaps(x, y, z, w, h, d) {
    const p = this.p;
    return p.x + PW > x && p.x - PW < x + w && p.y + this.ph() > y && p.y < y + h && p.z + PW > z && p.z - PW < z + d;
  },
  ph() { return this.p.duck ? PHC : PH; },
  hitTest(x, y, z, ph) {
    if (this.ride || Sit.on) return false;
    const w = this.w, x0 = Math.floor(x - PW), x1 = Math.floor(x + PW - 1e-6);
    const y0 = Math.floor(y + 1e-6), y1 = Math.floor(y + (ph || this.ph()) - 1e-6);
    const z0 = Math.floor(z - PW), z1 = Math.floor(z + PW - 1e-6);
    if (!w.inf && (x0 < 0 || z0 < 0 || x1 >= w.sx || z1 >= w.sz)) return true;
    const asyncGen = !!(w.inf && w.pid && typeof LodPool !== 'undefined' && LodPool.ok);
    const onLot = !!(w.lot && x0 >= 0 && x1 < w.lot.sx && z0 >= 0 && z1 < w.lot.sz && !w.cols.has(ckey(x0 >> 4, z0 >> 4)) && !(w._pendBricks && w._pendBricks.has(ckey(x0 >> 4, z0 >> 4))));
    const sg = w.sg; if (!asyncGen && !w.noGen && !this.p.fly && this.p.mode !== 'fly' && !onLot) w.sg = 1;
    for (let Z = z0; Z <= z1; Z++) for (let X = x0; X <= x1; X++) {
      if (asyncGen && !(w.lot && X >= 0 && X < w.lot.sx && Z >= 0 && Z < w.lot.sz)) {
        const cx = X >> 4, cz = Z >> 4, ck = ckey(cx, cz);
        if (!w.cols.has(ck) && !(w._pendBricks && w._pendBricks.has(ck))) {
          if (!w._deferPool && !w.gpend.has(ck) && w.genOk(cx, cz, ck)) {
            LodPool.gen(w, cx, cz, -20, true);
            LodPool.flush();
          }
          const T = w.T;
          let gh;
          if (w.readyAt(X, Z, X, Z)) gh = Math.floor(T.at(X, Z));
          else {
            const fl = T.flatAt(X, Z);
            gh = Math.floor(fl > .999 ? LG : fl > 0 ? T.nat(X, Z) * (1 - fl) + LG * fl : T.nat(X, Z));
          }
          if (y0 < gh) { w.sg = sg; return true; }
          continue;
        }
      }
      for (let Y = y0; Y <= y1; Y++) if (w.solid(X, Y, Z)) { w.sg = sg; return true; }
    }
    w.sg = sg;
    return Town.hit(x, y, z) || Pen.hit(x, y, z);
  },
  mantle(x, z) {
    const p = this.p; if (p.fly || p.ground) return;
    const t = Town.top(x, z), up = t == null ? 0 : t - p.y;
    if (up <= 0 || up > 4 - (p.mant || 0) || this.hitTest(x, t, z)) return;
    p.mant = (p.mant || 0) + up; p.x = x; p.z = z; p.y = t; if (p.vy < 0) p.vy = 0;
  },
  climb(x, z, ax, sg) {
    const p = this.p, w = this.w; if (p.fly || p.ground || this.ride || Sit.on) return;
    const u = ax ? z : x, v = ax ? x : z, c = Math.floor(sg > 0 ? u + PW - 1e-6 : u - PW), a0 = Math.floor(v - PW), a1 = Math.floor(v + PW - 1e-6);
    let hold = false;
    for (let Y = Math.floor(p.y + 1e-6) + 1; Y <= p.y + HAND; Y++) {
      let led = false;
      for (let a = a0; a <= a1 && !led; a++) { const X = ax ? a : c, Z = ax ? c : a; led = w.solid(X, Y - 1, Z) && !w.solid(X, Y, Z); }
      if (!led) continue;
      if (Y - p.y <= KNEE && !this.hitTest(x, Y, z)) { p.x = x; p.z = z; p.y = Y; p.vy = clamp(p.vy, 0, 8); return; }
      hold = true;
    }
    if (hold) { p.hang = 1; p.hyaw = ax ? (sg > 0 ? 0 : Math.PI) : sg * Math.PI / 2; }
  },
  lead(G, sp, dt) {
    const p = this.p; let d = sp * dt;
    while (d > 0 && G.i < G.P.length) {
      const B = G.P[G.i], dx = B[0] - p.x, dz = B[2] - p.z, L = Math.hypot(dx, dz);
      if (L <= d) { p.x = B[0]; p.z = B[2]; p.y = B[1]; G.i++; d -= L; continue; }
      const A = G.P[G.i - 1], f = d / L; p.x += dx * f; p.z += dz * f;
      const tot = Math.hypot(B[0] - A[0], B[2] - A[2]) || 1;
      p.y = A[1] + (B[1] - A[1]) * clamp(1 - Math.hypot(B[0] - p.x, B[2] - p.z) / tot, 0, 1);
      p.yaw += _wrap(Math.atan2(dx, dz) - p.yaw) * Math.min(1, dt * 5);
      p.pitch *= 1 - Math.min(1, dt * 3); d = 0;
    }
    p.vy = 0; p.ground = true; if (this.me) this.me.gait = 1;
    return G.i >= G.P.length;
  },
  leader() { return Plane.go || Ships.go || Ufo.me || Under.cl || null; },
  shift(dx, dz) {
    const n = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dz || 0)) / .4)), p = this.p, x0 = p.x, z0 = p.z;
    for (let i = 0; i < n; i++) this.moveStep(dx / n, 0, (dz || 0) / n);
    if (this.tpL) { this.tpL[0] += p.x - x0; this.tpL[1] += p.z - z0; }
  },
  stepUp(x, z) {
    const p = this.p; if (!p.ground || p.fly) return false;
    {
      const t = Town.top(x, z), s = t == null ? 0 : t - p.y;
      if (s > 0 && s <= STEP && !this.hitTest(p.x, t, p.z) && !this.hitTest(x, t, z)) {
        p.x = x; p.z = z; p.y = t; this.stepY = Math.max(-STEP, (this.stepY || 0) - s); return true;
      }
    }
    const f = Math.ceil(p.y - 1e-6) - p.y;
    for (let s = f > 1e-6 ? f : 1; s <= STEP + 1e-6; s++) {
      if (this.hitTest(p.x, p.y + s, p.z)) return false;
      if (!this.hitTest(x, p.y + s, z)) { p.x = x; p.z = z; p.y += s; this.stepY = Math.max(-STEP, (this.stepY || 0) - s); return true; }
    }
    return false;
  },
  edge(x, z) { const p = this.p; return p.duck && p.ground && !p.fly && !this.hitTest(x, p.y - STEP, z, STEP); },
  rampTop(x, y, z) {
    const w = this.w; if (!w.nshp) return null;
    const Y = Math.floor(y + 1e-6), e = PW - .05; let t = -1e9, any = false;
    for (let k = 0; k < 5; k++) {
      const px = k ? x + (k & 1 ? e : -e) : x, pz = k ? z + (k & 2 ? e : -e) : z;
      let s = Shape.top(w, px, Y, pz); if (s == null) s = Shape.top(w, px, Y - 1, pz);
      if (s != null) any = true;
      else if (w.solid(Math.floor(px), Y - 1, Math.floor(pz))) s = Y;
      else continue;
      if (s > t) t = s;
    }
    return any ? t : null;
  },
  onRamp(snap) {
    const p = this.p; if (p.fly || this.ride || Sit.on) return;
    const t = this.rampTop(p.x, p.y, p.z); if (t == null) return;
    if (t >= p.y - 1e-6 ? t - p.y < 1.01 : snap && p.ground && p.y - t < .6) { p.y = t; p.ground = true; if (p.vy < 0) p.vy = 0; }
  },
  flyReset() { this.fvx = this.fvy = this.fvz = this.fsp = 0; this._flR = null; },
  moveStep(dx, dy, dz) {
    const p = this.p;
    if (dx) {
      const nx = p.x + dx;
      if (!this.hitTest(nx, p.y, p.z)) { if (!this.edge(nx, p.z)) p.x = nx; }
      else if (!this.stepUp(nx, p.z)) { this.mantle(nx, p.z); if (p.x !== nx) { this.climb(nx, p.z, 0, Math.sign(dx)); if (p.fly) this.fvx = 0; } }
    }
    if (dz) {
      const nz = p.z + dz;
      if (!this.hitTest(p.x, p.y, nz)) { if (!this.edge(p.x, nz)) p.z = nz; }
      else if (!this.stepUp(p.x, nz)) { this.mantle(p.x, nz); if (p.z !== nz) { this.climb(p.x, nz, 1, Math.sign(dz)); if (p.fly) this.fvz = 0; } }
    }
    if (dy) {
      const ny = p.y + dy;
      if (!this.hitTest(p.x, ny, p.z)) { p.y = ny; if (dy < 0) p.ground = false; }
      else {
        if (dy < 0) {
          const t = Town.top(p.x, p.z);
          p.y = t != null && t >= ny && t <= p.y + 1e-6 && !this.hitTest(p.x, t, p.z) ? t : Math.ceil(ny - 1e-9);
          p.ground = true;
        }
        p.vy = 0; if (p.fly) this.fvy = 0;
      }
    }
    if (this.w.nshp && (dx || dz || dy < 0)) this.onRamp(!!(dx || dz));
  },
  under(e) {
    const w = this.w, X = Math.floor(e[0]), Z = Math.floor(e[2]), wet = Y => { const id = w.get(X, Y, Z); return id && w.transp[id] === 2; };
    let Y = Math.floor(e[1]); if (!wet(Y)) return null;
    for (let n = 0; n < 160 && wet(Y + 1); n++) Y++;
    const o = this.uwo || (this.uwo = [0, 0, 0, 0, 0]), k = Math.exp(-(Y + 1 - e[1]) * .02), d = .16 + .84 * Render.day;
    o[0] = Y + 1; o[1] = .011; o[2] = lerp(.02, .09, k) * d; o[3] = lerp(.1, .42, k) * d; o[4] = lerp(.19, .56, k) * d;
    return o;
  },
  surf(p) {
    const w = this.w, X = Math.floor(p.x), Z = Math.floor(p.z);
    const at = Y => { const id = w.peek(X, Y, Z); return !id ? 0 : w.transp[id] === 2 ? 2 : 1; };
    let Y = Math.floor(p.y + 3), h = Sea.h(p.x, p.z); this.wave = h;
    if (at(Y) === 2) { for (let n = 0; n < 96 && at(Y + 1) === 2; n++) Y++; return Y + 1 + h; }
    if (h <= 0) return null;
    for (let n = Math.ceil(h), c; n-- > 0 && (c = at(Y)) !== 2;) { if (c) return null; Y--; }
    return at(Y) === 2 ? Y + 1 + h : null;
  },
  arrPlan() {
    const s0 = this.arrOwed(); if (s0) return s0;
    const w = this.w, p = this.p, s = Settle.at(w.T, p.x, p.z);
    return s && !s.plan && Math.hypot(p.x - s.x, p.z - s.z) < s.R + ARRIVE_TOWN ? s : null;
  },
  arrMs(gap) { return Math.max(ARRIVE_MS, Math.min(ARRIVE_SLOW, gap * ARRIVE_SHARE)); },
  arrOwed() {
    const w = this.w, T = w.T, p = this.p; if (!Settle.on || w._snapHold) return null;
    const cx = Math.floor(p.x) >> 4, cz = Math.floor(p.z) >> 4;
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) if (!w.cols.has(ckey(cx + dx, cz + dz))) {
      const s = Settle.owed(T, (cx + dx) * 16, (cz + dz) * 16); if (s) return s;
    }
    return null;
  },
  unplanned() { const w = this.w; return !!w.inf && !w.noGen && !!this.arrOwed(); },
  warmWorld(w, p) {
    if (now() - (this._wWarmT || 0) > 5000) return this._wWarm = true;
    let lack = Settle.lack(w, p.x - 300, p.z - 300, p.x + 300, p.z + 300) ? 1 : 0;
    for (let gz = Math.floor((p.z - 300) / ST_G); gz <= Math.floor((p.z + 300) / ST_G); gz++) {
      for (let gx = Math.floor((p.x - 300) / ST_G); gx <= Math.floor((p.x + 300) / ST_G); gx++) {
        if (Roads.ok(w.T)) { if (Roads.lacks(w, gx, gz)) lack = 1; }
        else if (!(w.T._cprep && w.T._cprep.has(Roads.key(gx, gz))) && Facts.get('cprep', gx, gz, w) === undefined) lack = 1;
      }
    }
    StShare.tick(w, p.x, p.z);
    LodPool.flush();
    if (!lack) this._wWarm = true;
    return !lack;
  },
  arriving() {
    const a = this.arr, w = this.w, p = this.p, cx = Math.floor(p.x) >> 4, cz = Math.floor(p.z) >> 4;
    const par = w.inf && LodPool.use(w);
    const onHomeLot = !!(w.lot && p.x >= 2 && p.x < w.lot.sx - 2 && p.z >= 2 && p.z < w.lot.sz - 2);

    // Instant arrival whenever workers are active and we are not standing inside an unplanned town (Walk.hitTest handles streaming columns non-blockingly while priority -20 workers fill 3x3 columns in < 60ms!)
    if (par && (onHomeLot || p.fly || !this.arrOwed())) {
      this.things(8);
      for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
        const mx = cx + dx, mz = cz + dz, mk = ckey(mx, mz);
        if (!w.cols.has(mk) && w.genOk(mx, mz, mk) && !w.gpend.has(mk)) LodPool.gen(w, mx, mz, -20 + Math.abs(dx) + Math.abs(dz), true);
      }
      LodPool.flush();
      if (this.pending && this.pending.some(s => Math.abs(s[1] - p.x) < 24 && Math.abs(s[3] - p.z) < 24)) return true;
      this.arr = null;
      return false;
    }

    const next = () => {
      let m = null, md = 1e9;
      for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) if (!w.cols.has(ckey(cx + dx, cz + dz))) {
        const d = Math.hypot((cx + dx) * 16 + 8 - p.x, (cz + dz) * 16 + 8 - p.z);
        if (d < md) { md = d; m = [cx + dx, cz + dz]; }
      }
      return m;
    };
    let miss = next();
    const timedOut = now() - a.t0 > ARRIVE_S * 1000;
    if (!w.inf || w.noGen || timedOut) miss = null;
    else if (!miss && this.things(8) && this.pending.some(s => Math.abs(s[1] - p.x) < 48 && Math.abs(s[3] - p.z) < 48)) return true;

    // In-town arrival: warm immediate settlement/road cells & 3x3 columns on workers without resetting a.t0
    if (par && !timedOut) {
      let lack = Settle.lack(w, p.x - 160, p.z - 160, p.x + 160, p.z + 160) ? 1 : 0;
      for (let gz = Math.floor((p.z - 160) / ST_G); gz <= Math.floor((p.z + 160) / ST_G); gz++) {
        for (let gx = Math.floor((p.x - 160) / ST_G); gx <= Math.floor((p.x + 160) / ST_G); gx++) {
          if (Roads.ok(w.T) && Roads.lacks(w, gx, gz)) lack = 1;
        }
      }
      StShare.tick(w, p.x, p.z);
      for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
        const mx = cx + dx, mz = cz + dz, mk = ckey(mx, mz);
        if (!w.cols.has(mk) && w.genOk(mx, mz, mk) && !w.gpend.has(mk)) LodPool.gen(w, mx, mz, -20 + Math.abs(dx) + Math.abs(dz), true);
      }
      LodPool.flush();
      if (lack) { this.things(4); return true; }
    }

    if (!miss && (a.n > 3 || !w.inf || w.noGen || timedOut)) {
      this.arr = null;
      return false;
    }
    const n = a.n++;
    if (n === 1) { if (!par || w.readyAt(p.x, p.z, p.x, p.z)) w.T.at(p.x, p.z); }
    else if (n === 2) try { Town.net(); } catch (e) { Guard.fail('Town.net', e); }
    else if (n === 3) {
      const s = this.arrPlan();
      if (s) {
        const sgx = s.gx, sgz = s.gz;
        if (par && !timedOut) {
          let slack = 0;
          for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
            if (Roads.ok(w.T) && Roads.lacks(w, sgx + dx, sgz + dz)) slack = 1;
          }
          LodPool.flush();
          if (slack) { a.n = 3; return true; }
        }
        const t = now(), ms = this.arrMs(t - (a.tp || t)); a.tp = t; a.n = 3; a.t0 = t;
        try { Settle.step(w, s, ms); } catch (e) { Guard.fail('Settle.step', e); a.n = 4; }
      }
    } else if (n > 3 && miss) {
      const t0 = now();
      while (now() - t0 < ARRIVE_MS && (miss = next())) {
        const mk = ckey(miss[0], miss[1]);
        if (par && w.genOk(miss[0], miss[1], mk) && !timedOut) {
          if (!w.gpend.has(mk)) LodPool.gen(w, miss[0], miss[1], 0, true);
          break;
        }
        w.own(miss[0], miss[1]);
      }
      LodPool.flush();
    }
    this.things(4);
    return true;
  },
  things(ms) {
    const P = this.pending; if (!P || !P.length) return false;
    const w = this.w, t0 = now(); let k = 0, i = 0;
    for (; i < P.length; i++) {
      const s = P[i], it = Lib.byId[s[0]]; if (!it) continue;
      if (it.state < 2) { P[k++] = s; continue; }
      if (it.state !== 2) continue;
      if (now() - t0 > ms) break;
      const q = rowInst(it, s); Net.mute++; try { w.addInst(q); } finally { Net.mute--; }
    }
    for (; i < P.length; i++) P[k++] = P[i];
    P.length = k; return k > 0;
  },
  update(dt) {
    const p = this.p, k = this.keys, w = this.w;
    {
      const s = p.x + p.y + p.z + p.yaw + p.pitch + p.vy, o = this.okP || (this.okP = [0, 0, 0, 0, 0, 0]);
      if (s - s === 0) { o[0] = p.x; o[1] = p.y; o[2] = p.z; o[3] = p.yaw; o[4] = p.pitch; o[5] = 1; }
      else {
        Guard.fail('Walk.update', new Error('the player is at ' + [p.x, p.y, p.z] + ', looking ' + [p.yaw, p.pitch] + ', falling ' + p.vy + (this.ride ? ', riding ' + this.ride.id : '') + ': not a number'));
        const sp = w.meta.spawn; if (!o[5]) { o[0] = sp.x; o[1] = sp.y + 2; o[2] = sp.z; }
        p.x = o[0]; p.y = o[1]; p.z = o[2]; p.yaw = o[3]; p.pitch = o[4]; p.vy = 0;
      }
    }
    if (!this.arr && this.unplanned()) this.arr = { t0: now(), n: 3 };
    if (this.arr && this.arriving()) { Town.ask(BACK_MS); return; }
    // Materialize starter pets once home lot columns are in w.cols so Game.enter stays instant (< 150 ms)
    // (all of them and the ring round them: the pets look for their floor all over the lot, and a column that is not there would be
    // made here, in this frame; the workers make the columns of the lot now, Land.genOk)
    if (this.starterQ && w.lot && w.lotIn()) {
      const [sm, sp] = this.starterQ; this.starterQ = null;
      w.sg++; try { Fauna.starter(sm, sp); } finally { w.sg--; }
    }
    let mx = this.joy[0], mz = -this.joy[1];
    if (k.KeyW || k.ArrowUp) mz += 1; if (k.KeyS || k.ArrowDown) mz -= 1;
    if (k.KeyD || k.ArrowRight) mx += 1; if (k.KeyA || k.ArrowLeft) mx -= 1;
    let ml = Math.hypot(mx, mz); if (ml > 1) { mx /= ml; mz /= ml; }
    if (BigMap.scr() && !BigMap.play && ml > .05) BigMap.setPlay(true);
    if (BigMap.scr()) { [mx, mz] = BigMap.steer(mx, mz, dt); ml = Math.min(1, Math.hypot(mx, mz)); }
    if (Law.frozen()) { mx = mz = ml = 0; this.jumpQ = false; this.jumpBuf = 0; }
    if (this.ride) { Drive.input(mx, mz, dt); mx = mz = ml = 0; if (this.jumpQ || k.Space || k.jump) Drive.jq = .2; }
    if (Sit.on) { Sit.input(ml, this.jumpQ || k.hold_up || k.Space || k.jump); mx = mz = ml = 0; this.jumpQ = false; }
    const led = !!this.leader(); if (led) { mx = mz = ml = 0; this.jumpQ = false; }
    const km = this.keyMap(k, { fly: p.fly, ride: this.ride, sit: Sit.on, own: this.shiftOwn(), ww: this.ww, jr: this.jr, runL: this.runL });
    const runQ = km.run; if (this.runL && ml < .15) this.runL = false;
    if (this.ride || Sit.on || this.jumpQ || k.Space || k.jump || runQ && ml > .2) this.duck = false;
    {
      const dk = this.duck || km.duck ? 1 : 0;
      if (dk && !this.ride && !Sit.on) p.duck = 1;
      else if (p.duck && !this.hitTest(p.x, p.y, p.z, PH)) p.duck = 0;
      if (this.duckOn !== p.duck) { this.duckOn = p.duck; const b = $('[data-act=duck]', this.hud); if (b) b.classList.toggle('on', !!p.duck); }
    }
    const top = p.fly || this.ride || Sit.on ? null : this.surf(p), inWater = top != null && p.y + 3 < top;
    if (inWater && !this.wet && p.vy < -12) Splash.at(p.x, top, p.z, -p.vy / 45);
    const carry = inWater && this.wet ? clamp((this.wave - this.wave0) * Sea.fade(top - p.y - 3), -1.5, 1.5) : 0;
    this.wet = inWater; this.wave0 = this.wave;
    {
      const r = runQ && !p.duck && !inWater && !this.ride && !Sit.on && !led && mz > .3 ? 1 : 0;
      if (p.ground || inWater || p.fly || !r) this.runK += (r - this.runK) * Math.min(1, dt * (r ? 5 : 8));
      if (this.runK < .01) this.runK = 0;
    }
    const sp = (p.fly ? 26 * this.fspd : p.duck ? 17 * DUCK : 17 * (1 + (RUN - 1) * this.runK)) * (inWater ? .55 : 1);
    const sy = Math.sin(p.yaw), cy = Math.cos(p.yaw);
    this.runHint(dt, ml, runQ, inWater);
    let vx = (sy * mz - cy * mx) * sp, vz = (cy * mz + sy * mx) * sp;
    const upK = k.hold_up || k.Space, dnK = k.hold_down || km.down;
    if (p.fly) {
      const vv = 20 * Math.max(1, Math.sqrt(this.fspd));
      const ty = (upK ? vv : 0) - (dnK ? vv : 0) + VR.climb(p, sp * mz);
      const tMag = Math.hypot(vx, ty, vz), D = this._flD;
      let R = this._flR;
      if (tMag > .02) {
        const dx = vx / tMag, dy = ty / tMag, dz = vz / tMag;
        const dot = D[0] * dx + D[1] * dy + D[2] * dz;
        if (this.fsp < .5) {
          D[0] = dx; D[1] = dy; D[2] = dz;
        } else if (dot < -.25) {
          // Sharp reversal mid-flight: smoothly brake & reverse through Apple iosEase curve
          this.fvx += (vx - this.fvx) * (1 - Math.exp(-dt * 7));
          this.fvy += (ty - this.fvy) * (1 - Math.exp(-dt * 7));
          this.fvz += (vz - this.fvz) * (1 - Math.exp(-dt * 7));
          this.fsp = Math.hypot(this.fvx, this.fvy, this.fvz);
          if (this.fsp > .02) { D[0] = this.fvx / this.fsp; D[1] = this.fvy / this.fsp; D[2] = this.fvz / this.fsp; }
          R = this._flR = { v0: this.fsp, v1: tMag, u: 0, dur: .24 + .12 * Math.log2(Math.max(1, tMag / 26)) };
        } else {
          const turnK = 1 - Math.exp(-dt * 16);
          D[0] += (dx - D[0]) * turnK; D[1] += (dy - D[1]) * turnK; D[2] += (dz - D[2]) * turnK;
          const dl = Math.hypot(D[0], D[1], D[2]) || 1; D[0] /= dl; D[1] /= dl; D[2] /= dl;
        }
        if (!R || Math.abs(R.v1 - tMag) > Math.max(.5, tMag * .04)) {
          const peak = Math.max(this.fsp, tMag);
          R = this._flR = { v0: this.fsp, v1: tMag, u: 0, dur: .22 + .14 * Math.log2(Math.max(1, peak / 26)) };
        }
      } else if (this.fsp > 0 && (!R || R.v1 !== 0)) {
        R = this._flR = { v0: this.fsp, v1: 0, u: 0, dur: .20 + .15 * Math.log2(Math.max(1, this.fsp / 26)) };
      }
      if (R) {
        R.u = R.dur > 0 ? Math.min(1, R.u + dt / R.dur) : 1;
        this.fsp = R.v0 + (R.v1 - R.v0) * iosEase(R.u);
        if (R.u >= 1 && R.v1 === 0 || this.fsp < .02 && R.v1 === 0) { this.fsp = 0; this._flR = null; }
      }
      this.fvx = D[0] * this.fsp; this.fvy = D[1] * this.fsp; this.fvz = D[2] * this.fsp;
      vx = this.fvx; vz = this.fvz; p.vy = this.fvy;
    } else {
      if (this.fsp || this.fvy) this.flyReset();
      p.vy -= (inWater ? 20 : GRAV) * dt;
      p.air = p.ground ? 0 : (p.air || 0) + dt; if (p.ground) p.mant = 0;
      if (p.hang && !p.ground) { if (!p.hung) Sfx.play('step', p); p.air = 0; if (p.vy < -1.5) p.vy = -1.5; }
      p.hung = !!p.hang && !p.ground; p.hang = 0;
      const kick = Ball.kickIn(p, !Law.frozen() && (this.jumpQ || upK || k.jump), dt);
      if (!kick && !Law.frozen() && (this.jumpQ || upK || k.jump)) this.jumpBuf = .18;
      else this.jumpBuf = Math.max(0, (this.jumpBuf || 0) - dt);
      if (this.jumpBuf > 0 && (p.air < .14 || inWater) && p.vy <= 1) { p.vy = inWater ? 9 : 17; p.ground = false; p.air = 1; this.jumpBuf = 0; }
      if (p.vy < -90) p.vy = -90;
    }
    this.jumpQ = false;
    if (k.act && Build.mode !== 'look' && Build.mode !== 'place') {
      this.actT -= dt; if (this.actT <= 0) { Build.tap(Build.hit); this.actT = .17; }
    } else this.actT = 0;
    this.roomT -= dt; if (this.roomT <= 0) { this.roomT = .3; this.roomHint(); }
    this.focT -= dt; if (this.focT <= 0) { this.focT = .15; this.aim(); }
    if (!led && this.hitTest(p.x, p.y, p.z)) {
      let done = false; const by = Math.floor(p.y);
      for (let n = 1; n <= 6 && !done; n++) for (let dy = 0; dy <= 2 && !done; dy++) {
        for (let dz = -n; dz <= n && !done; dz++) for (let dx = -n; dx <= n && !done; dx++) {
          if (Math.max(Math.abs(dx), Math.abs(dz)) !== n) continue;
          if (!this.hitTest(p.x + dx, by + dy, p.z + dz)) { p.x += dx; p.y = by + dy; p.z += dz; done = true; }
        }
      }
      for (let i = 1; i < 40 && !done; i++) if (!this.hitTest(p.x, by + i, p.z)) { p.y = by + i; done = true; }
    }
    const n = Math.max(1, Math.ceil(Math.max(Math.abs(vx), Math.abs(vz), Math.abs(p.vy)) * dt / .4)), h = dt / n;
    if (!led) {
      for (let i = 0; i < n; i++) this.moveStep(vx * h, p.vy * h, vz * h);
      if (p.fly) this.fsp = Math.hypot(this.fvx, this.fvy, this.fvz);
    }
    if (carry) { this.moveStep(0, carry, 0); if (carry > 0) p.ground = false; }
    if (p.ground && !p.fly && !this.ride && !Sit.on && w.inf) Ice.foot(p, dt); else Ice.me = null;
    if (top != null && p.y + EYE < top - 1) {
      const b = this.bub = ((this.bub || 0) + dt) % 2.8, qn = (b < .6 ? 14 : 1.5) * dt, m = Math.floor(qn) + (Math.random() < qn % 1 ? 1 : 0);
      if (m) Splash.bubbles(p.x + sy * 1.3, p.y + EYE - .9, p.z + cy * 1.3, top, m, .35);
    } else this.bub = 0;
    if (p.ground && !p.fly && ml > .2) {
      this.stepD += Math.hypot(vx, vz) * dt;
      if (this.stepD > 6.5 + 1.5 * this.runK) { this.stepD = 0; Sfx.play(this.runK > .5 ? 'run' : 'step', [p.x, p.y, p.z]); }
    }
    {
      this.dayT = ((this.dayT || 0) + dt * this.tk) % CYC_S;
      const nn = this.dayT > DAY_S; if (nn !== this._night) { this._night = nn; this.refreshActs(); this.nightBtn(); }
    }
    Sky.tick(dt, this.dayT);
    if (p.y < -40) { const s = w.meta.spawn; p.x = s.x; p.y = s.y + 2; p.z = s.z; p.vy = 0; }
    this.stepY = (this.stepY || 0) * Math.exp(-dt * 14); if (this.stepY > -.01) this.stepY = 0;
    { const ty = p.y + (p.duck ? EYEC : EYE), d = ty - this.eyeY; this.eyeY = !(Math.abs(d) <= 40) ? ty : ty - clamp(d * Math.exp(-dt * 16), -1.5, 1.5); }
    if (!w.meta.furn && Lib.done && Lib.loaded >= Lib.total) furnishWorld(w, P);
    this.things(6);
    for (const inst of w.insts) if (inst && inst.it.model.anim) {
      const d = inst.d;
      const near = Math.hypot(inst.x + d[0] / 2 - p.x, inst.z + d[2] / 2 - p.z) < 9 && Math.abs(inst.y - p.y) < 8
        || Town.ppl.length > 0 && Town.near(inst.x + d[0] / 2, inst.z + d[2] / 2, inst.y);
      inst.open += ((near ? 1 : 0) - inst.open) * Math.min(1, dt * 7);
    }
    Lock.tick(dt);
    Mote.begin(p.x, p.y, p.z);
    const wReady = !w.inf || (!w.pid && !w._deferPool && !LodPool.ok) || this._wWarm || (w.pid ? this.warmWorld(w, p) : false);
    if (wReady) {
      Airway.frame(p, dt);
      Finds.tick(dt, p); Fauna.update(dt, p); Pen.update(dt, p); Herd.update(dt, p); Leash.tick(dt, p);
      Under.tick(dt, p); Town.update(dt, p); RdFar.frame(p, dt); Arm.tick(dt, p); Fest.tick(dt, p);
      Sport.tick(dt, p); Ball.tick(dt, p); Ufo.update(dt, p); PlazaLife.tick(dt, p);
      if (w.inf) { Fire.update(dt, p, w); Volc.update(dt, p, w); Quake.update(dt, p, w); }
      Navi.work(w); Law.update(dt, p); Taxi.tick(dt, p); Cruise.tick(dt, p); Film.tick(dt, p); Fix.update(dt, p);
      Ice.tick(dt, p); Grass.tick(dt, w); Till.tick(dt, w); Relax.tick(dt, p, w);
      Law.mind(); Nav.keep(dt);
    }
    Sit.tick(dt, p); Jam.tick(dt, p); Use.tick(dt); Art.tick(dt);
    Boom.update(dt); Crash.update(dt); Dent.tick(dt); Jet.update(dt); Smoke.update(dt); Flood.update(dt); Hist.tidy(dt);
    Splash.tick(dt); Puddle.tick(dt);
    {
      const bx = w.meta.box, ly = w.meta.ly || 0;
      const ind = !!bx && p.x > bx.x0 && p.x < bx.x1 && p.z > bx.z0 && p.z < bx.z1 && p.y < ly + GY + bx.h;
      Sfx.wind(Wind.s); Wx.tick(dt, p, w, ind);
    }
    Save.tick();
  },
  cubeRay(i, e, d, far) {
    const B = Cmd.cells(this.w, i); let h = null;
    for (let q = 0; q < B.length; q += 4) {
      let t0 = 0, t1 = far, ax = 0;
      for (let a = 0; a < 3; a++) {
        const inv = 1 / d[a]; let ta = (B[q + a] - e[a]) * inv, tb = (B[q + a] + 1 - e[a]) * inv;
        if (ta > tb) { const t = ta; ta = tb; tb = t; }
        if (ta > t0) { t0 = ta; ax = a; }
        if (tb < t1) t1 = tb;
      }
      if (t0 > t1) continue;
      far = t0;
      h = { x: B[q], y: B[q + 1], z: B[q + 2], nx: 0, ny: 0, nz: 0, t: t0, id: 0, inst: 0, thing: i };
      h[ax === 0 ? 'nx' : ax === 1 ? 'ny' : 'nz'] = d[ax] > 0 ? -1 : 1;
    }
    return h;
  },
  pick(sx, sy, crt) {
    const c = this.cam, w = this.w, d = c.ray(sx / innerWidth * 2 - 1, 1 - sy / innerHeight * 2);
    const reach = REACH + this.tpD;
    let hit = w.raycast(c.eye[0], c.eye[1], c.eye[2], d[0], d[1], d[2], reach, 0);
    if (Build.mode === 'look') { const a = Art.pickRay(c.eye, d, hit ? hit.t : reach); if (a) hit = a; }
    const cube = Build.mode === 'del' || Build.mode === 'paint';
    if (Build.mode === 'look' || cube) {
      let best = hit ? hit.t : reach;
      for (const inst of w.insts) if (inst && inst.it.meta.walk) {
        const dm = instDims(inst.it, inst.r), lo = [inst.x, inst.y, inst.z], hi = [inst.x + dm[0], inst.y + Math.max(.3, inst.it.model.size[1] / 4), inst.z + dm[2]];
        let t0 = 0, t1 = best;
        for (let a = 0; a < 3; a++) {
          const inv = 1 / d[a]; let ta = (lo[a] - c.eye[a]) * inv, tb = (hi[a] - c.eye[a]) * inv;
          if (ta > tb) { const t = ta; ta = tb; tb = t; }
          t0 = Math.max(t0, ta); t1 = Math.min(t1, tb);
        }
        if (t0 <= t1) {
          if (cube) { const h = this.cubeRay(inst, c.eye, d, best); if (h) { best = h.t; hit = h; } }
          else { best = t0; hit = { winst: inst, t: t0 }; }
        }
      }
    }
    if (crt && (Build.mode === 'look' || Build.mode === 'del')) {
      const f = Fauna.pick(c.eye, d, hit ? hit.t : reach); if (f) hit = f;
      const n = Town.pick(c.eye, d, hit ? hit.t : reach) || (hit ? null : Town.pick(c.eye, d, 160, true)); if (n) hit = n;
    }
    if (hit && hit.inst && w.insts[hit.inst - 1] && w.insts[hit.inst - 1].hold) return null;   // (a part of a machine, as the landing door of a lift, is not a thing to take)
    return hit;
  },
  // What a tap on the screen at sx, sy acts on ("The act lands where its mark is" in docs/ARCHITECTURE.md). A hand that draws the mark of
  // what it will do at the crosshair (a block to put, the box of the pickaxe, the cube of the brush, the ball of a blast, the aim of a
  // jet) acts at the crosshair, wherever the finger came down: the mark and the act are one pick. Where the tap is what sets the mark
  // (free hands choose a thing, a thing being placed is pinned), it is the place under the finger.
  tapHit(sx, sy) { const m = Build.mode, own = m === 'look' || m === 'place'; return this.pick(own ? sx : innerWidth / 2, own ? sy : innerHeight / 2, true); },
  // Aim-only discovery raycast: returns { id, x, y, z } strictly for the object/creature under the crosshair or cursor
  aimFind(sx, sy) {
    const c = this.cam, w = this.w; if (!c || !w) return null;
    const d = c.ray(sx / Math.max(1, innerWidth) * 2 - 1, 1 - sy / Math.max(1, innerHeight) * 2);
    const maxR = 220;
    let hit = w.raycast(c.eye[0], c.eye[1], c.eye[2], d[0], d[1], d[2], maxR, 0);
    let bestT = hit ? hit.t : maxR, out = null;
    if (hit && hit.inst) {
      const i = w.insts[hit.inst - 1];
      if (i && i.it) out = { id: i.it.id, x: hit.x, y: hit.y, z: hit.z };
    }
    const a = Art.pickRay(c.eye, d, bestT);
    if (a && a.art && a.art.it) { bestT = a.t; out = { id: a.art.it.id, x: a.art.x, y: a.art.y, z: a.art.z }; }
    for (const inst of w.insts) if (inst && inst.it && inst.it.meta && inst.it.meta.walk) {
      const dm = instDims(inst.it, inst.r), lo = [inst.x, inst.y, inst.z], hi = [inst.x + dm[0], inst.y + Math.max(.3, inst.it.model.size[1] / 4), inst.z + dm[2]];
      let t0 = 0, t1 = bestT;
      for (let ax = 0; ax < 3; ax++) {
        const inv = 1 / d[ax]; let ta = (lo[ax] - c.eye[ax]) * inv, tb = (hi[ax] - c.eye[ax]) * inv;
        if (ta > tb) { const tmp = ta; ta = tb; tb = tmp; }
        t0 = Math.max(t0, ta); t1 = Math.min(t1, tb);
      }
      if (t0 <= t1) { bestT = t0; out = { id: inst.it.id, x: inst.x + dm[0] / 2, y: inst.y, z: inst.z + dm[2] / 2 }; }
    }
    const f = Fauna.pick(c.eye, d, bestT);
    if (f && f.crt && f.crt.it) { bestT = f.t; out = { id: f.crt.it.id, x: f.crt.x, y: f.crt.y, z: f.crt.z }; }
    const n = Town.pick(c.eye, d, bestT) || (!hit ? Town.pick(c.eye, d, 220, true) : null);
    if (n && n.npc && n.npc.it) { out = { id: n.npc.it.id, x: n.npc.x, y: n.npc.y, z: n.npc.z }; }
    return out;
  },
  scene(cam, ro, vis) {
    const w = this.w, u = PM.u, fl = !Render.ug && FarLayer.begin(cam, w);
    if (fl) {
      Render.main(cam, ro); Feed.bind(u); w.layer = 2; w.drawOpaque(cam);
      if (RayFar.on) { RayFar.draw(w, cam, ro); gl.useProgram(PM.p); }
      FarLayer.end(); w.layer = 1;
    }
    Render.main(cam, ro); Feed.bind(u);
    w.drawOpaque(cam);
    w.drawFurn(cam, 0, true);
    Stock.draw(cam, 0);
    const vin = this._vin || (this._vin = []); vis.length = 0; vin.length = 0;
    const shell = w.inf && !cam.all && !cam.ortho;   // (the contents of a house are drawn with its shell: Own.things)
    for (const inst of w.insts) if (inst && (inst.h || inst.it.model.anim)) {
      const d = inst.d;
      if (shell && inst.inside && !Own.things(1, w.shown(inst.fk, cam), 0, 0)) continue;
      if (cam.boxVisible(inst.x - 2, inst.y - 2, inst.z - 2, inst.x + d[0] + 2, inst.y + d[1] + 2, inst.z + d[2] + 2)) (shell && inst.inside ? vin : vis).push(inst);
    }
    // the moving things inside houses: by the dither of the walls of their group (Land.inOn), one batch for every group of exact voxels
    if (vin.length > 1) vin.sort((a, b) => a.fk - b.fk);
    const ins = pass => {
      for (let i = 0, n = vin.length; i < n;) {
        const k = vin[i].fk, on = w.inOn(k, cam); InstBatch.begin(cam);
        for (; i < n && vin[i].fk === k; i++) { const inst = vin[i]; if (inst.h) drawInst(inst, pass); else if (!pass || inst.it.model.animT) drawInstAnim(inst, pass); }
        InstBatch.flush(); if (on) w.inOff();
      }
    };
    ins(0);
    InstBatch.begin(cam);
    for (const inst of vis) inst.h ? drawInst(inst, 0) : drawInstAnim(inst, 0);
    Fauna.draw(cam); Ufo.draw(cam); PlazaLife.draw(cam); Town.draw(cam, 0); Vis.ghosts(cam, Town.ghost);
    InstBatch.flush();
    if (cam === this.cam) Fp.draw(cam); Crash.draw(); Arm.draw(); Mote.draw(cam); RdFar.draw(cam); Airway.draw(cam); Jet.draw(cam);
    const wg = typeof Wgpu !== 'undefined' && Wgpu.rec;
    if (!wg && RayFar.on && w.inf && !cam.sh && !cam.ortho && !Render.uw && !Render.ug && !fl) { RayFar.draw(w, cam, ro); gl.useProgram(PM.p); }
    useModel(M_BLOCK, u); useLit(1, u);
    Render.blend(true); w.layer = 0;
    w.drawTransp(cam); w.drawFurn(cam, 1, true); Stock.draw(cam, 1);
    InstBatch.begin(cam);
    Town.draw(cam, 1); Fauna.draw(cam, 1); Ufo.draw(cam, 1);
    for (const inst of vis) if (inst.h) drawInst(inst, 1); else if (inst.it.model.animT) drawInstAnim(inst, 1);
    InstBatch.flush();
    ins(1);
    Smoke.draw(cam);
    useModel(M_BLOCK, u); useLit(1, u);
    Town.drawLines(cam); Ufo.beam(cam); Lamps.draw(cam); Flare.draw(cam); w.layer = 0; Finds.live = false;
  },
  casters(cam, i) {
    const w = this.w;
    if (i < 3) { w.drawOpaque(cam); if (i < 2) w.drawFurn(cam, 0, true); return; }
    InstBatch.begin(cam);
    for (const inst of w.insts) if (inst && (inst.h || inst.it.model.anim)) {
      const d = inst.d;
      if (cam.boxVisible(inst.x - 2, inst.y - 2, inst.z - 2, inst.x + d[0] + 2, inst.y + d[1] + 2, inst.z + d[2] + 2)) {
        inst.h ? drawInst(inst, 0) : drawInstAnim(inst, 0);
      }
    }
    Fauna.draw(cam); Ufo.draw(cam); PlazaLife.draw(cam); Town.draw(cam, 0);
    InstBatch.flush();
  },
  draw(t, dt) {
    const p = this.p, w = this.w, cam = this.cam, B = Build;
    Mouse.tick();
    VR.sync(p);
    this.update(dt); Anim.tick(t); Net.tick(dt);
    Who.tick(dt, p);
    Feed.frame(dt, w, p, cam);
    const asp = Render.view(0, 0, innerWidth, innerHeight); gl.clear(gl.DEPTH_BUFFER_BIT);
    const pt = this.tpOn()
      ? (this.ride ? Math.max(-1.5, p.pitch - .28 * Drive.sit) : p.pitch)
      : clamp(p.pitch + Sit.lean(p.yaw) + Drive.lean(p.yaw), -1.5, 1.5);
    const cp = Math.cos(pt);
    cam.fov = this.fov * Math.PI / 180 * (asp < 1 ? 1.15 : 1);
    cam.eye[0] = p.x; cam.eye[1] = this.eyeY + Art.lift; cam.eye[2] = p.z;
    cam.f[0] = cp * Math.sin(p.yaw); cam.f[1] = Math.sin(pt); cam.f[2] = cp * Math.cos(p.yaw);
    if (Art.zoom > 1) cam.fov = 2 * Math.atan(Math.tan(cam.fov / 2) / Art.zoom);
    if (this.runK && !VR.two && this.me && p.ground) {
      const ph = TAU * (Anim.t + (this.me.ph || 0)) / .55;
      cam.eye[1] -= .35 * this.runK * clamp(1 - this.tpD / 3, 0, 1) * (.5 + .5 * Math.cos(2 * ph));
    }
    cam.roll = this.tpOn() || VR.two ? 0 : Drive.roll(p.yaw);
    this.third(cam, dt);
    if (Cine.on && Cine.frame(cam, dt)) this.body = true;
    if (Pano.on) cam.fov = 2 * Math.atan(Pano.tan());
    cam.far = w.inf ? Math.max(1200, w.farR() * 1.15 + 400) : 1200;
    Render.far = cam.far; Render.fogD = w.inf && !this.planet ? w.farR() * FADE0 / .45 : 0;   // (no outlines where the land of a flat world goes over into the sky)
    const fk = BigMap.flyTick(), wf = cam.fov; cam.near = .35; cam.all = fk >= 0;
    if (fk >= 0 && BigMap.flyCam(cam, fk, w) > 8) this.body = true;
    cam.update(asp);
    Shade.begin(dt);
    const mf = w.inf ? BigMap.focus(w, p) : null;
    {
      const sc = this.shC || (this.shC = [0, 0, 0]);
      sc[0] = mf ? mf[0] : p.x; sc[1] = mf ? mf[1] : this.eyeY; sc[2] = mf ? mf[2] : p.z;
      Shadow.update(t, sc, w.inf ? w.farR() : 300, this.shF || (this.shF = (c, i) => this.casters(c, i)));
      const r = Render.cur;
      if (typeof Wgpu !== 'undefined' && Wgpu.rec) Wgpu.setView(r[0], r[1], r[2], r[3]);
      else {
        gl.bindFramebuffer(gl.FRAMEBUFFER, Render.rt.fbo);
        gl.viewport(r[0], r[1], r[2], r[3]); gl.scissor(r[0], r[1], r[2], r[3]); gl.enable(gl.SCISSOR_TEST);
      }
    }
    if (Pano.on) Quality.fine = Pano.err(); else Quality.acuity(Quality.vr ? 2 * Math.tan(cam.fov / 2) / Render.rt.h : 3.72e-4 * Render.rt.k / Render.dpr);
    Vis.set(cam, Render.rt.h / (2 * Math.tan(wf / 2)), Quality.err(), dt, w); if (w.ownTick) w.ownTick();
    if (w.inf) {
      w.ey = cam.eye[1];
      const baseC = mf ? mf[3] : clamp(Render.rt.h / (Quality.err() * 2 * Math.tan(wf / 2)), 64, RayFar.on && !mf ? RayFar.cap() : 2000);
      const c = !mf && w.tun && !w.tun.ug ? Math.max(baseC, Math.min(RayFar.on ? RayFar.cap() : 420, 160)) : baseC;
      w.lodC += (c * (mf ? 1 : Quality.near()) - w.lodC) * Math.min(1, dt * (w.tun ? 5 : 2)); w.mapR = mf ? mf[4] : 0;
      w.noX = !!mf && BigMap.z / BigMap.k > .8; w.lodU = mf ? mf[7] : 0; w.mapH = mf ? [mf[8], mf[9]] : null;
      const hi = !mf && w.aloft(cam.eye[0], cam.eye[1], cam.eye[2]);
      w.noX = w.noX || hi; w.noGen = !!mf && (w.noX || BigMap.moving()) || hi;
    }
    if (w.inf) {
      const fl = Math.hypot(cam.f[0], cam.f[2]) || 1;
      const loadBud = !w._idle && now() - (this._wWarmT || 0) < 2500 ? Math.max(Quality.loadMs(), 18) : Quality.loadMs();
      w.keepT = mf ? [Math.floor(p.x / TILE), Math.floor(p.z / TILE)] : null;
      w.gaze(mf || Pano.on ? null : cam);
      if (mf) w.update(mf[0], mf[1], mf[2], loadBud, mf[5], mf[6]);
      else w.update(p.x, p.y, p.z, loadBud, cam.f[0] / fl, cam.f[2] / fl);
      w.lightTick(3);
      Stock.tick(w, p.x, p.z, 3); Dwell.tick(w, p, 2);
      if (w._idle && !w._snapSaved && Save.id && (!this.pending || !this.pending.length)) {
        w._snapSaved = true;
        Save.saveSnap(Save.id, w);
      }
    } else if (w.remesh(7)) w.lightTick(5);
    const hit = B.hit = B.mode === 'look' ? null : this.pick(innerWidth / 2, innerHeight / 2);
    if (B.ghost) B.updGhost(hit);
    let grid = null;
    const gr = this.grid;
    if (B.mode === 'place') {
      const gi = B.ghost.inst;
      if (gi) { const d = gi.d; gr[0] = gi.x + d[0] / 2; gr[1] = gi.y; gr[2] = gi.z + d[2] / 2; gr[3] = 9 + Math.max(d[0], d[2]); grid = gr; }
    } else if (hit && B.mode !== 'look') { gr[0] = hit.x + .5; gr[1] = hit.y + .5; gr[2] = hit.z + .5; gr[3] = 9; grid = gr; }
    const ro = this.ro; ro.grid = grid; ro.light = w; ro.fogR = w.inf ? w.farR() : 0;
    ro.planet = w.inf && this.planet; ro.sh = true; ro.cut = fk > .1 ? BigMap.roof(w, p) : null;
    if (fk >= 0) BigMap.flyFog(ro);
    Sfx.hear(cam, w, this.under(cam.eye));
    ro.uw = Render.uw = this.under(cam.eye); if (ro.uw) Render.fogD = Math.min(Render.fogD || 1e9, 150);
    Render.ug = Under.inn && Under.under({ x: cam.eye[0], y: cam.eye[1] - 1, z: cam.eye[2] }) ? 1 : 0;
    Wx.live = Wx.on ? fk >= 0 ? BigMap.flyWx() : 1 : 0;
    Navi.tick(w, p); BigMap.tick(w, p);
    if (Quake.amp > .01) { cam.eye[0] += Quake.ox; cam.eye[1] += Quake.oy; cam.eye[2] += Quake.oz; }
    Beam.frame(cam); Shaft.take(); Tone.tick(dt, p, w);
    if (VR.two) VR.draw(cam, c => this.eye(c, t, hit));
    else if (Pano.on) Pano.draw(cam, c => this.eye(c, t, hit));
    else if (BigMap.on && fk < 0) BigMap.draw3d(w, p, this.vis);
    else { Render.sky(cam); if (fk > .5) BigMap.under(cam); this.eye(cam, t, hit); }
    Render.uw = null; Render.ug = 0; Wx.live = 0; Beam.end();
    if (typeof Catalog !== 'undefined') Catalog.draw(t, dt);
    Minimap.tick(w, p);
  },
  // ---- third person ----
  tpOn() { return (!!this.tp || BigMap.top()) && !VR.two; },
  mkMe() { const me = Me.body(this.p); me.yaw = this.p.yaw; return this.me = me; },
  meTick(dt) {
    const p = this.p, me = this.me || this.mkMe(), L = this.tpL || (this.tpL = [p.x, p.z, p.y]);
    const dx = p.x - L[0], dz = p.z - L[1], sp = dt > 0 ? Math.hypot(dx, dz) / dt : 0, vy = dt > 0 ? (p.y - L[2]) / dt : 0;
    L[0] = p.x; L[1] = p.z; L[2] = p.y;
    if (!me || this.ride) { if (me) { me.ft = 0; me.inst.arms = Law.cuff ? 8 : me.inst.arms === 8 ? 0 : me.inst.arms; } return; }
    if (Sit.on) { me.ft = 0; return Sit.body(me); }
    const dk = this.duckK = (this.duckK || 0) + ((p.duck ? 1 : 0) - (this.duckK || 0)) * Math.min(1, dt * 12);
    me.inst.legs = dk > .5 ? 3 : 0;
    const jump = sp > 1500 || Math.abs(vy) > 1500;
    if (p.hung) me.yaw = _turn(me.yaw, p.hyaw, dt * 11);
    else if (BigMap.top()) me.yaw = _turn(me.yaw, p.yaw, dt * 11);
    else if (sp > 1.5 && !jump) me.yaw = _turn(me.yaw, Math.atan2(dx, dz), dt * 11);
    const rk = p.fly || p.hung ? 0 : this.runK;
    const walk = p.fly ? 0 : (clamp(sp / 15, 0, 1.25) + .5 * rk * clamp(sp / 20, 0, 1)) * (p.ground || p.air < .2 ? 1 : .35);
    me.gait += (walk - me.gait) * Math.min(1, dt * 10); this.cad(me, dt);
    let lean = .3 * dk + .2 * rk;
    if (p.fly && !jump) lean = clamp(Math.atan2(sp, vy < 0 ? vy * sp / (sp + 10) : vy), 0, 2.4) * clamp(Math.hypot(sp, vy) / 18, 0, 1);
    else if (p.fly) lean = me.tilt || 0;
    const tl = me.tilt = (me.tilt || 0) + (lean - (me.tilt || 0)) * Math.min(1, dt * 5);
    me.ft = p.fly || me.ft > .01 ? tl - .3 * dk - .2 * rk : 0;
    const h = me.ht * .5, o = h * Math.sin(me.ft), base = p.y + (this.stepY || 0) - 1.5 * dk;
    me.x = p.x - o * Math.sin(me.yaw); me.y = base + h * (1 - Math.cos(me.ft)); me.z = p.z - o * Math.cos(me.yaw);
    me.inst.flat = p.fly && tl > .9;
    me.inst.arms = Law.cuff ? 8 : p.fly && Math.hypot(sp, vy) > 20 ? (tl > .9 ? 5 : 4) : p.hung ? 5 : Jam.on ? 1 : Fp.holds() ? 22 : Leash.c ? 6 : 0;
    me.inst.lsh = Leash.c ? 1 : 0; me.inst.sw = Fp.sw > 0 ? Math.sin(Math.PI * Fp.sw) : 0;
  },
  cad(c, dt) { const r = clamp((c.gait - 1.25) / .5, 0, 1); if (r > 0) c.ph = (c.ph || 0) + dt * .3 * r; return r; },
  third(cam, dt) {
    if (VR.two || Game.state !== 'walk') Me.close();
    const p = this.p, w = this.w, v = this.ride, ed = Me.on && !v && !Sit.on, on = this.tpOn() || Me.on, e = cam.eye, f = cam.f;
    this.meTick(dt);
    if (VR.two) this.tpD = 0;
    this.body = false;
    if (!on && this.tpD <= 0) return;
    const sit = v ? Drive.sit : 0;
    const want = !on ? 0 : ed ? (innerHeight > innerWidth ? 15 : 12.5) : (17 + (12 + (v ? v.len || 12 : 12) * .8 - 17) * sit) * this.tpZ;
    const up = ed ? 0 : 2.6 + .9 * sit;
    const P = this.tpP, k = clamp(Math.max(this.tpD, on ? 1 : 0) / 5, 0, 1);
    if (v && on) { P[0] = e[0] + (v.x - e[0]) * sit; P[1] = e[1] + (v.y + (v.ht || 8) - e[1]) * sit; P[2] = e[2] + (v.z - e[2]) * sit; }
    else { P[0] = e[0]; P[1] = e[1]; P[2] = e[2]; }
    const port = innerHeight > innerWidth;
    if (ed) P[1] = p.y + (this.me ? this.me.ht : 8) * (port ? -.3 : .56);
    P[0] = e[0] + (P[0] - e[0]) * k; P[1] = e[1] + (P[1] - e[1]) * k; P[2] = e[2] + (P[2] - e[2]) * k;
    const skip = Sit.on ? Sit.on.oi || 0 : 0;
    const top = v && on && sit > .5 ? null : w.eyeRay(P[0], P[1], P[2], 0, 1, 0, up + .6, skip);
    P[1] += (top ? Math.max(0, Math.min(up, top.t - .6)) : up) * k;
    let rx = -f[2], rz = f[0]; const rl = Math.hypot(rx, rz) || 1; rx /= rl; rz /= rl;
    const ux = -rz * f[1], uy = rz * f[0] - rx * f[2], uz = rx * f[1];
    if (ed && !port) {
      const sh = w.eyeRay(P[0], P[1], P[2], rx, 0, rz, 4.4, 0), d = (sh ? Math.max(0, sh.t - 1.2) : 3.2) * k;
      P[0] += rx * d; P[2] += rz * d;
    }
    const th = Math.tan(cam.fov / 2) * cam.near * 1.6 + .25, tw = th * Math.max(1, innerWidth / innerHeight);
    let lim = want, hitAny = false;
    if (want > 0 || this.tpD > 0) {
      const far = Math.max(want, this.tpD);
      for (let i = 0; i < 5; i++) {
        const a = i === 1 ? -tw : i === 2 ? tw : 0, b = i === 3 ? -th : i === 4 ? th : 0;
        let x = -f[0] * far + rx * a + ux * b, y = -f[1] * far + uy * b, z = -f[2] * far + rz * a + uz * b;
        const l = Math.hypot(x, y, z); x /= l; y /= l; z /= l;
        const h = w.eyeRay(P[0], P[1], P[2], x, y, z, l, skip);
        if (h) { hitAny = true; lim = Math.min(lim, Math.max(0, h.t * far / l - .45)); }
      }
    }
    const tgt = Math.min(want, lim);
    if (hitAny && this.tpD > lim) this.tpD = lim;
    else this.tpD += (tgt - this.tpD) * (1 - Math.exp(-dt * (tgt < this.tpD ? 14 : 6)));
    if (!on && this.tpD < .1) this.tpD = 0;
    const d = this.tpD;
    e[0] = P[0] - f[0] * d; e[1] = P[1] - f[1] * d; e[2] = P[2] - f[2] * d;
    this.body = d > (ed ? 1.6 : 3.4);
  },
  eye(cam, t, hit) {
    const B = Build, u = PM.u;
    Shadow.view(cam); this.scene(cam, this.ro, this.vis);
    if (B.ghost && B.ghost.inst) {
      const g = B.ghost, wg = typeof Wgpu !== 'undefined' && Wgpu.rec;
      const tr = g.ok ? .3 : 1, tg = g.ok ? 1 : .15, tb = g.ok ? .4 : .15, ta = g.ok ? .18 : .5;
      if (wg) {
        Wgpu.setTint(tr, tg, tb, ta, .55);
        drawInst(g.inst, 0); drawInst(g.inst, 1);
        Wgpu.setTint(0, 0, 0, 0, 1);
      } else {
        gl.depthMask(true);
        gl.uniform1f(u.uAlpha, .55);
        gl.uniform4f(u.uTint, tr, tg, tb, ta);
        gl.uniform4f(u.uGrid, 0, 0, 0, 0);
        drawInst(g.inst, 0); drawInst(g.inst, 1);
        gl.uniform1f(u.uAlpha, 1); gl.uniform4f(u.uTint, 0, 0, 0, 0); gl.depthMask(false);
      }
    }
    gl.disable(gl.CULL_FACE);
    if (hit && !hit.winst && (B.mode === 'add' || B.mode === 'del' || B.mode === 'paint')) {
      const c = hex2rgb(B.blk.c).map(v => v / 255);
      if (B.mode === 'add' && !B.pick) {
        const x = hit.x + hit.nx, y = hit.y + hit.ny, z = hit.z + hit.nz;
        Render.box(cam, x, y, z, 1, 1, 1, [c[0], c[1], c[2], .5]); Render.box(cam, x, y, z, 1, 1, 1, [1, 1, 1, 1], 1);
      } else if (B.mode === 'del' && !B.pick && !B.area && B.dig > 1) {
        const e = .02, bx = B.digBox(hit), n = B.dig + 2 * e;
        Render.box(cam, bx[0] - e, bx[1] - e, bx[2] - e, n, n, n, [1, .25, .2, .3]);
        Render.box(cam, bx[0] - e, bx[1] - e, bx[2] - e, n, n, n, [1, 1, 1, 1], 1);
      } else {
        const e = .02, col = B.mode === 'del' && !B.pick ? [1, .25, .2, .35] : [c[0], c[1], c[2], .35];
        Render.box(cam, hit.x - e, hit.y - e, hit.z - e, 1 + 2 * e, 1 + 2 * e, 1 + 2 * e, col);
        Render.box(cam, hit.x - e, hit.y - e, hit.z - e, 1 + 2 * e, 1 + 2 * e, 1 + 2 * e, [1, 1, 1, 1], 1);
      }
    }
    if (B.mode === 'boom') {
      const c = Boom.cell(hit);
      if (c) {
        const R = BOOM.R(Boom.pow), e = .02;
        Render.box(cam, c[0] - e, c[1] - e, c[2] - e, 1 + 2 * e, 1 + 2 * e, 1 + 2 * e, [1, .25, .2, .45]);
        Render.box(cam, c[0] + .5 - R, c[1] + .5 - R, c[2] + .5 - R, 2 * R, 2 * R, 2 * R, [1, .35, .2, .9], 1);
      }
    }
    if (this.histBox) {
      const b = this.histBox, e = .06, k = .6 + .4 * Math.sin(t * 6);
      const a = [b[0] - e, b[1] - e, b[2] - e, b[3] - b[0] + 1 + 2 * e, b[4] - b[1] + 1 + 2 * e, b[5] - b[2] + 1 + 2 * e];
      Render.box(cam, ...a, [1, .85, .2, .12]); Render.box(cam, ...a, [1, .85, .2, k], 1);
    }
    const rb = B.regBox();
    if (rb) {
      const e = .03, c = B.mode === 'del' ? [1, .25, .2, .3] : B.mode === 'paint' ? [.3, .6, 1, .3] : [.3, 1, .4, .3];
      const w0 = rb[3] - rb[0] + 1 + 2 * e, h0 = rb[4] - rb[1] + 1 + 2 * e, d0 = rb[5] - rb[2] + 1 + 2 * e;
      Render.box(cam, rb[0] - e, rb[1] - e, rb[2] - e, w0, h0, d0, c);
      Render.box(cam, rb[0] - e, rb[1] - e, rb[2] - e, w0, h0, d0, [1, 1, 1, 1], 1);
    }
    if (B.sel) {
      const i = B.sel, d = instDims(i.it, i.r), e = .04, pulse = .6 + .4 * Math.sin(t * 6);
      Render.box(cam, i.x - e, i.y - e, i.z - e, d[0] + 2 * e, Math.max(.3, i.it.model.size[1] / 4) + 2 * e, d[2] + 2 * e, [1, .85, .2, pulse], 1);
    }
    gl.enable(gl.CULL_FACE);
    Wx.draw(cam);
    Render.blend(false);
  },
  adoptPet(g) {
    const d = g.inst.d;
    Fauna.adopt(g.it, g.inst.x + d[0] / 2, g.inst.y, g.inst.z + d[2] / 2, [0, -Math.PI / 2, Math.PI, Math.PI / 2][g.inst.r], g.slots);
  },
};
