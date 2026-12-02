// ---------- earthquakes: the ground shakes, a fault opens, the builders mend what it broke ----------
// A generator of the seed and the world clock like the weather: the land is cut into regions of QUAKE.reg cells, the clock into slots of
// QUAKE.slot hours, and a region may have one quake in a slot (of(): when, where, how strong, which way the fault runs, how long). So
// every device feels the same quake at the same moment, and nothing is saved but what it broke.
//   Felt: the camera shakes with the strength at the eye (magnitude less the distance), the ground rumbles, a card says how strong it was,
//   and the residents outdoors react as to any event (Evt 'quake': they run into the open or stand and stare).
//   Broken (magnitude ≥ QUAKE.break, only where the player is, only once, never on the player's own lot, by the host when playing
//   together): along the fault a jagged crack opens in the ground (the soil falls in as dust), and walls, fences and trunks standing on it
//   are cut through, so whatever hangs over the cut falls the way a crash makes things fall (Crash.smash: rubble, collapse, one command
//   that undo takes back). Roads and the houses of the world are then mended by the repair crews (79_fix.js) like after any crash.
const QUAKE = { slot: 6, p: .07, reg: 2048, felt: 2600, break: 4, near: 420, hr: 77 };
const Quake = {
  w: null, done: new Set(), cur: null, amp: 0, ox: 0, oy: 0, oz: 0, said: '', rT: 0, list: [],
  reset(w) { this.w = w; this.done = new Set(); this.cur = null; this.amp = this.ox = this.oy = this.oz = 0; this.said = ''; },
  // the quake of region (rx, rz) in slot n of the world clock, or null. t — the hour it starts, dur — seconds it lasts, M — magnitude,
  // a — the direction of the fault, L — its length in cells
  of(rx, rz, n) {
    const s = this.w.T.s, H = k => hash2(rx * 131 + n, rz * 71 - n, s + 990 + k); if (H(0) > QUAKE.p) return null;
    const M = 2.6 + 3.6 * H(3) * H(3), G = QUAKE.reg;
    return { id: rx + ':' + rz + ':' + n, t: (n + .05 + .9 * H(1)) * QUAKE.slot, x: Math.floor((rx + .1 + .8 * H(2)) * G), z: Math.floor((rz + .1 + .8 * H(6)) * G), M, dur: 7 + 4 * M * H(4), a: H(5) * Math.PI, L: Math.round(30 + 40 * (M - 2.6)), sd: Math.floor(H(7) * 1e6) };
  },
  // the quakes going on at world time T (hours) whose strength reaches (x, z)
  around(x, z, T) {
    const G = QUAKE.reg, S = QUAKE.slot, n0 = Math.floor(T / S), out = [];
    for (let rz = Math.floor(z / G) - 1; rz <= Math.floor(z / G) + 1; rz++) for (let rx = Math.floor(x / G) - 1; rx <= Math.floor(x / G) + 1; rx++)
      for (let n = n0 - 1; n <= n0; n++) { const q = this.of(rx, rz, n); if (q && T >= q.t && T < q.t + q.dur / QUAKE.hr && this.felt(q, x, z) > 0) out.push(q); }
    return out;
  },
  // how strongly a quake shakes the ground at (x, z): 0 … 1
  felt(q, x, z) { const d = Math.hypot(q.x - x, q.z - z); return clamp((q.M - 2.4) / 3.8, 0, 1) * clamp(1 - d / (QUAKE.felt * (q.M - 2) / 4), 0, 1); },
  // the fault: a jagged line through the epicentre, a point every cell
  line(q) {
    const out = [], ca = Math.cos(q.a), sa = Math.sin(q.a), L = q.L; let px = null, pz = null;
    const add = (x, z) => { if (px !== null && x === px && z === pz) return; if (px !== null) { const n = Math.max(Math.abs(x - px), Math.abs(z - pz)); for (let k = 1; k < n; k++) out.push([Math.round(px + (x - px) * k / n), Math.round(pz + (z - pz) * k / n)]); } out.push([x, z]); px = x; pz = z; };   // no gaps
    for (let i = -L / 2; i <= L / 2; i++) { const o = (vnoise(i / 9, q.sd % 977, q.sd) - .5) * 9 + (hash2(i, q.sd, 3) - .5) * 1.6; add(Math.floor(q.x + ca * i - sa * o), Math.floor(q.z + sa * i + ca * o)); }
    return out;
  },
  // the cells the fault breaks: the soil of the crack (as dust) and whatever stands on it up to 8 cells (as rubble)
  cells(q, w) {
    const T = w.T, soil = [], solid = [], seen = new Set(), dd = 2 + Math.floor(q.M - 3.5), ww = q.M > 5 ? 1 : 0, wl0 = WL, tq = T.q; T.q = 0;
    for (const [px, pz] of this.line(q)) for (let e = -ww; e <= ww; e++) {
      const x = px + (Math.abs(Math.sin(q.a)) > .7 ? e : 0), z = pz + (Math.abs(Math.sin(q.a)) > .7 ? 0 : e), k = x + ',' + z; if (seen.has(k)) continue; seen.add(k);
      if (x >= -4 && x < T.lx + 4 && z >= -4 && z < T.lz + 4) continue;   // never the player's own lot (Law.own)
      const col = w.cols.get(ckey(x >> 4, z >> 4)); if (!col || !col.ready) continue;
      const g = Math.floor(T.at(x, z)); if (g < WL) continue;   // under water nothing shows
      for (let y = g - dd; y < g; y++) { const id = w.get(x, y, z); if (id && w.transp[id] !== 2) soil.push(x, y, z, id); }
      for (let y = g; y < g + 8; y++) { const id = w.get(x, y, z); if (id && w.transp[id] !== 2) solid.push(x, y, z, id); }
    }
    T.q = tq; WL = wl0; return { soil, solid };
  },
  // the fault opens: one command for all of it, the builders come for the roads and houses (Crash.smash → Fix.rec)
  open(q) {
    const w = Walk.w, c = this.cells(q, w), src = { x: q.x, y: Math.floor(w.T.at(q.x, q.z)), z: q.z, units: [], shake: 0 };
    Crash.cur = null; Crash.t = 0;   // a command of its own, not joined to a crash of a moment ago
    if (c.soil.length) Crash.smash(src, c.soil, q.x, q.z, q.a, 0, 0, false, 0, true);
    if (c.solid.length) Crash.smash(src, c.solid, q.x, q.z, q.a, 0, 2, false, 0, false);
    return c.soil.length / 4 + c.solid.length / 4;
  },
  update(dt, p, w) {
    if (!w || !w.inf) { this.amp = 0; return; }
    const T = Life.T, qs = this.around(p.x, p.z, T); let best = null, I = 0;
    for (const q of qs) { const f = this.felt(q, p.x, p.z), u = (T - q.t) * QUAKE.hr / q.dur, env = Math.min(1, u * 8) * (1 - u) ** .7, v = f * env; if (v > I) { I = v; best = q; } }
    this.cur = best; this.amp += (I - this.amp) * Math.min(1, dt * 8);
    const a = this.amp, t = Night.clock();
    if (a > .01 && !VR.two) { this.ox = a * .45 * (Math.sin(t * 31) + .6 * Math.sin(t * 53 + 1)); this.oz = a * .45 * (Math.sin(t * 37 + 2) + .6 * Math.sin(t * 47)); this.oy = a * .3 * Math.sin(t * 43 + .5); }
    else this.ox = this.oy = this.oz = 0;
    if (!best) return;
    if ((this.rT -= dt) <= 0) { this.rT = .9; if (a > .05) Sfx.thunder(.08 + .3 * a); }   // the rumble of the ground
    if (this.said !== best.id) { this.said = best.id; toast(tr('🌍 Землетрясение, магнитуда {0}', '🌍 An earthquake, magnitude {0}', best.M.toFixed(1)), 4000); Evt.emit({ k: 'quake', x: best.x, z: best.z, life: best.dur }); }
    // the fault opens once, where the player is to see it, at the strongest moment
    if (best.M >= QUAKE.break && !this.done.has(best.id) && (T - best.t) * QUAKE.hr > best.dur * .2 && Math.hypot(best.x - p.x, best.z - p.z) < QUAKE.near && Net.role !== 'guest' && !Net.ro) {
      this.done.add(best.id); this.open(best);
    }
  },
};
