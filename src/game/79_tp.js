// ---------- teleport: from a mark on the big map to that place in a moment ----------
// The picker of a mark (73_minimap_big.js) has 🌀. The map closes, the screen fades into a swirl, the player is held over the mark while
// the land there is made (the nearest columns come first, so it takes about a second), and is put down only when it is there: on the
// ground or the floor nearest to the mark where the body fits and the feet stay dry (never in a wall, a tree, a car or the water), off the
// roadway when the pavement or the verge is within reach. A mark out on the water is moved to the nearest shore before the trip, by the
// landscape function, so the land is made where the player lands.
// Only the player moves: in multiplayer the others see them vanish and appear (81_net.js snaps a jump over 60 cells). A vehicle, a seat,
// an instrument are left where they are. Never while the police are after the player or holding them, nor on a flight of the timetable.
const TP = { out: .45, min: .4, max: 15, in: .7, R: 24, shore: 640, step: 8, cols: 2 };
const Tp = {
  st: 0, t: 0, x: 0, z: 0, el: null, n: 0,
  busy() { return this.st > 0; },
  // why the player cannot go now ('' — they can)
  why() {
    if (Law.st === 1) return tr('🚨 Полиция ищет: от неё не телепортируешься', '🚨 The police are after you: no teleporting away from them');
    if (Law.st >= 2 && Law.st <= 5) return tr('🚔 Под арестом не телепортируются', '🚔 No teleporting under arrest');
    if (Plane.go || Plane.fl) return tr('✈️ Сначала долетим: двери откроются у выхода', '✈️ Finish the flight first: the doors open at the gate');
    return '';
  },
  // the trip to (x, z) in cells; false when it cannot start
  go(x, z) {
    const w = Walk.w; if (!w || !w.inf || this.st) return false;
    const no = this.why(); if (no) { Sfx.play('err'); toast(no, 2600); return false; }
    const s = this.shore(w.T, Math.round(x), Math.round(z)); if (!s) { Sfx.play('err'); return false; }
    if (s[2]) toast(tr('🌊 Там вода: высадка на ближайшем берегу', '🌊 Water there: landing on the nearest shore'), 2400);
    this.x = s[0]; this.z = s[1]; this.st = 1; this.t = 0; this.n++;
    if (typeof BigMap !== 'undefined' && BigMap.on) BigMap.close();
    Sfx.play('swish'); this.ui();
    return true;
  },
  // the ground and the water level of the landscape at a point (the generator at full detail; it leaves its numbers in T and WL)
  // [ground, water level, a road here, a roadway of a planned town here]
  lvl(T, x, z) {
    const q0 = T.q, w0 = WL; T.q = 0; const h = T.at(x, z), st = T._stl && T._stl.s, P = st && st.plan, X = Math.floor(x) - (P ? P.ox : 0), Z = Math.floor(z) - (P ? P.oz : 0);
    const m = P && X >= 0 && Z >= 0 && X < P.S && Z < P.S ? P.m[Z * P.S + X] : -1, r = [h, Math.max(T.pool, WL), !!(T.rd || T.lk), m === SM.ROAD || m === SM.LINE];
    T.q = q0; WL = w0; return r;
  },
  dry(T, x, z) { const l = this.lvl(T, x, z); return l[0] >= l[1] || l[2]; },
  // the mark itself when there is dry land within reach of the landing search, else the nearest dry point in rings around it
  // [x, z, moved] or null (open sea as far as it looks)
  shore(T, x, z) {
    for (let r = 0; r <= TP.shore; r += TP.step) {
      const n = r ? Math.max(8, Math.round(2 * Math.PI * r / TP.step)) : 1;
      for (let i = 0; i < n; i++) { const a = i / n * 2 * Math.PI, px = Math.round(x + Math.cos(a) * r), pz = Math.round(z + Math.sin(a) * r); if (this.dry(T, px, pz)) return r <= TP.R ? [x, z, 0] : [px, pz, 1]; }
    }
    return null;
  },
  // the columns around the landing are made and meshed
  ready(w) {
    const cx = Math.floor(this.x) >> 4, cz = Math.floor(this.z) >> 4, k = TP.cols;
    for (let z = cz - k; z <= cz + k; z++) for (let x = cx - k; x <= cx + k; x++) { const c = w.cols.get(ckey(x, z)); if (!c || !c.ready) return false; }
    return true;
  },
  wet(w, X, Y, Z) { const id = w.get(X, Y, Z); return id !== 0 && w.transp[id] === 2; },
  // the feet at (X, Z): the first floor going down from a little over the landscape where the body fits and nothing is wet; null — none.
  // rd: the asphalt and the markings of a road count too (the first search keeps off the roadway, where the traffic goes)
  spot(w, X, Z, rd) {
    const l = this.lvl(w.T, X + .5, Z + .5), wl = Math.ceil(l[1]), top = Math.ceil(Math.max(l[0], wl));
    for (let Y = top + 6; Y > top - 12 && Y > 0; Y--) {
      if (!w.solid(X, Y - 1, Z) || w.solid(X, Y, Z)) continue;
      if (Y < wl || this.wet(w, X, Y, Z) || this.wet(w, X, Y + 1, Z) || this.wet(w, X, Y - 1, Z)) continue;
      if (!rd) { const g = w.get(X, Y - 1, Z), B = w.B; if (l[3] || B && (g === B.asph || g === B.line)) continue; }
      if (Walk.hitTest(X + .5, Y, Z + .5)) continue;
      return Y;
    }
    return null;
  },
  // the nearest spot to the mark in rings of growing radius: off the roadway if there is one within reach, else anywhere
  find(w) { return this.ring(w, 0) || this.ring(w, 1); },
  ring(w, rd) {
    const x0 = Math.floor(this.x), z0 = Math.floor(this.z);
    for (let r = 0; r <= TP.R; r++) {
      let best = null, bd = 1e9;
      for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dz)) !== r) continue; const d = dx * dx + dz * dz; if (d >= bd) continue;
        const y = this.spot(w, x0 + dx, z0 + dz, rd); if (y != null) { best = [x0 + dx + .5, y, z0 + dz + .5]; bd = d; }
      }
      if (best) return best;
    }
    return null;
  },
  // everything that holds the player somewhere lets go: a vehicle, a seat, an instrument, the camera that follows a resident
  free() {
    if (Walk.ride) Drive.exit(true); if (Walk.ride) { Walk.ride = null; Walk.refreshActs(); }
    if (Sit.on) Sit.end(); if (Jam.on) Jam.end();
    if (Who.on || Who.ag) Who.close(); Walk.pet(false);
  },
  // over the mark until the land is there: still, in the air, out of the way of everything
  hold(p) {
    const l = this.lvl(Walk.w.T, this.x, this.z);
    p.x = this.x; p.z = this.z; p.y = Math.ceil(Math.max(l[0], l[1])) + 30; p.vy = 0; p.fly = true; p.ground = false; Walk.fvy = 0;
  },
  land(p) {
    const w = Walk.w, s = this.find(w);
    if (s) { p.x = s[0]; p.y = s[1]; p.z = s[2]; }
    else { const l = this.lvl(w.T, this.x, this.z); p.x = this.x; p.z = this.z; p.y = Drive.floor(this.x, this.z, Math.ceil(Math.max(l[0], l[1])) + 6); }   // nothing fits (a dense wood, a town block): the stuck push of the walk finds the way out
    p.vy = 0; p.fly = false; p.ground = true; p.air = 0; p.duck = 0; Walk.fvy = 0; Walk.eyeY = p.y + EYE; Walk.tpL = null;
    Minimap.lx = NaN; Sfx.play('ok'); Save.touch();
  },
  // every frame (Walk.update), after everything else moved the player
  tick(dt, p) {
    if (!this.st) return;
    const w = Walk.w; if (!w || !w.inf) { this.st = 0; this.ui(); return; }
    this.t += dt;
    if (this.st === 1) { if (this.t >= TP.out) { this.free(); this.st = 2; this.t = 0; this.hold(p); } }
    else if (this.st === 2) { this.hold(p); if (this.t >= TP.max || this.t >= TP.min && this.ready(w)) { this.land(p); this.st = 3; this.t = 0; } }
    else if (this.st === 3 && this.t >= TP.in) this.st = 0;
    this.ui();
  },
  reset() { this.st = 0; this.t = 0; this.ui(); },
  // the swirl over the screen: on while leaving and while the land is made, fading as the player appears
  ui() {
    const hud = Walk.hud; if (!hud) return;
    let e = this.el; if (!e || !e.isConnected) { e = this.el = el('<div id="tpf"><i>🌀</i></div>'); hud.appendChild(e); }
    const on = this.st === 1 || this.st === 2; if (e._on !== on) { e._on = on; e.classList.toggle('on', on); }
  },
};
