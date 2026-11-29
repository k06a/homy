// ---------- бесконечный ландшафт: детерминированная функция от координат и зерна мира ----------
// Всё считается целочисленными хэшами — один и тот же мир на любом устройстве. Единица — клетка 20 см.
const LSY = 384, LNCY = 24;     // высота бесконечного мира (76.8 м) и число чанков по вертикали
const LG = 64, WL = LG - 4;     // уровень земли у дома и уровень воды в озёрах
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
// дорога перед участком: вдоль оси x, бесконечная. Участок дома: x ∈ [0, lx), z ∈ [0, lz); фасад смотрит на −z.
const ROAD = { z0: -34, z1: -7, side0: -40, side1: -1 };
const SLOT = 176;   // шаг участков вдоль улицы

class Terr {
  constructor(seed, lx, lz) {
    this.s = seed | 0; this.lx = lx; this.lz = lz;
    this.mx = lx / 2 + 520; this.mz = lz + 720;        // гора за домом
    this.fx = lx / 2 - 160; this.fz = -360;            // лес через дорогу
    this.falls = new Map();
    // результат последнего вызова at()
    this.h = 0; this.m = 0; this.f = 0; this.flat = 0; this.pool = 0; this.rk = 0;
    this.home = this.fall(0, 0, true);                 // водопад на склоне горы за домом
  }
  bump(x, z, cx, cz, r) { const t = clamp(1 - Math.hypot(x - cx, z - cz) / r, 0, 1); return t * t * (3 - 2 * t); }
  // «природная» высота без построек и водопадов (также заполняет this.m, this.f)
  nat(x, z) {
    const s = this.s, e = fbm(x / 700, z / 700, s + 1, 4);
    let h = LG + (e - .45) * 110 + (fbm(x / 64, z / 64, s + 7, 3) - .5) * 8;
    let m = sstep(.56, .76, fbm(x / 2200, z / 2200, s + 20, 3)); m = Math.max(m, this.bump(x, z, this.mx, this.mz, 560));
    if (m > 0) h += Math.pow(m, 1.4) * (40 + ridged(x / 420, z / 420, s + 30, 4) * 290);
    const fb = this.bump(x, z, this.fx, this.fz, 380);   // лес через дорогу от дома: там всегда суша
    if (fb > 0 && h < LG + 3) h += (LG + 3 - h) * Math.min(1, fb * 4);
    let f = sstep(.5, .62, fbm(x / 800, z / 800, s + 40, 3)); f = Math.max(f, Math.min(1, fb * 3)) * (1 - sstep(.3, .7, m));
    this.m = m; this.f = f;
    return h;
  }
  // есть ли на этом слоте улицы постройка (город из нескольких участков, потом природа)
  built(i) { if (i === 0) return false; if (i >= -3 && i <= 5) return true; const v = Math.floor(i / 16), k = ((i % 16) + 16) % 16; return k < 3 + Math.floor(hash2(v, 7, this.s + 90) * 5); }
  // выровненность: 1 — ровная площадка на уровне LG (участок, дорога, город)
  flatAt(x, z) {
    let fl = 1 - sstep(0, 70, dRect(x, z, -20, -44, this.lx + 20, this.lz + 20));
    fl = Math.max(fl, 1 - sstep(0, 46, dRect(x, z, -1e9, ROAD.side0 - 2, 1e9, 2)));
    if (z > -80 && z < SLOT + 80) { const i = Math.floor(x / SLOT); for (let k = i - 1; k <= i + 1; k++) if (k === 0 || this.built(k)) fl = Math.max(fl, 1 - sstep(0, 60, dRect(x, z, k * SLOT, 0, k * SLOT + SLOT, SLOT))); }
    return fl;
  }
  // водопад: скала-уступ с потоком и чашей. Один на «квадрат» 900×900 в горах (+ домашний на ближайшей горе)
  fall(gx, gz, home) {
    const key = home ? 'h' : gx + ',' + gz; let w = this.falls.get(key); if (w !== undefined) return w;
    let x, z;
    if (home) { x = Math.round(this.mx - 250); z = Math.round(this.mz - 330); }
    else { x = Math.round((gx + .2 + hash2(gx, gz, this.s + 61) * .6) * 900); z = Math.round((gz + .2 + hash2(gx, gz, this.s + 62) * .6) * 900); }
    const base = Math.round(this.nat(x, z));
    w = !home && (this.m < .5 || hash2(gx, gz, this.s + 63) > .65 || this.flatAt(x, z) > 0) ? null : { x, z, base, top: Math.min(LSY - 40, base + 110 + Math.floor(hash2(gx, gz, this.s + 64) * 60)), half: 30 };
    this.falls.set(key, w); return w;
  }
  fallNear(x, z) {
    const h = this.home; if (h && Math.abs(x - h.x) < 80 && z > h.z - 60 && z < h.z + 90) return h;
    const gx = Math.floor(x / 900), gz = Math.floor(z / 900), w = this.fall(gx, gz, false);
    return w && Math.abs(x - w.x) < 80 && z > w.z - 60 && z < w.z + 90 ? w : null;
  }
  // итоговая высота поверхности (дробная) + this.m/f/flat/pool
  at(x, z) {
    const m0 = this.m, f0 = this.f; let h = this.nat(x, z);
    const fl = this.flatAt(x, z); this.flat = fl; this.pool = 0; this.rk = 0;
    if (fl > 0) h = h + (LG - h) * fl;
    else {
      const w = this.fallNear(x, z);
      if (w) { const m = this.m, f = this.f, dx = Math.abs(x - w.x);
        if (z >= w.z && z < w.z + 56 && dx <= w.half) { const t = w.top - (dx < 5 ? 3 : 0) + (dx < 5 ? 0 : hash2(x >> 2, z >> 2, 5) * 4 | 0); if (t > h) { h = t; this.rk = 1; } }     // скала-уступ (русло наверху ниже на 3)
        const pd = Math.hypot(x - w.x, z - (w.z - 18)); if (pd < 20) { h = Math.min(h, w.base - 7 + sstep(12, 20, pd) * 7); this.pool = w.base - 1; this.rk = 1; }  // каменная чаша
        this.m = m; this.f = f; }
    }
    this.h = h; return h;
  }
  // огромные деревья в окрестности колонки: решётка 56×56, не больше одного в ячейке
  giants(x0, z0, x1, z1, out) {
    const G = 56, R = 84, s = this.s;
    for (let gz = Math.floor((z0 - R) / G); gz <= Math.floor((z1 + R) / G); gz++) for (let gx = Math.floor((x0 - R) / G); gx <= Math.floor((x1 + R) / G); gx++) {
      const r = hash2(gx, gz, s + 101), x = Math.floor((gx + .15 + hash2(gx, gz, s + 102) * .7) * G), z = Math.floor((gz + .15 + hash2(gx, gz, s + 103) * .7) * G);
      const h = this.at(x, z);
      if (r > this.f * .92 || this.flat > 0 || h < WL + 3 || this.m > .45 || this.pool) continue;
      const H = 110 + Math.floor(hash2(gx, gz, s + 104) * 95), rad = H * .38;
      if (x + rad < x0 || x - rad > x1 || z + rad < z0 || z - rad > z1) continue;
      out.push({ x, z, y: Math.floor(h), H, r: 4 + hash2(gx, gz, s + 105) * 3.5, seed: (gx * 73856093) ^ (gz * 19349663) ^ s, kind: hash2(gx, gz, s + 106) < .3 ? 1 : 0 });
    }
    return out;
  }
  // кроны-«облака» огромного дерева: [cx, cy, cz, rx, ry] (эллипсоиды, rz = rx)
  clumps(t) {
    const R = RNG(t.seed), n = 6 + R.int(0, 3), out = [];
    for (let i = 0; i < n; i++) {
      const a = i / n * TAU + R() * .8, rho = i === 0 ? 0 : t.H * (.07 + R() * .12), rx = t.H * (.13 + R() * .07);
      out.push([t.x + Math.cos(a) * rho, t.y + t.H * (.72 + (i === 0 ? .14 : R() * .2 - .06)), t.z + Math.sin(a) * rho, rx, rx * (.62 + R() * .2)]);
    }
    return out;
  }
  // обычные деревья: решётка 30×30
  smalls(x0, z0, x1, z1, out) {
    const G = 30, R = 10, s = this.s;
    for (let gz = Math.floor((z0 - R) / G); gz <= Math.floor((z1 + R) / G); gz++) for (let gx = Math.floor((x0 - R) / G); gx <= Math.floor((x1 + R) / G); gx++) {
      const r = hash2(gx, gz, s + 111), x = Math.floor((gx + .1 + hash2(gx, gz, s + 112) * .8) * G), z = Math.floor((gz + .1 + hash2(gx, gz, s + 113) * .8) * G);
      const h = this.at(x, z);
      if (r > .1 + this.f * .35 || this.flat > 0 || h < WL + 2 || this.m > .5 || this.pool) continue;
      out.push({ x, z, y: Math.floor(h), H: 12 + Math.floor(hash2(gx, gz, s + 114) * 26), k: Math.floor(hash2(gx, gz, s + 115) * 5), seed: (gx * 83492791) ^ (gz * 19349663) ^ s });
    }
    return out;
  }
}
