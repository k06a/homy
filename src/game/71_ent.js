// ---------- the living world between sessions: one small store for everything that moves ----------
// The world itself is never stored: it follows from the seed. What is stored is only the difference from the seed: where everybody is and what
// they are doing right now. Every system that owns such state (animals, neighbours, vehicles, the clock…) registers a "kind" once:
//
//   Ent.reg('cars', { v: 1, q: { x: 8, z: 8, yaw: 40 },              // q — steps per unit for fractional fields (8 → 1/8 of a cell = 2.5 cm)
//     save(w) { return list.map(c => ({ seed: c.seed, x: c.x, z: c.z, yaw: c.yaw, mode: c.mode })); },   // plain rows: numbers and strings
//     load(rows, v, w) { this.pending = rows; } });                  // called from Walk.enter after the systems were reset; v — the version that wrote them
//
// Working with it is convenient: a row is a plain object, live entities stay ordinary objects of their system. Storing it is compact: the rows
// of a kind are turned into columns, every column is shifted to its minimum and takes the narrowest integer array that fits (a column where all
// values are equal takes no array at all), strings go through a dictionary. A walking animal is about 10 bytes, a neighbour about 17.
// The columns describe themselves (name, scale, base), so a field can be added or dropped without a migration: a missing field reads as undefined.
// The whole thing is written next to the player position every 1.5 s (IndexedDB, key '<world>.e') and travels inside the world on export.
const _ang = a => ((a % TAU) + TAU) % TAU;   // an angle as 0…2π: a narrow column
const Ent = {
  kinds: {},
  reg(name, def) { def.name = name; this.kinds[name] = def; },
  // ---- rows → columns ----
  ints(a) {
    let lo = Infinity, hi = -Infinity; for (const v of a) { if (v < lo) lo = v; if (v > hi) hi = v; }
    const d = hi - lo; if (!(d > 0)) return [lo, null];
    const out = d < 256 ? new Uint8Array(a.length) : d < 65536 ? new Uint16Array(a.length) : d < 4294967296 ? new Uint32Array(a.length) : null;
    if (!out) return [0, Float64Array.from(a)];
    for (let i = 0; i < a.length; i++) out[i] = a[i] - lo; return [lo, out];
  },
  cols(rows, q) {
    const n = rows.length, c = {}; if (!n) return { n, c };
    const keys = {}; for (const r of rows) for (const k in r) if (r[k] != null && !(k in keys)) keys[k] = typeof r[k];
    for (const k in keys) {
      if (keys[k] === 'string') {   // a dictionary of the strings and a column of indices into it
        const d = [], ix = new Map(), a = rows.map(r => { const s = r[k] == null ? '' : String(r[k]); let i = ix.get(s); if (i === undefined) { i = d.length; d.push(s); ix.set(s, i); } return i; });
        c[k] = { d, i: this.ints(a)[1] };
      } else { const s = q && q[k] || 1, e = this.ints(rows.map(r => { const v = Math.round(+r[k] * s); return v === v ? v : 0; })); c[k] = { s, b: e[0], a: e[1] }; }
    }
    return { n, c };
  },
  // ---- columns → rows ----
  rows(t) {
    const out = []; if (!t || !t.n) return out;
    for (let i = 0; i < t.n; i++) out.push({});
    for (const k in t.c) { const c = t.c[k]; if (c.d) for (let i = 0; i < t.n; i++) out[i][k] = c.d[c.i ? c.i[i] : 0]; else for (let i = 0; i < t.n; i++) out[i][k] = (c.b + (c.a ? c.a[i] : 0)) / c.s; }
    return out;
  },
  // ---- the whole state of a world ----
  pack(w) {
    const k = {};
    for (const name in this.kinds) { const K = this.kinds[name]; try { const t = this.cols(K.save(w) || [], K.q); t.v = K.v || 1; k[name] = t; } catch (e) { console.error('ent save', name, e); } }
    return { v: 1, t: Date.now(), k };
  },
  // d — what pack() returned (null for a new world or a save made before the store: every kind then starts from the seed).
  // A kind with own: 1 is the player's own state, not the world's (the police after them, their taxi ride): it follows the player, not the
  // world. mine — those kinds as mine() gave them; when it is given (also null), they come from it and never from d: a guest does not take
  // the owner's arrest from the world they are sent, and keeps their own across a reload or an update; a world whose surroundings are rebuilt
  // (a newer generator) drops everybody who lived there, but not the player's own story
  load(d, w, mine) {
    for (const name in this.kinds) {
      const K = this.kinds[name]; let rows, v;
      if (K.own && mine !== undefined) { const m = mine && mine[name]; rows = m && Array.isArray(m.r) ? m.r : []; v = m ? m.v | 0 : 0; }
      else { const t = d && d.k && d.k[name]; rows = this.rows(t); v = t ? t.v : 0; }
      try { K.load(rows, v, w); } catch (e) { console.error('ent load', name, e); }
    }
  },
  // the player's own kinds as plain rows { name: { v, r } } (JSON-safe): of a packed state d (none: {}), or (now) of the game right now
  mine(d, live) {
    const out = {};
    for (const name in this.kinds) {
      const K = this.kinds[name]; if (!K.own) continue;
      try { if (live) out[name] = { v: K.v || 1, r: K.save(Walk.w) || [] }; else { const t = d && d.k && d.k[name]; if (t) out[name] = { v: t.v, r: this.rows(t) }; } } catch (e) { console.error('ent mine', name, e); }
    }
    return out;
  },
  mineNow() { return this.mine(null, true); },
  // bytes taken by the columns of a packed state (for the curious and for the tests): { kind: [rows, bytes] }
  size(d) {
    const out = {};
    for (const name in d.k) { const t = d.k[name]; let b = 0; for (const k in t.c) { const c = t.c[k]; b += c.d ? c.d.join('').length + c.d.length + (c.i ? c.i.byteLength : 0) : 5 + (c.a ? c.a.byteLength : 0); } out[name] = [t.n, b]; }
    return out;
  },
};
