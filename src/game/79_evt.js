// ---------- events of the world and calls to the services ----------
// Whoever makes something happen tells the world: Evt.emit({ k: 'fire' | 'crash' | 'hurt' | 'theft' | 'noise' | 'monster', x, y, z, r, t })
// (r — how far it can be noticed, t — the hour of the world clock). Whoever notices it may phone a service: Evt.call('fire' | 'police' | 'ambulance', ev, who).
// The services listen through Evt.on.call (see 79_fire.js). rules: 1 when the characters' own reaction rules are in charge of noticing and calling.
const Evt = {
  on: {}, list: [], rules: 0,
  emit(ev) { if (ev.t == null) ev.t = Life.T; this.list.push(ev); if (this.list.length > 16) this.list.shift(); if (this.on.emit) this.on.emit(ev); return ev; },
  call(service, ev, who) { return this.on.call ? this.on.call(service, ev, who) : false; },
};
