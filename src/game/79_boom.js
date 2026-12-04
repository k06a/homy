// ---------- dynamite: put it down, run, ten seconds later it goes off ----------
// A charge is one small record: the cell it stands in, its power (1…8) and the seconds left on the fuse. It beeps, and the gap between the
// beeps shrinks with the time left, so the ear knows how long there is without looking. When the time is out, the blocks inside a ball
// around it leave the world (hard materials shrink the ball a little, a hash makes its edge ragged), whatever lost its footing comes down
// too (the gravity kernel of 77_fall.js through Crash.note / Crash.flush), some of the blocks fly out and land around as ordinary rubble (Crash.spot, the flying cubes of 78_crash.js) and the
// rest is dust. The whole blast with everything that fell after it is one command of the history: one undo step puts it all back.
// Nothing is random in what the blast does to the world: it follows from the place, the power and the world as it is at that moment.
// Playing together: the charge itself travels as one message ('dy': place, power, time left) and every device shows it, counts it down
// and plays the blast; only the device of whoever put it changes the blocks, and those travel like any other edit (81_net.js).
const BOOM = { fuse: 10, live: 32, gap: .45, top: 9, fly: 20000, big: 1 << 20, R: n => n < 9 ? 2 + n * 2 : 25, fire: .2, wreck: .6, burn: 30, fix: 8, span: 96, ms: 10, cut: 16384, far: R => Math.ceil(R * 3), land: R => Math.ceil(R * 1.1) + Math.max(Math.max(FALL.r, R) + 2 + 16, BOOM.far(R)), pre: 2 };   // seconds, charges at once, seconds between two placements, the strongest power, the most blocks one blast throws (the rest is dust), the most cells of a ball staged in the core; reach in cells by power (8 → 18, 9 → 25: the largest charge is 50 cells across, 10 m, on every device; tools/boommem.test.mjs); a car: lost share that sets it on fire, that blows it up; seconds it burns before it goes off; seconds the brigade works; the widest box of charges of one frame that share a picture for gravity (blasts); ms of a frame the work of blasts may take (work), cells × 4 cleared at a time; how far most rubble flies (the box staged in the core reaches that far), the land a blast needs round its charge (its gravity and that box: made before the work, never by it)
// ---- blasts in the Rust core (wasm/src/world.rs) ----
// The two loops of a blast that walk every cell of a box run in the core next to a copy of the chunks: the picture of the world for
// gravity (Crash.snap) and the ball a charge tears out (Boom.scan). Boom.blasts copies the chunks of the box of a frame's charges once
// (a uniform chunk is only its id); the charges then take their cells one after the other, a bit per cell of the box remembering what
// the ones before took. The JS loops stay as the reference and the fallback (Core off); Core.verify runs both and counts differences.
const BoomCore = {
  box: null, mt: 0, use: true,   // use = false: the JS twins only (for measuring)
  on() { const x = Core.x; return this.use && Core.on && !!x && !!x.boom_ball; },
  // THE KERNEL OF THE BLASTS IS ITS OWN INSTANCE of the core, alive while charges and their jobs are. A WebAssembly memory never
  // shrinks, and the box of a strong charge is tens of MB of scratch: staged in the instance that also keeps the cold columns, it stayed
  // for the life of the page (measured on a phone's profile: 27 MB → 55 MB of kernels after six charges of power 10). Boom.update lets
  // it go when the last charge and job are done (free), and everything it took goes with it.
  k: null,
  kern() {
    let k = this.k; if (!k) { k = this.k = { x: new WebAssembly.Instance(Core.mod, {}).exports, buf: null, u8: null, u16: null, i32: null, tab: null, land: null, palN: 0 }; this.mt = this.fm = 0; }
    const m = k.x.memory.buffer; if (m !== k.buf) { k.buf = m; k.u8 = new Uint8Array(m); k.u16 = new Uint16Array(m, 0, m.byteLength >> 1); k.i32 = new Int32Array(m, 0, m.byteLength >> 2); k.tab = new Uint8Array(m, k.x.tables_ptr(), 7 * 65536); }
    return k;
  },
  tables(L) { const k = this.kern(), n = L.pal.length; if (k.land === L && k.palN === n) return; let o = 0; for (const a of [L.transp, L.soft, L.pr, L.pg, L.pb, L.pm, L.wave]) { k.tab.set(a.subarray(0, n), o); o += 65536; } k.land = L; k.palN = n; },
  free() { this.k = null; this.box = null; this.mt = this.fm = 0; },
  bytes() { return this.k ? this.k.x.memory.buffer.byteLength : 0; },
  // stage the chunks over the cells [ax, bx] × [ay, by] × [az, bz] of the land w; cap: cells one charge may take, gN: bytes of a picture
  stage(w, ax, ay, az, bx, by, bz, cap, gN) {
    this.box = null; if (!this.on()) return false;
    const x = this.kern().x; this.tables(w);
    const cx0 = ax >> 4, cz0 = az >> 4, cy0 = Math.max(0, ay >> 4), cy1 = Math.min(LNCY - 1, by >> 4), ncx = (bx >> 4) - cx0 + 1, ncz = (bz >> 4) - cz0 + 1, ncy = cy1 - cy0 + 1;
    if (ncy <= 0 || ncx <= 0 || ncz <= 0) return false;
    const n = ncx * ncy * ncz, D = [], O = [], slot = new Int32Array(n), occ = new Int32Array(n).fill(-1);
    for (let cz = cz0; cz < cz0 + ncz; cz++) for (let cx = cx0; cx < cx0 + ncx; cx++) {
      const col = w.own(cx, cz);
      for (let cy = cy0; cy <= cy1; cy++) {
        const s = ((cy - cy0) * ncz + cz - cz0) * ncx + cx - cx0, ch = w.brick(col, cy), oc = col.occ && col.occ[cy];
        if (typeof ch === 'number') slot[s] = ch; else { slot[s] = -1 - D.length; D.push(ch); }
        if (oc) { occ[s] = O.length; O.push(oc); }
      }
    }
    const a8 = v => (v + 7) & ~7, oO = a8(n * 4), oD = a8(oO + n * 4), oQ = oD + D.length * 8192, oB = oQ + O.length * 8192, oR = oB + n * 512, oX = a8(oR + n * 512), oG = oX + cap * 16;
    const base = x.wk_reserve(oG + gN); if (!base) return false;
    const B = this.kern().buf;
    if (!this.mt) { const S = new Float64Array(B, x.wk_strength(), 64), K = new Uint8Array(B, x.wk_cls(), 64); for (let m = 0; m < 64; m++) { S[m] = CRASH_S[m] || 1.2; K[m] = fallCls(m); } this.mt = 1; }
    new Int32Array(B, base, n).set(slot); new Int32Array(B, base + oO, n).set(occ);
    const d = new Uint16Array(B, base + oD, D.length * 4096); for (let k = 0; k < D.length; k++) d.set(D[k], k << 12);
    const q = new Uint16Array(B, base + oQ, O.length * 4096); for (let k = 0; k < O.length; k++) q.set(O[k], k << 12);
    new Uint8Array(B, base + oB, n * 1024).fill(0);   // the bits of what the charges took and of the cells rubble is on its way to
    x.wk_box(base, base + oO, base + oD, base + oQ, cx0, cy0, cz0, ncx, ncy, ncz, D.length, O.length);
    this.box = { w, ax: cx0 << 4, az: cz0 << 4, ay: cy0 << 4, bx: (cx0 + ncx) * 16 - 1, bz: (cz0 + ncz) * 16 - 1, by: cy1 * 16 + 15, gone: base + oB, rsv: base + oR, out: base + oX, cap, g: base + oG, gN, cx0, cy0, cz0, ncx, ncy, ncz, oQ: base + oQ, occ: base + oO, slot: base, oD: base + oD, arg: [w, ax, ay, az, bx, by, bz, cap, gN], stale: 0 }; w.twin = this;
    for (const k of Crash.rc) { const x = k % 65536 - 32768, q = Math.floor(k / 65536), z = q % 65536 - 32768, y = Math.floor(q / 65536); this.mark(x, y, z); }   // rubble of earlier blows still on its way
    return true;
  },
  // the number of a cell in the box, or -1
  cell(x, y, z) { const b = this.box, cx = (x >> 4) - b.cx0, cy = (y >> 4) - b.cy0, cz = (z >> 4) - b.cz0; if (cx < 0 || cx >= b.ncx || cy < 0 || cy >= b.ncy || cz < 0 || cz >= b.ncz || y < 0) return -1; return ((cy * b.ncz + cz) * b.ncx + cx) * 4096 + ((y & 15) << 8 | (z & 15) << 4 | (x & 15)); },
  // a block is on its way to this cell (Crash.rc)
  mark(x, y, z) { if (!this.box) return; const c = this.cell(x, y, z); if (c >= 0) this.kern().u8[this.box.rsv + (c >> 3)] |= 1 << (c & 7); },
  // THE COPY FOLLOWS THE WORLD. The box is staged once for the charges of a frame, and their work takes many frames: whatever is
  // written to the land of the box meanwhile (the rubble of the first charges coming down, a crash, a builder, water, a thing put or
  // blown away) reaches the copy through the doors of the land itself: Land.set and Land.clear tell put, Land.occPut tells occ (the land knows its twin: w.twin), and
  // a cell kept for a block on its way is marked wherever it is kept (Crash.keep → mark). A
  // cell made air is a cell taken (the bit a charge sets for its own cells); a block is written into the copy of its chunk. What the
  // copy has no room for (a block into a chunk it holds as one id, a thing into a chunk without a layer of things) and what is
  // written a chunk at a time past those doors (water running: Flood.wr; grass standing up or growing back: Grass.lift, Grass.show;
  // a field worked: Till) makes it stale (touch), and a stale copy is staged again before the next question (fresh). That is sound at every
  // question: by then each cell the charges took is air in the world too (a charge clears its ball before its blocks are aimed).
  // Before, the copy knew only of what the charges took: a ball over the rubble of an earlier charge left that rubble standing when
  // the frames were slow, and took it when they were fast (tools/boomw.test.mjs: 90 balls of 100 at a tenth of the frame's budget)
  put(w, x, y, z, id) {
    const b = this.box; if (!b || b.w !== w || b.stale) return; const c = this.cell(x, y, z); if (c < 0) return; const k = this.kern(), g = b.gone + (c >> 3), m = 1 << (c & 7);
    if (!id) { k.u8[g] |= m; return; }
    const v = k.i32[(b.slot >> 2) + (c >> 12)]; if (v < 0) k.u16[(b.oD >> 1) + (-1 - v) * 4096 + (c & 4095)] = id; else if (v !== id) { b.stale = 1; return; }
    k.u8[g] &= ~m;
  },
  occ(w, x, y, z, v) {
    const b = this.box; if (!b || b.w !== w || b.stale) return; const c = this.cell(x, y, z); if (c < 0) return; const k = this.kern(), s = k.i32[(b.occ >> 2) + (c >> 12)];
    if (s >= 0) k.u16[(b.oQ >> 1) + s * 4096 + (c & 4095)] = v; else if (v) b.stale = 1;
  },
  touch(w) { const b = this.box; if (b && b.w === w) b.stale = 1; },
  // the box, true to the world → it, or null (no core, or no room to stage it again: the JS twins answer)
  fresh() { const b = this.box; if (b && b.stale) this.stage(...b.arg); return this.box; },
  // Crash.rest in the box: [x, y, z], null (lost), or Crash.rest itself when the search leaves the box
  rest(w, x, ys, z, roll, h) {
    if (!this.fresh()) return Crash.rest(w, x, ys, z, roll, h);
    const K = this.kern(), b = this.box, r = K.x.boom_rest(x, ys, z, roll, h, LSY, b.gone, b.rsv, b.out);
    const a = r > 0 ? Array.from(new Int32Array(this.kern().buf, b.out, 3)) : r === 0 ? null : Crash.rest(w, x, ys, z, roll, h);
    if (Core.verify && r >= 0) { const j = Crash.rest(w, x, ys, z, roll, h); if (!!j !== !!a || (j && (j[0] !== a[0] || j[1] !== a[1] || j[2] !== a[2]))) Core.miss('rest', [x, ys, z, roll, h, a, j]); }
    return a;
  },
  // the box holds the ball of this charge (and the land is the one staged)
  has(w, x, y, z, E) { const b = this.fresh(); return !!b && b.w === w && x - E >= b.ax && x + E <= b.bx && z - E >= b.az && z + E <= b.bz && Math.max(1, y - E) >= b.ay && Math.min(LSY - 1, y + E) <= b.by && (2 * E + 1) ** 3 <= b.cap; },
  // the cells (x, y, z, id, …) a charge at d of reach R with the seed sd takes
  ball(d, R, sd) { const K = this.kern(), b = this.box, n = K.x.boom_ball(d.x, d.y, d.z, R, sd, LSY, b.gone, b.out, b.cap * 4); return new Int32Array(this.kern().buf, b.out, n * 4).slice(); },
  // Crash.snap of the region r into a new byte grid → [g, top]
  snap(r) { const K = this.kern(), b = this.box, top = K.x.boom_snap(r.x0, r.y0, r.z0, r.nx, r.nyA, r.nz, r.y1, b.g); return [new Uint8Array(this.kern().buf, b.g, r.nx * (top + 2) * r.nz).slice(), top]; },
  // Boom.aim for the cells c (x, y, z, id, …) from cell i0 on, in pieces of at most cap cells → Int32Array (ok, x, y, z per cell) and
  // how many cells it holds from i0 (the kernel stops at a cell whose landing is not in the box: Boom.fling aims that one in JS)
  fling(c, i0, cx, cy, cz, R, sd) {
    if (!this.fresh()) return [new Int32Array(0), 0, 1];   // (no box any more: Boom.fling aims them in JS)
    const x = this.kern().x, b = this.box; if (!this.fm) { const B = this.kern().buf, D = new Uint8Array(B, x.wk_fdust(), 64), S = new Float64Array(B, x.wk_fstr(), 64); for (let m = 0; m < 64; m++) { D[m] = CRASH_DUST[m] ? 1 : 0; S[m] = CRASH_S[m] || 1.5; } this.fm = 1; }
    this.tables(b.w); const n = Math.min(b.cap, (c.length >> 2) - i0), io = new Int32Array(this.kern().buf, b.out, n * 4); io.set(c.subarray ? c.subarray(i0 * 4, (i0 + n) * 4) : c.slice(i0 * 4, (i0 + n) * 4));
    const k = x.boom_fling(b.out, n, 0, cx, cy, cz, R, sd, LSY, b.gone, b.rsv); return [new Int32Array(this.kern().buf, b.out, k * 4).slice(), k, n];
  },
};
const Boom = {
  list: [], q: [], pow: clamp(store.get('pow', 3) | 0, 1, BOOM.top), last: 0, sh: 0, off: 0, el: null, fk: 0,
  reset() { this.list.length = 0; this.q.length = 0; this.sh = 0; this.fires = []; this.gone.clear(); this.aft.length = 0; this.falls.length = 0; this.jobs.length = 0; },
  // the blocks that fly unseen: each lands when its time is out (or all at once before the world is written)
  land(p) { const i = p.rec, R = p.cmd.rec, w = Walk.w; if (!p.cmd.on || !w) return; let x = R.x(i), y = R.y(i), z = R.z(i); if (w.pm[p.id] === MAT.water) return Crash.damp(p.cmd, i, x, y, z, p.id, 0);   /* water comes down with the rest of the command's water, when its solids lie (Crash.wets) */ if (w.get(x, y, z)) { Crash.free(x, y, z); const to = Crash.rest(w, x, y + 1, z, 3, 7); if (!to) { R.set(i, 0); return; } R.move(i, x = to[0], y = to[1], z = to[2]); } if (Occ.body(x, y, z)) { R.set(i, 0); Crash.free(x, y, z); return; }   /* never inside a body (71_occ.js) */ Net.cr = 1; Crash.lay(w, x, y, z, p.id, p.cmd); },
  settle() { for (const p of this.q) this.land(p); this.q.length = 0; },
  setPow(n) { n = clamp(n | 0, 1, BOOM.top); if (n === this.pow) return; this.pow = n; store.set('pow', n); Walk.refreshSub(); },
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
    const d = { x: x | 0, y: y | 0, z: z | 0, n: clamp(n | 0, 1, BOOM.top), t: clamp(+t || 0, .05, BOOM.fuse), own: !!own, nb: 0, lit: 0, lamp: null }; d.nb = d.t - .3;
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
    if (!Crash.hold) { this.work(BOOM.ms); this.burnTick(dt); this.after(dt); }
    if (!Crash.hold && (this.upT = (this.upT || 0) - dt) <= 0) { this.upT = .5; for (const ev of Evt.list) if (ev.must && ev.left > 0 && !ev.dead) this.up(ev.x, ev.z, ev.must, 0); }
    if (this.q.length && !Crash.hold) { let k = 0; const Q = this.q, busy = this.jobs.length > 0; for (const p of Q) { p.t -= dt; if (p.t <= 0 && !busy) this.land(p); else Q[k++] = p; } Q.length = k; }   // (nothing lands in the work of a blast: Crash.update)
    const L = this.list, due = [], till = performance.now() + BOOM.pre; if (!L.length && !this.jobs.length) { if (Walk.w) Walk.w.release(); if (BoomCore.k && !Crash.jobs.size && !Crash.bat) BoomCore.free(); } if (!L.length || Crash.hold) return;
    for (let i = L.length - 1; i >= 0; i--) {
      const d = L[i]; d.t -= dt; if (Walk.w && (!d.pre || d.pre.length)) this.pre(Walk.w, d, till);
      if (d.lit > 0 && (d.lit -= dt) <= 0) this.lamp(d, false);
      if (d.t <= d.nb && d.t > 0) { d.nb = d.t - Math.max(.07, d.t * .12); Sfx.beep(d.t < 1.2, [d.x + .5, d.y + .5, d.z + .5]); this.lamp(d, true); d.lit = Math.min(.09, Math.max(.035, d.t * .05)); }
      if (d.t <= 0) { L.splice(i, 1); this.unbody(d); due.push(d); i = Math.min(i, L.length); }
    }
    if (due.length) this.jobs.push(this.blastsG(due));
  },
  // ---- the work of a blast, spread over frames ----
  // A blast of power 14 is some 2 s of work on one thread (the ball, the picture for gravity, removing and throwing tens of thousands of
  // blocks): in one frame the game froze for 0.8-1.5 s on a fast computer (Anton, v465 report: Boom.update 1453 ms). The work is a
  // generator that yields every few milliseconds, and each frame runs it for BOOM.ms only (the flash, the sound, the dust and the people
  // running away come at once; the crater is carved over the next frames). The same steps in the same order, so the result is the same
  // whatever the frame times (BOOM.ms = Infinity gives the old one-frame blast). The Rust core keeps its staged box (BoomCore.box, powers
  // up to 10) between the steps: only blasts use that memory (wk_reserve), and the jobs run one after another.
  jobs: [], ph: '', slow: [0, ''],   // ph: the step of the job now (slow: the longest step and its name, for tests and profiles)
  work(budget) {
    const t0 = performance.now();
    while (this.jobs.length) {
      const j = this.jobs[0]; let r;
      try { do { const t = performance.now(); r = j.next(); const d = performance.now() - t; if (d > this.slow[0]) this.slow = [d, this.ph]; } while (!r.done && performance.now() - t0 < budget); } catch (e) { console.error('boom', e); r = { done: true }; BoomCore.box = null; }
      if (!r.done) return false;
      this.jobs.shift();
    }
    return true;
  },
  // everything that waits is done now (undo, redo, saving, settling): the world is never left with half a crater
  finish() { if (this.jobs.length) this.work(Infinity); },
  // a generator run to its end (the old calls that want the whole result at once)
  drain(g) { let r; while (!(r = g.next()).done); return r.value; },
  // The land a blast works on (BOOM.land round the charge, and wherever a block of it lands farther out) is there before the work.
  // A column that is not made yet is never skipped: the crater would depend on what the device had loaded (left out of the columns
  // not loaded yet, the same blast gave another command each time). In the fuse it is asked from the workers, the nearest first,
  // and this thread makes the farthest for BOOM.pre ms of a frame (pre); what is still missing when the charge goes off is made by
  // the job, a column a step, under its time budget (needG; most columns take a millisecond or two).
  box(d) { const F = BOOM.land(BOOM.R(d.n)), C = []; for (let cz = (d.z - F) >> 4; cz <= (d.z + F) >> 4; cz++) for (let cx = (d.x - F) >> 4; cx <= (d.x + F) >> 4; cx++) C.push([cx, cz, Math.hypot(cx * 16 + 8 - d.x, cz * 16 + 8 - d.z)]); return C; },
  pre(w, d, till) {
    if (!d.pre) d.pre = this.box(d).filter(c => !w.cols.has(ckey(c[0], c[1]))).sort((a, b) => a[2] - b[2]);
    const C = d.pre; let k = 0;
    for (let i = 0; i < C.length; i++) { const r = i < 64 ? w.have(C[i][0], C[i][1], Math.max(0, d.t)) : 0; if (r === 0) { for (; i < C.length; i++) C[k++] = C[i]; break; } if (r !== 1) C[k++] = C[i]; }
    C.length = k; while (C.length && performance.now() < till) { const c = C.pop(); w.have(c[0], c[1], 0, true); }
  },
  *needG(w, C) { const ph = this.ph; for (const c of C) if (w.have(c[0], c[1], 0, true) === 3) { this.ph = 'land'; yield; this.ph = ph; } },
  // The charges that go off in the same frame close to one another share one picture of the world for the gravity kernel (Crash.snap,
  // the dearest part of a blast): one snap of the box round all of them instead of one each (a hundred at once: 300 ms → a few). The
  // picture is taken before any of them removes a block; the cells each one removes are added to it (Crash.note), as the blows of a crash.
  blasts(D) { this.finish(); return this.drain(this.blastsG(D)); },
  *blastsG(D) {
    const w = Walk.w;
    while (D.length) {
      const d0 = D.shift(), C = [d0], E = d => Math.ceil(BOOM.R(d.n) * 1.1); let ax = d0.x - E(d0), bx = d0.x + E(d0), az = d0.z - E(d0), bz = d0.z + E(d0), ay = d0.y - E(d0), by = d0.y + E(d0);
      for (let k = 0; k < D.length;) {
        const d = D[k], e = E(d); if (Math.max(bx, d.x + e) - Math.min(ax, d.x - e) > BOOM.span || Math.max(bz, d.z + e) - Math.min(az, d.z - e) > BOOM.span) { k++; continue; }
        C.push(d); D.splice(k, 1); ax = Math.min(ax, d.x - e); bx = Math.max(bx, d.x + e); az = Math.min(az, d.z - e); bz = Math.max(bz, d.z + e); ay = Math.min(ay, d.y - e); by = Math.max(by, d.y + e);
      }
      const cap = Math.max(...C.map(d => (2 * E(d) + 1) ** 3)), own = !!w && C.some(d => d.own) && cap <= BOOM.big;   // own: staged in the core; a ball too big for it (power 11 and up) runs on the JS twins
      const F = BOOM.far(Math.max(...C.map(d => BOOM.R(d.n))));   // the box reaches as far as most rubble flies (Boom.aim): a landing outside it is worked out in JS
      // (the land of the whole box that is staged, not only of each charge's own reach: staging used to make the columns between the two
      // itself, all in one step: 30 columns and 80 ms of a frame at the bang of a charge 50 cells across, tools/boomframe.test.mjs)
      if (w) { const N = []; for (const d of C) for (const c of this.box(d)) N.push(c); for (let cz = (az - F) >> 4; cz <= (bz + F) >> 4; cz++) for (let cx = (ax - F) >> 4; cx <= (bx + F) >> 4; cx++) N.push([cx, cz]); yield* this.needG(w, N); }
      // flattened plants of a tyre track (79_grass.js) stand up again in a chunk the moment it is first cut (Land.clear): here, for the chunks
      // of the balls, before anything looks at them, so the copy in the core, the picture for gravity and the JS twins all see the land the
      // charges cut (else the plants came back under the feet of a ball and of the rubble already aimed at the land without them)
      if (w && Grass.byCol.size && C.some(d => d.own)) for (const d of C) {
        const e = E(d); for (let cz = (d.z - e) >> 4; cz <= (d.z + e) >> 4; cz++) for (let cx = (d.x - e) >> 4; cx <= (d.x + e) >> 4; cx++) {
          if (!Grass.byCol.has(ckey(cx, cz))) continue; const col = w.own(cx, cz);
          for (let cy = Math.max(0, (d.y - e) >> 4); cy <= Math.min(LNCY - 1, (d.y + e) >> 4); cy++) if (!(col.mod & 1 << cy)) Grass.lift(w, col, cy);
        }
      }
      if (own && C.length > 1) { const r = Crash.reg([ax, Math.max(1, ay), az, 0, bx, Math.max(1, by), bz, 0], Math.max(...C.map(d => BOOM.R(d.n)))); if (Crash.bat) Crash.flush(); Crash.bat = Crash.snap(r, BoomCore.stage(w, Math.min(r.x0 + 1, ax - F), Math.max(0, r.y0 + 1), Math.min(r.z0 + 1, az - F), Math.max(r.x0 + r.nx - 2, bx + F), Math.max(r.y1, by + 3), Math.max(r.z0 + r.nz - 2, bz + F), cap, r.nx * r.nyA * r.nz)); }
      else if (own) BoomCore.stage(w, ax - F, Math.max(1, ay), az - F, bx + F, by + 3, bz + F, cap, 0);   // one charge: the picture for gravity stays in JS, after the furniture it blew away is gone
      // the things near enough to any of them, found once (a blast looks at what stands within twice its reach)
      let I = null; if (w && C.length > 1) { const m = 2 * Math.max(...C.map(d => BOOM.R(d.n))) + 1; I = w.insts.filter(i => { if (!i || !i.it || !i.it.model) return false; const b = Cmd.ibox(i); return b[3] >= ax - m && b[0] <= bx + m && b[5] >= az - m && b[2] <= bz + m && b[4] >= ay - m && b[1] <= by + m; }).sort(this.ord); }
      try { for (const d of C) { try { yield* this.blastG(d, I); } catch (e) { console.error('boom', e); } } } finally { BoomCore.box = null; }
      this.ph = 'flush'; yield; Crash.flush();
    }
  },
  lamp(d, on) { const w = Walk.w; if (d.lamp) { d.lamp.id = on ? w.bid(MAT.glow, '#ff3020') : w.bid(MAT.metal, '#2a2a30'); d.lamp.s = d.lamp.s0 = on ? .3 : .2; Crash.dirty = true; } },
  // A blast: d = { x, y, z, n — power, own — this device writes the blocks, car — the burning car that goes off (or none) }
  blast(d, I) { this.finish(); return this.drain(this.blastG(d, I)); },
  *blastG(d, I) {
    const w = Walk.w, R = BOOM.R(d.n), cx = d.x + .5, cy = d.y + .5, cz = d.z + .5;
    this.fx(d, R);
    for (const o of this.list) if (Math.hypot(o.x - d.x, o.y - d.y, o.z - d.z) < R * 1.4) o.t = Math.min(o.t, .1 + .25 * hash2(o.x + o.y * 57, o.z, 3));   // the charges near it go off after it
    if (!w) return;
    // the things put into the world that may be near (blasts gives the few round its charges), in the order of their places: never in
    // the order the world holds them in. An undo puts a thing back at the end of that list and every device made its land in an order
    // of its own, and the blocks of the things are aimed one after another, each past the cells kept for the ones before
    if (!I) I = w.insts.filter(i => i && i.it && i.it.model && this.near(i, cx, cy, cz) <= R * 2).sort(this.ord);
    const own = d.own && !Net.ro && !Law.ro(), cmd = own ? this.cmd() : null, sd = (d.x * 73 + d.z * 31 + d.y * 7) | 0, E = Math.ceil(R * 1.1), loose = [];
    // the vehicles around lose a share of their mass (every device: the cars of the street are its own); see hurt. A car destroyed by the
    // player's charge (by: that charge; a burning car that goes off carries the charge that lit it) is a crime if somebody saw (79_law.js wreck)
    const by = d.own && !Net.ro ? d.car ? d.by || null : d : null;
    for (const c of Town.cars.slice()) {
      if (!c.inst || !c.it || !c.it.model || c.kind === 'dragon' || c.kind === 'ferry' || c.kind === 'ship' || c.kind === 'boat' || c.mode === 'call' || c.mode === 'fix') continue;
      const dd = Math.hypot(c.x - cx, c.y + (c.ht || 6) / 2 - cy, c.z - cz) - (c.len || 8) * .25, loss = c === d.car ? 1 : clamp((1 - dd / (R * 1.6)) * (.25 + R / 20), 0, 1);
      if (loss > .01 && this.hurt(c, loss, cmd, loose, cx, cz) && by) Law.wreck(c, by, d.x, d.z);
      if (by && c.burn && !c.burn.by) c.burn.by = by;   // set on fire by the player's charge: if it goes off, it is theirs too
    }
    // the vehicles around are put back where they stood by an undo, whatever moved them since (they fall into the crater: Drive.step, after)
    if (cmd) for (const c of Town.cars) if (Math.hypot(c.x - cx, c.z - cz) < R * 2 + (c.len || 8) / 2) cmd.ops.push(this.opCar(c));
    // whatever stands within twice the reach of the blast is checked once the dust settles: nothing may hang over a hole (after)
    const a = { x: cx, y: cy, z: cz, r: R * 2, t: 1.2, n: 3, cmd: null, held: [] }; this.aft.push(a);
    if (!own) return;
    this.ph = 'hold'; a.cmd = cmd; { let k = 0; for (const i of I) if (i && i.it && i.it.model && this.near(i, cx, cy, cz) <= R * 2) { const h = this.hold(w, i); if (h.b || h.s) a.held.push({ i, h }); if (!(++k & 15)) yield; } }
    const core = BoomCore.has(w, d.x, d.y, d.z, E), cells = (this.ph = 'ball', core ? BoomCore.ball(d, R, sd) : yield* this.scanG(w, d, R, E, sd));
    if (core && Core.verify) { const j = this.scan(w, d, R, E, sd); const k = this.diff(j, cells); if (k >= 0) Core.miss('ball', [d.x, d.y, d.z, R, j.length, cells.length, k]); }
    // furniture and everything else put into the world breaks into its blocks (the colours of its own parts) and is thrown out too
    for (let k = 0; k < I.length; k++) {
      const i = I[k]; if (!i || !i.it || !i.it.model || this.near(i, cx, cy, cz) > R * .9) continue;
      this.parts(i, loose); cmd.ops.push(this.opInst(i)); w.removeInst(i); I[k] = null;
    }
    if (!cells.length && !loose.length && !cmd.ops.length) return;
    if (cells.length && d.own) Law.harm(cells, 4, 'boom', d.x, d.z, d);   // somebody else's house: the police, if somebody saw who did it (79_law.js)
    Net.cr = 1; const n0 = cells.length, nobody = { units: [] }; cmd.e = '🧨'; Crash.cur = null; Crash.wait.add(cmd);
    // gravity (77_fall.js): the kernel takes a picture of the world before the blast and says a moment later what has lost its support;
    // what falls is added to this same command (Crash.collapse), so one undo step still brings everything back
    this.ph = 'parts';
    if (n0) {   // one picture for the charges of this frame (blasts); a big one is taken over a few frames (another blow may come meanwhile)
      if (Crash.bat && !Crash.fits(Crash.bat, cells)) Crash.flush();
      this.ph = 'snap'; if (!Crash.bat) { const b = yield* Crash.snapG(cells, R); if (Crash.bat && !Crash.fits(Crash.bat, cells)) Crash.flush(); if (!Crash.bat) Crash.bat = b; }
      this.ph = 'note'; yield* Crash.noteG(cells, cmd, nobody, cx, cz, 0, 0, R);
    }
    // what is thrown: every block, or for a huge blast a share of them (the rest is dust); cells and loose read in turn, never joined into
    // one array first (power 14: millions of numbers, a copy of 100 ms)
    this.ph = 'recs'; const nf = (cells.length + loose.length) >> 2; let fl;
    if (nf > BOOM.fly) { const k = BOOM.fly / nf; fl = []; for (const A of [cells, loose]) for (let i = 0; i < A.length; i += 4) { if (!(i & 65535)) yield; if (hash2(A[i] * 3 + A[i + 2], A[i + 1], sd + 5) < k) fl.push(A[i], A[i + 1], A[i + 2], A[i + 3]); } }   // a huge blast: most of it is dust, a share is thrown
    else if (!loose.length) fl = cells; else { fl = new Int32Array(cells.length + loose.length); fl.set(cells); fl.set(loose, cells.length); }
    const rc = cmd.rec, need = rc.n + (n0 >> 2) + (fl.length >> 2) + 16; if (rc.a.length < need) rc.size(need);   // room for the removals and the landings at once, not doubling on the way
    for (let i = 0; i < n0; i += 4) { rc.push(cells[i], cells[i + 1], cells[i + 2], cells[i + 3], 0); if (!(i & 65535)) yield; }   // all removals come first: undo walks backwards
    // the hole is cleared in several goes; the water is told when all of it is there (the ball is torn out as one: water that ran
    // into the first slices from cells the next ones take would be a wall of water standing in the middle of the blast). The water
    // that runs in belongs to this command (77_flood.js)
    this.ph = 'clear'; for (let i = 0; i < n0; i += BOOM.cut) { Flood.cur = cmd; try { w.clear(i || n0 > BOOM.cut ? cells.subarray(i, i + BOOM.cut) : cells, true); } finally { Flood.cur = null; } if (i + BOOM.cut < n0) yield; }   // (the edits travel with the number of this command: the other devices keep the water they run into the hole in its record)
    this.ph = 'water'; for (let i = 0; i < n0; i += BOOM.cut) { yield; Flood.cur = cmd; try { Flood.holed(w, cells, i, Math.min(n0, i + BOOM.cut)); } finally { Flood.cur = null; } }
    this.ph = 'fling'; yield* this.flingG(fl, cx, cy, cz, R, cmd, sd);
    this.ph = 'push'; yield; cmd.grow(0); cmd.rec.pack(); Build.push(cmd);   // (the share of the ball that turned to dust leaves no room behind)
  },
  // The steps of undo a blast leaves in the history are made here, never inside blast: a closure made there keeps the whole context of
  // blast alive (V8 keeps one context a function for all its closures), with the cell lists of the ball, 22 MB at the top power, for as
  // long as the step is remembered (tools/boommem.test.mjs: what stays after a collection)
  opInst(i) { return { do: W => W.removeInst(i), undo: W => W.addInst(i) }; },
  opCar(c) { const y0 = c.y; return { do: () => {}, undo: () => { c.y = y0; c.vy = 0; Town.place(c, 0); } }; },
  // the first place where two cell lists differ, or -1
  diff(a, b) { if (a.length !== b.length) return Math.min(a.length, b.length); for (let k = 0; k < a.length; k++) if (a[k] !== b[k]) return k; return -1; },
  // the cells a charge at d of reach R tears out (the JS twin of BoomCore.ball): soft things give way a little further out, stone and
  // concrete a little nearer; the edge is ragged by a smooth noise (rag), bumps a quarter of the reach across, so the rim is solid rock
  // with lumps, not a sponge of single cubes (a hash per cell did that: at power 14 some 17 000 cubes were left touching the rock at an
  // edge or a corner only, as if they hung in the air; Anton, build 462)
  scan(w, d, R, E, sd) { return this.drain(this.scanG(w, d, R, E, sd)); },
  *scanG(w, d, R, E, sd) {
    // the cells go into a typed array (16 bytes a cell): a JS array of numbers took 8 bytes a number and its doubling slack on top, and a
    // ball of the top power holds about 1.4 million cells (tools/boommem.test.mjs)
    let cells = new Int32Array(1 << 16), n = 0; const cx = d.x + .5, cy = d.y + .5, cz = d.z + .5;
    for (let y = d.y - E; y <= d.y + E; y++, yield) for (let z = d.z - E; z <= d.z + E; z++) for (let x = d.x - E; x <= d.x + E; x++) {
      const dx = x + .5 - cx, dy = y + .5 - cy, dz = z + .5 - cz, r2 = dx * dx + dy * dy + dz * dz; if (r2 > R * R * 1.21) continue;
      const id = w.get(x, y, z); if (!id || y < 1 || !w.inb(x, y, z)) continue;   // the floor of the world stays (water is a block like the rest: it goes with the ball)
      const b = Math.sqrt(r2) / R + ((CRASH_S[w.pm[id]] || 1.2) - 1.5) * .06; if (b > 1.16 || b > .84 && b + this.rag(x, y, z, R, sd) > 1) continue;
      if (n === cells.length) { const o = new Int32Array(n * 2); o.set(cells); cells = o; }
      cells[n++] = x; cells[n++] = y; cells[n++] = z; cells[n++] = id;
    }
    return cells.subarray(0, n);   // (no copy: the slack of the last doubling goes with the cells when the blast is over)
  },
  // how much further out (> 0: nearer in) the edge of the ball is at a cell, in shares of the reach: |rag| <= .15 (scan short-cuts on it);
  // three value noises over the planes of the axes (31_terrain.js vnoise; the core has the same, wasm/src/noise.rs), bit for bit the same everywhere
  rag(x, y, z, R, sd) { const s = Math.max(3, R * .25); return ((vnoise(x / s, z / s, sd) + vnoise(x / s, y / s, sd + 7) + vnoise(z / s, y / s, sd + 13)) / 3 - .5) * .3; },
  // ---- after a blast nothing hangs in the air ----
  // Within twice the reach of the blast, a moment after it (when the gravity kernel has answered and the rubble has landed), and twice
  // more after that: things put into the world that were held before (by the floor, a wall, a ceiling, the table under them) and now
  // touch nothing come down to whatever is under them; parked vehicles drop into the crater; the walking grids of the homes nearby
  // are measured again, so their people go down into the hole (Nav.lift) and climb out of it on their way. People of the towns
  // (Folk, sink) and animals (Nav.foot) find the bottom of a pit by themselves (Ground.at looks down through air).
  // The things that came down are part of the command of the blast: one undo step puts them back where they were.
  aft: [], falls: [],
  ord(a, b) { return a.x - b.x || a.z - b.z || a.y - b.y || (a.r | 0) - (b.r | 0) || (a.it.id < b.it.id ? -1 : a.it.id > b.it.id ? 1 : 0); },   // things in the order of their places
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
      const a = A[k]; if ((a.t -= dt) > 0 || this.jobs.length || Crash.jobs.size || Crash.bat || this.q.length || Crash.list.some(p => p.cmd === a.cmd && p.cmd)) continue;
      const on = !a.cmd || (Hist.list.indexOf(a.cmd) >= 0 && Hist.list.indexOf(a.cmd) < Hist.at);   // undone meanwhile: nothing more to do
      if (on && w) { try { this.pass(a, w); } catch (e) { console.error('boom after', e); } }
      if (!on || --a.n <= 0) A.splice(k, 1); else a.t = 1.5;
    }
    const F = this.falls;
    for (let k = F.length - 1; k >= 0; k--) {
      const f = F[k], c = f.c; if (Town.cars.indexOf(c) < 0 || c.mode !== 'park') { F.splice(k, 1); continue; }
      Drop.to(c, f.g, dt); Town.place(c, 0);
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
          Flood.cur = cmd; Bear.mute++; try { w.set(X, Y, Z, 0); } finally { Flood.cur = null; Bear.mute--; } cmd.rec.push(X, Y, Z, id, 0); if (L + 1 < Y) { const o = w.get(X, L + 1, Z); w.set(X, L + 1, Z, id); cmd.rec.push(X, L + 1, Z, o, id); }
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
      for (const [u, v] of [[0, 0], [L, W2], [L, -W2], [-L, W2], [-L, -W2]]) { const y = Ground.at(c.x + fx * u + fz * v, c.z + fz * u - fx * v, c.y); if (y != null && (g == null || y > g)) g = y; }
      if (g == null || g > c.y - .3) continue;
      const y0 = c.y; this.falls.push({ c, g }); c.vy = 0;
      if (cmd) cmd.ops.push({ do: () => {}, undo: () => { const k = this.falls.findIndex(f => f.c === c); if (k >= 0) this.falls.splice(k, 1); c.y = y0; Town.place(c, 0); } });
    }
    this.up(a.x, a.z, r, .5);
    // the walking grids of the homes: measured again where the ground changed
    if (typeof Life !== 'undefined' && Life.fams) for (const f of Life.fams.values()) {
      if (!f.hh || !f.ready) continue;
      for (let Z = Math.max(f.gz, Math.floor(a.z - r)); Z < Math.min(f.gz + f.gd, a.z + r); Z++) for (let X = Math.max(f.gx, Math.floor(a.x - r)); X < Math.min(f.gx + f.gw, a.x + r); X++) f.hh[(Z - f.gz) * f.gw + X - f.gx] = Nav.feet(X, Z, f.y0, Nav.LOT);
    }
  },
  // Bodies on foot (people, animals): whoever the blast left inside rubble or a fallen piece stands up on the nearest free floor
  // (Occ.stand: the same place on every device) and goes on from there (a way planned before is void); the event already sends them
  // away. slack: the part of the body's width that counts (after the blast all of it once; while the danger lasts, every half a
  // second, only one whose own cell is solid: one that runs along a fence touches it and is not inside it).
  up(x, z, r, slack) {
    for (const L of [Town.ppl, Fauna.list]) for (const c of L) if (c && Math.hypot(c.x - x, c.z - z) <= r) Occ.rise(c, slack);
  },
  // what stands at (x, z) on the level y of its town (a person, a resident's car): in a column that was edited it goes down into a pit
  // (a crater) falling, and climbs back out of it as its way goes on; elsewhere it simply stands at y
  sink(o, x, z, y, dt) {
    const w = Walk.w; if (!w || !w.modC || !w.modC.has(ckey(Math.floor(x) >> 4, Math.floor(z) >> 4))) { o.sk = null; return y; }
    let g = Town.loaded(x, z) ? Ground.at(x, z, y) : null; g = g == null ? y : Math.min(g, y);
    const s = o.sk; if (!s || dt < 0) { o.sk = { y: g, vy: 0 }; return g; }
    Drop.feet(s, g, dt); return s.y;   // down by the law of falling, back up as feet take a step (71_drop.js)
  },
  // Nothing is lost: every block is thrown out along its own arc and lands as a block around the crater. The push falls off from the
  // centre to the edge of the ball, light and fine things (leaves, glass, cloth) fly farther, stone and brick stay nearer; a block that
  // comes down on others rolls off them (Crash.rest), so the near ones build the rim of the crater and the far ones lie scattered.
  // All of it follows from the place, the power and the world (hash2); the landings are recorded after every removal of the command.
  *flingG(cells, cx, cy, cz, R, cmd, sd) {
    // the blocks take off together once all of them are aimed (not as each slice of the job is done: one that landed while the rest
    // were still being aimed would change where those land, and the frame times would decide the crater)
    const fly = [], late = [];
    const w = Walk.w, n0 = cells.length, n = n0 >> 2, core = !!BoomCore.box && BoomCore.box.w === w, kc = core && BoomCore.on(); if (!n) return;
    // first the land any of them may come down on, farther out than the land of the blast itself (needG)
    { const N = [], S = new Set(), K = (a, b) => { const k = ckey(a, b); if (!S.has(k)) { S.add(k); if (!w.cols.has(k)) N.push([a, b]); } };
      for (let j = 0; j < n; j++) { if ((j & 2047) === 2047) yield; const i = j * 4, X = cells[i], Y = cells[i + 1], Z = cells[i + 2]; this.aim(w, X, Y, Z, cells[i + 3], hash2(X + Y * 57, Z, sd + 1), cx, cy, cz, R, sd, false, K); }
      if (N.length) yield* this.needG(w, N); }
    const show = Math.max(0, Math.min(140 + 12 * R, CRASH.max - Crash.list.length - 90)), ps = show / n; let puffs = 50, got = null, g0 = 0, gN = 0, js = -1;   // the core's answers for the cells g0 … g0 + gN; js: the cell it could not aim
    for (let j = 0; j < n; j++) {
      if ((j & 127) === 127) yield;
      const i = j * 4, X = cells[i], Y = cells[i + 1], Z = cells[i + 2], id0 = cells[i + 3], id = Flood.water(w, id0) ? Flood.deep(w, Flood.fam(w, id0), id0) : id0, h = hash2(X + Y * 57, Z, sd + 1), h2 = hash2(Z - Y * 31, X, sd + 9);   // (thrown water is the deep shade of its family, the one a pour fills with: a cell holds the same water whichever came first)
      if (h2 < .03 && puffs > 0) { puffs--; const dx = X + .5 - cx, dz = Z + .5 - cz, a0 = Math.sqrt(dx * dx + dz * dz) > .7 ? datan2(dx, dz) : h * TAU; Crash.dust(X, Y, Z, id, dsin(a0) * 9, 6 + h * 8, dcos(a0) * 9); }
      let to;
      if (kc && j >= g0 + gN && j !== js) { let m; [got, gN, m] = BoomCore.fling(cells, j, cx, cy, cz, R, sd); g0 = j; if (gN < m) js = j + gN; if (Core.verify) this.flingJS(w, cells, j, gN, got, cx, cy, cz, R, sd); }
      if (kc && j < g0 + gN) {   // the core aimed it
        const o = (j - g0) * 4; to = got[o] ? [got[o + 1], got[o + 2], got[o + 3]] : null;
      } else to = this.aim(w, X, Y, Z, id, h, cx, cy, cz, R, sd, core);   // the JS twin (no core, or a landing out of the box)
      if (!to) continue;   // into the water: gone
      const rec = cmd.rec.push(to[0], to[1], to[2], 0, id); Crash.keep(to[0], to[1], to[2]);
      const dx = to[0] - X, dz = to[2] - Z, dist = Math.sqrt(dx * dx + dz * dz), T = .5 + Math.sqrt(dist) * .16 + h2 * .25, H = 2 + dist * .45 + h * 3;
      if (hash2(X, Z + Y * 13, sd + 3) < ps) fly.push({ x0: X, y0: Y, z0: Z, x1: to[0], y1: to[1], z1: to[2], t: -h2 * .1, T, h: H, id, cmd, s: 1, ri: rec });
      else late.push({ t: T, rec, cmd, id });   // too many to draw: lands unseen at the moment it would
    }
    for (const p of fly) Crash.list.push(p); for (const p of late) this.q.push(p);
  },
  // the JS twin of one answer of the core (Core.verify, tools/boomw.test.mjs), asked at the same moment as the core was: each cell
  // aimed in turn with the landings of the ones before it kept, as flingG keeps them. (It was asked cell by cell as the answer was
  // used, frames later: whatever was written to the world in between, a car through the rubble, counted as a difference)
  flingJS(w, cells, j0, n, got, cx, cy, cz, R, sd) {
    const K = [];
    for (let q = 0; q < n; q++) {
      const i = (j0 + q) * 4, X = cells[i], Y = cells[i + 1], Z = cells[i + 2], id0 = cells[i + 3], id = Flood.water(w, id0) ? Flood.deep(w, Flood.fam(w, id0), id0) : id0, o = q * 4;
      const t = this.aim(w, X, Y, Z, id, hash2(X + Y * 57, Z, sd + 1), cx, cy, cz, R, sd, false), to = got[o] ? [got[o + 1], got[o + 2], got[o + 3]] : null;
      if (!!t !== !!to || (t && (t[0] !== to[0] || t[1] !== to[1] || t[2] !== to[2]))) Core.miss('fling', [X, Y, Z, id, t, to]);
      if (to) { const k = Crash.ck(to[0], to[1], to[2]); if (!Crash.rc.has(k)) { Crash.rc.add(k); K.push(k); } }
    }
    for (const k of K) Crash.rc.delete(k);
  },
  // where one block of a blast lands (the JS twin of world::fling in the core, bit for bit: dsin/dcos/datan2 and sqrt, no Math.sin):
  // [x, y, z] or null; box: look in the staged box first (BoomCore.rest), else in the land itself (Crash.rest)
  aim(w, X, Y, Z, id, h, cx, cy, cz, R, sd, box, K) {
    const dx = X + .5 - cx, dy = Y + .5 - cy, dz = Z + .5 - cz, r = Math.sqrt(dx * dx + dy * dy + dz * dz) / R, a0 = Math.sqrt(dx * dx + dz * dz) > .7 ? datan2(dx, dz) : h * TAU, m = w.pm[id] & 63;
    const fine = CRASH_DUST[m] ? 1.6 : clamp(1.35 - (CRASH_S[m] || 1.5) * .12, .8, 1.25), far = R * (.3 + 2.2 * Math.max(.15, 1 - r) * (.65 + .7 * h)) * fine * (dy > -1 ? 1 : .75);
    for (let k = 0; k < 4; k++) {
      const a = a0 + (hash2(X + k * 7, Z + Y, sd + 21 + k) - .5) * (.7 + k * .9), dist = far * (1 - k * .18) + k;
      const tx = Math.floor(X + .5 + dsin(a) * dist), ty = Math.max(Y, Math.floor(cy)) + 2, tz = Math.floor(Z + .5 + dcos(a) * dist); if (K) { for (let q = 0; q < 4; q++) K((tx + (q & 1 ? 4 : -4)) >> 4, (tz + (q & 2 ? 4 : -4)) >> 4); continue; }   // only: the columns it may come down in (it rolls up to 3 cells)
      const to = box ? BoomCore.rest(w, tx, ty, tz, 3, (h * 64) | 0) : Crash.rest(w, tx, ty, tz, 3, (h * 64) | 0);
      if (to) return to;
    }
    return null;
  },
  // the command of a blast: the block diff of a crash (Crash.cmd) plus ops for furniture and vehicles (done before the blocks, undone after)
  cmd() {
    const c = Crash.cmd(), d0 = c.do, u0 = c.undo; c.ops = [];
    c.do = function (w) { for (const o of this.ops) o.do(w); d0.call(this, w); };
    c.undo = function (w) { u0.call(this, w); for (let i = this.ops.length - 1; i >= 0; i--) this.ops[i].undo(w); };
    return c;
  },
  // the cells of a thing as blocks of the world, each in the colour and material of the part of the model it belongs to (mask: slot + 1)
  parts(i, out) {   // → out (x, y, z, id, …)
    const w = Walk.w, ids = i.slots.map(s => w.bid(s[1] === MAT.glass || s[1] === MAT.water ? MAT.glass : s[1] || MAT.plain, s[0]));
    maskCells(i.it, i.r, (a, b, k, v) => out.push(i.x + a, i.y + b, i.z + k, ids[Math.max(0, (v || 1) - 1)] || ids[0]), i.h);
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
    const d0 = c.dmg || 0, d1 = Math.min(1, d0 + loss), wreck = d1 >= BOOM.wreck; if (d1 <= d0) return false;
    if (cmd) { this.carCells(c, (x, y, z, id, h) => { if (h >= d0 && (wreck || h < d1)) loose.push(x, y, z, id); }); }
    const was = c.burn; c.dmg = d1;
    { const dn = { dn: [] }; Dent.blast(c, cx, c.y, cz, loss, dn); if (cmd && dn.dn.length) cmd.ops.push({ do: () => Dent.redo(dn), undo: () => Dent.undo(dn) }); }   // pushed in on the side the blast came from (78_dent.js)
    if (wreck) { this.unburn(c); this.drop(c); } else if (d1 >= BOOM.fire && !c.burn) this.ignite(c); this.tint(c);
    if (cmd) cmd.ops.push({ do: () => { c.dmg = d1; if (wreck) { this.unburn(c); this.drop(c); } this.tint(c); }, undo: () => { c.dmg = d0; if (!was) this.unburn(c); if (wreck && Town.cars.indexOf(c) < 0) { Spawn.track(c); this.gone.delete(c); } this.tint(c); } });
    return wreck;   // destroyed by this blow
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
      if (b.cA && b.a >= b.cA + BOOM.fix) { this.unburn(c); c.dmg = 0; this.tint(c); Dent.clear(c); toast(tr('🚒 Пожарные потушили машину и починили её', '🚒 The fire brigade put the car out and repaired it'), 3000); Sfx.play('ok'); continue; }
      if (b.t <= 0 && !(b.cA && b.a >= b.cA)) { this.unburn(c); this.blasts([{ x: Math.floor(c.x), y: Math.floor(c.y) + 1, z: Math.floor(c.z), n: 2, own: Net.role !== 'guest', car: c, by: b.by || null }]); }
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
    // one rule for every inhabitant (Anton, build 462: after a blast everybody gets up and disperses): the event's danger zone (must,
    // twice the reach) sends every person in it running out of it (79_evt.js), and every animal, the player's pets included, runs to
    // beyond it; animals further out (up to three reaches) bolt too. Whoever the blast left inside rubble stands up on top of it (after)
    const must = 2 * R + 4, far = Math.max(R * 3 + 30, must);
    for (const c of Fauna.list) {
      const dx = c.x - cx, dz = c.z - cz, dd = Math.hypot(dx, dz); if (c.in || dd > far || c.mv === 'swim' || c.surfer || Net.led(c) || c.own && dd > must) continue;
      const u = dd > .5 ? 1 / dd : 0, a = dd > .5 ? 0 : hash2(d.x, d.z, 5) * TAU, ux = u ? dx * u : dsin(a), uz = u ? dz * u : dcos(a), D = Math.max(dd + 40, must + 16);
      c.tx = cx + ux * D; c.tz = cz + uz * D; if (c.mv === 'fly') c.ty = c.y + 14; c.go = true; c.run = 1.8; c.stuck = 0; c.goHome = false; c.perch = false; c.wait = 0; c.lie = 0; c.em = null;
    }
    Evt.emit({ k: 'boom', x: cx, y: cy, z: cz, r: Math.max(50 + R * 4, must), must });
  },
  // the white of a blast on the screen: the charges of one frame give one flash (each set of the style makes the page lay itself out)
  flash(k) { if (!this.fk) queueMicrotask(() => { const v = this.fk; this.fk = 0; this.glare(v); }); this.fk = Math.max(this.fk || 0, k); },
  glare(k) {
    let e = this.el; if (!e) { e = this.el = document.createElement('div'); e.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:5;background:radial-gradient(circle,#fff 0%,#ffe9b0 55%,#ffb060 100%);opacity:0'; document.body.appendChild(e); }
    e.style.transition = 'none'; e.style.opacity = Math.min(.9, k); void e.offsetWidth; e.style.transition = 'opacity .7s ease-out'; e.style.opacity = 0;
  },
};
// a charge with its fuse burning survives a reload
Ent.reg('boom', { v: 1, q: { t: 20 },
  save: () => Boom.list.filter(d => d.own).map(d => ({ x: d.x, y: d.y, z: d.z, n: d.n, t: d.t })),
  load(rows) { for (const r of (rows || []).slice(0, BOOM.live)) if ([r.x, r.y, r.z, r.n, r.t].every(Number.isFinite)) Boom.add(r.x, r.y, r.z, r.n, Math.max(r.t, 3), true); },   // at least 3 s: the world has come up and the player sees it beep
});
