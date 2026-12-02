// ---------- the places of the kayak rentals: where they are and what is built there (worlds since GENV.gw RENT_GW) ----------
// A grid of RENT_G cells; in a cell at most one spot on a bank with open water in front of it along one of the four axes (Terr.rent).
// RentGen.draw builds it with the land: a jetty on piles out into the water, a kiosk with a striped awning behind it. The kayaks moored
// along the jetty are vehicles of the game (77_rent.js). Pure functions of the seed: tools load this file without the game.
const RENT_GW = 40, RENT_G = 480;
// The slipway beside a rental (worlds since GENV.gw SLIP_GW): a concrete ramp down into the water for a boat on its trailer (79_slip.js).
// It runs along the jetty, SLIP_V cells to one side of it (clear of the moored kayaks), SLIP_W cells either side of its middle: a straight
// slope of one cell in SLIP_K, through the height of the jetty deck where u = -8, cut into the bank where the bank is higher and built up
// in the water down to three cells under it; on the land above, the ground as it is (cars come over it). Its top is cut into shaped blocks.
const SLIP_GW = 68, SLIP_V = 20, SLIP_W = 6, SLIP_K = 3;
// where the k-th kayak (0..3) of a place is moored: [u along the jetty, v across it], b — where the water is deep enough. Two on each side
// of the jetty, side by side (a kayak is 3.6 m long and 0.76 m wide), the hull wholly over deep water
const rentSlot = (b, k) => [b + 11, (k & 1 ? 1 : -1) * (6.1 + (k >> 1) * 4.6)];
Object.assign(Terr.prototype, {
  // the rental places whose jetty or kiosk reaches into [x0, x1] × [z0, z1]
  rents(x0, z0, x1, z1, out) {
    if (this.gw < RENT_GW) return out;
    const G = RENT_G, R = 72, C = this.rtc || (this.rtc = new Map());
    for (let gz = Math.floor((z0 - R) / G); gz <= Math.floor((z1 + R) / G); gz++) for (let gx = Math.floor((x0 - R) / G); gx <= Math.floor((x1 + R) / G); gx++) {
      const key = (gx + 32768) * 65536 + gz + 32768; let r = C.get(key);
      if (r === undefined) { const q = this.q; this.q = 0; try { r = this.rent(gx, gz, key); } finally { this.q = q; } if (C.size > 2000) C.clear(); C.set(key, r); }
      if (r && r.x + R >= x0 && r.x - R <= x1 && r.z + R >= z0 && r.z - R <= z1) out.push(r);
    }
    return out;
  },
  // A spot on the bank in one cell of the grid. Water is not searched for blindly (a far point of the land costs a lot the first time):
  // the rivers and the lake of the world are known lines, so a few candidates are pulled onto their banks (rentCands). From each, a profile
  // of heights is taken along the grid axis that points at the water; the jetty starts 2 cells before the shore on dry land (not a road, a town,
  // a bridge, a pool, the sea), b is where the water gets deep enough for a kayak. Then: open water beyond, every moored kayak (rentSlot)
  // afloat from bow to stern, ground behind for the kiosk (built up or cut level by RentGen), no giant tree over it. Null: none here.
  rent(gx, gz, key) {
    const G = RENT_G, s = this.s, H = k => hash2(gx, gz, s + 700 + k);
    if (H(0) > .45) return null;
    const dry = (x, z, lo, hi) => { const h = this.at(x, z) - this.wl + WL0; return this.wl > 0 && h >= lo && h <= hi && this.flat <= 0 && !this.pool && !this.rd && !this.sea && this.lf <= 1 && !this.deck(x, z, 10); };
    const wet = (x, z) => this.at(x, z) < this.wl - 1.2 && !this.sea && !this.pool && !this.flat && !(this.gw >= MOOR_GW && frozen(this.b, this.pool));   // (since MOOR_GW: not a frozen river, kayaks do not lie in the ice)
    const home = (x, z) => x > -120 && x < this.lx + 120 && z > ROAD.side0 - 80 && z < this.lz + 120;
    for (const [cx, cz, wx, wz] of this.rentCands(gx, gz, H)) {
      if (cx < gx * G || cx >= (gx + 1) * G || cz < gz * G || cz >= (gz + 1) * G) continue;   // each place belongs to one cell
      const d = Math.abs(wx) > Math.abs(wz) ? (wx > 0 ? 0 : 2) : (wz > 0 ? 1 : 3), dx = [1, 0, -1, 0][d], dz = [0, 1, 0, -1][d], px = -dz, pz = dx;
      // the profile across the bank, from inland (u = -30) out over the water (u = 60): the shore is where the land goes under the water
      const P = [], o = 30; let sh = -1;
      for (let u = -o; u <= 60; u++) {
        const h = this.at(Math.round(cx + dx * u), Math.round(cz + dz * u)) - this.wl, ok = this.wl === WL0 && !this.sea && !this.pool && !(this.flat > 0) && !this.rd;
        P.push(ok ? h : NaN); if (sh < 0 && u > -o + 8 && h < 0 && P[u + o - 1] >= 0 && P[u + o - 2] >= 0) sh = u;
      }
      if (sh < 0) continue;
      const u0 = sh - 2, x = Math.round(cx + dx * u0), z = Math.round(cz + dz * u0); if (home(x, z)) continue;
      if (!dry(x, z, WL0 - .3, WL0 + 5)) continue;   // the jetty starts on dry land at the water
      const y = Math.floor(this.h), at = k => P[u0 + k + o];
      let b = 0; for (let k = 2; k <= 40 && u0 + k <= 60; k++) { const h = at(k); if (!(h < .5)) { b = 0; break; } if (h < -1.2) { b = k; break; } }   // b: deep enough for a kayak
      if (!b) continue;
      let w = true; for (const k of [b + 3, b + 8, b + 14, b + 18]) if (!wet(x + dx * k, z + dz * k)) { w = false; break; }   // open water beyond the jetty
      for (const v of [-9, 9]) if (w && !wet(x + dx * (b + 10) + px * v, z + dz * (b + 10) + pz * v)) w = false;
      for (let k = 0; k < 4 && w; k++) { const [u, v] = rentSlot(b, k); for (const [a, e] of [[-8.6, 0], [8.6, 0], [-5, -1.6], [-5, 1.6], [4, -1.6], [4, 1.6]]) if (!wet(x + dx * (u + a) + px * (v + e), z + dz * (u + a) + pz * (v + e))) { w = false; break; } }   // every moored kayak afloat, bow to stern
      if (!w) continue;
      let land = true; for (const [k, v] of [[-6, 0], [-12, -5], [-12, 5], [-3, -5], [-3, 5]]) if (!dry(x + dx * k + px * v, z + dz * k + pz * v, WL0 - 1, WL0 + 9)) { land = false; break; }   // ground for the kiosk (built up or cut level)
      if (!land) continue;
      let tree = false; for (const g of this.giants(x - 24, z - 24, x + 24, z + 24, [])) if (Math.hypot(g.x - x, g.z - z) < g.r + 20) { tree = true; break; }   // not under a giant tree
      if (tree) continue;
      // the slipway on the side the seed says first: dry ground along it inland, open water beyond its end for a boat; else none (sl 0)
      let sl = 0;
      if (this.gw >= SLIP_GW) for (const sg of H(20) < .5 ? [1, -1] : [-1, 1]) {
        const vc = sg * SLIP_V, at = (k, e) => [x + dx * k + px * (vc + e), z + dz * k + pz * (vc + e)]; let ok = true;
        for (const k of [-28, -20, -12, -5]) for (const e of [-SLIP_W, 0, SLIP_W]) if (ok) { const q = at(k, e); if (!dry(q[0], q[1], WL0 - .3, WL0 + 14)) ok = false; }   // a steep bank is cut
        for (const k of [b + 6, b + 16, b + 26]) for (const e of [-SLIP_W, 0, SLIP_W]) if (ok) { const q = at(k, e); if (!wet(q[0], q[1])) ok = false; }
        for (const g of this.giants(x - 90, z - 90, x + 90, z + 90, [])) if (ok) {   // no giant tree on it, over it or on the way down to it
          const ox = g.x - x, oz = g.z - z, gu = ox * dx + oz * dz, gv = ox * px + oz * pz;
          if (Math.hypot(Math.max(-64 - gu, 0, gu - b - 10), Math.max(0, Math.abs(gv - vc) - SLIP_W - 1)) < g.r + 4) ok = false;
        }
        if (ok) { sl = vc; break; }
      }
      return { x, z, y, d, dx, dz, a: 2, b, L: b + 14, top: Math.max(WL0 + 1, y), key, seed: (gx * 83492791) ^ (gz * 19349663) ^ s, gx, gz, sl };
    }
    return null;
  },
  // points near the water in a cell, with the way to the water from them: [x, z, wx, wz]
  rentCands(gx, gz, H) {
    const G = RENT_G, out = [], cx = (gx + .2 + H(1) * .6) * G, cz = (gz + .2 + H(2) * .6) * G;
    if (this.wR) {   // the river of the home scene: a point 26 cells off its axis, on the side the seed says
      const sd = H(3) < .5 ? -1 : 1;
      if (this.rv) { const z = cz, ax = this.rx(z); if (z > -1000 && z < (this.rm ? this.rm.z - 80 : 1700)) out.push([ax + sd * 26, z, -sd, 0]); }
      else if (this.near(cx) > .5) { const x = cx, az = this.river(x); out.push([x, az + sd * 26, 0, -sd]); }
    }
    if (this.wL) for (let i = 0; i < 4; i++) { const a = (H(4) + i / 4) * TAU, r = this.lkr * 158; out.push([this.lkx + Math.cos(a) * r, this.lkz + Math.sin(a) * r, -Math.cos(a), -Math.sin(a)]); }   // the lake by the home: its sandy shore, four tries around it
    if (this.gw >= GEO_GW && this.geoPull) {   // a river of the geography: pulled onto its bank (the axis is where its field crosses the middle)
      for (let i = 0; i < 3; i++) {   // three tries along the river: a jetty runs along a grid axis, so it needs a bank that does not lie too slanting
        const q = this.geoPull(cx + (H(5 + i) - .5) * G * .8, cz + (H(8 + i) - .5) * G * .8, 0, 40, G * .7); if (!q) continue;
        const a = this.geoPull(q[0], q[1], 0, 0, 80); if (!a || !(this.at(a[0], a[1]) < this.wl - 1)) continue;   // water on the axis
        const r = this.geoPull(q[0], q[1], 0, (this.grw || 20) + 6, 80); if (r) out.push([r[0], r[1], a[0] - r[0], a[1] - r[1]]);   // on the bank, the way to the axis
      }
    }
    return out;
  },
});

