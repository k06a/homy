// ---------- endless landscape: a deterministic function of the coordinates and the world seed ----------
// Everything is computed with integer hashes: the same world on any device. The unit is a 20 cm cell.
const LSY = 384, LNCY = 24;     // height of the endless world (76.8 m) and the number of chunks vertically
const LG = 64, WL = LG - 4;     // ground level at the house and water level in lakes
function hash2(x, z, s) {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(z | 0, 668265263) ^ Math.imul(s | 0, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
function vnoise(x, z, s) {
  const xi = Math.floor(x), zi = Math.floor(z), fx = x - xi, fz = z - zi, u = fx * fx * (3 - 2 * fx), v = fz * fz * (3 - 2 * fz);
  const a = hash2(xi, zi, s), b = hash2(xi + 1, zi, s), c = hash2(xi, zi + 1, s), d = hash2(xi + 1, zi + 1, s);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
function fbm(x, z, s, oct) { let a = .5, sum = 0, n = 0; for (let i = 0; i < oct; i++) { sum += a * vnoise(x, z, s + i * 17); n += a; a *= .5; x *= 2.03; z *= 2.03; } return sum / n; }
function ridged(x, z, s, oct) { let a = .5, sum = 0, n = 0; for (let i = 0; i < oct; i++) { const v = 1 - Math.abs(2 * vnoise(x, z, s + i * 17) - 1); sum += a * v * v; n += a; a *= .5; x *= 2.1; z *= 2.1; } return sum / n; }
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const dRect = (x, z, x0, z0, x1, z1) => Math.hypot(Math.max(x0 - x, 0, x - x1), Math.max(z0 - z, 0, z - z1));
// the road in front of the lot: along the x axis, endless. The home lot: x ∈ [0, lx), z ∈ [0, lz); the facade faces −z.
const ROAD = { z0: -34, z1: -7, side0: -40, side1: -1 };
const SLOT = 176;   // step of the lots along the street
// zebra crossings: one at every border between street slots (x ≡ 0 mod SLOT), 10 cells wide
const crossAt = x => { const m = ((x % SLOT) + SLOT) % SLOT; return m < 5 || m >= SLOT - 5; };
// biomes. The first six can be chosen for the home surroundings, the others are met while travelling.
const BIOMES = ['meadow', 'snow', 'desert', 'tropic', 'autumn', 'sakura', 'savanna', 'swamp', 'mushroom'];
const BIO = {}; BIOMES.forEach((k, i) => BIO[k] = i);
const BIOME_UI = {
  meadow: ['🌳', tr('Луга', 'Meadows')], snow: ['❄️', tr('Снега', 'Snow')], desert: ['🏜️', tr('Пустыня', 'Desert')], tropic: ['🌴', tr('Тропики', 'Tropics')], autumn: ['🍂', tr('Осень', 'Autumn')],
  sakura: ['🌸', tr('Сакура', 'Sakura')], savanna: ['🦒', tr('Саванна', 'Savanna')], swamp: ['🐸', tr('Болото', 'Swamp')], mushroom: ['🍄', tr('Грибной лес', 'Mushroom forest')],
};
// location of the house: what lies beyond the garden
const SITES = ['town', 'river', 'lake', 'sea', 'cliff', 'forest'];
const SITE_UI = { town: ['🏘️', tr('Улица', 'Street')], river: ['🏞️', tr('У реки', 'By a river')], lake: ['🛶', tr('У озера', 'By a lake')], sea: ['🏖️', tr('У моря', 'By the sea')], cliff: ['⛰️', tr('У скалы', 'By a cliff')], forest: ['🌲', tr('В лесу', 'In a forest')] };
// The location is a set of independent features: a street with next-door neighbours, water beyond the garden (a river, a lake or the sea),
// a cliff with a waterfall, a forest around. `site` is a list of the features that are on; a single name (old saves, the "random" option) is a list of one.
// Only one kind of water fits behind the garden: when several are on, the seed picks one of them.
function siteSet(site, seed) {
  const a = Array.isArray(site) ? site.filter(k => SITES.includes(k)) : [SITES.includes(site) ? site : 'town'];
  const ws = a.filter(k => k === 'river' || k === 'lake' || k === 'sea');
  return { town: a.includes('town'), cliff: a.includes('cliff'), forest: a.includes('forest'), wat: ws.length ? ws[Math.floor(hash2(seed | 0, 4, 5) * ws.length) % ws.length] : '' };
}
// the features that are really there, in the SITES order (for labels)
function siteList(site, seed) { const s = siteSet(site, seed); return SITES.filter(k => s[k] === true || s.wat === k); }
// density of ordinary trees per biome (for meadows it comes from the "forestness")
const TREE_DENS = [0, .3, .035, .34, .34, .3, .07, .2, .16];

class Terr {
  constructor(seed, lx, lz, opt) {
    opt = opt || {};
    this.s = seed | 0; this.lx = lx; this.lz = lz;
    // site — the water beyond the garden ('river' | 'lake' | 'sea' | ''), street / cliff / wood — the other location features
    const ss = siteSet(opt.site, seed); this.site = ss.wat; this.street = ss.town; this.cliff = ss.cliff; this.wood = ss.forest;
    this.hb = BIO[opt.biome] || 0; this.town = opt.town == null ? 1 : opt.town;
    this.bx = opt.bx == null ? Math.round(lx / 2) : opt.bx;       // axis of the back gate: the boardwalk to the water starts there
    const cliff = this.cliff, cw = cliff && this.site ? 300 : 0;   // a cliff together with water: the mountain stands to the side, so that the water stays behind the garden
    // the neighbourhood differs from seed to seed: which side the mountain is on and how far, where the forest across the road lies and how big it is,
    // the size of the lake, how hilly and how wet the land is, how much the river and the shore wind, how many people live around
    const v = k => hash2(this.s, k, 977), ms = v(1) < .5 ? -1 : 1;
    this.ms = cliff ? 1 : ms;
    this.mx = lx / 2 + (cliff ? 60 + cw : ms * (400 + v(2) * 260)); this.mz = lz + (cliff ? 430 : 620 + v(3) * 260);   // the mountain behind the house (right next to it for the "cliff")
    this.fx = lx / 2 - 340 + v(4) * 520; this.fz = -300 - v(5) * 160; this.fr = 280 + v(6) * 200;   // the forest across the road
    this.lkr = .8 + v(7) * .5; this.lkx = this.bx + (v(8) - .5) * 70; this.lkz = lz + 40 + 150 * this.lkr;   // the lake beyond the garden (its near shore stays at the garden)
    this.amp = 80 + v(9) * 70; this.wet = .41 + v(10) * .08; this.wind = .6 + v(11) * .9;
    this.pop = (.45 + v(12) * 1.1) * (this.town > 1 ? 1.3 : 1);   // how lively the street is (see Town)
    this.n0 = -(this.town > 1 ? 4 : 1) - Math.floor(v(14) * 4); this.n1 = (this.town > 1 ? 6 : 3) + Math.floor(v(15) * 4);   // the row of houses near home: from lot n0 to lot n1
    this.dens = this.town > 1 ? .8 + v(13) * .2 : .5 + v(13) * .5;   // share of the lots near home that are built up
    this.falls = new Map(); this.cn = new Map(); this._c = [0, 0, 0, 0];
    // result of the last at() call
    this.h = 0; this.m = 0; this.f = 0; this.flat = 0; this.pool = 0; this.rk = 0; this.b = 0; this.sand = 0; this.sw = 0; this.ds = 0;
    this.home = this.fall(0, 0, true);                 // the waterfall on the slope of the mountain behind the house
    // boardwalk from the back gate: a footbridge over the river, a pier on the lake or the sea
    const z1 = this.site === 'river' ? this.river(this.bx) + 40 : this.site === 'lake' ? lz + 118 : this.site === 'sea' ? this.coast(this.bx) + 46 : 0;
    this.walk = z1 ? { x: this.bx, z0: lz, z1: Math.round(z1), head: this.site !== 'river' } : null;
  }
  bump(x, z, cx, cz, r) { const t = clamp(1 - Math.hypot(x - cx, z - cz) / r, 0, 1); return t * t * (3 - 2 * t); }
  // the climate (temperature, humidity and two "special" noises) changes slowly: computed on a sparse grid and interpolated
  cnode(gx, gz) {
    const k = (gx + 32768) * 65536 + (gz + 32768); let n = this.cn.get(k);
    if (!n) {
      const x = gx * 48, z = gz * 48, s = this.s; n = [fbm(x / 2600, z / 2600, s + 50, 3), fbm(x / 2300, z / 2300, s + 51, 3), fbm(x / 1700, z / 1700, s + 52, 2), fbm(x / 1500, z / 1500, s + 53, 2)];
      if (this.cn.size > 40000) this.cn.clear(); this.cn.set(k, n);
    }
    return n;
  }
  // biome at a point → this.b; plus "swampiness" and "desertness" (smooth, for the shape of the relief)
  biome(x, z) {
    const G = 48, gx = Math.floor(x / G), gz = Math.floor(z / G), fx = x / G - gx, fz = z / G - gz;
    const a = this.cnode(gx, gz), b = this.cnode(gx + 1, gz), c = this.cnode(gx, gz + 1), d = this.cnode(gx + 1, gz + 1), o = this._c;
    for (let i = 0; i < 4; i++) o[i] = (a[i] * (1 - fx) + b[i] * fx) * (1 - fz) + (c[i] * (1 - fx) + d[i] * fx) * fz;
    const j = (vnoise(x / 70, z / 70, this.s + 54) - .5) * .045, t = o[0] + j, w = o[1] - j, v = o[2] + j, u = o[3] - j;
    const hd = Math.hypot(x - this.lx / 2, z - this.lz / 2) + (vnoise(x / 130, z / 130, this.s + 55) - .5) * 240, far = sstep(840, 980, hd);
    let bi;
    if (hd < 900) bi = this.hb;                        // around the house: the chosen nature
    else if (t < .39) bi = 1;
    else if (t > .61) bi = w < .475 ? 2 : w < .53 ? 6 : 3;
    else if (w > .63) bi = 7;
    else if (u > .7) bi = 8;
    else if (v > .65) bi = 5;
    else if (v < .35) bi = 4;
    else bi = 0;
    this.b = bi;
    this.sw = far * sstep(.615, .665, w) * sstep(.38, .42, t) * (1 - sstep(.59, .63, t));
    this.ds = Math.max(this.hb === 2 ? 1 - far : 0, far * sstep(.595, .64, t) * (1 - sstep(.45, .5, w)));
    return bi;
  }
  // 0 at the house → 1 far along the street: the shore and the river come up to the garden but go around the neighbours
  kx(x) { return sstep(20, 170, Math.max(-20 - x, 0, x - this.lx - 20)); }
  coast(x) { const k = this.kx(x); return lerp(this.lz + 58, SLOT + 66, k) + (fbm(x / 260, 7.7, this.s + 70, 2) - .5) * 60 * this.wind * k; }
  river(x) { const k = this.kx(x); return lerp(this.lz + 74, SLOT + 112, k) + (fbm(x / 300, 3.3, this.s + 71, 2) - .5) * 90 * this.wind * k; }
  // "natural" height without buildings and waterfalls (also fills this.m, this.f, this.b, this.sand)
  nat(x, z) {
    const s = this.s, e = fbm(x / 700, z / 700, s + 1, 4), st = this.site;
    let h = LG + (e - this.wet) * this.amp + (fbm(x / 64, z / 64, s + 7, 3) - .5) * 8;
    // random mountains start some distance away from the house; nearby there is only the "home" mountain
    let m = sstep(.56, .76, fbm(x / 2200, z / 2200, s + 20, 3)) * sstep(500, 1100, Math.hypot(x - this.lx / 2, z - this.lz / 2)); m = Math.max(m, this.bump(x, z, this.mx, this.mz, 560));
    this.biome(x, z);
    if (this.sw > 0) h = lerp(h, WL + .6 + (fbm(x / 36, z / 36, s + 57, 2) - .5) * 7, this.sw * .9 * (1 - m));                 // swamp: flat, right at the water
    if (this.ds > 0) h += this.ds * (ridged(x / 120, z / 120, s + 56, 2) * 14 + Math.max(0, WL + 3 - h) * .8);                 // desert: dunes and almost no water
    if (m > 0) h += Math.pow(m, 1.4) * (40 + ridged(x / 420, z / 420, s + 30, 4) * 290);
    const fb = this.bump(x, z, this.fx, this.fz, this.fr);   // the forest across the road from the house: always dry land there
    if (fb > 0 && h < LG + 3) h += (LG + 3 - h) * Math.min(1, fb * 4);
    let f = sstep(.5, .62, fbm(x / 800, z / 800, s + 40, 3)); f = Math.max(f, Math.min(1, fb * 3));
    if (this.wood) f = Math.max(f, Math.min(1, this.bump(x, z, this.lx / 2, this.lz / 2, 1000) * 3));
    f *= 1 - sstep(.3, .7, m);
    this.m = m; this.f = f; this.sand = 0;
    if (st === 'sea') {            // the sea beyond the garden: a beach, then depth; mountains remain as islands
      const dz = z - this.coast(x);
      if (dz > -100) {
        const mk = sstep(-100, -50, dz) * (1 - sstep(.12, .4, m)) * (1 - sstep(2800, 3200, dz)) * this.near(x);
        if (mk > 0) { h = lerp(h, dz < 0 ? WL + 1.5 - dz / 60 * 2.6 : Math.max(WL - 42, WL + 1.5 - dz * .18), mk); if (mk > .5 && dz > -64 && dz < 40) this.sand = 1; }
      }
    } else if (st === 'lake') {    // a lake with a sandy shore
      const d = (Math.hypot(x - this.lkx, z - this.lkz) + (vnoise(x / 40, z / 40, s + 72) - .5) * 24) / this.lkr;
      if (d < 225) { h = lerp(h, d < 150 ? Math.max(WL - 16, WL + 1 - (150 - d) * .22) : WL + 1 + (d - 150) * .06, 1 - sstep(160, 225, d)); if (d < 162) this.sand = 1; }
    } else if (st === 'river') {   // a river in a wide valley; it fades out in the mountains
      const d = Math.abs(z - this.river(x));
      if (d < 95) { const k = d / 20, mk = (1 - sstep(25, 95, d)) * (1 - sstep(.1, .35, m)) * this.near(x); h = lerp(h, d < 20 ? WL - .5 - 7 * (1 - k * k) : WL - .5 + (d - 20) * .07, mk); if (d < 25 && mk > .5) this.sand = 1; }
    }
    return h;
  }
  // 1 near the home → 0 far along the street: the chosen location (sea, river) only shapes the neighbourhood,
  // the rest of the world depends on the seed alone
  near(x) { return 1 - sstep(1100, 1700, Math.abs(x - this.lx / 2)); }
  // is there a building on this street slot? The home neighbourhood follows the "Neighbours" option,
  // further away towns come and go along the street depending on the seed only
  built(i) {
    if (i === 0) return false;
    // near home: how far the row of houses reaches and how many gaps it has depends on the seed; the grocery two lots down is always there
    const n0 = this.n0, n1 = this.n1;
    if (i >= n0 && i <= n1) return !!this.town && (i === 1 || i === -1 ? this.street : i === 2 || hash2(i, 16, this.s + 977) < this.dens);
    if (Math.abs(i) < 10) return false;
    const v = Math.floor(i / 16), k = ((i % 16) + 16) % 16; return k < 3 + Math.floor(hash2(v, 7, this.s + 90) * 6);
  }
  // flatness: 1 — a level area at LG (lot, road, town)
  flatAt(x, z) {
    let fl = 1 - sstep(0, 70, dRect(x, z, -20, -44, this.lx + 20, this.lz + 20));
    fl = Math.max(fl, 1 - sstep(0, 46, dRect(x, z, -1e9, ROAD.side0 - 2, 1e9, 2)));
    if (z > -80 && z < SLOT + 80) { const i = Math.floor(x / SLOT); for (let k = i - 1; k <= i + 1; k++) if ((k === 0 && this.street) || this.built(k)) fl = Math.max(fl, 1 - sstep(0, 60, dRect(x, z, k * SLOT, 0, k * SLOT + SLOT, SLOT))); }
    return fl;
  }
  // waterfall: a rock ledge with a stream and a pool. One per 900×900 "square" in the mountains (+ the home one on the nearest mountain)
  fall(gx, gz, home) {
    const key = home ? 'h' : gx + ',' + gz; let w = this.falls.get(key); if (w !== undefined) return w;
    let x, z;
    if (home) { const st = this.site; x = Math.round(this.cliff ? this.mx + 16 : this.mx - this.ms * (st === 'sea' ? 150 : 250)); z = Math.round(this.cliff ? this.lz + 150 : this.mz - (st === 'sea' ? 250 : 330)); }
    else { x = Math.round((gx + .2 + hash2(gx, gz, this.s + 61) * .6) * 900); z = Math.round((gz + .2 + hash2(gx, gz, this.s + 62) * .6) * 900); }
    const base = Math.max(WL, Math.round(this.nat(x, z)));
    w = !home && (this.m < .5 || hash2(gx, gz, this.s + 63) > .65 || this.flatAt(x, z) > 0) ? null : { x, z, base, top: Math.min(LSY - 40, base + 110 + Math.floor(hash2(gx, gz, this.s + 64) * 60)), half: 30 };
    this.falls.set(key, w); return w;
  }
  fallNear(x, z) {
    const h = this.home; if (h && Math.abs(x - h.x) < 80 && z > h.z - 60 && z < h.z + 90) return h;
    const gx = Math.floor(x / 900), gz = Math.floor(z / 900), w = this.fall(gx, gz, false);
    return w && Math.abs(x - w.x) < 80 && z > w.z - 60 && z < w.z + 90 ? w : null;
  }
  // final surface height (fractional) + this.m/f/b/flat/pool/rk/sand
  at(x, z) {
    let h = this.nat(x, z);
    const fl = this.flatAt(x, z); this.flat = fl; this.pool = 0; this.rk = 0;
    if (fl > 0) { h = h + (LG - h) * fl; if (fl > .97) this.sand = 0; }
    else {
      const w = this.fallNear(x, z);
      if (w) { const m = this.m, f = this.f, b = this.b, sd = this.sand, dx = Math.abs(x - w.x);
        if (z >= w.z && z < w.z + 56 && dx <= w.half) { const t = w.top - (dx < 5 ? 3 : 0) + (dx < 5 ? 0 : hash2(x >> 2, z >> 2, 5) * 4 | 0); if (t > h) { h = t; this.rk = 1; } }     // the rock ledge (the channel at the top is 3 lower)
        const pd = Math.hypot(x - w.x, z - (w.z - 18)); if (pd < 20) { h = Math.min(h, w.base - 7 + sstep(12, 20, pd) * 7); this.pool = w.base - 1; this.rk = 1; }  // the stone pool
        this.m = m; this.f = f; this.b = b; this.sand = this.rk ? 0 : sd; }
    }
    this.h = h; return h;
  }
  // giant trees (giant mushrooms in the mushroom forest) around a column: a 56×56 grid, at most one per cell
  giants(x0, z0, x1, z1, out) {
    const G = 56, R = 84, s = this.s;
    for (let gz = Math.floor((z0 - R) / G); gz <= Math.floor((z1 + R) / G); gz++) for (let gx = Math.floor((x0 - R) / G); gx <= Math.floor((x1 + R) / G); gx++) {
      const r = hash2(gx, gz, s + 101), x = Math.floor((gx + .15 + hash2(gx, gz, s + 102) * .7) * G), z = Math.floor((gz + .15 + hash2(gx, gz, s + 103) * .7) * G);
      const h = this.at(x, z), b = this.b;
      if (this.flat > 0 || h < WL + 3 || this.m > .45 || this.pool || this.sand) continue;
      if (b === 8 ? r > .3 : (b === 1 || b === 2 || b === 6 || b === 7 || r > this.f * .92)) continue;
      const H = (b === 8 ? 60 : 110) + Math.floor(hash2(gx, gz, s + 104) * (b === 8 ? 70 : 95)), rad = H * .38;
      if (x + rad < x0 || x - rad > x1 || z + rad < z0 || z - rad > z1) continue;
      out.push({ x, z, y: Math.floor(h), H, r: 4 + hash2(gx, gz, s + 105) * 3.5, seed: (gx * 73856093) ^ (gz * 19349663) ^ s, kind: hash2(gx, gz, s + 106) < .3 ? 1 : 0, b });
    }
    return out;
  }
  // cloud-like crowns of a giant tree: [cx, cy, cz, rx, ry] (ellipsoids, rz = rx)
  clumps(t) {
    const R = RNG(t.seed), n = 6 + R.int(0, 3), out = [];
    for (let i = 0; i < n; i++) {
      const a = i / n * TAU + R() * .8, rho = i === 0 ? 0 : t.H * (.07 + R() * .12), rx = t.H * (.13 + R() * .07);
      out.push([t.x + Math.cos(a) * rho, t.y + t.H * (.72 + (i === 0 ? .14 : R() * .2 - .06)), t.z + Math.sin(a) * rho, rx, rx * (.62 + R() * .2)]);
    }
    return out;
  }
  // ordinary trees, cacti, palms, mushrooms: a 30×30 grid. b — biome, palm — a palm on the beach
  smalls(x0, z0, x1, z1, out) {
    const G = 30, R = 12, s = this.s;
    for (let gz = Math.floor((z0 - R) / G); gz <= Math.floor((z1 + R) / G); gz++) for (let gx = Math.floor((x0 - R) / G); gx <= Math.floor((x1 + R) / G); gx++) {
      const r = hash2(gx, gz, s + 111), x = Math.floor((gx + .1 + hash2(gx, gz, s + 112) * .8) * G), z = Math.floor((gz + .1 + hash2(gx, gz, s + 113) * .8) * G);
      const h = this.at(x, z), b = this.b, beach = this.sand && (b === 0 || b === 2 || b === 3 || b === 6);
      if (this.flat > 0 || h < WL + 2 || this.m > .5 || this.pool) continue;
      if (this.sand ? !beach || r > .16 : r > (b ? TREE_DENS[b] : .1 + this.f * .35)) continue;
      out.push({ x, z, y: Math.floor(h), H: 12 + Math.floor(hash2(gx, gz, s + 114) * 26), k: Math.floor(hash2(gx, gz, s + 115) * 5), seed: (gx * 83492791) ^ (gz * 19349663) ^ s, b, palm: beach || (b === 2 && h < WL + 5) ? 1 : 0 });
    }
    return out;
  }
}
