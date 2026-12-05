// The game's brand icon: an isometric 3D-shaded voxel Homy cottage on a lush island terrace with warm glowing windows,
// red gabled roof with chimney, a cozy tree beside it, water reflection at the base, and a rounded twilight-day sky backdrop.
// Pure Node + zlib RGBA PNG encoder, zero third-party dependencies.
//   node tools/icons.mjs   → assets/icon-32.png (embedded into the bundle), assets/apple-touch-icon.png (192), assets/icon-512.png
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SX = 32, SY = 30, SZ = 32;
const grid = new Uint8Array(SX * SY * SZ), col = new Float32Array(SX * SY * SZ * 4);
const idx = (x, y, z) => (y * SZ + z) * SX + x;
const inb = (x, y, z) => x >= 0 && x < SX && y >= 0 && y < SY && z >= 0 && z < SZ;
const hex = h => [parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255];
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const h3 = (x, y, z) => { let n = Math.imul(x + 11, 374761393) ^ Math.imul(y + 17, 668265263) ^ Math.imul(z + 23, 2147483647); n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };

// kind: 1 solid, 2 water, 3 foliage, 4 emissive window/lantern, 5 smoke
const put = (x, y, z, c, kind = 1, emit = 0, jit = .03) => {
  if (!inb(x, y, z)) return;
  const i = idx(x, y, z), j = (h3(x, y, z) - .5) * 2 * jit;
  grid[i] = kind;
  col[i * 4] = clamp(c[0] + j, 0, 1);
  col[i * 4 + 1] = clamp(c[1] + j, 0, 1);
  col[i * 4 + 2] = clamp(c[2] + j, 0, 1);
  col[i * 4 + 3] = emit;
};
const box = (x0, y0, z0, x1, y1, z1, c, kind = 1, emit = 0, jit = .03) => {
  for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) put(x, y, z, c, kind, emit, jit);
};

// Palette
const C = {
  waterDeep: hex('#1b6ca8'), waterMid: hex('#2d93ce'), waterFoam: hex('#c9f3ff'),
  earth: hex('#735238'), cliff: hex('#696562'), stone: hex('#8f887d'), stoneLt: hex('#bab2a4'), cobble: hex('#cfc7b8'),
  grassDk: hex('#3b923e'), grass: hex('#52ba49'), grassLt: hex('#73d656'),
  wall: hex('#faf2e1'), wallSh: hex('#eadec8'), wood: hex('#784a2a'), door: hex('#8e532d'), brass: hex('#ffd954'),
  roof: hex('#d64937'), roofAlt: hex('#bf3b2c'), roofHi: hex('#e5634d'), eave: hex('#633920'),
  brick: hex('#963e32'), cap: hex('#4f2924'), smoke: hex('#f2f6fb'),
  glow: hex('#ffe98a'), glowWarm: hex('#ffbe45'),
  trunk: hex('#6c4225'), leafDk: hex('#2d8239'), leaf: hex('#46af46'), leafHi: hex('#7ae05a'),
  flRed: hex('#ff5d7a'), flYel: hex('#ffda47'), flWht: hex('#fff8eb'),
};

// 1. Water basin and lush island terrace
const landMask = (x, z) => {
  const dx = (x - 14.3) / 11.2, dz = (z - 14.3) / 11.2;
  const lobe = Math.exp(-((x - 8.5) ** 2 + (z - 16.5) ** 2) / 26) * .24;
  const cove = Math.exp(-((x - 21.5) ** 2 + (z - 21.5) ** 2) / 22) * .28;
  return dx * dx + dz * dz - lobe + cove;
};
for (let z = 0; z < SZ; z++) for (let x = 0; x < SX; x++) {
  const r2 = ((x - 16.2) / 15.3) ** 2 + ((z - 16.2) / 15.3) ** 2;
  const m = landMask(x, z);
  if (m < .94 && x >= 1 && z >= 1 && x < SX - 1 && z < SZ - 1) {
    const top = m < .60 ? 6 : 5;
    for (let y = 2; y < top; y++) put(x, y, z, y <= 3 ? C.cliff : C.earth, 1, 0, .04);
    const gc = top === 6 ? (h3(x, 9, z) > .45 ? C.grassLt : C.grass) : C.grassDk;
    put(x, top, z, gc, 1, 0, .035);
  } else if (r2 < 1) {
    const near = m < 1.14;
    put(x, 2, z, near ? C.waterFoam : m < 1.48 ? C.waterMid : C.waterDeep, 2, 0, near ? .02 : .015);
  }
}

