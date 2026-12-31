// ---------- fields: where the farmland of the world lies and how it is cut ----------
// A FIELD IS ONE CROP. The unit of the farming year (79_farm.js) is a plot of 64 × 112 cells, what one machine works in one go; a field is a
// block of 4 × 3 plots, 51 × 67 m, worked plot after plot by one machine. Before FIELD_GW every plot drew a crop of its own, so the land
// looked like a patchwork of allotments 13 m wide and no wave of the wind had room to run. Since then the block draws the crop, the
// blocks lie like bricks (a row of fields stands half a field off the next), and a strip of wild grass and flowers MARGIN cells wide parts
// them.
// FARMLAND LIES BY THE PEOPLE WHO FARM IT. Two reasons make a block a field: the old districts (a slow noise over open land), and the nearness of
// a settlement (near(): 1 at its edge, 0 at REACH from it; a village farms more than a town, a town more than a city; the home street is a
// village too). The land nearest to the people is farmed first (von Thünen, 1826), and some blocks stay common land all the same: the
// mills, the pens and the trees find their places there. By a settlement the open wood is cleared for fields (FO → FN) and the foot of the hills
// is worked too, as far as a machine can climb.
// A PLOT IS A FIELD OR IT IS NOT: whether it can be worked is asked once, over all of it (ok(): the biome, no wood, no water, no step the machines
// could not take), so its edges are straight and a machine never meets half a plot.
// Everything is a function of the seed and the place. Terr.crop asks kindAt(); the calendar asks sh, block, plotOf and kind. A world
// before FIELD_GW keeps its old layout through the same functions.
// The numbers of the farming year stand here too (FARM, FARM_G1: 79_farm.js tells what they mean) with the shader's part (FIELD_GLSL): a
// far tile is kept by the seed and knows only that a cell is a field; what stands on it at this hour the fragment works out by the
// same rules, so a field is one field near and far.
const FARM = { L: 8, H: .06, dry: .4, roll: .1, stacks: .35, wrap: .25, gap: .09, plough: 1.5, sow: 2.2, grow: 3, ripe: 6, shift: 4, S1: 110, TURN: 15.5 * Math.PI, R: 12, see: 220, RT: 15.5, pre: .03, post: .03, catch: .4 };
FARM.LEN = 2 * FARM.S1 + FARM.TURN;
// the way of the machine over a plot (Farm.g): its middle goes up the first strip from z0 + A, S1 cells, round a U-turn of 15.5 and down the
// second strip; a cell is worked when the middle of the tool (cut cells ahead of the middle of the machine) is over it, H days a plot.
// The whole machine stays inside its plot, U-turn and all (the combine is 40 cells long and 31 wide: the turn reaches
// 31 cells past the end of a strip), and the ends of the plot are worked on the turns.
const FARM_G1 = { A: 31, S1: 45, LEN: 90 + FARM.TURN, H: .04, cut: 16 };
const FIELD_GW = 144;   // worlds whose fields are blocks of one crop, round the settlements too
const FIELD = { REACH: 620, MARGIN: 4, W: [1, .8, .5], HOME: [88, 60, 300], D: .56, N0: .6, N1: .4, FO: .3, FN: .9, step: 1.8,
  K: [[1, .42], [2, .18], [3, .14], [6, .18], [4, .08]] };   // the share of the crops: 1 wheat, 2 rye, 3 sunflowers, 4 lavender, 6 a hay meadow
