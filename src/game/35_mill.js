// ---------- windmills and wind turbines: where they stand and what is built there ----------
// Two levels of the generator, both pure functions of the seed (tools load this file without the game):
//  - the mill of a settlement (Terr.millOf: one per cell of the settlements' grid ST_G): a village or a small town of a culture that
//    ground its grain by wind has a mill on the highest open ground just outside it, of the kind its culture built (MillGen.kindOf):
//    a Dutch stage mill, a tower mill, a white Mediterranean mill (a row of them on a ridge), a wooden post mill, a wind pump with a
//    stock tank where the land is dry;
//  - a wind farm (Terr.farmOf: one per cell of a grid of MILL_FG): a row of turbines across the prevailing wind of the world
//    (Wind.dirOf), on a ridge that stands over its land, on a coast or on an open plain, each on the highest ground near its place
//    in the row, the rows MILL.gap rotor diameters apart crosswind (the rule of thumb of wind farm layout: 3-5 diameters across the
//    wind, energypedia "Layout of Wind Projects").
// A site is { kind, key, x, z, ms: [{ x, z, y, e, a }], x0, z0, x1, z1 }: y — the floor block of a machine (one stands on y + 1), e — how
// much more wind its place has than the open land (the speed-up over a hill), a — the heading of its door. None stands on a road, a
// railway, a field, in a settlement, at an airport or a port, on water, by the home, on an animal's home or where a trunk stands.
// MillGen.draw builds what stands still with the land: the tower of a mill with its floors, door, windows, millstones and stage, the
// trestle of a post mill, the lattice mast and the tank of a wind pump, the pad and the kiosk of a turbine. What turns (the cap and the
// sails, the buck of a post mill, the wheel of a pump, the tower, the nacelle and the rotor of a turbine) are bodies of the game
// (77_mill.js). Sizes are real ones in cells of 20 cm (MILL_KIND; build/scale.mjs rows mill.*).
const MILL_ROAD_GW = 144;   // worlds where no road runs under the sails: a bridge carries cables 14 m over its deck, and the rotor went through them
const MILL_FG = 4800;
// kind → e, n: the name; R: the radius of the rotor; hub: its axle over the floor; ov: the plane of the
// rotor in front of the axis of the tower; tilt: how far the windshaft leans back (the sails clear the foot of the tower); nb: sails or blades; tsr: the speed of the tips over
// the speed of the wind; vt: the fastest its tips were made to go (m/s); vin, vout: the wind (m/s) it starts in and the wind it is stopped in; r0: the radius of what is built;
// tol: how uneven its ground may be; far: seen from this far (cells)
const MILL_KIND = {
  dutch: { e: '🌬️', n: tr('Голландская мельница', 'Dutch windmill'), R: 60, hub: 97, ov: 17, tilt: 0.2, nb: 4, tsr: 2.2, vt: 19, vin: 4, vout: 20, r0: 31, tol: 5, far: 2600 },
  tower: { e: '🌬️', n: tr('Башенная мельница', 'Tower mill'), R: 45, hub: 65, ov: 13, tilt: 0.2, nb: 4, tsr: 2.2, vt: 15, vin: 4, vout: 20, r0: 17, tol: 5, far: 2200 },
  medit: { e: '🌬️', n: tr('Средиземноморская мельница', 'Mediterranean windmill'), R: 33, hub: 40, ov: 17, tilt: 0.14, nb: 4, tsr: 2, vt: 10, vin: 3.5, vout: 18, r0: 16, tol: 5, far: 1800 },
  post: { e: '🌬️', n: tr('Мельница-столбовка', 'Post mill'), R: 32, hub: 38, ov: 15, tilt: 0.14, nb: 4, tsr: 2.2, vt: 12, vin: 4, vout: 18, r0: 15, tol: 4, far: 1800 },
  pump: { e: '🚰', n: tr('Ветряной насос', 'Wind pump'), R: 9, hub: 50, ov: 5, tilt: 0, nb: 18, tsr: 1, vt: 7.5, vin: 2.5, vout: 16, r0: 22, tol: 4, far: 1200 },
  turbine: { e: '⚡', n: tr('Ветрогенератор', 'Wind turbine'), R: 130, hub: 325, ov: 22, tilt: 0.09, nb: 3, tsr: 6, vt: 84, vin: 4, vout: 25, r0: 18, tol: 8, far: 9000 },
};
// ms: metres a second of one unit of the wind's strength (Wind.s); gap: rotor diameters between the turbines of a row; rv, rf: how far
// a mill of a cell and a turbine of a farm may stand outside the cell (the grids look that far around a rectangle); share: of the
// settlements that could have a mill, how many do
const MILL = { ms: 12, gap: 3, rv: 240, rf: 2400, share: .75, fshare: .8 };
// the towers of the mills that are built of blocks: r0, r1 — the outer radius at the floor and at the curb the cap turns on; hb — the
// height of the body; st — the level of the stage of a Dutch mill (its sails are set from it), 0: the sails come down to the ground;
// fl — the floors inside
const MILL_TW = {
  dutch: { r0: 21, r1: 12.5, hb: 90, st: 31, fl: [31, 60] },
  tower: { r0: 15, r1: 9.5, hb: 60, st: 0, fl: [21, 41] },
  medit: { r0: 14, r1: 13, hb: 36, st: 0, fl: [18] },
};
Object.assign(Terr.prototype, {
  // the sites whose machines reach into [x0, x1] × [z0, z1]. of(kind, gx, gz): the site of a cell as far as the asker knows it (the page
  // inside a frame: Mill.of, a fact a worker works out; undefined while it is not known); without it the generator's own
  mills(x0, z0, x1, z1, out, of) {
    const take = r => { if (r && r.x1 >= x0 && r.x0 <= x1 && r.z1 >= z0 && r.z0 <= z1) out.push(r); };
    { const G = ST_G, R = MILL.rv; for (let gz = Math.floor((z0 - R) / G); gz <= Math.floor((z1 + R) / G); gz++) for (let gx = Math.floor((x0 - R) / G); gx <= Math.floor((x1 + R) / G); gx++) take(of ? of('mill', gx, gz) : this.millOf(gx, gz)); }
    { const G = MILL_FG, R = MILL.rf; for (let gz = Math.floor((z0 - R) / G); gz <= Math.floor((z1 + R) / G); gz++) for (let gx = Math.floor((x0 - R) / G); gx <= Math.floor((x1 + R) / G); gx++) { const P = this.farmPlan(gx, gz); if (P && P.x1 >= x0 && P.x0 <= x1 && P.z1 >= z0 && P.z0 <= z1) take(of ? of('wfarm', gx, gz) : this.farmOf(gx, gz)); } }
    return out;
  },
  // the site of a cell (null: none), worked out once; millPut, farmPut: an answer worked out on another thread
  millKey(gx, gz) { return (gx + 32768) * 65536 + gz + 32768; },
  millMemo(C, gx, gz, mk) {
    const key = this.millKey(gx, gz); let r = C.get(key);
    if (r === undefined) {
      if (this._msi) throw new Error('a mill is asked for while a mill is being sited: something millSpot asks depends on the mills');
      const q = this.q, w0 = WL; this.q = 0; this._msi = 1; try { r = mk.call(this, gx, gz, key); } finally { this.q = q; WL = w0; this._msi = 0; }
      if (C.size > 4000) C.clear(); C.set(key, r);
      if (typeof MemoShare !== 'undefined') MemoShare.note(this, mk === this.mill ? 'mill' : 'wfarm', key, r);   // (worked out once among the threads)
    }
    return r;
  },
  millOf(gx, gz) { return this.millMemo(this.mlc || (this.mlc = new Map()), gx, gz, this.mill); },
  farmOf(gx, gz) { return this.millMemo(this.wfc || (this.wfc = new Map()), gx, gz, this.windFarm); },
  millPut(gx, gz, r) { (this.mlc || (this.mlc = new Map())).set(this.millKey(gx, gz), r); },
  farmPut(gx, gz, r) { (this.wfc || (this.wfc = new Map())).set(this.millKey(gx, gz), r); },
  // a machine's own ground within r of (x, z): what is built and, for a mill, the yard its sails sweep
  millNear(x, z, r) {
    const asyncOf = !IN_WORKER && typeof Facts !== 'undefined' && Facts.w && Facts.w.T === this && Facts.w.pid && typeof LodPool !== 'undefined' && LodPool.ok ? (k, gx, gz) => Facts.get(k, gx, gz) : null;
    for (const s of this.mills(x - r, z - r, x + r, z + r, [], asyncOf)) { const K = MILL_KIND[s.kind], q = Math.max(MillGen.yard(K), K.r0 + 4) + r; for (const m of s.ms) if (Math.hypot(m.x - x, m.z - z) < q) return true; }
    return false;
  },
  // does the tree t { x, z, y, H, R } stand in the way of a machine: its crown in the yard of a mill, its top in the sweep of the
  // blades of a turbine, its trunk by what is built
  millYard(t) {
    const R = t.R || 0;
    const asyncOf = !IN_WORKER && typeof Facts !== 'undefined' && Facts.w && Facts.w.T === this && Facts.w.pid && typeof LodPool !== 'undefined' && LodPool.ok ? (k, gx, gz) => Facts.get(k, gx, gz) : null;
    for (const s of this.mills(t.x - R, t.z - R, t.x + R, t.z + R, [], asyncOf)) { const K = MILL_KIND[s.kind], Y = MillGen.yard(K), sw = MillGen.sweep(K), low = MillGen.low(K);
      for (const m of s.ms) { const d = Math.hypot(m.x - t.x, m.z - t.z); if (d < (Y ? Y + 4 + R : t.y + t.H > m.y + low - 6 ? sw + 4 + R : K.r0 + 3 + R * .4)) return true; } }
    return false;
  },
  // May a machine of the kind stand at (x, z): → the floor block under it, or null. The ground within r0 is dry, natural, level
  // enough (tol) and free of everything that was there before the mills: ways, settlements, fields, airports, ports, the home, the
  // pens and giant trees. What comes after the mills asks them and keeps out: an ordinary tree and the undergrowth (Terr.millYard,
  // Terr.millNear in Terr.small and Terr.under: the miller clears his yard), the homes of animals, the lairs, the odd things of the
  // land. So nothing here may ask for a tree, a lair or an odd thing: the question would come back (millMemo throws if it does).
  millSpot(x, z, K, st) {
    const r0 = K.r0, sw = MillGen.sweep(K), low = MillGen.low(K), home = x > -200 - r0 && x < this.lx + 200 + r0 && z > ROAD.side0 - 160 - r0 && z < this.lz + 200 + r0; if (home) return null;
    // (first by the natural land alone, which costs nothing: most places fail here, and the whole land of a place is asked only of
    // the few that are left)
    { const h0 = this.natC(x, z); if (h0 < WL + 2) return null; let l0 = h0, h1 = h0;
      for (let i = 0; i < 8; i++) { const a = i / 8 * TAU, ph = this.natC(Math.round(x + Math.cos(a) * (r0 + 2)), Math.round(z + Math.sin(a) * (r0 + 2))); if (ph < l0) l0 = ph; if (ph > h1) h1 = ph; }
      if (h1 - l0 > K.tol + 6) return null;
      for (let i = 0; i < 24; i++) { const a = i / 24 * TAU, rr = i % 3 === 0 ? sw : i % 3 === 1 ? sw * .72 : sw * .45; if (this.natC(Math.round(x + Math.cos(a) * rr), Math.round(z + Math.sin(a) * rr)) > h1 + low + 2) return null; } }
    const bad = () => this.flat > .3 || this.pool || this.lf > 1 || this.rd || this.sea || this.run || this.rrl < r0 + 8 || this.cl;
    const h = this.at(x, z); if (bad() || h < WL + 3 || this.deck(x, z, r0 + 8) || this.crop(x, z, this.b, this.m, this.f)) return null;
    let lo = h, hi = h;
    for (let i = 0; i < 16; i++) {
      const a = i / 16 * TAU, rr = i & 1 ? r0 * .55 : r0 + 2, px = Math.round(x + Math.cos(a) * rr), pz = Math.round(z + Math.sin(a) * rr), ph = this.at(px, pz);
      if (bad() || ph < WL + 2 || this.crop(px, pz, this.b, this.m, this.f)) return null;
      if (ph < lo) lo = ph; if (ph > hi) hi = ph;
    }
    if (hi - lo > K.tol) return null;
    // the room of the sails: whatever the wind, the land within their sweep stays under their lowest point
    for (let i = 0; i < 24; i++) { const a = i / 24 * TAU, rr = i % 3 === 0 ? sw : i % 3 === 1 ? sw * .72 : sw * .45; if (this.nat(Math.round(x + Math.cos(a) * rr), Math.round(z + Math.sin(a) * rr)) > lo + low - 4) return null; }
    if (typeof Roads !== 'undefined' && Roads.on && Roads.on(this, x + .5, z + .5, this.gw >= MILL_ROAD_GW ? Math.max(sw, r0) + 6 : r0 + 6)) return null;
    if (typeof Settle !== 'undefined' && Settle.on) for (const s of Settle.over(this, x - sw - 40, z - sw - 40, x + sw + 40, z + sw + 40, [])) if (Math.hypot(x - s.x, z - s.z) < s.R + Math.max(r0, sw) + (s === st ? 8 : 30)) return null;
    if (typeof Air !== 'undefined') for (const [ax, az] of [[-1, -1], [1, -1], [-1, 1], [1, 1], [0, 0]]) if (Air.at(this, x + ax * (r0 + 20), z + az * (r0 + 20))) return null;
    if (typeof Port !== 'undefined' && Port.at(this, x, z)) return null;
    if (this.penNear && this.penNear(x, z, r0 + 10)) return null;
    const cl = Math.max(sw, r0) + 4;   // no giant tree reaches into the sweep (the ordinary trees ask the mills: Terr.millYard)
    for (const g of this.giants(x - cl - 30, z - cl - 30, x + cl + 30, z + cl + 30, [])) if (Math.hypot(g.x - x, g.z - z) < (g.r || 20) + cl) return null;
    return Math.floor((lo + hi) / 2) - 1;
  },
  // The mill of a settlement. Candidates on rings just outside it; the highest one where a mill may stand wins (a mill wants the
  // wind: it stands on the rise by the village, clear of roofs and trees). The Mediterranean mills come in a row along the ridge.
  mill(gx, gz, key) {
    if (typeof Settle === 'undefined' || !Settle.on) return null;
    const c = Settle.cell(this, gx, gz), s = c && c.s; if (!s) return null;
    const H = k => hash2(gx, gz, this.s + 1300 + k), kind = MillGen.kindOf(s, H(1)); if (!kind || H(0) > MILL.share) return null;
    const K = MILL_KIND[kind], a0 = H(2) * TAU; let best = null;
    const sw = MillGen.sweep(K); for (const dr of [sw + 10, sw + 34, sw + 60, sw + 90, sw + 124]) for (let i = 0; i < 20; i++) {
      const a = a0 + i / 20 * TAU, x = Math.round(s.x + Math.cos(a) * (s.R + dr)), z = Math.round(s.z + Math.sin(a) * (s.R + dr)), y = this.millSpot(x, z, K, s);
      if (y != null && (!best || y - dr * .05 > best.sc)) best = { sc: y - dr * .05, x, z, y, a: a + Math.PI };
    }
    if (!best) return null;
    const ms = [{ x: best.x, z: best.z, y: best.y, e: 1.15, a: best.a }];
    if (kind === 'medit') {   // two or three more along the line across the prevailing wind, each on its own level ground
      const d = Wind.dirOf(this.s) + Math.PI / 2, n = 1 + Math.floor(H(3) * 3);
      for (let k = 1; k <= n; k++) { const sg = k & 1 ? 1 : -1, u = Math.ceil(k / 2) * K.R * 2.7 * sg, x = Math.round(best.x + Math.cos(d) * u), z = Math.round(best.z + Math.sin(d) * u), y = this.millSpot(x, z, K, s); if (y != null && Math.abs(y - best.y) < 14) ms.push({ x, z, y, e: 1.15, a: best.a }); }
    }
    return MillGen.site(kind, key, ms, (gx * 83492791) ^ (gz * 19349663) ^ this.s, s.cu || '');
  },
  // how far (x, z) stands over the land around it: its height less the mean of a ring of radius r (the topographic position index of
  // terrain analysis; a ridge or a hilltop is well above zero, a valley below)
  tpi(x, z, r) { const h = this.nat(x, z); let t = 0; for (let i = 0; i < 8; i++) t += this.nat(x + Math.cos(i * TAU / 8) * r, z + Math.sin(i * TAU / 8) * r); return h - t / 8; },
  // A wind farm of a cell. A few anchors are tried; an anchor is worth what its wind is: a ridge by how far it stands over its land,
  // a coast by the sea beside it, an open plain by its fetch. The row runs across the prevailing wind; every turbine takes the
  // highest ground where one may stand within a short walk of its place along the wind (micro-siting follows the crest).
  // farmPlan: where the row of a cell would run, from the natural land alone (the anchor, the number of turbines, the box no turbine
  // of it leaves). Terr.mills asks it first and sites the row (windFarm: the whole land under every turbine, so the plans of the towns
  // and the ways of that place) only for a box the row can reach: a tile never waits for the plans of a place a kilometre away
  farmPlan(gx, gz) {
    const C = this.wpc || (this.wpc = new Map()), key = this.millKey(gx, gz); let P = C.get(key); if (P !== undefined) return P; if (C.size > 4000) C.clear(); { const q = this.q, w0 = WL; this.q = 0; try { P = this.farmPlan0(gx, gz); } finally { this.q = q; WL = w0; } } C.set(key, P); return P;
  },
  farmPlan0(gx, gz) {
    const G = MILL_FG, H = k => hash2(gx, gz, this.s + 1400 + k); if (H(0) > MILL.fshare) return null;
    const K = MILL_KIND.turbine, d0 = Wind.dirOf(this.s), wx = Math.cos(d0), wz = Math.sin(d0); let best = null;
    for (let t = 0; t < 6; t++) {
      // (the worth of an anchor is read from the natural land alone: the whole land of a far place, Terr.at, is the plans of its
      // towns and ways, and six far places a cell would be asked of every tile of the cell; only the row that is built asks it)
      const x = Math.round((gx + .2 + H(1 + t) * .6) * G), z = Math.round((gz + .2 + H(8 + t) * .6) * G), h = this.natC(x, z), f0 = this.f, m0 = this.m;
      if (h < WL + 3 || f0 > .3) continue;
      const tp = this.tpi(x, z, 260); let sea = 0;
      for (let i = 0; i < 8 && !sea; i++) if (this.natC(Math.round(x + Math.cos(i * TAU / 8) * 240), Math.round(z + Math.sin(i * TAU / 8) * 240)) < WL - 2) sea = 1;
      const open = f0 < .12 && m0 < .12;
      const e = tp > 12 ? 1.2 + Math.min(.3, (tp - 12) / 80) : sea ? 1.25 : open && Math.abs(tp) < 8 ? 1.1 : 0; if (!e) continue;
      const sc = e + H(20 + t) * .05; if (!best || sc > best.sc) best = { sc, x, z, e };
    }
    if (!best) return null;
    const n = 3 + Math.floor(H(30) * 4), step = K.R * 2 * MILL.gap, u = (n - 1) / 2 * step, B = 240;
    return { x: best.x, z: best.z, e: best.e, n, step, d0, x0: best.x - Math.abs(wz * u) - B, x1: best.x + Math.abs(wz * u) + B, z0: best.z - Math.abs(wx * u) - B, z1: best.z + Math.abs(wx * u) + B };
  },
  windFarm(gx, gz, key) {
    const best = this.farmPlan(gx, gz); if (!best) return null;
    const K = MILL_KIND.turbine, d0 = best.d0, wx = Math.cos(d0), wz = Math.sin(d0), n = best.n, step = best.step, ms = [];
    for (let k = 0; k < n; k++) {
      const u = (k - (n - 1) / 2) * step, bx = best.x - wz * u, bz = best.z + wx * u; let top = null;
      for (let v = -80; v <= 80; v += 20) { const x = Math.round(bx + wx * v), z = Math.round(bz + wz * v), y = this.millSpot(x, z, K, null); if (y != null && (!top || y > top.y)) top = { x, z, y, e: best.e, a: d0 }; }
      if (top) ms.push(top);
    }
    return ms.length < 2 ? null : MillGen.site('turbine', key, ms, (gx * 2654435761) ^ (gz * 40503) ^ this.s, '');
  },
});
// a site is worked out once among the threads (MemoShare, 32_land_lod.js): siting a mill is a search over the whole land of a place
if (typeof MemoShare !== 'undefined') {   // (tools load this file without the game)
  MemoShare.kind('mill', (T, mk) => T.mlc || (mk ? T.mlc = new Map() : null));
  MemoShare.kind('wfarm', (T, mk) => T.wfc || (mk ? T.wfc = new Map() : null));
}
// the site of a cell is a fact of the seed (Facts, 32_land.js): the page's own generator learns a worker's answer too
Facts.kind('mill', (T, gx, gz) => T.millOf(gx, gz), (T, gx, gz, r) => T.millPut(gx, gz, r), (T, gx, gz) => T.mlc ? T.mlc.get(T.millKey(gx, gz)) : undefined);
Facts.kind('wfarm', (T, gx, gz) => T.farmOf(gx, gz), (T, gx, gz, r) => T.farmPut(gx, gz, r), (T, gx, gz) => T.wfc ? T.wfc.get(T.millKey(gx, gz)) : undefined);

