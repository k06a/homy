// ---------- crags: a lone mountain on a calm plain, slabs of tilted rock standing out of the ground ----------
// What is unexpected is a contrast, not a size: the same peak in a range is one of many, and on a plain it is seen for a kilometre. So a
// crag is a landform of the sparse grid of 31_terrforms.js (FORM_G, one roll per cell) that takes a cell to itself and stands only where
// the land around is calm (Terr.calm: no range, no table land, no sea, no river, no other landform within its reach). It is a rule
// over the height like every landform, so the voxels, the far cubes, the map, the towns and the roads all see the same body.
//   t 5, a lone mountain (Terr.crag makes it, Terr.cragUp is its height), by the nature of the place:
//     dome    a bornhardt: a bare round back of rock that meets the plain at a sharp angle, with gullies down its flanks;
//     horn    a pyramid of three or four faces between sharp edges, steeper towards the top, with snow on it;
//     butte   a tower of layered rock with a level top on a skirt of its own rubble;
//     tower   the towers of a karst: a group of steep stones with green tops and ways between them;
//   t 6, slabs: the hard beds of tilted strata that outlived the soft ones between them (a hogback, a row of flatirons). All slabs of a
//     group dip one way at one angle, for they are layers of one bed. A slab is a plate: its back is a slope a person can walk up, its
//     front hangs over the ground. The height holds the back; the room under the front (T.so, T.sb, T.st) is left out of the voxels by
//     Land.genSlabs and of the far tiles by lodData, where the whole slab stands as it was made (Terr.slabOpen).
// A settlement is founded beside a crag, never on it (Terr.cragBy, asked by Settle.look): levelled ground would cut it down. A city, which
// fills its cell of the lattice of settlements, has no room beside it: there the crag gives way.
// What a crag tells the generator about a point: cr — its kind, sf — a stone standing free (a cave takes no side of it for a hill), lf — 1
// red rock, fk — bare rock; so — the slab group over the point, sj — which of its slabs, sb — the ground under it, su — its height over that ground, st — how thick it is upright.
const CRAG = { HOME: 1300, SLAB: .55, WOOD: 90 };   // WOOD: how far from a crag the wood is back to itself: a landmark behind trees is none
const CRAG_UI = { dome: ['🗿', tr('каменный купол', 'rock dome')], horn: ['🏔️', tr('одинокая гора', 'lone peak')], butte: ['🏜️', tr('столовая скала', 'butte')], tower: ['⛰️', tr('каменные башни', 'stone towers')], slab: ['🪨', tr('каменные плиты', 'rock slabs')] };
// the kinds of a lone mountain by the nature of the place: [share up to, kind]…; none in a swamp (its ground lies at the water)
const CRAG_BY = [[[.4, 'horn'], [.7, 'dome'], [1, 'tower']], [[.65, 'horn'], [1, 'dome']], [[.6, 'butte'], [1, 'dome']], [[.75, 'tower'], [1, 'dome']], [[.5, 'horn'], [1, 'dome']], [[.55, 'tower'], [1, 'horn']], [[.45, 'butte'], [1, 'dome']], null, [[1, 'tower']]];
Object.assign(Terr.prototype, {
  // is the land at (x, z) a plain of the open country: no mountain, no table land, no sea or island near, no water of a river or a stream
  calm(x, z, r) {
    const s = this.s; if (fbm(x / 2200, z / 2200, s + 20, 3) > .575 || fbm(x / 3200, z / 3200, s + 110, 3) > .605) return false;
    if (!this.geo) return true; if (this.geoE(x, z) < .035 || this.isleAt(x, z)) return false;
    // (Terr.geo leaves what it found in the point in hand: put back. Asked with a hill's m, so it looks for no oxbow, which asks the landforms)
    const a = this.gco, b = this.grd, c = this.grw, d = this.gs, e = this.gsd, g = this.gm, i = this.gtd, j = this.gtw, k = this.ilf, l = this.ick, m = this.igf;
    this.geo(x, z, LG + 40, .26); const ok = this.grd > this.grw + r && this.gtd > r;
    this.gco = a; this.grd = b; this.grw = c; this.gs = d; this.gsd = e; this.gm = g; this.gtd = i; this.gtw = j; this.ilf = k; this.ick = l; this.igf = m;
    return ok;
  },
  // does the broad shape of the plain (as Terr.nat has it) lie over the water at (x, z): ponds stand where it is low
  dryAt(x, z) { return LG + (fbm(x / 700, z / 700, this.s + 1, 4) - this.wet) * this.amp > WL0 + 5; },
  // The crag of cell (i, j) of the sparse grid, or null. Two of a kind side by side would be a range and no surprise: of the cells that
  // could have a mountain (or slabs) only the one whose dice are the highest of the cells around has it (Luby's rule, docs/WORLDGEN.md).
  crag(i, j) {
    const f = this.cragCan(i, j); if (!f) return null;
    for (let b = -1; b < 2; b++) for (let a = -1; a < 2; a++) if (a || b) { const o = this.cragCan(i + a, j + b); if (o && o.t === f.t && (o.pr > f.pr || o.pr === f.pr && (a > 0 || !a && b > 0))) return null; }
    return f;
  },
  cragCan(i, j) {
    const C = this.crc || (this.crc = new Map()), key = (i + 32768) * 65536 + (j + 32768); let f = C.get(key);
    if (f === undefined) { if (C.size > 20000) C.clear(); const q = this.q; this.q = 0; f = hash2(i, j, this.s + 120) < .035 ? null : this.cragMake(i, j, n => hash2(i, j, this.s + 120 + n)); this.q = q; C.set(key, f); }   // (a volcano has its cell to itself; kept for the cell, so worked out at full detail whoever asks first: the big map asks at a scale of its own)
    return f;
  },
  // what the dice h of the cell put there, or null where the place is not calm
  cragMake(i, j, h) {
    const G = FORM_G, x = Math.round((i + .25 + h(31) * .5) * G), z = Math.round((j + .25 + h(32) * .5) * G), sd = (h(33) * 1e6) | 0, bi = this.biomeOf(x, z);
    if (!CRAG_BY[bi]) return null;
    const f = h(34) < CRAG.SLAB ? this.mkSlabs(x, z, bi, sd) : this.mkMount(x, z, bi, h(35), sd), R = f.R, H = this.hp;
    if (Math.hypot(x - this.lx / 2, z - this.lz / 2) < CRAG.HOME + R || Math.abs(z + 20) < 340 + R) return null;   // the home and the endless street keep their land (the road to town makes its own way: Terr.form fades every landform beside it)
    if (H && Math.hypot(x - H.x, z - H.z) < H.r + R) return null;
    // (a city fills its cell of the lattice of settlements and could not stand beside a crag: the crag gives way. By the ranks alone, which ask no land; towns and villages have room to move)
    if (typeof Settle !== 'undefined' && Settle.on) for (let c = Math.floor((z - R) / ST_G); c <= Math.floor((z + R) / ST_G); c++) for (let a = Math.floor((x - R) / ST_G); a <= Math.floor((x + R) / ST_G); a++) if (Settle.kmax(this, a, c) === 2) return null;
    for (const F of this.hfm) if (Math.hypot(x - F.x, z - F.z) < R + (F.t === 0 ? F.R : F.t === 1 ? F.R * 2.7 : F.L)) return null;   // (the landforms of the "Relief" option)
    for (let b = -1; b < 2; b++) for (let a = -1; a < 2; a++) if (a || b) {   // another landform of the cells around rolled its ground here (its roll, whether it came to be or not)
      const p = n => hash2(i + a, j + b, this.s + 120 + n), near = (n, u, w, r) => Math.hypot((i + a + u + p(n) * w) * G - x, (j + b + u + p(n + 1) * w) * G - z) < r + R + 20;
      if (p(0) < .035 && near(1, .2, .6, 560) || p(5) < .26 && near(1, .2, .6, p(6) < .6 ? 60 : 280) || p(9) < .2 && near(12, .25, .5, 330 + p(11) * 200)) return null;
    }
    if (!this.calm(x, z, R + 40)) return null;
    for (let a = 0; a < 8; a++) if (!this.calm(x + Math.cos(a * TAU / 8) * R * 1.5, z + Math.sin(a * TAU / 8) * R * 1.5, 30)) return null;
    if (f.t === 6) for (let a = 0; a < 9; a++) if (!this.dryAt(x + (a && Math.cos(a * TAU / 8)) * R * .8, z + (a && Math.sin(a * TAU / 8)) * R * .8)) return null;   // (a slab has its foot on dry ground)
    f.pr = h(36); return f;
  },
  // a lone mountain: H high, its body a along (ax, az) and b across, R its reach
  mkMount(x, z, bi, r, sd) {
    const v = n => hash2(sd, n, 17), k = CRAG_BY[bi].find(q => r <= q[0])[1], an = v(1) * Math.PI, dry = bi === 2 || bi === 6 ? 1 : 0;
    const f = { t: 5, k, x, z, ax: Math.cos(an), az: Math.sin(an), a: 0, b: 0, H: 0, R: 0, sd, red: dry };
    if (k === 'dome') { f.a = 110 + v(2) * 90; f.b = f.a * (.55 + .3 * v(3)); f.H = 80 + v(4) * 65; f.R = f.a * 1.12; }
    else if (k === 'horn') { f.a = f.b = 170 + v(2) * 80; f.H = 175 + v(4) * 60; f.n = v(3) < .5 ? 3 : 4; f.R = f.a * 1.1; }
    else if (k === 'butte') { f.a = 46 + v(2) * 44; f.b = f.a * (.5 + .4 * v(3)); f.H = 105 + v(4) * 60; f.sk = 80 + v(5) * 30; f.R = f.a * 1.1 + f.sk; }
    else {   // the towers: each a stone of its own, a way at least between two of them
      const S = f.S = [], FR = 120 + v(2) * 70, n = 5 + Math.floor(v(3) * 5);
      for (let t = 0; t < 50 && S.length < n * 4; t++) { const u = v(20 + t * 4) * TAU, d = Math.sqrt(v(21 + t * 4)) * FR, r1 = 17 + v(22 + t * 4) * 19, sx = Math.round(x + Math.cos(u) * d), sz = Math.round(z + Math.sin(u) * d);
        let ok = 1; for (let q = 0; q < S.length && ok; q += 4) if (Math.hypot(S[q] - sx, S[q + 1] - sz) < (S[q + 2] + r1) * 1.15 + 10) ok = 0;
        if (ok) S.push(sx, sz, r1, (62 + v(23 + t * 4) * 62) * (1.25 - .5 * d / FR) * (.75 + r1 / 72)); }
      f.a = f.b = FR; f.H = 150; f.R = FR + 44;
    }
    return f;
  },
  // a group of slabs of one bed: u runs up the dip (ax, az), v along the strike; tn — the tangent of the dip (30 to 58 degrees);
  // S = [u of the foot, v of the middle, half width, height, thickness across the bed, …]. One great slab, a row side by side (flatirons) or beds one behind another
  mkSlabs(x, z, bi, sd) {
    const v = n => hash2(sd, n, 19), an = v(1) * TAU, tn = .58 + v(2) * v(2) * 1.02, sty = v(3), S = [], n = sty < .3 ? 1 : 3 + Math.floor(v(4) * 4), row = sty < .68; let R = 0;
    for (let t = 0; t < 40 && S.length < n * 5; t++) {
      const i = S.length / 5, big = i === 0, H = (big ? 48 + v(10 + t * 5) * 40 : 22 + v(10 + t * 5) * 34), W = H * (.5 + v(11 + t * 5) * .5) + 6, L = H / tn, sg = i & 1 ? 1 : -1, j = (i + 1) >> 1;
      const u = big ? -L / 2 : row ? S[0] + (v(12 + t * 5) - .5) * 26 : S[0] + sg * j * (60 + v(12 + t * 5) * 34), w = big ? 0 : row ? sg * (S[2] + W * .9 + (j - 1) * 62 + v(13 + t * 5) * 14) : (v(13 + t * 5) - .5) * 80;
      let ok = 1; for (let q = 0; q < S.length && ok; q += 5) if (u < S[q] + S[q + 3] * 1.2 / tn + 12 && u + L * 1.2 + 12 > S[q] && Math.abs(w - S[q + 1]) < (W + S[q + 2]) + 3) ok = 0;   // (a slab stands on its own ground: none in the shade of another's front)
      if (!ok) continue; S.push(u, w, W, H, 7 + H * .07 + v(14 + t * 5) * 3);
      for (const a of [u, u + L * 1.2]) for (const b of [w - W, w + W]) R = Math.max(R, Math.hypot(a, b));
    }
    return { t: 6, k: 'slab', x, z, ax: Math.cos(an), az: Math.sin(an), tn, S, R: Math.ceil(R + 4), sd, red: bi === 2 || bi === 6 ? 1 : 0, op: [] };
  },
  // the height with the crag f on it (called by Terr.form); kk — how much of the landforms this place takes
  cragUp(f, x, z, h, kk, wl) {
    const dx = x - f.x, dz = z - f.z, B = f.R + CRAG.WOOD; if (dx > B || dx < -B || dz > B || dz < -B || kk <= 0) return h;
    { const e = Math.hypot(dx, dz) - f.R; if (e >= CRAG.WOOD) return h; this.bare = Math.max(this.bare, (f.k === 'tower' || f.k === 'horn' ? .7 : .97) * sstep(CRAG.WOOD, 14, e)); if (e > 12) return h; }   // (some trees on the green tops and the lower slopes)
    const u = dx * f.ax + dz * f.az, v = dz * f.ax - dx * f.az, sd = f.sd;
    if (f.t === 6) {
      if (kk < 1 || h < wl + 3) return h; const S = f.S, tn = f.tn;
      for (let j = 0; j < S.length; j += 5) {
        const p = u - S[j], q = (v - S[j + 1]) / S[j + 2]; if (p <= 0 || q <= -1 || q >= 1) continue;
        // the crest: a triangle with a blunt top, broken along the joints of the bed; the edge depends on v alone, so every cell of the plate has the plate below it down to the ground
        const c = S[j + 3] * (1 - Math.pow(Math.abs(q), 1.7)) * (.86 + .28 * vnoise(v / 9, 4.4, sd + j)), up = p * tn; if (up > c || up < 1) continue;
        const flake = vnoise(u / 13, v / 8, sd + 60 + j) > .66 ? 1.5 : 0;   // a thin layer gone from the back
        this.so = f; this.sj = j / 5; this.sb = h; this.st = S[j + 4] * Math.sqrt(1 + tn * tn) - flake; this.su = up - flake; this.sf = 1; this.fk = 1; this.cr = 'slab'; if (f.red) this.lf = 1; else this.lf = 0;
        return h + up - flake;
      }
      return h;
    }
    let up = 0, rock = 1, mm = .5; const k = f.k;
    if (k === 'tower') { const S = f.S; rock = 0; mm = .21;   // (their tops are green: no height of a mountain's bare rock)
      for (let j = 0; j < S.length; j += 4) { const tx = x - S[j], tz = z - S[j + 1], r = S[j + 2]; if (tx > r * 1.2 || tx < -r * 1.2 || tz > r * 1.2 || tz < -r * 1.2) continue;
        const t = Math.hypot(tx, tz) / (r * (.84 + .32 * vnoise(x / 8, z / 8, sd + j))); if (t >= 1) continue; const y = S[j + 3] * Math.pow(1 - t * t * t, .55); if (y > up) { up = y; rock = t > .5 ? 1 : 0; } }
      if (up <= 0) return h; this.sf = 1;
    } else {
      const d0 = Math.hypot(u / f.a, v / f.b), ca = d0 ? u / f.a / d0 : 1, sa = d0 ? v / f.b / d0 : 0;
      if (k === 'dome') {
        const d = d0 / (.86 + .24 * vnoise(ca * 1.3 + 5, sa * 1.3 + 5, sd)); if (d >= 1) return h;
        up = f.H * Math.pow(1 - Math.pow(d, 2.3), .6); up -= Math.min(up * .5, 7 * sstep(.62, .8, vnoise(ca * 9 + 20, sa * 9 + 20, sd + 1)) * sstep(.25, .6, d));   // the gullies rain cut down its flanks
        up += (vnoise(x / 26, z / 26, sd + 2) - .5) * 5 * (1 - d);
      } else if (k === 'horn') {
        let e = 0; for (let i = 0; i < f.n; i++) { const a = i * TAU / f.n + (hash2(sd, i, 21) - .5) * .5, w = (u * Math.cos(a) + v * Math.sin(a)) / (f.a * (.62 + .22 * hash2(sd, i, 22))); if (w > e) e = w; }
        const rib = ridged(x / 64, z / 64, sd + 4, 3, this.oc(64, 3, 2.1)), d = e * .8 + d0 * .2 + (fbm(x / 80, z / 80, sd + 3, 4, this.oc(80, 4, 2.03)) - .5) * .34 * sstep(0, .25, d0); if (d >= 1) return h; const t = 1 - Math.max(0, d);
        up = f.H * (.3 * t * t + .42 * Math.pow(t, 1.25) + .28 * t * t * t) + (rib - .45) * 70 * t * (1 - .5 * t) * sstep(0, .25, d); if (up <= 0) return h;   // (ribs run up its faces, gullies between them; a softer foot)
        rock = t > .3 + .5 * (.6 - rib) + .2 * (vnoise(x / 23, z / 23, sd + 5) - .5) ? 1 : 0; mm = sstep(0, .25, t);   // the rock reaches down along the ribs, the grass climbs the gullies
      } else {   // butte
        const r = Math.hypot(u, v), rc = d0 ? r / d0 * (.88 + .16 * vnoise(ca * 1.7 + 5, sa * 1.7 + 5, sd) + .1 * vnoise(ca * 7 + 20, sa * 7 + 20, sd + 1)) : f.b, o = r - rc;   // o: how far out of the foot of the tower's wall
        const skirt = f.H * .42, sk = f.sk * (.8 + .4 * vnoise(ca * 2.5 + 9, sa * 2.5 + 9, sd + 2));
        if (o >= sk) return h;
        if (o < 0) up = f.H * (o < -3.5 ? 1 : .8) + (vnoise(x / 18, z / 18, sd + 3) - .5) * 5;   // the wall, a ledge under its rim
        else { const t = 1 - o / sk; up = skirt * t * (.45 + .55 * t) + (vnoise(x / 11, z / 11, sd + 4) - .5) * 6 * t; rock = 0; mm = .35; if (up < 0) up = 0; }
      }
    }
    if (f.red) this.lf = 1; else this.lf = 0; if (rock) this.fk = 1; this.cr = k; this.fm = Math.max(this.fm, mm); return h + up * kk;
  },
  // Does slab n of the group f stand as it was made: nothing levelled, cut or built over any part of it (a road, a town, a runway, a spring)?
  // Only then is its front cut free: a plate that lost its foot to an earthwork would hang in the air. Asked once and kept with the form.
  slabOpen(f, n) {
    if (f.op[n] !== undefined) return f.op[n];
    const q = this.q, S = f.S, j = n * 5, L = S[j + 3] * 1.14 / f.tn, W = S[j + 2], P = []; let any = 0, x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9; f.op[n] = 0;
    for (let a = 1; a <= L; a += 3) for (let b = -W; b <= W; b += 4) { const u = S[j] + a, v = S[j + 1] + b, x = Math.round(f.x + u * f.ax - v * f.az), z = Math.round(f.z + u * f.az + v * f.ax); P.push(x, z); if (x < x0) x0 = x; if (x > x1) x1 = x; if (z < z0) z0 = z; if (z > z1) z1 = z; }
    this.q = 0; this.colBegin(x0, z0, x1, z1);
    try {
      let ok = true; for (let i = 0; i < P.length && ok; i += 2) { this.at(P[i], P[i + 1]); const so = this.so; this.so = null; this.cragUp(f, P[i], P[i + 1], LG, 1, 0); if (so) any = 1; else if (this.so) ok = false; }   // (the rule puts the plate here, and it is not here)
      if (ok && any) f.op[n] = 1;
    } finally { this.colEnd(); this.q = q; }
    return f.op[n];
  },
  // does something hang over the land within r of (x, z): the deck of the bridge by the lot, a slab. Nothing grows, digs in or is built there
  over(x, z, r) { return this.deck(x, z, r) || this.slabBy(x, z, r); },
  slabBy(x, z, r) {
    const G = FORM_G; if (this.gw < CRAG_GW) return false;
    for (const f of this.forms(Math.floor(x / G), Math.floor(z / G))) { if (f.t !== 6 || Math.hypot(f.x - x, f.z - z) > f.R + r) continue;
      const S = f.S, u = (x - f.x) * f.ax + (z - f.z) * f.az, v = (z - f.z) * f.ax - (x - f.x) * f.az;
      for (let j = 0; j < S.length; j += 5) if (u > S[j] - r && u < S[j] + S[j + 3] * 1.14 / f.tn + r && Math.abs(v - S[j + 1]) < S[j + 2] + r) return true; }
    return false;
  },
  // does a crag reach into the disc of radius r around (x, z)
  cragBy(x, z, r) {
    const G = FORM_G, m = r + 300; if (this.gw < CRAG_GW) return false;
    for (let gz = Math.floor((z - m) / G); gz <= Math.floor((z + m) / G); gz++) for (let gx = Math.floor((x - m) / G); gx <= Math.floor((x + m) / G); gx++) for (const f of this.forms(gx, gz)) if (f.t > 4 && Math.hypot(f.x - x, f.z - z) < r + f.R) return true;
    return false;
  },
  // (the slabs that reach into a rectangle are looked at before its points are asked: Terr.slabOpen asks points of its own)
  slabsOpen(x0, z0, x1, z1) {
    const G = FORM_G; if (this.gw < CRAG_GW) return;
    for (let gz = Math.floor(z0 / G); gz <= Math.floor(z1 / G); gz++) for (let gx = Math.floor(x0 / G); gx <= Math.floor(x1 / G); gx++) for (const f of this.forms(gx, gz)) if (f.t === 6 && f.x + f.R >= x0 && f.x - f.R <= x1 && f.z + f.R >= z0 && f.z - f.R <= z1) for (let n = 0; n < f.S.length / 5; n++) this.slabOpen(f, n);
  },
});
