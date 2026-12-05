// ---------- walking (first or third person) + building ----------
const PW = .8, PH = 8.6, EYE = 8;   // half-width, height and eye height of the player (in 20 cm cells)
const PHC = 5.6, EYEC = 5, DUCK = .45;   // crouching: the height and the eye height of the body, and the share of the walking speed
const RUN = 1.8;   // running: the share of the walking speed (17 cells/s walking, about 31 running)
const TAP2 = .3;   // two presses of W (or ↑) closer than this (s) run, as in voxel games
const STEP = 2, KNEE = 2, HAND = 7;   // STEP: a ledge this high is walked onto without a jump; climbing: how high above the feet a foot can be put on a hold, and how high the hands reach
const REACH = 70;
// tools taken from the catalog (🧰): [picture, name]; how they work is in Tool (79_fire.js)
const TOOLS = { fire: ['🔥', tr('Зажигалка', 'Lighter')], flame: ['☄️', tr('Огнемёт', 'Flamethrower')], water: ['💦', tr('Водомёт', 'Water cannon')], boom: ['🧨', tr('Динамит', 'Dynamite')] };
// the offsets tried when an item does not fit where it is aimed: up to 5 cells away, the nearest first
const SNAP = (() => { const a = []; for (let z = -5; z <= 5; z++) for (let x = -5; x <= 5; x++) if (x || z) a.push([x, z]); return a.sort((p, q) => p[0] * p[0] + p[1] * p[1] - q[0] * q[0] - q[1] * q[1]); })();

const Build = {
  mode: 'look', blk: store.get('blk', { m: 0, c: '#e8e2d5' }), fill: false, pick: false, ghost: null, sel: null, hit: null, area: false, reg: null,
  dig: clamp(store.get('dig', 1) | 0, 1, 8),   // pickaxe size: it digs dig×dig×dig cells per action
  reset() { this.mode = 'look'; this.ghost = null; this.sel = null; Hist.reset(); if (typeof HistPanel !== 'undefined') HistPanel.hide(); this.pick = false; this.reg = null; },
  // area between two corners (stretched in height) → [x0,y0,z0,x1,y1,z1]
  regBox() {
    const r = this.reg; if (!r || !r.a) return null; const a = r.a, b = r.b || r.a;
    let y0 = Math.min(a[1], b[1]), y1 = Math.max(a[1], b[1]); if (r.ext > 0) y1 += r.ext; else y0 += r.ext;
    return [Math.min(a[0], b[0]), y0, Math.min(a[2], b[2]), Math.max(a[0], b[0]), y1, Math.max(a[2], b[2])];
  },
  // the volume the pickaxe removes: a cube that starts at the face that was hit and goes into the surface, centred on the other two axes
  digBox(hit) {
    const n = this.dig, h = (n - 1) >> 1, lo = (c, d) => d > 0 ? c - n + 1 : d < 0 ? c : c - h;
    const x = lo(hit.x, hit.nx), y = lo(hit.y, hit.ny), z = lo(hit.z, hit.nz);
    return [x, y, z, x + n - 1, y + n - 1, z + n - 1];
  },
  setDig(n) { n = clamp(n | 0, 1, 8); if (n === this.dig) return; this.dig = n; store.set('dig', n); Walk.refreshSub(); },
  regApply() {
    const bx = this.regBox(), w = Walk.w; if (!bx) return;
    const n = (bx[3] - bx[0] + 1) * (bx[4] - bx[1] + 1) * (bx[5] - bx[2] + 1); if (n > 60000) return toast(tr('😅 Слишком большая область', '😅 The area is too large'));
    const id = this.mode === 'del' ? 0 : w.bid(this.blk.m, this.blk.c), cells = [];
    for (let y = bx[1]; y <= bx[4]; y++) for (let z = bx[2]; z <= bx[5]; z++) for (let x = bx[0]; x <= bx[3]; x++) {
      const cur = w.get(x, y, z);
      if (this.mode === 'add') { if (!cur && !w.solid(x, y, z) && !Walk.overlaps(x, y, z, 1, 1, 1)) cells.push([x, y, z, id]); }
      else if (cur) cells.push([x, y, z, id]);
    }
    const k = this.setBlocks(cells, bx); this.reg = null; Walk.refreshActs(); toast(k ? tr('✅ Блоков: ', '✅ Blocks: ') + k : tr('Ничего не изменилось', 'Nothing changed'));
  },
  // --- history (see 68_hist.js): every edit of the world is a command; exec does it and remembers it, push remembers one that is already done ---
  exec(c) { Hist.exec(Walk.w, c); this.histed(true); },
  push(c) { Hist.push(c); this.histed(true); },
  histed(fresh) {
    if (this.sel && !Walk.w.insts.includes(this.sel)) this.select(null);
    Save.touch(); Walk.refreshHist(); if (typeof HistPanel !== 'undefined') { if (fresh) HistPanel.hide(); else HistPanel.render(); }
  },
  // bx: in the hands of the pickaxe and of the brush, the box the tool works on. A THING IS MATTER (docs/ARCHITECTURE.md): the cubes of
  // the things in it go the way of the blocks in it (taken, or made of the block in the hand), as steps of the same command, and what is
  // left of a thing is the thing it was (Cmd.recut). T: [[thing, the numbers of its cubes], …] named by the caller
  setBlocks(cells, bx, T) {
    const w = Walk.w, rec = [], md = this.mode;
    for (const [x, y, z, id] of cells) { const old = w.get(x, y, z); if (old !== id && w.inb(x, y, z)) rec.push([x, y, z, old, id]); }
    T = T || [];
    if (bx && (md === 'del' || md === 'paint')) for (const i of w.insts) {
      if (!i || !i.it || !i.it.model) continue; const b = Cmd.ibox(i); if (b[0] > bx[3] || b[3] < bx[0] || b[1] > bx[4] || b[4] < bx[1] || b[2] > bx[5] || b[5] < bx[2]) continue;
      const Q = [], B = Cmd.cells(w, i, [], Q), q = []; for (let j = 0; j < Q.length; j++) { const x = B[j * 4], y = B[j * 4 + 1], z = B[j * 4 + 2]; if (x >= bx[0] && x <= bx[3] && y >= bx[1] && y <= bx[4] && z >= bx[2] && z <= bx[5]) q.push(Q[j]); }
      if (q.length) T.push([i, q]);
    }
    let C = null, at = rec[0] || null; const N = [];
    for (const [i, q] of T) { const n = Cmd.recut(i, q, md === 'paint' ? [this.blk.c, this.blk.m] : null); if (n === i) continue; if (!C) C = Cmd.blocks(md, rec); Cmd.swap(C, w, i, n, 0, q.length); if (n && md === 'del') N.push(n); if (!at) at = [i.x + i.d[0] / 2 - .5, i.y + i.d[1] / 2 - .5, i.z + i.d[2] / 2 - .5]; }
    if (!C && rec.length) C = Cmd.blocks(md, rec);
    if (C) {
      if (C.tq) C.grow(C.rec.length); this.exec(C);
      // (a part of a thing the pickaxe cut off from what held it comes down as cubes, rows of the same command)
      if (N.length) { const from = C.rec.length; for (const n of N) Crash.shed(w, n, C); if (C.rec.length > from) C.grow(from); }
      // (taken from somebody else's house: the builders put it back later, 79_fix.js through the command; a pickaxe does not call the
      // police, 79_law.js harm)
      Sfx.play(md === 'del' ? 'break' : md === 'paint' ? 'paint' : 'block', [at[0] + .5, at[1] + .5, at[2] + .5]);
    }
    return C ? rec.length + C.tq : 0;
  },
  undoLast() {
    const c = Hist.undo(Walk.w); if (!c) return toast(tr('Нечего отменять', 'Nothing to undo'));
    this.histed(); toast('↩️ ' + c.n, 1500);
  },
  redo() {
    const c = Hist.redo(Walk.w); if (!c) return toast(tr('Нечего возвращать', 'Nothing to redo'));
    this.histed(); toast('↪️ ' + c.n, 1500);
  },
  // the world after k steps of the history (the panel: a look at a step before it is chosen); the view turns to the place of the change
  travel(k, look) {
    Hist.go(Walk.w, k); this.histed();
    const c = Hist.list[Math.max(0, Hist.at - 1)], p = Walk.p; Walk.histBox = look && c ? c.box : null;
    if (look && c && !VR.two) {
      const b = c.box, dx = (b[0] + b[3] + 1) / 2 - p.x, dy = (b[1] + b[4] + 1) / 2 - Walk.eyeY, dz = (b[2] + b[5] + 1) / 2 - p.z, d = Math.hypot(dx, dz);
      if (d + Math.abs(dy) > 1) { const o = HistPanel.isOpen() ? HistPanel.aim() : [0, 0]; p.yaw = Math.atan2(dx, dz) + o[0]; p.pitch = clamp(Math.atan2(dy, d) + o[1], -1.5, 1.5); }
    }
  },
  // surface fill: connected blocks of the same kind in the plane of the face, with that face open
  flood(hit, id) {
    const w = Walk.w, src = hit.id, out = [], seen = new Set(), st = [[hit.x, hit.y, hit.z]];
    const dirs = hit.nx ? [[0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]] : hit.ny ? [[1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1]] : [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0]];
    while (st.length && out.length < 30000) {
      const [x, y, z] = st.pop(), k = x + ',' + y + ',' + z;
      if (seen.has(k)) continue; seen.add(k);
      if (w.get(x, y, z) !== src) continue;
      const f = w.get(x + hit.nx, y + hit.ny, z + hit.nz); if (f && w.transp[f] === 0) continue;
      out.push([x, y, z, id]);
      for (const d of dirs) st.push([x + d[0], y + d[1], z + d[2]]);
    }
    return out;
  },
  tap(hit) {
    const w = Walk.w;
    Fp.act();   // the hand reaches out or swings its tool (79_fp.js)
    if (hit && hit.art && this.mode === 'look') return Art.tap(hit.art);   // a thing lying about: take it, open a chest (79_art.js)
    if (this.mode === 'art') return Art.use(hit);   // the thing in the hand does what it does
    if (hit && hit.crt) return Fauna.tap(hit.crt, this.mode);
    if (hit && hit.npc) return Town.tap(hit.npc);
    if (this.mode === 'look') { const i = hit ? (hit.winst || (hit.inst ? w.insts[hit.inst - 1] : null)) : null; this.select(i); if (Use.can(i)) Use.tap(i); return; }   // curtains, blinds, lamps and light switches also answer a tap
    if (TOOLS[this.mode]) return Tool.use(this.mode, hit);
    if (this.mode === 'place') { if (hit && !hit.winst) { this.ghost.pin = hit; this.ghost.off = [0, 0, 0]; Walk.refreshActs(); } return; }
    if (!hit) return;
    if (this.pick) {   // the pipette takes the block it points at; of a thing, the block its cube there is made of
      let pc = hit.id ? w.pal[hit.id] : null; const i = pc ? null : hit.thing || (hit.inst ? w.insts[hit.inst - 1] : null);
      if (i) { const B = Cmd.cells(w, i); for (let q = 0; q < B.length && !pc; q += 4) if (B[q] === hit.x && B[q + 1] === hit.y && B[q + 2] === hit.z) pc = w.pal[B[q + 3]]; }
      if (pc) { this.blk = { m: pc[0], c: pc[1] }; store.set('blk', this.blk); this.pick = false; Walk.refreshSub(); toast(tr('💉 Блок взят', '💉 Block picked')); } return;
    }
    if (this.area) { // picking an area with two taps
      const c = this.mode === 'add' ? [hit.x + hit.nx, hit.y + hit.ny, hit.z + hit.nz] : [hit.x, hit.y, hit.z];
      if (!this.reg || this.reg.b) this.reg = { a: c, b: null, ext: 0 }; else this.reg.b = c;
      Walk.refreshActs(); return;
    }
    if (this.mode === 'add') {
      const x = hit.x + hit.nx, y = hit.y + hit.ny, z = hit.z + hit.nz;
      if (!w.inb(x, y, z) || w.solid(x, y, z)) return;
      if (Walk.overlaps(x, y, z, 1, 1, 1)) return toast(tr('🙃 Тут стоишь ты', '🙃 You are standing here'));
      this.setBlocks([[x, y, z, w.bid(this.blk.m, this.blk.c)]]);
    } else if (this.mode === 'del') {   // the pickaxe takes the cubes in its box: blocks of the world and cubes of things alike (setBlocks)
      const bx = this.dig > 1 ? this.digBox(hit) : [hit.x, hit.y, hit.z, hit.x, hit.y, hit.z], cells = [];
      for (let y = bx[1]; y <= bx[4]; y++) for (let z = bx[2]; z <= bx[5]; z++) for (let x = bx[0]; x <= bx[3]; x++) if (w.get(x, y, z)) cells.push([x, y, z, 0]);
      this.setBlocks(cells, bx);
    } else if (this.mode === 'paint') {
      const id = w.bid(this.blk.m, this.blk.c), i = hit.id ? null : hit.thing || (hit.inst ? w.insts[hit.inst - 1] : null);
      if (i) {   // the cube of a thing is made of the block in the hand; with the fill, every cube of the thing in the colour of that one
        const Q = [], B = Cmd.cells(w, i, [], Q), m = i.it.model; let q = []; for (let j = 0; j < Q.length; j++) if (B[j * 4] === hit.x && B[j * 4 + 1] === hit.y && B[j * 4 + 2] === hit.z) q.push(Q[j]);
        if (this.fill && q.length) { const v = m.body[q[0]]; q = []; for (let k = 0; k < m.body.length; k++) if (m.body[k] === v) q.push(k); }
        if (q.length) this.setBlocks([], null, [[i, q]]); return;
      }
      if (!hit.id) return;
      this.setBlocks(this.fill ? this.flood(hit, id) : [[hit.x, hit.y, hit.z, id]]);
    }
  },
  select(inst) { this.sel = inst || null; Walk.refreshActs(); },
  // --- furniture ---
  startPlace(it, slots, moving, h) {
    const f = Walk.cam.f, base = moving ? moving.r : Math.abs(f[0]) > Math.abs(f[2]) ? (f[0] > 0 ? 1 : 3) : (f[2] > 0 ? 2 : 0);
    this.ghost = { it, slots: slots ? slots.map(s => s.slice()) : defSlots(it), base, rot: 0, h: moving ? moving.h : h ? 1 : 0, pin: null, off: [0, 0, 0], moving: moving || null, inst: null, ok: false };
    this.sel = null; Walk.setMode('place');
  },
  updGhost(hit) {
    const g = this.ghost, w = Walk.w, h = g.pin || (hit && !hit.winst ? hit : null);
    if (!h) { g.inst = null; return; }
    const it = g.it, anc = it.meta.anchor;
    let r = (g.base + g.rot) & 3;
    if (anc === 'wall' && h.ny === 0) r = ((h.nz > 0 ? 0 : h.nx < 0 ? 1 : h.nz < 0 ? 2 : 3) + g.rot) & 3;
    const d = instDims(it, r, g.h), cw = d[0], ch = d[1], cd = d[2], cx = h.x + h.nx, cy = h.y + h.ny, cz = h.z + h.nz;
    let x = h.nx > 0 ? cx : h.nx < 0 ? cx - cw + 1 : cx - (cw >> 1), z = h.nz > 0 ? cz : h.nz < 0 ? cz - cd + 1 : cz - (cd >> 1), y = cy;
    if (h.ny < 0) y = cy - ch + 1;
    else if (anc === 'ceil') { let yy = cy; while (yy < w.sy && !w.solid(cx, yy, cz)) yy++; if (yy < w.sy) y = yy - ch; }
    else if (h.ny === 0) { if (anc === 'wall') y = cy - (ch >> 1); else while (y > 0 && !w.solid(cx, y - 1, cz)) y--; }
    x += g.off[0]; y += g.off[1]; z += g.off[2];
    // A spot is good when the item fits there and stays on the player's side of the aimed surface: its box holds the free cell in front
    // of the aimed face, or a straight line reaches the box both from that cell and from the eye (the eye only while the spot follows
    // the crosshair: a pinned spot does not depend on where the player went). A spot behind a wall, under a roof or beyond a fence fails.
    const free = !g.off[0] && !g.off[1] && !g.off[2], eye = Walk.cam.eye;
    const sight = (X, Z, ox, oy, oz) => {   // a few cells of the box: its corners and middles
      for (let a = 0; a < 3; a++) { const i = a ? a > 1 ? cw - 1 : cw >> 1 : 0; if (a && i === (a > 1 ? cw >> 1 : 0)) continue;
        for (let b = 0; b < 3; b++) { const j = b ? b > 1 ? ch - 1 : ch >> 1 : 0; if (b && j === (b > 1 ? ch >> 1 : 0)) continue;
          for (let c = 0; c < 3; c++) { const k = c ? c > 1 ? cd - 1 : cd >> 1 : 0; if (c && k === (c > 1 ? cd >> 1 : 0)) continue;
            const tx = X + i + .5 - ox, ty = y + j + .5 - oy, tz = Z + k + .5 - oz, l = Math.hypot(tx, ty, tz), hh = w.raycast(ox, oy, oz, tx / l, ty / l, tz / l, l, 0);
            if (!hh || hh.t >= l - .01) return true;
          } } }
      return false;
    };
    const seen = (X, Z) => (cx >= X && cx < X + cw && cy >= y && cy < y + ch && cz >= Z && cz < Z + cd) || (sight(X, Z, cx + .5, cy + .5, cz + .5) && (!!g.pin || sight(X, Z, eye[0], eye[1], eye[2])));
    const fits = (X, Z) => w.canPlace(it, X, y, Z, r, 0, g.h) && (it.meta.walk || !Walk.overlaps(X, y, Z, cw, ch, cd));
    const good = (X, Z) => fits(X, Z) && (!free || seen(X, Z));   // a spot moved by hand with the arrows is the player's own choice
    if (free && !good(x, z)) { // "snapping": the nearest good spot nearby (at a wall, in a corner)
      for (const o of SNAP) if (good(x + o[0], z + o[1])) { x += o[0]; z += o[1]; break; }
    }
    // placing on furniture: lower it to the real surface (a table is 75 cm, a cell is 20 cm)
    let vo = 0;
    if (h.ny > 0 && h.inst && !g.off[1]) { const sup = w.insts[h.inst - 1]; if (sup) { const tv = topVoxel(sup, h.x, h.z) - y * 4; if (tv < 0 && tv > -4) vo = tv; } }
    if (!g.inst) g.inst = makeInst(it, x, y, z, r, g.slots, vo, g.h);
    else if (g.inst.x !== x || g.inst.y !== y || g.inst.z !== z || g.inst.r !== r || g.inst.vo !== vo || g.inst.h !== g.h) { g.inst.x = x; g.inst.y = y; g.inst.z = z; g.inst.r = r; g.inst.h = g.h; g.inst.d = d; g.inst.vo = vo; instMatrix(g.inst.M, it, x, y, z, r, vo, g.h); }
    g.ok = good(x, z);
  },
  confirm() {
    const g = this.ghost; if (!g || !g.inst) return toast(tr('🎯 Наведи на место', '🎯 Aim at a spot'));
    if (!g.ok) { Sfx.play('err'); return toast(tr('🚫 Сюда не помещается', "🚫 It doesn't fit here")); }
    Sfx.play('ok');
    if (g.it.meta.animal && Walk.w.inf && !g.moving) { const d = g.inst.d; Fauna.adopt(g.it, g.inst.x + d[0] / 2, g.inst.y, g.inst.z + d[2] / 2, [0, -Math.PI / 2, Math.PI, Math.PI / 2][g.inst.r], g.slots); g.pin = null; g.off = [0, 0, 0]; Walk.refreshActs(); return toast(tr('{0} теперь живёт здесь', '{0} lives here now', (g.it.meta.emoji || '🐾') + ' ' + g.it.name)); }
    const inst = makeInst(g.it, g.inst.x, g.inst.y, g.inst.z, g.inst.r, g.slots, g.inst.vo, g.inst.h);
    if (g.moving) { Walk.w.addInst(inst); this.push(Cmd.mov(inst, g.moving)); this.ghost = null; Walk.setMode('look'); this.select(inst); }   // the old one was taken out when the move began
    else { this.exec(Cmd.add(inst)); g.pin = null; g.off = [0, 0, 0]; Walk.refreshActs(); }
    Save.touch();
  },
  cancel() { const g = this.ghost; if (g && g.moving) Walk.w.addInst(g.moving); this.ghost = null; Walk.setMode('look'); },
  rotate() { if (this.ghost) this.ghost.rot = (this.ghost.rot + 1) & 3; },
  nudge(k) {
    const g = this.ghost; if (!g) return;
    if (!g.pin) { if (!this.hit || this.hit.winst) return; g.pin = this.hit; Walk.refreshActs(); }
    const c = Walk.cam, ax = v => Math.abs(v[0]) > Math.abs(v[2]) ? [Math.sign(v[0]), 0] : [0, Math.sign(v[2])];
    const r = ax(c.r), f = ax(c.f);
    if (k === 'l') { g.off[0] -= r[0]; g.off[2] -= r[1]; } else if (k === 'r') { g.off[0] += r[0]; g.off[2] += r[1]; }
    else if (k === 'f') { g.off[0] += f[0]; g.off[2] += f[1]; } else if (k === 'b') { g.off[0] -= f[0]; g.off[2] -= f[1]; }
    else if (k === 'u') g.off[1]++; else if (k === 'd') g.off[1]--;
  },
  unpin() { if (this.ghost) { this.ghost.pin = null; this.ghost.off = [0, 0, 0]; Walk.refreshActs(); } },
  moveSel() { const i = this.sel; if (!i) return; Walk.w.removeInst(i); this.startPlace(i.it, i.slots, i); },
  copySel() { const i = this.sel; if (i) this.startPlace(i.it, i.slots, null, i.h); },
  // The selected item one step bigger or smaller along an axis of its own (k: 0 width, 1 height, 2 depth; see meta.rs). It grows evenly
  // to both sides (a cell at a time, so the sides take turns; curtains stay in the middle of their window) and from the floor up or, on
  // a wall and under a ceiling, from its top down. If that does not fit, it grows to one side only; if nothing fits, nothing changes.
  rsAxes(i) { const b = i && (i.it.base || i.it), rs = b && b.meta && b.meta.rs; return rs && b.def ? [0, 1, 2].filter(k => rs['whd'[k]]) : []; },
  resize(k, dir) {
    const i = this.sel, w = Walk.w; if (!i || !this.rsAxes(i).includes(k)) return;
    const b = i.it.base || i.it, q = b.meta.rs['whd'[k]], sz = i.it.meta.size.slice(); sz[k] += dir * (q[2] || 4);
    const it = Lib.sized(b, sz); if (it === i.it) return Sfx.play('err');
    const d0 = i.d, d1 = instDims(it, i.r, i.h), idx = w.insts.indexOf(i) + 1;
    const mid = (x, n0, n1) => { if (n0 === n1) return [x]; const v = 2 * x + n0 - n1, a = v % 2 ? n1 % 2 ? Math.floor(v / 2) : Math.ceil(v / 2) : v / 2; return [a, v % 2 ? 2 * Math.floor(v / 2) + 1 - a : a, x, x + n0 - n1].filter((c, j, l) => l.indexOf(c) === j); };
    const X = mid(i.x, d0[0], d1[0]), Z = mid(i.z, d0[2], d1[2]), Y = d0[1] === d1[1] ? [i.y] : it.meta.anchor === 'floor' ? [i.y] : [i.y + d0[1] - d1[1], i.y];
    let at = null;
    for (const y of Y) { for (const x of X) { for (const z of Z) if (w.canPlace(it, x, y, z, i.r, idx, i.h) && (it.meta.walk || !Walk.overlaps(x, y, z, d1[0], d1[1], d1[2]))) { at = [x, y, z]; break; } if (at) break; } if (at) break; }
    if (!at) { Sfx.play('err'); return toast(tr('🚫 Сюда не помещается', "🚫 It doesn't fit here")); }
    if (Sit.on && Sit.on.inst === i) Sit.end();
    const n = makeInst(it, at[0], at[1], at[2], i.r, i.slots, i.vo, i.h); n.on = i.on; n.use = i.use; instColors(n); if (i.inside) n.inside = i.inside;
    const last = Hist.at === Hist.list.length ? Hist.list[Hist.at - 1] : null;
    if (last && last.rz && last.rz[0] === i) { w.removeInst(i); w.addInst(n); Hist.list[Hist.at - 1] = Cmd.rsz(n, last.rz[1]); this.histed(true); } else this.exec(Cmd.rsz(n, i));
    { const j = Use.act.indexOf(i); if (j >= 0) Use.act[j] = n; }
    Sfx.play('ok'); Save.touch(); this.select(n);
  },
  delSel() { const i = this.sel; if (!i) return; Sfx.play('break', i); this.exec(Cmd.del(i)); },
};