const RentGen = {
  // drawing with the land (Land.gen): the jetty on piles, its posts, the kiosk with a striped awning ----
  // u — along the jetty towards the water, v — across it. The deck lies at the height of the bank (at least a cell over the water),
  // the bank under it is cut or built up to it, so the walk from the kiosk onto the jetty is level.
  draw(L, r, X0, Z0, X1, Z1, put, gh, kp) {
    const B = L.B, I = L._rent || (L._rent = { red: L.bid(MAT.fabric, '#d8443c'), white: L.bid(MAT.fabric, '#f4f1ea'), sign: L.bid(MAT.plain, '#3a9ad8'), kay: L.bid(MAT.plain, '#e8862a'), conc: L.bid(MAT.concrete, '#a9a7a1'), kerb: L.bid(MAT.concrete, '#d6d3cb') });
    const { dx, dz } = r, px = -dz, pz = dx, top = r.top, dy = top - 1, wl0 = WL;
    for (let z = Z0; z <= Z1; z++) for (let x = X0; x <= X1; x++) {
      const ox = x - r.x, oz = z - r.z, u = ox * dx + oz * dz, v = ox * px + oz * pz, av = Math.abs(v);
      if (r.sl && Math.abs(v - r.sl) <= SLIP_W + 1 && u >= -64 && u <= 30) { this.slip(L, r, x, z, u, Math.abs(v - r.sl), dy, put, gh, kp, I); continue; }
      if (u < -13 || u > r.L + 12 || av > 14) continue;
      if (u >= -1 && av <= 14) kp(x, z, WL0 + 16);   // the water of the moorings stays open: no reeds, lilies or rocks grow there
      if (u > r.L || av > 5) continue;
      const g = gh(x, z), fill = (y0, y1, id) => { for (let Y = y0; Y < y1; Y++) put(x, Y, z, id); };
      if (u >= -1 && av <= 3) {   // the jetty
        put(x, dy, z, B.plank); fill(dy + 1, dy + 12, 0);
        if (g < dy) { if ((av === 3 && (u % 4 === 0 || u === r.L)) || (u < r.a && av === 3)) fill(g, dy, B.rail); else if (g >= WL - 1) fill(g, dy, B.stone); }   // piles in the water, the bank built up
        if (av === 3 && u % 6 === 2) put(x, top, z, B.rail);   // a mooring post
        if (u === r.L && av === 3) fill(top, top + 3, B.rail);
        continue;
      }
      if (u >= -13 && u <= -2 && av <= 5) {   // the kiosk: a plank floor at the jetty's height, plank walls, a counter to the water, the awning over it
        if (g < dy) fill(g, dy, B.stone); put(x, dy, z, B.plank); fill(dy + 1, dy + 14, 0);
        const wall = u === -13 || av === 5 || u === -4, corner = (u === -13 || u === -4) && av === 5, door = av === 5 && v > 0 && u >= -10 && u <= -8;
        if (u >= -13 && u <= -4) {
          if (corner) fill(top, top + 10, B.rail);
          else if (wall && !door) { if (u === -4) { fill(top, top + 4, B.plank); put(x, top + 4, z, B.rail); } else fill(top, top + 10, B.plank); }
          if (u > -13 && u < -4 && av < 5 && u === -12 && av <= 3) fill(top, top + 3, B.rail);   // shelves at the back
          put(x, top + 10, z, B.roof); if (av <= 4 && u > -13 && u < -4) put(x, top + 11, z, B.roof);
          if (u === -4 && av <= 2) put(x, top + 8, z, I.sign);   // the sign over the counter
        }
        if (u >= -3 && u <= -2) put(x, top + 9 - (u + 3), z, ((v + 6) >> 1) & 1 ? I.red : I.white);   // the striped awning over the counter
        if (u === -12 && av <= 3 && av >= 1) for (let k = 0; k < 2; k++) put(x, top + 4 + k * 3, z, I.kay);   // kayaks on the rack inside
      }
    }
    WL = wl0;
  },
  // one column of the slipway: e — cells from its middle (SLIP_W + 1: the kerb), dy — the height of the jetty deck. The top of the ramp is
  // cut into shaped blocks (10_shape.js) like a road that climbs, a smooth surface under the wheels, not a staircase: at each corner the
  // smooth height of the land (Terr.at, as the corners of a road), flush with the water where the land is under it, cut down to a straight
  // slope of one cell in SLIP_K (the top of the jetty deck where u = -8) and built up to it under the water
  slip(L, r, x, z, u, e, dy, put, gh, kp, I) {
    const B = L.B, T = L.T, g = gh(x, z), wl = WL0, hc = this._hc || (this._hc = new Float32Array(40)), u0 = (x - r.x - .5) * r.dx + (z - r.z - .5) * r.dz;   // u of the corner (x, z)
    const S = (cx, cz, uc) => Math.min(Math.max(T.at(cx, cz), wl), dy + 1 - (uc + 8) / SLIP_K);   // the ground (or the water) at a corner, cut down to the slope
    hc[19] = S(x, z, u0); hc[20] = S(x + 1, z, u0 + r.dx); hc[37] = S(x, z + 1, u0 + r.dz); hc[38] = S(x + 1, z + 1, u0 + r.dx + r.dz);
    const lo = Math.min(hc[19], hc[20], hc[37], hc[38]);
    if (u < -28) { kp(x, z, g + 16); return; }   // the way down to it: the ground as it is, nothing wild grows there (a car and its trailer come that way)
    if (lo < wl - 3 && g <= Math.floor(lo)) { if (e <= SLIP_W) kp(x, z, WL0 + 16); return; }   // beyond its end, three cells under the water where the bed is lower (cut into a higher bed): open water, kept clear   // beyond its end, three cells under the water where the bed is lower (cut into a higher bed): open water, kept clear
    let c = 0, y;
    if (e > SLIP_W) y = Math.floor(lo + 1e-3); else { c = Shape.fit(hc, 19); y = Shape.y; }   // the kerb: whole cells; the ramp: solid below y, its shaped top in cell y
    kp(x, z, Math.max(g, y) + 16);   // nothing grows on it or over it
    for (let k = g; k < y - 1; k++) put(x, k, z, B.stone);
    put(x, y - 1, z, e > SLIP_W ? I.kerb : I.conc);
    for (let k = y; k <= Math.max(g, y) + 12; k++) put(x, k, z, k < wl ? B.water : 0);
    if (c) put(x, y, z, Shape.id(L, I.conc, c));
    else if (e > SLIP_W && y >= wl) put(x, y, z, I.kerb);   // a low kerb along it above the water
  },
};