const _fldH = new Float64Array(12);
const Field = {
  on(T) { return T.gw >= FIELD_GW; },
  // how far the row gz of plots is shifted against the even rows (cells)
  sh(T, gz) { return this.on(T) ? 0 : (gz & 1) * 32; },
  // the block of plot (gx, gz) and the plot's place j in the serpentine its machine works it in
  block(T, gx, gz, o) {
    const bz = Math.floor(gz / 3), g = this.on(T) ? gx + (bz & 1) * 2 : gx, bx = Math.floor(g / 4), r = gz - bz * 3, c = g - bx * 4;
    o.bx = bx; o.bz = bz; o.j = r * 4 + (r & 1 ? 3 - c : c); return o;
  },
  // plot j of the serpentine of block (bx, bz): [gx, gz]
  plotOf(T, bx, bz, j) { const r = Math.floor(j / 4), c = r & 1 ? 3 - (j & 3) : j & 3; return [bx * 4 + c - (this.on(T) ? (bz & 1) * 2 : 0), bz * 3 + r]; },
  // the corner of a block (cells)
  box(T, bx, bz) { return [bx * 256 - (this.on(T) ? (bz & 1) * 128 : 0), bz * 336]; },
  // the blocks a stretch of land touches: [bx0, bz0, bx1, bz1] (bx of a row may reach one further)
  span(x0, z0, x1, z1) { return [Math.floor((x0 - 32) / 256), Math.floor(z0 / 336), Math.floor((x1 + 160) / 256), Math.floor(z1 / 336)]; },
  // what grows on plot (gx, gz) if it is a field (1 … 6, as Terr.crop tells it)
  kind(T, gx, gz) {
    if (!this.on(T)) return 1 + Math.floor(hash2(gx, gz, T.s + 141) * 6);
    const b = this.block(T, gx, gz, _fb); let r = hash2(b.bx, b.bz, T.s + 141);
    for (const [k, w] of FIELD.K) if ((r -= w) < 0) return k; return 1;
  },
  // how near the people are: 1 at the edge of a village, 0 from REACH on
  near(T, x, z) {
    const F = FIELD, E = F.REACH; let v = 1 - Math.max(0, Math.hypot(x - F.HOME[0], z - F.HOME[1]) - F.HOME[2]) / E;
    _fo.length = 0; for (const s of Settle.over(T, x - E, z - E, x + E, z + E, _fo)) v = Math.max(v, F.W[s.kind] * (1 - Math.max(0, Math.hypot(x - s.x, z - s.z) - s.R) / E));
    return Math.max(0, v);
  },
  // is block (bx, bz) farmland: 0 no, else how near to the people it is (at least a little above 0)
  land(T, bx, bz) {
    const M = T._fbk || (T._fbk = new Map()), key = bx * 100003 + bz; let v = M.get(key); if (v !== undefined) return v;
    const b = this.box(T, bx, bz), x = b[0] + 128, z = b[1] + 168, F = FIELD, n = this.near(T, x, z), d = vnoise(x / 420, z / 420, T.s + 140);
    v = d >= F.D || n > 0 && d >= F.N0 - F.N1 * n ? Math.max(n, .001) : 0;
    if (M.size > 8192) M.clear(); M.set(key, v); return v;
  },
  // can plot (gx, gz) be worked, all of it: open land of a mild biome, dry, no part of it steeper than 3 in 10 (n: how near the people are)
  ok(T, gx, gz, n) {
    const F = FIELD, x0 = gx * 64 + 1, z0 = gz * 112 + 1, H = _fldH, fm = F.FO + (F.FN - F.FO) * Math.min(1, n * 2); let bad = 0;
    for (let k = 0; k < 19; k++) {
      let p = 0;
      for (let i = 0; i < 11; i++) {
        const h = T.natC(x0 + Math.round(i * 6.2), z0 + Math.round(k * 110 / 18)), b = T.b;
        if (h < T.wl + 1 || i && Math.abs(h - p) > F.step || k && Math.abs(h - H[i]) > F.step) return false;
        if (b !== 0 && b !== 4 && b !== 5 || (T.f > fm || T.m > .08 + n * .3) && ++bad > 12) return false;
        H[i] = p = h;
      }
    }
    return true;
  },
  // the crop of plot (gx, gz), 0 — no field (nor where a street, a road or a settlement took its middle: a sliver was left of it). Worked out once a plot, at full detail whoever asks; the point the land was asked for last stays as it was
  plot(T, gx, gz) {
    const M = T._fpl || (T._fpl = new Map()), key = gx * 100003 + gz; let v = M.get(key); if (v !== undefined) return v;
    const e = [T.flat, T.pool, T.run, T.rk, T.rd, T.rdb, T.lk, T.h, T._std];
    v = T.withProbe(0, 0, () => { const b = this.block(T, gx, gz, {}), n = this.land(T, b.bx, b.bz); if (!n || !this.ok(T, gx, gz, n)) return 0; T.at(gx * 64 + 32, gz * 112 + 56); return T.flat > .5 || T.rd ? 0 : this.kind(T, gx, gz); });
    [T.flat, T.pool, T.run, T.rk, T.rd, T.rdb, T.lk, T.h, T._std] = e;
    if (M.size > 16384) M.clear(); M.set(key, v); return v;
  },
  // can the plot of (x, z) be told without making anything: it was worked out before, or the land of its middle is there (the middle lies up to 56 cells
  // away, over the edge of the piece of the world asked about: a map that drew this side of it made the roads of the other side, in the frame)
  told(L, x, z) { const T = L.T, gx = Math.floor(x / 64), gz = Math.floor(z / 112), X = gx * 64 + 32, Z = gz * 112 + 56; return !!T._fpl && T._fpl.has(gx * 100003 + gz) || !L.readyAt || L.readyAt(X, Z, X, Z); },
  // the crop of a cell, 0 on the grass between the fields
  kindAt(T, x, z) {
    const gx = Math.floor(x / 64), gz = Math.floor(z / 112), k = this.plot(T, gx, gz); if (!k) return 0;
    const b = this.block(T, gx, gz, _fb), q = this.box(T, b.bx, b.bz); return x - q[0] < FIELD.MARGIN || z - q[1] < FIELD.MARGIN ? 0 : k;
  },
};
const _fb = { bx: 0, bz: 0, j: 0 }, _fo = [];
// ---- the shader's part: what the field at p (x, z) looks like from afar now ----
// Field.block, Field.kind, Farm.start, Farm.pass and Farm.at line for line (field.test holds them together). uFarm: the day of the world clock in
// the cycle, uFarmS: the seed of the land. The colours are those of the blocks Farm.plant and Farm.ground lay (ffx, Farm.pal), seen from above.
const MAT_CROP = 30;   // the surface of a field in a far tile (only the shaders see it)
const FIELD_HEX = { stub: '#c4a85e', plough: '#6e5238', sown: '#5e4532', young: '#7fb84c', rye: '#9dbb50', rear: '#c9cf6a', ear: '#ecd270', sunG: '#4f9038', sunY: '#c4a92a', sunD: '#a08a55', lav: '#6f8a5a', lavf: '#8472b8', mead: '#74ad4b', mown: '#8fae55' };
const FIELD_VEC = h => 'vec3(' + [1, 3, 5].map(i => (parseInt(h.slice(i, i + 2), 16) / 255).toFixed(4)).join(', ') + ')';
const FIELD_NUM = v => { const t = String(+v.toFixed(6)); return /[.e]/.test(t) ? t : t + '.'; };
const FIELD_GLSL = (() => {
  const n = FIELD_NUM, F = FARM, G = FARM_G1, C = {}; for (const k in FIELD_HEX) C[k] = FIELD_VEC(FIELD_HEX[k]);
  let a = 0; const kinds = FIELD.K.map(([k, w]) => { a += w; return `r < ${n(a)} ? ${k} : `; }).join('') + FIELD.K[0][0];
  return `
uniform float uFarm; uniform int uFarmS;
float fdH(ivec2 p, int s) { uint h = uint(p.x)*374761393u ^ uint(p.y)*668265263u ^ uint(s)*1274126177u; h = (h ^ (h >> 13))*1274126177u; return float((h ^ (h >> 16)) >> 8)/16777216.; }
// → the kind, the stage, the part of the stage gone by, the day of the cycle
vec4 fieldAt(vec2 p) {
  float gx = floor(p.x/64.), gz = floor(p.y/112.), bz = floor(gz/3.), g = gx + 2.*mod(bz, 2.), bx = floor(g/4.), rw = gz - bz*3., cl = g - bx*4.; ivec2 b = ivec2(bx, bz);
  float r = fdH(b, uFarmS + 141); int k = ${kinds}; bool mead = k == 4 || k == 6;
  float st = fdH(b, uFarmS + 150)*${n(F.L)} + (rw*4. + (mod(rw, 2.) > .5 ? 3. - cl : cl))*${n(F.gap)} + (mead ? ${n(F.shift)} : 0.), u = mod(uFarm - st, ${n(F.L)});
  float X = p.x - gx*64. - 2., e = p.y - gz*112. - 2. - ${n(G.A)}, d = ${n(G.H)}*(X < 31. ? clamp(e - ${n(G.cut)}, 0., ${n(G.S1)}) : ${n(G.S1 + F.TURN)} + clamp(${n(G.S1 - G.cut)} - e, 0., ${n(G.S1)}))/${n(G.LEN)};
  if (u < d) return vec4(k, 0., 0., u);
  if (mead) return u < ${n(F.grow)} ? vec4(k, 1., (u - d)/(${n(F.grow)} - d), u) : vec4(k, 4., (u - ${n(F.grow)})/${n(F.L - F.grow)}, u);
  if (u < ${n(F.plough)} + d) return vec4(k, 1., 0., u);
  if (u < ${n(F.sow)} + d) return vec4(k, 2., 0., u);
  if (u < ${n(F.grow)}) return vec4(k, 3., 0., u);
  return u < ${n(F.ripe)} ? vec4(k, 4., (u - ${n(F.grow)})/${n(F.ripe - F.grow)}, u) : vec4(k, 5., (u - ${n(F.ripe)})/${n(F.L - F.ripe)}, u);
}
// the colour of the canopy, and in a how much of it is a canopy the wind can lay over
vec4 fieldCol(vec2 p) {
  vec4 f = fieldAt(p); int k = int(f.x), s = int(f.y); float g = f.z;
  if (k == 6) return s == 1 ? vec4(${C.mown}, .1) : vec4(${C.mead}, s == 0 ? 1. : .3 + .7*g);
  if (k == 4) return vec4(mix(${C.lav}, ${C.lavf}, s == 0 ? .75 : s == 4 ? clamp(g*1.5 - .3, 0., .75) : 0.), .4);
  if (s == 1) return vec4(${C.stub}, 0.); if (s == 2) return vec4(${C.plough}, 0.); if (s == 3) return vec4(${C.sown}, 0.);
  if (k == 3) return s == 4 ? vec4(mix(${C.sown}, ${C.sunG}, .3 + .7*g), g) : vec4(mix(mix(${C.sunG}, ${C.sunY}, .7), ${C.sunD}, s == 0 ? 1. : clamp(g*1.6 - .6, 0., 1.)), 1.);
  if (s == 4) return vec4(g < .7 ? mix(${C.sown}, ${C.young}, .5 + .7*g) : ${C.rye}, g);
  return vec4(mix(${C.rear}, k == 1 ? ${C.ear} : ${C.rear}*1.04, s == 0 ? 1. : clamp(g*1.7 - .3, 0., 1.)), 1.);
}
`;
})();