// Garden path from front door (+X face) down to water's edge + little wooden dock step
for (let x = 20; x <= 25; x++) for (let z = 13; z <= 15; z++) {
  const y = x <= 21 ? 6 : x <= 23 ? 5 : 4;
  for (let yy = 2; yy < y; yy++) put(x, yy, z, C.cliff, 1, 0, .03);
  put(x, y, z, (x + z) & 1 ? C.cobble : C.stoneLt, 1, 0, .02);
}
box(25, 3, 13, 27, 3, 15, C.wood, 1, 0, .02);

// 2. Homy Cottage (x = 10..19, z = 8..18, foundation y = 7, walls y = 8..13)
box(9, 6, 7, 20, 6, 19, C.grass, 1, 0, .02);
box(10, 7, 8, 19, 7, 18, C.stone, 1, 0, .03);
box(10, 8, 8, 19, 13, 18, C.wall, 1, 0, .018);
// Timber corner posts & top beam
for (const x of [10, 19]) for (const z of [8, 18]) box(x, 8, z, x, 13, z, C.wood, 1, 0, .02);
for (let x = 10; x <= 19; x++) { put(x, 13, 8, C.wood, 1, 0, .02); put(x, 13, 18, C.wood, 1, 0, .02); }
for (let z = 8; z <= 18; z++) { put(10, 13, z, C.wood, 1, 0, .02); put(19, 13, z, C.wood, 1, 0, .02); }

// Front-right wall (x = 19, facing +X): oak door, doorstep, warm lantern, glowing window + flowerbox
box(20, 7, 13, 20, 7, 15, C.stoneLt, 1, 0, .02);
box(19, 8, 13, 19, 11, 15, C.door, 1, 0, .02);
put(19, 9, 13, C.brass, 4, .45, 0);
put(20, 11, 12, C.glow, 4, 1, 0);   // porch lantern
box(19, 9, 9, 19, 11, 11, C.glow, 4, 1, .01);
put(19, 10, 10, C.glowWarm, 4, .9, 0);
box(20, 8, 9, 20, 8, 11, C.wood, 1, 0, .02);
put(20, 9, 9, C.flRed, 1, 0, .02); put(20, 9, 11, C.flYel, 1, 0, .02);

// Front-left wall (z = 18, facing +Z): two warm glowing windows + flowerboxes
for (const z0 of [18]) {
  for (const [xa, xb] of [[12, 14], [16, 17]]) {
    box(xa, 9, z0, xb, 11, z0, C.glow, 4, 1, .01);
    put(xa, 9, z0, C.glowWarm, 4, .92, 0);
    box(xa, 8, z0 + 1, xb, 8, z0 + 1, C.wood, 1, 0, .02);
    put(xa, 9, z0 + 1, C.flRed, 1, 0, .02); put(xb, 9, z0 + 1, C.flWht, 1, 0, .02);
  }
}

// 3. Red Gabled Roof (ridge along Z at x = 14.5, overhanging x = 9..20, z = 7..19)
for (let step = 0; step <= 5; step++) {
  const y = 14 + step, xl = 9 + step, xr = 20 - step;
  // Gable end walls in cream plaster
  if (step < 5) for (let x = xl + 1; x <= xr - 1; x++) {
    put(x, y, 8, C.wall, 1, 0, .018);
    put(x, y, 18, C.wall, 1, 0, .018);
  }
  // Sloping terracotta roof tiles with overhang z = 7..19
  for (let z = 7; z <= 19; z++) {
    const tc = (z + step) & 1 ? C.roof : C.roofAlt;
    put(xl, y, z, tc, 1, 0, .025);
    put(xr, y, z, step === 5 ? C.roofHi : tc, 1, 0, .025);
    if (step < 5) {
      put(xl, y - 1, z, z === 7 || z === 19 ? C.eave : C.wallSh, 1, 0, .02);
      if (z > 7 && z < 19) put(xr, y - 1, z, C.wall, 1, 0, .015);
      else put(xr, y - 1, z, C.eave, 1, 0, .02);
    }
  }
}
// Ridge cap
box(14, 19, 7, 15, 19, 19, C.roofHi, 1, 0, .02);
// Warm glowing attic window in the +Z gable
box(14, 15, 18, 15, 16, 18, C.glow, 4, 1, .01);

