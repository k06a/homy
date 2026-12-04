// ---------- the mouse on a computer: pointer lock ----------
// A click on the world captures the pointer: from then on the mouse turns the head like in any first person game, the left button
// is the action of the tool in hand at the crosshair, the right button is its opposite, the wheel changes the tool (or the distance
// of the third person camera). Esc gives the pointer back; so does anything that needs it: the ☰ menu, the catalog, a card,
// a selected piece of furniture with its buttons. Touch screens and VR never get here: only a real mouse asks for the lock.
const Mouse = {
  on: false, el: null, skip: 0, hold: 0, pend: false, ask: 0, offT: 0, told: false, wa: 0, wt: 0,
  desk: typeof matchMedia !== 'undefined' && matchMedia('(hover:hover) and (pointer:fine)').matches,   // a computer: a mouse or a trackpad is the main pointer
  can() { return !!(this.el && this.el.requestPointerLock) && !VR.mode; },
  // something on the screen needs the pointer: the lock is not taken, and a lock that is on is given back
  free() {
    const B = Build, vis = e => !!e && !e.classList.contains('hidden');
    return Game.state !== 'walk' || !!VR.mode || vis($('#menu', Walk.hud)) || typeof BigMap !== 'undefined' && BigMap.on || typeof Catalog !== 'undefined' && Catalog.isOpen() || typeof BlockPal !== 'undefined' && vis(BlockPal.root) ||
      vis(Who.el) || vis(News.root) || Finds.isOpen() || ArtUI.isOpen() || !!Jam.on || !!B.sel || !!(B.reg && B.reg.b) || Walk.petOn;
  },
  // raw movement (no acceleration of the system) where the browser has it, the usual lock elsewhere
  lock() {
    const e = this.el; if (!e || this.on || this.pend && now() - this.ask < 1000) return;
    this.ask = now(); this.pend = true;
    const fail = () => { this.pend = false; };
    const plain = () => { try { const r = e.requestPointerLock(); if (r && r.then) r.then(() => this.sync(), fail); } catch (x) { fail(); } };
    try { const r = e.requestPointerLock({ unadjustedMovement: true }); if (r && r.then) r.then(() => this.sync(), x => { if (x && x.name === 'NotSupportedError') plain(); else fail(); }); } catch (x) { plain(); }
  },
  unlock() { if (document.pointerLockElement) document.exitPointerLock(); },
  // a held left button repeats the action of a block tool after a short pause (the repeat itself is in Walk.update)
  tick() { if (this.on && this.free()) this.unlock(); if (this.hold && now() - this.hold > 300) Walk.keys.act = true; },
  sync() {
    const on = document.pointerLockElement === this.el; this.pend = false; if (on === this.on) return;
    this.on = on; this.skip = 1; this.hold = 0; Walk.keys.act = false; if (!on) this.offT = now();
    if (Walk.hud) Walk.hud.classList.toggle('lock', on);
    if (on && !this.told) { this.told = true; store.set('ml', 1); toast(tr('🖱️ Мышь захвачена · Esc — отпустить', '🖱️ Mouse captured · Esc to release'), 3500); }
  },
  init(look) {
    this.el = look;
    document.addEventListener('pointerlockchange', () => this.sync());
    document.addEventListener('pointerlockerror', () => { this.pend = false; });
    document.addEventListener('mousemove', e => {
      if (!this.on || Game.state !== 'walk') return;
      if (this.skip > 0) { this.skip--; return; }   // the first event after the lock may carry the jump of the pointer to the centre
      const k = .002 * Walk.sens * (Walk.fov / 84) / Art.zoom, p = Walk.p;
      p.yaw -= clamp(e.movementX || 0, -400, 400) * k; p.pitch = clamp(p.pitch - clamp(e.movementY || 0, -400, 400) * k, -1.5, 1.5);
    });
    document.addEventListener('mousedown', e => { if (this.on && Game.state === 'walk') { e.preventDefault(); this.btn(e.button); } });
    document.addEventListener('mouseup', e => { if (e.button === 0) { this.hold = 0; Walk.keys.act = false; } });
    addEventListener('blur', () => { this.hold = 0; });
  },
  // a button pressed while the pointer is captured: 0 left, 1 middle, 2 right; everything happens at the crosshair
  btn(b) {
    const W = Walk, B = Build, m = B.mode, at = crt => W.pick(innerWidth / 2, innerHeight / 2, crt);
    if (b === 0) {
      if (m === 'place') return W.act('ok');
      B.tap(at(true));
      if ((m === 'add' || m === 'del' || m === 'paint') && B.mode === m && !B.area && !B.pick) this.hold = now();
      return;
    }
    if (m === 'place') { if (b === 2) W.act('esc'); return; }
    if (m === 'look') { if (b === 2) W.act('go'); return; }   // free hands: sit down, get into a vehicle (the same as G)
    if (B.area || B.pick || TOOLS[m]) return;
    if (b === 1 || m === 'paint') { B.pick = true; try { B.tap(at(false)); } finally { B.pick = false; } W.refreshSub(); return; }   // take the block under the crosshair as the sample
    const d = B.dig; B.mode = m === 'add' ? 'del' : 'add'; B.dig = 1;   // building: the right button takes one block away; digging: it puts one back
    try { B.tap(at(false)); } finally { B.mode = m; B.dig = d; }
  },
  // the wheel while captured: third person moves the camera closer or further, placing turns the item, otherwise the next or the previous tool.
  // A wheel click steps at once; a stream of small deltas (a trackpad, a smooth wheel) steps once per stretch of scrolling
  wheel(e) {
    const W = Walk, B = Build, dy = e.deltaMode === 1 ? e.deltaY * 33 : e.deltaY; if (!dy) return;
    if (W.tpOn() && B.mode !== 'place') { W.setZoom(Math.max(.07, W.zm + dy * .0006), true); return; }
    const t = now(), fresh = t - this.wt > 120; this.wt = t; if (fresh) this.wa = 0; this.wa += dy;
    if (!fresh && Math.abs(this.wa) < (Math.abs(dy) < 40 ? 250 : 90)) return;
    const s = Math.sign(this.wa) || 1; this.wa = 0;
    if (B.mode === 'place') return W.act('rot');
    const o = [...W.hud.querySelectorAll('#tools [data-mode]')].filter(x => x.offsetParent).map(x => x.dataset.mode), i = o.indexOf(B.mode);
    if (o.length) { W.setMode(o[((i < 0 ? 0 : i + s) + o.length) % o.length]); Sfx.play('ui'); }
  },
};