const MillGen = {
  // how far from the axis of its tower a rotor reaches whatever the wind (cells, level), and its lowest point over the floor
  sweep(K) { return Math.ceil(Math.hypot(K.R, K.ov + K.R * Math.sin(K.tilt))) + 2; },
  low(K) { return K.hub - K.R * Math.cos(K.tilt); },
  // the yard of a mill: where the sails come down among what grows, nothing wild grows within their sweep (the miller keeps it
  // mown: MillGen.draw keeps the columns free up to the top of the sails); 0 for a rotor that turns over the trees
  yard(K) { return this.low(K) < 60 ? this.sweep(K) : 0; },
  // The mill a settlement's culture built, or '' (a city has none at its edge, and the cultures that never ground by wind have none):
  // the Low Countries and the Hanse the tall stage mill, the Mediterranean the white round tower, the north and the east the wooden
  // post mill, the rest of Europe the tower mill, the dry ranch lands the wind pump
  kindOf(s, h) {
    if (s.kind > 1) return '';
    const cu = s.cu || '', f = (typeof CULT_BY !== 'undefined' && CULT_BY[cu] ? CULT_BY[cu].f : s.style) || '';
    if (cu === 'dutch' || cu === 'hanse') return 'dutch';
    if (cu === 'frontier' || cu === 'pueblo' || cu === 'kraal' || cu === 'farm' && h < .5) return 'pump';
    if (f === 'medit') return 'medit';
    if (cu === 'slavic' || cu === 'svea' || cu === 'croft' || cu === 'farm' || cu === 'alpine') return h < .78 ? 'post' : 'dutch';   // (the tent mill of the north is a smock mill)
    if (cu === 'fachwerk') return h < .5 ? 'post' : 'tower';
    if (f === 'euro' || f === 'brick' || f === 'rustic') return h < .68 ? 'tower' : 'dutch';
    return '';
  },
  site(kind, key, ms, seed, cu) {
    const K = MILL_KIND[kind], R = Math.max(K.R, K.r0) + 14; let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9;
    for (const m of ms) { x0 = Math.min(x0, m.x - R); z0 = Math.min(z0, m.z - R); x1 = Math.max(x1, m.x + R); z1 = Math.max(z1, m.z + R); }
    return { kind, key, x: ms[0].x, z: ms[0].z, ms, x0, z0, x1, z1, seed: seed | 0, cu };
  },
  // the blocks of the mills (asked for lazily: the order of the palette is part of the saves). v: the look of a site (its seed)
  pal(L) {
    return L._mill || (L._mill = { brick: L.bid(MAT.brick, '#9a4a36'), tar: L.bid(MAT.brick, '#34302e'), white: L.bid(MAT.plain, '#f2efe6'), lime: L.bid(MAT.stone, '#d9d2c2'), board: L.bid(MAT.wood, '#5a4630'), oak: L.bid(MAT.wood, '#8a6a44'),
      plank: L.bid(MAT.wood, '#b08a58'), flag: L.bid(MAT.stone, '#8f8a80'), stone: L.bid(MAT.stone, '#a39c8e'), glass: L.bid(MAT.glass, '#9fc6e0'), steel: L.bid(MAT.metal, '#b9bec6'), zinc: L.bid(MAT.metal, '#8f979e'),
      conc: L.bid(MAT.concrete, '#b4b2ac'), kiosk: L.bid(MAT.metal, '#6f8a78'), dark: L.bid(MAT.metal, '#3a3f46'), sack: L.bid(MAT.fabric, '#d8c9a0') });
  },
  // the outer radius of a tower at j cells over its floor
  rad(P, j) { return P.r0 + (P.r1 - P.r0) * clamp(j / P.hb, 0, 1); },
  // drawing with the land (Land.gen, with what is built: before the trees): every machine of the site that reaches the column
  draw(L, r, X0, Z0, X1, Z1, put, gh, kp) {
    const I = this.pal(L), K = MILL_KIND[r.kind], R = K.r0 + 2, Y = this.yard(K), Q = Math.max(R, Y);
    for (const m of r.ms) {
      if (m.x + Q < X0 || m.x - Q > X1 || m.z + Q < Z0 || m.z - Q > Z1) continue;
      for (let z = Math.max(Z0, m.z - Q); z <= Math.min(Z1, m.z + Q); z++) for (let x = Math.max(X0, m.x - Q); x <= Math.min(X1, m.x + Q); x++) {
        const ox = x - m.x, oz = z - m.z, d = Math.hypot(ox, oz); if (d <= Y) kp(x, z, m.y + K.hub + K.R + 3); if (d > R) continue;
        const g = gh(x, z), fill = (y0, y1, id) => { for (let Y = y0; Y < y1; Y++) put(x, Y, z, id); };
        if (MILL_TW[r.kind]) this.tower(I, r, m, MILL_TW[r.kind], x, z, ox, oz, d, g, put, fill, kp);
        else if (r.kind === 'post') this.trestle(I, m, x, z, ox, oz, d, g, put, fill, kp);
        else if (r.kind === 'pump') this.mast(I, L, m, x, z, ox, oz, d, g, put, fill, kp);
        else this.pad(I, m, x, z, ox, oz, d, g, put, fill, kp);
      }
    }
  },
  // level ground for what is built: the land under it made up to the floor, the bank over it cut away
  level(m, g, fill, id, h) { if (g <= m.y) fill(g, m.y, id); fill(m.y + 1, Math.max(g, m.y + 1) + (h || 0), 0); },
  // One column of a tower mill. A round wall two cells thick that leans in to the curb, the door on the side of the village and a
  // window over it and on the three other sides of every storey, floors of planks, a pair of millstones on the ground floor. The
  // Dutch mill: brick up to the stage, boards over it; the stage a ring of planks on posts with a rail, a door out to it.
  tower(I, r, m, P, x, z, ox, oz, d, g, put, fill, kp) {
    const y = m.y, a = Math.atan2(oz, ox), da = Math.abs(((a - m.a) % TAU + TAU + Math.PI) % TAU - Math.PI), back = Math.PI - da, sq = Math.min(Math.abs(Math.sin(a - m.a)), Math.abs(Math.cos(a - m.a)));
    const dutch = r.kind === 'dutch', medit = r.kind === 'medit', lo = medit ? I.white : dutch ? I.brick : (r.seed & 1 ? I.tar : I.brick), up = dutch ? I.board : lo;
    if (d <= P.r0 + 1) { this.level(m, g, fill, I.flag, P.hb); put(x, y, z, d <= P.r0 - 2 ? I.flag : medit ? I.lime : I.stone); kp(x, z, y + P.hb + 4); }
    for (let j = 1; j <= P.hb; j++) {
      const R = this.rad(P, j); if (d > R) break;
      if (d <= R - 2) { if (P.fl.indexOf(j) >= 0) put(x, y + j, z, I.plank); else if (j <= 3 && d < 5) put(x, y + j, z, j === 3 && d >= 1 ? I.stone : j === 2 ? I.dark : I.stone); else if (j <= 2 && d > R - 6 && back * d < 5) put(x, y + j, z, I.sack); continue; }
      let id = j === P.hb ? I.oak : j <= 2 && !dutch ? (medit ? I.lime : I.stone) : j > P.st && P.st ? up : lo;
      const s0 = j < P.fl[0] ? 0 : j < (P.fl[1] || 1e9) ? P.fl[0] : P.fl[1], w = j - s0;   // the storey this cell is of, and how high in it
      if (!s0 && da * d < 2.6 && j <= 11) id = 0;                                            // the door
      else if (dutch && s0 === P.st && back * d < 2.4 && w >= 1 && w <= 10) id = 0;          // the door out to the stage
      else if (w >= 5 && w <= 8 && sq * d < 1.3 && (s0 || da > 1)) id = I.glass;             // a window on each of the four sides (over the door: from the next storey up)
      put(x, y + j, z, id);
    }
    if (P.st) {   // the stage: planks round the tower, a rail on posts, a strut down to the ground under every eighth of it
      const R = this.rad(P, P.st), o = d - R;
      if (o > 0 && o <= 9.5) {
        put(x, y + P.st, z, I.plank); kp(x, z, y + P.st + 8);
        if (o > 8.3) { put(x, y + P.st + 5, z, I.oak); if ((Math.round(a * (R + 9) / 3) % 2) === 0) fill(y + P.st + 1, y + P.st + 5, I.oak); }
        if (o > 6.6 && o <= 8.3 && Math.abs(Math.sin(4 * (a - m.a))) * d < .75) fill(Math.min(g, y + 1), y + P.st, I.oak);
      }
    }
  },
  // One column of the trestle of a post mill: two cross-trees on four brick piers, the main post on their crossing, a quarter bar from
  // the end of each cross-tree up to the post. The buck turns on the post (77_mill.js), its floor MILL_POST cells over the ground.
  trestle(I, m, x, z, ox, oz, d, g, put, fill, kp) {
    const y = m.y, ax = Math.abs(ox), az = Math.abs(oz), on = ax <= 1 || az <= 1, far = Math.max(ax, az);
    if (far <= 14) { this.level(m, g, fill, I.flag, 16); put(x, y, z, I.flag); kp(x, z, y + 20); }
    if (far > 13) return;
    if (far >= 11 && on) fill(y + 1, y + 4, I.brick);                    // the piers
    if (on) fill(y + 4, y + 6, I.oak);                                   // the cross-trees
    if (ax <= 1 && az <= 1) fill(y + 6, y + MILL_POST, I.oak);           // the post
    if (on && far >= 2 && far <= 11) { const q = y + 6 + Math.round((11 - far) * 1.0); if (q < y + MILL_POST - 2) fill(q, q + 2, I.oak); }   // the quarter bars
  },
  // One column of a wind pump: four legs of steel angle that lean in to the top, girts every ten cells, a platform under the wheel; a
  // stock tank of zinc with water beside it and the pipe that fills it.
  mast(I, L, m, x, z, ox, oz, d, g, put, fill, kp) {
    const y = m.y, K = MILL_KIND.pump, H = K.hub - 3, ax = Math.abs(ox), az = Math.abs(oz), tx = Math.round(Math.cos(m.a) * 14), tz = Math.round(Math.sin(m.a) * 14), td = Math.hypot(ox - tx, oz - tz);
    if (Math.max(ax, az) <= 8) { if (g <= y) fill(g, y + 1, L.B.stone); fill(y + 1, Math.max(g, y + 1), 0); kp(x, z, y + H + 4); }
    for (let j = 1; j <= H; j++) {
      const w = Math.round(7 - 5.5 * j / H), leg = ax === w && az === w, girt = (j % 10 === 0 || j === H) && Math.max(ax, az) === w, deck = j === H - 9 && Math.max(ax, az) <= w + 1;
      if (leg || girt || deck) put(x, y + j, z, deck && !leg ? I.plank : I.steel);
    }
    if (td <= 8.5) {   // the tank: a ring of zinc four cells high, the water a cell under its rim
      if (g <= y) fill(g, y + 1, L.B.stone); fill(y + 1, Math.max(g, y + 1) + 6, 0); kp(x, z, y + 8);
      if (td > 7.2) fill(y + 1, y + 5, I.zinc); else { put(x, y, z, I.zinc); fill(y + 1, y + 4, L.B.water); }
    } else { const u = ox * Math.cos(m.a) + oz * Math.sin(m.a), v = Math.abs(-ox * Math.sin(m.a) + oz * Math.cos(m.a)); if (v < .6 && u > 0 && u < 7) put(x, Math.max(g, y + 1), z, I.dark); }   // the pipe from the pump to the tank
  },
  // One column of the foot of a turbine: a round pad of concrete level with the ground, and the transformer kiosk beside the tower
  pad(I, m, x, z, ox, oz, d, g, put, fill, kp) {
    const y = m.y, kx = Math.round(Math.cos(m.a + 1.2) * 13), kz = Math.round(Math.sin(m.a + 1.2) * 13), ux = ox - kx, uz = oz - kz;
    if (d <= 16.5) { this.level(m, g, fill, I.conc, 14); put(x, y, z, I.conc); kp(x, z, y + 16); }
    if (Math.abs(ux) <= 4 && Math.abs(uz) <= 3) { const wall = Math.abs(ux) === 4 || Math.abs(uz) === 3; fill(y + 1, y + 9, wall ? I.kiosk : I.dark); put(x, y + 9, z, I.dark); }
  },
  // far tiles: the towers as boxes (the bodies of the game draw what turns, from as far as it is seen)
  lodBox(L, X0, Z0, size, big, box, qb) {
    const I = this.pal(L);
    for (const r of L.T.mills(X0, Z0, X0 + size - 1, Z0 + size - 1, [])) {
      const P = MILL_TW[r.kind];
      for (const m of r.ms) {
        const x = m.x - X0, z = m.z - Z0; if (x < 0 || z < 0 || x >= size || z >= size) continue;
        if (P) { const h = P.hb / 3; for (let k = 0; k < 3; k++) { const q = this.rad(P, (k + .5) * h) * .9; box(qb, x - q, m.y + k * h, z - q, x + q, m.y + (k + 1) * h + 1, z + q, r.kind === 'medit' ? I.white : r.kind === 'dutch' && k ? I.board : r.kind === 'dutch' || !(r.seed & 1) ? I.brick : I.tar); } }
        else if (r.kind === 'pump' && !big) box(qb, x - 2, m.y, z - 2, x + 2, m.y + MILL_KIND.pump.hub, z + 2, I.steel);
      }
    }
  },
  // the name of the machine the walker is near, or '' (of: as Terr.mills)
  label(T, x, z, of) {
    for (const r of T.mills(x - 8, z - 8, x + 8, z + 8, [], of)) for (const m of r.ms) { const K = MILL_KIND[r.kind]; if (Math.hypot(x - m.x, z - m.z) <= K.r0 + 14) return K.e + ' ' + K.n; }
    return '';
  },
  // the nearest site of a kind (tests and screenshots: walks the grids in rings, not used by the game)
  near(T, kind, x, z, R = 12000) {
    let best = null, bd = 1e18;
    for (const r of T.mills(x - R, z - R, x + R, z + R, [])) { if (kind && r.kind !== kind) continue; const d = Math.hypot(r.x - x, r.z - z); if (d < bd) { bd = d; best = r; } }
    return best;
  },
};
// the floor of the buck of a post mill over the ground (the top of its post)
const MILL_POST = 15;
