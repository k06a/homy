// ---------- arms of vehicles: the turntable ladder of the fire engine and the telescopic boom of the truck crane ----------
// The arm is drawn as parts of the vehicle's own model, folded as the catalog shows it (build/items/96_town.mjs, anim { t: 'arm', k }); here
// they get their matrices (inst.arm[k], model voxels → model voxels, partState in 62_items.js) from four numbers per vehicle: the slew of
// the turret (th), the elevation of the boom (ph), how far its sections are out (ext, shared out evenly between them) and, for the crane,
// the length of the cable (cab). The driver deploys the arm with 🏗️ / 🪜 when the vehicle stands: from then on it follows the crosshair. The
// hydraulics move at their own rates and in a sane order (the outriggers first, the boom up off its rest before it slews), so the arm
// swings over by itself to where the player looks; folding it back puts everything on its rest before the vehicle may drive again.
// The crane: the hook hangs on its cable as a pendulum from the head of the boom (it swings when the boom slews). 🪝 takes what is under
// the hook: a vehicle (it hangs on slings and is put down with the shared physics of vehicles: Drive.step lets it fall and land) or the
// loose blocks there — what the world did not generate in that place (rubble of crashes and blasts, things the player built), together
// with every loose block joined to them, as one rigid piece. ⬇️ sets the piece down: it drops straight onto whatever is under it and its
// blocks become ordinary blocks again (the falling pieces of 78_crash.js), and taking it and putting it down is one command of the history.
// The fire engine: the ladder carries a water monitor at its top; 💦 (held) shoots a jet from it towards the crosshair, aimed over the arc
// it flies (79_jet.js, the same water bits as the hand-held cannon, longer reach); it puts out burning trees and cars where it lands. The
// crew of an engine that was called to a fire raises the ladder towards the burning tree (or car) and sprays it while they work.
// The hose: on foot by a fire engine (one of the street or one's own, parked), E / the green button 🧯 takes the nozzle off the engine;
// then Shift held (on a touch screen the green 💦) pours water from the hands towards the crosshair, aimed over its arc like the monitor
// (Shift is the hose's while it is in the hands, not the crouch: Walk.shiftOwn). The hose lies on the ground from the engine to the hands
// and lets go when the player walks further than it reaches, gets into a vehicle or takes a tool; E by the engine puts it back.
const HOSE = { take: 14, len: 50 };   // cells from the outlet of the engine: where the nozzle is taken, how far the hose reaches
const ARM = {
  // P: the pivot of the turret; F: the foot (pin) of the boom; n sections Ls long, each heel behind the foot when in and 2 further out than
  // the one under it; step: how far each one slides out at most; ph1: the steepest elevation; clear: the elevation the boom needs before
  // it slews (off its rest, over the cab)
  car_fire: { tool: 'water', P: [28, 53, 16], F: [28, 58, 16], n: 4, Ls: 140, heel: 12, step: 120, ph1: 1.25, clear: .06, N: [28, 62, 155] },
  car_crane: { tool: 'hook', P: [28, 27, 52], F: [28, 76, 58], n: 4, Ls: 166, heel: 24, step: 140, ph1: 1.36, clear: .1, cap: 40,
    S0: [28, 68, 207], H0: [28, 67, 207], hook: 11, ram: [[28, 50, 64], [28, 66, 120]], legs: 26, jack: [12, 6] },
  rate: { th: .5, ph: .32, ext: 55, cab: 44, legs: .8 },   // radians, voxels a second; outriggers (0 … 1) a second
  sling: 1.2, far: 420,   // cells of the slings between the hook and the load; cells from the eye beyond which the arm is drawn folded
};
// the mass of a block (tonnes): 5 cells to the metre, a cube of 20 cm; light things weigh next to nothing
const ARM_RHO = (() => { const r = new Float32Array(64).fill(.012), M = MAT; for (const [m, v] of [[M.brick, .015], [M.stone, .02], [M.concrete, .019], [M.marble, .021], [M.metal, .02], [M.tile, .016], [M.glass, .02], [M.wood, .005], [M.leaves, .0004], [M.fabric, .002], [M.petal, .0002], [M.sand, .013], [M.dirt, .012], [M.grass, .012]]) r[m] = v; return r; })();
const ArmM = {   // 4×4 matrices, column major as everywhere in the game
  id(o) { o.fill(0); o[0] = o[5] = o[10] = o[15] = 1; return o; },
  mul(o, a, b) { const t = ArmM._t; for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) t[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3]; o.set(t); return o; },
  _t: new Float32Array(16), _a: new Float32Array(16), _b: new Float32Array(16),
  // a turn about the vertical through p (+z goes towards +x), then a rise about the horizontal across through q (+z goes up), then a shift
  // along the boom: T(p) Ry(th) T(−p) · T(q) Rx(ph) T(0, 0, s) T(−q)
  pose(o, p, th, q, ph, s) {
    const c = Math.cos(th), sn = Math.sin(th), a = this.id(this._a), b = this.id(this._b);
    a[0] = c; a[2] = -sn; a[8] = sn; a[10] = c; a[12] = p[0] - (c * p[0] + sn * p[2]); a[14] = p[2] - (-sn * p[0] + c * p[2]);
    if (!q) return o.set(a), o;
    const ce = Math.cos(ph), se = Math.sin(ph); b[5] = ce; b[6] = -se; b[9] = se; b[10] = ce;
    const qz = q[2] - s; b[12] = 0; b[13] = q[1] - (ce * q[1] + se * qz); b[14] = q[2] - (-se * q[1] + ce * qz);
    return this.mul(o, a, b);
  },
  pt(M, x, y, z, o) { o[0] = M[0] * x + M[4] * y + M[8] * z + M[12]; o[1] = M[1] * x + M[5] * y + M[9] * z + M[13]; o[2] = M[2] * x + M[6] * y + M[10] * z + M[14]; return o; },
};
const Arm = {
  keep: [], gen: new Map(), V: [0, 0, 0], V2: [0, 0, 0],
  reset() { for (const c of this.keep) if (c.arm && c.arm.load && c.arm.load.mesh) c.arm.load.mesh.free(); this.keep.length = 0; this.tip = 0; this.hose = null; },
  // the vehicle whose arm the player works: at its wheel, a vehicle with an arm
  mine() { const u = Walk.ride, c = u && u.car; return c && Walk.seat === 0 && u === c && ARM[c.id] && c.net == null ? c : null; },
  on() { const c = this.mine(); return !!(c && c.arm && c.arm.on); },
  init(c) { const S = ARM[c.id]; return c.arm || (c.arm = { th: 0, ph: 0, ext: 0, cab: 1, legs: 0, on: 0, tth: 0, tph: 0, text: 0, tcab: 1, hw: null, hv: [0, 0], load: null, T: null, jet: { acc: 0 }, P: {}, S }); },
  // the vehicle may not drive: the arm is out or still folding
  busy(c) { const A = c && c.arm; return !!A && (A.on || A.th * A.th > 1e-4 || A.ph > .004 || A.ext > .5 || A.legs > .01); },
  // the driver gets out: what hangs goes down; a vehicle of one's own is parked as furniture (Drive.park), so its arm is folded at once
  stow(c) {
    const A = c.arm; if (!A) return; if (A.load) this.drop(c);
    if (this.zm0 != null && c === this.zc) { Walk.setZoom(this.zm0); this.zm0 = null; }
    if (c.own) { c.arm = null; c.reach = 0; this.rest(c); } else A.on = 0;
  },
  // driving off with the arm out: it will not (once in a while a word why)
  warn() { const t = now(); if (t - (this.wT || 0) > 4000) { this.wT = t; toast(tr('🏗️ Сначала сложи стрелу: кнопка {0}', '🏗️ Fold the arm first: the {0} button', this.mine() && ARM[this.mine().id].tool === 'water' ? '🪜' : '🏗️'), 2400); } },
  // ---- the driver's switch (🏗️ / 🪜) ----
  toggle() {
    const c = this.mine(); if (!c) return; const A = this.init(c);
    if (!A.on && Math.abs(c.v) > 1) { Sfx.play('err'); return toast(tr('🛑 Сначала остановитесь', '🛑 Stop first'), 1800); }
    A.on = A.on ? 0 : 1; Sfx.play('ui', c); Walk.refreshActs();
    const W = Walk;
    if (A.on) {
      this.zc = c; if (!(W.zm > 0)) { this.zm0 = W.zm; W.setZoom(Math.max(W.zmL || .5, .45)); } else this.zm0 = null;   // the arm is seen from outside
      toast(A.S.tool === 'hook' ? tr('🏗️ Стрела идёт туда, куда ты смотришь. Наведи на машину или обломки и жми 🪝, потом наведи, куда поставить, и жми ⬇️', '🏗️ The boom goes where you look. Aim at a car or rubble and press 🪝, then aim where it should go and press ⬇️')
        : tr('🪜 Лестница поднимается туда, куда ты смотришь. Держи 💦, чтобы лить воду', '🪜 The ladder rises towards where you look. Hold 💦 to pour water'), 5200);
    } else {
      if (this.zm0 != null) { W.setZoom(this.zm0); this.zm0 = null; }
      if (A.load) this.drop(c);
    }
  },
  // the green button while the arm is out: the water held, the hook taken or let go
  focus() {
    if (this.hose) return { e: '💦', hold: 'spray', l: tr('💦 Брандспойт', '💦 Fire hose') };
    if (!Walk.ride && !Walk.p.fly && !Drive.btn() && this.engine(Walk.p)) return { e: '🧯', a: 'hose', l: tr('🧯 Взять брандспойт', '🧯 Take the hose') };   // (looking at a vehicle: getting in comes first)
    const c = this.mine(); if (!c || !c.arm || !c.arm.on) return null; const A = c.arm;
    if (A.S.tool === 'water') return { e: '💦', hold: 'spray', l: tr('💦 Вода', '💦 Water') };
    return A.load ? { e: '⬇️', a: 'drop', l: tr('⬇️ Поставить', '⬇️ Set it down') } : { e: '🪝', a: 'hook', l: tr('🪝 Зацепить', '🪝 Hook on') };
  },
  btn() { const c = this.mine(); if (!c) return ''; const on = c.arm && c.arm.on; return `<button class="btn big low${on ? ' on' : ''}" data-act="arm" data-k="X">${ARM[c.id].tool === 'hook' ? '🏗️' : '🪜'}</button>`; },
  // ---- every frame ----
  tick(dt, p) {
    Jet.src = Jet.hsrc = null; Jet.ext.length = 0; if (!Walk.w || !Walk.w.inf) return;
    this.hoseTick(p);
    const me = this.mine(), e = Walk.cam.eye;
    if (me) this.init(me);
    this.keep.length = 0;
    for (const c of Town.cars) {
      const S = ARM[c.id]; if (!S) continue;
      if (!c.arm && c.mode === 'call' && c.cAt && S.tool === 'water') this.init(c);
      const A = c.arm; if (!A) { this.rest(c); continue; }
      this.keep.push(c);
      if (c === me) { if (A.on) this.aim(c, A, S); }
      else if (c.mode === 'call') this.crew(c, A, S);
      else if (A.on) { A.on = 0; if (A.load) this.drop(c); }   // nobody at the controls: it folds
      Town.mat(c); this.move(c, A, S, dt);
      const near = Math.hypot(c.x - e[0], c.z - e[2]) < ARM.far; this.pose(c, A, S, near);
      if (S.tool === 'hook') this.hang(c, A, S, dt);
      else if (A.on && (c === me ? this.wants() : A.spray) && near) this.spray(c, A, S, c === me);
    }
  },
  rest(c) { if (c.inst && c.inst.arm) { c.inst.arm = null; if (c.instA) c.instA.arm = c.instB.arm = null; } },
  // ---- where the arm should go ----
  // the player: what the crosshair looks at (blocks; for the empty hook a vehicle too), smoothed a little
  aim(c, A, S) {
    const W = Walk, cam = W.cam, at = this.at, d = at ? [0, -1, 0] : cam.ray(0, 0), o = at ? [at[0], at[1] + 60, at[2]] : cam.eye, w = W.w, h = w.raycast(o[0], o[1], o[2], d[0], d[1], d[2], 320, 0);   // at: a spot looked at from straight above (tests, pictures)
    let t = h ? h.t : 320, T = null, roof = false;
    if (S.tool === 'hook' && !A.load) { const v = this.carOn(o, d, t, c); if (v) { T = [v.x, v.y + v.ht, v.z]; roof = true; } }
    if (!T) { if (!h) return; T = S.tool === 'hook' ? [h.x + .5, h.y + 1, h.z + .5] : [o[0] + d[0] * t, o[1] + d[1] * t, o[2] + d[2] * t]; }
    if (!A.T) A.T = T.slice(); else for (let i = 0; i < 3; i++) A.T[i] += (T[i] - A.T[i]) * .35;
    A.roof = roof; this.goal(c, A, S, A.T);
  },
  // a vehicle the crosshair meets before the blocks (not this one, not the load)
  carOn(o, d, maxT, me) {
    let best = null, bt = maxT;
    for (const v of Town.cars) {
      if (v === me || v.mode === 'hook') continue; const r = Math.max(v.len || 8, v.wid || 4) * .5 + .5, cx = v.x - o[0], cy = v.y + (v.ht || 6) / 2 - o[1], cz = v.z - o[2], tc = cx * d[0] + cy * d[1] + cz * d[2];
      if (tc < 0 || tc - r > bt) continue; const q = cx * cx + cy * cy + cz * cz - tc * tc; if (q > r * r) continue;
      const t = tc - Math.sqrt(r * r - q); if (t < bt) { bt = t; best = v; }
    }
    return best;
  },
  // the crew of an engine on a call: the ladder towards what burns (the tree that burns nearest to them, or the car), water on it
  crew(c, A, S) {
    A.spray = 0; const q = c.call; let T = null;
    if (q && c.cAt && !c.cb && S.tool === 'water') {
      for (const f of Fire.list) if (f.live && 'fire' + f.gx + '_' + f.gz === q.id) { let bd = 1e9; for (const t of Fire.trees(f)) if (t.s === 1) { const d = Math.hypot(t.x - c.x, t.z - c.z); if (d < bd) { bd = d; T = [t.x + .5, t.y + Math.max(4, t.H * .6), t.z + .5]; } } }
      for (const b of Boom.fires) if (b.live && b.id === q.id) T = [b.c.x, b.c.y + 3, b.c.z];
    }
    if (T && Math.hypot(T[0] - c.x, T[2] - c.z) > 150) T = null;   // too far for the ladder and its jet: the crew goes on foot with the hoses (79_fire.js)
    A.on = T ? 1 : 0; if (!T) return;
    A.T = T; this.goal(c, A, S, T); A.spray = Math.abs(_wrap(A.th - A.tth)) < .12 && Math.abs(A.ph - A.tph) < .1 ? 1 : 0;
  },
  // the angles and the extension that bring the head of the boom where it should be for the target T (world cells)
  goal(c, A, S, T) {
    const M = c.inst.M, P = ArmM.pt(M, S.P[0], S.P[1], S.P[2], this.V), th = _wrap(Math.atan2(T[0] - P[0], T[2] - P[2]) - c.yaw), hd = c.yaw + th, fz = (S.F[2] - S.P[2]) / 4;
    const fx = P[0] + Math.sin(hd) * fz, fy = P[1] + (S.F[1] - S.P[1]) / 4, fzz = P[2] + Math.cos(hd) * fz, Lr = (S.Ls - S.heel + 2 * (S.n - 1)) / 4, L1 = Lr + S.step * (S.n - 1) / 4;
    let r = Math.hypot(T[0] - fx, T[2] - fzz), h;
    if (S.tool === 'hook') {   // the head over the target, high enough for the hook (and what hangs on it) and a little cable, and the boom not too flat
      const hb = this.hookGoal(c, A, S, T); h = Math.max(hb + S.hook / 4 + 1.5 + 2 - fy, .45 * r); A.hb = hb;
    } else {   // the monitor a little above the target and within reach of its jet
      const off = Math.min(r, 22); r -= off; h = T[1] + 5 - fy;
    }
    let L = Math.hypot(r, h), ph = Math.atan2(Math.max(0, h), Math.max(r, .01));
    if (L < Lr) { L = Lr; if (S.tool === 'hook') ph = Math.acos(clamp(r / Lr, 0, 1)); }   // too near: the boom stands steeper (its head stays over the target)
    if (L > L1) L = L1;   // out of reach: as far as it goes, towards it
    A.tth = th; A.tph = clamp(ph, 0, S.ph1); A.text = (L - Lr) * 4;
  },
  // where the bottom of the hook should be: on the roof of the vehicle under the crosshair, on the blocks there, or carrying its load above them
  hookGoal(c, A, S, T) {
    const L = A.load; if (!L) return T[1] + (A.roof ? .2 : .1);
    const hw = A.hw || T, r = L.car ? Math.max(L.car.len, L.car.wid) / 2 : L.r; let top = T[1] - 1;
    for (const [dx, dz] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [.7, .7], [-.7, .7], [.7, -.7], [-.7, -.7]]) for (const P of [T, hw]) top = Math.max(top, this.floor(P[0] + dx * r, P[2] + dz * r, P[1] + 40));   // over whatever stands under it, on the way and where it goes
    for (const v of Town.cars) {   // and over the vehicles standing there
      if (v === c || v === L.car) continue; const rr = r + Math.max(v.len || 8, v.wid || 4) / 2;
      if (Math.hypot(v.x - T[0], v.z - T[2]) < rr || Math.hypot(v.x - hw[0], v.z - hw[2]) < rr) top = Math.max(top, v.y + (v.ht || 6));
    }
    return top + 4 + L.h + ARM.sling + .8;   // carried a little under a metre above what it passes over
  },
  floor(x, z, y0) { const w = Walk.w, X = Math.floor(x), Z = Math.floor(z); for (let y = Math.floor(y0); y > y0 - 90 && y > 0; y--) if (w.solid(X, y, Z)) return y + 1; return y0 - 90; },
  // ---- the hydraulics ----
  move(c, A, S, dt) {
    const R = ARM.rate, step = (v, t, r) => v + clamp(t - v, -r * dt, r * dt);
    let tth = A.tth, tph = A.tph, text = A.text;
    if (!A.on) { tth = 0; tph = 0; text = 0; }
    const legsIn = S.legs && A.legs < .999;
    if (A.on && legsIn) { A.legs = step(A.legs, 1, R.legs); return; }   // the outriggers down first, then the boom
    const far = Math.abs(_wrap(tth - A.th)) > .04;
    if (far && A.ph < S.clear) { A.ph = step(A.ph, S.clear * 1.3, R.ph); return; }   // up off the rest before it slews
    const k = A.on ? 1 : 1.6;   // folding is quicker
    A.th += clamp(_wrap(tth - A.th), -R.th * k * dt, R.th * k * dt);
    A.ph = step(A.ph, far ? Math.max(tph, S.clear * 1.3) : tph, R.ph * k);
    A.ext = step(A.ext, text, R.ext * k);
    if (!A.on && S.legs && !this.busyArm(A)) A.legs = step(A.legs, 0, R.legs);
  },
  busyArm(A) { return A.th * A.th > 1e-4 || A.ph > .004 || A.ext > .5; },
  // ---- the matrices of the parts (model voxels) ----
  pose(c, A, S, near) {
    const P = A.P, n = S.n, sec = A.ext / (S.n - 1), m = k => P[k] || (P[k] = new Float32Array(16));
    ArmM.pose(m('t'), S.P, A.th);
    for (let i = 0; i < n; i++) ArmM.pose(m((S.tool === 'hook' ? 'b' : 'l') + i), S.P, A.th, S.F, A.ph, sec * i);
    if (S.tool === 'hook') {
      // the ram from the turret to the underside of the boom: turned to its new direction and stretched along its own
      const [a, b] = S.ram, F = S.F, ce = Math.cos(A.ph), se = Math.sin(A.ph), by = F[1] + (b[1] - F[1]) * ce + (b[2] - F[2]) * se, bz = F[2] - (b[1] - F[1]) * se + (b[2] - F[2]) * ce;
      const dy0 = b[1] - a[1], dz0 = b[2] - a[2], l0 = Math.hypot(dy0, dz0), dy = by - a[1], dz = bz - a[2], l = Math.hypot(dy, dz), s = l / l0, ux = 0, uy = dy0 / l0, uz = dz0 / l0, vy = dy / l, vz = dz / l;
      // the map: u (rest direction) → v · s, the across direction in the plane turned the same way, x kept
      const R = m('rr'), wy = -uz, wz = uy, qy = -vz, qz = vy; ArmM.id(R);
      R[5] = vy * s * uy + qy * wy; R[6] = vz * s * uy + qz * wy; R[9] = vy * s * uz + qy * wz; R[10] = vz * s * uz + qz * wz;
      R[13] = a[1] - (R[5] * a[1] + R[9] * a[2]); R[14] = a[2] - (R[6] * a[1] + R[10] * a[2]);
      ArmM.mul(m('r'), P.t, R);
      const k = A.legs * A.legs * (3 - 2 * A.legs), o = S.legs * k, J = S.jack, sj = 1 + k * (J[0] / J[1] - 1);
      for (const [key, sg] of [['L', -1], ['R', 1]]) {
        ArmM.id(m('o' + key))[12] = sg * o;
        const q = ArmM.id(m('j' + key)); q[12] = sg * o; q[5] = sj; q[13] = J[0] * (1 - sj);
      }
      // the cable and the hook (the hook's place is the pendulum of hang, in model voxels: A.hm)
      const Sh = ArmM.pt(P.b3, S.S0[0], S.S0[1], S.S0[2], this.V2), H = A.hm || [Sh[0], Sh[1] - A.cab, Sh[2]], ct = Math.cos(A.th), st = Math.sin(A.th), H0 = S.H0;
      const h = ArmM.id(m('h')); h[0] = ct; h[2] = -st; h[8] = st; h[10] = ct; h[12] = H[0] - (ct * H0[0] + st * H0[2]); h[13] = H[1] - H0[1]; h[14] = H[2] - (-st * H0[0] + ct * H0[2]);
      const cb = ArmM.id(m('c')), dx = H[0] - Sh[0], dy2 = H[1] - Sh[1], dz2 = H[2] - Sh[2], S0 = S.S0;   // rest: 1 voxel down from S0
      cb[0] = ct; cb[2] = -st; cb[4] = -dx; cb[5] = -dy2; cb[6] = -dz2; cb[8] = st; cb[10] = ct;
      cb[12] = Sh[0] - (cb[0] * S0[0] + cb[4] * S0[1] + cb[8] * S0[2]); cb[13] = Sh[1] - cb[5] * S0[1]; cb[14] = Sh[2] - (cb[2] * S0[0] + cb[6] * S0[1] + cb[10] * S0[2]);
      A.sh = Sh;
    }
    c.reach = near && this.busyArm(A) ? (S.Ls + A.ext) / 4 + 8 : 0;   // Town.draw keeps it in view while only the arm is on the screen
    const arm = near ? P : null; c.inst.arm = arm; if (c.instA) c.instA.arm = c.instB.arm = arm;
  },
  // ---- the crane: the hook on its cable, the load on the hook ----
  hang(c, A, S, dt) {
    const M = c.inst.M, Sw = ArmM.pt(M, A.sh[0], A.sh[1], A.sh[2], [0, 0, 0]), L = A.load;
    if (L && L.cmd && !L.cmd.on) { this.lose(A); return; }   // undone while it hung: the blocks are back where they were
    if (L && L.car && (L.car.mode !== 'hook' || Town.cars.indexOf(L.car) < 0)) A.load = null;
    // the cable: as long as the hook needs, at the rate of the winch
    const want = A.on && A.hb != null ? (Sw[1] - (A.hb + S.hook / 4)) * 4 : 1;
    A.tcab = clamp(want, 1, 1200); A.cab += clamp(A.tcab - A.cab, -ARM.rate.cab * dt, ARM.rate.cab * dt * (A.legs < .99 ? 0 : 1));
    const Lc = Math.max(.25, A.cab / 4);
    // a pendulum: the hook's offset from under the head swings back with gravity, damped
    if (!A.hw) A.hw = [Sw[0], Sw[1] - Lc, Sw[2]];
    const ox = A.hw[0] - Sw[0], oz = A.hw[2] - Sw[2], w2 = 62 / Lc, z = 2 * .18 * Math.sqrt(w2);
    A.hv[0] += (-w2 * ox - z * A.hv[0]) * dt; A.hv[1] += (-w2 * oz - z * A.hv[1]) * dt;
    let nx = ox + A.hv[0] * dt, nz = oz + A.hv[1] * dt; const ol = Math.hypot(nx, nz), lim = Lc * .45; if (ol > lim) { nx *= lim / ol; nz *= lim / ol; }
    A.hw[0] = Sw[0] + nx; A.hw[2] = Sw[2] + nz; A.hw[1] = Sw[1] - Math.sqrt(Math.max(0, Lc * Lc - nx * nx - nz * nz));
    // into model voxels for the drawing: 16 Mᵀ (p − t)
    const px = A.hw[0] - M[12], py = A.hw[1] - M[13], pz = A.hw[2] - M[14]; A.hm = A.hm || [0, 0, 0];
    A.hm[0] = 16 * (M[0] * px + M[1] * py + M[2] * pz); A.hm[1] = 16 * (M[4] * px + M[5] * py + M[6] * pz); A.hm[2] = 16 * (M[8] * px + M[9] * py + M[10] * pz);
    // what hangs: a vehicle under the slings, or the blocks as one piece
    const bot = A.hw[1] - S.hook / 4 - ARM.sling;
    if (L && L.car) { const v = L.car; v.x = A.hw[0]; v.z = A.hw[2]; v.y = bot - v.ht; v.v = 0; v.vy = 0; v.tilt = 0; Town.place(v, dt); }
    if (L && L.mesh) { L.at = [A.hw[0], bot, A.hw[2]]; }
  },
  // the hook takes what is under it
  hook() {
    const c = this.mine(); if (!c || !c.arm || !c.arm.on || !c.arm.hw) return; const A = c.arm, S = A.S; if (A.load) return this.drop(c);
    const hx = A.hw[0], hz = A.hw[2], hb = A.hw[1] - S.hook / 4;
    for (const v of Town.cars) {
      if (v === c || !this.liftable(v)) continue; const q = Drive.local(v, hx, hz), top = v.y + v.ht;
      if (Math.abs(q[0]) > v.len / 2 + .8 || Math.abs(q[1]) > v.wid / 2 + .8 || hb < top - 2 || hb > top + 3) continue;
      const m = Vcls.get(v).m; if (m > S.cap) { Sfx.play('err'); return toast(tr('🏗️ Слишком тяжело: {0} т, кран поднимает до {1} т', '🏗️ Too heavy: {0} t, the crane lifts up to {1} t', Math.round(m), S.cap), 2600); }
      A.load = { car: v, h: v.ht, m }; v.mode = 'hook'; v.v = 0; v.still = 0; v.hk = c; Sfx.play('place', v); Walk.refreshActs();
      return toast(tr('🪝 Зацепили. Наведи, куда поставить, и жми ⬇️', '🪝 Hooked on. Aim where it should go and press ⬇️'), 2600);
    }
    const r = this.blocks(hx, hb, hz, S.cap);
    if (r === 'heavy') return;
    if (!r) { Sfx.play('err'); return toast(tr('🪝 Под крюком ничего нет: опусти его на машину или на обломки', '🪝 Nothing under the hook: lower it onto a car or onto rubble'), 2600); }
    A.load = r; Sfx.play('place', [hx, hb, hz]); Walk.refreshActs();
    toast(tr('🪝 Зацепили блоков: {0} ({1} т)', '🪝 Hooked on {0} blocks ({1} t)', r.n, Math.max(.1, Math.round(r.m * 10) / 10)), 2400);
  },
  liftable(v) {
    if (v.units.length !== 1 || v.net != null || v.hk || Walk.ride && Walk.ride.car === v) return false;
    if (/^(dragon|plane|ferry|train|boat|rider|wagon|horse|unicorn|camel)$/.test(v.kind) || Drive.steed(v)) return false;
    return v.mode === 'park' || v.mode === 'lane' || v.mode === 'back';
  },
  // ---- loose blocks: what the world did not generate there (rubble, things built) ----
  // the id the generator puts in a cell (the columns are generated once per grab)
  genId(x, y, z) {
    const w = Walk.w, cx = x >> 4, cz = z >> 4, k = ckey(cx, cz); let ch = this.gen.get(k); if (!ch) { ch = w.gen(cx, cz).ch; this.gen.set(k, ch); }
    const a = ch[y >> 4]; return typeof a === 'number' ? a : a[(y & 15) << 8 | (z & 15) << 4 | (x & 15)];
  },
  loose(x, y, z) {
    const w = Walk.w; if (y < 1 || y >= LSY) return false; const id = w.get(x, y, z); if (!id || w.pm[id] === MAT.water || w.transp[id] === 2 || w.occAt(x, y, z)) return false;
    const col = w.cols.get(ckey(x >> 4, z >> 4)); if (!col || !(col.mod & 1 << (y >> 4))) return false;   // a column nobody changed is as generated
    return this.genId(x, y, z) !== id;
  },
  // the loose blocks around the bottom of the hook and all the loose blocks joined to them, as one piece; too many: a handful around the hook
  blocks(hx, hb, hz, cap) {
    const w = Walk.w, X = Math.floor(hx), Y = Math.floor(hb), Z = Math.floor(hz); this.gen.clear();
    const fill = R => {
      const seen = new Set(), out = [], q = [], key = (x, y, z) => (y * 4096 + (z - Z + 2048)) * 4096 + (x - X + 2048);
      for (let y = Y + 1; y >= Y - 3; y--) for (let dz = -2; dz <= 2; dz++) for (let dx = -2; dx <= 2; dx++) { const x = X + dx, z = Z + dz; if (this.loose(x, y, z)) { seen.add(key(x, y, z)); q.push(x, y, z); } }
      while (q.length) {
        const z = q.pop(), y = q.pop(), x = q.pop(); out.push(x, y, z, w.get(x, y, z)); if (out.length > 4 * 6000) return null;
        for (const [a, b, c] of CRASH_N) { const nx = x + a, ny = y + b, nz = z + c; if (R && Math.max(Math.abs(nx - X), Math.abs(nz - Z), Math.abs(ny - Y)) > R) continue; const k = key(nx, ny, nz); if (seen.has(k) || !this.loose(nx, ny, nz)) continue; seen.add(k); q.push(nx, ny, nz); }
      }
      return out;
    };
    let cells = fill(0); if (!cells) cells = fill(5); this.gen.clear();
    if (!cells || !cells.length) return null;
    let m = 0; for (let i = 0; i < cells.length; i += 4) m += ARM_RHO[w.pm[cells[i + 3]] & 63];
    if (m > cap) { Sfx.play('err'); toast(tr('🏗️ Слишком тяжело: {0} т, кран поднимает до {1} т', '🏗️ Too heavy: {0} t, the crane lifts up to {1} t', Math.round(m), cap), 2600); return 'heavy'; }
    // out of the world into a command of the history; the piece hangs by its top, over the middle of its blocks
    Law.harm(cells, 4, 'crane');
    const cmd = Crash.cmd(); cmd.e = '🏗️'; Flood.cur = cmd; try { w.clear(cells); } finally { Flood.cur = null; }
    for (let i = 0; i < cells.length; i += 4) cmd.rec.push(cells[i], cells[i + 1], cells[i + 2], cells[i + 3], 0);
    cmd.grow(0); Build.push(cmd); Net.cr = 1;
    let ax = 0, az = 0, y0 = 1e9, y1 = -1e9, r = 0; const n = cells.length >> 2;
    for (let i = 0; i < cells.length; i += 4) { ax += cells[i] + .5; az += cells[i + 2] + .5; y0 = Math.min(y0, cells[i + 1]); y1 = Math.max(y1, cells[i + 1]); }
    ax /= n; az /= n; for (let i = 0; i < cells.length; i += 4) r = Math.max(r, Math.hypot(cells[i] + .5 - ax, cells[i + 2] + .5 - az));
    const pm = Crash.mesh1(cells);
    return { cells, cmd, n, m, ax, az, top: y1 + 1, h: y1 + 1 - y0, r: r + .5, mesh: pm.mesh, nq: pm.nq, o: pm.o, at: null };
  },
  // ⬇️: the load goes down where it hangs
  drop(c) {
    c = c || this.mine(); const A = c && c.arm, L = A && A.load; if (!L) return; A.load = null; Walk.refreshActs(); Sfx.play('place', A.hw);
    if (L.car) { const v = L.car; v.mode = 'park'; v.hk = null; v.still = 0; v.vy = -1; v.v = 0; v.empty = v.empty !== false ? v.empty : false; return; }   // it falls the rest of the way and lands by the physics of every vehicle (Drive.step)
    this.lay(L);
  },
  // the piece of blocks: moved by whole cells to where it hangs, then straight down onto whatever is under it, as one rigid piece
  lay(L) {
    const w = Walk.w, cmd = L.cmd; L.mesh.free(); if (!cmd.on || !w) return;
    const at = L.at || [L.ax, L.top, L.az], sx = Math.round(at[0] - L.ax), sz = Math.round(at[2] - L.az), C = L.cells, S = new Set(), K = (x, y, z) => (y * 65536 + z + 32768) * 65536 + x + 32768;
    let sy = Math.round(at[1] - L.top);
    for (let i = 0; i < C.length; i += 4) S.add(K(C[i], C[i + 1], C[i + 2]));
    const free = (x, y, z) => { const id = w.get(x, y, z); return (!id || w.pm[id] === MAT.water || w.transp[id] === 2) && !w.occAt(x, y, z); };
    // never into something: up until every block is free
    for (let k = 0; k < 40; k++) { let ok = true; for (let i = 0; i < C.length && ok; i += 4) if (!free(C[i] + sx, C[i + 1] + sy, C[i + 2] + sz)) ok = false; if (ok) break; sy++; }
    // how far it falls: the least free drop under any of its bottom blocks
    let d = 1e9; for (let i = 0; i < C.length; i += 4) {
      const x = C[i], y = C[i + 1], z = C[i + 2]; if (S.has(K(x, y - 1, z))) continue;
      let k = 0; while (k < 400 && y + sy - k - 1 > 0 && free(x + sx, y + sy - k - 1, z + sz)) k++; d = Math.min(d, k);
    }
    if (d > 1e8) d = 0; const before = cmd.rec.length, fin = [], src = [];
    for (let i = 0; i < C.length; i += 4) { const x = C[i] + sx, y = C[i + 1] + sy, z = C[i + 2] + sz; src.push(x, y, z, C[i + 3]); fin.push(cmd.rec.push(x, y - d, z, w.get(x, y - d, z), C[i + 3])); }
    Crash.piece({ k: 0, cmd, c: null, d, src, fin, t: 0, T: Math.sqrt(2 * Math.max(d, .5) / CRASH.G) });
    cmd.grow(before); Save.touch(); Walk.refreshHist();
  },
  lose(A) { const L = A.load; A.load = null; if (L && L.mesh) L.mesh.free(); Walk.refreshActs(); },
  // before the world is written when the game is left or hidden: whatever hangs goes down at once (the saves every few seconds while it
  // hangs write the world without it: a load is carried for longer than that)
  settle(all) { if (!all && !document.hidden) return; for (const c of this.keep) { const L = c.arm && c.arm.load; if (L) this.drop(c); } },
  // ---- the fire engine: the jet from the monitor, aimed over its arc ----
  spray(c, A, S, own) {
    const M = c.inst.M, l3 = A.P.l3, N = ArmM.pt(M, ...ArmM.pt(l3, S.N[0], S.N[1], S.N[2], [0, 0, 0]), [0, 0, 0]), T = A.T; if (!T) return;
    const dx = T[0] - N[0], dz = T[2] - N[2], D = Math.hypot(dx, dz) || .01, H = T[1] - N[1], J = JET.cannon, a = this.loft(D, H, J);
    const d = [dx / D * Math.cos(a), Math.sin(a), dz / D * Math.cos(a)];
    if (own) { Jet.src = { o: N, d }; Jet.press('cannon'); } else Jet.ext.push({ o: N, d, st: A.jet });
  },
  // the elevation that lands a bit of the jet D away and H higher (the drag and the gravity of 79_jet.js): the low arc, by halving
  loft(D, H, J) {
    const v = J.v, kd = J.drag, g = J.g, kv = .4, at = a => {   // the height of the arc where it is D away (or -1e9 when it never gets there)
      const vx = v * Math.cos(a), q = 1 - D * kd / vx; if (q <= .02) return -1e9; const t = -Math.log(q) / kd, vy = v * Math.sin(a);
      return (vy + g / kv) / kv * (1 - Math.exp(-kv * t)) - g * t / kv;
    };
    let lo = -1.2, hi = .7; if (at(hi) < H) return hi;
    for (let i = 0; i < 24; i++) { const m = (lo + hi) / 2; if (at(m) < H) lo = m; else hi = m; }
    return (lo + hi) / 2;
  },
  // ---- drawing: a hanging piece of blocks; the slings of a hanging vehicle (lines, see Town.drawLines) ----
  draw() {
    for (const c of this.keep) {
      const L = c.arm && c.arm.load; if (!L || !L.mesh || !L.at) continue; const M = this.M || (this.M = new Float32Array([1 / 16, 0, 0, 0, 0, 1 / 16, 0, 0, 0, 0, 1 / 16, 0, 0, 0, 0, 1]));
      M[12] = L.o[0] + L.at[0] - L.ax; M[13] = L.o[1] + L.at[1] - L.top; M[14] = L.o[2] + L.at[2] - L.az;
      gl.uniformMatrix4fv(PM.u.uModel, false, M); gl.uniform1f(PM.u.uLit, 1); L.mesh.draw(0, L.nq);
    }
  },
  // ---- the hose ----
  wants() { const k = Walk.keys; return !!(k.spray || k.ShiftLeft || k.ShiftRight); },   // 💦 held, or Shift
  // the outlet of a fire engine on its side (a vehicle of the street, or one's own parked as a piece of furniture)
  outlet(e, o = [0, 0, 0]) {
    if (e.units) { const q = Drive.world(e, -e.len * .1, e.wid * .5); o[0] = q[0]; o[1] = e.y + 2; o[2] = q[1]; }
    else { const d = e.d; o[0] = e.x + d[0] / 2; o[1] = e.y + 2; o[2] = e.z + d[2] / 2; }
    return o;
  },
  gone(e) { return e.units ? Town.cars.indexOf(e) < 0 || Walk.ride && Walk.ride.car === e : Walk.w.insts.indexOf(e) < 0; },
  // the nearest fire engine whose outlet is within reach of the nozzle
  engine(p) {
    let b = null, bd = HOSE.take; const o = this.V2;
    for (const c of Town.cars) if (c.id === 'car_fire' && c.units) { const d = Math.hypot(this.outlet(c, o)[0] - p.x, o[2] - p.z); if (d < bd) { bd = d; b = c; } }
    for (const i of Walk.w.insts) if (i && i.it.id === 'car_fire' && Math.abs(i.x - p.x) < 40 && Math.abs(i.z - p.z) < 40) { const d = Math.hypot(this.outlet(i, o)[0] - p.x, o[2] - p.z); if (d < bd) { bd = d; b = i; } }
    return b;
  },
  // E / 🧯: the nozzle off the nearest engine, or back onto it
  take() {
    const p = Walk.p; if (this.hose) { this.hose = null; Sfx.play('ui', p); Walk.refreshActs(); return; }
    const e = this.engine(p); if (!e) return; this.hose = { c: e, o: [0, 0, 0] }; Sfx.play('ui', p); Walk.refreshActs();
    toast(tr('🧯 Брандспойт в руках: держи Shift (или 💦), чтобы лить воду туда, куда смотришь', '🧯 The hose is in your hands: hold Shift (or 💦) to pour water where you look'), 3600);
  },
  hoseTick(p) {
    const W = Walk, H = this.hose; if (!H) return;
    if (W.ride || p.fly || Build.mode !== 'look' || this.gone(H.c)) { this.hose = null; W.refreshActs(); return; }
    this.outlet(H.c, H.o); const want = this.wants();
    if (Math.hypot(H.o[0] - p.x, H.o[2] - p.z) > HOSE.len) { this.hose = null; W.refreshActs(); Sfx.play('err'); toast(tr('🚒 Рукав не достаёт дальше: брандспойт выпал из рук', '🚒 The hose reaches no further: the nozzle slipped out of your hands'), 2600); return; }
    if (!want) return;
    // from the hands towards what the crosshair is on, over the arc of the jet
    const cam = W.cam, at = this.at, d = at ? [0, -1, 0] : cam.ray(0, 0), e = at ? [at[0], at[1] + 60, at[2]] : cam.eye, h = W.w.raycast(e[0], e[1], e[2], d[0], d[1], d[2], 160, 0), t = h ? h.t : 90;
    const o = Jet.from(), T = [e[0] + d[0] * t, e[1] + d[1] * t, e[2] + d[2] * t], dx = T[0] - o[0], dz = T[2] - o[2], D = Math.hypot(dx, dz) || .01, a = this.loft(D, T[1] - o[1], JET.hose);
    Jet.hsrc = { o, d: [dx / D * Math.cos(a), Math.sin(a), dz / D * Math.cos(a)] }; Jet.press('hose');
  },
  lines(line) {
    const H = this.hose;
    if (H) {   // the hose: off the outlet down to the ground, along it to the feet and up to the hands (a red canvas hose)
      const p = Walk.p, o = H.o, f = Jet.from(), n = 8; let px = o[0], py = o[1], pz = o[2];
      for (let i = 0; i <= n; i++) {
        const k = i / n, x = o[0] + (p.x - o[0]) * k, z = o[2] + (p.z - o[2]) * k, g = Town.ground(x, z, Math.max(o[1], p.y) + 4), y = (g == null ? p.y : g) + .15;
        line(px, py, pz, x, y, z, 1); px = x; py = y; pz = z;
      }
      line(px, py, pz, f[0], f[1], f[2], 1);
    }
    for (const c of this.keep) {
      const A = c.arm, L = A && A.load; if (!L || !A.hw) continue; const S = A.S, hb = A.hw[1] - S.hook / 4;
      if (L.car) { const v = L.car, y = v.y + v.ht; for (const [a, b] of [[.35, .4], [.35, -.4], [-.35, .4], [-.35, -.4]]) { const q = Drive.world(v, v.len * a, v.wid * b); line(A.hw[0], hb, A.hw[2], q[0], y, q[1]); } }
      else if (L.at) { const y = L.at[1]; for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) line(A.hw[0], hb, A.hw[2], L.at[0] + a * L.r * .5, y, L.at[2] + b * L.r * .5); }
    }
  },
};
Walk.shiftOwn = () => !!Arm.hose;   // the hose in the hands: Shift is the water, not the crouch (Walk.keyMap)
