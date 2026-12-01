// ---------- dynamite: put it down, run, ten seconds later it goes off ----------
// A charge is one small record: the cell it stands in, its power (1…8) and the seconds left on the fuse. It beeps, and the gap between the
// beeps shrinks with the time left, so the ear knows how long there is without looking. When the time is out, the blocks inside a ball
// around it leave the world (hard materials shrink the ball a little, a hash makes its edge ragged), whatever lost its footing comes down
// too (the gravity kernel of 77_fall.js through Crash.note / Crash.flush), some of the blocks fly out and land around as ordinary rubble (Crash.spot, the flying cubes of 78_crash.js) and the
// rest is dust. The whole blast with everything that fell after it is one command of the history: one undo step puts it all back.
// Nothing is random in what the blast does to the world: it follows from the place, the power and the world as it is at that moment.
// Playing together: the charge itself travels as one message ('dy': place, power, time left) and every device shows it, counts it down
// and plays the blast; only the device of whoever put it changes the blocks, and those travel like any other edit (81_net.js).
const BOOM = { fuse: 10, live: 8, gap: .45, R: n => 2 + n * 2, fire: .2, wreck: .6, burn: 30, fix: 8 };   // seconds, charges at once, seconds between two placements, cells; a car: lost share that sets it on fire, that blows it up; seconds it burns before it goes off; seconds the brigade works
const Boom = {
  list: [], q: [], pow: clamp(store.get('pow', 3) | 0, 1, 8), last: 0, sh: 0, off: 0, el: null,
  reset() { this.list.length = 0; this.q.length = 0; this.sh = 0; this.fires = []; this.gone.clear(); this.aft.length = 0; this.falls.length = 0; },
  // the blocks that fly unseen: each lands when its time is out (or all at once before the world is written)
  land(p) { const i = p.rec, R = p.cmd.rec, w = Walk.w; if (!p.cmd.on || !w) return; let x = R.x(i), y = R.y(i), z = R.z(i); if (w.get(x, y, z)) { const to = Crash.rest(w, x, y + 1, z, 3, 7); if (!to) { R.set(i, 0); return; } R.move(i, x = to[0], y = to[1], z = to[2]); } Net.cr = 1; w.set(x, y, z, p.id); },
  settle() { for (const p of this.q) this.land(p); this.q.length = 0; },
  setPow(n) { n = clamp(n | 0, 1, 8); if (n === this.pow) return; this.pow = n; store.set('pow', n); Walk.refreshSub(); },
  // the free cell a charge would stand in for this hit of the crosshair
  cell(hit) { const w = Walk.w; if (!hit || hit.x == null || hit.winst) return null; const x = hit.x + (hit.nx || 0), y = hit.y + (hit.ny || 0), z = hit.z + (hit.nz || 0); return w.inb(x, y, z) && !w.get(x, y, z) ? [x, y, z] : null; },
  // the tool: a charge at the crosshair
  put(hit) {
    const c = this.cell(hit), t = now(); if (!c || t - this.last < BOOM.gap * 1000) return;
    if (this.list.some(d => d.x === c[0] && d.y === c[1] && d.z === c[2])) return;
    if (this.list.filter(d => d.own).length >= BOOM.live) return toast(tr('🧨 Слишком много зарядов сразу', '🧨 Too many charges at once'), 1600);
    this.last = t; const d = this.add(c[0], c[1], c[2], this.pow, BOOM.fuse, true); d.seen = Law.eye(Walk.p.x, Walk.p.z); Sfx.play('place', [c[0] + .5, c[1] + .5, c[2] + .5]); Net.boom(d);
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
    if (!Crash.hold) { this.burnTick(dt); this.after(dt); }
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
  // A blast: d = { x, y, z, n — power, own — this device writes the blocks, car — the burning car that goes off (or none) }
  blast(d) {
    const w = Walk.w, R = BOOM.R(d.n), cx = d.x + .5, cy = d.y + .5, cz = d.z + .5;
    this.fx(d, R);
    for (const o of this.list) if (Math.hypot(o.x - d.x, o.y - d.y, o.z - d.z) < R * 1.4) o.t = Math.min(o.t, .1 + .25 * hash2(o.x + o.y * 57, o.z, 3));   // the charges near it go off after it
    if (!w) return;
    const own = d.own && !Net.ro && !Law.ro(), cmd = own ? this.cmd() : null, sd = (d.x * 73 + d.z * 31 + d.y * 7) | 0, E = Math.ceil(R * 1.1), cells = [], loose = [];
    // the vehicles around lose a share of their mass (every device: the cars of the street are its own); see hurt
    for (const c of Town.cars.slice()) {
      if (!c.inst || !c.it || !c.it.model || c.kind === 'dragon' || c.kind === 'ferry' || c.kind === 'boat' || c.mode === 'call' || c.mode === 'fix') continue;
      const dd = Math.hypot(c.x - cx, c.y + (c.ht || 6) / 2 - cy, c.z - cz) - (c.len || 8) * .25, loss = c === d.car ? 1 : clamp((1 - dd / (R * 1.6)) * (.25 + R / 20), 0, 1);
      if (loss > .01) this.hurt(c, loss, cmd, loose, cx, cz);
    }
    // the vehicles around are put back where they stood by an undo, whatever moved them since (they fall into the crater: Drive.step, after)
    if (cmd) for (const c of Town.cars) if (Math.hypot(c.x - cx, c.z - cz) < R * 2 + (c.len || 8) / 2) { const y0 = c.y; cmd.ops.push({ do: () => {}, undo: () => { c.y = y0; c.vy = 0; Town.place(c, 0); } }); }
    // whatever stands within twice the reach of the blast is checked once the dust settles: nothing may hang over a hole (after)
    const a = { x: cx, y: cy, z: cz, r: R * 2, t: 1.2, n: 3, cmd: null, held: [] }; this.aft.push(a);
    if (!own) return;
    a.cmd = cmd; for (const i of w.insts) if (i && i.it && i.it.model && this.near(i, cx, cy, cz) <= R * 2) { const h = this.hold(w, i); if (h.b || h.s) a.held.push({ i, h }); }
    for (let y = d.y - E; y <= d.y + E; y++) for (let z = d.z - E; z <= d.z + E; z++) for (let x = d.x - E; x <= d.x + E; x++) {
      const dx = x + .5 - cx, dy = y + .5 - cy, dz = z + .5 - cz, r2 = dx * dx + dy * dy + dz * dz; if (r2 > R * R * 1.21) continue;
      const id = w.get(x, y, z); if (!id || w.transp[id] === 2 || y < 1 || !w.inb(x, y, z)) continue;   // the floor of the world stays
      // soft things give way a little further out, stone and concrete a little nearer; the edge is ragged
      if (Math.sqrt(r2) / R + (hash2(x + y * 57, z, sd) - .5) * .16 + ((CRASH_S[w.pm[id]] || 1.2) - 1.5) * .06 > 1) continue;
      cells.push(x, y, z, id);
    }
    // furniture and everything else put into the world breaks into its blocks (the colours of its own parts) and is thrown out too
    for (const i of w.insts) {
      if (!i || !i.it || !i.it.model || this.near(i, cx, cy, cz) > R * .9) continue;
      this.parts(i, (x, y, z, id) => loose.push(x, y, z, id)); cmd.ops.push({ do: W => W.removeInst(i), undo: W => W.addInst(i) }); w.removeInst(i);
    }
    if (!cells.length && !loose.length && !cmd.ops.length) return;
    if (cells.length && d.own) Law.harm(cells, 4, 'boom', d.x, d.z, d);   // somebody else's house: the police, if somebody saw who did it (79_law.js)
    Net.cr = 1; const n0 = cells.length, nobody = { units: [] }; cmd.e = '🧨'; Crash.cur = null;
    // gravity (77_fall.js): the kernel takes a picture of the world before the blast and says a moment later what has lost its support;
    // what falls is added to this same command (Crash.collapse), so one undo step still brings everything back
    if (n0) { if (Crash.bat) Crash.flush(); Crash.note(cells, cmd, nobody, cx, cz, 0, 0); }
    Flood.cur = cmd; try { for (let i = 0; i < n0; i += 4) w.set(cells[i], cells[i + 1], cells[i + 2], 0); } finally { Flood.cur = null; }   // the water that runs in belongs to this command (77_flood.js)
    for (let i = 0; i < n0; i += 4) cmd.rec.push(cells[i], cells[i + 1], cells[i + 2], cells[i + 3], 0);   // all removals come first: undo walks backwards
    this.fling(cells.concat(loose), cx, cy, cz, R, cmd, sd);
    cmd.grow(0); Build.push(cmd); Crash.flush();
  },
  // ---- after a blast nothing hangs in the air ----
  // Within twice the reach of the blast, a moment after it (when the gravity kernel has answered and the rubble has landed), and twice
  // more after that: things put into the world that were held before (by the floor, a wall, a ceiling, the table under them) and now
  // touch nothing come down to whatever is under them; parked vehicles drop into the crater; the walking grids of the homes nearby
  // are measured again, so their people go down into the hole (Nav.lift) and climb out of it on their way. People of the towns
  // (Folk, sink) and animals (Fauna.foot) find the bottom of a pit by themselves (Town.ground looks down through air).
  // The things that came down are part of the command of the blast: one undo step puts them back where they were.
  aft: [], falls: [],
  near(i, cx, cy, cz) { const b = Cmd.ibox(i); return Math.hypot(clamp(cx, b[0], b[3] + 1) - cx, clamp(cy, b[1], b[4] + 1) - cy, clamp(cz, b[2], b[5] + 1) - cz); },
  // something other than the thing itself at a cell: a block (not water) or another thing
  busy(w, x, y, z, me) { const id = w.get(x, y, z); if (id && w.transp[id] !== 2) return true; const o = w.occAt(x, y, z); return o !== 0 && o !== me; },
  // what holds it: b — its bottom cells that rest on something (a block or another thing), s — its cells that touch a block beside or
  // above them (a thing hangs on a wall or a ceiling, never on another thing: a lamp under a bed would hold it up and the bed the lamp)
  hold(w, i) {
    const me = i.it.meta.walk ? 0 : w.insts.indexOf(i) + 1, own = new Set(); maskCells(i.it, i.r, (x, y, z) => own.add(((i.y + y) * 4096 + i.z + z) * 4096 + i.x + x), i.h);
    let b = 0, s = 0;
    maskCells(i.it, i.r, (x, y, z) => {
      const X = i.x + x, Y = i.y + y, Z = i.z + z;
      if (!own.has(((Y - 1) * 4096 + Z) * 4096 + X) && this.busy(w, X, Y - 1, Z, me)) b++;
      if (!me) return;
      for (const [dx, dy, dz] of [[1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1], [0, 1, 0]]) { const id = w.get(X + dx, Y + dy, Z + dz); if (id && w.transp[id] !== 2) { s++; break; } }
    }, i.h);
    return { b, s };
  },
  // still held as it was before the blast: what stood on something needs a quarter of that footing, what hung on a wall or a ceiling needs a touch
  held(w, i, h0) { const h = this.hold(w, i); return h0.b ? h.b * 4 >= h0.b : h.s > 0 || h.b > 0; },
  // how far down it goes: until enough of its bottom rests on something (need cells), or it would go into something
  fallBy(w, i, need) {
    const me = w.insts.indexOf(i) + 1, cs = [], own = new Set(); maskCells(i.it, i.r, (x, y, z) => { cs.push(i.x + x, i.y + y, i.z + z); own.add(((i.y + y) * 4096 + i.z + z) * 4096 + i.x + x); }, i.h);
    const bot = []; for (let k = 0; k < cs.length; k += 3) if (!own.has(((cs[k + 1] - 1) * 4096 + cs[k + 2]) * 4096 + cs[k])) bot.push(cs[k], cs[k + 1], cs[k + 2]);
    for (let d = 1; d < 90 && i.y - d > 0; d++) {
      for (let k = 0; k < bot.length; k += 3) if (this.busy(w, bot[k], bot[k + 1] - d, bot[k + 2], me)) return d - 1;
      let on = 0; for (let k = 0; k < bot.length; k += 3) if (this.busy(w, bot[k], bot[k + 1] - d - 1, bot[k + 2], me)) on++;
      if (on >= need) return d;
    }
    return 0;
  },
  after(dt) {
    const A = this.aft, w = Walk.w;
    for (let k = A.length - 1; k >= 0; k--) {
      const a = A[k]; if ((a.t -= dt) > 0 || Crash.jobs.size || Crash.bat || this.q.length || Crash.list.some(p => p.cmd === a.cmd && p.cmd)) continue;
      const on = !a.cmd || (Hist.list.indexOf(a.cmd) >= 0 && Hist.list.indexOf(a.cmd) < Hist.at);   // undone meanwhile: nothing more to do
      if (on && w) { try { this.pass(a, w); } catch (e) { console.error('boom after', e); } }
      if (!on || --a.n <= 0) A.splice(k, 1); else a.t = 1.5;
    }
    const F = this.falls;
    for (let k = F.length - 1; k >= 0; k--) {
      const f = F[k], c = f.c; if (Town.cars.indexOf(c) < 0 || c.mode !== 'park') { F.splice(k, 1); continue; }
      f.vy += 45 * dt; c.y = Math.max(f.g, c.y - f.vy * dt); Town.place(c, 0);
      if (c.y <= f.g) { F.splice(k, 1); c.shake = 1; Sfx.play('crash', [c.x, c.y, c.z]); }
    }
  },
  pass(a, w) {
    const r = a.r, cmd = a.cmd;
    // things: the lowest first, so what stood on them follows them down
    if (cmd) {
      a.held.sort((p, q) => p.i.y - q.i.y);
      for (const e of a.held) {
        const i = e.i; if (w.insts.indexOf(i) < 0 || this.held(w, i, e.h)) continue;
        // the few blocks it still sits on are torn off with it (they come down first, straight below)
        const me = w.insts.indexOf(i) + 1;
        maskCells(i.it, i.r, (x, y, z) => {
          const X = i.x + x, Y = i.y + y - 1, Z = i.z + z, id = w.get(X, Y, Z); if (!id || w.transp[id] === 2 || w.occAt(X, Y, Z) === me) return;
          let L = Y - 1; while (L > 0 && Y - L < 90 && !this.busy(w, X, L, Z, 0)) L--; if (Y - L >= 90) return;
          Flood.cur = cmd; try { w.set(X, Y, Z, 0); } finally { Flood.cur = null; } cmd.rec.push(X, Y, Z, id, 0); if (L + 1 < Y) { const o = w.get(X, L + 1, Z); w.set(X, L + 1, Z, id); cmd.rec.push(X, L + 1, Z, o, id); }
        }, i.h);
        const d = this.fallBy(w, i, Math.max(1, Math.ceil(e.h.b / 4))); if (!d) continue;
        const n = Object.assign({}, i, { y: i.y - d, M: M4.create() }); instMatrix(n.M, n.it, n.x, n.y, n.z, n.r, n.vo, n.h);
        w.removeInst(i); w.addInst(n); e.i = n;
        cmd.ops.push({ do: W => { W.removeInst(i); W.addInst(n); }, undo: W => { W.removeInst(n); W.addInst(i); } });
        Sfx.play('place', [n.x + n.d[0] / 2, n.y, n.z + n.d[2] / 2]);
      }
    }
    // parked vehicles: down onto the highest ground under their wheels
    for (const c of Town.cars) {
      if (c.mode !== 'park' || !(c.still && c.empty) || Math.hypot(c.x - a.x, c.z - a.z) > r + (c.len || 8) / 2 || this.falls.some(f => f.c === c)) continue;
      const fx = Math.sin(c.yaw), fz = Math.cos(c.yaw), L = (c.len || 8) * .35, W2 = (c.wid || 6) * .35; let g = null;
      for (const [u, v] of [[0, 0], [L, W2], [L, -W2], [-L, W2], [-L, -W2]]) { const y = Town.ground(c.x + fx * u + fz * v, c.z + fz * u - fx * v, c.y); if (y != null && (g == null || y > g)) g = y; }
      if (g == null || g > c.y - .3) continue;
      const y0 = c.y; this.falls.push({ c, g, vy: 0 });
      if (cmd) cmd.ops.push({ do: () => {}, undo: () => { const k = this.falls.findIndex(f => f.c === c); if (k >= 0) this.falls.splice(k, 1); c.y = y0; Town.place(c, 0); } });
    }
    // the walking grids of the homes: measured again where the ground changed
    if (typeof Life !== 'undefined' && Life.fams) for (const f of Life.fams.values()) {
      if (!f.hh || !f.ready) continue;
      for (let Z = Math.max(f.gz, Math.floor(a.z - r)); Z < Math.min(f.gz + f.gd, a.z + r); Z++) for (let X = Math.max(f.gx, Math.floor(a.x - r)); X < Math.min(f.gx + f.gw, a.x + r); X++) f.hh[(Z - f.gz) * f.gw + X - f.gx] = Life.feet(f, X, Z);
    }
  },
  // what stands at (x, z) on the level y of its town (a person, a resident's car): in a column that was edited it goes down into a pit
  // (a crater) falling, and climbs back out of it as its way goes on; elsewhere it simply stands at y
  sink(o, x, z, y, dt) {
    const w = Walk.w; if (!w || !w.modC || !w.modC.has(ckey(Math.floor(x) >> 4, Math.floor(z) >> 4))) { o.gy = null; return y; }
    let g = Town.loaded(x, z) ? Town.ground(x, z, y) : null; g = g == null ? y : Math.min(g, y);
    if (o.gy == null || dt < 0) { o.gy = g; o.vy = 0; return g; }
    if (g < o.gy) { o.vy = (o.vy || 0) + 45 * dt; o.gy = Math.max(g, o.gy - o.vy * dt); } else { o.vy = 0; o.gy = Math.min(g, o.gy + dt * 9); }
    return o.gy;
  },
  // Nothing is lost: every block is thrown out along its own arc and lands as a block around the crater. The push falls off from the
  // centre to the edge of the ball, light and fine things (leaves, glass, cloth) fly farther, stone and brick stay nearer; a block that
  // comes down on others rolls off them (Crash.rest), so the near ones build the rim of the crater and the far ones lie scattered.
  // All of it follows from the place, the power and the world (hash2); the landings are recorded after every removal of the command.
  fling(cells, cx, cy, cz, R, cmd, sd) {
    const w = Walk.w, n0 = cells.length, n = n0 >> 2; if (!n) return;
    const show = Math.max(0, Math.min(140 + 12 * R, CRASH.max - Crash.list.length - 90)), ps = show / n; let puffs = 50;
    for (let i = 0; i < n0; i += 4) {
      const X = cells[i], Y = cells[i + 1], Z = cells[i + 2], id = cells[i + 3], h = hash2(X + Y * 57, Z, sd + 1), h2 = hash2(Z - Y * 31, X, sd + 9);
      const dx = X + .5 - cx, dy = Y + .5 - cy, dz = Z + .5 - cz, r = Math.hypot(dx, dy, dz) / R, dh = Math.hypot(dx, dz), a0 = dh > .7 ? Math.atan2(dx, dz) : h * TAU;
      const fine = CRASH_DUST[w.pm[id]] ? 1.6 : clamp(1.35 - (CRASH_S[w.pm[id]] || 1.5) * .12, .8, 1.25), far = R * (.3 + 2.2 * Math.max(.15, 1 - r) * (.65 + .7 * h)) * fine * (dy > -1 ? 1 : .75);
      if (h2 < .03 && puffs-- > 0) Crash.dust(X, Y, Z, id, Math.sin(a0) * 9, 6 + h * 8, Math.cos(a0) * 9);
      let to = null;
      for (let k = 0; k < 4 && !to; k++) {
        const a = a0 + (hash2(X + k * 7, Z + Y, sd + 21 + k) - .5) * (.7 + k * .9), dist = far * (1 - k * .18) + k;
        to = Crash.rest(w, Math.floor(X + .5 + Math.sin(a) * dist), Math.max(Y, Math.floor(cy)) + 2, Math.floor(Z + .5 + Math.cos(a) * dist), 3, (h * 64) | 0);
      }
      if (!to) continue;   // into the water: gone
      const rec = cmd.rec.push(to[0], to[1], to[2], 0, id); Crash.rc.add(Crash.ck(to[0], to[1], to[2]));
      const dist = Math.hypot(to[0] - X, to[2] - Z), T = .5 + Math.sqrt(dist) * .16 + h2 * .25, H = 2 + dist * .45 + h * 3;
      if (hash2(X, Z + Y * 13, sd + 3) < ps) Crash.list.push({ x0: X, y0: Y, z0: Z, x1: to[0], y1: to[1], z1: to[2], t: -h2 * .1, T, h: H, id, cmd, s: 1 });
      else this.q.push({ t: T, rec, cmd, id });   // too many to draw: lands unseen at the moment it would
    }
  },
  // the command of a blast: the block diff of a crash (Crash.cmd) plus ops for furniture and vehicles (done before the blocks, undone after)
  cmd() {
    const c = Crash.cmd(), d0 = c.do, u0 = c.undo; c.ops = [];
    c.do = function (w) { for (const o of this.ops) o.do(w); d0.call(this, w); };
    c.undo = function (w) { u0.call(this, w); for (let i = this.ops.length - 1; i >= 0; i--) this.ops[i].undo(w); };
    return c;
  },
  // the cells of a thing as blocks of the world, each in the colour and material of the part of the model it belongs to (mask: slot + 1)
  parts(i, put) {
    const w = Walk.w, ids = i.slots.map(s => w.bid(s[1] === MAT.glass || s[1] === MAT.water ? MAT.glass : s[1] || MAT.plain, s[0]));
    maskCells(i.it, i.r, (a, b, k, v) => put(i.x + a, i.y + b, i.z + k, ids[Math.max(0, (v || 1) - 1)] || ids[0]), i.h);
  },
  // the cells of a vehicle where it stands now (its model is turned by any angle): model cell centres through its matrix
  carCells(c, put) {
    const m = c.it.model, w = Walk.w, s = m.size, a = Math.cos(c.yaw) * .25, b = Math.sin(c.yaw) * .25, M = [a, 0, -b, 0, 0, .25, 0, 0, b, 0, a, 0, 0, c.y, 0, 1], ids = c.inst.slots.map(s => w.bid(s[1] || MAT.plain, s[0])), cw = m.cw, ch = m.ch, cd = m.cd;
    M[12] = c.x - (a * s[0] + b * s[2]) / 2; M[14] = c.z - (-b * s[0] + a * s[2]) / 2;   // as Town.draw turns it (without a tilt)
    for (let j = 0; j < ch; j++) for (let k = 0; k < cd; k++) for (let i = 0; i < cw; i++) {
      const v = m.mask[(j * cd + k) * cw + i]; if (!v) continue; const x = i * 4 + 2, y = j * 4 + 2, z = k * 4 + 2;
      put(Math.floor(M[0] * x + M[4] * y + M[8] * z + M[12]), Math.floor(M[1] * x + M[5] * y + M[9] * z + M[13]), Math.floor(M[2] * x + M[6] * y + M[10] * z + M[14]), ids[v - 1] || ids[0], hash2(i + j * 31, k, 77));
    }
  },
  // ---- vehicles: damage is the share of the mass lost (c.dmg, 0…1). Every blow throws off the blocks of that share (the same blocks
  // every time: the cells of the model ordered by a hash), so the mass is kept: what flies off now never flies off again later.
  // Less than 20 % lost: the car is scorched and goes on. 20…60 %: it catches fire; the fire brigade is called and repairs it if they come
  // in time, otherwise it goes off by itself. More than 60 % (less than 40 % of it left): it goes off at once, and all of its blocks lie
  // scattered around; nothing burns after that.
  hurt(c, loss, cmd, loose, cx, cz) {
    const d0 = c.dmg || 0, d1 = Math.min(1, d0 + loss), wreck = d1 >= BOOM.wreck; if (d1 <= d0) return;
    if (cmd) { this.carCells(c, (x, y, z, id, h) => { if (h >= d0 && (wreck || h < d1)) loose.push(x, y, z, id); }); }
    const was = c.burn; c.dmg = d1;
    if (wreck) { this.unburn(c); this.drop(c); } else if (d1 >= BOOM.fire && !c.burn) this.ignite(c); this.tint(c);
    if (cmd) cmd.ops.push({ do: () => { c.dmg = d1; if (wreck) { this.unburn(c); this.drop(c); } this.tint(c); }, undo: () => { c.dmg = d0; if (!was) this.unburn(c); if (wreck && Town.cars.indexOf(c) < 0) { Town.cars.push(c); this.gone.delete(c); } this.tint(c); } });
  },
  gone: new Set(),
  drop(c) { this.gone.add(c); if (Walk.ride && (Walk.ride === c || Walk.ride.car === c)) Drive.exit(true); const i = Town.cars.indexOf(c); if (i >= 0) Town.cars.splice(i, 1); },
  // scorched: the colours of the car go darker with the share it lost
  tint(c) { if (!c.inst) return; instColors(c.inst); const k = 1 - Math.min(.8, (c.dmg || 0) * 1.3); if (k < 1) for (let i = 0; i < c.inst.cols.length; i++) c.inst.cols[i] *= k; },
  fires: [],
  ignite(c) {
    if (!(Evt.on.call && Evt.on.call.boom)) { const prev = Evt.on.call, f = (service, ev, who) => ev && ev.car ? this.call(ev, who) : prev ? prev(service, ev, who) : false; f.boom = 1; Evt.on.call = f; }   // a burning car is phoned in here (79_fire.js sets the hook after this file)
    const b = c.burn = { t: BOOM.burn, a: 0, live: 1, x: c.x, z: c.z, cA: 0, c, id: 'car' + (++this.nf) };
    c.v = 0; if (c.mode !== 'park' && c.mode !== 'call') c.mode = 'park'; this.fires.push(b);
    b.ev = Evt.emit({ k: 'fire', x: c.x, y: c.y, z: c.z, f: b, car: c, life: BOOM.burn + 20 });
    if (Walk.ride && (Walk.ride === c || Walk.ride.car === c)) { Drive.exit(true); toast(tr('🔥 Машина горит! Отбегите подальше', '🔥 The car is on fire! Get well away from it'), 2800); }
    else toast(tr('🔥 Машина загорелась. Если пожарные не успеют, она взорвётся', '🔥 A car has caught fire. If the fire brigade is not in time, it will blow up'), 3000);
  },
  nf: 0,
  unburn(c) { const b = c.burn; if (!b) return; b.live = 0; c.burn = null; this.fires = this.fires.filter(f => f !== b); },
  // somebody phoned the fire brigade about a burning car: the nearest station sends an engine (Town.dispatch); it puts the fire out
  // and repairs the car when it is there
  call(ev, who) {
    const b = ev.f, w = Walk.w; if (!b || !b.live || b.cA) return !!(b && b.cA);
    let best = null, bd = 1e9; const gx0 = Math.floor(b.x / ST_G), gz0 = Math.floor(b.z / ST_G);
    for (let gz = gz0 - 1; gz <= gz0 + 1; gz++) for (let gx = gx0 - 1; gx <= gx0 + 1; gx++) { const s = Settle.cell(w.T, gx, gz).s; if (!s) continue; const d = Math.hypot(s.x - b.x, s.z - b.z) * (s.kind ? 1 : 1.5); if (d < bd) { bd = d; best = s; } }
    if (!best) { toast(tr('📞 Пожарных поблизости нет', '📞 No fire brigade around'), 2400); return false; }
    const st = best.plan && best.plan.shops.find(q => q.kind === 'fire'), fx = st ? st.x : best.x, fz = st ? st.z : best.z, drive = clamp(Math.hypot(fx - b.x, fz - b.z) / FIRE.drive, 6, 25);
    b.cA = b.a + 3 + drive;
    const k = 1 / HOUR_S, T = Life.T, d = Math.hypot(fx - b.x, fz - b.z) || 1, ux = (fx - b.x) / d, uz = (fz - b.z) / d;
    if (Town.dispatch) Town.dispatch({ id: b.id, kind: 'fire', from: { x: fx, z: fz }, to: { x: b.x, z: b.z }, curb: { x: b.x + ux * 14, z: b.z + uz * 14, ux, uz }, t0: T, tArrive: T + (b.cA - b.a) * k, tDone: T + (b.cA + BOOM.fix - b.a) * k, tBack: T + (b.cA + BOOM.fix + 6 - b.a) * k });
    toast('📞 ' + (who && who.name ? who.name + ': ' : '') + tr('«Горит машина!» 🚒 Пожарные из {0} будут через {1} с', '“A car is on fire!” 🚒 The fire brigade from {0} arrives in {1} s', best.name, Math.round(b.cA - b.a)), 3600);
    return true;
  },
  burnTick(dt) {
    const w = Walk.w, F = this.fires; if (!F.length || !w) return;
    const fl = [w.bid(MAT.flame, '#ffd23e'), w.bid(MAT.flame, '#ff8a2a'), w.bid(MAT.plain, '#3a3634')];
    for (const b of F.slice()) {
      const c = b.c; b.a += dt; b.t -= dt; b.x = c.x; b.z = c.z;
      if ((b.fT = (b.fT || 0) - dt) <= 0) { b.fT = .07; const r = () => Math.random() - .5, h = c.ht || 6, s = (c.len || 8) * .4; for (let i = 0; i < 3; i++) Crash.dust(c.x + r() * s, c.y + h * (.5 + Math.random() * .4), c.z + r() * s, fl[i], r() * 2, 4 + Math.random() * 4, r() * 2, .5 + Math.random() * .6, i === 2 ? 1.2 : .7, i === 2 ? -3 : -1.5); }
      if (!b.cA && !b.asked && b.a > 6) { b.asked = 1; if (b.ev && !b.ev.called) Evt.call('fire', b.ev, null); }   // nobody of the street phoned: a passer-by does
      if (b.cA && b.a >= b.cA + BOOM.fix) { this.unburn(c); c.dmg = 0; this.tint(c); toast(tr('🚒 Пожарные потушили машину и починили её', '🚒 The fire brigade put the car out and repaired it'), 3000); Sfx.play('ok'); continue; }
      if (b.t <= 0 && !(b.cA && b.a >= b.cA)) { this.unburn(c); try { this.blast({ x: Math.floor(c.x), y: Math.floor(c.y) + 1, z: Math.floor(c.z), n: 2, own: Net.role !== 'guest', car: c }); } catch (e) { console.error('boom car', e); } }
    }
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
