// ---------- the player's own body and hands, seen through its eyes ----------
// In the first person view the character from the editor (79_me.js) is drawn without its head, right under the camera: looking
// down the player sees the chest, the arms and the legs walking. The people of this world have big heads, and the camera stands
// at the height of a grown-up's eyes (EYE), far above their shoulders, so the body is drawn larger by as much as it takes for
// its eyes to be where the camera is: the feet stay on the ground and the proportions are those of a body seen from above.
// On a seat or in a vehicle the body takes its real size and place (the camera sits where its head is).
// The arms are the two swinging parts of that model, aimed by this file instead of partState: a hanging arm starts at the
// shoulder; a raised one (a tool in the hand, carrying, climbing, swimming…) is placed by where its hand should be on the
// screen, so it looks the same on a tall phone and on a wide monitor, and it is drawn over the world (a near slice of the
// depth range), never through a wall the player stands against. Tools are a few voxels each, drawn in the hand.
// Costs: one small model (a body without a head), five tiny tools, about six draw calls a frame.
const FP_TOOLS = {
  // [size, slots, drawing, the point held in the fist, tilt away from the player, turn around the handle]
  del: [[9, 13, 1], [['', '#8a5a34', 'wood'], ['', '#b4bcc8', 'metal']], m => { m.box(4, 0, 0, 1, 12, 1, 0); m.box(1, 11, 0, 7, 1, 1, 1); m.box(3, 12, 0, 3, 1, 1, 1, 5); m.set(0, 10, 0, 1, 3); m.set(8, 10, 0, 1, 3); }, [4.5, 2.5, .5], .35, 1.05],
  paint: [[3, 10, 1], [['', '#8a5a34', 'wood'], ['', '#b4bcc8', 'metal'], ['', '#e8604c', 'fabric']], m => { m.box(1, 0, 0, 1, 6, 1, 0); m.box(0, 6, 0, 3, 1, 1, 1); m.box(0, 7, 0, 3, 3, 1, 2); m.set(1, 9, 0, 2, 6); }, [1.5, 2, .5], .5, .9],
  add: [[3, 3, 3], [['', '#e8e2d5', 'plain']], m => m.box(0, 0, 0, 3, 3, 3, 0), [1.5, -.6, 1.5], -.25, .5],
  boom: [[3, 7, 1], [['', '#c8281e', 'plain'], ['', '#e8d8a8', 'plain'], ['', '#2a2a30', 'metal']], m => { m.box(0, 0, 0, 3, 6, 1, 0); m.box(0, 2, 0, 3, 1, 1, 1); m.box(1, 6, 0, 1, 1, 1, 2); }, [1.5, 2, .5], .2, .9],
  // the flamethrower and the water cannon lie along the forearm (model z points ahead); the 7th entry is the nozzle, where the jet leaves (79_jet.js)
  flame: [[3, 5, 11], [['', '#2a2a30', 'plain'], ['', '#b4bcc8', 'metal'], ['', '#c8281e', 'plain'], ['', '#feae34', 'flame']], m => { m.box(1, 0, 2, 1, 3, 1, 0); m.box(0, 2, 0, 3, 3, 5, 2); m.box(1, 3, 5, 1, 1, 5, 1); m.box(0, 2, 9, 3, 3, 1, 1); m.box(1, 3, 10, 1, 1, 1, 0); m.set(1, 1, 9, 3); }, [1.5, 1.5, 2.5], 0, .15, [1.5, 3.5, 11.3]],
  water: [[3, 5, 10], [['', '#2a2a30', 'plain'], ['', '#d8b040', 'metal'], ['', '#d03a2a', 'plain'], ['', '#3c4a5a', 'fabric']], m => { m.box(1, 0, 2, 1, 3, 1, 0); m.box(0, 2, 0, 3, 3, 6, 2); m.box(0, 2, 6, 3, 3, 1, 1); m.box(1, 3, 7, 1, 1, 3, 1); m.box(1, 2, 0, 1, 1, 1, 3); }, [1.5, 1.5, 2.5], 0, .15, [1.5, 3.5, 10.3]],
  fire: [[2, 6, 1], [['', '#d8443c', 'plain'], ['', '#b4bcc8', 'metal'], ['', '#feae34', 'flame']], m => { m.box(0, 0, 0, 2, 3, 1, 0); m.box(0, 3, 0, 1, 1, 1, 1); m.box(1, 3, 0, 1, 2, 1, 2); m.set(1, 5, 0, 2, 6); }, [1, 1, .5], .2, .9],
};
const Fp = {
  K: { tx: .3, txp: .56, ty: -.56, tz: 3.4, ts: .75, ox: -.25, oy: .8, roll: 1.2 }, it: null, inst: null, stale: true, tl: {}, arm: [null, null], sw: 0, rt: 0, T: 0, L: null, sp: 0, on: true,
  M: new Float32Array(16), MA: new Float32Array(16), MT: new Float32Array(16), tip: [0, 0, 0], tipT: 0,
  // the body without a head, in the colours of the look
  model() {
    if (this.inst && !this.stale) return this.inst;
    this.stale = false;
    this.it = Ppl.bake(Object.assign({}, Me.look(), { fp: 1 }), this.it);
    const i = this.inst = makeInst(this.it, 0, 0, 0, 0, Me.slots()); i.hip = this.it.hip; i.legs = 0; i.arms = 0;
    return i;
  },
  // is a tool in the hand now (the first person view shows it in the fist, the body seen from outside holds it: arms pose 22)?
  holds() { const W = Walk, p = W.p; return W.fov >= 80 && !p.hung && !Jam.on && !(W.wet && !p.fly) && !W.ride && !Sit.on && !!this.tool(Build.mode); },
  // the tool as a thing of the world in the fist of the body me, for whoever sees the body from outside (Town.draw): in the hand that
  // leads (Side.fist: where the arm, as it is posed now, has its fist), the grip of the tool there; null: nothing is held
  held(me) {
    if (!me || me.inst.arms !== 22) return null; const t = this.tool(Build.mode); if (!t) return null;
    const it = t.inst.it, s = it.model.size, vs = it.model.vs || .25, o = t.body || (t.body = { it, inst: t.inst, x: 0, y: 0, z: 0, yaw: 0, tilt: 0, gait: 0, ph: 0, rad: Math.max(s[0], s[2]) * vs / 2, ht: s[1] * vs, tool: 1 });
    const F = Side.fist(me, 1, this._hf || (this._hf = [0, 0, 0])); if (!F) return null;
    const cs = Math.cos(me.yaw), sn = Math.sin(me.yaw), dx = (s[0] / 2 - t.g[0]) * vs, dz = (s[2] / 2 - t.g[2]) * vs;
    o.x = F[0] + cs * dx + sn * dz; o.z = F[2] - sn * dx + cs * dz; o.y = F[1] - t.g[1] * vs; o.yaw = me.yaw; o.tilt = .5 * (me.inst.sw || 0);
    return o;
  },
  // a tool is drawn the first time it is taken into the hand
  tool(k) {
    if (k === 'art') return Art.fpTool();   // a thing of the world in the hand (79_art.js): its own model, grip and nozzle
    const d = FP_TOOLS[k]; if (!d) return null;
    let t = this.tl[k];
    if (!t) {
      const it = { i: -1, id: 'npc', name: '', cat: 'town', top: 'town', cul: '', emoji: '', def: null, state: 2, meta: null, model: null, thumb: null };
      const b = bakeItem({ id: 'npc_short', meta: { name: 'Сосед', cat: 'town', emoji: '🧍', size: d[0], slots: d[1] }, fn: d[2] });
      decodeItem(it, b.meta, b.chunks); it.model.own();
      t = this.tl[k] = { inst: makeInst(it, 0, 0, 0, 0), g: d[3], tau: d[4], phi: d[5], tip: d[6], key: '' };
    }
    // the block and the brush show the colour (and the block its material) that is chosen now
    const bl = Build.blk, i = k === 'add' ? 0 : k === 'paint' ? 2 : -1;
    if (i >= 0) { const key = bl.c + bl.m; if (t.key !== key) { t.key = key; t.inst.slots[i] = [bl.c, k === 'add' ? bl.m : MAT.fabric]; instColors(t.inst); } }
    return t;
  },
  // a tap: the free hand reaches out, a tool swings
  act() { if (Build.mode === 'look' || Build.mode === 'place') this.rt = .42; else if (Build.mode === 'flame' || Build.mode === 'water' || Build.mode === 'art' && Art.A(Art.hand) && Art.A(Art.hand).m !== 'dig') return; else if (this.sw <= 0 || this.sw > .12) this.sw = 1e-4; },
  // where a hand should be: [how much the arm is raised 0..1, across the screen −1..1, up the screen −1..1, how far from the eye]
  goal(side, g, ph, qs, tool, out) {
    const W = Walk, p = W.p, t = this.T, mode = Build.mode, mine = side === (W.lh ? -1 : 1), sn = Math.sin(ph + (side > 0 ? 0 : Math.PI));
    let w = 0, x = .78, y = -1.1, z = 2.6;
    if (W.fov < 80 || Art.view) w = 0;   // binoculars, a spyglass held to the eye: the hands are down
    else if (p.hung) { w = 1; x = .66; y = -.2 + .1 * Math.sin(t * 3 + side); z = 2.6; }   // hanging on a hold
    else if (W.ride && qs > .5) { w = 1; x = .34; y = -.8; z = 2.2; }   // at the wheel, on the reins
    else if (Jam.on) { w = 1; x = .34; y = -.74 + .09 * Math.sin(t * 13 + side * 2); z = 2.7; }   // playing an instrument
    else if (W.wet && !p.fly) { const c = t * 2.4, o = .5 - .5 * Math.cos(c); w = 1; x = .16 + .62 * o; y = -.5 - .12 * Math.sin(c); z = 2.9; }   // swimming: a breast stroke
    else if (p.fly && this.sp > 20) { w = 1; x = .3; y = -.42; z = 3.1; }   // flying fast: arms out front
    else if (mode === 'place') { w = 1; x = .5; y = -.74 + .03 * sn * g; z = 2.9; }   // carrying a thing with both hands
    else if (!mine && Leash.ah && !qs) { const A = Leash.ah, sx = clamp(-.5 + .5 * Math.sin(A[0]), -.88, .3); w = 1; x = sx * side; y = -.86 + .1 * A[1] + .025 * sn * g; z = 2.7 - .25 * A[1]; }   // the leash in the other hand, towards the pet ahead (79_leash.js)
    else if (mine && tool) { const K = this.K; w = 1; const tall = innerHeight > innerWidth; x = tall ? K.txp : K.tx; y = K.ty + .035 * sn * g; z = K.tz * (tall ? 1.25 : 1); }   // (a tall screen is narrow: the hand stays further away)   // a tool in the hand
    else if (mine && this.rt > 0) { const e = Math.sin(Math.PI * Math.min(1, this.rt / .42)); w = Math.min(1, e * 1.6); x = .3; y = -.34; z = 3.2; }   // reaching for what was tapped
    else if (!qs) { const r = W.runK; w = .9 * Math.min(1, g); x -= .2 * r; y = -1.18 + (.27 + .3 * r) * Math.max(0, sn); z -= .3 * r; }   // walking: the hands swing up into the edge of the view in turn; running, the fists pump higher and nearer the middle
    if (mine && tool && this.sw > 0) { const e = Math.sin(Math.PI * this.sw); x -= .1 * e; y -= .3 * e; z += .4 * e; }
    out[0] = w; out[1] = x * side; out[2] = y; out[3] = z;
  },
  // M = a frame (three unit vectors, scaled by k) that carries the model point P to the world point O
  frame(M, O, X, Y, Z, k, P) {
    M[0] = X[0] * k; M[1] = X[1] * k; M[2] = X[2] * k; M[3] = 0; M[4] = Y[0] * k; M[5] = Y[1] * k; M[6] = Y[2] * k; M[7] = 0; M[8] = Z[0] * k; M[9] = Z[1] * k; M[10] = Z[2] * k; M[11] = 0;
    M[12] = O[0] - (M[0] * P[0] + M[4] * P[1] + M[8] * P[2]); M[13] = O[1] - (M[1] * P[0] + M[5] * P[1] + M[9] * P[2]); M[14] = O[2] - (M[2] * P[0] + M[6] * P[1] + M[10] * P[2]); M[15] = 1;
  },
  draw(cam) {
    const W = Walk, p = W.p, me = W.me, tn = now() / 1000, dt = clamp(tn - this.T, 0, .1); this.T = tn;
    // how fast the player moves (flying)
    { const L = this.L || (this.L = [p.x, p.y, p.z]), v = dt > 0 ? Math.hypot(p.x - L[0], p.y - L[1], p.z - L[2]) / dt : 0; L[0] = p.x; L[1] = p.y; L[2] = p.z; if (v < 400) this.sp += (v - this.sp) * Math.min(1, dt * 6); }
    if (this.sw > 0 && (this.sw += dt / .26) >= 1) this.sw = 0;
    if (this.rt > 0) this.rt -= dt;
    if (!this.on || !me || VR.two || Game.state !== 'walk' || W.body || W.tpD > 0 || Me.on || Who.on) { this.arm[0] = this.arm[1] = null; return; }
    const inst = this.model(), mdl = inst.it.model, u = PM.u, q = Me.look(), b = PPL.build[q.b] || PPL.build[2];
    const eyeV = b.leg + b.body + Math.round(b.head * .42) + 1, s0 = EYE * 4 / eyeV, v = W.ride, st = v && v.veh ? v.veh.st : null;
    const sm = x => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
    const qs = v ? sm((Drive.sit - .75) / .25) : Sit.on ? sm((Sit.k - .6) / .4) : 0, s = s0 + (1 - s0) * qs, k = s / 4;
    const f = cam.f, e = cam.eye; let rx = -f[2], rz = f[0]; const rl = Math.hypot(rx, rz) || 1; rx /= rl; rz /= rl;
    const R = [rx, 0, rz], U = [-rz * f[1], rz * f[0] - rx * f[2], rx * f[1]];
    // the body: under the eyes and a little behind them, further back when the player looks straight down (the neck bends, the chest
    // leaves the middle of the view); on a seat, where the seat is
    let yaw = qs ? p.yaw + _wrap((v ? v.yaw : me.yaw) - p.yaw) * qs : p.yaw, cy = Math.cos(yaw), sy = Math.sin(yaw);
    const back = k * 3 + Math.max(0, -f[1] - .5) * 1.3, O = [p.x - sy * back, W.eyeY - s0 * eyeV / 4, p.z - cy * back];
    if (qs) { const sx = v ? p.x : me.x, sz = v ? p.z : me.z, sY = v ? (st != null ? v.y + (v.jy || 0) + st / 4 : p.y + EYE - (inst.hip + 18) / 4) : me.y; O[0] += (sx - O[0]) * qs; O[1] += (sY - O[1]) * qs; O[2] += (sz - O[2]) * qs; }
    // flying, the body lies along the flight path (Walk.meTick): it hangs from the eyes and trails behind them
    const ft = qs || !me.ft ? 0 : me.ft, tl = qs && !v ? (me.tilt || 0) * qs : ft, tc = Math.cos(tl), ts = Math.sin(tl);
    if (ft) { const fy = me.yaw, fs = Math.sin(fy), fc = Math.cos(fy), hh = s0 * eyeV / 4; yaw = fy; sy = fs; cy = fc; O[0] = p.x - fs * (back * tc + hh * ts); O[1] = W.eyeY - hh * tc + back * ts; O[2] = p.z - fc * (back * tc + hh * ts); }
    const X = [cy, 0, -sy], Y = [sy * ts, tc, cy * ts], Z = [sy * tc, -ts, cy * tc], cx = mdl.size[0] / 2, zc = b.bz != null ? b.bz + 2.5 : 1 + Math.floor((b.hd - 5) / 2) + 2.5;
    this.frame(this.M, O, X, Y, Z, k, [cx, 0, zc]);
    inst.M.set(this.M); inst.sdh = Side.mine() & 1; inst.sdf = Side.mine() >> 1; inst.gait = v ? 0 : me.gait || 0; inst.legs = v ? (qs > .5 && st == null ? 1 : 0) : me.inst.legs || 0;
    const t0 = Anim.t; Anim.t = t0 + me.ph;
    // (before the legs: the feet go to the pedals, the stirrups, the pegs by the same hold, 63_legs.js)
    inst.gs = 2.2; if (v && qs > 0 && !Law.cuff) Grip.hold(inst, v, W.seat, t0, qs); else inst.gw = inst.fw = null;   // (gs: the eyes stay where they are, a short body's arms reach further)
    gl.uniform3fv(u.uSlotCol, inst.cols); gl.uniform1fv(u.uSlotMat, inst.mats); gl.uniform1f(u.uLit, 1);
    const arms = [];
    for (const pt of mdl.parts) {
      if (!pt.no) continue;
      if (pt.a && pt.a.walk && pt.a.p[1] > inst.hip) { arms.push(pt); continue; }
      if (!pt.a) boneSet(u, pt.b || 0, this.M); else { if (partState(pt.a, inst) < 0) continue; boneSet(u, pt.b || 0, _PM); }   // each part by itself, on its bone (62_items.js partGroups)
      mdl.mesh.draw(pt.q0, pt.no);
    }
    // the arms and what they hold: over the world
    const g = Math.min(1.2, inst.gait), ph = TAU * Anim.t / .55, mode = Build.mode, tool = W.fov >= 80 && !p.hung && !Jam.on && !(W.wet && !p.fly) && !(v && qs > .5) ? this.tool(mode) : null;
    const tv = Math.min(1, Math.tan(cam.fov / 2)), th = Math.min(1.25, Math.tan(cam.fov / 2) * cam.aspect), down = Math.max(sm((-f[1] - .35) / .55) * Math.max(0, Math.cos(ft)), qs * .85), G = this.G || (this.G = [0, 0, 0, 0]);
    gl.depthRange(0, .08);
    // at the wheel, on the bars or the reins the hands hold where the vehicle says (63_grip.js), by the arm rule every driver uses
    for (const pt of arms) {
      if (Law.cuff) break;   // handcuffed: the hands are behind the back, out of sight (79_law.js)
      if (inst.gw) { if (partState(pt.a, inst) >= 0) { boneSet(u, pt.b || 0, _PM); mdl.mesh.draw(pt.q0, pt.no); } continue; }
      const a = pt.a, side = a.p[0] < cx ? 1 : -1, ai = side > 0 ? 0 : 1; this.goal(side, g, ph, qs, tool, G);
      let c = this.arm[ai]; if (!c) c = this.arm[ai] = [G[0], G[1], G[2], G[3]]; else { const kk = Math.min(1, dt * 11); for (let i = 0; i < 4; i++) c[i] += (G[i] - c[i]) * kk; }
      const w = c[0], len = (b.body - 1.5) * k, hz = c[3] * (.55 + .45 * s / s0);   // (a body of its real size has shorter arms: the hands stay nearer)
      // the real shoulder; the hanging arm swings with the steps (on a seat the hands lie on the knees)
      const dx = (a.p[0] - cx) * k, dy = a.p[1] * k, dz = (a.p[2] - zc) * k, Sr = [O[0] + X[0] * dx + Y[0] * dy + Z[0] * dz, O[1] + X[1] * dx + Y[1] * dy + Z[1] * dz, O[2] + X[2] * dx + Y[2] * dy + Z[2] * dz];
      const an = qs * .75 + .5 * g * Math.sin(ph + (side > 0 ? 0 : Math.PI)) * (1 - qs), ca = Math.cos(an), sa = Math.sin(an), D = [-Y[0] * ca + Z[0] * sa, -Y[1] * ca + Z[1] * sa, -Y[2] * ca + Z[2] * sa];
      let S = Sr;
      if (w > .002) {
        // the hand on the screen; the raised arm comes to it from below, from outside and from behind the eye. Looking down, where
        // the shoulders are in view, it starts at the real shoulder
        const hx = c[1] * th * hz, hy = c[2] * tv * hz, H = [e[0] + f[0] * hz + R[0] * hx + U[0] * hy, e[1] + f[1] * hz + U[1] * hy, e[2] + f[2] * hz + R[2] * hx + U[2] * hy];
        const ox = this.K.ox * side, oy = this.K.oy, ol = Math.hypot(ox, oy, 1), vx = ox / ol * len, vy = oy / ol * len, vz = len / ol;
        const Sv = [H[0] - (R[0] * vx + U[0] * vy + f[0] * vz), H[1] - (U[1] * vy + f[1] * vz), H[2] - (R[2] * vx + U[2] * vy + f[2] * vz)];
        const Sm = [Sv[0] + (Sr[0] - Sv[0]) * down, Sv[1] + (Sr[1] - Sv[1]) * down, Sv[2] + (Sr[2] - Sv[2]) * down];
        let ux = H[0] - Sm[0], uy = H[1] - Sm[1], uz = H[2] - Sm[2]; const ul = Math.hypot(ux, uy, uz) || 1; ux /= ul; uy /= ul; uz /= ul;
        S = [Sr[0] + (Sm[0] - Sr[0]) * w, Sr[1] + (Sm[1] - Sr[1]) * w, Sr[2] + (Sm[2] - Sr[2]) * w];
        D[0] += (ux - D[0]) * w; D[1] += (uy - D[1]) * w; D[2] += (uz - D[2]) * w; const dl = Math.hypot(D[0], D[1], D[2]); if (dl > .05) { D[0] /= dl; D[1] /= dl; D[2] /= dl; } else { D[0] = -Y[0]; D[1] = -Y[1]; D[2] = -Y[2]; }
      }
      // the frame of the arm: the body's frame turned the shortest way from "down" to where the arm points
      const co = -(Y[0] * D[0] + Y[1] * D[1] + Y[2] * D[2]); let ax = -(Y[1] * D[2] - Y[2] * D[1]), ay = -(Y[2] * D[0] - Y[0] * D[2]), az = -(Y[0] * D[1] - Y[1] * D[0]); const si = Math.hypot(ax, ay, az);
      if (si < 1e-5) { ax = X[0]; ay = X[1]; az = X[2]; } else { ax /= si; ay /= si; az /= si; }
      const rot = V => { const d = ax * V[0] + ay * V[1] + az * V[2], c1 = si < 1e-5 ? (co > 0 ? 1 : -1) : co, s1 = si < 1e-5 ? 0 : si; return [V[0] * c1 + (ay * V[2] - az * V[1]) * s1 + ax * d * (1 - c1), V[1] * c1 + (az * V[0] - ax * V[2]) * s1 + ay * d * (1 - c1), V[2] * c1 + (ax * V[1] - ay * V[0]) * s1 + az * d * (1 - c1)]; };
      const Xa = rot(X), Ya = rot(Y), Za = rot(Z);
      // a raised hand is a fist with the thumb up: the arm rolls around itself, its narrow side to the eye
      const ro = this.K.roll * w * side, cr = Math.cos(ro), sr = Math.sin(ro), Xr = [Xa[0] * cr + Za[0] * sr, Xa[1] * cr + Za[1] * sr, Xa[2] * cr + Za[2] * sr], Zr = [Za[0] * cr - Xa[0] * sr, Za[1] * cr - Xa[1] * sr, Za[2] * cr - Xa[2] * sr];
      this.frame(this.MA, S, Xr, Ya, Zr, k, a.p);
      gl.uniform3fv(u.uSlotCol, inst.cols); gl.uniform1fv(u.uSlotMat, inst.mats); boneSet(u, pt.b || 0, this.MA); mdl.mesh.draw(pt.q0, pt.no);
      if (Leash.ah && side !== (W.lh ? -1 : 1) && w > .5) { const hl = (b.body - 2) * k, L = this.lh || (this.lh = [0, 0, 0]); L[0] = S[0] - Ya[0] * hl; L[1] = S[1] - Ya[1] * hl; L[2] = S[2] - Ya[2] * hl; this.lhT = now(); }   // the fist with the leash: the rope starts there
      // the tool in the fist: its handle stands across the arm, tilted away, and turns a little towards the eye; a swing tips it forward
      if (tool && side === (W.lh ? -1 : 1) && w > .4) {
        const hl = (b.body - 2) * k, Hd = [S[0] - Ya[0] * hl, S[1] - Ya[1] * hl, S[2] - Ya[2] * hl], sw = this.sw > 0 ? Math.sin(Math.PI * this.sw) : 0;
        const th2 = Math.PI / 2 + tool.tau + sw * (mode === 'add' ? .5 : 1.1), c2 = Math.cos(th2), s2 = Math.sin(th2), phi = tool.phi * side, c3 = Math.cos(phi), s3 = Math.sin(phi);
        const ax3 = (x, y, z) => { const x1 = c3 * x + s3 * z, z1 = -s3 * x + c3 * z, y2 = c2 * y - s2 * z1, z2 = s2 * y + c2 * z1; return [Xa[0] * x1 + Ya[0] * y2 + Za[0] * z2, Xa[1] * x1 + Ya[1] * y2 + Za[1] * z2, Xa[2] * x1 + Ya[2] * y2 + Za[2] * z2]; };
        this.frame(this.MT, Hd, ax3(1, 0, 0), ax3(0, 1, 0), ax3(0, 0, 1), k * this.K.ts * (tool.sc || 1), tool.g);
        if (tool.tip) { const T = tool.tip, M = this.MT, P = this.tip; for (let i = 0; i < 3; i++) P[i] = M[i] * T[0] + M[4 + i] * T[1] + M[8 + i] * T[2] + M[12 + i]; this.tipT = now(); }   // the nozzle in the world: the jet starts there
        const ti = tool.inst, tm = ti.it.model; gl.uniform3fv(u.uSlotCol, ti.cols); gl.uniform1fv(u.uSlotMat, ti.mats); gl.uniformMatrix4fv(u.uModel, false, this.MT);
        for (const tp of tm.parts) if (tp.no) { boneSet(u, tp.b || 0, this.MT); tm.mesh.draw(tp.q0, tp.no); }   // still, every part on the hand's matrix
      }
    }
    gl.depthRange(0, 1); Anim.t = t0;
  },
};