// flying speed steps (×26 cells/s): ×16 ≈ 83 m/s
const FLY_SPEEDS = [.5, 1, 2, 3, 4, 6, 8, 12, 16];
const ARRIVE_S = 6, ARRIVE_MS = 8, ARRIVE_TOWN = 300;   // seconds at most that a body put into a world waits for its ground (Walk.arriving); ms of a frame of the wait for the columns of that ground
const ARRIVE_SHARE = .25, ARRIVE_SLOW = 60;   // the plan a body waits for gets this share of the time since the last frame of the wait, at most so many ms (Walk.arrMs): where the frames are slow anyway the wait is counted in seconds, not in frames
// how fast the world clock runs (menu ☰ → World): ×1 is the normal day of 24 minutes, ×120 a day in 12 seconds. Only the pace of the clock
// changes: the world at a given moment of it is the same at any speed, so everything planned by the clock (sun, weather, flights, traffic,
// residents, eruptions, water life) keeps its course and determinism. Not saved: a world always opens at the normal pace
const TIME_SPEEDS = [1, 2, 4, 8, 15, 30, 60, 120];
// the names of the plain places of the land, as the hint line says them (Walk.where) and the book of finds lists them
const PLACE_UI = {
  nb: tr('🏘️ Соседи', '🏘️ Neighbours'), street: tr('🛣️ Улица', '🛣️ Street'), water: tr('💧 Вода', '💧 Water'), summit: tr('🏔️ Вершина', '🏔️ Summit'),
  mount: tr('⛰️ Горы', '⛰️ Mountains'), beach: tr('🏖️ Пляж', '🏖️ Beach'), forest: tr('🌲 Лес', '🌲 Forest'), meadow: tr('🌿 Луг', '🌿 Meadow'),
};
const Walk = {
  w: null, cam: new Camera(), p: null, joy: [0, 0], joyId: null, jr: false, runL: false, runK: 0, keys: {}, hud: null, eyeY: 0, fvy: 0, pending: null, actT: 0, roomT: 0, stepD: 0, vis: [], grid: [0, 0, 0, 0], ro: { grid: null, light: null, fogR: 0 },
  tp: store.get('tp', 0), tpD: 0, me: null, ride: null, body: false, tpP: [0, 0, 0], tpL: null, tpZ: store.get('tpz', 1),   // third person: on/off, camera distance now, the player's body, the vehicle the player sits in (set by the vehicle code)
  fov: 84, zm: store.get('zm', null), zmL: .35, lh: store.get('lh', 0), st: store.get('st', null), mtab: store.get('mtab', 'w'), planet: store.get('planet', 1) ? 1 : 0, foc: null, fhit: null, focT: 0, fc: null, petOn: false, sens: store.get('sens', 1), fspd: store.get('fspd', 1), dayT: 0, tk: 1, dayK: .25, _night: false, helpOn: false,
  enter(w, saved) {
    this.w = w; w.initOcc(); Game.state = 'walk';
    const s = (saved && saved.player) || w.meta.spawn;
    this.p = { x: s.x, y: s.y, z: s.z, vy: 0, yaw: s.yaw || 0, pitch: s.pitch || 0, ground: false, fly: false };
    this.duck = false; this.okP = null; this.arr = { t0: now(), n: 0 }; this.eyeY = this.p.y + (this.p.duck ? EYEC : EYE); this.joy = [0, 0]; this.jr = this.runL = false; this.runK = 0; this.keys = {}; this.ride = null; Sit.reset(); Jam.reset(); Taxi.reset(); Under.reset(); this.tpD = 0; this.tpL = null; if (this.me) this.me.yaw = this.p.yaw;
    Lock.reset();   // the world tick starts at 0 (71_lock.js)
    this.pending = saved && saved.insts ? saved.insts.slice() : null;
    Wind.world(w.seed); Wx.reset(w); this.dayT = 2 * HOUR_S; this.tk = 1;   // a new world starts at 9:00, a saved one restores its clock in Ent.load
    Finds.reset(w); Fauna.reset(w, saved && saved.fauna); Town.reset(w); Ice.reset(w); Ent.load(saved && saved.ent || null, w, saved && 'mine' in saved ? saved.mine : undefined);
    // the HUD outlives a game: panels open at the last exit (☰ menu, big map) must not greet the next one
    this.buildHud(); this.shut(); this.hud.classList.remove('hidden'); this.hud.classList.toggle('lh', !!this.lh); Build.reset(); this.refreshHist(); this.foc = null; this.setSlot(); this.setMode('look');
    this.setZoom(this.zm == null ? (this.tp ? clamp((this.tpZ - .4) / 2.6, .08, 1) : 0) : this.zm);
    this._night = false; this.syncButtons(); Net.entered(); Net.ui();
    if (Mouse.desk && Mouse.can()) { if (!store.get('ml')) toast(tr('🖱️ Клик по миру захватывает мышь · WASD — ходить · E — действие', '🖱️ Click the world to capture the mouse · WASD to walk · E to use'), 5000); }   // a computer: the hint stays until the mouse has been captured once
    else if (!saved) toast(tr('🕹️ Слева — ходить, справа — смотреть', '🕹️ Left side — move, right side — look'), 3500);
  },
  // 🌙 / 🌞: the clock jumps forward to the next nightfall or morning (the day and night cycle itself never stops)
  setNight(n) {
    const h0 = Life.hourOf(this.dayT); this.dayT = n ? DAY_S + .01 : 0; Life.T += (Life.hourOf(this.dayT) - h0 + 24) % 24;
    this._night = !!n; this.dayK = 2.5; if (this.hud) this.syncButtons();
  },
  get night() { return this._night; }, set night(v) { if (!!v !== this._night) this.setNight(v); },   // assigning it (tools, old code) is the same jump
  // the pace of the world clock (TIME_SPEEDS); the slider of an open menu follows unless a finger holds it
  setTk(k) {
    k = TIME_SPEEDS.indexOf(+k) >= 0 ? +k : 1; if (k === this.tk) return; this.tk = k; if (!this.hud) return;
    const r = $('[data-rng=tk]', this.hud); if (r && document.activeElement !== r) r.value = TIME_SPEEDS.indexOf(k);
    const b = $('[data-rv=tk]', this.hud); if (b) b.textContent = this.rngLabel('tk');
  },
  // 🌙 / 🌞 of an open menu: the picture of what a tap brings (nightfall flips it without rebuilding the menu, a slider may be held)
  nightBtn() { const b = this.hud && $('#menu [data-act=night]', this.hud); if (b) { b.textContent = this.night ? '🌞' : '🌙'; b.title = loc(this.night ? tr('День', 'Day') : tr('Ночь', 'Night')); } },
  // ↩️ and ↪️ are dim while there is nothing to undo or to return (they never hide: a button must not move under a finger that taps it again)
  refreshHist() { const h = this.hud; if (!h) return; $('[data-act=undo]', h).classList.toggle('off', !Hist.at); $('[data-act=redo]', h).classList.toggle('off', Hist.at >= Hist.list.length); },
  syncButtons() {
    this.refreshActs(); if (!$('#menu', this.hud).classList.contains('hidden')) this.menu(1);
  },
  // "Nearer, farther": one axis instead of a field of view slider and a third person switch. Below zero the eyes zoom in like
  // binoculars, zero is the player's own eyes, above zero the camera leaves the head and backs away (see third()).
  setZoom(v, fin) {
    v = clamp(v, -1, 1); if (Math.abs(v) < .06) v = 0;
    this.zm = v; this.tp = v > 0 ? 1 : 0; if (v > 0) { this.tpZ = .4 + 2.6 * v; this.zmL = v; }
    this.fov = v < 0 ? 84 - 54 * -v : 84;
    if (fin) { store.set('zm', Math.round(v * 100) / 100); store.set('tp', this.tp); }
    if (this.hud) for (const b of $$('#zoom .zb', this.hud)) b.classList.toggle('on', +b.dataset.z === Math.sign(v));
  },
  // The seventh hand: the last thing taken from the catalog, a tool ({ t }) or a piece of furniture ({ i, s }: its id and colours)
  setSlot(s) {
    if (s) { this.slot = s; store.set('slot', s); } else s = this.slot = this.slot || store.get('slot', { t: 'fire' });
    const b = this.hud && $('#tools [data-slot]', this.hud); if (!b) return;
    const it = s.i && Lib.byId[s.i];
    if (s.t && TOOLS[s.t]) { b.dataset.mode = s.t; delete b.dataset.act; b.textContent = TOOLS[s.t][0]; }
    else { delete b.dataset.mode; b.dataset.act = 'rc'; b.textContent = it && it.meta && it.meta.emoji || '🪑'; }
    b.classList.toggle('on', !!s.t && Build.mode === s.t);
  },
  // a piece of furniture was taken from the catalog: it is the newest of the recent ones and sits in the seventh hand
  took(it, slots) {
    const r = this.recent = (this.recent || store.get('rct', [])).filter(id => id !== it.id); r.unshift(it.id); r.length = Math.min(r.length, 12); store.set('rct', r);
    this.setSlot({ i: it.id, s: slots ? slots.map(x => x.slice()) : null });
  },
  // What the green button does right now, and the petals around it. One place decides it for the screen, the keyboard (E) and the mouse:
  // e — the picture, l — the caption above the button, a — the action of a press, hold — a held key instead (block tools repeat),
  // pet — [action, picture, class] of the petals a long press opens, i — the piece of furniture it is about.
  focus() {
    const B = Build;
    if (B.mode === 'place') { const g = B.ghost; return { e: '✅', a: 'ok', pet: [['rot', '🔄', ''], ['r45', '↗️', g && g.h ? 'on' : ''], ...(g && g.pin ? [['unpin', '🎯', '']] : []), ['esc', '❌', 'red']] }; }
    { const af = Art.focus(); if (af) return af; }   // looking through something, a thing in the hand or under the crosshair (79_art.js)
    if (B.mode !== 'look') return B.area && B.reg ? { e: '✅', a: B.reg.b ? 'r-ok' : '' } : { e: TOOLS[B.mode] ? TOOLS[B.mode][0] : { add: '🧱', del: '⛏️', paint: '🎨' }[B.mode], hold: 'act' };
    { const am = Arm.focus(); if (am) return am; }   // working the arm of a crane or a fire engine: the hook, the water (79_arm.js)
    const lab = Drive.btn() || Plane.btn() || Ships.btn() || Jam.btn(B.sel) || Leash.btn() || Pen.btn() || Under.btn() || Sit.btn(); let m = null;
    if (lab) { const q = /data-act="([^"]+)">([\s\S]*?)<\/button>/.exec(lab); m = { a: q[1], l: q[2], e: loc(q[2]).split(' ')[0] }; }
    if (m && (m.a === 'leash' || m.a === 'hatch') && !B.sel) return m;   // looking at a pet: the leash, not the furniture behind it (79_leash.js); on a manhole: down it (35_under.js)
    const i = B.sel || (this.ride || Sit.on ? null : this.foc);
    if (i) {
      const pet = Net.ro || Law.ro() ? null : [['move', '✋', ''], ['color', '🎨', ''], ['copy', '📋', ''], ['del', '🗑️', 'red']], l = i.it.meta.emoji + ' ' + esc(i.it.name);
      // the seat, the instrument or the vehicle nearby is offered only when it is this very piece: looking at a table next to a chair is about the table
      const mine = m && (this.ride || Sit.on || (m.a === 'jam' ? (B.sel ? !!JAM[i.it.id] : Jam.near === i) : m.a === 'sit' ? Sit.near && Sit.near.inst === i : Drive.near && Drive.near.inst === i));
      return mine ? { ...m, pet, i } : Use.can(i) ? { e: '👆', a: 'use', l, pet, i } : { e: '✋', a: Net.ro || Law.ro() ? '' : 'move', l, pet, i };
    }
    return m || { e: '👆', a: '' };
  },
  // the crosshair looks at a piece of furniture: the green button offers it without a tap
  aim() {
    const B = Build; let i = null;
    if (B.mode === 'look' && !B.sel && !this.ride && !Sit.on && !Jam.on && !Me.on) {
      const h = this.fhit = this.pick(innerWidth / 2, innerHeight / 2, false);
      if (h) i = h.winst || (h.inst ? this.w.insts[h.inst - 1] : null) || null;
    }
    if (i !== this.foc) { this.foc = i; this.refreshActs(); }
  },
  // the petals: a fan of round buttons around the green one, towards the middle of the screen and upwards
  pet(on) {
    const P = $('#pet', this.hud), f = this.fc, gb = $('#acts .go', this.hud);
    if (!on || !f || !f.pet || !gb) { P.classList.add('hidden'); P.innerHTML = ''; this.petOn = false; this.hud.classList.remove('pet'); return; }
    const g = gb.getBoundingClientRect(), H = this.hud.getBoundingClientRect(), n = f.pet.length, R = g.width * 1.75, sx = this.lh ? 1 : -1;
    P.innerHTML = f.pet.map((q, k) => { const an = (n > 1 ? k / (n - 1) : .5) * Math.PI / 2; return `<button class="btn${q[2] ? ' ' + q[2] : ''}" data-act="${q[0]}" style="left:${Math.round(g.left + g.width / 2 - H.left + sx * Math.cos(an) * R)}px;top:${Math.round(g.top + g.height / 2 - H.top - Math.sin(an) * R)}px">${q[1]}</button>`; }).join('');
    P.classList.remove('hidden'); this.petOn = true; this.hud.classList.add('pet'); Mouse.unlock();
  },
  // The HUD is laid out by measuring, not by fixed numbers: the tool rows at the bottom wrap on a narrow screen, so their height is only known at run time.
  // 1. #acts (jump, the tool action, the vehicle button, the placing pad) rises above every bottom button that shares its columns.
  // 2. #vert (fly up / down) moves up out of the way of #acts; with no room left under the top right row it sits to the left of #acts.
  // 3. On a landscape screen the hint next to ☰ ends where the top right row begins.
  // 4. The wings beside crouch move up beside the jump or the green button when the bottom rows reach them (see below).
  // 5. #zoom (🎥 👁️ 🔭) stands a third of the way down; when #acts cannot fit under it even at half its size (a small phone whose tool
  //    rows wrap, ⛏️ with its options), it moves up to just under the buttons and the minimap above it.
  layoutHud() {
    const h = this.hud; if (!h || !h.offsetParent) return;
    const mm = $('#mm', h); if (mm && this.hudRO && this.hudMM !== mm) { this.hudMM = mm; this.hudRO.observe(mm); }   // the minimap joins the HUD later
    const box = e => e.getBoundingClientRect(), shown = r => r.width > 0 && r.height > 0, gap = 8, set = (e, k, v) => { if (e.style[k] !== v) e.style[k] = v; };
    const a = $('#acts', h), tl = $('#tl', h), zm = $('#zoom', h), H = box(h); set(zm, 'top', '');
    // what is in the way: only what can be seen. A box can keep its size while hidden (visibility: playing from above on the big map
    // hides the bottom rows and the top right row that way), and the column must not rise over buttons that are not there
    const seen = sel => [...h.querySelectorAll(sel)].filter(e => getComputedStyle(e).visibility !== 'hidden').map(box).filter(shown);
    const trb = seen('#tr>*'), tlb = seen('#tl .btn,#tl .mmw,#tl .mmz,#hint'), bot = seen('#bottom .btn,#bottom .digv');
    let top; const tops = () => { top = [...trb, ...tlb, ...seen('#zoom')]; }; tops();
    // the free span of the columns x0..x1: from under the top rows (the buttons, the minimap whatever its size, the hint) down to the top of the bottom rows
    const span = (x0, x1) => {
      let y0 = H.top + gap, y1 = 1e9;
      for (const r of top) if (r.right > x0 - gap && r.left < x1 + gap) y0 = Math.max(y0, r.bottom + gap);
      for (const r of bot) if (r.right > x0 - gap && r.left < x1 + gap) y1 = Math.min(y1, r.top - gap);
      return [y0, y1];
    };
    // the wings stand beside crouch, outside the column: they are placed after it, see below
    const N = a._n, wing = N && N[4].firstElementChild; if (wing) set(wing, 'translate', '');
    set(a, 'transform', ''); set(a, 'bottom', '');
    let ar = box(a);
    const place = (x0, x1) => {
      set(a, 'transform', ''); set(a, 'bottom', ''); ar = box(a);
      const [y0, y1] = span(x0, x1);
      if (y1 < 1e9) set(a, 'bottom', Math.round(H.bottom - y1) + 'px');
      let room = Math.min(y1, ar.bottom) - y0;   // a screen too short for the whole column: it shrinks towards its corner
      const zr = seen('#zoom')[0];
      if (ar.height * .5 > room && !zm.style.top && zr && zr.right > x0 - gap && zr.left < x1 + gap) {   // 5. the zoom column makes room
        const yt = Math.max(H.top + gap, ...[...trb, ...tlb].filter(r => r.right > zr.left - gap && r.left < zr.right + gap).map(r => r.bottom + gap));
        if (yt < zr.top) { set(zm, 'top', Math.round(yt - H.top) + 'px'); tops(); room = Math.min(y1, ar.bottom) - span(x0, x1)[0]; }
      }
      if (ar.height > room) set(a, 'transform', `scale(${Math.max(.5, room / ar.height).toFixed(3)})`);
      ar = box(a);
    };
    if (shown(ar)) place(ar.left, ar.right);
    // 4. The wings look for a free place: beside crouch (their own place), else beside the jump, else beside the green button,
    //    so a long row of the tool's options at the bottom (⛏️ ➖ 3×3×3 ➕ 📐) keeps its width; with no free place the column rises above the bottom rows.
    let wr = wing && box(wing);
    if (wr && shown(wr) && shown(ar)) {
      const k = ar.height / (a.offsetHeight || 1), cr = box(N[4].lastElementChild);
      const obst = [...top, ...bot, ...seen('#acts .xr .btn,#acts .xr .selname,#acts>.selname')];
      const free = r => r.top >= H.top + gap && r.left >= H.left && r.right <= H.right && !obst.some(o => o.left < r.right + gap / 2 && r.left < o.right + gap / 2 && o.top < r.bottom + gap / 2 && r.top < o.bottom + gap / 2);
      const at = [cr, box(N[3]), box(N[2])].filter(shown).map(t => t.bottom - cr.bottom).find(dy => free({ left: wr.left, right: wr.right, top: wr.top + dy, bottom: wr.bottom + dy }));
      if (at === undefined) { place(Math.min(ar.left, wr.left), Math.max(ar.right, wr.right)); wr = box(wing); }
      else if (at) set(wing, 'translate', `0 ${(at / k).toFixed(1)}px`);   // translate, not transform: a press still sinks the button
    }
    set(tl, 'maxWidth', innerWidth > innerHeight && trb.length && !this.lh ? Math.max(120, Math.round(Math.min(...trb.map(r => r.left)) - box(tl).left - gap)) + 'px' : '');
    if (this.petOn) this.pet(true);
  },
  exit() {
    // the picture of the world for the list: a fresh frame, taken as the player leaves
    try { Render.frame(now() / 1000, 0); Save.grab(); } catch (e) {}
    Net.left(); Lock.stop(); Me.close(); if (this.ride) Drive.exit(true); Jam.end(); Sit.end(); Save.now(); store.del('cur'); Save.id = Save.cp = null; if (Build.ghost) Build.cancel(); Sfx.wind(0); Sfx.rain(0); Sfx.deaf();
    Mouse.unlock(); this.shut(); this.hud.classList.add('hidden'); if (typeof Catalog !== 'undefined') Catalog.close(); Sky.reset(); Shadow.off();
    this.w.free(); this.w = null; Game.toStart();
  },
  // close the passing panels of the HUD (the open ☰ menu is no setting: it is never remembered between games)
  shut() { $('#menu', this.hud).classList.add('hidden'); this.helpOn = false; Finds.close(); if (typeof BigMap !== 'undefined' && BigMap.on) BigMap.close(true); },
  buildHud() {
    if (this.hud) return;
    const h = this.hud = el(`<div id="hud">
      <div id="look"></div><div id="joyb" class="hidden"><div id="joyk"></div></div><div id="cross"></div>
      <div id="tl"><div id="hint"></div></div>
      <div id="tr"><button class="btn" data-act="art-bag" data-k="I">🎒</button><button class="btn" data-act="menu">☰</button></div>
      <div id="zoom"><button class="zb" data-act="zv" data-z="1">🎥</button><button class="zb" data-act="zv" data-z="0">👁️</button><button class="zb" data-act="zv" data-z="-1">🔭</button></div>
      <div id="bottom"><div id="sub"></div><div id="tools">
        <button class="btn off" data-act="undo" data-long="hist" data-k="Z">↩️</button><button class="btn off" data-act="redo">↪️</button>
        <button class="btn" data-mode="look" data-k="1">👆</button><button class="btn" data-mode="del" data-k="3">⛏️</button><button class="btn" data-mode="paint" data-k="4">🎨</button>
        <button class="btn" data-mode="add" data-k="2">🧱<i class="sw"></i></button><button class="btn" data-slot="1" data-k="5"></button><button class="btn" data-act="cat" data-k="B">🛋️</button></div></div>
      <div id="acts"></div><div id="pet" class="hidden"></div>
      <div id="menu" class="px hidden"></div>
    </div>`);
    $('#ui').appendChild(h);
    h.classList.toggle('desk', !!Mouse.desk);   // a computer: the buttons wear the letters of their keys (data-k)
    // HDR that cannot be shown after all says why at once, and the switch of an open menu follows it (20_hdr.js: the switch shows what the screen shows)
    Hdr.onoff = () => { this.hdrSay(Hdr.why()); const m = $('#menu', h); if (m && !m.classList.contains('hidden')) this.menu(1); };
    // the picture was lost with HDR on (the page came back without it): said once, the switch is off and a press tries again
    if (Hdr.user && Hdr.why() === 'lost' && store.get('hdrLostSaid', 0) !== BUILD.n) { store.set('hdrLostSaid', BUILD.n); setTimeout(() => this.hdrSay('lost'), 4000); }
    // the corner buttons keep clear of the bottom rows whatever their size is: every change of size of a HUD block lays the corner out again
    // the layout runs in the next frame, never inside the observer's callback: a size it changes there is observed again at once and the
    // browser reports a ResizeObserver loop (Anton's iPhone, build 461; tools/resize.test.mjs)
    if (typeof ResizeObserver !== 'undefined') { const ro = new ResizeObserver(() => { if (!this.hudRaf) this.hudRaf = requestAnimationFrame(() => { this.hudRaf = 0; this.layoutHud(); }); }); for (const q of ['#bottom', '#acts', '#tr', '#tl', '#zoom', '#hint']) ro.observe($(q, h)); ro.observe(h); this.hudRO = ro; }
    addEventListener('resize', () => this.layoutHud());
    // --- touches: bottom left is the joystick, the rest looks around; a short tap is an action ---
    const look = $('#look', h), ptr = new Map(), jb = $('#joyb', h), jk = $('#joyk', h);
    Mouse.init(look);
    look.addEventListener('pointerdown', e => {
      if (Mouse.on && e.pointerType === 'mouse') return;   // captured: the buttons act at the crosshair (see 70_mouse.js)
      look.setPointerCapture(e.pointerId);
      const np = { x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, t: now(), joy: false, pinch: false, moved: 0 };
      // a second finger near the first one (closer than ~6 cm) is a pinch: it changes the field of view; the joystick and looking stay untouched.
      // On a portrait screen the fingers are always close together, so there is no pinch there (the FOV is set in the ☰ menu)
      let near = null, nearId = null;
      if (e.pointerType !== 'mouse' && innerWidth > innerHeight) for (const [id, q] of ptr) if (Math.hypot(q.x - e.clientX, q.y - e.clientY) < 300) { near = q; nearId = id; }
      if (near) {
        if (near.joy) { near.joy = false; this.joyId = null; this.stick(0, 0); jb.classList.add('hidden'); }
        near.pinch = np.pinch = true; near.moved += 99; np.moved = 99;
      }
      const joy = np.joy = !near && e.pointerType !== 'mouse' && this.joyId == null && (this.lh ? e.clientX > innerWidth * .64 : e.clientX < innerWidth * .36) && e.clientY > innerHeight * .36;
      ptr.set(e.pointerId, np);
      if (joy) { this.joyId = e.pointerId; jb.classList.remove('hidden'); jb.style.left = e.clientX + 'px'; jb.style.top = e.clientY + 'px'; jk.style.transform = 'translate(-50%,-50%)'; }
      $('#menu', h).classList.add('hidden'); if (this.petOn) this.pet(false);
      // a mouse click on the world captures the pointer instead of acting, unless something on the screen needs the pointer
      if (e.pointerType === 'mouse' && e.button === 0 && Mouse.can() && !Mouse.free()) { np.lock = true; Mouse.lock(); }
    });
    look.addEventListener('pointermove', e => {
      const p = ptr.get(e.pointerId); if (!p) return;
      const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY; p.moved += Math.abs(dx) + Math.abs(dy);
      if (p.pinch) {
        let other = null; for (const [id, q] of ptr) if (id !== e.pointerId && q.pinch) other = q;
        if (other) {
          const d1 = Math.hypot(p.x - other.x, p.y - other.y), d0 = Math.hypot(p.x - dx - other.x, p.y - dy - other.y);
          if (d0 > 8 && d1 > 8) this.setZoom(this.zm + Math.log(d0 / d1) * 1.3);
        }
      } else if (p.joy) this.stick((p.x - p.x0) / 56, (p.y - p.y0) / 56);
      else {
        const k = .0042 * this.sens * (this.fov / 84) / Art.zoom;   // through a spyglass the view turns slower, as much as it is magnified
        this.p.yaw -= dx * k; this.p.pitch = clamp(this.p.pitch - dy * k, -1.5, 1.5);
      }
    });
    const up = e => {
      const p = ptr.get(e.pointerId); if (!p) return; ptr.delete(e.pointerId);
      if (p.joy) { this.joyId = null; this.stick(0, 0); jb.classList.add('hidden'); }
      if (p.pinch) this.setZoom(this.zm, true);
      if (p.lock) { if (e.type === 'pointerup' && !Mouse.on) Mouse.lock(); return; }   // browsers that only lock on a finished click
      if (e.type === 'pointerup' && p.moved < 12 && now() - p.t < (p.joy ? 280 : 400)) Build.tap(this.pick(e.clientX, e.clientY, true)); // a short tap works in the joystick area too
    };
    look.addEventListener('pointerup', up); look.addEventListener('pointercancel', up);
    look.addEventListener('wheel', e => { e.preventDefault(); if (Mouse.on) return Mouse.wheel(e); this.setZoom(this.zm + Math.sign(e.deltaY) * .06, true); }, { passive: false });
    // the "nearer, farther" slider: the knob follows the finger
    // --- buttons ---
    const fire = b => { Sfx.play('ui'); if (b.dataset.mode) return this.toggleMode(b.dataset.mode); const a = b.dataset.act; if (b.parentNode.id === 'pet' && a !== 'rot' && a !== 'r45') this.pet(false); if (a) this.act(a, b); };
    const press = new Map(); let firedT = 0; const long = b => { firedT = now(); Sfx.play('ui'); this.act(b.dataset.long, b); };
    // a button with data-long: holding it for half a second is another action (↩️: the history panel), and the release then does nothing
    h.addEventListener('pointerdown', e => {
      const b = e.target.closest('button'); if (!b || b.dataset.hold) return; press.set(e.pointerId, b); b._t = e.timeStamp;
      if (b.dataset.long) { const id = e.pointerId; setTimeout(() => requestAnimationFrame(() => { if (press.get(id) === b) { press.set(id, 0); long(b); } }), 450); }   // decided on the next frame: a release queued behind a long frame is handled first, so a tap never turns into a hold
    });
    h.addEventListener('pointerup', e => {
      const b = press.get(e.pointerId); press.delete(e.pointerId); if (b === 0) firedT = now(); if (!b && !(b === 0 && this.petOn)) return;
      const t = document.elementFromPoint(e.clientX, e.clientY); const pt = t && t.closest && t.closest('#pet button');
      if (b === 0 && pt) fire(pt);   // the finger slid from the held green button onto a petal
      else if (t && (b === t || b.contains(t))) { if (b.dataset.long && e.timeStamp - b._t >= 450) long(b); else fire(b); firedT = now(); }   // a hold is told by the time of the events: on a stalled frame the release may come before the timer
    });
    h.addEventListener('pointercancel', e => press.delete(e.pointerId));
    // ☰ menu sliders
    h.addEventListener('input', e => { const k = e.target.dataset && e.target.dataset.rng; if (k) this.rng(k, +e.target.value, false); });
    h.addEventListener('change', e => { const k = e.target.dataset && e.target.dataset.rng; if (k) this.rng(k, +e.target.value, true); });
    // clicks are only a fallback for what does not come as a pointer (a key on a focused button). The click that follows a handled tap
    // is the same tap, and on slow frames it comes late, even after the next tap: no click counts for 5 s after a pointer was handled
    h.addEventListener('click', e => { if (now() - firedT < 5000) return; const b = e.target.closest('button'); if (b && !b.dataset.hold) fire(b); });
    for (const ev of ['pointerdown', 'pointerup', 'pointercancel', 'pointerleave']) h.addEventListener(ev, e => {
      const b = e.target.closest('[data-hold]'); if (b) { this.keys[b.dataset.hold] = ev === 'pointerdown'; b.classList.toggle('down', ev === 'pointerdown'); }
    });
    addEventListener('keydown', e => {
      if (Game.state !== 'walk' || e.target.tagName === 'INPUT') return;
      if (e.code === 'Escape' && (Mouse.on || now() - Mouse.offT < 300)) return;   // this Esc gave the pointer back: it does nothing else, in every browser
      if (Jam.on && Jam.kbd(e.code, true, e)) return e.preventDefault();   // playing an instrument: the letters are its keys
      this.keys[e.code] = true; this.fwdTap(e.code, true, e.repeat, now() / 1000);
      // Ctrl is the crouch key: what the browser does with Ctrl + a key of the game (save, bookmark, find, select all…) is not wanted while crouching.
      // Ctrl+W, Ctrl+T, Ctrl+N cannot be stopped from a page (not on a Mac, where they are ⌘): while Ctrl is held the page asks before it is closed
      if (e.ctrlKey && !e.metaKey && !e.altKey && /^(Key[WASDECF]|Space|Arrow)/.test(e.code)) e.preventDefault();
      if (e.code === 'ControlLeft' || e.code === 'ControlRight') this.ctrlGuard(true);
      if (e.code === 'KeyY' || e.code === 'KeyZ' && e.shiftKey) return this.act('redo');
      if (this.petOn && /^Digit[1-9]$/.test(e.code)) { const pb = $$('#pet button', this.hud)[+e.code[5] - 1]; if (pb) fire(pb); return; }   // the petals are open: the digits pick one
      // E (next to W; G stays as the old key) is the green button: a short press acts, holding it opens the petals;
      // with a block tool it is held like the button itself (repeats), unless a vehicle is at hand (get in / out as before)
      if (e.code === 'KeyE' || e.code === 'KeyG') {
        if (!e.repeat) { const f = this.focus(); if (f.hold && (!Drive.btn() || Arm.on())) { this.keys[this.gH = f.hold] = true; return; } this.gT = now(); setTimeout(() => { if (this.gT && now() - this.gT > 400) { this.gT = 0; this.act('pet'); } }, 450); }
        return;
      }
      if (this.ride && e.code === 'KeyX' && !e.repeat && Arm.mine()) return this.act('arm');   // the arm of the vehicle out or folded
      if (this.ride && e.code === 'KeyT' && Till.has(this.ride.car)) { if (!e.repeat) Till.toggle(); return; }   // T: the tool of a work vehicle (79_till.js); in any other vehicle the hitch
      if (this.ride && (e.code === 'KeyH' || e.code === 'KeyR' || e.code === 'KeyT')) { if (e.code === 'KeyR' && !e.repeat) Radio.next(e.shiftKey ? -1 : 1); if (e.code === 'KeyT' && !e.repeat) Hitch.act(); return; }   // in a vehicle: H is the horn (held, see Horn.frame), R the radio, T the hitch (78_hitch.js)
      const m = { KeyB: 'cat', KeyI: 'art-bag', KeyJ: 'fd-open', KeyR: 'rot', KeyT: 'r45', KeyH: 'clean', Enter: 'ok', Escape: 'esc', KeyF: 'fly', KeyZ: 'undo', KeyV: 'tp', KeyM: 'mm', KeyP: 'bmplay' }[e.code]; if (m) this.act(m);
      const md = { Digit1: 'look', Digit2: 'add', Digit3: 'del', Digit4: 'paint' }[e.code]; if (md) this.toggleMode(md); else if (e.code === 'Digit5') fire($('#tools [data-slot]', this.hud));
      if (Build.mode === 'del' && (e.code === 'BracketLeft' || e.code === 'BracketRight')) Build.setDig(Build.dig + (e.code === 'BracketLeft' ? -1 : 1));
      if (Build.mode === 'boom' && (e.code === 'BracketLeft' || e.code === 'BracketRight')) Boom.setPow(Boom.pow + (e.code === 'BracketLeft' ? -1 : 1));
      if (e.code === 'Space') e.preventDefault();
    });
    addEventListener('keyup', e => { this.keys[e.code] = false; this.fwdTap(e.code, false); if (!this.keys.ControlLeft && !this.keys.ControlRight) this.ctrlGuard(false); if (Jam.on) Jam.kbd(e.code, false); else if ((e.code === 'KeyE' || e.code === 'KeyG') && this.gH) { this.keys[this.gH] = false; this.gH = null; } else if ((e.code === 'KeyE' || e.code === 'KeyG') && this.gT) { this.gT = 0; if (Game.state === 'walk') this.act(Build.mode === 'look' ? 'go' : 'ride'); } });
    addEventListener('blur', () => { this.keys = {}; this.ww = false; this.ctrlGuard(false); });
  },
  act(a, b) {
    const B = Build;
    Log.crumb(a);   // the taps before a crash (see Log)
    if (Law.stop(a)) return;   // under arrest or on parole (79_law.js)
    if (Net.ro && NET_RO.has(a)) return Net.deny();
    switch (a) {
      case 'menu': if (this.hud.classList.contains('clean')) { this.hud.classList.remove('clean'); document.body.classList.remove('clean'); break; } this.menu(); break;
      case 'go': { const f = this.fc = this.focus(); if (!f.a) { if (f.pet) this.act('pet'); break; } if (f.i && !B.sel) B.sel = f.i; this.act(f.a); break; }
      case 'pet': { const f = this.fc = this.focus(); if (!f.pet) break; if (f.i && !B.sel) B.select(f.i); this.pet(!this.petOn); break; }
      case 'use': if (B.sel && Use.can(B.sel)) Use.tap(B.sel); break;
      case 'rc': { const s = this.slot, it = s && s.i && Lib.get(s.i); if (it) { if (typeof Catalog !== 'undefined') Catalog.close(); B.startPlace(it, s.s); } else this.act('cat'); break; }
      case 'zv': { const z = +b.dataset.z, v = this.zm; this.setZoom(z === 0 ? 0 : z > 0 ? (v <= 0 ? (this.zmL || .5) : v < .3 ? .5 : v < .65 ? 1 : .2) : (v >= 0 ? -.5 : v > -.75 ? -1 : -.5), true); break; }
      case 'm-st': this.st = b && b.dataset && b.dataset.h != null ? +b.dataset.h : null; store.set('st', this.st); if (!$('#menu', this.hud).classList.contains('hidden')) this.menu(1); break;   // the stance on a board: which foot pushes (63_side.js)
      case 'm-hand': this.lh = b && b.dataset && b.dataset.h != null ? +b.dataset.h : this.lh ? 0 : 1; store.set('lh', this.lh); this.hud.classList.toggle('lh', !!this.lh); if (!$('#menu', this.hud).classList.contains('hidden')) this.menu(1); this.layoutHud(); break;
      case 'undo': HistPanel.close(); B.undoLast(); break;
      case 'redo': HistPanel.close(); B.redo(); break;
      case 'hist': HistPanel.toggle(); break;
      case 'h-go': B.travel(+b.dataset.i, true); break;
      case 'h-keep': HistPanel.close(true); break;
      case 'h-back': HistPanel.close(); break;
      case 'taxi-x': Taxi.cancel(); break;
      case 'night': { if (!Net.admin()) { Net.owner(); break; } const n = !this.night; this.setNight(n); if (Net.role) Net.clockT = 0; toast(n ? '🌙 ' + tr('Ночь', 'Night') : '🌞 ' + tr('День', 'Day'), 1200); break; }   // the clock is the owner's: guests get the jump with it
      case 'm-hdr': {   // 🌈 light over white on an HDR screen (20_hdr.js). The switch shows what the screen shows (Hdr.lit), so a press asks
        // for the other; when HDR cannot come on, the reason is said instead of "on" (hdrSay) and the switch stays off
        const on = !Hdr.lit(); Hdr.set(on); const y = on && Hdr.why();
        if (y) this.hdrSay(y); else this.said('🌈 ', 'HDR', on); this.menu(1); break; }
      case 'm-sun': Sky.classic = !Sky.classic; store.set('light', Sky.classic ? 0 : 1); Sky.cd = this.dayT < DAY_S ? 1 : 0; this.said('🌅 ', tr('Реалистичный свет', 'Realistic light'), !Sky.classic); this.menu(1); break;
      case 'm-wx': if (!Wx.setMode(+b.dataset.m || 0)) Net.owner(); this.menu(1); break;   // the weather: as the world goes, or the one chosen here (by the owner of a shared world)
      case 'm-planet': this.planet = this.planet ? 0 : 1; store.set('planet', this.planet); this.said('🌎 ', tr('Маленькая планета', 'Little planet'), this.planet); this.menu(1); break;   // read every frame in render(): nothing to rebuild
      case 'm-snd': Sfx.on = Sfx.on ? 0 : 1; store.set('snd', Sfx.on); this.menu(1); break;
      case 'm-mus': Music.toggle(); this.menu(1); break;
      case 'm-vox': Babble.toggle(); this.said('🗣️ ', tr('Голоса жителей', 'Voices of the residents'), Babble.on); this.menu(1); break;
      case 'm-ver': News.diag(); break;
      case 'm-new': News.open('new', NOTES, BUILD.n); break;   // ✨ the notes of the last builds, as after an update
      case 'm-log': News.log(); break;   // 🧾 ☰ → System: the log of this visit and of the last crash
      case 'm-err': News.err(Guard.last); break;   // ⚠️ ☰ → System: the report of the errors caught in this visit (01_guard.js)
      case 'board': Plane.board(); break;
      case 'sail': Ships.board(); break;   // up the gangway of a passenger ship (77_ship.js)
      case 'ashore': Ships.ashore(); break;   // the check-in desk of an airport (77_plane.js)
      case 'wheel': Drive.wheel(); break;   // a passenger slides over to the free wheel
      case 'ride': if (Sit.on || !this.ride && !Drive.find(this.p) && Sit.near) Sit.toggle(); else Drive.toggle(); break;   // key G: a vehicle within reach first, else a seat
      case 'sit': Sit.toggle(); break;
      case 'arm': Arm.toggle(); break;   // the boom of a crane, the ladder of a fire engine (79_arm.js)
      case 'hook': Arm.hook(); break;
      case 'drop': Arm.drop(); break;
      case 'hose': Arm.take(); break;   // the hose of a fire engine, on foot
      case 'leash': Leash.toggle(); break;   // a dog or a cat on the leash (79_leash.js)
      case 'pgate': Pen.gate(); break;   // the gate of a pen (79_pen.js)
      case 'pfeed': Pen.feed(); break;   // food for the animals of a pen
      case 'hatch': Under.toggle(); break;   // down a manhole or up out of it (35_under.js)
      case 'fly': if (this.ride) Drive.exit(true); Sit.end(); this.p.fly = !this.p.fly; this.p.vy = this.fvy = 0; this.keys.hold_up = this.keys.hold_down = false; this.refreshActs(); toast(this.p.fly ? tr('🪽 Полёт: 🔼 🔽', '🪽 Flying: 🔼 🔽') : tr('🚶 Пешком', '🚶 Walking')); break;
      case 'tp': this.setZoom(this.zm > 0 ? 0 : this.zmL, true); if (this.tp && VR.two) toast(tr('🎥 Вид со стороны включится после выхода из VR', '🎥 Third person will turn on after leaving VR'), 1500); break;
      case 'm-me': Me.open(); break;
      case 'cat': if (typeof Catalog !== 'undefined') Catalog.toggle(); else toast(tr('🚧 Каталог — в следующей версии', '🚧 Catalog is coming soon')); break;
      case 'ok': B.confirm(); break;
      case 'rot': B.rotate(); break;
      case 'r45': if (B.ghost) { B.ghost.h ^= 1; this.refreshActs(); } break;
      case 'clean': { $('#menu', this.hud).classList.add('hidden'); const on = this.hud.classList.toggle('clean'); document.body.classList.toggle('clean', on); if (on) { if (typeof Catalog !== 'undefined') Catalog.close(); toast(tr('👁️ Интерфейс скрыт — нажми 👁️, чтобы вернуть', '👁️ Interface hidden — tap 👁️ to bring it back'), 2500); } break; }
      case 'esc': if (Art.view) Art.unlook(); else if (ArtUI.isOpen()) ArtUI.close(); else if (Finds.isOpen()) Finds.close();
        else if (BigMap.on) BigMap.close(); else if (Me.on) Me.close(); else if (HistPanel.isOpen()) HistPanel.close(); else if (B.ghost) B.cancel(); else if (typeof Catalog !== 'undefined' && Catalog.isOpen()) Catalog.close(); else if (B.mode !== 'look') this.toggleMode(B.mode); else B.select(null); break;
      case 'dig-': case 'dig+': B.setDig(B.dig + (a === 'dig+' ? 1 : -1)); break;
      case 'pow-': case 'pow+': Boom.setPow(Boom.pow + (a === 'pow+' ? 1 : -1)); break;
      case 'unpin': B.unpin(); break;
      case 'n-l': case 'n-r': case 'n-f': case 'n-b': case 'n-u': case 'n-d': B.nudge(a[2]); break;
      case 'sz0-': case 'sz0+': case 'sz1-': case 'sz1+': case 'sz2-': case 'sz2+': B.resize(+a[2], a[3] === '+' ? 1 : -1); break;
      case 'move': B.moveSel(); break;
      case 'copy': B.copySel(); break;
      case 'del': B.delSel(); break;
      case 'color': if (typeof Catalog !== 'undefined' && B.sel) Catalog.editInst(B.sel); break;
      case 'jump': this.jumpQ = true; break;
      case 'duck': this.duck = !this.duck; break;
      case 'radio': Radio.next(1); break;
      case 'till': Till.toggle(); break;   // the tool of a work vehicle: the plough, the mower, the blade down or up, the body tipped (79_till.js)
      case 'hitch': Hitch.act(); break;   // take in tow, set down, hitch up a trailer (78_hitch.js)
      case 'slip': Slip.act(); break;   // launch the boat off its trailer, take it up again (79_slip.js)
      case 'mm': $('#menu', this.hud).classList.add('hidden'); BigMap.toggle(); break;
      case 'bmplay': $('#menu', this.hud).classList.add('hidden'); if (!BigMap.on) { BigMap.open(); if (!BigMap.play) BigMap.setPlay(true); } else BigMap.setPlay(!BigMap.play); break;   // P: play from above on the map (or back to looking at it)
      case 'mm-': case 'mm+': Minimap.zoom(a === 'mm+' ? 1 : -1); break;
      case 'blk': if (typeof BlockPal !== 'undefined') BlockPal.toggle(); break;
      case 'pick': B.pick = !B.pick; this.refreshSub(); if (B.pick) toast(tr('💉 Тапни по блоку-образцу', '💉 Tap a block to copy it')); break;
      case 'fill': B.fill = !B.fill; this.refreshSub(); break;
      case 'area': B.area = !B.area; B.reg = null; this.refreshSub(); this.refreshActs(); if (B.area) toast(tr('📐 Тапни два угла области', '📐 Tap two corners of the area')); break;
      case 'r-ok': B.regApply(); break;
      case 'r-x': B.reg = null; this.refreshActs(); break;
      case 'r-u': case 'r-d': if (B.reg) { B.reg.ext += a === 'r-u' ? 1 : -1; this.refreshActs(); } break;
      case 'm-exit': this.exit(); break;
      case 'm-exp': Save.export(Save.id); break;
      case 'm-home': { if (this.ride) Drive.exit(true); Sit.end(); const s = this.w.meta.spawn; Object.assign(this.p, { x: s.x, y: s.y, z: s.z, yaw: s.yaw, pitch: 0, vy: 0 }); this.menu(); break; }
      case 'm-seed': Save.copy(Save.code(this.w) || String(this.w.seed >>> 0)); break;
      case 'm-help': this.helpOn = !this.helpOn; this.menu(1); break;
      case 'm-tab': this.mtab = b.dataset.t; this.helpOn = false; store.set('mtab', this.mtab); this.menu(1); break;
      default: if (a.startsWith('art-')) Art.act(a, b); else if (a.startsWith('fd-')) Finds.act(a, b); else if (a.startsWith('m-life-')) { if (Net.admin()) { Fauna.toggle(a.slice(7)); if (Net.role) Net.clockT = 0; } else Net.owner(); this.menu(1); } else if (a.startsWith('jam')) Jam.act(a); else if (a.startsWith('net')) Net.act(a, b);
    }
  },
  // an icon-only switch of the menu was tapped: say its name and the new state
  said(e, n, on) { toast(e + n + ': ' + (on ? tr('вкл', 'on') : tr('выкл', 'off'))); },
  // why HDR is not shown (Hdr.why), in words; what the browser or the clock said goes after them as it is
  hdrSay(y) {
    const t = y === 'screen' ? tr('этот экран не показывает ярче белого', 'this screen shows nothing brighter than white')
      : y === 'glow' ? tr('свечение выключено, ярче белого нечему быть', 'Glow is off, so nothing is brighter than white')
      : tr('этот браузер не смог вывести HDR', 'this browser could not show HDR');
    toast('🌈 HDR: ' + t + (Hdr.err && y === 'fail' ? ' (' + Hdr.err + ')' : y === 'lost' ? ' (context lost)' : y === 'gpu' ? ' (no WebGPU)' : y === 'url' ? ' (?hdr=0)' : ''), 5000);
  },
  rngLabel(k) {
    switch (k) {
      case 'fps': return Quality.min + '';
      case 'bias': return Quality.bias < -.1 ? '🔍' : Quality.bias > .1 ? '🏔️' : '';
      case 'sens': return this.sens.toFixed(1);
      case 'fsp': return '×' + this.fspd;
      case 'tk': return '×' + this.tk;
      case 'glow': return Glow.k ? '×' + Glow.k : tr('выкл', 'off');
    }
    return '';
  },
  // a menu slider moved: apply at once (fin — the finger is lifted: save)
  rng(k, v, fin) {
    switch (k) {
      case 'fps': Quality.min = Quality.stops()[v] || 30; Quality.cap = 99; Quality.capT = 0; Quality.wait = 30000; if (fin) store.set('fps', Quality.min); break;
      case 'bias': Quality.bias = clamp(+v || 0, -2, 2); Quality.skip = true; if (fin) store.set('qbias', Quality.bias); break;
      case 'sens': this.sens = v; if (fin) store.set('sens', v); break;
      case 'fsp': this.fspd = FLY_SPEEDS[v] || 1; if (fin) store.set('fspd', this.fspd); break;
      case 'glow': Glow.setK(GLOW.ks[v] ?? 1); if (fin) Hdr.check(); break;   // read every frame by Glow.uni: nothing to rebuild
      case 'tk': if (!Net.admin()) { Net.owner(); const r = $('[data-rng=tk]', this.hud); if (r) r.value = Math.max(0, TIME_SPEEDS.indexOf(this.tk)); break; } this.setTk(TIME_SPEEDS[v] || 1); if (Net.role) Net.clockT = 0; break;   // the pace is the owner's: guests get it with the clock
    }
    const b = $(`[data-rv="${k}"]`, this.hud); if (b) b.textContent = this.rngLabel(k);
  },
  // the 🔄 row of ☰ → System follows every update check (News.diagUp)
  verUp() { const b = this.hud && $('.mver', this.hud); if (b) b.textContent = `v${BUILD.n} ${News.icon()}`; },
  // ☰ → System, the 📱 line: what this device is, in a few words (the same facts as the device line of a report, Log.device)
  devLine() {
    const n = navigator, p = [];
    try { const x = gl.getExtension('WEBGL_debug_renderer_info'); p.push(Walk.gpuName(String(x ? gl.getParameter(x.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER)))); } catch (e) {}
    if (n.hardwareConcurrency) p.push(tr('{0} ядер', '{0} cores', n.hardwareConcurrency));
    if (n.deviceMemory) p.push(tr('{0} ГБ', '{0} GB', n.deviceMemory));
    return p.join(' · ');
  },
  // ☰ → System, the 🧠 row: the memory the page takes now. First what the browser tells (the whole page where it measures one, the JS
  // heap in Chromium; Safari and Firefox tell neither), then what the game counts itself (meshes, textures, the world) of its budget
  ramLine() {
    Mem.measure(); const p = [], mb = n => Math.round(n / 1048576), h = Mem.heap();
    if (Mem.page) p.push(tr('страница {0} МБ', 'page {0} MB', mb(Mem.page)));
    if (h) p.push(tr('JS {0} МБ', 'JS {0} MB', mb(h)));
    p.push(tr('игра {0} из {1} МБ', 'game {0} of {1} MB', Math.round(Mem.mb()), Math.round(Mem.budget)));
    // what JavaScript holds besides (the game's own count, 97_mem.js): the page, and the worker threads when there are any
    p.push(Mem.wk ? tr('данные {0} МБ, потоки {1} МБ', 'data {0} MB, threads {1} MB', mb(Mem.js), mb(Mem.wk)) : tr('данные {0} МБ', 'data {0} MB', mb(Mem.js)));
    return p.join(' · ');
  },
  // the graphics chip in a few words: "ANGLE (vendor, chip (0x…) api, driver)" → the chip ("ANGLE (Apple, ANGLE Metal Renderer: Apple M1,
  // Unspecified Version)" → "Apple M1"; iPhone Safari says just "Apple GPU")
  gpuName(r) {
    const m = /^ANGLE \((.*)\)$/.exec(r); if (m) { const q = m[1].split(', '); r = q.length >= 3 ? q.slice(1, -1).join(', ') : m[1]; }
    r = r.replace(/^ANGLE \w+ Renderer: /, '').split(/\s\(0x/)[0].replace(/\s+(Direct3D|OpenGL|vs_)\S*.*$/, '');
    for (let i = 0; i < 4 && (r.match(/\(/g) || []).length > (r.match(/\)/g) || []).length; i++) r = r.slice(0, r.lastIndexOf('(')).trim();
    return r.slice(0, 48);
  },
  // ☰ → System, the 💥 row: when the last crash was (Log.crash, 00_util.js), in the player's language
  crashAt() {
    const C = Log.told ? null : Log.crash; if (!C) return '✅';
    try { return '💥 ' + new Date(C.at || C.t0).toLocaleString(I18N.lang, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }); } catch (e) { return '💥'; }
  },
  menu(keep) {
    const m = $('#menu', this.hud);
    if (!keep && !m.classList.contains('hidden')) return m.classList.add('hidden');
    m.classList.remove('hidden');
    // a slider row: data-rng names the setting, the value label updates while dragging (see rng())
    // every slider of the menu has stops, and every stop is a thin vertical line on its track (the middle one of a two-sided
    // slider a little wider). The track and the thumb are our own but look like the native ones: those differ in size between
    // browsers, and the lines would miss the stops.
    const ticks = (n, mid) => { const L = []; for (let i = 0; i < n; i++) { const f = i / (n - 1), w = mid && i * 2 === n - 1 ? 2 : 1; L.push(`linear-gradient(rgba(255,255,255,.6),rgba(255,255,255,.6)) calc(${(f * 100).toFixed(3)}% + ${(10 - 20 * f + f * w - w / 2).toFixed(2)}px) 0 / ${w}px 100% no-repeat`); } return L.join(','); };
    const sl = (e, n, k, min, max, step, v) => `<div class="mrow"><i>${e}</i><span>${n}</span><input type="range" class="mrng mrt" style="--tk:${ticks(Math.round((max - min) / step) + 1, k === 'bias')}" data-rng="${k}" min="${min}" max="${max}" step="${step}" value="${v}"><b data-rv="${k}">${this.rngLabel(k)}</b></div>`;
    // an on/off row: the same look for every switch
    const ic = (e, n, act, on) => `<button class="btn sm${on ? ' on' : ''}" data-act="${act}" title="${n}">${e}</button>`;
    const sec = t => `<div class="msec">${t}</div>`, inf = this.w.inf;
    const fi = Math.max(0, FLY_SPEEDS.indexOf(this.fspd));
    // Built from what the player opens the menu for (the Product-Mind Fit reading of it):
    // 1. to do something right now → large tiles on top, each an action with a picture and a word;
    // 2. to change how things are → settings by owner, from the world outwards: this world, the people in it (together), my hands
    //    (controls), this device's picture and sound, the game itself (system: version and updates, crashes and errors, language, the
    //    device); in each the switches come first, then the sliders, then the lines that only inform;
    // 3. to leave → one button at the very bottom, apart from everything else and always in sight.
    // The tabs are their pictures alone (Anton, 2026-12-02: the icons read without names); the name is
    // the tooltip and what a screen reader says.
    // The whole menu fits any screen without scrolling: the settings are three tabs (one owner at a time), so its height is the tiles,
    // the tab strip, the rows of one tab and the way out; ❓ shows the help in the place of the rows. On a low wide screen (a phone on its
    // side) the tiles and the way out stand in a column on the left of the tabs (style.css). Only if even one tab is too tall its rows scroll.
    const tabs = [...(inf ? [['w', '🌍', tr('Мир', 'World')]] : []), ...(Net.can() ? [['n', '👥', tr('Вместе', 'Together')]] : []), ['c', '🎮', tr('Управление', 'Controls')], ['d', '🖥️', tr('Экран и звук', 'Screen and sound')], ['s', '⚙️', tr('Система', 'System')]];   // 👥: everything of playing together (81_net.js tab())
    if (!tabs.some(t => t[0] === this.mtab)) this.mtab = tabs[0][0];
    const T = this.helpOn ? '' : this.mtab;
    const tile = (act, e, n, on) => `<button class="btn mt${on ? ' on' : ''}" data-act="${act}"><i>${e}</i><span>${n}</span></button>`;
    const adm = Net.admin(), lock = adm ? '' : `<b class="lki" title="${tr('Это меняет только хозяин мира', 'Only the owner of the world changes this')}">🔒</b>`;   // a guest: the world's clock and weather are the owner's
    const help = (this.helpOn ? `<div class="help">${[tr('🕹️ слева внизу — ходить · остальной экран — смотреть · 🤏 щипок — зум', '🕹️ bottom-left — move · rest of the screen — look · 🤏 pinch — zoom'), tr('👆 тап по мебели — выбрать (✋ 🎨 📋 🗑️) · 🛋️ каталог → ✅ поставить', '👆 tap furniture to select it (✋ 🎨 📋 🗑️) · 🛋️ catalog → ✅ place'), tr('🧱 ⛏️ 🎨 — блоки 20 см: тап или кнопка справа (удержание — повтор) · 📐 область по двум углам', '🧱 ⛏️ 🎨 — 20 cm blocks: tap, or use the button on the right (hold to repeat) · 📐 area by two corners'), tr('тот же инструмент ещё раз или 👆 — свободные руки · ⛏️ ➖ ➕ — размер кирки до 8×8×8', 'tap the same tool again or 👆 for free hands · ⛏️ ➖ ➕ — pickaxe size up to 8×8×8'), tr('🪽 полёт · 🌙 ночь · ↩️ отмена, удержание — история действий', '🪽 fly · 🌙 night · ↩️ undo, hold it for the action history'), ...(Mouse.desk ? [tr('🖱️ клик по миру — захват мыши · левая кнопка — действие · правая — обратное · колесо — инструмент или зум · Esc — отпустить', '🖱️ click the world to capture the mouse · left button — action · right button — the opposite · wheel — tool or zoom · Esc — release'), tr('⌨️ WASD — ходить · Пробел — прыжок · Ctrl / C — присесть · F — полёт · E — действие (удержание — ещё) · B — каталог · V — вид со стороны · 1–5 — инструменты', '⌨️ WASD — move · Space — jump · Ctrl / C — crouch · F — fly · E — use (hold: more) · B — catalog · V — third person · 1–5 — tools')] : []), tr('🏃 бег: Shift · W дважды · джойстик за край круга · клик левого стика', '🏃 run: Shift · W twice · the joystick past the edge of its ring · a click of the left stick')].join('<br>')}${VR.last ? '<br>' + esc(VR.last) : ''}</div>` : '');
    // the tiles stand in as many columns as make full rows (3 → one row of three, also on a low wide screen; 4 → four, or two by two there).
    // (the 📷 photo tile is gone, Anton 2026-12-02: the key H still hides the interface on a computer)
    const tl = [tile('m-home', '📍', tr('К калитке', 'To the gate')), tile('m-me', '🧍', tr('Персонаж', 'Character')), tile('fd-open', '📖', tr('Находки', 'Finds')), tile('m-help', '❓', tr('Помощь', 'Help'), this.helpOn)];
    m.innerHTML = `<div class="mtiles" style="--tc:${tl.length % 4 ? 3 : 4};--tcl:${tl.length % 4 ? 3 : 2}">` + tl.join('') + `</div>` +
      `<div class="mtabs">${tabs.map(t => `<button class="btn sm${T === t[0] ? ' on' : ''}" data-act="m-tab" data-t="${t[0]}" title="${t[2]}" aria-label="${t[2]}"><i>${t[1]}</i></button>`).join('')}</div><div class="mbody">` + help +
      (T === 'w' ?
        // the time of day: 🌙 / 🌞 jumps to the next nightfall or morning, the slider sets how fast the clock runs
        // in somebody else's world the clock, the creatures and the weather are the owner's: shown as they are, locked (lk), a tap says why (Net.owner)
        `<div class="mrow${adm ? '' : ' lk'}"><i>🕗</i><span>${tr('Время', 'Time')}</span><button class="btn sm" data-act="night" title="${this.night ? tr('День', 'Day') : tr('Ночь', 'Night')}">${this.night ? '🌞' : '🌙'}</button><input type="range" class="mrng mrt" style="--tk:${ticks(TIME_SPEEDS.length)}" data-rng="tk" min="0" max="${TIME_SPEEDS.length - 1}" step="1" value="${Math.max(0, TIME_SPEEDS.indexOf(this.tk))}"${adm ? '' : ' disabled'}><b data-rv="tk">${this.rngLabel('tk')}</b>${lock}</div>` +
        `<div class="mrow mw${adm ? '' : ' lk'}"><i>🐾</i><span>${tr('Существа', 'Creatures')}</span>${LIFE.map(k => `<button class="btn sm${Fauna.on(k) ? ' on' : ''}" data-act="m-life-${k}" title="${LIFE_UI[k][1]}">${LIFE_UI[k][0]}</button>`).join('')}${lock}</div>` +
        `<div class="mrow mw${adm ? '' : ' lk'}"><i>🌦️</i><span>${tr('Погода', 'Weather')}</span>${WX_UI.map((q, i) => `<button class="btn sm${Wx.mode === i ? ' on' : ''}" data-act="m-wx" data-m="${i}" title="${q[1]}">${q[0]}</button>`).join('')}${lock}</div>` +
        `<div class="mrow"><i>🌱</i><span>${tr('Сид мира', 'World seed')}</span><b class="seedv">${Save.code(this.w) || this.w.seed >>> 0}</b><button class="btn sm" data-act="m-seed">📋</button></div>` +
        (Save.id ? `<div class="mrow"><i>💾</i><span>${tr('Копия мира', 'World copy')}</span><b class="msz" title="${tr('Размер сохранения', 'Size of the save')}">${Save.fmt(Save.size(Save.id))}</b><button class="btn sm" data-act="m-exp">📤 ${tr('экспорт', 'export')}</button></div>` : '') : '') +
      (T === 'n' ? (Net.tabH = Net.tab()) : '') +
      (T === 'c' ?
      `<div class="mrow"><i>${this.lh ? '🫲' : '🫱'}</i><span>${tr('Рука', 'Hand')}</span><button class="btn sm${this.lh ? ' on' : ''}" data-act="m-hand" data-h="1">${tr('левая', 'left')}</button><button class="btn sm${this.lh ? '' : ' on'}" data-act="m-hand" data-h="0">${tr('правая', 'right')}</button></div>` +
      // which foot pushes a board or a kick scooter: it follows the hand until it is chosen (63_side.js)
      `<div class="mrow"><i>🛹</i><span>${tr('Толчок', 'Push foot')}</span><button class="btn sm${Side.mine() & 2 ? ' on' : ''}" data-act="m-st" data-h="1">${tr('левой', 'left')}</button><button class="btn sm${Side.mine() & 2 ? '' : ' on'}" data-act="m-st" data-h="0">${tr('правой', 'right')}</button></div>` +
      sl('🖐️', tr('Чувствит.', 'Sensitivity'), 'sens', .4, 2.4, .2, this.sens) + sl('🪽', tr('Полёт', 'Flying'), 'fsp', 0, FLY_SPEEDS.length - 1, 1, fi) : '') +
      (T === 'd' ?
      `<div class="mrow"><i>🔊</i><span>${tr('Звуки', 'Sounds')}</span><button class="btn sm${Music.on ? ' on' : ''}" data-act="m-mus">🎵</button><button class="btn sm${Sfx.on ? ' on' : ''}" data-act="m-snd">🔊</button><button class="btn sm${Babble.on ? ' on' : ''}" data-act="m-vox" title="${tr('Голоса жителей', 'Voices of the residents')}">🗣️</button></div>` +
      // the picture switches share one row as icons (a tap names the switch in a toast); the curve of the world exists only in the endless one
      `<div class="mrow"><i>🖼️</i><span>${tr('Картинка', 'Picture')}</span>${ic('🌅', tr('Реалистичный свет', 'Realistic light'), 'm-sun', !Sky.classic)}${inf ? ic('🌎', tr('Маленькая планета', 'Little planet'), 'm-planet', this.planet) : ''}${ic('🌈', 'HDR', 'm-hdr', Hdr.lit())}</div>` +
      // ✨ how bright what shines with its own light is (19_glow.js Glow.k): bloom on an ordinary screen, light over white on an HDR one
      sl('✨', tr('Свечение', 'Glow'), 'glow', 0, GLOW.ks.length - 1, 1, Math.max(0, GLOW.ks.indexOf(Glow.k))) +
      sl('🎯', tr('Держать FPS', 'Hold FPS'), 'fps', 0, Quality.stops().length - 1, 1, Math.max(0, Quality.stops().indexOf(Quality.min))) +
      sl('⚖️', tr('Даль', 'Distance'), 'bias', -2, 2, .5, Quality.bias) +
      `<div class="mrow"><span></span><small id="fps"></small></div>` : '') +
      (T === 's' ?
      // the version and the state of updates: a tap opens the card that says why no update is offered (99_main.js News.diag), ✨ what is new
      `<div class="mrow"><i>🔄</i><span>${tr('Версия', 'Version')}</span><button class="btn sm mver" data-act="m-ver">v${BUILD.n} ${News.icon()}</button><button class="btn sm" data-act="m-new" title="${tr('✨ Что нового', '✨ What’s new')}">✨</button></div>` +
      // crashes and errors: when the game last broke off, ⚠️ the errors of this visit (only when there are some), 🧾 the log to copy or share
      `<div class="mrow"><i>💥</i><span>${tr('Сбои', 'Crashes')}</span><b class="mcrash">${this.crashAt()}</b>${Guard.errs.size ? `<button class="btn sm" data-act="m-err" title="${tr('⚠️ Ошибка в игре', '⚠️ Something broke')}">⚠️ ${[...Guard.errs.values()].reduce((n, E) => n + E.n, 0)}</button>` : ''}<button class="btn sm" data-act="m-log" title="${tr('🧾 Журнал', '🧾 Log')}">🧾</button></div>` +
      `<div class="mrow"><i>🌐</i><span>${tr('Язык', 'Language')}</span>${I18N.select()}</div>` +
      // the memory of the page right now (ramLine); the device line below says what the device is
      `<div class="mrow"><i>🧠</i><span>${tr('Память', 'Memory')}</span><b class="mram">${this.ramLine()}</b></div>` +
      `<div class="mrow"><small class="mdev">📱 ${esc(this.devLine())}</small></div>` : '') +
      `</div><div class="mfoot"><button class="btn" data-act="m-exit">${tr('🏠 Выйти', '🏠 Exit')}</button></div>`;
  },
  // a tool button or its key: picking the tool that is already in hand puts it away (back to free hands, where taps only select and interact)
  toggleMode(m) {
    if (m !== 'look' && Build.mode === m) { this.setMode('look'); toast(tr('👆 Руки свободны', '👆 Hands free'), 1200); } else this.setMode(m);
  },
  setMode(m) {
    const B = Build;
    if (Net.ro && m !== 'look') { Net.deny(); m = 'look'; }
    if (Law.ro() && m !== 'look') { Law.deny(); m = 'look'; }   // under arrest or on parole: hands free (79_law.js)   // a guest who may only look keeps the hands free
    if (B.ghost && m !== 'place') { const g = B.ghost; B.ghost = null; if (g.moving) this.w.addInst(g.moving); }
    if (typeof HistPanel !== 'undefined') HistPanel.close();
    B.mode = m; B.pick = false; B.reg = null; if (m !== 'look') B.sel = null;
    $$('#tools [data-mode]', this.hud).forEach(b => b.classList.toggle('on', b.dataset.mode === m));
    $('#cross', this.hud).className = m === 'look' ? '' : 'on'; { const bb = $('#tr [data-act="art-bag"]', this.hud); if (bb) bb.classList.toggle('on', m === 'art'); }
    if (m !== 'art' && Art.view && !Art.view.u) Art.unlook();
    this.refreshSub(); this.refreshActs();
  },
  refreshSub() {
    const B = Build, s = $('#sub', this.hud), m = B.mode;
    $('#tools .sw', this.hud).style.background = B.blk.c;
    if (m === 'add' || m === 'paint') {
      const mu = MAT_UI.find(x => x[0] === B.blk.m) || MAT_UI[0];
      s.innerHTML = `<button class="btn sm" data-act="blk"><span class="sw" style="background:${B.blk.c}"></span>${mu[1]} ${mu[2]}</button><button class="btn sm${B.pick ? ' on' : ''}" data-act="pick">💉</button>` +
        (m === 'paint' ? `<button class="btn sm${B.fill ? ' on' : ''}" data-act="fill">🪣</button>` : '') + `<button class="btn sm${B.area ? ' on' : ''}" data-act="area">📐 ${tr('Область', 'Area')}</button>`;
    } else if (m === 'del') s.innerHTML = `<button class="btn sm" data-act="dig-">➖</button><b class="digv">⛏️ ${B.dig}×${B.dig}×${B.dig}</b><button class="btn sm" data-act="dig+">➕</button><button class="btn sm${B.area ? ' on' : ''}" data-act="area">📐 ${tr('Область', 'Area')}</button>`;
    else if (m === 'boom') s.innerHTML = `<button class="btn sm" data-act="pow-">➖</button><b class="digv">🧨 ${Boom.pow} · ⌀${BOOM.R(Boom.pow) * 2}</b><button class="btn sm" data-act="pow+">➕</button>`;
    else s.innerHTML = '';
    $('#hint', this.hud).textContent = { look: '', art: Art.hint(), add: tr('🧱 Тап — поставить блок', '🧱 Tap to place a block'), del: tr('⛏️ Тап — убрать блок', '⛏️ Tap to remove a block'), paint: tr('🎨 Тап — перекрасить', '🎨 Tap to repaint'), fire: tr('🔥 Тап по дереву в лесу — поджечь, по горящему — потушить', '🔥 Tap a forest tree to set it on fire, a burning one to put it out'), place: tr('🎯 Наведи и жми ✅ (тап — закрепить место)', '🎯 Aim and press ✅ (tap to pin the spot)'), boom: tr('🧨 Тап: поставить динамит. Через 10 секунд взрыв', '🧨 Tap to set the dynamite. It goes off in 10 seconds') }[m] || (TOOLS[m] ? TOOLS[m][0] + ' ' + TOOLS[m][1] : '');
    if (typeof BlockPal !== 'undefined' && m !== 'add' && m !== 'paint') BlockPal.close();
  },
  // The right hand column, bottom up: crouch and wings, jump, the green button with its caption; above them the rows of what is selected.
  // The buttons never change places: only the picture on the green one and the rows above it do.
  refreshActs() {
    const B = Build, a = $('#acts', this.hud), f = this.fc = this.focus(), p = this.p, up = p && (p.fly || this.ride && this.ride.kind === 'dragon');
    let x = '';
    if (B.mode === 'place' && B.ghost && B.ghost.pin)   // a pinned spot: fine steps around it
      x = `<div class="pad"><button class="btn" data-act="n-l">⬅️</button><button class="btn" data-act="n-f">⬆️</button><button class="btn" data-act="n-r">➡️</button><button class="btn" data-act="n-d">🔽</button><button class="btn" data-act="n-b">⬇️</button><button class="btn" data-act="n-u">🔼</button></div>`;
    else if (B.mode === 'look' && B.sel) {
      const S = B.sel.it.meta.size, rs = (B.sel.it.base || B.sel.it).meta.rs;   // an item that can change its size: a row per axis, the size in centimetres between the buttons
      x = B.rsAxes(B.sel).map(k => { const q = rs['whd'[k]]; return `<div class="row2 szr"><button class="btn sm${S[k] <= q[0] ? ' off' : ''}" data-act="sz${k}-">➖</button><span>${'↔️↕️↗️'.slice(k * 2, k * 2 + 2)} ${S[k] * 5}</span><button class="btn sm${S[k] >= q[1] ? ' off' : ''}" data-act="sz${k}+">➕</button></div>`; }).join('');
    } else if (B.mode !== 'look' && B.area && B.reg) {
      const bx = B.regBox();
      x = `<div class="selname">📐 ${bx[3] - bx[0] + 1}×${bx[5] - bx[2] + 1}×${bx[4] - bx[1] + 1}${B.reg.b ? '' : tr(' · второй угол?', ' · second corner?')}</div><div class="row2"><button class="btn" data-act="r-u">🔼</button><button class="btn" data-act="r-d">🔽</button><button class="btn red" data-act="r-x">❌</button></div>`;
    }
    // the nodes stay, only their contents change: a finger that holds the green button keeps its target while the rows above it appear
    if (!a._n) { a.className = 'col'; a.innerHTML = '<div class="xr"></div><div class="selname"></div><button class="btn big go" data-k="E"></button><button class="btn big" data-k="␣"></button><div class="row2 low2"></div>'; a._n = [...a.children]; a._h = []; }
    const N = a._n, put = (k, html) => { if (a._h[k] !== html) { a._h[k] = html; N[k].innerHTML = html; } };
    put(0, x); N[0].classList.toggle('hidden', !x); put(1, f.l || ''); N[1].classList.toggle('hidden', !f.l);
    const g = N[2]; put(2, f.e + (f.pet ? '<i class="more"></i>' : '')); g.classList.toggle('off', !(f.a || f.hold || f.pet));
    if (f.hold) { g.dataset.hold = f.hold; delete g.dataset.act; } else { g.dataset.act = 'go'; if (g.dataset.hold) { this.keys[g.dataset.hold] = false; g.classList.remove('down'); } delete g.dataset.hold; }
    if (f.pet) g.dataset.long = 'pet'; else delete g.dataset.long;
    const nos = !up && this.ride && this.seat === 0 && this.ride.car && this.ride.car.units && Vcls.get(this.ride.car).nos;   // at the wheel of a fast car the jump is the nitro (78_drive.js pedal)
    const hj = !up && !nos && this.hornJump(), j = N[3], jh = up ? 'hold_up' : nos ? 'nitro' : hj ? 'horn' : 'jump'; if (j.dataset.hold !== jh) { if (j.dataset.hold) this.keys[j.dataset.hold] = false; j.dataset.hold = jh; j.classList.remove('down', 'off'); j.style.background = ''; j._q = null; } put(3, up ? '🔼' : nos ? '🔥' : hj ? '📯' : '⤴️');
    put(4, `<button class="btn big low${p && p.fly ? ' on' : ''}" data-act="fly" data-k="F">🪽</button>${up ? '<button class="btn big low" data-hold="hold_down">🔽</button>' : this.ride ? this.carBtns(hj) : this.duckBtn()}`);
    if (this.petOn) { if (f.pet) this.pet(true); else this.pet(false); }
  },
  // crouching sits right under the jump: a tap switches it (holding a third button while walking and looking takes a third finger)
  // The on-screen joystick (the walking one and the one of the big map): jx, jy is how far the finger is from where it landed, in units of a
  // full deflection. Past the edge of the ring (1.45, kept down to 1.25) the player runs: the knob goes out onto the ring and both light up
  stick(jx, jy) {
    const l = Math.hypot(jx, jy), run = this.jr = l > (this.jr ? 1.25 : 1.45); if (l > 1) { jx /= l; jy /= l; }
    this.joy[0] = jx; this.joy[1] = jy; const jb = this.hud && $('#joyb', this.hud), jk = jb && $('#joyk', jb); if (!jk) return;
    const r = run ? 56 : 44; jk.style.transform = `translate(-50%,-50%) translate(${jx * r}px,${jy * r}px)`; jb.classList.toggle('run', run);
  },
  // What the held keys mean right now: one table for every context (tools/keys.test.mjs). On foot (Anton's choice, 2026-12-02): Ctrl
  // crouches (C too), Shift or W tapped twice runs. Flying, Shift goes down. In a vehicle or on a seat neither crouching nor running
  // means anything, so Shift is free for the vehicle (Drive, Plane: down). A tool held in the hands may take Shift for itself:
  // s.own (Walk.shiftOwn() of that module) then wins over the run. k: the held key codes; s: { fly, ride, sit, own, ww (W twice), jr, runL }
  keyMap(k, s) {
    const sh = !!(k.ShiftLeft || k.ShiftRight), ct = !!(k.ControlLeft || k.ControlRight), foot = !s.ride && !s.sit;
    return {
      duck: foot && !!(k.KeyC || ct && !s.fly),
      run: foot && !s.fly && !!(sh && !s.own || s.ww || s.jr || s.runL),
      down: !!s.fly && !s.ride && sh,
    };
  },
  // a tool in the hands that takes Shift for itself (the fire hose: it sprays) sets Walk.shiftOwn to a function that says so
  shiftOwn() { return false; },
  // while Ctrl is held for crouching, Ctrl+W (close the tab, cannot be stopped outside a Mac) asks first instead of closing the game
  ctrlGuard(on) {
    if (IN_WORKER || /Mac|iPhone|iPad/.test(navigator.platform || '')) return;
    if (on && !this.cg) addEventListener('beforeunload', this.cg = e => { if (Game.state === 'walk') { e.preventDefault(); e.returnValue = ''; } });
    else if (!on && this.cg) { removeEventListener('beforeunload', this.cg); this.cg = null; }
  },
  // W (or ↑) pressed twice in a short while runs until it is let go; t in seconds. Returns whether this press starts a run
  fwdTap(code, down, rep, t) {
    if (code !== 'KeyW' && code !== 'ArrowUp') return false;
    if (!down) return this.ww = false;
    if (rep) return false;
    this.ww = t - (this.wT == null ? -1e9 : this.wT) < TAP2; this.wT = this.ww ? null : t; return this.ww;
  },
  // once: the player walks at full pace for a while and has never run yet, so they learn how
  runHint(dt, ml, runQ, wet) {
    if (this.runT < 0) return; if (runQ || this.runK > .5) { this.runT = -1; store.set('runH3', 1); return; }
    if (this.runT == null) this.runT = store.get('runH3') ? -1 : 0; if (this.runT < 0 || VR.two) return;
    this.runT = ml > .9 && this.p.ground && !this.p.fly && !wet && !this.ride ? this.runT + dt : Math.max(0, this.runT - dt);
    if (this.runT > 4) { this.runT = -1; store.set('runH3', 1); toast(Mouse.desk && !this.joyId ? tr('🏃 Бег: Shift или W дважды', '🏃 To run, hold Shift or tap W twice') : tr('🏃 Бег: дотяни джойстик за край круга', '🏃 To run, push the joystick past the edge of its ring'), 3600); }
  },
  // in a vehicle crouching means nothing: the horn (held, at the wheel) and the radio take its place
  // at the wheel of a vehicle that cannot jump (not a horse or a camel) the jump button and Space are the horn (Horn.frame in 78_radio.js)
  hornJump() { const u = this.ride, c = u && u.car; return !!(c && this.seat === 0 && c.net == null && u.kind !== 'dragon' && c.kind !== 'boat' && !c.veh.glide && !c.veh.pax && !(Drive.steed(u) && !c.veh.off)); },   // no horn on a rowing boat or a kayak
  carBtns(hj) { const u = this.ride, c = u.car; return (Drive.wheelFree() ? `<button class="btn big low" data-act="wheel">${TOWN_EMO[u.id] || '🚗'}</button>` : '') + Arm.btn() + (this.seat === 0 && c.net == null && Till.has(c) ? Till.btn(c) : '') + (!hj && this.seat === 0 && c.net == null && c.kind !== 'boat' && !c.veh.glide && !c.veh.pax ? '<button class="btn big low" data-hold="horn" data-k="H">📯</button>' : '') + Hitch.btn() + Slip.btn() + (Radio.can() ? `<button class="btn big low" data-act="radio" data-k="R">📻<i class="rdf">${Radio.mine() >= 0 ? RADIO_ST[Radio.mine()].f.toFixed(1) : '·'}</i></button>` : ''); },   // the station on the button
  duckBtn() { return `<button class="btn big low${this.p && this.p.duck ? ' on' : ''}" data-act="duck" data-k="C">⤵️</button>`; },
  // the room the player stands in: its key in ROOM, '' in the garden or outside the lot, null in a world without rooms
  roomKey() {
    const m = this.w && this.w.meta, p = this.p; if (!m || !m.rooms) return null;
    const f = Math.floor((p.y - (m.ly || 0) - GY + .5) / (m.fh || FH)), x = p.x - m.ox, z = p.z - m.oz;
    for (const r of m.rooms) if (r[0] === f && x > r[2] && x < r[4] + 1 && z > r[3] && z < r[5] + 1) return r[1];
    return '';
  },
  // The name of the place the player stands in, outside their lot ('' on it or in a world with none): the first thing of the hint line.
  // Every module that knows places answers with its label, the nearest claim first; the book of finds (79_finds.js) keeps what was named.
  where() {
    const w = this.w, p = this.p, lot = w && w.lot; if (!lot || !w.T || !(p.x < 0 || p.z < 0 || p.x >= lot.sx || p.z >= lot.sz)) return '';
    const T = w.T; T.at(p.x, p.z);
    const si = Math.floor(p.x / SLOT), sl = p.z >= 0 && p.z < SLOT && T.built(si) ? w.slot(si) : null;
    return Under.hint(p) || Plane.hint() || Air.label(T, p.x, p.z) || Settle.label(T, p.x, p.z) || Mill.label(T, p.x, p.z) || Odds.label(T, p.x, p.z) || (T.isleName && T.isleName(p.x, p.z)) || (sl ? (sl.shop ? SHOPS[sl.shop].e + ' ' + SHOPS[sl.shop].n : PLACE_UI.nb) : p.z >= ROAD.side0 && p.z <= ROAD.side1 + 1 && T.flat > .9 ? PLACE_UI.street : T.pool || T.h < WL ? PLACE_UI.water : p.y < T.h - 5 && T.wl ? RELIEF_UI.cave.join(' ') : T.vo ? RELIEF_UI.volcano.join(' ') : T.dry ? RELIEF_UI.rift.join(' ') : T.snk ? RELIEF_UI.sink.join(' ') : T.lf === 1 ? RELIEF_UI.canyon.join(' ') : T.m > .3 ? (p.y > LG + 230 ? PLACE_UI.summit : PLACE_UI.mount) : T.sand ? PLACE_UI.beach : T.b ? BIOME_UI[BIOMES[T.b]].join(' ') : T.f > .45 ? PLACE_UI.forest : PLACE_UI.meadow);
  },
  roomHint() {
    if (Build.mode !== 'look') return;
    const m = this.w.meta, p = this.p, h = $('#hint', this.hud); let txt = '';
    const lot = this.w.lot, out = lot && (p.x < 0 || p.z < 0 || p.x >= lot.sx || p.z >= lot.sz);
    if (out) { // outside the lot: the name of the area
      txt = this.where();
      txt += ' · ' + tr('{0} м от дома', '{0} m from home', Math.round(Math.hypot(p.x - lot.sx / 2, p.z - lot.sz / 2) / 5));
    } else if (m.rooms) {
      const f = Math.floor((p.y - (m.ly || 0) - GY + .5) / (m.fh || FH)), x = p.x - m.ox, z = p.z - m.oz;
      txt = tr('🌳 Сад', '🌳 Garden');
      for (const r of m.rooms) if (r[0] === f && x > r[2] && x < r[4] + 1 && z > r[3] && z < r[5] + 1) { const d = ROOM[r[1]]; txt = (d.e || '🚶') + ' ' + d.n + (m.nf > 1 ? ' · ' + tr('{0} эт.', 'floor {0}', f + 1) : ''); break; }
    }
    if (h.textContent !== txt) h.textContent = txt;
  },
  // does the player intersect a box of cells
  overlaps(x, y, z, w, h, d) { const p = this.p; return p.x + PW > x && p.x - PW < x + w && p.y + this.ph() > y && p.y < y + h && p.z + PW > z && p.z - PW < z + d; },
  ph() { return this.p.duck ? PHC : PH; },   // the height of the body right now
  hitTest(x, y, z, ph) {
    if (this.ride || Sit.on) return false;   // seated in a vehicle or on a seat: it carries the player
    const w = this.w, x0 = Math.floor(x - PW), x1 = Math.floor(x + PW - 1e-6), y0 = Math.floor(y + 1e-6), y1 = Math.floor(y + (ph || this.ph()) - 1e-6), z0 = Math.floor(z - PW), z1 = Math.floor(z + PW - 1e-6);
    if (!w.inf && (x0 < 0 || z0 < 0 || x1 >= w.sx || z1 >= w.sz)) return true;
    const sg = w.sg; if (!w.noGen && !this.p.fly && this.p.mode !== 'fly') w.sg = 1;   // the player's own body: land it touches that is not loaded yet is made at once, or they would fall through it (32_land.js col). Not where the land makes no columns (high in the air, Land.aloft: there is no ground to fall through, and a column made for a body in the sky cost the frame 0.4 s)
    for (let Y = y0; Y <= y1; Y++) for (let Z = z0; Z <= z1; Z++) for (let X = x0; X <= x1; X++) if (w.solid(X, Y, Z)) { w.sg = sg; return true; }
    w.sg = sg;
    return Town.hit(x, y, z) || Pen.hit(x, y, z);   // cars and everything else that drives along the street; the gate leaves of the pens (79_pen.js)
  },
  // jumping onto a vehicle: in the air the player climbs up to 4 cells (80 cm) of a bonnet, a truck bed or a roof per jump
  mantle(x, z) {
    const p = this.p; if (p.fly || p.ground) return;
    const t = Town.top(x, z), up = t == null ? 0 : t - p.y;
    if (up <= 0 || up > 4 - (p.mant || 0) || this.hitTest(x, t, z)) return;
    p.mant = (p.mant || 0) + up; p.x = x; p.z = z; p.y = t; if (p.vy < 0) p.vy = 0;
  },
  // Climbing by the shape of the voxels. In the air and pressed against an obstacle, the player looks at the cells right in front
  // (column c across the axis ax, on the side sg) for a hold: a solid cell with a free one above it. That is the top of a fence or
  // a hedge, a rail, a branch, a step of a bush, a window sill. A hold up to knee height is stepped onto when the body fits there;
  // a higher one within the reach of the hands is grabbed: the fall becomes a slow slide and the next jump starts from that spot
  // (see update), so a few jumps in a row take the player up and over. A flat wall has no such cell in reach and stays a wall.
  climb(x, z, ax, sg) {
    const p = this.p, w = this.w; if (p.fly || p.ground || this.ride || Sit.on) return;
    const u = ax ? z : x, v = ax ? x : z, c = Math.floor(sg > 0 ? u + PW - 1e-6 : u - PW), a0 = Math.floor(v - PW), a1 = Math.floor(v + PW - 1e-6);
    let hold = false;
    for (let Y = Math.floor(p.y + 1e-6) + 1; Y <= p.y + HAND; Y++) {
      let led = false; for (let a = a0; a <= a1 && !led; a++) { const X = ax ? a : c, Z = ax ? c : a; led = w.solid(X, Y - 1, Z) && !w.solid(X, Y, Z); }
      if (!led) continue;
      if (Y - p.y <= KNEE && !this.hitTest(x, Y, z)) { p.x = x; p.z = z; p.y = Y; p.vy = clamp(p.vy, 0, 8); return; }   // onto the hold, with the rest of the jump as a small hop over it
      hold = true;
    }
    if (hold) { p.hang = 1; p.hyaw = ax ? (sg > 0 ? 0 : Math.PI) : sg * Math.PI / 2; }
  },
  // carried along by what the player stands on (or pushed by a bumper): the walls of the world still stop them
  // ---- the player led along points to the way in of a big vehicle and back (the gangway of a ship, the hall, the stairs and the aisle of
  // a plane): one walk for whoever leads. G: { P: [[x, y, z], ...], i: the point walked to }, sp: the pace; the height follows the leg, the
  // eyes look ahead and level out. True when the last point is reached. Walk moves nobody who is led (leader, tick) ----
  lead(G, sp, dt) {
    const p = this.p; let d = sp * dt;
    while (d > 0 && G.i < G.P.length) {
      const B = G.P[G.i], dx = B[0] - p.x, dz = B[2] - p.z, L = Math.hypot(dx, dz);
      if (L <= d) { p.x = B[0]; p.z = B[2]; p.y = B[1]; G.i++; d -= L; continue; }
      const A = G.P[G.i - 1], f = d / L; p.x += dx * f; p.z += dz * f; const tot = Math.hypot(B[0] - A[0], B[2] - A[2]) || 1; p.y = A[1] + (B[1] - A[1]) * clamp(1 - Math.hypot(B[0] - p.x, B[2] - p.z) / tot, 0, 1);
      p.yaw += _wrap(Math.atan2(dx, dz) - p.yaw) * Math.min(1, dt * 5); p.pitch *= 1 - Math.min(1, dt * 3); d = 0;
    }
    p.vy = 0; p.ground = true; if (this.me) this.me.gait = 1;
    return G.i >= G.P.length;
  },
  // who leads the player now (nobody: null): their own walk does not move them meanwhile
  leader() { return Plane.go || Ships.go || Ufo.me || Under.cl || null; },
  shift(dx, dz) { const n = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dz || 0)) / .4)), p = this.p, x0 = p.x, z0 = p.z; for (let i = 0; i < n; i++) this.moveStep(dx / n, 0, (dz || 0) / n); if (this.tpL) { this.tpL[0] += p.x - x0; this.tpL[1] += p.z - z0; } },   // being carried is not walking: the body keeps still
  // walking onto a ledge without a jump: up to STEP cells, when the body fits both above the old spot and on the new one.
  // The feet move at once; stepY is how far the drawn body is still below them (it eases to zero, see update)
  stepUp(x, z) {
    const p = this.p; if (!p.ground || p.fly) return false;
    // the top of a vehicle need not be a whole cell (a ship heaving and pitching on the waves, 77_ship.js): up onto it exactly
    { const t = Town.top(x, z), s = t == null ? 0 : t - p.y; if (s > 0 && s <= STEP && !this.hitTest(p.x, t, p.z) && !this.hitTest(x, t, z)) { p.x = x; p.z = z; p.y = t; this.stepY = Math.max(-STEP, (this.stepY || 0) - s); return true; } }
    const f = Math.ceil(p.y - 1e-6) - p.y;   // feet on a road ramp (10_shape.js) stand between whole cells: first the step up to the next whole one
    for (let s = f > 1e-6 ? f : 1; s <= STEP + 1e-6; s++) { if (this.hitTest(p.x, p.y + s, p.z)) return false; if (!this.hitTest(x, p.y + s, z)) { p.x = x; p.z = z; p.y += s; this.stepY = Math.max(-STEP, (this.stepY || 0) - s); return true; } }
    return false;
  },
  // crouched, the player does not walk off an edge: a step is refused when nothing within STEP cells below would carry the feet
  edge(x, z) { const p = this.p; return p.duck && p.ground && !p.fly && !this.hitTest(x, p.y - STEP, z, STEP); },
  // What carries the feet where a road ramp is under them (shaped blocks, 10_shape.js): the highest support under the four corners and the
  // middle of the body, a sloped top in the cell of the feet or the one below, or the top of a whole block below them. null: no ramp there
  rampTop(x, y, z) {
    const w = this.w; if (!w.nshp) return null;
    const Y = Math.floor(y + 1e-6), e = PW - .05; let t = -1e9, any = false;
    for (let k = 0; k < 5; k++) {
      const px = k ? x + (k & 1 ? e : -e) : x, pz = k ? z + (k & 2 ? e : -e) : z;
      let s = Shape.top(w, px, Y, pz); if (s == null) s = Shape.top(w, px, Y - 1, pz); if (s != null) any = true; else if (w.solid(Math.floor(px), Y - 1, Math.floor(pz))) s = Y; else continue;
      if (s > t) t = s;
    }
    return any ? t : null;
  },
  // the feet follow the ramp: lifted onto its top, and while on the ground kept on it going down (up to 0.6 of a cell, then they fall)
  onRamp(snap) {
    const p = this.p; if (p.fly || this.ride || Sit.on) return;
    const t = this.rampTop(p.x, p.y, p.z); if (t == null) return;
    if (t >= p.y - 1e-6 ? t - p.y < 1.01 : snap && p.ground && p.y - t < .6) { p.y = t; p.ground = true; if (p.vy < 0) p.vy = 0; }
  },
  moveStep(dx, dy, dz) {
    const p = this.p;
    if (dx) { const nx = p.x + dx; if (!this.hitTest(nx, p.y, p.z)) { if (!this.edge(nx, p.z)) p.x = nx; } else if (!this.stepUp(nx, p.z)) { this.mantle(nx, p.z); if (p.x !== nx) this.climb(nx, p.z, 0, Math.sign(dx)); } }
    if (dz) { const nz = p.z + dz; if (!this.hitTest(p.x, p.y, nz)) { if (!this.edge(p.x, nz)) p.z = nz; } else if (!this.stepUp(p.x, nz)) { this.mantle(p.x, nz); if (p.z !== nz) this.climb(p.x, nz, 1, Math.sign(dz)); } }
    if (dy) {
      const ny = p.y + dy;
      if (!this.hitTest(p.x, ny, p.z)) { p.y = ny; if (dy < 0) p.ground = false; }
      else { if (dy < 0) { const t = Town.top(p.x, p.z); p.y = t != null && t >= ny && t <= p.y + 1e-6 && !this.hitTest(p.x, t, p.z) ? t : Math.ceil(ny - 1e-9); p.ground = true; } p.vy = 0; }   // on a block: a whole cell; on a vehicle: its top, which may not be
    }
    if (this.w.nshp && (dx || dz || dy < 0)) this.onRamp(!!(dx || dz));
  },
  // Is this eye under water? [height of the surface above it, density of the water, its colour r, g, b] for Render (20_gl.js), or null.
  // The colour darkens with the depth of the eye and with the night.
  under(e) {
    const w = this.w, X = Math.floor(e[0]), Z = Math.floor(e[2]), wet = Y => { const id = w.get(X, Y, Z); return id && w.transp[id] === 2; };
    let Y = Math.floor(e[1]); if (!wet(Y)) return null; for (let n = 0; n < 160 && wet(Y + 1); n++) Y++;
    const o = this.uwo || (this.uwo = [0, 0, 0, 0, 0]), k = Math.exp(-(Y + 1 - e[1]) * .02), d = .16 + .84 * Render.day;
    o[0] = Y + 1; o[1] = .011; o[2] = lerp(.02, .09, k) * d; o[3] = lerp(.1, .42, k) * d; o[4] = lerp(.19, .56, k) * d; return o;
  },
  // The water at the player: the height of its surface, which is the still level plus the wave standing on it here (see 23_sea.js), or null
  // on dry land. `wave` keeps the height of that wave.
  surf(p) {
    const w = this.w, X = Math.floor(p.x), Z = Math.floor(p.z), at = Y => { const id = w.peek(X, Y, Z); return !id ? 0 : w.transp[id] === 2 ? 2 : 1; };   // (peek: no water where the land is not loaded yet)
    let Y = Math.floor(p.y + 3), h = Sea.h(p.x, p.z); this.wave = h;
    if (at(Y) === 2) { for (let n = 0; n < 96 && at(Y + 1) === 2; n++) Y++; return Y + 1 + h; }
    if (h <= 0) return null;
    for (let n = Math.ceil(h), c; n-- > 0 && (c = at(Y)) !== 2;) { if (c) return null; Y--; }   // above the still water: has a crest risen this high?
    return at(Y) === 2 ? Y + 1 + h : null;
  },
  // Arriving. A world has just been entered and the player stands where no land is loaded yet (a new game, a saved game far from home,
  // a guest beside the host): the body waits for its ground. It does not fall, walk, look for what is before it or start the systems of
  // the world; the frame draws on. The first frame used to do all of it at once: the body made its columns, the look ahead made more,
  // every system asked for the ground of the place, the things of the saved game made the columns of the house, and with all that came
  // the plans of the region for whoever asked first. Anton, build 485, reported 2.2 s in the first Walk.update after an update in place
  // (1.8 s here: the body's columns 0.39 s, the columns for the look ahead 0.35 s, the ground under the feet 0.29 s, the things 0.7 s).
  // Now a frame of the wait does one thing: the first none (it is the land's own start), then the page's own plans of the place (the
  // roads and the town of the cell: every read of the ground here needs them), of the home town and of the settlement the body
  // stands in or near (a game resumed in a town made that plan whole in its first frame, 0.1 to 0.8 s: now a few ms of it a frame,
  // arrPlan), then the ground itself: the columns
  // around the body, the nearest first, a few ms of them a frame (the body's own ground is the body's to make: a worker that has just started plans
  // its region first and brings its first column seconds later; what it brings meanwhile is taken). The things of the saved game are
  // put a few a frame (things). The wait ends when the columns around the player are there and the things near them are put; at once
  // where the land makes no columns (high in the air: Land.aloft); after ARRIVE_S of waiting for the columns in any case (the
  // plan takes what it takes: every step of it is some of its stages). → true while the body waits
  // the settlement whose plan the body waits for: the one a column around the body that is not made yet is made from (arrOwed), else
  // the one the body stands in or near (within ARRIVE_TOWN of its edge: its streets and people are asked for in the first frame of
  // the game). The home town's is asked of the land's queue by the net of the road to town (Town.net). A plan is 0.1 to 0.8 s of
  // work: the wait makes it a few ms a frame (Settle.step) → the settlement or null
  arrPlan() {
    const s0 = this.arrOwed(); if (s0) return s0; const w = this.w, p = this.p, s = Settle.at(w.T, p.x, p.z);
    return s && !s.plan && Math.hypot(p.x - s.x, p.z - s.z) < s.R + ARRIVE_TOWN ? s : null;
  },
  // ms of a frame of the wait for the plan, gap ms after the frame before it: ARRIVE_MS at 60 frames a second, a share of the frame
  // where frames are slow (20 a second: 12 ms; a page that draws a frame in a second: ARRIVE_SLOW), so that a plan of half a second
  // is a wait of a second or two on any device and not of a hundred frames
  arrMs(gap) { return Math.max(ARRIVE_MS, Math.min(ARRIVE_SLOW, gap * ARRIVE_SHARE)); },
  // the settlement a column around the body that is not made yet needs the plan of (Settle.owed) → the settlement or null
  arrOwed() {
    const w = this.w, T = w.T, p = this.p; if (!Settle.on) return null; const cx = Math.floor(p.x) >> 4, cz = Math.floor(p.z) >> 4;
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) if (!w.cols.has(ckey(cx + dx, cz + dz))) { const s = Settle.owed(T, (cx + dx) * 16, (cz + dz) * 16); if (s) return s; }
    return null;
  },
  // has the body come to ground of a settlement nobody planned yet (where the land makes columns at all)
  unplanned() { const w = this.w; return !!w.inf && !w.noGen && !!this.arrOwed(); },
  arriving() {
    const a = this.arr, w = this.w, p = this.p, cx = Math.floor(p.x) >> 4, cz = Math.floor(p.z) >> 4;
    const next = () => { let m = null, md = 1e9; for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) if (!w.cols.has(ckey(cx + dx, cz + dz))) { const d = Math.hypot((cx + dx) * 16 + 8 - p.x, (cz + dz) * 16 + 8 - p.z); if (d < md) { md = d; m = [cx + dx, cz + dz]; } } return m; };
    let miss = next();
    if (!w.inf || w.noGen || now() - a.t0 > ARRIVE_S * 1000) miss = null;
    else if (!miss && this.things(12) && this.pending.some(s => Math.abs(s[1] - p.x) < 48 && Math.abs(s[3] - p.z) < 48)) return true;
    if (!miss && (a.n > 3 || !w.inf || w.noGen || now() - a.t0 > ARRIVE_S * 1000)) { this.arr = null; return false; }   // (not before the plans of the place are made: a.n)
    const n = a.n++; if (n === 1) w.T.at(p.x, p.z); else if (n === 2) try { Town.net(); } catch (e) { Guard.fail('Town.net', e); }
    else if (n === 3) {   // the plan the ground waits for, a few ms a frame: this stage again until it is whole
      const s = this.arrPlan();
      if (s) { const t = now(), ms = this.arrMs(t - (a.tp || t)); a.tp = t; a.n = 3; a.t0 = t; try { Settle.step(w, s, ms); } catch (e) { Guard.fail('Settle.step', e); a.n = 4; } }
    } else if (n > 3 && miss) { const t0 = now(); do w.own(miss[0], miss[1]); while (now() - t0 < ARRIVE_MS && (miss = next())); }
    this.things(4);
    return true;
  },
  // The things of the saved game are put as the library has them, a few a frame (ms of it): making a thing from its row is work (a
  // thing of a size of its own is built for it, Lib.sized), and all of them at once took 0.2 s of the first frame of a furnished house.
  // → are some still waiting
  things(ms) {
    const P = this.pending; if (!P || !P.length) return false; const w = this.w, t0 = now(); let k = 0, i = 0;
    for (; i < P.length; i++) {
      const s = P[i], it = Lib.byId[s[0]]; if (!it) continue; if (it.state < 2) { P[k++] = s; continue; } if (it.state !== 2) continue;
      if (now() - t0 > ms) break;
      const q = rowInst(it, s); Net.mute++; try { w.addInst(q); } finally { Net.mute--; }
    }
    for (; i < P.length; i++) P[k++] = P[i]; P.length = k; return k > 0;
  },
  update(dt) {
    const p = this.p, k = this.keys, w = this.w;
    // A place of the player that is not a number goes no further than the start of the frame: back to the last one that was, and told
    // once with who was carrying them (before the walk itself: its searches for the floor never end at a height that is no number)
    { const s = p.x + p.y + p.z + p.yaw + p.pitch + p.vy, o = this.okP || (this.okP = [0, 0, 0, 0, 0, 0]);
      if (s - s === 0) { o[0] = p.x; o[1] = p.y; o[2] = p.z; o[3] = p.yaw; o[4] = p.pitch; o[5] = 1; }
      else { Guard.fail('Walk.update', new Error('the player is at ' + [p.x, p.y, p.z] + ', looking ' + [p.yaw, p.pitch] + ', falling ' + p.vy + (this.ride ? ', riding ' + this.ride.id : '') + ': not a number')); const sp = w.meta.spawn; if (!o[5]) { o[0] = sp.x; o[1] = sp.y + 2; o[2] = sp.z; } p.x = o[0]; p.y = o[1]; p.z = o[2]; p.yaw = o[3]; p.pitch = o[4]; p.vy = 0; } }
    // The body has come to ground of a settlement nobody planned yet (it outran the land's queue): it waits for that ground as a body
    // put into a world does, the plan a few ms a frame, where its own physics would make the whole plan in this frame
    if (!this.arr && this.unplanned()) this.arr = { t0: now(), n: 3 };
    if (this.arr && this.arriving()) return;
    let mx = this.joy[0], mz = -this.joy[1];
    if (k.KeyW || k.ArrowUp) mz += 1; if (k.KeyS || k.ArrowDown) mz -= 1; if (k.KeyD || k.ArrowRight) mx += 1; if (k.KeyA || k.ArrowLeft) mx -= 1;
    let ml = Math.hypot(mx, mz); if (ml > 1) { mx /= ml; mz /= ml; }
    if (BigMap.scr() && !BigMap.play && ml > .05) BigMap.setPlay(true);   // the map just to look at (👁) does not walk: moving turns it into play from above (🎮)
    if (BigMap.scr()) { [mx, mz] = BigMap.steer(mx, mz, dt); ml = Math.min(1, Math.hypot(mx, mz)); }   // the map is open (north up): up on the screen is up (73_minimap_big.js)
    if (Law.frozen()) { mx = mz = ml = 0; this.jumpQ = false; this.jumpBuf = 0; }   // in the hands of the police (79_law.js)
    if (this.ride) { Drive.input(mx, mz, dt); mx = mz = ml = 0; if (this.jumpQ || k.Space || k.jump) Drive.jq = .2; }   // seated: the keys are the pedals and the wheel, the stick is where to go (Drive.input, 73_aim.js)
    if (Sit.on) { Sit.input(ml, this.jumpQ || k.hold_up || k.Space || k.jump); mx = mz = ml = 0; this.jumpQ = false; }   // on a seat: the joystick or a jump stands the player up (see 78_sit.js)
    const led = !!this.leader(); if (led) { mx = mz = ml = 0; this.jumpQ = false; }   // led between the check-in desk and the plane seat (77_plane.js): the walk moves the player
    // the keys by context (keyMap): running = Shift, W twice, the joystick pushed past the edge of its ring (touch, the big map, bare hands
    // in VR: Walk.jr) or a click of the left stick (gamepads, VR controllers: Walk.runL, it lasts until the stick is let go)
    const km = this.keyMap(k, { fly: p.fly, ride: this.ride, sit: Sit.on, own: this.shiftOwn(), ww: this.ww, jr: this.jr, runL: this.runL });
    const runQ = km.run; if (this.runL && ml < .15) this.runL = false;
    // crouching: the ⤵️ button switches it, Ctrl or C holds it; a jump or starting to run stands the player up. Under a low ceiling the body stays down until it fits
    if (this.ride || Sit.on || this.jumpQ || k.Space || k.jump || runQ && ml > .2) this.duck = false;
    { const dk = this.duck || km.duck ? 1 : 0; if (dk && !this.ride && !Sit.on) p.duck = 1; else if (p.duck && !this.hitTest(p.x, p.y, p.z, PH)) p.duck = 0;
      if (this.duckOn !== p.duck) { this.duckOn = p.duck; const b = $('[data-act=duck]', this.hud); if (b) b.classList.toggle('on', !!p.duck); } }
    // in the water up to the hips, and the sea counts with its waves: a swimmer rises and falls with the surface. The water moves with the wave
    // and less so with depth (Sea.fade), so a diver under a crest is carried only a little
    const top = p.fly || this.ride || Sit.on ? null : this.surf(p), inWater = top != null && p.y + 3 < top;
    if (inWater && !this.wet && p.vy < -12) Splash.at(p.x, top, p.z, -p.vy / 45);   // dropped into the water: the faster, the bigger the splash (a swimmer bobbing at the surface makes none)
    const carry = inWater && this.wet ? clamp((this.wave - this.wave0) * Sea.fade(top - p.y - 3), -1.5, 1.5) : 0; this.wet = inWater; this.wave0 = this.wave;
    // flying has its own speed (menu ☰, up to ×16): high above the world it takes a while to get anywhere at walking pace
    // running needs the feet on the ground and the way ahead (forward or slanting forward); in the air the pace of the take-off is kept
    { const r = runQ && !p.duck && !inWater && !this.ride && !Sit.on && !led && mz > .3 ? 1 : 0; if (p.ground || inWater || p.fly || !r) this.runK += (r - this.runK) * Math.min(1, dt * (r ? 5 : 8)); if (this.runK < .01) this.runK = 0; }
    const sp = (p.fly ? 26 * this.fspd : p.duck ? 17 * DUCK : 17 * (1 + (RUN - 1) * this.runK)) * (inWater ? .55 : 1), sy = Math.sin(p.yaw), cy = Math.cos(p.yaw);
    this.runHint(dt, ml, runQ, inWater);
    const vx = (sy * mz - cy * mx) * sp, vz = (cy * mz + sy * mx) * sp;
    const upK = k.hold_up || k.Space, dnK = k.hold_down || km.down;
    // flying up and down: the held button sets the speed to reach, the speed itself eases to it (a soft start and a soft stop)
    if (p.fly) { const vv = 20 * Math.max(1, Math.sqrt(this.fspd)); this.fvy += ((upK ? vv : 0) - (dnK ? vv : 0) - this.fvy) * (1 - Math.exp(-dt * 9)); if (Math.abs(this.fvy) < .02) this.fvy = 0; p.vy = this.fvy + VR.climb(p, sp * mz); }
    else {
      this.fvy = 0;
      p.vy -= (inWater ? 20 : GRAV) * dt;
      // jump: the button may be pressed a little before landing or right after stepping off a ledge, so it is not "lost" while running
      p.air = p.ground ? 0 : (p.air || 0) + dt; if (p.ground) p.mant = 0;
      // hanging on a hold found by climb(): a slow slide instead of a fall, and a jump is allowed as if from the ground
      if (p.hang && !p.ground) { if (!p.hung) Sfx.play('step', p); p.air = 0; if (p.vy < -1.5) p.vy = -1.5; } p.hung = !!p.hang && !p.ground; p.hang = 0;
      // the jump button next to a ball kicks it instead (78_ball.js: the same law for the player and the townsfolk)
      const kick = Ball.kickIn(p, !Law.frozen() && (this.jumpQ || upK || k.jump), dt);
      if (!kick && !Law.frozen() && (this.jumpQ || upK || k.jump)) this.jumpBuf = .18; else this.jumpBuf = Math.max(0, (this.jumpBuf || 0) - dt);
      if (this.jumpBuf > 0 && (p.air < .14 || inWater) && p.vy <= 1) { p.vy = inWater ? 9 : 17; p.ground = false; p.air = 1; this.jumpBuf = 0; }
      if (p.vy < -90) p.vy = -90;
    }
    this.jumpQ = false;
    // action at the crosshair: holding the button repeats it
    if (k.act && Build.mode !== 'look' && Build.mode !== 'place') { this.actT -= dt; if (this.actT <= 0) { Build.tap(Build.hit); this.actT = .17; } } else this.actT = 0;
    // room label
    this.roomT -= dt; if (this.roomT <= 0) { this.roomT = .3; this.roomHint(); }
    this.focT -= dt; if (this.focT <= 0) { this.focT = .15; this.aim(); }
    if (!led && this.hitTest(p.x, p.y, p.z)) { // stuck (e.g. in a block that was just placed): push upwards
      let done = false; const by = Math.floor(p.y);
      for (let n = 1; n <= 6 && !done; n++) for (let dy = 0; dy <= 2 && !done; dy++) for (let dz = -n; dz <= n && !done; dz++) for (let dx = -n; dx <= n && !done; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dz)) !== n) continue;
        if (!this.hitTest(p.x + dx, by + dy, p.z + dz)) { p.x += dx; p.y = by + dy; p.z += dz; done = true; }
      }
      for (let i = 1; i < 40 && !done; i++) if (!this.hitTest(p.x, by + i, p.z)) { p.y = by + i; done = true; }
    }
    const n = Math.max(1, Math.ceil(Math.max(Math.abs(vx), Math.abs(vz), Math.abs(p.vy)) * dt / .4)), h = dt / n;
    if (!led) for (let i = 0; i < n; i++) this.moveStep(vx * h, p.vy * h, vz * h);
    if (carry) { this.moveStep(0, carry, 0); if (carry > 0) p.ground = false; }
    if (p.ground && !p.fly && !this.ride && !Sit.on && w.inf) Ice.foot(p, dt); else Ice.me = null;   // a person on the ice of a lake (79_ice.js)
    // head under water: the air goes up in bubbles, a puff with every breath out and a thin trickle in between
    if (top != null && p.y + EYE < top - 1) { const b = this.bub = ((this.bub || 0) + dt) % 2.8, n = (b < .6 ? 14 : 1.5) * dt, m = Math.floor(n) + (Math.random() < n % 1 ? 1 : 0); if (m) Splash.bubbles(p.x + sy * 1.3, p.y + EYE - .9, p.z + cy * 1.3, top, m, .35); } else this.bub = 0;
    if (p.ground && !p.fly && ml > .2) { this.stepD += Math.hypot(vx, vz) * dt; if (this.stepD > 6.5 + 1.5 * this.runK) { this.stepD = 0; Sfx.play(this.runK > .5 ? 'run' : 'step', [p.x, p.y, p.z]); } }   // running: longer strides, harder footfalls
    { this.dayT = ((this.dayT || 0) + dt * this.tk) % CYC_S; const n = this.dayT > DAY_S; if (n !== this._night) { this._night = n; this.refreshActs(); this.nightBtn(); } }   // 18 minutes of day, 6 minutes of night (at ×1)
    Sky.tick(dt, this.dayT);   // the sun and the moon follow the clock; the brightness of the day (Render.day) follows the sun
    if (p.y < -40) { const s = w.meta.spawn; p.x = s.x; p.y = s.y + 2; p.z = s.z; p.vy = 0; }
    this.stepY = (this.stepY || 0) * Math.exp(-dt * 14); if (this.stepY > -.01) this.stepY = 0;
    // the eye follows the body softly (steps, crouching). It may fall behind by a cell and a half at most: a fast climb, descent or fall
    // carries it along smoothly (snapping to the body once it was 3 cells behind made a jerk every few frames); a jump far away moves it at once
    { const ty = p.y + (p.duck ? EYEC : EYE), d = ty - this.eyeY; this.eyeY = !(Math.abs(d) <= 40) ? ty : ty - clamp(d * Math.exp(-dt * 16), -1.5, 1.5); }   // (!(… <= 40): an eye that lost its number takes the body's at once)
    if (!w.meta.furn && Lib.done && Lib.loaded >= Lib.total) furnishWorld(w, P);
    this.things(6);   // the things of the saved game, as the library has them
    // doors open when approached
    for (const inst of w.insts) if (inst && inst.it.model.anim) {
      const d = inst.d, near = Math.hypot(inst.x + d[0] / 2 - p.x, inst.z + d[2] / 2 - p.z) < 9 && Math.abs(inst.y - p.y) < 8 || Town.ppl.length > 0 && Town.near(inst.x + d[0] / 2, inst.z + d[2] / 2, inst.y);
      inst.open += ((near ? 1 : 0) - inst.open) * Math.min(1, dt * 7);
    }
    Lock.tick(dt);   // the agents every device steps the same way: up to the tick of the world clock (71_lock.js)
    Mote.begin(p.x, p.y, p.z);   // fireflies, bats' kin, insects, chicks: boxes put anew every frame (24_mote.js)
    Airway.frame(p, dt);   // the long-haul airliners high over, with their contrails (77_airway.js)
    Finds.tick(dt, p); Fauna.update(dt, p); Pen.update(dt, p); Herd.update(dt, p); Leash.tick(dt, p); Under.tick(dt, p); Town.update(dt, p); RdFar.frame(p, dt); Arm.tick(dt, p); Fest.tick(dt, p); Sport.tick(dt, p); Ball.tick(dt, p); Ufo.update(dt, p); PlazaLife.tick(dt, p); Sit.tick(dt, p); Jam.tick(dt, p); Use.tick(dt); Art.tick(dt); if (w.inf) { Fire.update(dt, p, w); Volc.update(dt, p, w); Quake.update(dt, p, w); } Boom.update(dt); Navi.work(w); Law.update(dt, p); Taxi.tick(dt, p); Fix.update(dt, p); Crash.update(dt); Dent.tick(dt); Jet.update(dt); Smoke.update(dt); Flood.update(dt); Ice.tick(dt, p); Splash.tick(dt); Grass.tick(dt, w); Till.tick(dt, w); Relax.tick(dt, p, w);
    Law.mind(); Nav.keep(dt);   // whoever moved this frame, nobody ends up inside a wall (71_nav.js)
    { const bx = w.meta.box, ly = w.meta.ly || 0, ind = !!bx && p.x > bx.x0 && p.x < bx.x1 && p.z > bx.z0 && p.z < bx.z1 && p.y < ly + GY + bx.h; Sfx.wind(Wind.s); Wx.tick(dt, p, w, ind); }   // the room probe of 15_sfx.js tells how closed the place is (any house, a cave, a canopy) for the wind and the rain; the weather still asks about the own house
    Save.tick();
  },
  // where a ray first meets a cube of a thing that lets bodies through (a door, a rug: no cell of the world is taken by it): the hit of
  // a block with no block in it, thing — whose cube it is. The cubes are the body of the thing (Cmd.cells): the leaf of a door as it is shut
  cubeRay(i, e, d, far) {
    const B = Cmd.cells(this.w, i); let h = null;
    for (let q = 0; q < B.length; q += 4) {
      let t0 = 0, t1 = far, ax = 0;
      for (let a = 0; a < 3; a++) { const inv = 1 / d[a]; let ta = (B[q + a] - e[a]) * inv, tb = (B[q + a] + 1 - e[a]) * inv; if (ta > tb) { const t = ta; ta = tb; tb = t; } if (ta > t0) { t0 = ta; ax = a; } if (tb < t1) t1 = tb; }
      if (t0 > t1) continue;
      far = t0; h = { x: B[q], y: B[q + 1], z: B[q + 2], nx: 0, ny: 0, nz: 0, t: t0, id: 0, inst: 0, thing: i }; h[ax === 0 ? 'nx' : ax === 1 ? 'ny' : 'nz'] = d[ax] > 0 ? -1 : 1;
    }
    return h;
  },
  // a ray from a screen point → hit on a block / furniture / a "flat" item
  pick(sx, sy, crt) {
    const c = this.cam, w = this.w, d = c.ray(sx / innerWidth * 2 - 1, 1 - sy / innerHeight * 2);
    const reach = REACH + this.tpD;   // the third person camera hangs behind the player: the hand reaches just as far
    let hit = w.raycast(c.eye[0], c.eye[1], c.eye[2], d[0], d[1], d[2], reach, 0);
    if (Build.mode === 'look') { const a = Art.pickRay(c.eye, d, hit ? hit.t : reach); if (a) hit = a; }   // the things lying about (79_art.js)
    const cube = Build.mode === 'del' || Build.mode === 'paint';   // the pickaxe and the brush meet a thing at its cubes (cubeRay)
    if (Build.mode === 'look' || cube) { // rugs and doors have no collision: test them by their bounds
      let best = hit ? hit.t : reach;
      for (const inst of w.insts) if (inst && inst.it.meta.walk) {
        const dm = instDims(inst.it, inst.r), lo = [inst.x, inst.y, inst.z], hi = [inst.x + dm[0], inst.y + Math.max(.3, inst.it.model.size[1] / 4), inst.z + dm[2]];
        let t0 = 0, t1 = best;
        for (let a = 0; a < 3; a++) { const inv = 1 / d[a]; let ta = (lo[a] - c.eye[a]) * inv, tb = (hi[a] - c.eye[a]) * inv; if (ta > tb) { const t = ta; ta = tb; tb = t; } t0 = Math.max(t0, ta); t1 = Math.min(t1, tb); }
        if (t0 <= t1) { if (cube) { const h = this.cubeRay(inst, c.eye, d, best); if (h) { best = h.t; hit = h; } } else { best = t0; hit = { winst: inst, t: t0 }; } }
      }
    }
    if (crt && (Build.mode === 'look' || Build.mode === 'del')) { const f = Fauna.pick(c.eye, d, hit ? hit.t : reach); if (f) hit = f; const n = Town.pick(c.eye, d, hit ? hit.t : reach) || (hit ? null : Town.pick(c.eye, d, 160, true)); if (n) hit = n; }   // animals
    return hit;
  },
  // the world as seen by a camera: blocks, furniture, animals, neighbours and cars (the main view and the neighbour's view on the screens);
  // leaves blending on, so the caller can draw its translucent overlays
  scene(cam, ro, vis) {
    const w = this.w, u = PM.u, fl = !Render.ug && FarLayer.begin(cam, w);
    Finds.live = true;   // the bodies of the world are being drawn (not a thumbnail, not the picker): the book of finds looks at them from the player's eye (79_finds.js)
    if (fl) {   // the solid far levels and the ray horizon in their own coarser target, laid under the near world by depth (see FarLayer);
      // water stays with the near pass, over both: it is a few big flat faces, and the sea sheet must cover the still water under it
      Render.main(cam, ro); Feed.bind(u); w.layer = 2; w.drawOpaque(cam);
      if (RayFar.on) { RayFar.draw(w, cam, ro); gl.useProgram(PM.p); }
      FarLayer.end(); w.layer = 1;
    }
    Render.main(cam, ro); Feed.bind(u);
    w.drawOpaque(cam);
    w.drawFurn(cam, 0, true);   // all static furniture in a few batches
    Stock.draw(cam, 0);   // the goods of the shops
    // only the moving parts are drawn separately (clock hands, fan blades, flames, door leaves)
    vis.length = 0;
    for (const inst of w.insts) if (inst && (inst.h || inst.it.model.anim)) { const d = inst.d; if (cam.boxVisible(inst.x - 2, inst.y - 2, inst.z - 2, inst.x + d[0] + 2, inst.y + d[1] + 2, inst.z + d[2] + 2)) vis.push(inst); }
    InstBatch.begin();
    for (const inst of vis) inst.h ? drawInst(inst, 0) : drawInstAnim(inst, 0);
    Fauna.draw(cam); Ufo.draw(cam); PlazaLife.draw(cam); Town.draw(cam, 0); Vis.ghosts(cam, Town.ghost);
    InstBatch.flush();
    if (cam === this.cam) Fp.draw(cam); Crash.draw(); Arm.draw(); Mote.draw(cam); RdFar.draw(cam); Airway.draw(cam); Jet.draw(cam);   // the player's own body and hands (79_fp.js)
    if (RayFar.on && w.inf && !cam.sh && !cam.ortho && !Render.uw && !Render.ug && !fl) { RayFar.draw(w, cam, ro); gl.useProgram(PM.p); }   // the far horizon by a ray, behind everything drawn so far
    gl.uniformMatrix4fv(u.uModel, false, M_BLOCK); gl.uniform1f(u.uLit, 1);
    Render.blend(true); w.layer = 0;
    w.drawTransp(cam); w.drawFurn(cam, 1, true); Stock.draw(cam, 1);
    InstBatch.begin();
    Town.draw(cam, 1); Fauna.draw(cam, 1); Ufo.draw(cam, 1);
    for (const inst of vis) if (inst.h) drawInst(inst, 1); else if (inst.it.model.animT) drawInstAnim(inst, 1);
    InstBatch.flush();
    Smoke.draw(cam);   // smoke, ash and steam: translucent, after everything solid (24_smoke.js)
    gl.uniformMatrix4fv(u.uModel, false, M_BLOCK); gl.uniform1f(u.uLit, 1);
    Town.drawLines(cam); Ufo.beam(cam); Lamps.draw(cam); Flare.draw(cam); w.layer = 0; Finds.live = false;   // head torches (79_lamps.js), the lamps as points of light (57_flare.js)
  },
  // whatever casts a shadow, as seen from the light: i = 0..2 — the still world (the land and, for the two nearer maps, the furniture),
  // 3 — everything that moves (door leaves, animals, people, cars, the player's own body)
  casters(cam, i) {
    const w = this.w;
    if (i < 3) { w.drawOpaque(cam); if (i < 2) w.drawFurn(cam, 0, true); return; }
    InstBatch.begin();
    for (const inst of w.insts) if (inst && (inst.h || inst.it.model.anim)) { const d = inst.d; if (cam.boxVisible(inst.x - 2, inst.y - 2, inst.z - 2, inst.x + d[0] + 2, inst.y + d[1] + 2, inst.z + d[2] + 2)) inst.h ? drawInst(inst, 0) : drawInstAnim(inst, 0); }
    Fauna.draw(cam); Ufo.draw(cam); PlazaLife.draw(cam); Town.draw(cam, 0);
    InstBatch.flush();
  },
  draw(t, dt) {
    const p = this.p, w = this.w, cam = this.cam, B = Build;
    Mouse.tick();
    VR.sync(p);   // VR: the head turns the player before they move
    this.update(dt); Anim.tick(t); Net.tick(dt);
    Who.tick(dt, p);   // the card of a resident and the camera that follows them (79_who.js)
    Feed.frame(dt, w, p, cam);   // the neighbour's view for the screens (a small separate render, a few times a second)
    const asp = Render.view(0, 0, innerWidth, innerHeight); gl.clear(gl.DEPTH_BUFFER_BIT);
    const pt = this.tpOn() ? this.ride ? Math.max(-1.5, p.pitch - .28 * Drive.sit) : p.pitch : clamp(p.pitch + Sit.lean(p.yaw) + Drive.lean(p.yaw), -1.5, 1.5), cp = Math.cos(pt);   // above a vehicle the camera looks a little down at it
    cam.fov = this.fov * Math.PI / 180 * (asp < 1 ? 1.15 : 1); cam.eye[0] = p.x; cam.eye[1] = this.eyeY + Art.lift; cam.eye[2] = p.z;
    cam.f[0] = cp * Math.sin(p.yaw); cam.f[1] = Math.sin(pt); cam.f[2] = cp * Math.cos(p.yaw);
    if (Art.zoom > 1) cam.fov = 2 * Math.atan(Math.tan(cam.fov / 2) / Art.zoom);   // a spyglass, binoculars, a telescope: a narrower view (79_art.js)
    // running, the head dips with every footfall (two a stride of the body, see cad); never in a headset, and the camera behind the body keeps still
    if (this.runK && !VR.two && this.me && p.ground) { const ph = TAU * (Anim.t + (this.me.ph || 0)) / .55; cam.eye[1] -= .35 * this.runK * clamp(1 - this.tpD / 3, 0, 1) * (.5 + .5 * Math.cos(2 * ph)); }   // lowest when a leg stands under the body
    cam.roll = this.tpOn() || VR.two ? 0 : Drive.roll(p.yaw);   // on a banking dragon the horizon tilts (never in a headset: the head owns the view there)
    this.third(cam, dt);
    cam.far = w.inf ? Math.max(1200, w.farR() * 1.15 + 400) : 1200; Render.far = cam.far; Render.fogA = w.inf && !this.planet ? 1 : 0; Render.fogD = w.inf && !this.planet ? w.farR() : 0;   // a flat world ends in the fog of war; on the little planet the horizon hides the edge
    const fk = BigMap.flyTick(), wf = cam.fov; cam.near = .35; cam.all = fk >= 0;   // flying out of the body to the big map or back (73_minimap_big.js): the camera of the walk goes there, everyone is drawn at any distance
    if (fk >= 0 && BigMap.flyCam(cam, fk, w) > 8) this.body = true;   // the own body is seen from outside once the head no longer fills the view (Town.draw), no hands (Fp)
    cam.update(asp);
    // the shadow maps of this frame (see 21_sun.js), then back to the picture
    Shade.begin(dt);   // the bodies of this frame tell their boxes as they are drawn, from here on (19_shade.js)
    const mf = w.inf ? BigMap.focus(w, p) : null;   // the big map is open: the land, its light and the sun's shadows are made around its middle, with its detail (73_minimap_big.js)
    { const sc = this.shC || (this.shC = [0, 0, 0]); sc[0] = mf ? mf[0] : p.x; sc[1] = mf ? mf[1] : this.eyeY; sc[2] = mf ? mf[2] : p.z; Shadow.update(t, sc, w.inf ? w.farR() : 300, this.shF || (this.shF = (c, i) => this.casters(c, i))); const r = Render.cur; gl.bindFramebuffer(gl.FRAMEBUFFER, Render.rt.fbo); gl.viewport(r[0], r[1], r[2], r[3]); gl.scissor(r[0], r[1], r[2], r[3]); gl.enable(gl.SCISSOR_TEST); }
    // How far a cube of one cell may go before it covers fewer pixels than allowed: 1 / (pixels · angle of one pixel).
    // It follows the field of view and the real size of the picture (per eye in a headset); all far rings scale with it.
    // Not below 40: the rings are cheap, and the exact voxels of the 3×3 tiles must end before the second ring starts.
    // No upper cap: a cap would let cubes grow past what the eye resolves. The tiles of a ring grow with its square, and the memory
    // controller answers that by lowering the quality, which lowers the pixels, and the rings follow (Quality.tick).
    // The angle of a game pixel for the eye: in a headset it is the field of view over the pixels of an eye; on a flat screen a
    // CSS pixel is by its definition about 1.28 minutes of arc at the usual viewing distance of the device (0.000372 rad).
    Quality.acuity(Quality.vr ? 2 * Math.tan(cam.fov / 2) / Render.rt.h : 3.72e-4 * Render.rt.k / Render.dpr);
    Vis.set(cam, Render.rt.h / (2 * Math.tan(wf / 2)), Quality.err(), dt, w); if (w.ownTick) w.ownTick();   // the one law of sight of this frame (71_vis.js)
    if (w.inf) { const c = mf ? mf[3] : clamp(Render.rt.h / (Quality.err() * 2 * Math.tan(wf / 2)), 64, RayFar.on && !mf ? RayFar.cap() : 2000); w.lodC += (c - w.lodC) * Math.min(1, dt * 2); w.mapR = mf ? mf[4] : 0; w.noX = !!mf && BigMap.z / BigMap.k > .8; w.lodU = mf ? mf[7] : 0; w.mapH = mf ? [mf[8], mf[9]] : null; const hi = !mf && w.aloft(cam.eye[0], cam.eye[1], cam.eye[2]); w.noX = w.noX || hi; w.noGen = !!mf && (w.noX || BigMap.moving()) || hi; }   // the map looks straight down: its own detail (the walk's perspective rule says nothing there), one level over the screen (lodU) far out, no exact voxels while it moves   // the big map: its own detail and reach; the far levels alone where a cell is smaller than a pixel
    if (w.inf) { { const fl = Math.hypot(cam.f[0], cam.f[2]) || 1; w.keepT = mf ? [Math.floor(p.x / TILE), Math.floor(p.z / TILE)] : null; w.gaze(mf ? null : cam); if (mf) w.update(mf[0], mf[1], mf[2], Quality.loadMs(), mf[5], mf[6]); else w.update(p.x, p.y, p.z, Quality.loadMs(), cam.f[0] / fl, cam.f[2] / fl); } w.lightTick(3); Stock.tick(w, p.x, p.z, 3); Dwell.tick(w, p, 2); } else if (w.remesh(7)) w.lightTick(5);
    // the target under the crosshair
    const hit = B.hit = B.mode === 'look' ? null : this.pick(innerWidth / 2, innerHeight / 2);
    if (B.ghost) B.updGhost(hit);
    let grid = null;
    const gr = this.grid;
    if (B.mode === 'place') { const gi = B.ghost.inst; if (gi) { const d = gi.d; gr[0] = gi.x + d[0] / 2; gr[1] = gi.y; gr[2] = gi.z + d[2] / 2; gr[3] = 9 + Math.max(d[0], d[2]); grid = gr; } }
    else if (hit && B.mode !== 'look') { gr[0] = hit.x + .5; gr[1] = hit.y + .5; gr[2] = hit.z + .5; gr[3] = 9; grid = gr; }
    const ro = this.ro; ro.grid = grid; ro.light = w; ro.fogR = w.inf ? w.farR() : 0; ro.planet = w.inf && this.planet; ro.sh = true; ro.cut = fk > .1 ? BigMap.roof(w, p) : null; if (fk >= 0) BigMap.flyFog(ro);   // in flight indoors the ceiling lifts away early, as on the map   // little planet (a switch in ☰): the horizon curves away and the edge of the loaded world stays below it; off = a flat world that ends in the fog of war
    // one view, or one per eye in VR
    Sfx.hear(cam, w, this.under(cam.eye));   // the ears are where the eyes are
    ro.uw = Render.uw = this.under(cam.eye); if (ro.uw) Render.fogD = Math.min(Render.fogD || 1e9, 150);   // under water: its own light, no sky, the surface seen from below
    Render.ug = Under.inn && Under.under({ x: cam.eye[0], y: cam.eye[1] - 1, z: cam.eye[2] }) ? 1 : 0;   // under a town (35_under.js): no sky, no far levels (their surfaces would show through the end of a tunnel), the dark beyond the lamps
    Wx.live = Wx.on ? fk >= 0 ? BigMap.flyWx() : 1 : 0;   // the weather belongs to the views of the walk only (not to the screens with a neighbour's view or the catalog)
    Navi.tick(w, p); BigMap.tick(w, p);   // before the picture: the big map covers the view of the walk and may draw its own real picture instead
    if (Quake.amp > .01) { cam.eye[0] += Quake.ox; cam.eye[1] += Quake.oy; cam.eye[2] += Quake.oz; }   // an earthquake shakes the eye (79_quake.js)
    Beam.frame(cam);   // the moving lights of this frame (57_beam.js): headlights, beacons, torches
    if (VR.two) VR.draw(cam, c => this.eye(c, t, hit)); else if (BigMap.on && fk < 0) BigMap.draw3d(w, p, this.vis); else { Render.sky(cam); if (fk > .5) BigMap.under(cam); this.eye(cam, t, hit); }
    Render.uw = null; Render.ug = 0; Wx.live = 0; Beam.end();
    if (typeof Catalog !== 'undefined') Catalog.draw(t, dt);
    Minimap.tick(w, p);
  },
  // ---- third person ----
  // The camera hangs behind and a little above the player (or above the vehicle the player sits in) and looks the same way
  // as the first person view, so aiming, building and the minimap work as before. Two-eye VR always stays first person.
  tpOn() { return (!!this.tp || BigMap.top()) && !VR.two; },   // playing on the map from above shows the body too (in its seat as well)
  // the player's body: a character put together in the editor (see 79_me.js; ☰ → ✏️)
  mkMe() { const me = Me.body(this.p); me.yaw = this.p.yaw; return this.me = me; },
  // the body follows the player: it turns where they walk and swings its arms and legs with the speed
  meTick(dt) {
    const p = this.p, me = this.me || this.mkMe(), L = this.tpL || (this.tpL = [p.x, p.z, p.y]);
    const dx = p.x - L[0], dz = p.z - L[1], sp = dt > 0 ? Math.hypot(dx, dz) / dt : 0, vy = dt > 0 ? (p.y - L[2]) / dt : 0; L[0] = p.x; L[1] = p.z; L[2] = p.y;
    if (!me || this.ride) { if (me) { me.ft = 0; me.inst.arms = Law.cuff ? 8 : me.inst.arms === 8 ? 0 : me.inst.arms; } return; }   // in a vehicle the body is seated and drawn by the vehicle code
    if (Sit.on) { me.ft = 0; return Sit.body(me); }   // on a seat (see 78_sit.js)
    const dk = this.duckK = (this.duckK || 0) + ((p.duck ? 1 : 0) - (this.duckK || 0)) * Math.min(1, dt * 12);   // crouched: knees bent, the back leaning forward
    me.inst.legs = dk > .5 ? 3 : 0;
    const jump = sp > 1500 || Math.abs(vy) > 1500;   // carried somewhere else in one frame: not a movement
    if (p.hung) me.yaw = _turn(me.yaw, p.hyaw, dt * 11);   // hanging on a hold: facing it
    // playing from above the controls are those of the body (tank-like, BigMap.steer): the body is what the player steers, so it faces
    // the player's own turn. ← → turn it where it stands, ↓ walks it backwards facing ahead (Anton: the side arrows should turn the player)
    else if (BigMap.top()) me.yaw = _turn(me.yaw, p.yaw, dt * 11);
    else if (sp > 1.5 && !jump) me.yaw = _turn(me.yaw, Math.atan2(dx, dz), dt * 11);
    // running: wider swings (a gait over 1.25 is the run, so the other players' screens can tell it, see Walk.cad), quicker steps and the
    // body leaning into the run
    const rk = p.fly || p.hung ? 0 : this.runK, walk = p.fly ? 0 : (clamp(sp / 15, 0, 1.25) + .5 * rk * clamp(sp / 20, 0, 1)) * (p.ground || p.air < .2 ? 1 : .35);
    me.gait += (walk - me.gait) * Math.min(1, dt * 10); this.cad(me, dt);
    // flying: the body lies along the flight path, head first. Level flight stretches it out flat, a climb raises the head, a dive
    // lowers it; hovering and going straight up or down it stays upright (coming down to land feet first, not on the head)
    let lean = .3 * dk + .2 * rk;
    if (p.fly && !jump) lean = clamp(Math.atan2(sp, vy < 0 ? vy * sp / (sp + 10) : vy), 0, 2.4) * clamp(Math.hypot(sp, vy) / 18, 0, 1);
    else if (p.fly) lean = me.tilt || 0;
    const tl = me.tilt = (me.tilt || 0) + (lean - (me.tilt || 0)) * Math.min(1, dt * 5);
    me.ft = p.fly || me.ft > .01 ? tl - .3 * dk - .2 * rk : 0;   // the part of the lean that is the flight (the first person body follows it, see 79_fp.js)
    // the lean turns the body around its middle, not around the feet: the player stays inside their own body
    const h = me.ht * .5, o = h * Math.sin(me.ft), base = p.y + (this.stepY || 0) - 1.5 * dk;
    me.x = p.x - o * Math.sin(me.yaw); me.y = base + h * (1 - Math.cos(me.ft)); me.z = p.z - o * Math.cos(me.yaw);
    me.inst.flat = p.fly && tl > .9; me.inst.arms = Law.cuff ? 8 : p.fly && Math.hypot(sp, vy) > 20 ? (tl > .9 ? 5 : 4) : p.hung ? 5 : Jam.on ? 1 : Fp.holds() ? 22 : Leash.c ? 6 : 0; me.inst.lsh = Leash.c ? 1 : 0; me.inst.sw = Fp.sw > 0 ? Math.sin(Math.PI * Fp.sw) : 0;   // flying: arms out front (stretched flat they point along the body); hanging on a hold: hands up
  },
  // the pace of the steps of a body (the player's own one, other players): from 1.25 on the gait is a run, up to 30% quicker steps.
  // The swinging parts follow Anim.t + c.ph (74_town.js), so the extra pace goes into the phase
  cad(c, dt) { const r = clamp((c.gait - 1.25) / .5, 0, 1); if (r > 0) c.ph = (c.ph || 0) + dt * .3 * r; return r; },
  // moves the camera of the main view back from the eye point. Rays from the pivot to the corners of the near plane
  // stop at walls, ceilings and furniture, so indoors the camera slides towards the head instead of looking through a wall.
  third(cam, dt) {
    if (VR.two || Game.state !== 'walk') Me.close();
    // the character editor borrows this camera: closer, aimed at the body, which was turned to face it (Me.open)
    const p = this.p, w = this.w, v = this.ride, ed = Me.on && !v && !Sit.on, on = this.tpOn() || Me.on, e = cam.eye, f = cam.f;
    this.meTick(dt);
    if (VR.two) this.tpD = 0;
    this.body = false;
    if (!on && this.tpD <= 0) return;
    const sit = v ? Drive.sit : 0, want = !on ? 0 : ed ? (innerHeight > innerWidth ? 15 : 12.5) : (17 + (12 + (v ? v.len || 12 : 12) * .8 - 17) * sit) * this.tpZ, up = ed ? 0 : 2.6 + .9 * sit;   // getting in and out the camera glides between the two views
    // the pivot: over the head (over the roof of the vehicle), lowered under a ceiling
    const P = this.tpP, k = clamp(Math.max(this.tpD, on ? 1 : 0) / 5, 0, 1);
    if (v && on) { P[0] = e[0] + (v.x - e[0]) * sit; P[1] = e[1] + (v.y + (v.ht || 8) - e[1]) * sit; P[2] = e[2] + (v.z - e[2]) * sit; } else { P[0] = e[0]; P[1] = e[1]; P[2] = e[2]; }
    const port = innerHeight > innerWidth;
    if (ed) P[1] = p.y + (this.me ? this.me.ht : 8) * (port ? -.3 : .56);   // the sheet covers the bottom of a portrait screen: the character stands above it
    P[0] = e[0] + (P[0] - e[0]) * k; P[1] = e[1] + (P[1] - e[1]) * k; P[2] = e[2] + (P[2] - e[2]) * k;
    const skip = Sit.on ? Sit.on.oi || 0 : 0;   // the seat the player sits on does not push the camera in (the frame of a swing, the back of a sofa)
    const top = v && on && sit > .5 ? null : w.raycast(P[0], P[1], P[2], 0, 1, 0, up + .6, skip);
    P[1] += (top ? Math.max(0, Math.min(up, top.t - .6)) : up) * k;
    // right and up of the view (the camera matrices are not built yet)
    let rx = -f[2], rz = f[0]; const rl = Math.hypot(rx, rz) || 1; rx /= rl; rz /= rl;
    const ux = -rz * f[1], uy = rz * f[0] - rx * f[2], uz = rx * f[1];
    if (ed && !port) { const sh = w.raycast(P[0], P[1], P[2], rx, 0, rz, 4.4, 0), d = (sh ? Math.max(0, sh.t - 1.2) : 3.2) * k; P[0] += rx * d; P[2] += rz * d; }   // … and to the left of the sheet on a wide one (as far as a wall lets it)
    const th = Math.tan(cam.fov / 2) * cam.near * 1.6 + .25, tw = th * Math.max(1, innerWidth / innerHeight);
    let lim = want, hitAny = false;
    if (want > 0 || this.tpD > 0) {
      const far = Math.max(want, this.tpD);
      for (let i = 0; i < 5; i++) {
        const a = i === 1 ? -tw : i === 2 ? tw : 0, b = i === 3 ? -th : i === 4 ? th : 0;
        let x = -f[0] * far + rx * a + ux * b, y = -f[1] * far + uy * b, z = -f[2] * far + rz * a + uz * b; const l = Math.hypot(x, y, z); x /= l; y /= l; z /= l;
        const h = w.raycast(P[0], P[1], P[2], x, y, z, l, skip);
        if (h) { hitAny = true; lim = Math.min(lim, Math.max(0, h.t * far / l - .45)); }
      }
    }
    const tgt = Math.min(want, lim);
    // a wall pulls the camera in at once (never through it); it drifts back out smoothly
    if (hitAny && this.tpD > lim) this.tpD = lim; else this.tpD += (tgt - this.tpD) * (1 - Math.exp(-dt * (tgt < this.tpD ? 14 : 6)));
    if (!on && this.tpD < .1) this.tpD = 0;
    const d = this.tpD;
    e[0] = P[0] - f[0] * d; e[1] = P[1] - f[1] * d; e[2] = P[2] - f[2] * d;
    this.body = d > (ed ? 1.6 : 3.4);   // closer than that the camera would sit inside the head: the body is not drawn
  },
  // the player's view with its overlays (the ghost, highlights); called once per eye in VR
  eye(cam, t, hit) {
    const B = Build, u = PM.u;
    Shadow.view(cam); this.scene(cam, this.ro, this.vis);
    if (B.ghost && B.ghost.inst) { // the translucent "ghost" of an item that is not placed yet
      const g = B.ghost; gl.depthMask(true);
      gl.uniform1f(u.uAlpha, .55); gl.uniform4f(u.uTint, g.ok ? .3 : 1, g.ok ? 1 : .15, g.ok ? .4 : .15, g.ok ? .18 : .5); gl.uniform4f(u.uGrid, 0, 0, 0, 0);
      drawInst(g.inst, 0); drawInst(g.inst, 1);
      gl.uniform1f(u.uAlpha, 1); gl.uniform4f(u.uTint, 0, 0, 0, 0); gl.depthMask(false);
    }
    // highlights
    gl.disable(gl.CULL_FACE);
    if (hit && !hit.winst && (B.mode === 'add' || B.mode === 'del' || B.mode === 'paint')) {
      const c = hex2rgb(B.blk.c).map(v => v / 255);
      if (B.mode === 'add' && !B.pick) { const x = hit.x + hit.nx, y = hit.y + hit.ny, z = hit.z + hit.nz; Render.box(cam, x, y, z, 1, 1, 1, [c[0], c[1], c[2], .5]); Render.box(cam, x, y, z, 1, 1, 1, [1, 1, 1, 1], 1); }
      else if (B.mode === 'del' && !B.pick && !B.area && B.dig > 1) { const e = .02, bx = B.digBox(hit), n = B.dig + 2 * e; Render.box(cam, bx[0] - e, bx[1] - e, bx[2] - e, n, n, n, [1, .25, .2, .3]); Render.box(cam, bx[0] - e, bx[1] - e, bx[2] - e, n, n, n, [1, 1, 1, 1], 1); }
      else { const e = .02; Render.box(cam, hit.x - e, hit.y - e, hit.z - e, 1 + 2 * e, 1 + 2 * e, 1 + 2 * e, B.mode === 'del' && !B.pick ? [1, .25, .2, .35] : [c[0], c[1], c[2], .35]); Render.box(cam, hit.x - e, hit.y - e, hit.z - e, 1 + 2 * e, 1 + 2 * e, 1 + 2 * e, [1, 1, 1, 1], 1); }
    }
    if (B.mode === 'boom') { const c = Boom.cell(hit); if (c) { const R = BOOM.R(Boom.pow), e = .02; Render.box(cam, c[0] - e, c[1] - e, c[2] - e, 1 + 2 * e, 1 + 2 * e, 1 + 2 * e, [1, .25, .2, .45]); Render.box(cam, c[0] + .5 - R, c[1] + .5 - R, c[2] + .5 - R, 2 * R, 2 * R, 2 * R, [1, .35, .2, .9], 1); } }   // the charge and how far the blast reaches
    if (this.histBox) { const b = this.histBox, e = .06, k = .6 + .4 * Math.sin(t * 6), a = [b[0] - e, b[1] - e, b[2] - e, b[3] - b[0] + 1 + 2 * e, b[4] - b[1] + 1 + 2 * e, b[5] - b[2] + 1 + 2 * e]; Render.box(cam, ...a, [1, .85, .2, .12]); Render.box(cam, ...a, [1, .85, .2, k], 1); }   // the step of the history that is being looked at
    const rb = B.regBox();
    if (rb) { const e = .03, c = B.mode === 'del' ? [1, .25, .2, .3] : B.mode === 'paint' ? [.3, .6, 1, .3] : [.3, 1, .4, .3]; Render.box(cam, rb[0] - e, rb[1] - e, rb[2] - e, rb[3] - rb[0] + 1 + 2 * e, rb[4] - rb[1] + 1 + 2 * e, rb[5] - rb[2] + 1 + 2 * e, c); Render.box(cam, rb[0] - e, rb[1] - e, rb[2] - e, rb[3] - rb[0] + 1 + 2 * e, rb[4] - rb[1] + 1 + 2 * e, rb[5] - rb[2] + 1 + 2 * e, [1, 1, 1, 1], 1); }
    if (B.sel) { const i = B.sel, d = instDims(i.it, i.r), e = .04, pulse = .6 + .4 * Math.sin(t * 6); Render.box(cam, i.x - e, i.y - e, i.z - e, d[0] + 2 * e, Math.max(.3, i.it.model.size[1] / 4) + 2 * e, d[2] + 2 * e, [1, .85, .2, pulse], 1); }
    gl.enable(gl.CULL_FACE);
    Wx.draw(cam);
    Render.blend(false);
  },
};
