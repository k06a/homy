// ---------- things that answer a tap: curtains, blinds, lamps, light switches ----------
// A model part with the 'draw' animation (see m.part in build/dsl.mjs) follows inst.use: 0 — the thing as the catalog shows it … 1 — its
// other state (curtains drawn together, blinds pulled up). A tap in the 👆 mode flips inst.on, and the parts glide after it; the state is
// kept in the save. A new thing that opens and closes needs nothing but such parts in its model.
// Lamps (an item of the Lighting section with a slot of the glow material) use the same flag: inst.on = 1 is a lamp switched off, its glow
// slots are drawn as a dim plain material and give no light (instColors). A light switch sets every lamp of its room: the room is whatever
// a flood fill just under the ceiling reaches from the switch, so it works in generated houses and in rooms the player has built.
const USE_T = .8;   // seconds from one state to the other
const USE_ROOM = 6000;   // the largest room, cells
const Use = {
  act: [],
  lamp(inst) { const it = inst.it; return it.id !== 'light_switch' && it.meta.cat[0] === 'l' && it.meta.cat !== 'laundry' && it.meta.slots.some(s => s[2] === MAT.glow); },
  can(inst) { return !!(inst && inst.it.model && (inst.it.model.use || this.lamp(inst))); },   // (a caravan or a camper: its camp, 79_camp.js)
  // put the thing into state on (1 — the other state): lamps and switches at once, the rest glide
  set(inst, on) {
    inst.on = on ? 1 : 0;
    if (inst.it.model.use && inst.id !== 'light_switch') { if (this.act.indexOf(inst) < 0) this.act.push(inst); return; }
    inst.use = inst.on; instColors(inst); const w = Walk.w; if (w) { w.markInst(inst); w.ltDirty = true; }
  },
  tap(inst) {
    if (Camp.is(inst)) return Camp.tap(inst);
    if (Slip.is(inst)) return Slip.tap(inst);
    const on = inst.on ? 0 : 1; this.set(inst, on); Save.touch(); Net.tint(inst, 3);
    if (inst.id === 'light_switch') { for (const q of this.room(inst)) if (q !== inst && !q.on !== !on) { this.set(q, on); Net.tint(q, 3); } Sfx.play('click', inst); }
    else Sfx.play(this.lamp(inst) ? 'click' : 'swish', inst);
  },
  // lamps and other switches of the room the switch hangs in
  room(sw) {
    const w = Walk.w, out = [], free = (x, y, z) => !w.get(x, y, z);
    let cy = sw.y, fy = sw.y, x0 = sw.x, z0 = sw.z; if (!free(x0, cy, z0)) return out;
    while (cy - sw.y < 24 && free(x0, cy + 1, z0)) cy++; while (sw.y - fy < 24 && free(x0, fy - 1, z0)) fy--;
    // an opening without a lintel still parts two rooms: a cell on the line of a thin wall (between the end of a wall one cell thick and whatever stands opposite) is not crossed
    const end = (x, z, dx, dz) => { for (let i = 1; i <= 40; i++) if (!free(x + dx * i, cy, z + dz * i)) { const ex = x + dx * i, ez = z + dz * i; return free(ex + dz, cy, ez + dx) && free(ex - dz, cy, ez - dx) ? 2 : 1; } return 0; };
    const gate = (x, z) => { for (let a = 0; a < 2; a++) { const p = end(x, z, 1 - a, a), q = p && end(x, z, a - 1, -a); if (p && q && p + q > 2) return true; } return false; };
    const open = cy - sw.y >= 24, lim = open ? 12 : 90, seen = new Set(), key = (x, z) => (x - x0 + 512) * 1024 + (z - z0 + 512), st = [x0, z0]; seen.add(key(x0, z0));   // no ceiling: just the lamps close by
    while (st.length && seen.size < USE_ROOM) {
      const z = st.pop(), x = st.pop();
      for (let d = 0; d < 4; d++) { const nx = x + (d === 0) - (d === 1), nz = z + (d === 2) - (d === 3), k = key(nx, nz); if (seen.has(k) || Math.abs(nx - x0) > lim || Math.abs(nz - z0) > lim || !free(nx, cy, nz) || gate(nx, nz)) continue; seen.add(k); st.push(nx, nz); }
    }
    for (const q of w.insts) if (q && q.y >= fy - 1 && q.y <= cy + 1 && (q.id === 'light_switch' || this.lamp(q)) && seen.has(key(q.x + (q.d[0] >> 1), q.z + (q.d[2] >> 1)))) out.push(q);
    return out;
  },
  tick(dt) {
    for (let i = this.act.length - 1; i >= 0; i--) {
      const q = this.act[i], to = q.on || 0, u = q.use || 0, s = dt / USE_T;
      if (Math.abs(to - u) <= s) { q.use = to; this.act.splice(i, 1); } else q.use = u + Math.sign(to - u) * s;
    }
  },
};
