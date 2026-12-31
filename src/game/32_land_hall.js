// ---------- the great halls of the deep: what stands in each of them ----------
// Terr.deepHall (31_terrkarst_deep.js) gives a hall: { kind, x, y, z — the middle of its floor, r, H — radius and height of the middle vault,
// R — how far the hall reaches, sd — its seed, ways — the headings of the passages that leave it,
// paths — every passage that comes by }. Here its kind is drawn, column by column
// (Land._genCaves calls _genHalls after the carving). A hall is a list of bodies (HALL[kind] → { box, id(x, y, z) }), each a function of the
// place alone, so a hall comes out whole whatever column is made first. Two laws for every kind:
//   · the ways stay open: a body stands clear of the middle and of the passages that come by (F.wayD), so whatever is found in a hall can be
//     walked round;
//   · a body fills air only: the rock is what the carver left. What is laid on the floor or painted on the wall changes the rock's skin (floor, wall).
// Light: a hall is seen by what glows in it (MAT.glow is a lamp of the light volume, MAT.biolum glows softly, MAT.gmoss only shows itself).
const HALL = {
  // giant beams of clear crystal, crossed and leaning, as in the caves of Naica
  crystal(L, h, F) {
    const tone = [['#9fd4ff', '#7fe8ff'], ['#c3a2ff', '#c58bff'], ['#ffd98a', '#ffd27a'], ['#93f0c4', '#7dffb0']][F.n(1, 4)], body = F.id(MAT.marble, tone[0]), core = F.id(MAT.glow, tone[1]);
    for (let i = 0; i < 22; i++) {
      const p = F.spot(i, 2); if (!p) continue; const big = i < 9, len = big ? 16 + 20 * F.r(i, 3) : 5 + 7 * F.r(i, 3), r = big ? 1.5 + 1.4 * F.r(i, 4) : .9, a = F.r(i, 5) * TAU, t = .3 + .8 * F.r(i, 6);
      const lit = F.r(i, 7) < .4, ux = Math.cos(a) * Math.sin(t), uy = Math.cos(t), uz = Math.sin(a) * Math.sin(t); if (big && !F.clearWay(p.x + ux * len, p.z + uz * len, 3) && uy * len < 13) continue;
      F.beam(p.x - ux * 2, h.y - 2, p.z - uz * 2, p.x + ux * len, h.y + uy * len, p.z + uz * len, r, r * .55, (x, y, z, d) => lit && d < .45 ? core : body);
    }
    F.floor((x, z, n) => n < .05 ? [0, core] : n < .16 ? [0, body] : null);
  },
  // the bones of a beast nobody has ever seen alive: a spine, arches of ribs one walks under, a skull
  bones(L, h, F) {
    const B = L.B, b = B.bone, old = F.id(MAT.plain, '#cfc4aa'), a = F.heading(), ux = Math.cos(a), uz = Math.sin(a), n = 34 + F.n(2, 14), side = F.side(a), ox = h.x - uz * side, oz = h.z + ux * side;
    const S = t => { const k = t / n - .5; return [ox + ux * k * n * 1.35 - uz * 5 * Math.sin(k * 4), h.y + Math.max(1, 11 * Math.sin(Math.PI * clamp(.15 + t / n * .85, 0, 1))), oz + uz * k * n * 1.35 + ux * 5 * Math.sin(k * 4)]; };
    for (let t = 0; t < n; t += 2) { const p = S(t), q = S(t + 2); F.beam(p[0], p[1], p[2], q[0], q[1], q[2], t % 4 ? 1 : 1.5, 1, () => t % 6 ? b : old); }
    for (let t = 8; t < n - 8; t += 4) { const p = S(t), w = 8 * Math.sin(Math.PI * (t - 4) / (n - 6)) + 1; for (const s of [-1, 1]) for (let k = 0; k < 5; k++) { const e = u => [p[0] - uz * s * w * Math.sin(u * 1.9), p[1] - (p[1] - h.y + 1) * Math.pow(u, 1.6), p[2] + ux * s * w * Math.sin(u * 1.9)], i = e(k / 5), j = e((k + 1) / 5); F.beam(...i, ...j, .8, .7, () => b); } }
    const s = S(n), d = [ux * 5, uz * 5]; F.ball(s[0] + d[0], h.y + 4.5, s[2] + d[1], 6, 4.6, 5, (x, y, z) => { const f = (x - s[0] - d[0]) * ux + (z - s[2] - d[1]) * uz, v = (z - s[2] - d[1]) * ux - (x - s[0] - d[0]) * uz; return f > 0 && f < 3 && Math.abs(Math.abs(v) - 3) < 1.3 && y > h.y + 4 && y < h.y + 8 ? 0 : f > 2 && y < h.y + 2 && (Math.floor(v) & 1) ? 0 : b; });
    F.floor((x, z, r) => r < .012 ? [0, b] : r < .02 ? [0, old] : r < .05 ? [0, B.bio[5]] : null);
  },
  // a lost garden: the vault fell in long ago, and what blew down with the leaves grew
  garden(L, h, F) {
    const B = L.B, R = h.r * .95, wood = B.bark, leaf = B.leaf;
    F.floor((x, z, n) => { const d = Math.hypot(x - h.x, z - h.z); if (d > R + 6 * F.v(x / 9, z / 9)) return null; return [B.grass, n < .16 ? B.tuft : n < .24 ? B.flower[Math.floor(F.v(x / 11, z / 11 + 7) * 5.99)] : n < .27 ? B.bio[Math.floor(n * 1e4) % 8] : 0]; });
    for (let i = 0; i < 7; i++) { const p = F.spot(i, 3, .85); if (!p) continue; const H = 9 + 10 * F.r(i, 3), w = 3.5 + 2.5 * F.r(i, 4), l = leaf[F.n(i * 9 + 5, 4)]; F.beam(p.x, h.y - 1, p.z, p.x + F.r(i, 6) * 3 - 1.5, h.y + H, p.z + F.r(i, 7) * 3 - 1.5, 1, .7, () => wood); F.ball(p.x, h.y + H, p.z, w, w * .7, w, (x, y, z, d) => d > .8 && hash2(x + y * 31, z, h.sd) < .4 ? 0 : l); }
    F.roof((x, z, n) => n < .16 ? [1 + Math.floor(n * 50), n < .03 ? L.gfx().bead[1] : leaf[1]] : null);
  },
  // a forest of mushrooms as tall as houses, lit from under their caps
  shroom(L, h, F) {
    const B = L.B, stem = B.gill, caps = [F.id(MAT.plain, '#3f6fb0'), F.id(MAT.plain, '#7a4fb0'), F.id(MAT.plain, '#2f8f8a'), F.id(MAT.plain, '#b0568c')], gl = L.gfx().moss;
    for (let i = 0; i < 26; i++) {
      const big = i < 11, p = F.spot(i, big ? 2 : 1); if (!p) continue; const H = big ? 9 + (h.H * .55 - 9) * F.r(i, 3) : 3 + 4 * F.r(i, 3), w = big ? 4 + 4.5 * F.r(i, 4) : 2 + F.r(i, 4), k = F.n(i * 7 + 5, 4), tx = p.x + (F.r(i, 6) - .5) * H * .3, tz = p.z + (F.r(i, 7) - .5) * H * .3, y = h.y + H;
      F.beam(p.x, h.y - 1, p.z, tx, y, tz, big ? 1.7 : .8, big ? 1.1 : .6, () => stem);
      F.ball(tx, y, tz, w, w * .62, w, (x, Y, z, d) => Y < y - .5 ? 0 : Y < y + .6 ? (d < .86 ? gl[k] : caps[k]) : d > .72 ? (hash2(x + Y * 17, z, h.sd) < .12 ? gl[k] : caps[k]) : stem);
    }
    F.floor((x, z, n) => [n < .75 ? B.myc : 0, n < .03 ? B.bio[0] : n < .05 ? B.bio[3] : n < .08 ? B.cap3[2] : 0]);
  },
  // the floor is gone: threads of light hang into the dark, the way across is a bridge of rock
  abyss(L, h, F) {
    const bead = L.gfx().bead, m = L.gfx().moss;
    F.roof((x, z, n) => n < .05 ? [3 + Math.floor(n * 200) % 9, bead[Math.floor(n * 1e4) % 3]] : null);
    F.wall(h.y - h.dp, h.y - 2, (x, y, z) => vnoise((x + y) / 7, (z - y) / 7, h.sd) > .68 ? m[(x >> 5) + (z >> 5) & 3] : 0);
  },
  // ice that never saw the summer: columns, icicles, snow in the corners, a blue light inside
  ice(L, h, F) {
    const B = L.B, ice = F.id(MAT.marble, '#7cc4ff'), deep = F.id(MAT.marble, '#4a9cf0'), lit = F.id(MAT.glow, '#9fe0ff');
    for (let i = 0; i < 13; i++) { const p = F.spot(i, 3); if (!p) continue; const w = 1.4 + 2.2 * F.r(i, 3), full = i < 7, H = full ? h.H : 4 + 6 * F.r(i, 4), l = F.r(i, 5) < .5;
      F.beam(p.x, h.y - 1, p.z, p.x, h.y + H * .5, p.z, w * 1.5, w * .8, (x, y, z, d) => l && d < .35 ? lit : d < .8 ? deep : ice);
      if (full) F.beam(p.x, h.y + H * .5, p.z, p.x, h.y + H, p.z, w * .8, w * 1.8, (x, y, z, d) => d < .8 ? deep : ice);
    }
    F.floor((x, z, n) => { const v = F.v(x / 8, z / 8); return v > .62 ? [B.snow, n < .3 ? B.snow : 0] : v > .3 ? [n < .02 ? lit : ice, 0] : null; });
    F.roof((x, z, n) => n < .22 ? [1 + Math.floor(n * 40), n < .02 ? lit : ice] : null); F.wall(h.y, h.y + h.H, (x, y, z) => vnoise((x + y * .5) / 9, (z + y * .5) / 9, h.sd) > .3 ? (hash2(x + y * 31, z, h.sd) < .012 ? lit : ice) : 0);
  },
  // basins of travertine, one above another, with still warm water
  tiers(L, h, F) {
    const stone = F.id(MAT.marble, '#f0e6d2'), rim = F.id(MAT.marble, '#e2cfa8'), wtr = L.B.lake[0], g = L.gfx().moss[2], w = 4.5;
    const lift = (x, z) => { let e = F.wayD(x, z) - 6; const d = Math.hypot(x - h.x, z - h.z); e = Math.min(e, d - 9); return e <= 0 ? 0 : (e + 2.2 * F.v(x / 13, z / 13)) / w; };
    F.fill(h.y - 1, h.y + 16, (x, y, z) => { const e = lift(x, z); if (e <= 0) return 0; const k = Math.min(7, Math.floor(e)), f = k >= 7 ? 1 : (e - k) * w, top = h.y + k * 2 - 1; if (y > top) return 0; if (f < 1.9 || y < top || !k) return f < 1.9 && y === top ? rim : stone; 
      for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (Math.floor(lift(x + i, z + j)) < k || Math.max(Math.abs(x + i - h.x), Math.abs(z + j - h.z)) >= h.R - 1) return rim; return wtr; });
    F.wall(h.y, h.y + h.H, (x, y, z) => vnoise((x + y) / 9, (z - y) / 9, h.sd) > .74 ? g : 0);
  },
  // a lake without a wind: light under the water, flowers of light on it
  lake(L, h, F) {
    const B = L.B, m = L.gfx(), pad = B.lily;
    F.fill(h.y - 8, h.y - 1, (x, y, z, id) => 0);
    F.water((x, z, n) => F.wayD(x, z) < 5 ? null : n < .035 ? [pad, B.bio[4]] : n < .09 ? [pad, 0] : n < .1 ? [0, B.bio[6]] : null, (x, z, n) => n < .1 ? m.coral[Math.floor(n * 40)] : n < .2 ? m.moss[2] : 0);
    F.roof((x, z, n) => n < .06 ? [1 + Math.floor(n * 90), m.bead[2]] : null);
  },
  // somebody was here before us: beasts in ochre along the walls, the prints of hands, a hearth that still glows
  paint(L, h, F) {
    const och = ['#a8482a', '#7a3420', '#c98a3a', '#2e2622'].map(c => F.id(MAT.stone, c)), pale = F.id(MAT.stone, '#c9b494');
    // slabs of pale rock with a smooth face: a picture on each (a cell of rock for a dot), on both sides
    for (let i = 0, k0 = F.n(7, HALL_ART.length); i < 9; i++) {
      const p = F.spot(i + 20, 8, .92); if (!p) continue; const A = HALL_ART[(k0 + i) % HALL_ART.length], c = och[F.n(i * 5 + 3, 3)], turn = Math.abs(p.x - h.x) > Math.abs(p.z - h.z), W = 20, H = A.length + 5, rnd = F.r(i, 8) * 50;
      F.box(p.x - (turn ? 1 : W / 2), h.y - 1, p.z - (turn ? W / 2 : 1), turn ? 3 : W, H + 1, turn ? W : 3, (x, y, z) => {
        const u = turn ? z - Math.floor(p.z - W / 2) : x - Math.floor(p.x - W / 2), v = y - h.y, edge = 2.6 * vnoise(u / 4 + rnd, 3, h.sd); if (v > H - edge - Math.max(0, 3 - u) - Math.max(0, u - W + 4)) return 0;
        const row = A[A.length - 1 - (v - 2)]; return row && row[u - 2] === '#' ? c : pale; });
    }
    F.wall(h.y + 1, h.y + 14, (x, y, z) => vnoise((x + y) / 8, (z - y) / 8, h.sd) > .78 ? och[0] : 0);
    const p = F.spot(3, 3, .5) || { x: h.x, z: h.z + 9 }, ember = F.id(MAT.glow, '#ff9a4a'); F.ball(p.x, h.y, p.z, 3.6, 1.4, 3.6, (x, y, z) => { const d = Math.hypot(x - p.x, z - p.z); return y !== h.y ? 0 : d > 2.4 ? L.B.rock : d < 1.6 ? ember : L.B.bark; });
    for (let i = 0; i < 3; i++) F.beam(p.x + Math.cos(i * 2.1) * 6 - 2, h.y, p.z + Math.sin(i * 2.1) * 6, p.x + Math.cos(i * 2.1) * 6 + 2, h.y, p.z + Math.sin(i * 2.1) * 6 + 1, 1.2, 1.2, () => L.B.bark);
  },
  // an old mine: props, rails, lamps nobody put out, the veins they came for
  mine(L, h, F) {
    const B = L.B, post = B.rail, rail = F.id(MAT.metal, '#7a5a44'), lamp = B.glow, ore = ['#f0c040', '#58b8e8', '#e8784a'].map(c => F.id(MAT.metal, c))[F.n(1, 3)];
    F.wall(h.y, h.y + 22, (x, y, z) => vnoise(x / 6 + y / 9, z / 6 - y / 11, h.sd) > .73 ? ore : 0);
    F.floor((x, z, n) => { for (const [dx, dz] of h.ways) { const t = (x - h.x) * dx + (z - h.z) * dz, u = Math.abs((z - h.z) * dx - (x - h.x) * dz); if (t < -1 || u > 3.4) continue; if (Math.abs(u - 2) < .75) return [rail, 0]; if (((Math.floor(t) % 4) + 4) % 4 === 0) return [B.plank, 0]; return [B.dirt, 0]; } return n < .02 ? [0, ore] : null; });
    h.ways.forEach(([dx, dz]) => { for (let t = 12, i = 0; t < h.R + 4; t += 11, i++) { const x = h.x + dx * t, z = h.z + dz * t, T = 13, q = s => [x - dz * s * 6.5, z + dx * s * 6.5], a = q(-1), b = q(1); if (F.wayD(...a) < 5.5 || F.wayD(...b) < 5.5) continue;
      for (const e of [a, b]) F.beam(e[0], h.y - 1, e[1], e[0], h.y + T, e[1], .9, .9, () => post); F.beam(a[0], h.y + T, a[1], b[0], h.y + T, b[1], 1, 1, () => post); if (i % 2 === 0) F.ball(x - dz * 4, h.y + T - 2.4, z + dx * 4, 1, 1.2, 1, () => lamp); } });
    for (let i = 0; i < 4; i++) { const p = F.spot(i, 3, .7); if (p) F.box(p.x - 2, h.y, p.z - 2, 4, 3 + (i & 1), 5, (x, y, z, e) => i === 0 ? (y > h.y + 2 ? ore : B.metal) : e ? B.rail : B.plank); }
  },
  // a river falls out of the ceiling and is gone again under the floor
  falls(L, h, F) {
    const wtr = L.B.water, m = L.gfx().moss, f = h.fall; if (!f) return;
    F.fill(h.y - 4, h.y + h.H + 6, (x, y, z) => Math.hypot(x - f.x, z - f.z) < 2.6 + F.v(x / 3, z / 3) * 1.4 && y >= h.y - 1 ? wtr : 0);
    F.floor((x, z, n) => { const d = Math.hypot(x - f.x, z - f.z); return d > f.r && d < f.r + 2.5 ? [L.B.rock, n < .5 ? L.B.rock : 0] : d >= f.r + 2.5 && d < f.r + 8 && n < .4 ? [m[n < .2 ? 0 : 1], 0] : null; });
    F.wall(h.y - 2, h.y + h.H, (x, y, z) => Math.hypot(x - f.x, z - f.z) < f.r + 9 && vnoise((x + y) / 6, (z - y) / 6, h.sd) > .55 ? m[0] : 0);
  },
  // the ceiling is a night sky: thousands of glow-worms hold out their threads
  stars(L, h, F) {
    const b = L.gfx().bead, m = L.gfx().moss;
    F.roof((x, z, n) => { const v = F.v(x / 10, z / 10); return n < .06 + .3 * v * v ? [1 + Math.floor(n * 977) % 6, b[v > .55 ? 2 : n < .02 ? 1 : 2]] : null; });
    F.floor((x, z, n) => n < .02 ? [m[2], 0] : null);
  },
};
// halls whose own walls are to be seen: no moss grows over them
const HALL_BARE = { stars: 1, paint: 1, ice: 1, bones: 1 };
// drawings of the first people of the land, 16 wide: a bison, a deer, a horse, a bird, a hand, a family
const HALL_ART = [
  ['   ####         ', '  ########      ', ' ###########  ##', '################', '## ########## ##', '    ###  ###    ', '    # #  # #    ', '    # #  # #    '],
  [' # # #          ', '  ###           ', '   ##           ', '  ####          ', ' ############   ', '    ##########  ', '    #########   ', '    # #   # #   ', '    # #   # #   ', '    # #   # #   '],
  ['  ##            ', ' ####           ', '##  ##########  ', '    ########### ', '    ########## #', '    # #   # #  #', '   #  #   #  #  ', '   #   # #   #  '],
  ['      ##        ', '     ####       ', '##  ######  ##  ', ' ############   ', '   ########     ', '     ####       ', '      ##        '],
  ['     # #        ', '   # # # #      ', '   # # # #      ', '   #######  #   ', '   ####### ##   ', '   #########    ', '    ######      ', '     ####       '],
  ['  #     #    #  ', ' ###   ###  ### ', '  #     #    #  ', '######  # #  #  ', '  #   ##### ### ', '  #     #    #  ', ' # #   # #  # # ', ' # #   # #  # # '],
];
Object.assign(Land.prototype, {
  // the bodies of a hall: made once, kept for the other columns it reaches into
  hallOf(h) {
    const M = this._hall || (this._hall = new Map()), key = h.x + ',' + h.z; let S = M.get(key); if (S) return S;
    S = { box: [], floor: null, roof: null, wall: null, fill: null, water: null };
    const L = this, r = (i, k) => hash2(h.sd + i * 13, k, 61), wayD = (x, z) => { let m = Math.hypot(x - h.x, z - h.z) - 4; for (const [ax, az, bx, bz] of h.paths) { const ux = bx - ax, uz = bz - az, t = clamp(((x - ax) * ux + (z - az) * uz) / (ux * ux + uz * uz), 0, 1), d = Math.hypot(ax + ux * t - x, az + uz * t - z); if (d < m) m = d; } return m; };
    const put = (x0, y0, z0, x1, y1, z1, f) => S.box.push({ x0: Math.floor(x0), y0: Math.floor(y0), z0: Math.floor(z0), x1: Math.ceil(x1), y1: Math.ceil(y1), z1: Math.ceil(z1), f });
    const F = {
      r, n: (i, k) => Math.floor(r(i, 99) * k), v: (x, z) => vnoise(x, z, h.sd + 5), id: (m, c) => { const b = L.bid(m, c); L.nat[b] = 1; return b; }, wayD, clearWay: (x, z, m) => wayD(x, z) > m + 5,
      // a place on the floor for a body of radius m, clear of the ways: the first of a few tries (k — how much of the hall is used)
      spot(i, m, k = .82) { for (let t = 0; t < 9; t++) { const a = r(i * 9 + t, 91) * TAU, d = (.25 + .75 * Math.sqrt(r(i * 9 + t, 92))) * h.R * k, x = h.x + Math.cos(a) * d, z = h.z + Math.sin(a) * d; if (wayD(x, z) > m + 5) return { x, z }; } return null; },
      // the widest gap between the ways: its heading, and how far to its side a long body lies
      heading() { const A = h.ways.map(w => Math.atan2(w[1], w[0])).sort((a, b) => a - b); let g = 0, b = r(0, 93) * TAU; A.forEach((a, i) => { const e = i + 1 < A.length ? A[i + 1] : A[0] + TAU; if (e - a > g) { g = e - a; b = (a + e) / 2 + Math.PI / 2; } }); return b; },
      side: a => -clamp(h.R * .42, 10, 16),
      // a body along a line, r0 thick at its foot and r1 at its end; f(x, y, z, d): the block, d — 0 at the axis, 1 at the skin
      beam(ax, ay, az, bx, by, bz, r0, r1, f) { const m = Math.max(r0, r1) + 1, vx = bx - ax, vy = by - ay, vz = bz - az, l2 = vx * vx + vy * vy + vz * vz || 1;
        put(Math.min(ax, bx) - m, Math.min(ay, by) - m, Math.min(az, bz) - m, Math.max(ax, bx) + m, Math.max(ay, by) + m, Math.max(az, bz) + m, (x, y, z) => {
          const px = x + .5 - ax, py = y + .5 - ay, pz = z + .5 - az, t = clamp((px * vx + py * vy + pz * vz) / l2, 0, 1), d = Math.hypot(px - vx * t, py - vy * t, pz - vz * t) / lerp(r0, r1, t); return d <= 1 ? f(x, y, z, d) : 0;
        }); },
      ball(cx, cy, cz, rx, ry, rz, f) { put(cx - rx - 1, cy - ry - 1, cz - rz - 1, cx + rx + 1, cy + ry + 1, cz + rz + 1, (x, y, z) => { const d = Math.hypot((x + .5 - cx) / rx, (y + .5 - cy) / ry, (z + .5 - cz) / rz); return d <= 1 ? f(x, y, z, d) : 0; }); },
      box(x0, y0, z0, w, hh, d, f) { x0 = Math.floor(x0); z0 = Math.floor(z0); put(x0, y0, z0, x0 + w - 1, y0 + hh - 1, z0 + d - 1, (x, y, z) => x < x0 || y < y0 || z < z0 || x >= x0 + w || y >= y0 + hh || z >= z0 + d ? 0 : f(x, y, z, (x === x0 || x === x0 + w - 1) + (y === y0 || y === y0 + hh - 1) + (z === z0 || z === z0 + d - 1) > 1)); },
      fill(y0, y1, f) { put(h.x - h.R, y0, h.z - h.R, h.x + h.R, y1, h.z + h.R, f); },
      floor(f) { S.floor = f; }, roof(f) { S.roof = f; }, wall(y0, y1, f) { S.wall = [y0, y1, f]; }, water(f, g) { S.water = [f, g]; },
    };
    HALL[h.kind](this, h, F); if (M.size > 60) M.clear(); M.set(key, S); return S;
  },
  // the halls that reach into a column; at(o, y), wr(o, y, id) — its cells (o: z << 4 | x)
  _genHalls(cvs, X0, Z0, at, wr) {
    const tr = this.transp, pl = this.plant;
    for (const c of cvs) if (c.halls && c.deep) for (const h of c.halls) {
      const R = h.R + 3; if (h.x + R < X0 || h.x - R > X0 + 16 || h.z + R < Z0 || h.z - R > Z0 + 16) continue;
      const S = this.hallOf(h), y0 = h.y - (h.dp || 0) - 9, y1 = Math.min(LSY - 2, h.y + h.H + 3), hard = id => id && tr[id] !== 2 && !pl[id];
      for (const b of S.box) {
        if (b.x1 < X0 || b.x0 > X0 + 15 || b.z1 < Z0 || b.z0 > Z0 + 15) continue;
        for (let z = Math.max(Z0, b.z0); z <= Math.min(Z0 + 15, b.z1); z++) for (let x = Math.max(X0, b.x0); x <= Math.min(X0 + 15, b.x1); x++) { const o = (z - Z0) << 4 | (x - X0);
          for (let y = Math.max(2, b.y0); y <= Math.min(LSY - 2, b.y1); y++) { if (hard(at(o, y))) continue; const id = b.f(x, y, z); if (id) wr(o, y, id); } }
      }
      for (let o = 0; o < 256; o++) {
        const x = X0 + (o & 15), z = Z0 + (o >> 4), d = Math.hypot(x + .5 - h.x, z + .5 - h.z); if (d > R) continue; const n = hash2(x, z, h.sd + 71);
        if (S.floor) { let y = h.y + 3; while (y > h.y - 3 && !hard(at(o, y - 1))) y--; if (y > h.y - 3 && y < h.y + 3 && !hard(at(o, y)) && !(at(o, y) && tr[at(o, y)] === 2)) { const f = S.floor(x, z, n); if (f) { if (f[0]) wr(o, y - 1, f[0]); if (f[1]) wr(o, y, f[1]); } } }
        if (S.roof) { let y = h.y + 4; while (y < y1 && !hard(at(o, y))) y++; if (y < y1 && y > h.y + 9) { const f = S.roof(x, z, n); if (f) for (let k = 1; k <= f[0] && y - k > h.y + 9 && !at(o, y - k); k++) wr(o, y - k, f[1]); } }
        if (S.water) { let y = h.y + 1; while (y > h.y - 4 && !at(o, y)) y--; if (tr[at(o, y)] === 2) { const f = S.water[0](x, z, n); if (f && !at(o, y + 1)) { if (f[0]) wr(o, y + 1, f[0]); else if (f[1]) wr(o, y + 1, f[1]); if (f[0] && f[1] && !at(o, y + 2)) wr(o, y + 2, f[1]); }
          let b = y; while (b > y0 && tr[at(o, b)] === 2) b--; const g = S.water[1](x, z, n); if (g && hard(at(o, b))) wr(o, b, g); } }
        if (S.wall && d > h.r * .4) { const [a, b, f] = S.wall; for (let y = Math.max(2, a); y <= Math.min(y1, b); y++) { if (!hard(at(o, y)) || !this.isRock(at(o, y))) continue; const lx = o & 15, lz = o >> 4;
          if (!(!lx || !lz || lx === 15 || lz === 15 || !hard(at(o - 1, y)) || !hard(at(o + 1, y)) || !hard(at(o - 16, y)) || !hard(at(o + 16, y)))) continue; const id = f(x, y, z); if (id) wr(o, y, id); } }
      }
    }
  },
  isRock(id) { const m = this.pm[id]; return m === MAT.stone || m === MAT.dirt; },
});
