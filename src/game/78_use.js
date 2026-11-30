// ---------- things that answer a tap: curtains, blinds ----------
// A model part with the 'draw' animation (see m.part in build/dsl.mjs) follows inst.use: 0 — the thing as the catalog shows it … 1 — its
// other state (curtains drawn together, blinds pulled up). A tap in the 👆 mode flips inst.on, and the parts glide after it; the state is
// kept in the save. A new thing that opens and closes needs nothing but such parts in its model.
const USE_T = .8;   // seconds from one state to the other
const Use = {
  act: [],
  can(inst) { return !!(inst && inst.it.model && inst.it.model.use); },
  tap(inst) { inst.on = inst.on ? 0 : 1; if (this.act.indexOf(inst) < 0) this.act.push(inst); Sfx.play('swish'); Save.touch(); Net.tint(inst, 3); },
  tick(dt) {
    for (let i = this.act.length - 1; i >= 0; i--) {
      const q = this.act[i], to = q.on || 0, u = q.use || 0, s = dt / USE_T;
      if (Math.abs(to - u) <= s) { q.use = to; this.act.splice(i, 1); } else q.use = u + Math.sign(to - u) * s;
    }
  },
};
