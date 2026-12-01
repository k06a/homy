// ---------- dynamite: put it down, run, ten seconds later it goes off ----------
// A charge is one small record: the cell it stands in, its power (1…8) and the seconds left on the fuse. It beeps, and the gap between the
// beeps shrinks with the time left, so the ear knows how long there is without looking. When the time is out, the blocks inside a ball
// around it leave the world (hard materials shrink the ball a little, a hash makes its edge ragged), whatever lost its footing comes down
// too (the gravity kernel of 77_fall.js through Crash.note / Crash.flush), some of the blocks fly out and land around as ordinary rubble (Crash.spot, the flying cubes of 78_crash.js) and the
// rest is dust. The whole blast with everything that fell after it is one command of the history: one undo step puts it all back.
// Nothing is random in what the blast does to the world: it follows from the place, the power and the world as it is at that moment.
// Playing together: the charge itself travels as one message ('dy': place, power, time left) and every device shows it, counts it down
// and plays the blast; only the device of whoever put it changes the blocks, and those travel like any other edit (81_net.js).
const BOOM = { fuse: 10, live: 8, gap: .45, R: n => 2 + n * 2 };   // seconds, charges at once, seconds between two placements, cells
const Boom = {
  list: [], q: [], pow: clamp(store.get('pow', 3) | 0, 1, 8), last: 0, sh: 0, off: 0, el: null,
  reset() { this.list.length = 0; this.q.length = 0; this.sh = 0; },
  // the blocks that fly unseen: each lands when its time is out (or all at once before the world is written)
  land(p) { const r = p.rec, w = Walk.w; if (!p.cmd.on || !w) return; if (w.get(r[0], r[1], r[2])) { const to = Crash.rest(w, r[0], r[1] + 1, r[2], 3, 7); if (!to) { r[4] = 0; return; } r[0] = to[0]; r[1] = to[1]; r[2] = to[2]; } Net.cr = 1; w.set(r[0], r[1], r[2], p.id); },
  settle() { for (const p of this.q) this.land(p); this.q.length = 0; },
  setPow(n) { n = clamp(n | 0, 1, 8); if (n === this.pow) return; this.pow = n; store.set('pow', n); Walk.refreshSub(); },
  // the free cell a charge would stand in for this hit of the crosshair
  cell(hit) { const w = Walk.w; if (!hit || hit.x == null || hit.winst) return null; const x = hit.x + (hit.nx || 0), y = hit.y + (hit.ny || 0), z = hit.z + (hit.nz || 0); return w.inb(x, y, z) && !w.get(x, y, z) ? [x, y, z] : null; },
  // the tool: a charge at the crosshair
  put(hit) {
    const c = this.cell(hit), t = now(); if (!c || t - this.last < BOOM.gap * 1000) return;
    if (this.list.some(d => d.x === c[0] && d.y === c[1] && d.z === c[2])) return;
    if (this.list.filter(d => d.own).length >= BOOM.live) return toast(tr('🧨 Слишком много зарядов сразу', '🧨 Too many charges at once'), 1600);
    this.last = t; const d = this.add(c[0], c[1], c[2], this.pow, BOOM.fuse, true); Sfx.play('place', [c[0] + .5, c[1] + .5, c[2] + .5]); Net.boom(d);
    if (!this.told) { this.told = 1; toast(tr('🧨 Динамит поставлен: 10 секунд, бегите!', '🧨 The dynamite is set: 10 seconds, run!'), 2600); }
  },
  add(x, y, z, n, t, own) {
    const d = { x: x | 0, y: y | 0, z: z | 0, n: clamp(n | 0, 1, 8), t: clamp(+t || 0, .05, BOOM.fuse), own: !!own, nb: 0, lit: 0, lamp: null }; d.nb = d.t - .3;
    this.list.push(d); this.body(d); return d;
  },
  // the charge is drawn with the flying cubes (they simply do not fly): three red sticks, a timer box and its lamp
  body(d) {
    const w = Walk.w, red = w.bid(MAT.plain, '#c8281e'), dark = w.bid(MAT.metal, '#2a2a30'), band = w.bid(MAT.plain, '#e8d8a8');
    const P = (x, y, z, id, s) => { const p = { x0: d.x + x, y0: d.y + y - .5, z0: d.z + z, vx: 0, vy: 0, vz: 0, t: 0, T: 1e9, id, cmd: null, s, s0: s, g: 0, dy: d }; Crash.list.push(p); return p; };
    for (let i = -1; i <= 1; i++) for (let k = 0; k < 3; k++) P(i * .3, .15 + k * .3, -.08, k === 1 ? band : red, .3);
    P(0, .45, .2, dark, .34); d.lamp = P(0, .74, .2, dark, .2); Crash.dirty = true;
  },
  unbody(d) { Crash.list = Crash.list.filter(p => p.dy !== d); Crash.dirty = true; },
  ear(d) { const p = Walk.p; return clamp(1.15 - Math.hypot(d.x - p.x, d.y - p.y, d.z - p.z) / 220, 0, 1); },
  update(dt) {
    // the picture shakes after a blast: an offset of the look that is taken back the next frame
    if (this.off) { Walk.p.pitch -= this.off; this.off = 0; }
    if (this.sh > 0) { this.sh -= dt * 2.2; if (this.sh > 0 && !VR.two) { this.off = (Math.random() - .5) * .05 * this.sh; Walk.p.pitch += this.off; } }
    if (this.q.length && !Crash.hold) { let k = 0; const Q = this.q; for (const p of Q) { p.t -= dt; if (p.t <= 0) this.land(p); else Q[k++] = p; } Q.length = k; }
    const L = this.list; if (!L.length || Crash.hold) return;
    for (let i = L.length - 1; i >= 0; i--) {
      const d = L[i]; d.t -= dt;
      if (d.lit > 0 && (d.lit -= dt) <= 0) this.lamp(d, false);
      if (d.t <= d.nb && d.t > 0) { d.nb = d.t - Math.max(.07, d.t * .12); Sfx.beep(d.t < 1.2, [d.x + .5, d.y + .5, d.z + .5]); this.lamp(d, true); d.lit = Math.min(.09, Math.max(.035, d.t * .05)); }
      if (d.t <= 0) { L.splice(i, 1); this.unbody(d); try { this.blast(d); } catch (e) { console.error('boom', e); } i = Math.min(i, L.length); }
    }
  },
  lamp(d, on) { const w = Walk.w; if (d.lamp) { d.lamp.id = on ? w.bid(MAT.glow, '#ff3020') : w.bid(MAT.metal, '#2a2a30'); d.lamp.s = d.lamp.s0 = on ? .3 : .2; Crash.dirty = true; } },
  blast(d) {
    const w = Walk.w, R = BOOM.R(d.n), cx = d.x + .5, cy = d.y + .5, cz = d.z + .5;
    this.fx(d, R);
    for (const o of this.list) if (Math.hypot(o.x - d.x, o.y - d.y, o.z - d.z) < R * 1.4) o.t = Math.min(o.t, .1 + .25 * hash2(o.x + o.y * 57, o.z, 3));   // the charges near it go off after it
    if (!d.own || Net.ro || Law.ro() || !w) return;
    const cells = [], sd = (d.x * 73 + d.z * 31 + d.y * 7) | 0, E = Math.ceil(R * 1.1);
    for (let y = d.y - E; y <= d.y + E; y++) for (let z = d.z - E; z <= d.z + E; z++) for (let x = d.x - E; x <= d.x + E; x++) {
      const dx = x + .5 - cx, dy = y + .5 - cy, dz = z + .5 - cz, r2 = dx * dx + dy * dy + dz * dz; if (r2 > R * R * 1.21) continue;
      const id = w.get(x, y, z); if (!id || w.transp[id] === 2 || !w.inb(x, y, z)) continue;
      // soft things give way a little further out, stone and concrete a little nearer; the edge is ragged
      if (Math.sqrt(r2) / R + (hash2(x + y * 57, z, sd) - .5) * .16 + ((CRASH_S[w.pm[id]] || 1.2) - 1.5) * .06 > 1) continue;
      cells.push(x, y, z, id);
    }
    if (!cells.length) return;
    Law.harm(cells, 4, 'boom');   // somebody else's house: the police (79_law.js)
    Net.cr = 1; const n0 = cells.length, nobody = { units: [] };
    const cmd = Crash.cmd(); cmd.e = '🧨'; Crash.cur = null;
    // gravity (77_fall.js): the kernel takes a picture of the world before the blast and says a moment later what has lost its support;
    // what falls is added to this same command (Crash.collapse), so one undo step still brings everything back
    if (Crash.bat) Crash.flush();
    Crash.note(cells, cmd, nobody, cx, cz, 0, 0);
    for (let i = 0; i < n0; i += 4) w.set(cells[i], cells[i + 1], cells[i + 2], 0);
    // Nothing is lost: every block is thrown out of the crater along its own arc and lands as a block around it. The push falls off
    // from the centre to the edge of the ball, light and fine things (leaves, glass, cloth) fly farther, stone and brick stay nearer; a
    // block that comes down on others rolls off them (Crash.rest), so the near ones build the rim of the crater and the far ones lie
    // scattered. All of it follows from the place, the power and the world (hash2), and all the removals come first in the command,
    // the landings after them, so undo (which walks the command backwards) always ends with the world as it was.
    for (let i = 0; i < n0; i += 4) cmd.rec.push([cells[i], cells[i + 1], cells[i + 2], cells[i + 3], 0]);
    const n = n0 >> 2, show = Math.max(0, Math.min(140 + 50 * d.n, CRASH.max - Crash.list.length - 90)), ps = show / n; let puffs = 50;
    for (let i = 0; i < n0; i += 4) {
      const X = cells[i], Y = cells[i + 1], Z = cells[i + 2], id = cells[i + 3], h = hash2(X + Y * 57, Z, sd + 1), h2 = hash2(Z - Y * 31, X, sd + 9);
      const dx = X + .5 - cx, dy = Y + .5 - cy, dz = Z + .5 - cz, r = Math.hypot(dx, dy, dz) / R, dh = Math.hypot(dx, dz), a0 = dh > .7 ? Math.atan2(dx, dz) : h * TAU;
      const fine = CRASH_DUST[w.pm[id]] ? 1.6 : clamp(1.35 - (CRASH_S[w.pm[id]] || 1.5) * .12, .8, 1.25), far = R * (.3 + 2.2 * Math.max(0, 1 - r) * (.65 + .7 * h)) * fine * (dy > -1 ? 1 : .75);
      if (h2 < .03 && puffs-- > 0) Crash.dust(X, Y, Z, id, Math.sin(a0) * 9, 6 + h * 8, Math.cos(a0) * 9);
      let to = null;
      for (let k = 0; k < 4 && !to; k++) {
        const a = a0 + (hash2(X + k * 7, Z + Y, sd + 21 + k) - .5) * (.7 + k * .9), dist = far * (1 - k * .18) + k;
        to = Crash.rest(w, Math.floor(X + .5 + Math.sin(a) * dist), Math.max(Y, d.y) + 2, Math.floor(Z + .5 + Math.cos(a) * dist), 3, (h * 64) | 0);
      }
      if (!to) continue;   // into the water: gone
      const rec = [to[0], to[1], to[2], 0, id]; cmd.rec.push(rec); Crash.rc.add(Crash.ck(to[0], to[1], to[2]));
      const dist = Math.hypot(to[0] - X, to[2] - Z), T = .5 + Math.sqrt(dist) * .16 + h2 * .25, H = 2 + dist * .45 + h * 3;
      if (hash2(X, Z + Y * 13, sd + 3) < ps) Crash.list.push({ x0: X, y0: Y, z0: Z, x1: to[0], y1: to[1], z1: to[2], t: -h2 * .1, T, h: H, id, cmd, s: 1 });
      else this.q.push({ t: T, rec, cmd, id });   // too many to draw: lands unseen at the moment it would
    }
    cmd.grow(0); Build.push(cmd); Crash.flush();
  },
  // what everybody sees and hears: the flash, the fireball, the smoke, the thump; whoever is near is thrown up, animals bolt, people run
  fx(d, R) {
    const w = Walk.w, p = Walk.p, cx = d.x + .5, cy = d.y + .5, cz = d.z + .5, dp = Math.hypot(cx - p.x, cy - (p.y + 4), cz - p.z), v = this.ear(d);
    Sfx.boom(.55 + .06 * d.n, [cx, cy, cz]);
    const fire = [w.bid(MAT.flame, '#ffd23e'), w.bid(MAT.flame, '#ff8a2a'), w.bid(MAT.glow, '#fff2c0')], smoke = [w.bid(MAT.plain, '#4a4642'), w.bid(MAT.plain, '#77726c'), w.bid(MAT.plain, '#2e2b29')], r = () => Math.random() - .5;
    for (let i = 0; i < 40; i++) { const s = 5 + R * 2.6; Crash.dust(cx - .5 + r() * R * .4, cy - .5 + r() * R * .4, cz - .5 + r() * R * .4, fire[i % 3], r() * s, r() * s + R, r() * s, .45 + Math.random() * .5, 1.3 + R * .14, 3); }
    for (let i = 0; i < 26; i++) Crash.dust(cx - .5 + r() * R, cy - .5 + r() * R * .6, cz - .5 + r() * R, smoke[i % 3], r() * 5, 2 + Math.random() * 5, r() * 5, 1.3 + Math.random() * 1.6, 1.4 + R * .16, -1.5 - Math.random() * 2);
    const k = clamp(1.25 - dp / (R * 5 + 30), 0, 1); if (k > 0) { this.flash(k); this.sh = Math.max(this.sh, k * 1.4); }
    if (dp < R * 2.2 && !p.fly && !Walk.ride && !Sit.on) { p.vy = Math.max(p.vy, 34 * (1 - dp / (R * 2.2)) + 8); p.ground = false; }
    const far = R * 3 + 30;
    for (const c of Fauna.list) {
      const dx = c.x - cx, dz = c.z - cz, dd = Math.hypot(dx, dz); if (c.own || c.in || dd > far || c.mv === 'swim' || c.surfer || Net.led(c)) continue;
      const q = 40 / Math.max(1, dd); c.tx = c.x + dx * q; c.tz = c.z + dz * q; if (c.mv === 'fly') c.ty = c.y + 14; c.go = true; c.run = 1.8; c.stuck = 0; c.goHome = false; c.perch = false; c.wait = 0;
    }
    Evt.emit({ k: 'boom', x: cx, y: cy, z: cz, r: 50 + R * 4 });
  },
  flash(k) {
    let e = this.el; if (!e) { e = this.el = document.createElement('div'); e.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:5;background:radial-gradient(circle,#fff 0%,#ffe9b0 55%,#ffb060 100%);opacity:0'; document.body.appendChild(e); }
    e.style.transition = 'none'; e.style.opacity = Math.min(.9, k); void e.offsetWidth; e.style.transition = 'opacity .7s ease-out'; e.style.opacity = 0;
  },
};
// a charge with its fuse burning survives a reload
Ent.reg('boom', { v: 1, q: { t: 20 },
  save: () => Boom.list.filter(d => d.own).map(d => ({ x: d.x, y: d.y, z: d.z, n: d.n, t: d.t })),
  load(rows) { for (const r of (rows || []).slice(0, BOOM.live)) if ([r.x, r.y, r.z, r.n, r.t].every(Number.isFinite)) Boom.add(r.x, r.y, r.z, r.n, Math.max(r.t, 3), true); },   // at least 3 s: the world has come up and the player sees it beep
});