// Brick chimney on the +X slope + gentle smoke puffs
box(17, 16, 10, 18, 22, 11, C.brick, 1, 0, .03);
box(17, 23, 10, 18, 23, 11, C.cap, 1, 0, .02);
put(17, 25, 10, C.smoke, 5, .25, .01);
put(16, 26, 9, C.smoke, 5, .3, .01);
put(16, 27, 9, C.smoke, 5, .35, .01);

// 4. Cozy lush tree beside the cottage (left side: x = 6, z = 15)
box(6, 7, 15, 7, 11, 16, C.trunk, 1, 0, .03);
for (let y = 10; y <= 17; y++) for (let z = 12; z <= 19; z++) for (let x = 3; x <= 10; x++) {
  const d = ((x - 6.4) / 3.4) ** 2 + ((y - 13.4) / 3.6) ** 2 + ((z - 15.4) / 3.4) ** 2;
  if (d < .92 - h3(x, y, z) * .18) {
    const lc = y >= 15 && x + z < 23 ? C.leafHi : y <= 11 ? C.leafDk : C.leaf;
    put(x, y, z, lc, 3, 0, .04);
  }
}
// Garden flowers on the lawn
for (const [fx, fz, fc] of [[11, 21, C.flYel], [13, 22, C.flRed], [16, 21, C.flWht], [8, 19, C.flYel], [18, 20, C.flRed], [22, 11, C.flYel]]) {
  for (let y = 8; y >= 4; y--) if (grid[idx(fx, y, fz)] === 1) { put(fx, y + 1, fz, fc, 1, .08, .02); break; }
}

// Warm point lights (windows + porch lantern) for soft bounce glow on nearby walls, sills, and grass
const LIGHTS = [
  [20.4, 11.2, 12.2, 1.0],
  [20.2, 10.2, 10.2, 1.1],
  [13.2, 10.2, 19.2, 1.2],
  [16.8, 10.2, 19.2, 1.1],
  [14.8, 15.8, 19.2, .85],
];

// Ray-box DDA intersection through the voxel grid: returns { t, x, y, z, nx, ny, nz, u, v, kind } or null
function trace(ox, oy, oz, dx, dy, dz, skipWater = false) {
  let tmin = -1e9, tmax = 1e9;
  const bounds = [[0, SX, ox, dx], [0, SY, oy, dy], [0, SZ, oz, dz]];
  for (const [b0, b1, o, d] of bounds) {
    if (Math.abs(d) < 1e-8) { if (o < b0 || o > b1) return null; }
    else {
      let t1 = (b0 - o) / d, t2 = (b1 - o) / d;
      if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; }
      if (t1 > tmin) tmin = t1;
      if (t2 < tmax) tmax = t2;
    }
  }
  if (tmax <= Math.max(0, tmin)) return null;
  let t = Math.max(0, tmin) + 1e-4;
  let X = clamp(Math.floor(ox + dx * t), 0, SX - 1);
  let Y = clamp(Math.floor(oy + dy * t), 0, SY - 1);
  let Z = clamp(Math.floor(oz + dz * t), 0, SZ - 1);
  const sx = dx > 0 ? 1 : dx < 0 ? -1 : 0;
  const sy = dy > 0 ? 1 : dy < 0 ? -1 : 0;
  const sz = dz > 0 ? 1 : dz < 0 ? -1 : 0;
  const ix = sx ? Math.abs(1 / dx) : 1e9, iy = sy ? Math.abs(1 / dy) : 1e9, iz = sz ? Math.abs(1 / dz) : 1e9;
  let tx = sx ? ((sx > 0 ? X + 1 : X) - ox) / dx : 1e9;
  let ty = sy ? ((sy > 0 ? Y + 1 : Y) - oy) / dy : 1e9;
  let tz = sz ? ((sz > 0 ? Z + 1 : Z) - oz) / dz : 1e9;
  let nx = 0, ny = 1, nz = 0;
  if (tmin > 0) {
    const px = ox + dx * tmin, py = oy + dy * tmin, pz = oz + dz * tmin;
    const ex = Math.min(Math.abs(px), Math.abs(px - SX)), ey = Math.min(Math.abs(py), Math.abs(py - SY)), ez = Math.min(Math.abs(pz), Math.abs(pz - SZ));
    if (ex <= ey && ex <= ez) { nx = -sx; ny = 0; nz = 0; }
    else if (ey <= ez) { nx = 0; ny = -sy; nz = 0; }
    else { nx = 0; ny = 0; nz = -sz; }
  }
  for (let step = 0; step < 96 && t <= tmax; step++) {
    const k = grid[idx(X, Y, Z)];
    if (k && !(skipWater && k === 2)) {
      const hx = ox + dx * t - X, hy = oy + dy * t - Y, hz = oz + dz * t - Z;
      const u = nx ? hz : hx, v = ny ? hz : hy;
      return { t, x: X, y: Y, z: Z, nx, ny, nz, hx: ox + dx * t, hy: oy + dy * t, hz: oz + dz * t, u, v, k };
    }
    if (tx <= ty && tx <= tz) { t = tx; tx += ix; X += sx; nx = -sx; ny = 0; nz = 0; }
    else if (ty <= tz) { t = ty; ty += iy; Y += sy; nx = 0; ny = -sy; nz = 0; }
    else { t = tz; tz += iz; Z += sz; nx = 0; ny = 0; nz = -sz; }
    if (!inb(X, Y, Z)) break;
  }
  return null;
}

