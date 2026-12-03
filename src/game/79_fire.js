// ---------- fire: a forest can be set on fire, burns within limits, is put out by the fire brigade and grows back (batch 34) ----------
// A fire is one small record: the tree where it started (a cell of the 30-cell tree grid), its age in seconds and the age at which it is out.
// Everything else follows from it: a tree d grid cells away catches fire at age d × step (± a hash), burns for `burn` seconds and stands charred
// until the whole record expires at age `grow`; then the generator draws the forest as before. Nothing is simulated per cell and nothing is stored
// per tree: Land.gen asks Fire.of(gx, gz) while it draws a tree, and the few columns of a tree are rebuilt only when its state flips.
// A call of the brigade is a part of the same record (when they arrive and where from), so the whole incident survives a reload (Ent store).
const FIRE = { G: 30, R: 2.5, step: 12, burn: 50, grow: 600, see: 300, drive: 70, work: 16 };   // seconds and cells; drive — cells per second
const Fire = {
  w: null, list: [], q: new Set(), units: [], tick: 0,
  reset(w) { this.w = w; this.list = []; this.q = new Set(); this.units = []; },
  ids(L) { return L._fire || (L._fire = { char: L.bid(MAT.plain, '#2a2420'), flame: L.bid(MAT.flame, '#ff8a2a'), ember: L.bid(MAT.glow, '#ff5a1e') }); },
  // the trees a fire can reach, each with the age at which it catches fire (ti) and the age at which the brigade gets to it (to)
  trees(f) {
    if (f.tr) return f.tr; const G = FIRE.G, R = Math.ceil(FIRE.R), out = [];
    for (const t of this.w.T.smalls((f.gx - R) * G, (f.gz - R) * G, (f.gx + R + 1) * G - 1, (f.gz + R + 1) * G - 1, [])) {
      const gx = Math.floor(t.x / G), gz = Math.floor(t.z / G), d = Math.hypot(gx - f.gx, gz - f.gz);
      if (d <= FIRE.R) out.push({ x: t.x, z: t.z, y: t.y, H: t.H, gx, gz, ti: d * FIRE.step * (.7 + .6 * hash2(gx, gz, f.sd)), h: hash2(gx, gz, f.sd + 5), s: -1 });
    }
    return f.tr = out;
  },
  // 0 — alive, 1 — burning, 2 — charred. The brigade stops the spread when it arrives (cA) and puts the trees out one by one until the fire is out (o)
  state(f, t) { const end = f.cA ? Math.min(f.o, f.cA + (f.o - f.cA) * (.15 + .85 * t.h)) : f.o; return f.a < t.ti || t.ti >= (f.cA || f.o) ? 0 : f.a < Math.min(end, t.ti + FIRE.burn) ? 1 : 2; },
  of(gx, gz) { let s = 0; for (const f of this.list) if (Math.abs(gx - f.gx) < 3 && Math.abs(gz - f.gz) < 3) for (const t of this.trees(f)) if (t.gx === gx && t.gz === gz) s = Math.max(s, this.state(f, t)); return s; },
  // Land.gen hook: a burning or a charred tree instead of the living one
  draw(L, t, s, X0, Z0, X1, Z1, put) {
    const B = this.ids(L), H = Math.max(5, Math.round(t.H * .8)), tw = t.H > 24 ? 2 : 1, P = (x, y, z, id, soft) => { if (x >= X0 && x <= X1 && z >= Z0 && z <= Z1) put(x, y, z, id, soft); };
    for (let y = 0; y < H; y++) for (let i = 0; i < tw; i++) for (let k = 0; k < tw; k++) P(t.x + i, t.y + y, t.z + k, B.char);
    if (t.H > 9) for (let i = 0; i < 4; i++) { const a = hash2(i, 7, t.seed) * TAU, y = t.y + Math.round(H * (.4 + .15 * i)); for (let j = 1; j <= 2 + (i & 1); j++) P(t.x + Math.round(Math.cos(a) * j), y + (j >> 1), t.z + Math.round(Math.sin(a) * j), B.char); }   // bare stubs of the branches
    if (s !== 1) return;
    const r = Math.max(3, t.H * .24), cy = t.y + H * .8, ry = Math.max(3, t.H * .3);
    for (let y = Math.floor(cy - ry); y <= cy + ry; y++) for (let z = Math.max(Z0, Math.floor(t.z - r)); z <= Math.min(Z1, Math.ceil(t.z + r)); z++) for (let x = Math.max(X0, Math.floor(t.x - r)); x <= Math.min(X1, Math.ceil(t.x + r)); x++) {
      const ex = (x + .5 - t.x) / r, ey = (y - cy) / ry, ez = (z + .5 - t.z) / r, d2 = ex * ex + ey * ey + ez * ez, h = hash2(x + y * 31, z, t.seed); if (d2 < 1 && h < .34 - d2 * .12) put(x, y, z, h < .05 ? B.ember : B.flame, true);
    }
    for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + t.seed, x = t.x + Math.round(Math.cos(a) * 2), z = t.z + Math.round(Math.sin(a) * 2); for (let y = 0; y < 1 + (i & 1) * 2; y++) P(x, t.y + y, z, B.flame, true); }   // the grass around the trunk
  },
  mark(t) { const r = Math.max(5, t.H * .3) + 2; for (let cz = Math.floor(t.z - r) >> 4; cz <= Math.floor(t.z + r) >> 4; cz++) for (let cx = Math.floor(t.x - r) >> 4; cx <= Math.floor(t.x + r) >> 4; cx++) this.q.add(ckey(cx, cz)); },
  near(x, z, r) { for (const f of this.list) if (f.live && Math.hypot(f.x - x, f.z - z) < r) return f; return null; },
  // does a fire (burning or charred, until the forest has grown back) draw trees into the box [x0, x1) × [z0, z1): its trees stand within R
  // cells of the grid around it, their crowns reach less than a cell further
  over(x0, z0, x1, z1) { const G = FIRE.G, R = Math.ceil(FIRE.R) + 1; for (const f of this.list) if ((f.gx - R) * G < x1 && (f.gx + R + 1) * G > x0 && (f.gz - R) * G < z1 && (f.gz + R + 1) * G > z0) return true; return false; },
  // water on the fires around a spot: how many it put out
  douse(x, z) { const gx = Math.floor(x / FIRE.G), gz = Math.floor(z / FIRE.G); let n = 0; for (const f of this.list) if (f.live && !f.cA && Math.abs(gx - f.gx) < 3 && Math.abs(gz - f.gz) < 3) { f.o = Math.min(f.o, f.a); f.cA = 0; n++; } return n; },
  // the water cannon reached (x, z): the fire of a burning tree within a few cells goes out (how many fires it put out)
  wet(x, z) {
    let n = 0; for (const f of this.list) if (f.live && Math.abs(Math.floor(x / FIRE.G) - f.gx) < 4 && Math.abs(Math.floor(z / FIRE.G) - f.gz) < 4 && this.trees(f).some(t => t.s === 1 && Math.hypot(t.x - x, t.z - z) < Math.max(3, t.H * .24) + 5)) { f.o = Math.min(f.o, f.a); if (f.a < f.cA) f.cA = 0; n++; }   // the brigade on the spot stays to see it out; one still on its way is not needed
    return n;
  },
  // the lighter: a tap on a tree sets it on fire, a tap on a burning one stamps the fire out
  // q: a quiet try within q cells (the flamethrower sweeps over things all the time: no messages, and it never stamps a fire out)
  tap(hit, q) {
    const w = this.w; if (!hit || !w || !w.inf || hit.x == null) return;
    let best = null, bd = q || 16; for (const t of w.T.smalls(hit.x - 16, hit.z - 16, hit.x + 16, hit.z + 16, [])) { const d = Math.hypot(t.x - hit.x, t.z - hit.z); if (d < bd) { bd = d; best = t; } }
    if (!best) return q ? 0 : toast(tr('🔥 Здесь нечему гореть: подойдите к дереву в лесу', '🔥 Nothing to burn here: walk up to a tree in the forest'), 2200);
    const gx = Math.floor(best.x / FIRE.G), gz = Math.floor(best.z / FIRE.G), s = this.of(gx, gz);
    if (s === 1 && q) return;
    if (s === 1) { for (const f of this.list) if (f.live && Math.abs(gx - f.gx) < 3 && Math.abs(gz - f.gz) < 3) { f.o = Math.min(f.o, f.a); f.cA = 0; } Sfx.play('break', best); return toast(tr('💧 Вы затоптали огонь', '💧 You stamped the fire out'), 2200); }
    if (s === 2) return q ? 0 : toast(tr('🌱 Здесь уже всё сгорело. Лес отрастёт сам', '🌱 It has all burnt here already. The forest will grow back'), 2200);
    const f = { gx, gz, a: 0, o: 1e5, sd: (hash2(gx, gz, w.seed | 0) * 1e6) | 0, x: best.x, y: best.y, z: best.z, c0: 0, cA: 0, fx: 0, fz: 0, live: 1, seen: 0, who: '' };
    this.list.push(f); Sfx.play('break', f); f.ev = Evt.emit({ k: 'fire', x: f.x, y: f.y, z: f.z, r: FIRE.see, f }); Law.arson(f, hit);   // whoever sees it phones the police too
    if (!q) toast(tr('🔥 Дерево загорелось. Огонь перекинется на соседние, пока его не потушат', '🔥 The tree is on fire. It will spread to the next ones until somebody puts it out'), 3200);
  },
  // a service was called (Evt.on.call): the nearest town sends its brigade; when it arrives and when the fire is out is known at once
  call(service, ev, who) {
    if (service !== 'fire') return false; const f = ev && ev.f || this.near(ev.x, ev.z, 200), w = this.w; if (!f || !f.live || f.cA) return !!(f && f.cA);
    let best = null, bd = 1e9; const cx = Math.floor(f.x / ST_G), cz = Math.floor(f.z / ST_G);
    for (let gz = cz - 1; gz <= cz + 1; gz++) for (let gx = cx - 1; gx <= cx + 1; gx++) { const s = Settle.cell(w.T, gx, gz).s; if (!s) continue; const d = Math.hypot(s.x - f.x, s.z - f.z) * (s.kind ? 1 : 1.5); if (d < bd) { bd = d; best = s; } }
    if (!best) { toast(tr('📞 Пожарных поблизости нет: огонь догорит сам', '📞 No fire brigade around: the fire will burn out by itself'), 2600); return false; }
    const st = best.plan && best.plan.shops.find(q => q.kind === 'fire'), fx = st ? st.x : best.x, fz = st ? st.z : best.z, drive = clamp(Math.hypot(fx - f.x, fz - f.z) / FIRE.drive, 8, 40);
    f.c0 = f.a; f.cA = f.a + 3 + drive; f.fx = fx; f.fz = fz; f.o = Math.min(f.o, f.cA + FIRE.work); f.from = best.name; f.who = who && who.name || f.who || '';
    toast('📞 ' + (f.who ? f.who + ': ' : '') + tr('«Пожар! Вызываю пожарных». 🚒 Расчёт из {0} будет через {1} с', '“Fire! Calling the fire brigade”. 🚒 The crew from {0} arrives in {1} s', best.name, Math.round(f.cA - f.a)), 4200);
    return true;
  },
  // the call of this fire in the shape the vehicles understand (Town.dispatch): ages turned into the hours of the world clock
  callOf(f) { const k = 1 / HOUR_S, T = Life.T; return { id: 'fire' + f.gx + '_' + f.gz, kind: 'fire', from: { x: f.fx, z: f.fz }, to: { x: f.x, z: f.z }, curb: this.park(f), t0: T + (f.c0 - f.a) * k, tArrive: T + (f.cA - f.a) * k, tDone: T + (f.o - f.a) * k, tBack: T + (f.o + 6 - f.a) * k }; },
  park(f) { const d = Math.hypot(f.fx - f.x, f.fz - f.z) || 1; return { x: f.x + (f.fx - f.x) / d * 34, z: f.z + (f.fz - f.z) / d * 34, ux: (f.fx - f.x) / d, uz: (f.fz - f.z) / d }; },
  update(dt, p, w) {
    if (!this.list.length) { this.units.length = 0; return; } this.w = w;
    for (const f of this.list) f.a += dt;
    if ((this.tick -= dt) <= 0) {
      this.tick = .4;
      for (let i = this.list.length - 1; i >= 0; i--) {
        const f = this.list[i], was = f.live, old = f.a >= FIRE.grow; let live = 0;
        if (old) this.list.splice(i, 1);   // the forest has grown back
        for (const t of this.trees(f)) { const s = old ? 0 : this.state(f, t); if (s !== t.s) { if (t.s > 0 || s) this.mark(t); t.s = s; } if (s === 1) live++; }
        f.live = live;
        if (was && !live && !old && f.a > 1) toast(f.cA && f.a >= f.cA ? tr('✅ Пожар потушен. Обгоревшие деревья отрастут через несколько дней', '✅ The fire is out. The burnt trees will grow back in a few days') : tr('🌫️ Огонь погас. Обгоревшие деревья отрастут через несколько дней', '🌫️ The fire has died down. The burnt trees will grow back in a few days'), 3200);
        // a stand-in for the characters' own rules: somebody who is near and sees the fire phones the brigade a few seconds later
        if (live && !f.cA && !Evt.rules) {
          if (!f.seen) { for (const list of [Town.ppl, Folk.list]) for (const c of list) if (!c.hide && Math.hypot(c.x - f.x, c.z - f.z) < FIRE.see) { f.seen = f.a + 3 + 4 * hash2(f.gx, f.gz, 9); f.who = c.name || ''; break; } }
          else if (f.a >= f.seen) { f.seen = 1e9; Evt.call('fire', f.ev || { k: 'fire', x: f.x, y: f.y, z: f.z, f }, { name: f.who }); }
        }
      }
    }
    let n = 0; for (const k of this.q) { this.q.delete(k); if (w.regen(Math.floor(k / 65536) - 32768, k % 65536 - 32768) && ++n >= 1) break; }   // at most one changed column a frame (about 3 ms)
    this.scene(p, w, dt);
  },
  // the brigade on the spot. The engine belongs to the vehicles (Town.dispatch takes the call over); until then a red van stands in for it
  scene(p, w, dt) {
    const U = this.units; U.length = 0;
    for (const f of this.list) {
      if (!f.cA || f.a > f.o + 14) { f.eng = null; continue; }
      const pk = this.park(f), back = f.a > f.o + 5, s = back ? (f.a - f.o - 5) * FIRE.drive : Math.max(0, (f.cA - f.a) * FIRE.drive); if (s > 520 || Math.hypot(pk.x - p.x, pk.z - p.z) > 700) continue;
      const gy = (x, z) => { const h = Math.floor(w.T.at(x, z)), g = Ground.at(x, z, h); return g == null ? h : g; };
      if (!f.sent && Town.dispatch) f.sent = Town.dispatch(this.callOf(f)) ? 2 : 1;
      if (f.sent !== 2) {
        const it = Town.it('car_fire') || Town.it('car_van'); if (!it) continue;
        if (!f.eng) { const sl = defSlots(it); sl[0][0] = '#c8281e'; f.eng = Town.make(it, sl, 0, 0, 0, 0); }
        const e = f.eng; e.x = pk.x + pk.ux * s; e.z = pk.z + pk.uz * s; e.y = gy(e.x, e.z); e.yaw = Math.atan2(pk.ux, pk.uz) + (back ? 0 : Math.PI); e.gait = s ? 1 : 0; U.push(e);
      }
      if (!f.crew) { f.crew = []; const it = Town.it('npc_short'); for (let i = 0; it && i < 2; i++) { const sl = defSlots(it); sl[2][0] = '#d8a020'; sl[3][0] = '#2a2a30'; const c = Town.make(it, sl, 0, 0, 0, 0); c.inst.hip = it.hip || 14; c.inst.legs = 0; c.inst.arms = 1; f.crew.push(c); } }
      // The crew gets out at the doors of the cab when the engine has arrived, walks through the forest to the two sides of the fire and
      // back to the engine when the fire is out. Nav finds the way between the trunks; what cannot be walked round (a ledge, a root,
      // a fallen trunk) is climbed or jumped
      const en0 = f.sent === 2 ? Town.calls.get('fire' + f.gx + '_' + f.gz) : null;   // the engine drives as any vehicle (Pilot): the crew gets out once it is really there
      if (f.a >= f.cA + 1 && f.a < f.o + 5 && (!en0 || en0.cAt)) f.crew.forEach((c, i) => {
        const en = f.sent === 2 ? Town.calls.get('fire' + f.gx + '_' + f.gz) : f.eng, es = en && en.it && en.it.model.size, hl = en && en.len ? en.len / 2 : es ? es[2] / 8 : 8, hw = en && en.wid ? en.wid / 2 : es ? es[0] / 8 : 4;
        const sd = i ? 1 : -1, home = f.a >= f.o + 1, want = home ? 2 : 1, ex = pk.x - pk.ux * hl * .3 + pk.uz * (hw + 2.5) * sd, ez = pk.z - pk.uz * hl * .3 - pk.ux * (hw + 2.5) * sd;
        if (c.on !== f) {   // where to stand: at the side of the fire, and not under a tree that burns or may catch fire
          let x = pk.x - pk.ux * 28 + pk.uz * 11 * sd, z = pk.z - pk.uz * 28 - pk.ux * 11 * sd;
          for (const t of this.trees(f)) { const d = Math.hypot(x - t.x, z - t.z) || 1, r = Math.max(3, t.H * .24) + 4; if (d < r) { x += (x - t.x) / d * (r - d); z += (z - t.z) / d * (r - d); } }
          c.fx = x; c.fz = z;
        }
        const tx = home ? ex : c.fx, tz = home ? ez : c.fz;
        if (c.on !== f) { c.on = f; const late = !home && f.a > f.cA + 8; c.x = late ? tx : ex; c.z = late ? tz : ez; c.y = Spawn.life(null, c.x, c.z, { body: 0, far: 1 }); c.yaw = Math.atan2(f.x - c.x, f.z - c.z); c.nv = null; c.blk = 0; c.at = late ? 1 : 0; c.gait = 0; }
        const dx = tx - c.x, dz = tz - c.z, d = Math.hypot(dx, dz);
        if (c.at !== want && d < .5) c.at = want;
        if (c.at !== want && dt > 0) {
          const k = Math.min(d, 7 * dt), ld = Town.loaded(c.x, c.z); let r = 1;
          if (ld) r = Nav.go(c, tx, tz, k, Nav.MAN); else { c.x += dx / d * k; c.z += dz / d * k; c.nx = dx / d; c.nz = dz / d; }   // (not loaded in detail: straight)
          if (r < 0) { if (d < 6) c.at = want; else if ((c.blk += dt) > 3) c.at = want; } else if (r > 0) c.blk = 0;   // the very spot is taken by a trunk, or no way there at all: as near as it gets
          if (c.nx != null) c.yaw = _turn(c.yaw, Math.atan2(c.nx, c.nz), dt * 8);
          const g = ld ? Ground.at(c.x, c.z, c.y) : null; if (g != null) Nav.lift(c, g, dt); else c.y = gy(c.x, c.z);
          c.gait += ((r > 0 ? 1 : 0) - c.gait) * Math.min(1, dt * 9); c.inst.arms = 0;
        } else if (c.at === want) { if (home) return; c.gait += (0 - c.gait) * Math.min(1, dt * 9); c.inst.arms = 1; c.jy = 0; c.yaw = _turn(c.yaw, Math.atan2(f.x - c.x, f.z - c.z), dt * 6); }   // (back at the engine: inside)
        U.push(c); if (c.at !== 2) Nav.mind(c, Nav.MAN, 0);
      });
      if (!f.told && f.a >= f.cA) { f.told = 1; toast(tr('🚒 Пожарные на месте: огонь дальше не пойдёт', '🚒 The fire brigade is here: the fire will not spread any further'), 2800); Sfx.play('ui'); }
    }
  },
};
Evt.on.call = (service, ev, who) => Fire.call(service, ev, who);
// only what cannot be recomputed is stored: where and how long ago it started, when it is out, and the call
Ent.reg('fire', { v: 1, q: { a: 10, o: 10, c0: 10, cA: 10 },
  save: () => Fire.list.map(f => ({ gx: f.gx, gz: f.gz, a: f.a, o: f.o, sd: f.sd, x: f.x, y: f.y, z: f.z, c0: f.c0, cA: f.cA, fx: f.fx, fz: f.fz })),
  load(rows) { Fire.list = rows.map(r => Object.assign({ live: 1, seen: 0, who: '', told: r.cA && r.a >= r.cA ? 1 : 0 }, r)); },
});

// ---------- tools in the player's hands (TOOLS in 70_walk.js; they are taken from the catalog, section 🧰) ----------
// A tool is a mode of Build like the pickaxe: the green button uses it at the crosshair, holding the button repeats.
const Tool = {
  use(k, hit) {
    if (k === 'fire') return Fire.tap(hit);
    if (k === 'boom') return Boom.put(hit);
    if (k === 'flame' || k === 'water') return Jet.press(k);   // the jet itself and what it does: 79_jet.js
  },
};
