// ---------- the flamethrower and the water cannon: a jet of voxel bits from the nozzle (tools ☄️ and 💦, see Tool in 79_fire.js) ----------
// A held tool pours bits out of its nozzle at a steady rate: each one is a cube that flies with drag and gravity, bumps into blocks
// (one voxel lookup per bit and frame) and changes as it ages. Fire: a thin white-hot rod at the nozzle that swells into rolling yellow,
// orange and red tongues, licks along what it hits, rises as it burns out and leaves dark smoke. Water: a solid stream that breaks
// into droplets, arcs down and splashes back off whatever it hits. The reach is about two heights of a person (17 cells, 3.4 m).
// The flame also lights what is around it: one point light in the main shader (uJL/uJLC in 20_gl.js), in whole bands like the rest of
// the light of this world. What the jet reaches is what it acts on: trees and cars catch fire, fires go out under the water.
// Costs: about 200 bits at most, three faces each (those turned to the eye), one small buffer rebuilt per frame while anything flies.
const JET = {
  flame: { rate: 120, v: 36, cone: .045, drag: 1.6, g: 7, lift: 18, T: [.85, 1.25], s: [.14, 2.5] },
  water: { rate: 130, v: 42, cone: .03, drag: 1, g: 22, lift: 0, T: [1.1, 1.5], s: [.35, 1.1] },
  cannon: { rate: 150, v: 80, cone: .016, drag: .55, g: 22, lift: 0, T: [2.2, 2.8], s: [.5, 1.3] },   // the monitor at the top of the fire engine's ladder (79_arm.js): a heavy stream that carries far
  max: 700, hold: .3,   // bits at once; seconds a press keeps the jet on (a held button repeats the press every .17 s)
};
const Jet = {
  list: [], on: null, onT: 0, src: null, ext: [], acc: 0, mesh: null, buf: null, n: 0, eye: [0, 0, 0], fx: 0, wx: 0, heat: new Map(), L: new Float32Array(4), LC: new Float32Array(4),
  M: new Float32Array([1 / 16, 0, 0, 0, 0, 1 / 16, 0, 0, 0, 0, 1 / 16, 0, 0, 0, 0, 1]), light: null, hold: 0,
  reset() { this.list.length = 0; this.on = null; this.onT = 0; this.heat.clear(); this.light = null; Sfx.jet(null); },
  // the palettes: fire from white-hot to dark red (they shine by themselves), smoke, steam and water
  ids(w) {
    if (w._jet) return w._jet; const G = c => w.bid(MAT.glow, c), P = c => w.bid(MAT.plain, c);
    return w._jet = { fire: ['#fffbe8', '#fff2b0', '#ffe066', '#ffc23a', '#ff9a24', '#ff6a1a', '#e8441a', '#b8301a', '#7a2414'].map(G), smoke: ['#3e3a37', '#524d49', '#68635e', '#827d78'].map(P), steam: ['#e8eef2', '#c8d2da'].map(P), water: ['#e6f6ff', '#9ed8ff', '#5cb4f4', '#3590e0', '#2470c4'].map(P) };
  },
  // a press of the tool: the jet runs while presses keep coming
  press(k) { if (this.on !== k) { this.on = k; this.acc = 0; Sfx.jet(k, 1, true); } this.onT = JET.hold; },
  // where the jet leaves: the nozzle of the tool in the hand (79_fp.js puts it there as it draws), else beside the chest
  from() {
    const W = Walk, c = W.cam, p = W.p, f = c.f, e = c.eye;
    if (Fp.tipT && now() - Fp.tipT < 250) return Fp.tip;
    let rx = -f[2], rz = f[0]; const rl = Math.hypot(rx, rz) || 1; rx /= rl; rz /= rl;
    if (W.tpD > 0 || W.body) { const yw = p.yaw, sx = Math.sin(yw), cz = Math.cos(yw); return [p.x + sx * 1.1 + rx * .9, p.y + 5.2, p.z + cz * 1.1 + rz * .9]; }   // seen from behind: from the hands of the body
    return [e[0] + f[0] * 2.2 + rx * .9, e[1] + f[1] * 2.2 - 1.3, e[2] + f[2] * 2.2 + rz * .9];
  },
  emit(k, dt) {
    if (k === 'cannon') { const s = this.src; if (s) this.emitAt(k, s.o, s.d[0], s.d[1], s.d[2], dt, this, 0); return; }   // from the monitor, where 79_arm.js aims it
    const W = Walk, c = W.cam, f = c.f, e = c.eye, o = this.from(), far = 24 + (W.tpD || 0);
    let dx = e[0] + f[0] * far - o[0], dy = e[1] + f[1] * far - o[1], dz = e[2] + f[2] * far - o[2]; const dl = Math.hypot(dx, dy, dz) || 1; dx /= dl; dy /= dl; dz /= dl;
    this.emitAt(k, o, dx, dy, dz, dt, this, 0);
  },
  // a jet of kind k from o along the unit (dx, dy, dz); st keeps the fraction of a bit between frames; ai: a jet of somebody else (a fire
  // crew's monitor), only seen: where it lands is not the player's doing (the fire it is aimed at is put out by its own rules, 79_fire.js)
  emitAt(k, o, dx, dy, dz, dt, st, ai) {
    const J = JET[k];
    // two vectors across the jet for the cone
    let ax = -dz, az = dx; const al = Math.hypot(ax, az) || 1; ax /= al; az /= al; const bx = -dy * az, by = dz * ax - dx * az, bz = dy * ax;
    st.acc = (st.acc || 0) + J.rate * dt; const n = Math.min(Math.floor(st.acc), 12); st.acc -= n;
    for (let i = 0; i < n && this.list.length < JET.max; i++) {
      const r = Math.random, q = (r() - .5) * 2 * J.cone, s = (r() - .5) * 2 * J.cone, v = J.v * (.9 + .2 * r()), lag = r() * dt;   // spread over the frame: no gaps at a low frame rate
      const vx = (dx + ax * q + bx * s) * v, vy = (dy + by * s) * v, vz = (dz + az * q + bz * s) * v;
      this.list.push({ k: k === 'flame' ? 0 : 2, x: o[0] + vx * lag, y: o[1] + vy * lag, z: o[2] + vz * lag, vx, vy, vz, t: lag, T: J.T[0] + (J.T[1] - J.T[0]) * r(), h: r(), hit: 0, s: J.s[0], cn: k === 'cannon' ? 1 : 0, ai });
    }
  },
  update(dt) {
    const w = Walk.w; if (!w || this.hold) return;   // hold: the jet frozen (for pictures)
    if (this.on) {
      if ((this.onT -= dt) <= 0 || (this.on === 'cannon' ? !this.src : Build.mode !== this.on)) { Sfx.jet(null); this.on = null; }
      else { this.emit(this.on, dt); const me = Walk.me; if (me && !Walk.ride && !Sit.on) me.yaw = _turn(me.yaw, Walk.p.yaw, dt * 11); }   // seen from behind, the body turns to where it sprays
    }
    for (const s of this.ext) this.emitAt('cannon', s.o, s.d[0], s.d[1], s.d[2], dt, s.st, 1);   // the monitors of fire crews
    const L = this.list; this.light = null; if (!L.length) return;
    const ids = this.ids(w); let n = 0, lx = 0, ly = 0, lz = 0, lw = 0;
    for (let i = 0; i < L.length; i++) {
      const p = L[i]; p.t += dt; const u = p.t / p.T;
      if (u >= 1) {   // a tongue of fire that burnt out leaves smoke; a drop is gone
        if (p.k === 0 && p.h < .28) { p.k = 1; p.t = 0; p.T = 1.2 + p.h * 3; p.vx *= .3; p.vy = 3 + p.h * 4; p.vz *= .3; p.s = 1.2; } else continue;
      }
      const J = p.k === 2 ? p.cn ? JET.cannon : JET.water : JET.flame, dr = Math.exp(-(p.k === 1 ? 1.2 : J.drag * (p.hit ? 2.5 : 1)) * dt);
      p.vx *= dr; p.vz *= dr; p.vy *= p.k === 0 ? dr : Math.exp(-.4 * dt);
      if (p.k === 0) p.vy += (u < .25 ? -J.g : J.lift * Math.min(1, (u - .25) * 2.5)) * dt;   // the burning fuel falls a little at first, then the fire rises
      else if (p.k === 1) p.vy += 2 * dt;
      else p.vy -= J.g * dt;
      // a move axis by axis: what runs into a block stops on that axis and spreads along the face (fire licks it, water splashes)
      const X = p.x + p.vx * dt, Y = p.y + p.vy * dt, Z = p.z + p.vz * dt;
      if (this.solid(w, X, p.y, p.z)) { this.bump(p, 'vx', 'vy', 'vz'); } else p.x = X;
      if (this.solid(w, p.x, Y, p.z)) { this.bump(p, 'vy', 'vx', 'vz'); } else p.y = Y;
      if (this.solid(w, p.x, p.y, Z)) { this.bump(p, 'vz', 'vx', 'vy'); } else p.z = Z;
      if (p.k !== 1 && this.wet(w, p.x, p.y, p.z)) {   // into water: a drop is swallowed, fire turns to steam
        if (p.k === 2) { if (p.y < this.wy) this.wy = p.y; this.wx++; this.wp = p; continue; }
        p.k = 1; p.st = 1; p.t = 0; p.T = .8 + p.h; p.vy = 6; p.vx *= .2; p.vz *= .2; p.s = .9;
      }
      // the size: fire swells from a thin rod, smoke grows as it rises, the stream breaks into drops
      const v = p.t / p.T;
      if (p.k === 0) { p.s = JET.flame.s[0] + (JET.flame.s[1] - JET.flame.s[0]) * Math.min(1, Math.pow(v * 1.5, 1.3)) * (v > .8 ? 1 - (v - .8) * 2.5 : 1) * (.8 + .4 * p.h); lx += p.x; ly += p.y; lz += p.z; lw++; }
      else if (p.k === 1) p.s = ((p.st ? .9 : 1) + 1.1 * v) * (v > .7 ? 1 - (v - .7) * 2.6 : 1);   // and thins out at the end
      else { const S = p.cn ? JET.cannon.s : JET.water.s; p.s = (S[0] + (S[1] - S[0]) * Math.min(1, v * 3) * (.6 + .6 * p.h)) * (p.hit ? 1 - v * .5 : 1); }
      p.id = p.k === 0 ? ids.fire[v < .035 ? 0 : clamp(Math.floor(1 + (v + (Math.random() - .5) * .14) * 8.4 + p.h * .7 - .35), 1, 8)] : p.k === 1 ? (p.st ? ids.steam[p.h < .5 ? 0 : 1] : ids.smoke[clamp(Math.floor(p.h * 3 + v * 1.5), 0, 3)]) : ids.water[clamp(Math.floor(v * 3 + p.h * 2.2), 0, 4)];
      L[n++] = p;
    }
    L.length = n;
    // the light of the flame: in the middle of the burning bits, flickering
    if (lw > 6) { const k = Math.min(1, lw / 60) * (.85 + .3 * Math.random()); this.L[0] = lx / lw; this.L[1] = ly / lw + 1; this.L[2] = lz / lw; this.L[3] = 26; this.LC[0] = 1.9 * k; this.LC[1] = 1.05 * k; this.LC[2] = .35 * k; this.light = this.L; }
    this.act(dt, w);
  },
  wy: 1e9, wx: 0, wp: null,
  solid(w, x, y, z) { return w.solid(Math.floor(x), Math.floor(y), Math.floor(z)); },
  wet(w, x, y, z) { const id = w.get(Math.floor(x), Math.floor(y), Math.floor(z)); return id && w.pm[id] === MAT.water; },
  bump(p, a, b, c) {
    const first = !p.hit; p.hit = 1; const sp = Math.abs(p[a]), r = Math.random;
    if (p.k === 2) { p[a] = -p[a] * .25; p[b] = p[b] * .5 + (r() - .5) * sp * .5; p[c] = p[c] * .5 + (r() - .5) * sp * .5; if (a !== 'vy') p.vy = Math.max(p.vy, sp * .15 * r()); }   // a drop splashes back
    else { p[a] = 0; p[b] += (r() - .5) * sp * .8; p[c] += (r() - .5) * sp * .8; if (p.k === 0 && a === 'vy') p.vy = 0; }   // fire spreads out over the face
    if (first && !p.ai) { this.hx = p.x; this.hy = p.y; this.hz = p.z; this.hn++; }
  },
  hx: 0, hy: 0, hz: 0, hn: 0, tick: 0,
  // what the jet does where it reaches, a few times a second: the point where bits hit something lately, or the far end of the jet
  act(dt, w) {
    if ((this.tick -= dt) > 0) return; this.tick = .15;
    const L = this.list, fl = this.on === 'flame' || !this.on && L.some(p => p.k === 0);
    let x = this.hx, y = this.hy, z = this.hz;
    if (!this.hn) { let far = null; for (const p of L) if (p.k !== 1 && !p.ai && (!far || p.t > far.t)) far = p; if (!far || far.t < .3) { this.wx = 0; this.wy = 1e9; return; } x = far.x; y = far.y; z = far.z; }
    this.hn = 0;
    if (this.wx > 2 && this.wp) { const p = this.wp; if ((this.spT = (this.spT || 0) - .15) <= 0) { this.spT = .35; Splash.at(p.x, this.wy + .5, p.z, .3); } }   // the stream beats on the water
    this.wx = 0; this.wy = 1e9; this.wp = null;
    const cars = Town.cars;
    if (fl) {
      if (w.inf) Fire.tap({ x: Math.floor(x), y: Math.floor(y), z: Math.floor(z) }, 8);
      // a car under the fire heats up and catches fire in a second
      for (const c of cars) {
        if (c.burn || c.kind === 'dragon' || c.kind === 'plane' || c.kind === 'ferry' || c.kind === 'boat' || Walk.ride && (Walk.ride === c || Walk.ride.car === c)) continue;
        const r = Math.max(c.len || 8, c.wid || 4) * .5 + 2; if (Math.abs(c.x - x) > r || Math.abs(c.z - z) > r || y < c.y - 2 || y > c.y + (c.ht || 6) + 3) continue;
        const hv = (this.heat.get(c) || 0) + .15; this.heat.set(c, hv); if (hv >= 1) { this.heat.delete(c); c.dmg = Math.max(c.dmg || 0, BOOM.fire); Boom.ignite(c); Boom.tint(c); }
      }
    } else {
      let out = w.inf ? Fire.wet(x, z) : 0;
      for (const c of cars) if (c.burn && Math.hypot(c.x - x, c.z - z) < Math.max(c.len || 8, 6) * .5 + 3) { Boom.unburn(c); out++; }
      if (out) { Sfx.play('break', [x, y, z]); toast(tr('💧 Огонь потушен', '💧 The fire is out'), 2200); }
    }
  },
  // the bits: three faces each, those turned to the camera, in one buffer (positions in 1/16 of a cell around the first bit)
  draw(cam) {
    const L = this.list; if (!L.length) return; const w = Walk.w;
    if (cam === Walk.cam || !this.mesh) {
      if (!this.mesh) { this.mesh = new Mesh(); this.buf = new ArrayBuffer(JET.max * 3 * 4 * 16); this.i16 = new Int16Array(this.buf); this.u8 = new Uint8Array(this.buf); }
      const F = Crash.faces(), i16 = this.i16, u8 = this.u8, e = cam.eye, ox = Math.floor(L[0].x), oy = Math.floor(L[0].y), oz = Math.floor(L[0].z), M = this.M; M[12] = ox; M[13] = oy; M[14] = oz;
      let v = 0;
      for (const p of L) {
        const s = p.s, h = s / 2, sz = s * 16, bx = (p.x - h - ox) * 16, by = (p.y - h - oy) * 16, bz = (p.z - h - oz) * 16, id = p.id, r = w.pr[id], g = w.pg[id], b = w.pb[id], m = w.pm[id];
        for (let ax = 0; ax < 3; ax++) {
          const c = ax === 0 ? p.x : ax === 1 ? p.y : p.z, dir = ax * 2 + (e[ax] > c ? 0 : 1);
          for (let j = 0; j < 4; j++, v++) {
            const q = v * 16, s8 = v * 8, f3 = (dir * 4 + j) * 3;
            i16[s8] = bx + F[f3] * sz; i16[s8 + 1] = by + F[f3 + 1] * sz; i16[s8 + 2] = bz + F[f3 + 2] * sz; i16[s8 + 3] = 0;
            u8[q + 8] = r; u8[q + 9] = g; u8[q + 10] = b; u8[q + 11] = 255; u8[q + 12] = dir; u8[q + 13] = m; u8[q + 14] = 255; u8[q + 15] = 0;
          }
        }
      }
      this.n = v / 4; this.mesh.upload(new Uint8Array(this.buf, 0, v * 16), this.n);
    }
    gl.uniformMatrix4fv(PM.u.uModel, false, this.M); gl.uniform1f(PM.u.uLit, 1); this.mesh.draw(0, this.n);
  },
};