const solidAt = (x, y, z) => inb(x, y, z) ? (grid[idx(x, y, z)] === 1 || grid[idx(x, y, z)] === 3 ? 1 : 0) : 0;

// Sun direction (warm afternoon sun from upper front-right-top so both visible walls have crisp 3D contrast)
const SUN = (() => { const x = .48, y = .78, z = .39, l = Math.hypot(x, y, z); return [x / l, y / l, z / l]; })();

function shadeHit(h, dx, dy, dz, depth = 0) {
  const i = idx(h.x, h.y, h.z) * 4;
  let r = col[i], g = col[i + 1], b = col[i + 2]; const em = col[i + 3];
  if (h.k === 4) {   // warm glowing cottage window / lantern
    const edge = Math.min(h.u, 1 - h.u, h.v, 1 - h.v), core = sstep(.05, .32, edge);
    return [lerp(r, 1, core * .45), lerp(g, .97, core * .35), lerp(b, .82, core * .25)];
  }
  if (h.k === 5) return [r, g, b];   // soft white chimney smoke
  if (h.k === 2 && depth === 0) {    // shimmering water + raytraced reflection of cottage, windows & tree
    const rip = Math.sin((h.hx - h.hz) * 2.6 + (h.hx + h.hz) * .9) * .035;
    const rx = dx + rip, ry = -dy, rz = dz - rip, rl = Math.hypot(rx, ry, rz);
    const rf = trace(h.hx, h.hy + .02, h.hz, rx / rl, ry / rl, rz / rl, true);
    const spec = Math.max(0, .5 + .5 * Math.sin(h.hx * 2.9 - h.hz * 2.3)) * .12;
    if (rf) {
      const rc = shadeHit(rf, rx / rl, ry / rl, rz / rl, 1);
      const mix = rf.k === 4 ? .68 : .42;
      r = lerp(r, rc[0], mix) + spec * .4;
      g = lerp(g, rc[1], mix) + spec * .5;
      b = lerp(b, rc[2], mix) + spec * .6;
    } else {
      r += spec * .35; g += spec * .48; b += spec * .6;
    }
    return [clamp(r, 0, 1), clamp(g, 0, 1), clamp(b, 0, 1)];
  }

  // Directional sun + sky hemisphere + shadow ray + neighbor voxel ambient occlusion + warm window bounce
  const ndl = Math.max(0, h.nx * SUN[0] + h.ny * SUN[1] + h.nz * SUN[2]);
  const sh = ndl > .01 && trace(h.hx + h.nx * .03, h.hy + h.ny * .03, h.hz + h.nz * .03, SUN[0], SUN[1], SUN[2], true);
  const sunK = sh ? .12 : 1;

  // Voxel corner ambient occlusion on the hit face
  let occ = 0;
  const bx = h.x + h.nx, by = h.y + h.ny, bz = h.z + h.nz;
  if (h.ny) {
    const du = h.hx - h.x, dv = h.hz - h.z;
    occ = solidAt(bx - 1, by, bz) * (1 - du) + solidAt(bx + 1, by, bz) * du + solidAt(bx, by, bz - 1) * (1 - dv) + solidAt(bx, by, bz + 1) * dv;
  } else if (h.nx) {
    const du = h.hz - h.z, dv = h.hy - h.y;
    occ = solidAt(bx, by - 1, bz) * (1 - dv) + solidAt(bx, by + 1, bz) * dv; void du;
  } else {
    const dv = h.hy - h.y;
    occ = solidAt(bx, by - 1, bz) * (1 - dv) + solidAt(bx, by + 1, bz) * dv;
  }
  const ao = clamp(1 - occ * .22, .58, 1);

  // Subtle crisp voxel bevel highlight on top edges
  const bev = h.ny > 0 && Math.min(h.u, 1 - h.u, h.v, 1 - h.v) < .08 ? .05 : 0;

  // Warm amber point-light spill from cottage windows & porch lantern
  let wr = 0, wg = 0, wb = 0;
  for (const [lx, ly, lz, li] of LIGHTS) {
    const vx = lx - h.hx, vy = ly - h.hy, vz = lz - h.hz, d2 = vx * vx + vy * vy + vz * vz;
    if (d2 > 42) continue;
    const d = Math.sqrt(d2) || .01, f = Math.max(0, (vx * h.nx + vy * h.ny + vz * h.nz) / d) + .25;
    const att = li * f / (1 + d2 * .28);
    wr += att * .42; wg += att * .27; wb += att * .08;
  }

  const ambR = .44 + .16 * h.ny, ambG = .48 + .18 * h.ny, ambB = .58 + .20 * h.ny;
  const sunR = .74 * ndl * sunK, sunG = .70 * ndl * sunK, sunB = .58 * ndl * sunK;
  return [
    clamp(r * ((ambR + sunR) * ao + em) + wr + bev, 0, 1),
    clamp(g * ((ambG + sunG) * ao + em) + wg + bev, 0, 1),
    clamp(b * ((ambB + sunB) * ao + em) + wb + bev * .9, 0, 1),
  ];
}

