// ---------- building tools, furniture placement, HUD layout & menu (extends Walk, 70_walk.js) ----------
// Holds TOOLS, SNAP, Build (block placement, digging, surface flood-fill, region selection, command history & furniture ghost snapping)
// and WalkHud (HUD layout, touch/keyboard input bindings, petals, tool modes and the settings menu).
const TOOLS = {
  fire: ['🔥', tr('Зажигалка', 'Lighter')],
  flame: ['☄️', tr('Огнемёт', 'Flamethrower')],
  water: ['💦', tr('Водомёт', 'Water cannon')],
  boom: ['🧨', tr('Динамит', 'Dynamite')],
};
const SNAP = (() => {
  const a = [];
  for (let z = -5; z <= 5; z++) for (let x = -5; x <= 5; x++) if (x || z) a.push([x, z]);
  return a.sort((p, q) => p[0] * p[0] + p[1] * p[1] - q[0] * q[0] - q[1] * q[1]);
})();

const Build = {
  mode: 'look', blk: store.get('blk', { m: 0, c: '#e8e2d5' }), fill: false, pick: false, ghost: null, sel: null, hit: null, area: false, reg: null,
  dig: clamp(store.get('dig', 1) | 0, 1, 8),
  reset() {
    this.mode = 'look'; this.ghost = null; this.sel = null; Hist.reset();
    if (typeof HistPanel !== 'undefined') HistPanel.hide();
    this.pick = false; this.reg = null;
  },
  regBox() {
    const r = this.reg; if (!r || !r.a) return null; const a = r.a, b = r.b || r.a;
    let y0 = Math.min(a[1], b[1]), y1 = Math.max(a[1], b[1]); if (r.ext > 0) y1 += r.ext; else y0 += r.ext;
    return [Math.min(a[0], b[0]), y0, Math.min(a[2], b[2]), Math.max(a[0], b[0]), y1, Math.max(a[2], b[2])];
  },
  digBox(hit) {
    const n = this.dig, h = (n - 1) >> 1, lo = (c, d) => d > 0 ? c - n + 1 : d < 0 ? c : c - h;
    const x = lo(hit.x, hit.nx), y = lo(hit.y, hit.ny), z = lo(hit.z, hit.nz);
    return [x, y, z, x + n - 1, y + n - 1, z + n - 1];
  },
  setDig(n) { n = clamp(n | 0, 1, 8); if (n === this.dig) return; this.dig = n; store.set('dig', n); Walk.refreshSub(); },
  regApply() {
    const bx = this.regBox(), w = Walk.w; if (!bx) return;
    const n = (bx[3] - bx[0] + 1) * (bx[4] - bx[1] + 1) * (bx[5] - bx[2] + 1);
    if (n > 60000) return toast(tr('😅 Слишком большая область', '😅 The area is too large'));
    const id = this.mode === 'del' ? 0 : w.bid(this.blk.m, this.blk.c), cells = [];
    for (let y = bx[1]; y <= bx[4]; y++) for (let z = bx[2]; z <= bx[5]; z++) for (let x = bx[0]; x <= bx[3]; x++) {
      const cur = w.get(x, y, z);
      if (this.mode === 'add') { if (!cur && !w.solid(x, y, z) && !Walk.overlaps(x, y, z, 1, 1, 1)) cells.push([x, y, z, id]); }
      else if (cur) cells.push([x, y, z, id]);
    }
    const k = this.setBlocks(cells, bx); this.reg = null; Walk.refreshActs();
    toast(k ? tr('✅ Блоков: ', '✅ Blocks: ') + k : tr('Ничего не изменилось', 'Nothing changed'));
  },
  exec(c) { Hist.exec(Walk.w, c); this.histed(true); },
  push(c) { Hist.push(c); this.histed(true); },
  histed(fresh) {
    if (this.sel && !Walk.w.insts.includes(this.sel)) this.select(null);
    Save.touch(); Walk.refreshHist();
    if (typeof HistPanel !== 'undefined') { if (fresh) HistPanel.hide(); else HistPanel.render(); }
  },
  setBlocks(cells, bx, T) {
    const w = Walk.w, rec = [], md = this.mode;
    for (const [x, y, z, id] of cells) { const old = w.get(x, y, z); if (old !== id && w.inb(x, y, z)) rec.push([x, y, z, old, id]); }
    T = T || [];
    if (bx && (md === 'del' || md === 'paint')) for (const i of w.insts) {
      if (!i || !i.it || !i.it.model) continue;
      const b = Cmd.ibox(i);
      if (b[0] > bx[3] || b[3] < bx[0] || b[1] > bx[4] || b[4] < bx[1] || b[2] > bx[5] || b[5] < bx[2]) continue;
      const Q = [], B = Cmd.cells(w, i, [], Q), q = [];
      for (let j = 0; j < Q.length; j++) {
        const x = B[j * 4], y = B[j * 4 + 1], z = B[j * 4 + 2];
        if (x >= bx[0] && x <= bx[3] && y >= bx[1] && y <= bx[4] && z >= bx[2] && z <= bx[5]) q.push(Q[j]);
      }
      if (q.length) T.push([i, q]);
    }
    let C = null, at = rec[0] || null; const N = [];
    for (const [i, q] of T) {
      const n = Cmd.recut(i, q, md === 'paint' ? [this.blk.c, this.blk.m] : null);
      if (n === i) continue;
      if (!C) C = Cmd.blocks(md, rec);
      Cmd.swap(C, w, i, n, 0, q.length);
      if (n && md === 'del') N.push(n);
      if (!at) at = [i.x + i.d[0] / 2 - .5, i.y + i.d[1] / 2 - .5, i.z + i.d[2] / 2 - .5];
    }
    if (!C && rec.length) C = Cmd.blocks(md, rec);
    if (C) {
      if (C.tq) C.grow(C.rec.length);
      this.exec(C);
      if (N.length) { const from = C.rec.length; for (const n of N) Crash.shed(w, n, C); if (C.rec.length > from) C.grow(from); }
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
  travel(k, look) {
    Hist.go(Walk.w, k); this.histed();
    const c = Hist.list[Math.max(0, Hist.at - 1)], p = Walk.p;
    Walk.histBox = look && c ? c.box : null;
    if (look && c && !VR.two) {
      const b = c.box, dx = (b[0] + b[3] + 1) / 2 - p.x, dy = (b[1] + b[4] + 1) / 2 - Walk.eyeY, dz = (b[2] + b[5] + 1) / 2 - p.z;
      const d = Math.hypot(dx, dz);
      if (d + Math.abs(dy) > 1) {
        const o = HistPanel.isOpen() ? HistPanel.aim() : [0, 0];
        p.yaw = Math.atan2(dx, dz) + o[0]; p.pitch = clamp(Math.atan2(dy, d) + o[1], -1.5, 1.5);
      }
    }
  },
  flood(hit, id) {
    const w = Walk.w, src = hit.id, out = [], seen = new Set(), st = [[hit.x, hit.y, hit.z]];
    const dirs = hit.nx ? [[0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]
      : hit.ny ? [[1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1]] : [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0]];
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
    Fp.act();
    if (hit) {
      if (hit.art && hit.art.it) Finds.see(hit.art.it.id, hit.art.x, hit.art.y, hit.art.z);
      else if (hit.crt && hit.crt.it) Finds.see(hit.crt.it.id, hit.crt.x, hit.crt.y, hit.crt.z);
      else if (hit.npc && hit.npc.it) Finds.see(hit.npc.it.id, hit.npc.x, hit.npc.y, hit.npc.z);
      else if (hit.winst && hit.winst.it) Finds.see(hit.winst.it.id, hit.winst.x, hit.winst.y, hit.winst.z);
      else if (hit.inst && w.insts[hit.inst - 1]) { const q = w.insts[hit.inst - 1]; Finds.see(q.it.id, q.x, q.y, q.z); }
    }
    if (hit && hit.art && this.mode === 'look') return Art.tap(hit.art);
    if (this.mode === 'art') return Art.use(hit);
    if (hit && hit.crt) return Fauna.tap(hit.crt, this.mode);
    if (hit && hit.npc) return Town.tap(hit.npc);
    if (this.mode === 'look') {
      const i = hit ? (hit.winst || (hit.inst ? w.insts[hit.inst - 1] : null)) : null;
      this.select(i); if (Use.can(i)) Use.tap(i); return;
    }
    if (TOOLS[this.mode]) return Tool.use(this.mode, hit);
    if (this.mode === 'place') { if (hit && !hit.winst) { this.ghost.pin = hit; this.ghost.off = [0, 0, 0]; Walk.refreshActs(); } return; }
    if (!hit) return;
    if (this.pick) {
      let pc = hit.id ? w.pal[hit.id] : null;
      const i = pc ? null : hit.thing || (hit.inst ? w.insts[hit.inst - 1] : null);
      if (i) {
        const B = Cmd.cells(w, i);
        for (let q = 0; q < B.length && !pc; q += 4) if (B[q] === hit.x && B[q + 1] === hit.y && B[q + 2] === hit.z) pc = w.pal[B[q + 3]];
      }
      if (pc) {
        this.blk = { m: pc[0], c: pc[1] }; store.set('blk', this.blk); this.pick = false;
        Walk.refreshSub(); toast(tr('💉 Блок взят', '💉 Block picked'));
      }
      return;
    }
    if (this.area) {
      const c = this.mode === 'add' ? [hit.x + hit.nx, hit.y + hit.ny, hit.z + hit.nz] : [hit.x, hit.y, hit.z];
      if (!this.reg || this.reg.b) this.reg = { a: c, b: null, ext: 0 }; else this.reg.b = c;
      Walk.refreshActs(); return;
    }
    if (this.mode === 'add') {
      const x = hit.x + hit.nx, y = hit.y + hit.ny, z = hit.z + hit.nz;
      if (!w.inb(x, y, z) || w.solid(x, y, z)) return;
      if (Walk.overlaps(x, y, z, 1, 1, 1)) return toast(tr('🙃 Тут стоишь ты', '🙃 You are standing here'));
      this.setBlocks([[x, y, z, w.bid(this.blk.m, this.blk.c)]]);
    } else if (this.mode === 'del') {
      const bx = this.dig > 1 ? this.digBox(hit) : [hit.x, hit.y, hit.z, hit.x, hit.y, hit.z], cells = [];
      for (let y = bx[1]; y <= bx[4]; y++) for (let z = bx[2]; z <= bx[5]; z++) for (let x = bx[0]; x <= bx[3]; x++) if (w.get(x, y, z)) cells.push([x, y, z, 0]);
      this.setBlocks(cells, bx);
    } else if (this.mode === 'paint') {
      const id = w.bid(this.blk.m, this.blk.c), i = hit.id ? null : hit.thing || (hit.inst ? w.insts[hit.inst - 1] : null);
      if (i) {
        const Q = [], B = Cmd.cells(w, i, [], Q), m = i.it.model; let q = [];
        for (let j = 0; j < Q.length; j++) if (B[j * 4] === hit.x && B[j * 4 + 1] === hit.y && B[j * 4 + 2] === hit.z) q.push(Q[j]);
        if (this.fill && q.length) { const v = m.body[q[0]]; q = []; for (let k = 0; k < m.body.length; k++) if (m.body[k] === v) q.push(k); }
        if (q.length) this.setBlocks([], null, [[i, q]]);
        return;
      }
      if (!hit.id) return;
      this.setBlocks(this.fill ? this.flood(hit, id) : [[hit.x, hit.y, hit.z, id]]);
    }
  },
  select(inst) { this.sel = inst || null; Walk.refreshActs(); },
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
    const free = !g.off[0] && !g.off[1] && !g.off[2], eye = Walk.cam.eye;
    const sight = (X, Z, ox, oy, oz) => {
      for (let a = 0; a < 3; a++) {
        const i = a ? a > 1 ? cw - 1 : cw >> 1 : 0; if (a && i === (a > 1 ? cw >> 1 : 0)) continue;
        for (let b = 0; b < 3; b++) {
          const j = b ? b > 1 ? ch - 1 : ch >> 1 : 0; if (b && j === (b > 1 ? ch >> 1 : 0)) continue;
          for (let c = 0; c < 3; c++) {
            const k = c ? c > 1 ? cd - 1 : cd >> 1 : 0; if (c && k === (c > 1 ? cd >> 1 : 0)) continue;
            const tx = X + i + .5 - ox, ty = y + j + .5 - oy, tz = Z + k + .5 - oz, l = Math.hypot(tx, ty, tz);
            const hh = w.raycast(ox, oy, oz, tx / l, ty / l, tz / l, l, 0);
            if (!hh || hh.t >= l - .01) return true;
          }
        }
      }
      return false;
    };
    const seen = (X, Z) => (cx >= X && cx < X + cw && cy >= y && cy < y + ch && cz >= Z && cz < Z + cd)
      || (sight(X, Z, cx + .5, cy + .5, cz + .5) && (!!g.pin || sight(X, Z, eye[0], eye[1], eye[2])));
    const fits = (X, Z) => w.canPlace(it, X, y, Z, r, 0, g.h) && (it.meta.walk || !Walk.overlaps(X, y, Z, cw, ch, cd) && !Occ.carIn(X, y, Z, cw, ch, cd));
    const good = (X, Z) => fits(X, Z) && (!free || seen(X, Z));
    if (free && !good(x, z)) {
      for (const o of SNAP) if (good(x + o[0], z + o[1])) { x += o[0]; z += o[1]; break; }
    }
    let vo = 0;
    if (h.ny > 0 && h.inst && !g.off[1]) {
      const sup = w.insts[h.inst - 1];
      if (sup) { const tv = topVoxel(sup, h.x, h.z) - y * 4; if (tv < 0 && tv > -4) vo = tv; }
    }
    if (!g.inst) g.inst = makeInst(it, x, y, z, r, g.slots, vo, g.h);
    else if (g.inst.x !== x || g.inst.y !== y || g.inst.z !== z || g.inst.r !== r || g.inst.vo !== vo || g.inst.h !== g.h) {
      g.inst.x = x; g.inst.y = y; g.inst.z = z; g.inst.r = r; g.inst.h = g.h; g.inst.d = d; g.inst.vo = vo;
      instMatrix(g.inst.M, it, x, y, z, r, vo, g.h);
    }
    g.ok = good(x, z);
  },
  confirm() {
    const g = this.ghost; if (!g || !g.inst) return toast(tr('🎯 Наведи на место', '🎯 Aim at a spot'));
    if (!g.ok) { Sfx.play('err'); return toast(tr('🚫 Сюда не помещается', "🚫 It doesn't fit here")); }
    Sfx.play('ok');
    if (g.it.meta.animal && Walk.w.inf && !g.moving) {
      Walk.adoptPet(g);
      g.pin = null; g.off = [0, 0, 0]; Walk.refreshActs();
      return toast(tr('{0} теперь живёт здесь', '{0} lives here now', (g.it.meta.emoji || '🐾') + ' ' + g.it.name));
    }
    const inst = makeInst(g.it, g.inst.x, g.inst.y, g.inst.z, g.inst.r, g.slots, g.inst.vo, g.inst.h);
    if (g.moving) { Walk.w.addInst(inst); this.push(Cmd.mov(inst, g.moving)); this.ghost = null; Walk.setMode('look'); this.select(inst); }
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
  rsAxes(i) { const b = i && (i.it.base || i.it), rs = b && b.meta && b.meta.rs; return rs && b.def ? [0, 1, 2].filter(k => rs['whd'[k]]) : []; },
  resize(k, dir) {
    const i = this.sel, w = Walk.w; if (!i || !this.rsAxes(i).includes(k)) return;
    const b = i.it.base || i.it, q = b.meta.rs['whd'[k]], sz = i.it.meta.size.slice(); sz[k] += dir * (q[2] || 4);
    const it = Lib.sized(b, sz); if (it === i.it) return Sfx.play('err');
    const d0 = i.d, d1 = instDims(it, i.r, i.h), idx = w.insts.indexOf(i) + 1;
    const mid = (x, n0, n1) => {
      if (n0 === n1) return [x];
      const v = 2 * x + n0 - n1, a = v % 2 ? (n1 % 2 ? Math.floor(v / 2) : Math.ceil(v / 2)) : v / 2;
      return [a, v % 2 ? 2 * Math.floor(v / 2) + 1 - a : a, x, x + n0 - n1].filter((c, j, l) => l.indexOf(c) === j);
    };
    const X = mid(i.x, d0[0], d1[0]), Z = mid(i.z, d0[2], d1[2]);
    const Y = d0[1] === d1[1] ? [i.y] : it.meta.anchor === 'floor' ? [i.y] : [i.y + d0[1] - d1[1], i.y];
    let at = null;
    for (const y of Y) {
      for (const x of X) {
        for (const z of Z) if (w.canPlace(it, x, y, z, i.r, idx, i.h) && (it.meta.walk || !Walk.overlaps(x, y, z, d1[0], d1[1], d1[2]) && !Occ.carIn(x, y, z, d1[0], d1[1], d1[2]))) { at = [x, y, z]; break; }
        if (at) break;
      }
      if (at) break;
    }
    if (!at) { Sfx.play('err'); return toast(tr('🚫 Сюда не помещается', "🚫 It doesn't fit here")); }
    if (Sit.on && Sit.on.inst === i) Sit.end();
    const n = makeInst(it, at[0], at[1], at[2], i.r, i.slots, i.vo, i.h);
    n.on = i.on; n.use = i.use; instColors(n); if (i.inside) n.inside = i.inside;
    const last = Hist.at === Hist.list.length ? Hist.list[Hist.at - 1] : null;
    if (last && last.rz && last.rz[0] === i) {
      w.removeInst(i); w.addInst(n); Hist.list[Hist.at - 1] = Cmd.rsz(n, last.rz[1]); this.histed(true);
    } else this.exec(Cmd.rsz(n, i));
    { const j = Use.act.indexOf(i); if (j >= 0) Use.act[j] = n; }
    Sfx.play('ok'); Save.touch(); this.select(n);
  },
  delSel() { const i = this.sel; if (!i) return; Sfx.play('break', i); this.exec(Cmd.del(i)); },
};

const WalkHud = Object.assign(Walk, {
  setNight(n) {
    const h0 = Life.hourOf(this.dayT); this.dayT = n ? DAY_S + .01 : 0; Life.T += (Life.hourOf(this.dayT) - h0 + 24) % 24;
    this._night = !!n; this.dayK = 2.5; if (this.hud) this.syncButtons();
  },
  setTk(k) {
    k = TIME_SPEEDS.indexOf(+k) >= 0 ? +k : 1; if (k === this.tk) return; this.tk = k; if (!this.hud) return;
    const r = $('[data-rng=tk]', this.hud); if (r && document.activeElement !== r) r.value = TIME_SPEEDS.indexOf(k);
    const b = $('[data-rv=tk]', this.hud); if (b) b.textContent = this.rngLabel('tk');
  },
  nightBtn() {
    const b = this.hud && $('#menu [data-act=night]', this.hud);
    if (b) { b.textContent = this.night ? '🌞' : '🌙'; b.title = loc(this.night ? tr('День', 'Day') : tr('Ночь', 'Night')); }
  },
  refreshHist() {
    const h = this.hud; if (!h) return;
    $('[data-act=undo]', h).classList.toggle('off', !Hist.at);
    $('[data-act=redo]', h).classList.toggle('off', Hist.at >= Hist.list.length);
  },
  syncButtons() {
    this.refreshActs();
    if (!$('#menu', this.hud).classList.contains('hidden')) this.menu(1);
  },
  setZoom(v, fin) {
    v = clamp(v, -1, 1); if (Math.abs(v) < .06) v = 0;
    this.zm = v; this.tp = v > 0 ? 1 : 0; if (v > 0) { this.tpZ = .4 + 2.6 * v; this.zmL = v; }
    this.fov = v < 0 ? 84 - 54 * -v : 84;
    if (fin) { store.set('zm', Math.round(v * 100) / 100); store.set('tp', this.tp); }
    if (this.hud) for (const b of $$('#zoom .zb', this.hud)) b.classList.toggle('on', +b.dataset.z === Math.sign(v));
  },
  setSlot(s) {
    if (s) { this.slot = s; store.set('slot', s); } else s = this.slot = this.slot || store.get('slot', { t: 'fire' });
    const b = this.hud && $('#tools [data-slot]', this.hud); if (!b) return;
    const it = s.i && Lib.byId[s.i];
    if (s.t && TOOLS[s.t]) { b.dataset.mode = s.t; delete b.dataset.act; b.textContent = TOOLS[s.t][0]; }
    else { delete b.dataset.mode; b.dataset.act = 'rc'; b.textContent = it && it.meta && it.meta.emoji || '🪑'; }
    b.classList.toggle('on', !!s.t && Build.mode === s.t);
  },
  took(it, slots) {
    const r = this.recent = (this.recent || store.get('rct', [])).filter(id => id !== it.id);
    r.unshift(it.id); r.length = Math.min(r.length, 12); store.set('rct', r);
    this.setSlot({ i: it.id, s: slots ? slots.map(x => x.slice()) : null });
  },
  focus() {
    const B = Build;
    if (B.mode === 'place') {
      const g = B.ghost;
      return { e: '✅', a: 'ok', pet: [['rot', '🔄', ''], ['r45', '↗️', g && g.h ? 'on' : ''], ...(g && g.pin ? [['unpin', '🎯', '']] : []), ['esc', '❌', 'red']] };
    }
    { const af = Art.focus(); if (af) return af; }
    if (B.mode !== 'look') {
      return B.area && B.reg
        ? { e: '✅', a: B.reg.b ? 'r-ok' : '' }
        : { e: TOOLS[B.mode] ? TOOLS[B.mode][0] : { add: '🧱', del: '⛏️', paint: '🎨' }[B.mode], hold: 'act' };
    }
    { const am = Arm.focus(); if (am) return am; }
    const lab = Drive.btn() || Plane.btn() || Ships.btn() || Jam.btn(B.sel) || Leash.btn() || Pen.btn() || Under.btn() || Sit.btn();
    let m = null;
    if (lab) { const q = /data-act="([^"]+)">([\s\S]*?)<\/button>/.exec(lab); m = { a: q[1], l: q[2], e: loc(q[2]).split(' ')[0] }; }
    if (m && (m.a === 'leash' || m.a === 'hatch') && !B.sel) return m;
    const i = B.sel || (this.ride || Sit.on ? null : this.foc);
    if (i) {
      const pet = Net.ro || Law.ro() ? null : [['move', '✋', ''], ['color', '🎨', ''], ['copy', '📋', ''], ['del', '🗑️', 'red']];
      const l = i.it.meta.emoji + ' ' + esc(i.it.name);
      const mine = m && (this.ride || Sit.on || (m.a === 'jam' ? (B.sel ? !!JAM[i.it.id] : Jam.near === i) : m.a === 'sit' ? Sit.near && Sit.near.inst === i : Drive.near && Drive.near.inst === i));
      return mine ? { ...m, pet, i } : Use.can(i) ? { e: '👆', a: 'use', l, pet, i } : { e: '✋', a: Net.ro || Law.ro() ? '' : 'move', l, pet, i };
    }
    return m || { e: '👆', a: '' };
  },
  aim() {
    const B = Build; let i = null;
    if (B.mode === 'look' && !B.sel && !this.ride && !Sit.on && !Jam.on && !Me.on) {
      const h = this.fhit = this.pick(innerWidth / 2, innerHeight / 2, false);
      if (h) i = h.winst || (h.inst ? this.w.insts[h.inst - 1] : null) || null;
    }
    if (i !== this.foc) { this.foc = i; this.refreshActs(); }
  },
  pet(on) {
    const P = $('#pet', this.hud), f = this.fc, gb = $('#acts .go', this.hud);
    if (!on || !f || !f.pet || !gb) { P.classList.add('hidden'); P.innerHTML = ''; this.petOn = false; this.hud.classList.remove('pet'); return; }
    const g = gb.getBoundingClientRect(), H = this.hud.getBoundingClientRect(), n = f.pet.length, R = g.width * 1.75, sx = this.lh ? 1 : -1;
    P.innerHTML = f.pet.map((q, k) => {
      const an = (n > 1 ? k / (n - 1) : .5) * Math.PI / 2;
      const lx = Math.round(g.left + g.width / 2 - H.left + sx * Math.cos(an) * R);
      const ty = Math.round(g.top + g.height / 2 - H.top - Math.sin(an) * R);
      return `<button class="btn${q[2] ? ' ' + q[2] : ''}" data-act="${q[0]}" style="left:${lx}px;top:${ty}px">${q[1]}</button>`;
    }).join('');
    P.classList.remove('hidden'); this.petOn = true; this.hud.classList.add('pet'); Mouse.unlock();
  },
  layoutHud() {
    const h = this.hud; if (!h || !h.offsetParent) return;
    const mm = $('#mm', h); if (mm && this.hudRO && this.hudMM !== mm) { this.hudMM = mm; this.hudRO.observe(mm); }
    const box = e => e.getBoundingClientRect(), shown = r => r.width > 0 && r.height > 0, gap = 8;
    const set = (e, k, v) => { if (e.style[k] !== v) e.style[k] = v; };
    const a = $('#acts', h), tl = $('#tl', h), zm = $('#zoom', h), H = box(h); set(zm, 'top', '');
    const seen = sel => [...h.querySelectorAll(sel)].filter(e => getComputedStyle(e).visibility !== 'hidden').map(box).filter(shown);
    const trb = seen('#tr>*'), tlb = seen('#tl .btn,#tl .mmw,#tl .mmz,#hint'), bot = seen('#bottom .btn,#bottom .digv');
    let top; const tops = () => { top = [...trb, ...tlb, ...seen('#zoom')]; }; tops();
    const span = (x0, x1) => {
      let y0 = H.top + gap, y1 = 1e9;
      for (const r of top) if (r.right > x0 - gap && r.left < x1 + gap) y0 = Math.max(y0, r.bottom + gap);
      for (const r of bot) if (r.right > x0 - gap && r.left < x1 + gap) y1 = Math.min(y1, r.top - gap);
      return [y0, y1];
    };
    const N = a._n, wing = N && N[4].firstElementChild; if (wing) set(wing, 'translate', '');
    set(a, 'transform', ''); set(a, 'bottom', '');
    let ar = box(a);
    const place = (x0, x1) => {
      set(a, 'transform', ''); set(a, 'bottom', ''); ar = box(a);
      const [y0, y1] = span(x0, x1);
      if (y1 < 1e9) set(a, 'bottom', Math.round(H.bottom - y1) + 'px');
      let room = Math.min(y1, ar.bottom) - y0;
      const zr = seen('#zoom')[0];
      if (ar.height * .5 > room && !zm.style.top && zr && zr.right > x0 - gap && zr.left < x1 + gap) {
        const yt = Math.max(H.top + gap, ...[...trb, ...tlb].filter(r => r.right > zr.left - gap && r.left < zr.right + gap).map(r => r.bottom + gap));
        if (yt < zr.top) { set(zm, 'top', Math.round(yt - H.top) + 'px'); tops(); room = Math.min(y1, ar.bottom) - span(x0, x1)[0]; }
      }
      if (ar.height > room) set(a, 'transform', `scale(${Math.max(.5, room / ar.height).toFixed(3)})`);
      ar = box(a);
    };
    if (shown(ar)) place(ar.left, ar.right);
    let wr = wing && box(wing);
    if (wr && shown(wr) && shown(ar)) {
      const k = ar.height / (a.offsetHeight || 1), cr = box(N[4].lastElementChild);
      const obst = [...top, ...bot, ...seen('#acts .xr .btn,#acts .xr .selname,#acts>.selname')];
      const free = r => r.top >= H.top + gap && r.left >= H.left && r.right <= H.right
        && !obst.some(o => o.left < r.right + gap / 2 && r.left < o.right + gap / 2 && o.top < r.bottom + gap / 2 && r.top < o.bottom + gap / 2);
      const at = [cr, box(N[3]), box(N[2])].filter(shown).map(t => t.bottom - cr.bottom)
        .find(dy => free({ left: wr.left, right: wr.right, top: wr.top + dy, bottom: wr.bottom + dy }));
      if (at === undefined) { place(Math.min(ar.left, wr.left), Math.max(ar.right, wr.right)); wr = box(wing); }
      else if (at) set(wing, 'translate', `0 ${(at / k).toFixed(1)}px`);
    }
    set(tl, 'maxWidth', innerWidth > innerHeight && trb.length && !this.lh ? Math.max(120, Math.round(Math.min(...trb.map(r => r.left)) - box(tl).left - gap)) + 'px' : '');
    if (this.petOn) this.pet(true);
  },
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
    h.classList.toggle('desk', !!Mouse.desk);
    Hdr.onoff = () => { this.hdrSay(Hdr.why()); const m = $('#menu', h); if (m && !m.classList.contains('hidden')) this.menu(1); };
    if (Hdr.user && Hdr.why() === 'lost' && store.get('hdrLostSaid', 0) !== BUILD.n) {
      store.set('hdrLostSaid', BUILD.n); setTimeout(() => this.hdrSay('lost'), 4000);
    }
    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(() => { if (!this.hudRaf) this.hudRaf = requestAnimationFrame(() => { this.hudRaf = 0; this.layoutHud(); }); });
      // (#sub too: a longer name on a tool's button widens its row while #bottom stays as wide as the hand row under it, and the column of
      // the hand stood on 📐 until something else moved)
      for (const q of ['#bottom', '#sub', '#acts', '#tr', '#tl', '#zoom', '#hint']) ro.observe($(q, h));
      ro.observe(h); this.hudRO = ro;
    }
    addEventListener('resize', () => this.layoutHud());
    const look = $('#look', h), ptr = new Map(), jb = $('#joyb', h), jk = $('#joyk', h);
    Mouse.init(look);
    look.addEventListener('pointerdown', e => {
      if (Mouse.on && e.pointerType === 'mouse') return;
      look.setPointerCapture(e.pointerId);
      const np = { x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, t: now(), joy: false, pinch: false, moved: 0 };
      let near = null;
      if (e.pointerType !== 'mouse' && innerWidth > innerHeight) {
        for (const [, q] of ptr) if (Math.hypot(q.x - e.clientX, q.y - e.clientY) < 300) near = q;
      }
      if (near) {
        if (near.joy) { near.joy = false; this.joyId = null; this.stick(0, 0); jb.classList.add('hidden'); }
        near.pinch = np.pinch = true; near.moved += 99; np.moved = 99;
      }
      const joy = np.joy = !near && e.pointerType !== 'mouse' && this.joyId == null
        && (this.lh ? e.clientX > innerWidth * .64 : e.clientX < innerWidth * .36) && e.clientY > innerHeight * .36;
      ptr.set(e.pointerId, np);
      if (joy) {
        this.joyId = e.pointerId; jb.classList.remove('hidden');
        jb.style.left = e.clientX + 'px'; jb.style.top = e.clientY + 'px'; jk.style.transform = 'translate(-50%,-50%)';
      }
      $('#menu', h).classList.add('hidden'); if (this.petOn) this.pet(false);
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
        const k = .0042 * this.sens * (this.fov / 84) / Art.zoom;
        this.p.yaw -= dx * k; this.p.pitch = clamp(this.p.pitch - dy * k, -1.5, 1.5);
      }
    });
    const up = e => {
      const p = ptr.get(e.pointerId); if (!p) return; ptr.delete(e.pointerId);
      if (p.joy) { this.joyId = null; this.stick(0, 0); jb.classList.add('hidden'); }
      if (p.pinch) this.setZoom(this.zm, true);
      if (p.lock) { if (e.type === 'pointerup' && !Mouse.on) Mouse.lock(); return; }
      if (e.type === 'pointerup' && p.moved < 12 && now() - p.t < (p.joy ? 280 : 400)) Build.tap(this.tapHit(e.clientX, e.clientY));
    };
    look.addEventListener('pointerup', up); look.addEventListener('pointercancel', up);
    look.addEventListener('wheel', e => { e.preventDefault(); if (Mouse.on) return Mouse.wheel(e); this.setZoom(this.zm + Math.sign(e.deltaY) * .06, true); }, { passive: false });
    const fire = b => {
      Sfx.play('ui'); if (b.dataset.mode) return this.toggleMode(b.dataset.mode);
      const a = b.dataset.act; if (b.parentNode.id === 'pet' && a !== 'rot' && a !== 'r45') this.pet(false);
      if (a) this.act(a, b);
    };
    const press = new Map(); let firedT = 0; const long = b => { firedT = now(); Sfx.play('ui'); this.act(b.dataset.long, b); };
    h.addEventListener('pointerdown', e => {
      const b = e.target.closest('button'); if (!b || b.dataset.hold) return; press.set(e.pointerId, b); b._t = e.timeStamp;
      if (b.dataset.long) {
        const id = e.pointerId;
        setTimeout(() => requestAnimationFrame(() => { if (press.get(id) === b) { press.set(id, 0); long(b); } }), 450);
      }
    });
    h.addEventListener('pointerup', e => {
      const b = press.get(e.pointerId); press.delete(e.pointerId);
      if (b === 0) firedT = now(); if (!b && !(b === 0 && this.petOn)) return;
      const t = document.elementFromPoint(e.clientX, e.clientY); const pt = t && t.closest && t.closest('#pet button');
      if (b === 0 && pt) fire(pt);
      else if (t && (b === t || b.contains(t))) { if (b.dataset.long && e.timeStamp - b._t >= 450) long(b); else fire(b); firedT = now(); }
    });
    h.addEventListener('pointercancel', e => press.delete(e.pointerId));
    h.addEventListener('input', e => { const k = e.target.dataset && e.target.dataset.rng; if (k) this.rng(k, +e.target.value, false); });
    h.addEventListener('change', e => { const k = e.target.dataset && e.target.dataset.rng; if (k) this.rng(k, +e.target.value, true); });
    h.addEventListener('click', e => { if (now() - firedT < 5000) return; const b = e.target.closest('button'); if (b && !b.dataset.hold) fire(b); });
    for (const ev of ['pointerdown', 'pointerup', 'pointercancel', 'pointerleave']) h.addEventListener(ev, e => {
      const b = e.target.closest('[data-hold]'); if (b) { this.keys[b.dataset.hold] = ev === 'pointerdown'; b.classList.toggle('down', ev === 'pointerdown'); }
    });
    addEventListener('keydown', e => {
      if (Game.state !== 'walk' || e.target.tagName === 'INPUT') return;
      if (e.code === 'Escape' && (Mouse.on || now() - Mouse.offT < 300)) return;
      if (Jam.on && Jam.kbd(e.code, true, e)) return e.preventDefault();
      this.keys[e.code] = true; this.fwdTap(e.code, true, e.repeat, now() / 1000);
      if (e.ctrlKey && !e.metaKey && !e.altKey && /^(Key[WASDECF]|Space|Arrow)/.test(e.code)) e.preventDefault();
      if (e.code === 'ControlLeft' || e.code === 'ControlRight') this.ctrlGuard(true);
      if (e.code === 'KeyY' || e.code === 'KeyZ' && e.shiftKey) return this.act('redo');
      if (this.petOn && /^Digit[1-9]$/.test(e.code)) { const pb = $$('#pet button', this.hud)[+e.code[5] - 1]; if (pb) fire(pb); return; }
      if (e.code === 'KeyE' || e.code === 'KeyG') {
        if (!e.repeat) {
          const f = this.focus();
          if (f.hold && (!Drive.btn() || Arm.on())) { this.keys[this.gH = f.hold] = true; return; }
          this.gT = now(); setTimeout(() => { if (this.gT && now() - this.gT > 400) { this.gT = 0; this.act('pet'); } }, 450);
        }
        return;
      }
      if (this.ride && e.code === 'KeyX' && !e.repeat && Arm.mine()) return this.act('arm');
      if (this.ride && e.code === 'KeyT' && Till.has(this.ride.car)) { if (!e.repeat) Till.toggle(); return; }
      if (this.ride && (e.code === 'KeyH' || e.code === 'KeyR' || e.code === 'KeyT')) {
        if (e.code === 'KeyR' && !e.repeat) Radio.next(e.shiftKey ? -1 : 1);
        if (e.code === 'KeyT' && !e.repeat) Hitch.act();
        return;
      }
      const m = { KeyB: 'cat', KeyI: 'art-bag', KeyJ: 'fd-open', KeyR: 'rot', KeyT: 'r45', KeyH: 'clean', Enter: 'ok', Escape: 'esc', KeyF: 'fly', KeyZ: 'undo', KeyV: 'tp', KeyM: 'mm', KeyP: 'bmplay' }[e.code];
      if (m) this.act(m);
      const md = { Digit1: 'look', Digit2: 'add', Digit3: 'del', Digit4: 'paint' }[e.code];
      if (md) this.toggleMode(md); else if (e.code === 'Digit5') fire($('#tools [data-slot]', this.hud));
      if (Build.mode === 'del' && (e.code === 'BracketLeft' || e.code === 'BracketRight')) Build.setDig(Build.dig + (e.code === 'BracketLeft' ? -1 : 1));
      if (Build.mode === 'boom' && (e.code === 'BracketLeft' || e.code === 'BracketRight')) Boom.setPow(Boom.pow + (e.code === 'BracketLeft' ? -1 : 1));
      if (e.code === 'Space') e.preventDefault();
    });
    addEventListener('keyup', e => {
      this.keys[e.code] = false; this.fwdTap(e.code, false);
      if (!this.keys.ControlLeft && !this.keys.ControlRight) this.ctrlGuard(false);
      if (Jam.on) Jam.kbd(e.code, false);
      else if ((e.code === 'KeyE' || e.code === 'KeyG') && this.gH) { this.keys[this.gH] = false; this.gH = null; }
      else if ((e.code === 'KeyE' || e.code === 'KeyG') && this.gT) { this.gT = 0; if (Game.state === 'walk') this.act(Build.mode === 'look' ? 'go' : 'ride'); }
    });
    addEventListener('blur', () => { this.keys = {}; this.ww = false; this.ctrlGuard(false); });
  },
  act(a, b) {
    const B = Build;
    Log.crumb(a);
    if (Law.stop(a)) return;
    if (Net.ro && NET_RO.has(a)) return Net.deny();
    switch (a) {
      case 'menu':
        if (this.hud.classList.contains('clean')) { this.hud.classList.remove('clean'); document.body.classList.remove('clean'); break; }
        this.menu(); break;
      case 'go': {
        const f = this.fc = this.focus();
        if (!f.a) { if (f.pet) this.act('pet'); break; }
        if (f.i && !B.sel) B.sel = f.i;
        this.act(f.a); break;
      }
      case 'pet': { const f = this.fc = this.focus(); if (!f.pet) break; if (f.i && !B.sel) B.select(f.i); this.pet(!this.petOn); break; }
      case 'use': if (B.sel && Use.can(B.sel)) Use.tap(B.sel); break;
      case 'rc': {
        const s = this.slot, it = s && s.i && Lib.get(s.i);
        if (it) { if (typeof Catalog !== 'undefined') Catalog.close(); B.startPlace(it, s.s); } else this.act('cat');
        break;
      }
      case 'zv': {
        const z = +b.dataset.z, v = this.zm;
        this.setZoom(z === 0 ? 0 : z > 0 ? (v <= 0 ? (this.zmL || .5) : v < .3 ? .5 : v < .65 ? 1 : .2) : (v >= 0 ? -.5 : v > -.75 ? -1 : -.5), true);
        break;
      }
      case 'm-st':
        this.st = b && b.dataset && b.dataset.h != null ? +b.dataset.h : null; store.set('st', this.st);
        if (!$('#menu', this.hud).classList.contains('hidden')) this.menu(1);
        break;
      case 'm-hand':
        this.lh = b && b.dataset && b.dataset.h != null ? +b.dataset.h : this.lh ? 0 : 1; store.set('lh', this.lh);
        this.hud.classList.toggle('lh', !!this.lh);
        if (!$('#menu', this.hud).classList.contains('hidden')) this.menu(1);
        this.layoutHud(); break;
      case 'undo': HistPanel.close(); B.undoLast(); break;
      case 'redo': HistPanel.close(); B.redo(); break;
      case 'hist': HistPanel.toggle(); break;
      case 'h-go': B.travel(+b.dataset.i, true); break;
      case 'h-keep': HistPanel.close(true); break;
      case 'h-back': HistPanel.close(); break;
      case 'taxi-x': Taxi.cancel(); break;
      case 'night': {
        if (!Net.admin()) { Net.owner(); break; }
        const n = !this.night; this.setNight(n); if (Net.role) Net.clockT = 0;
        toast(n ? '🌙 ' + tr('Ночь', 'Night') : '🌞 ' + tr('День', 'Day'), 1200); break;
      }
      case 'm-hdr': {
        const on = !Hdr.lit(); Hdr.set(on); const y = on && Hdr.why();
        if (y) this.hdrSay(y); else this.said('🌈 ', 'HDR', on);
        this.menu(1); break;
      }
      case 'm-wgpu': {
        if (typeof Wgpu !== 'undefined') {
          const on = !Wgpu.lit();
          Wgpu.set(on);
          this.said('⚡ ', 'WebGPU', Wgpu.lit());
          this.menu(1);
        }
        break;
      }
      case 'm-sun':
        Sky.classic = !Sky.classic; store.set('light', Sky.classic ? 0 : 1); Sky.cd = this.dayT < DAY_S ? 1 : 0;
        this.said('🌅 ', tr('Реалистичный свет', 'Realistic light'), !Sky.classic); this.menu(1); break;
      case 'm-wx': if (!Wx.setMode(+b.dataset.m || 0)) Net.owner(); this.menu(1); break;
      case 'm-planet':
        this.planet = this.planet ? 0 : 1; store.set('planet', this.planet);
        this.said('🌎 ', tr('Маленькая планета', 'Little planet'), this.planet); this.menu(1); break;
      case 'm-snd': Sfx.on = Sfx.on ? 0 : 1; store.set('snd', Sfx.on); this.menu(1); break;
      case 'm-mus': Music.toggle(); this.menu(1); break;
      case 'm-vox': Babble.toggle(); this.said('🗣️ ', tr('Голоса жителей', 'Voices of the residents'), Babble.on); this.menu(1); break;
      case 'm-ver': News.diag(); break;
      case 'm-new': News.open('new', NOTES, BUILD.n); break;
      case 'm-log': News.log(); break;
      case 'm-err': News.err(Guard.last); break;
      case 'board': Plane.board(); break;
      case 'sail': Ships.board(); break;
      case 'ashore': Ships.ashore(); break;
      case 'wheel': Drive.wheel(); break;
      case 'ride': if (Sit.on || !this.ride && !Drive.find(this.p) && Sit.near) Sit.toggle(); else Drive.toggle(); break;
      case 'sit': Sit.toggle(); break;
      case 'arm': Arm.toggle(); break;
      case 'hook': Arm.hook(); break;
      case 'drop': Arm.drop(); break;
      case 'hose': Arm.take(); break;
      case 'leash': Leash.toggle(); break;
      case 'pgate': Pen.gate(); break;
      case 'pfeed': Pen.feed(); break;
      case 'hatch': Under.toggle(); break;
      case 'fly':
        if (this.ride) Drive.exit(true); Sit.end(); this.p.fly = !this.p.fly; this.p.vy = 0; this.flyReset();
        this.keys.hold_up = this.keys.hold_down = false; this.refreshActs();
        toast(this.p.fly ? tr('🪽 Полёт: 🔼 🔽', '🪽 Flying: 🔼 🔽') : tr('🚶 Пешком', '🚶 Walking')); break;
      case 'tp':
        this.setZoom(this.zm > 0 ? 0 : this.zmL, true);
        if (this.tp && VR.two) toast(tr('🎥 Вид со стороны включится после выхода из VR', '🎥 Third person will turn on after leaving VR'), 1500);
        break;
      case 'm-me': Me.open(); break;
      case 'cat': if (typeof Catalog !== 'undefined') Catalog.toggle(); else toast(tr('🚧 Каталог — в следующей версии', '🚧 Catalog is coming soon')); break;
      case 'ok': B.confirm(); break;
      case 'rot': B.rotate(); break;
      case 'r45': if (B.ghost) { B.ghost.h ^= 1; this.refreshActs(); } break;
      case 'clean': {
        $('#menu', this.hud).classList.add('hidden');
        const on = this.hud.classList.toggle('clean'); document.body.classList.toggle('clean', on);
        if (on) {
          if (typeof Catalog !== 'undefined') Catalog.close();
          toast(tr('👁️ Интерфейс скрыт — нажми 👁️, чтобы вернуть', '👁️ Interface hidden — tap 👁️ to bring it back'), 2500);
        }
        break;
      }
      case 'esc':
        if (Art.view) Art.unlook(); else if (ArtUI.isOpen()) ArtUI.close(); else if (Finds.isOpen()) Finds.close();
        else if (BigMap.on) BigMap.close(); else if (Me.on) Me.close(); else if (HistPanel.isOpen()) HistPanel.close();
        else if (B.ghost) B.cancel(); else if (typeof Catalog !== 'undefined' && Catalog.isOpen()) Catalog.close();
        else if (B.mode !== 'look') this.toggleMode(B.mode); else B.select(null);
        break;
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
      case 'till': Till.toggle(); break;
      case 'hitch': Hitch.act(); break;
      case 'slip': Slip.act(); break;
      case 'mm': $('#menu', this.hud).classList.add('hidden'); BigMap.toggle(); break;
      case 'bmplay':
        $('#menu', this.hud).classList.add('hidden');
        if (!BigMap.on) { BigMap.open(); if (!BigMap.play) BigMap.setPlay(true); } else BigMap.setPlay(!BigMap.play);
        break;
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
      case 'm-home': {
        if (this.ride) Drive.exit(true); Sit.end(); const s = this.w.meta.spawn;
        Object.assign(this.p, { x: s.x, y: s.y, z: s.z, yaw: s.yaw, pitch: 0, vy: 0 }); this.menu(); break;
      }
      case 'm-seed': Save.copy(Save.code(this.w) || String(this.w.seed >>> 0)); break;
      case 'm-help': this.helpOn = !this.helpOn; this.menu(1); break;
      case 'm-tab': this.mtab = b.dataset.t; this.helpOn = false; store.set('mtab', this.mtab); this.menu(1); break;
      default:
        if (a.startsWith('art-')) Art.act(a, b);
        else if (a.startsWith('fd-')) Finds.act(a, b);
        else if (a.startsWith('m-life-')) {
          if (Net.admin()) { Fauna.toggle(a.slice(7)); if (Net.role) Net.clockT = 0; } else Net.owner();
          this.menu(1);
        } else if (a.startsWith('jam')) Jam.act(a);
        else if (a.startsWith('net')) Net.act(a, b);
    }
  },
  said(e, n, on) { toast(e + n + ': ' + (on ? tr('вкл', 'on') : tr('выкл', 'off'))); },
  hdrSay(y) {
    const t = y === 'screen' ? tr('этот экран не показывает ярче белого', 'this screen shows nothing brighter than white')
      : y === 'glow' ? tr('свечение выключено, ярче белого нечему быть', 'Glow is off, so nothing is brighter than white')
      : tr('этот браузер не смог вывести HDR', 'this browser could not show HDR');
    const tail = Hdr.err && y === 'fail' ? ' (' + Hdr.err + ')' : y === 'lost' ? ' (context lost)' : y === 'gpu' ? ' (no WebGPU)' : y === 'url' ? ' (?hdr=0)' : '';
    toast('🌈 HDR: ' + t + tail, 5000);
  },
  rngLabel(k) {
    switch (k) {
      case 'resf': return Quality.seen + ' ' + tr('к/с', 'fps');
      case 'res': return Quality.size().join('×');
      case 'sens': return this.sens.toFixed(1);
      case 'fsp': return '×' + this.fspd;
      case 'tk': return '×' + this.tk;
      case 'glow': return Glow.k ? '×' + Glow.k : tr('выкл', 'off');
    }
    return '';
  },
  rng(k, v, fin) {
    switch (k) {
      case 'res': Quality.pick(+v + 1); break;
      case 'sens': this.sens = v; if (fin) store.set('sens', v); break;
      case 'fsp': this.fspd = FLY_SPEEDS[v] || 1; if (fin) store.set('fspd', this.fspd); break;
      case 'glow': Glow.setK(GLOW.ks[v] ?? 1); if (fin) Hdr.check(); break;
      case 'tk':
        if (!Net.admin()) { Net.owner(); const r = $('[data-rng=tk]', this.hud); if (r) r.value = Math.max(0, TIME_SPEEDS.indexOf(this.tk)); break; }
        this.setTk(TIME_SPEEDS[v] || 1); if (Net.role) Net.clockT = 0; break;
    }
    const b = $(`[data-rv="${k}"]`, this.hud); if (b) b.textContent = this.rngLabel(k);
  },
  verUp() { const b = this.hud && $('.mver', this.hud); if (b) b.textContent = `v${BUILD.n} ${News.icon()}`; },
  devLine() {
    const n = navigator, p = [];
    try {
      const x = gl.getExtension('WEBGL_debug_renderer_info');
      p.push(Walk.gpuName(String(x ? gl.getParameter(x.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER))));
    } catch (e) {}
    if (n.hardwareConcurrency) p.push(tr('{0} ядер', '{0} cores', n.hardwareConcurrency));
    if (n.deviceMemory) p.push(tr('{0} ГБ', '{0} GB', n.deviceMemory));
    return p.join(' · ');
  },
  ramLine() {
    Mem.measure(); const p = [], mb = n => Math.round(n / 1048576), h = Mem.heap();
    if (Mem.page) p.push(tr('страница {0} МБ', 'page {0} MB', mb(Mem.page)));
    if (h) p.push(tr('JS {0} МБ', 'JS {0} MB', mb(h)));
    p.push(tr('игра {0} из {1} МБ', 'game {0} of {1} MB', Math.round(Mem.mb()), Math.round(Mem.budget)));
    p.push(Mem.wk ? tr('данные {0} МБ, потоки {1} МБ', 'data {0} MB, threads {1} MB', mb(Mem.js), mb(Mem.wk)) : tr('данные {0} МБ', 'data {0} MB', mb(Mem.js)));
    return p.join(' · ');
  },
  gpuName(r) {
    const m = /^ANGLE \((.*)\)$/.exec(r);
    if (m) { const q = m[1].split(', '); r = q.length >= 3 ? q.slice(1, -1).join(', ') : m[1]; }
    r = r.replace(/^ANGLE \w+ Renderer: /, '').split(/\s\(0x/)[0].replace(/\s+(Direct3D|OpenGL|vs_)\S*.*$/, '');
    for (let i = 0; i < 4 && (r.match(/\(/g) || []).length > (r.match(/\)/g) || []).length; i++) r = r.slice(0, r.lastIndexOf('(')).trim();
    return r.slice(0, 48);
  },
  crashAt() {
    const C = Log.told ? null : Log.crash; if (!C) return '✅';
    try { return '💥 ' + new Date(C.at || C.t0).toLocaleString(I18N.lang, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }); }
    catch (e) { return '💥'; }
  },
  menu(keep) {
    const m = $('#menu', this.hud);
    if (!keep && !m.classList.contains('hidden')) return m.classList.add('hidden');
    m.classList.remove('hidden');
    const ticks = (n, mid) => {
      const L = [];
      for (let i = 0; i < n; i++) {
        const f = i / (n - 1), w = mid && i * 2 === n - 1 ? 2 : 1;
        L.push(`linear-gradient(rgba(255,255,255,.6),rgba(255,255,255,.6)) calc(${(f * 100).toFixed(3)}% + ${(10 - 20 * f + f * w - w / 2).toFixed(2)}px) 0 / ${w}px 100% no-repeat`);
      }
      return L.join(',');
    };
    const sl = (e, n, k, min, max, step, v) => {
      const tk = ticks(Math.round((max - min) / step) + 1, k === 'bias');
      return `<div class="mrow"><i>${e}</i><span>${n}</span><input type="range" class="mrng mrt" style="--tk:${tk}" data-rng="${k}" min="${min}" max="${max}" step="${step}" value="${v}"><b data-rv="${k}">${this.rngLabel(k)}</b></div>`;
    };
    const ic = (e, n, act, on) => `<button class="btn sm${on ? ' on' : ''}" data-act="${act}" title="${n}">${e}</button>`;
    const inf = this.w.inf, fi = Math.max(0, FLY_SPEEDS.indexOf(this.fspd));
    const tabs = [
      ...(inf ? [['w', '🌍', tr('Мир', 'World')]] : []),
      ...(Net.can() ? [['n', '👥', tr('Вместе', 'Together')]] : []),
      ['c', '🎮', tr('Управление', 'Controls')],
      ['d', '🖥️', tr('Экран и звук', 'Screen and sound')],
      ['s', '⚙️', tr('Система', 'System')],
    ];
    if (!tabs.some(t => t[0] === this.mtab)) this.mtab = tabs[0][0];
    const T = this.helpOn ? '' : this.mtab;
    const tile = (act, e, n, on) => `<button class="btn mt${on ? ' on' : ''}" data-act="${act}"><i>${e}</i><span>${n}</span></button>`;
    const adm = Net.admin();
    const lock = adm ? '' : `<b class="lki" title="${tr('Это меняет только хозяин мира', 'Only the owner of the world changes this')}">🔒</b>`;
    const helpLines = this.helpOn ? [
      tr('🕹️ слева внизу — ходить · остальной экран — смотреть · 🤏 щипок — зум', '🕹️ bottom-left — move · rest of the screen — look · 🤏 pinch — zoom'),
      tr('👆 тап по мебели — выбрать (✋ 🎨 📋 🗑️) · 🛋️ каталог → ✅ поставить', '👆 tap furniture to select it (✋ 🎨 📋 🗑️) · 🛋️ catalog → ✅ place'),
      tr('🧱 ⛏️ 🎨 — блоки 20 см: тап или кнопка справа (удержание — повтор) · 📐 область по двум углам', '🧱 ⛏️ 🎨 — 20 cm blocks: tap, or use the button on the right (hold to repeat) · 📐 area by two corners'),
      tr('тот же инструмент ещё раз или 👆 — свободные руки · ⛏️ ➖ ➕ — размер кирки до 8×8×8', 'tap the same tool again or 👆 for free hands · ⛏️ ➖ ➕ — pickaxe size up to 8×8×8'),
      tr('🪽 полёт · 🌙 ночь · ↩️ отмена, удержание — история действий', '🪽 fly · 🌙 night · ↩️ undo, hold it for the action history'),
      ...(Mouse.desk ? [
        tr('🖱️ клик по миру — захват мыши · левая кнопка — действие · правая — обратное · колесо — инструмент или зум · Esc — отпустить', '🖱️ click the world to capture the mouse · left button — action · right button — the opposite · wheel — tool or zoom · Esc — release'),
        tr('⌨️ WASD — ходить · Пробел — прыжок · Ctrl / C — присесть · F — полёт · E — действие (удержание — ещё) · B — каталог · V — вид со стороны · 1–5 — инструменты', '⌨️ WASD — move · Space — jump · Ctrl / C — crouch · F — fly · E — use (hold: more) · B — catalog · V — third person · 1–5 — tools'),
      ] : []),
      tr('🏃 бег: Shift · W дважды · джойстик за край круга · клик левого стика', '🏃 run: Shift · W twice · the joystick past the edge of its ring · a click of the left stick'),
    ] : null;
    const help = helpLines ? `<div class="help">${helpLines.join('<br>')}${VR.last ? '<br>' + esc(VR.last) : ''}</div>` : '';
    const tl = [
      tile('m-home', '📍', tr('К калитке', 'To the gate')),
      tile('m-me', '🧍', tr('Персонаж', 'Character')),
      tile('fd-open', '📖', tr('Находки', 'Finds')),
      tile('m-help', '❓', tr('Помощь', 'Help'), this.helpOn),
    ];
    const tabBtns = tabs.map(t => `<button class="btn sm${T === t[0] ? ' on' : ''}" data-act="m-tab" data-t="${t[0]}" title="${t[2]}" aria-label="${t[2]}"><i>${t[1]}</i></button>`).join('');
    let body = '';
    if (T === 'w') {
      const ntTitle = this.night ? tr('День', 'Day') : tr('Ночь', 'Night');
      const tkIdx = Math.max(0, TIME_SPEEDS.indexOf(this.tk));
      const lifeBtns = LIFE.map(k => `<button class="btn sm${Fauna.on(k) ? ' on' : ''}" data-act="m-life-${k}" title="${LIFE_UI[k][1]}">${LIFE_UI[k][0]}</button>`).join('');
      const wxBtns = WX_UI.map((q, i) => `<button class="btn sm${Wx.mode === i ? ' on' : ''}" data-act="m-wx" data-m="${i}" title="${q[1]}">${q[0]}</button>`).join('');
      const szRow = Save.id
        ? `<div class="mrow"><i>💾</i><span>${tr('Копия мира', 'World copy')}</span><b class="msz" title="${tr('Размер сохранения', 'Size of the save')}">${Save.fmt(Save.size(Save.id))}</b><button class="btn sm" data-act="m-exp">📤 ${tr('экспорт', 'export')}</button></div>`
        : '';
      body = `<div class="mrow${adm ? '' : ' lk'}"><i>🕗</i><span>${tr('Время', 'Time')}</span><button class="btn sm" data-act="night" title="${ntTitle}">${this.night ? '🌞' : '🌙'}</button>` +
        `<input type="range" class="mrng mrt" style="--tk:${ticks(TIME_SPEEDS.length)}" data-rng="tk" min="0" max="${TIME_SPEEDS.length - 1}" step="1" value="${tkIdx}"${adm ? '' : ' disabled'}><b data-rv="tk">${this.rngLabel('tk')}</b>${lock}</div>` +
        `<div class="mrow mw${adm ? '' : ' lk'}"><i>🐾</i><span>${tr('Существа', 'Creatures')}</span>${lifeBtns}${lock}</div>` +
        `<div class="mrow mw${adm ? '' : ' lk'}"><i>🌦️</i><span>${tr('Погода', 'Weather')}</span>${wxBtns}${lock}</div>` +
        `<div class="mrow"><i>🌱</i><span>${tr('Сид мира', 'World seed')}</span><b class="seedv">${Save.code(this.w) || this.w.seed >>> 0}</b><button class="btn sm" data-act="m-seed">📋</button></div>` + szRow;
    } else if (T === 'n') body = Net.tabH = Net.tab();
    else if (T === 'c') {
      body = `<div class="mrow"><i>${this.lh ? '🫲' : '🫱'}</i><span>${tr('Рука', 'Hand')}</span>` +
        `<button class="btn sm${this.lh ? ' on' : ''}" data-act="m-hand" data-h="1">${tr('левая', 'left')}</button>` +
        `<button class="btn sm${this.lh ? '' : ' on'}" data-act="m-hand" data-h="0">${tr('правая', 'right')}</button></div>` +
        `<div class="mrow"><i>🛹</i><span>${tr('Толчок', 'Push foot')}</span>` +
        `<button class="btn sm${Side.mine() & 2 ? ' on' : ''}" data-act="m-st" data-h="1">${tr('левой', 'left')}</button>` +
        `<button class="btn sm${Side.mine() & 2 ? '' : ' on'}" data-act="m-st" data-h="0">${tr('правой', 'right')}</button></div>` +
        sl('🖐️', tr('Чувствит.', 'Sensitivity'), 'sens', .4, 2.4, .2, this.sens) + sl('🪽', tr('Полёт', 'Flying'), 'fsp', 0, FLY_SPEEDS.length - 1, 1, fi);
    } else if (T === 'd') {
      const picRow = ic('🌅', tr('Реалистичный свет', 'Realistic light'), 'm-sun', !Sky.classic)
        + (inf ? ic('🌎', tr('Маленькая планета', 'Little planet'), 'm-planet', this.planet) : '') + ic('🌈', 'HDR', 'm-hdr', Hdr.lit())
        + (typeof Wgpu !== 'undefined' ? ic('⚡', 'WebGPU', 'm-wgpu', Wgpu.lit()) : '');
      body = `<div class="mrow"><i>🔊</i><span>${tr('Звуки', 'Sounds')}</span>` +
        `<button class="btn sm${Music.on ? ' on' : ''}" data-act="m-mus">🎵</button>` +
        `<button class="btn sm${Sfx.on ? ' on' : ''}" data-act="m-snd">🔊</button>` +
        `<button class="btn sm${Babble.on ? ' on' : ''}" data-act="m-vox" title="${tr('Голоса жителей', 'Voices of the residents')}">🗣️</button></div>` +
        `<div class="mrow"><i>🖼️</i><span>${tr('Картинка', 'Picture')}</span>${picRow}</div>` +
        sl('✨', tr('Свечение', 'Glow'), 'glow', 0, GLOW.ks.length - 1, 1, Math.max(0, GLOW.ks.indexOf(Glow.k))) +
        // the size of the picture on the left, the frames it leaves on the right: the two ends of the one choice
        `<div class="mrow"><i>🔍</i><b data-rv="res">${this.rngLabel('res')}</b>` +
        `<input type="range" class="mrng mrt" style="--tk:${ticks(Quality.kmax())}" data-rng="res" min="0" max="${Quality.kmax() - 1}" step="1" value="${Quality.k() - 1}">` +
        `<b data-rv="resf">${this.rngLabel('resf')}</b></div>` +
        `<div class="mrow"><span></span><small id="fps"></small></div>`;
    } else if (T === 's') {
      const errCnt = [...Guard.errs.values()].reduce((n, E) => n + E.n, 0);
      const errBtn = Guard.errs.size ? `<button class="btn sm" data-act="m-err" title="${tr('⚠️ Ошибка в игре', '⚠️ Something broke')}">⚠️ ${errCnt}</button>` : '';
      body = `<div class="mrow"><i>🔄</i><span>${tr('Версия', 'Version')}</span>` +
        `<button class="btn sm mver" data-act="m-ver">v${BUILD.n} ${News.icon()}</button>` +
        `<button class="btn sm" data-act="m-new" title="${tr('✨ Что нового', '✨ What’s new')}">✨</button></div>` +
        `<div class="mrow"><i>💥</i><span>${tr('Сбои', 'Crashes')}</span><b class="mcrash">${this.crashAt()}</b>${errBtn}` +
        `<button class="btn sm" data-act="m-log" title="${tr('🧾 Журнал', '🧾 Log')}">🧾</button></div>` +
        `<div class="mrow"><i>🌐</i><span>${tr('Язык', 'Language')}</span>${I18N.select()}</div>` +
        `<div class="mrow"><i>🧠</i><span>${tr('Память', 'Memory')}</span><b class="mram">${this.ramLine()}</b></div>` +
        `<div class="mrow"><small class="mdev">📱 ${esc(this.devLine())}</small></div>`;
    }
    m.innerHTML = `<div class="mtiles" style="--tc:${tl.length % 4 ? 3 : 4};--tcl:${tl.length % 4 ? 3 : 2}">${tl.join('')}</div>` +
      `<div class="mtabs">${tabBtns}</div><div class="mbody">${help}${body}</div>` +
      `<div class="mfoot"><button class="btn" data-act="m-exit">${tr('🏠 Выйти', '🏠 Exit')}</button></div>`;
  },
  toggleMode(m) {
    if (m !== 'look' && Build.mode === m) { this.setMode('look'); toast(tr('👆 Руки свободны', '👆 Hands free'), 1200); }
    else this.setMode(m);
  },
  setMode(m) {
    const B = Build;
    if (Net.ro && m !== 'look') { Net.deny(); m = 'look'; }
    if (Law.ro() && m !== 'look') { Law.deny(); m = 'look'; }
    if (B.ghost && m !== 'place') { const g = B.ghost; B.ghost = null; if (g.moving) this.w.addInst(g.moving); }
    if (typeof HistPanel !== 'undefined') HistPanel.close();
    B.mode = m; B.pick = false; B.reg = null; if (m !== 'look') B.sel = null;
    $$('#tools [data-mode]', this.hud).forEach(b => b.classList.toggle('on', b.dataset.mode === m));
    $('#cross', this.hud).className = m === 'look' ? '' : 'on';
    { const bb = $('#tr [data-act="art-bag"]', this.hud); if (bb) bb.classList.toggle('on', m === 'art'); }
    if (m !== 'art' && Art.view && !Art.view.u) Art.unlook();
    this.refreshSub(); this.refreshActs();
  },
  refreshSub() {
    const B = Build, s = $('#sub', this.hud), m = B.mode;
    $('#tools .sw', this.hud).style.background = B.blk.c;
    if (m === 'add' || m === 'paint') {
      const mu = MAT_UI.find(x => x[0] === B.blk.m) || MAT_UI[0];
      s.innerHTML = `<button class="btn sm" data-act="blk"><span class="sw" style="background:${B.blk.c}"></span>${mu[1]} ${mu[2]}</button>` +
        `<button class="btn sm${B.pick ? ' on' : ''}" data-act="pick">💉</button>` +
        (m === 'paint' ? `<button class="btn sm${B.fill ? ' on' : ''}" data-act="fill">🪣</button>` : '') +
        `<button class="btn sm${B.area ? ' on' : ''}" data-act="area">📐 ${tr('Область', 'Area')}</button>`;
    } else if (m === 'del') {
      s.innerHTML = `<button class="btn sm" data-act="dig-">➖</button><b class="digv">⛏️ ${B.dig}×${B.dig}×${B.dig}</b>` +
        `<button class="btn sm" data-act="dig+">➕</button><button class="btn sm${B.area ? ' on' : ''}" data-act="area">📐 ${tr('Область', 'Area')}</button>`;
    } else if (m === 'boom') {
      s.innerHTML = `<button class="btn sm" data-act="pow-">➖</button><b class="digv">🧨 ${Boom.pow} · ⌀${BOOM.R(Boom.pow) * 2}</b><button class="btn sm" data-act="pow+">➕</button>`;
    } else s.innerHTML = '';
    const hints = {
      look: '', art: Art.hint(),
      add: tr('🧱 Тап — поставить блок', '🧱 Tap to place a block'),
      del: tr('⛏️ Тап — убрать блок', '⛏️ Tap to remove a block'),
      paint: tr('🎨 Тап — перекрасить', '🎨 Tap to repaint'),
      fire: tr('🔥 Тап по дереву в лесу — поджечь, по горящему — потушить', '🔥 Tap a forest tree to set it on fire, a burning one to put it out'),
      place: tr('🎯 Наведи и жми ✅ (тап — закрепить место)', '🎯 Aim and press ✅ (tap to pin the spot)'),
      boom: tr('🧨 Тап: поставить динамит. Через 10 секунд взрыв', '🧨 Tap to set the dynamite. It goes off in 10 seconds'),
    };
    $('#hint', this.hud).textContent = hints[m] !== undefined ? hints[m] : (TOOLS[m] ? TOOLS[m][0] + ' ' + TOOLS[m][1] : '');
    if (typeof BlockPal !== 'undefined' && m !== 'add' && m !== 'paint') BlockPal.close();
  },
  refreshActs() {
    const B = Build, a = $('#acts', this.hud), f = this.fc = this.focus(), p = this.p;
    const up = p && (p.fly || this.ride && this.ride.kind === 'dragon');
    let x = '';
    if (B.mode === 'place' && B.ghost && B.ghost.pin) {
      x = `<div class="pad"><button class="btn" data-act="n-l">⬅️</button><button class="btn" data-act="n-f">⬆️</button>` +
        `<button class="btn" data-act="n-r">➡️</button><button class="btn" data-act="n-d">🔽</button>` +
        `<button class="btn" data-act="n-b">⬇️</button><button class="btn" data-act="n-u">🔼</button></div>`;
    } else if (B.mode === 'look' && B.sel) {
      const S = B.sel.it.meta.size, rs = (B.sel.it.base || B.sel.it).meta.rs;
      x = B.rsAxes(B.sel).map(k => {
        const q = rs['whd'[k]];
        return `<div class="row2 szr"><button class="btn sm${S[k] <= q[0] ? ' off' : ''}" data-act="sz${k}-">➖</button>` +
          `<span>${'↔️↕️↗️'.slice(k * 2, k * 2 + 2)} ${S[k] * 5}</span><button class="btn sm${S[k] >= q[1] ? ' off' : ''}" data-act="sz${k}+">➕</button></div>`;
      }).join('');
    } else if (B.mode !== 'look' && B.area && B.reg) {
      const bx = B.regBox();
      x = `<div class="selname">📐 ${bx[3] - bx[0] + 1}×${bx[5] - bx[2] + 1}×${bx[4] - bx[1] + 1}${B.reg.b ? '' : tr(' · второй угол?', ' · second corner?')}</div>` +
        `<div class="row2"><button class="btn" data-act="r-u">🔼</button><button class="btn" data-act="r-d">🔽</button><button class="btn red" data-act="r-x">❌</button></div>`;
    }
    if (!a._n) {
      a.className = 'col';
      a.innerHTML = '<div class="xr"></div><div class="selname"></div><button class="btn big go" data-k="E"></button><button class="btn big" data-k="␣"></button><div class="row2 low2"></div>';
      a._n = [...a.children]; a._h = [];
    }
    const N = a._n, put = (k, html) => { if (a._h[k] !== html) { a._h[k] = html; N[k].innerHTML = html; } };
    put(0, x); N[0].classList.toggle('hidden', !x); put(1, f.l || ''); N[1].classList.toggle('hidden', !f.l);
    const g = N[2]; put(2, f.e + (f.pet ? '<i class="more"></i>' : '')); g.classList.toggle('off', !(f.a || f.hold || f.pet));
    if (f.hold) { g.dataset.hold = f.hold; delete g.dataset.act; }
    else { g.dataset.act = 'go'; if (g.dataset.hold) { this.keys[g.dataset.hold] = false; g.classList.remove('down'); } delete g.dataset.hold; }
    if (f.pet) g.dataset.long = 'pet'; else delete g.dataset.long;
    const nos = !up && this.ride && this.seat === 0 && this.ride.car && this.ride.car.units && Vcls.get(this.ride.car).nos;
    const hj = !up && !nos && this.hornJump(), j = N[3], jh = up ? 'hold_up' : nos ? 'nitro' : hj ? 'horn' : 'jump';
    if (j.dataset.hold !== jh) {
      if (j.dataset.hold) this.keys[j.dataset.hold] = false;
      j.dataset.hold = jh; j.classList.remove('down', 'off'); j.style.background = ''; j._q = null;
    }
    put(3, up ? '🔼' : nos ? '🔥' : hj ? '📯' : '⤴️');
    const secBtn = up ? '<button class="btn big low" data-hold="hold_down">🔽</button>' : this.ride ? this.carBtns(hj) : this.duckBtn();
    put(4, `<button class="btn big low${p && p.fly ? ' on' : ''}" data-act="fly" data-k="F">🪽</button>${secBtn}`);
    if (this.petOn) { if (f.pet) this.pet(true); else this.pet(false); }
  },
  hornJump() {
    const u = this.ride, c = u && u.car;
    return !!(c && this.seat === 0 && c.net == null && u.kind !== 'dragon' && c.kind !== 'boat' && !c.veh.glide && !c.veh.pax && !(Drive.steed(u) && !c.veh.off));
  },
  carBtns(hj) {
    const u = this.ride, c = u.car;
    const wh = Drive.wheelFree() ? `<button class="btn big low" data-act="wheel">${TOWN_EMO[u.id] || '🚗'}</button>` : '';
    const tl = this.seat === 0 && c.net == null && Till.has(c) ? Till.btn(c) : '';
    const hn = !hj && this.seat === 0 && c.net == null && c.kind !== 'boat' && !c.veh.glide && !c.veh.pax
      ? '<button class="btn big low" data-hold="horn" data-k="H">📯</button>' : '';
    const rd = Radio.can() ? `<button class="btn big low" data-act="radio" data-k="R">📻<i class="rdf">${Radio.mine() >= 0 ? RADIO_ST[Radio.mine()].f.toFixed(1) : '·'}</i></button>` : '';
    return wh + Arm.btn() + tl + hn + Hitch.btn() + Slip.btn() + rd;
  },
  duckBtn() { return `<button class="btn big low${this.p && this.p.duck ? ' on' : ''}" data-act="duck" data-k="C">⤵️</button>`; },
});