// Twilight-to-day sky backdrop with soft warm horizon glow & upper-right golden moon/sun halo
function skyBackdrop(nx, ny) {
  const t = clamp(ny, 0, 1);
  // Top (#1b3368) → mid (#2f73b8) → horizon (#7fd0ec) with warm golden kiss (#f7d69c)
  let r = t < .55 ? lerp(.105, .19, t / .55) : lerp(.19, .54, (t - .55) / .45);
  let g = t < .55 ? lerp(.20, .46, t / .55) : lerp(.46, .81, (t - .55) / .45);
  let b = t < .55 ? lerp(.41, .73, t / .55) : lerp(.73, .92, (t - .55) / .45);
  // Warm golden sun/twilight glow in upper right
  const sd = Math.hypot(nx - .74, ny - .22);
  const sun = Math.exp(-sd * sd * 28) * .55 + Math.exp(-sd * sd * 140) * .45;
  r += sun * .55; g += sun * .44; b += sun * .18;
  // Subtle vignette near corners for icon pop
  const vd = Math.hypot(nx - .5, ny - .5);
  const vig = 1 - sstep(.45, .82, vd) * .16;
  return [clamp(r * vig, 0, 1), clamp(g * vig, 0, 1), clamp(b * vig, 0, 1)];
}

// Signed distance to a rounded squircle icon mask (nx, ny in 0..1)
function iconAlpha(nx, ny, size, opaque) {
  if (opaque) return 1;
  const r = .225, hx = .5 - r, ax = Math.max(0, Math.abs(nx - .5) - hx), ay = Math.max(0, Math.abs(ny - .5) - hx);
  const d = Math.hypot(ax, ay) - r;
  return clamp(.5 - d * size, 0, 1);
}

// Isometric camera basis centered on the cottage & island
const CAM = (() => {
  const fx = -1, fy = -.76, fz = -1, fl = Math.hypot(fx, fy, fz);
  const F = [fx / fl, fy / fl, fz / fl];
  const rx = -F[2], rz = F[0], rl = Math.hypot(rx, rz);   // (+1/sqrt2, 0, -1/sqrt2)
  const R = [rx / rl, 0, rz / rl];
  const U = [
    R[1] * F[2] - R[2] * F[1],
    R[2] * F[0] - R[0] * F[2],
    R[0] * F[1] - R[1] * F[0],
  ];
  return { F, R, U, cx: 15.1, cy: 10.9, cz: 15.3, span: 24.0 };
})();

function renderPng(size, opaque = false) {
  const ss = size <= 32 ? 4 : size <= 192 ? 3 : 2, inv = 1 / (ss * ss);
  const stride = size * 4 + 1, raw = Buffer.alloc(stride * size);
  const { F, R, U, cx, cy, cz, span } = CAM;
  for (let py = 0; py < size; py++) {
    const row = py * stride;
    raw[row] = 0;   // filter type 0 (None)
    for (let px = 0; px < size; px++) {
      let sr = 0, sg = 0, sb = 0, sa = 0;
      for (let sy = 0; sy < ss; sy++) for (let sx = 0; sx < ss; sx++) {
        const nx = (px + (sx + .5) / ss) / size, ny = (py + (sy + .5) / ss) / size;
        const a = iconAlpha(nx, ny, size, opaque);
        if (a <= 0) continue;
        const u = (nx - .5) * span, v = (.5 - ny) * span;
        const ox = cx + R[0] * u + U[0] * v - F[0] * 48;
        const oy = cy + R[1] * u + U[1] * v - F[1] * 48;
        const oz = cz + R[2] * u + U[2] * v - F[2] * 48;
        const hit = trace(ox, oy, oz, F[0], F[1], F[2], false);
        const c = hit ? shadeHit(hit, F[0], F[1], F[2], 0) : skyBackdrop(nx, ny);
        // Subtle inner rim highlight on the icon squircle edge
        const rim = !opaque && a > .15 && a < .98 ? (1 - Math.abs(a - .65) * 2) * .08 : 0;
        sr += clamp(c[0] + rim, 0, 1) * a;
        sg += clamp(c[1] + rim, 0, 1) * a;
        sb += clamp(c[2] + rim, 0, 1) * a;
        sa += a;
      }
      sa *= inv;
      const o = row + 1 + px * 4;
      if (sa > 1e-5) {
        const k = inv / sa;
        raw[o] = Math.round(clamp(sr * k, 0, 1) * 255);
        raw[o + 1] = Math.round(clamp(sg * k, 0, 1) * 255);
        raw[o + 2] = Math.round(clamp(sb * k, 0, 1) * 255);
        raw[o + 3] = Math.round(clamp(sa, 0, 1) * 255);
      }
    }
  }
  const chunk = (type, data) => {
    const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
    const td = Buffer.concat([Buffer.from(type), data]), crc = Buffer.alloc(4);
    crc.writeUInt32BE(zlib.crc32(td) >>> 0);
    return Buffer.concat([len, td, crc]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0); ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; ihdr[9] = 6;   // 8-bit RGBA
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr),
    chunk('IDAT', zlib.deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

fs.mkdirSync(path.join(ROOT, 'assets'), { recursive: true });
fs.writeFileSync(path.join(ROOT, 'assets/icon-32.png'), renderPng(32, false));
fs.writeFileSync(path.join(ROOT, 'assets/apple-touch-icon.png'), renderPng(192, true));
fs.writeFileSync(path.join(ROOT, 'assets/icon-512.png'), renderPng(512, false));
const { zopfliOptimize } = await import('./pngquant.mjs');
for (const f of ['assets/icon-32.png', 'assets/apple-touch-icon.png', 'assets/icon-512.png']) zopfliOptimize(path.join(ROOT, f), true);
console.log('icons: assets/icon-32.png (32), assets/apple-touch-icon.png (192), assets/icon-512.png (512) [quantized + zopflipng]');
