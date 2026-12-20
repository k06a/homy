// ---------- weather: clouds that travel over the world, rain and snow under them, thunderstorms ----------
// Nothing is stored and nothing is random: the weather is a function of the seed of the world and of its clock, so the same
// world has the same sky at the same hour on every device.
//   The air: a slow field of humidity (two layers of value noise that slide against each other) in a frame that drifts with the
//   prevailing wind of the world. Dry air is a clear sky, damper air grows fair-weather clouds, damp air a deck that rains, the
//   dampest spots are thunderstorms a kilometre or so across.
//   The clouds: one per cell of a jittered grid in the same drifting frame. A cloud is an object with a place, a size that follows
//   the humidity around it and breathes with a period of its own, and three puffs. It rains under its dense core if the air is
//   damp enough, and it is a thundercloud if the air is damper still.
//   The map: the clouds around the player drawn into a small texture (R density, G rain, B thunder), a texel is 64 cells. It has
//   coarser levels around it, as many as the view needs (19_wx.js): far land is under the same clouds as near land.
//   The sky shader lifts it into slabs of voxels, the land shader takes the shadow and the haze of rain from it, the drops fall
//   where it says so, and the game asks it too (Wx.at): whatever happens on the ground happens exactly under its cloud.
//   Lightning: every cell of a second grid may be struck once in a slot of three seconds, the chance is the thunder of the map there.
// The player may fix the weather in the ☰ menu (Wx.mode): then the humidity is the same everywhere. The choice belongs to the world
// (saved with its clock, 76_life.js), and in a shared world only its owner makes it: guests get it with the owner's clock (81_net.js).
const WX = { S: 64, N: WX_N, L: WX_LV, P: [2, 6, 12, 20, 30], lap: .85, G: 704, H: WXC.H, DH: WXC.DH, slot: 3, cell: 640, M: [0, 0, .4, .68, .84], drops: 3200 };
const WX_UI = [['🔄', tr('авто: как в мире', 'auto: as the world goes')], ['☀️', tr('ясно', 'clear')], ['⛅', tr('облака', 'clouds')], ['🌧️', tr('дождь', 'rain')], ['⛈️', tr('гроза', 'thunderstorm')]];
const VS_RAIN = `#version 300 es
precision highp float;
uniform mat4 uVP; uniform vec3 uEye, uVel, uTail, uLSize, uLOrg; uniform vec2 uLWrap; uniform vec4 uWxO;
uniform float uT, uLMix, uSnow; uniform mediump sampler2DArray uWx; uniform mediump sampler3D uLight;
out float vA;
float h1(float n){ return fract(sin(n*12.9898)*43758.5453); }
void main(){
  // a drop: a line of two vertices. All drops live in a box around the eye that repeats in every direction, so they belong to the world, not to the camera
  float i = float(gl_VertexID >> 1), e = float(gl_VertexID & 1); const float B = 72.;
  vec3 p = vec3(h1(i), h1(i + 7.3), h1(i + 13.7))*B + uVel*(.85 + .3*h1(i + 3.1))*uT;
  p.xz += uSnow*vec2(sin(uT*1.1 + i), cos(uT*.9 + i*1.7))*1.6;
  vec3 q = mod(p - uEye + B*.5, B) - B*.5; p = uEye + q;
  // it falls only where the map has rain, and more drops fall where it rains harder
  vec2 uv = (p.xz - uEye.xz - uWxO.xy)*uWxO.z;
  float r = textureLod(uWx, vec3(uv, 0.), 0.).g, open = 1.;
  // and never under a roof (the A channel of the light volume)
  if (uLMix > .5) { ivec3 lc = ivec3(floor(p - uLOrg)), ls = ivec3(uLSize); if (all(greaterThanEqual(lc, ivec3(0))) && all(lessThan(lc, ls))) open = texelFetch(uLight, ivec3((lc.x + int(uLWrap.x)) % ls.x, (lc.z + int(uLWrap.y)) % ls.z, lc.y), 0).a; }   // the very cell, not a blend with the open air next to a wall
  vA = 1. - smoothstep(.75, 1., max(abs(q.x), max(abs(q.y), abs(q.z)))/(B*.5));
  // hidden: no rain here, under a roof, or so close to the eye that it would cross the whole picture
  // (nor over the base of the clouds: the rain falls out of them)
  if (h1(i + 5.5) > r*1.15 || open < .99 || dot(q, q) < 4. || p.y > ${WXC.H}.) { gl_Position = vec4(2., 2., 2., 1.); return; }
  gl_Position = uVP*vec4(p - uTail*e, 1.);
}`;
const FS_RAIN = `#version 300 es
precision highp float;
in float vA; uniform vec4 uCol; out vec4 o;
void main(){ o = vec4(uCol.rgb, uCol.a*vA); }`;
const PRN = compile(VS_RAIN, FS_RAIN);

const Wx = {
  mode: 0, on: false, live: 0, seed: 0, bias: 0, vx: 0, vz: 0, tw: 0, dx: 0, dz: 0,
  map: null, ox: 0, oz: 0, lv: [], nl: 0, job: null, tex: null, nz: null, nzm: .5, dirty: false, _lu: new Float32Array(WX_LV * 3),
  c: 0, r: 0, s: 0, bow: 0, gloom: 0, snow: 0, fl: 0, flx: 0, flz: 0, si: null, plan: [], bolts: [], booms: [], scanT: 0, amb: [0, 0, 0], _c: { p: [0, 0, 0, 0, 0, 0, 0, 0, 0] },
  pk: [0, 0], _h: { nx: 0, ny: 0, nz: 0, nb: 0, nt: 0, slab: 0, l: 0, i: 0, steps: 0, reads: 0 }, _cl: { l: 0, ix: 0, iz: 0, n: 0, x0: 0, z0: 0, x1: 0, z1: 0, nb: 0, nt: 0, h: [0, 0, 0, 0] },
  // a new world: its climate (how damp it is on the whole) and the way its clouds travel come from the seed and the nature around the house
  reset(w) {
    const s = this.seed = (w.seed | 0) ^ 0x5f3759df, b = w.T ? w.T.hb : 0, v = 9 + 8 * Wind.k;
    this.on = !!w.inf; this.mode = 0; this.bias = (hash2(s, 73, 9) - .5) * .1 + (b === 2 ? -.09 : b === 6 ? -.04 : b === 3 || b === 7 ? .04 : 0);
    this.vx = Math.cos(Wind.dir0) * v; this.vz = Math.sin(Wind.dir0) * v;
    this.map = null; this.lv = []; this.nl = 0; this.job = null; this.si = null; this.plan.length = this.bolts.length = this.booms.length = 0; this.c = this.r = this.s = this.gloom = this.fl = 0; Wind.wx = 0;
    if (!this.nz) { const n = this.nz = new Float32Array(4096); for (let z = 0; z < 64; z++) for (let x = 0; x < 64; x++) { const f = (X, Z, G) => { const gx = Math.floor(X / G), gz = Math.floor(Z / G), fx = X / G - gx, fz = Z / G - gz, m = 64 / G, h = (a, b) => hash2(((a % m) + m) % m, ((b % m) + m) % m, 77 + G); return lerp(lerp(h(gx, gz), h(gx + 1, gz), fx), lerp(h(gx, gz + 1), h(gx + 1, gz + 1), fx), fz); }; n[z * 64 + x] = .6 * f(x, z, 8) + .4 * f(x, z, 2); } let m = 0; for (let i = 0; i < 4096; i++) m += n[i] / 4096; this.nzm = m; }   // a tile of noise that roughens the outlines of the puffs
  },
  // the weather chosen in the ☰ menu. One sky for every player of a shared world, and only its owner (admin) changes it: a guest's
  // choice is refused here (false), the owner's goes to the guests with the next tick of the clock at once (Net.clockNow → take)
  setMode(m) {
    if (typeof Net !== 'undefined' && !Net.admin()) return false;
    this.take(m); if (typeof Net !== 'undefined' && Net.role) Net.clockT = 0; return true;
  },
  // the weather as the world says it is (its save, the owner's clock): anything out of range is auto
  take(m) { m = m | 0; if (!(m >= 0 && m < WX.M.length)) m = 0; if (m !== this.mode) { this.mode = m; this.dirty = true; } },
  // The clock of the weather in real seconds. The world clock (Life.T, hours) runs faster at night than by day; the term in dayT
  // takes that pace out, so the clouds travel at one speed, and a jump of the clock (🌙) moves the weather on by the same hours.
  clock() { const d = Walk.dayT || 0, h = d < DAY_S ? 14 * d / DAY_S : 14 + 10 * (d - DAY_S) / NIGHT_S; return (Life.T - h) * 60 + d; },
  // the same clock from the world clock alone (lt: Life.T, hours): for the generator, which draws what follows a timetable (the leaves of a
  // bascule bridge, 38_seaway.js) and is told only the hour its column is made for (Farm.T). The hour of the day follows from it by the
  // one number a world keeps between the two, k = Life.T - the hours since 07:00 (whole days apart all through a world: both run at the
  // same pace): the page reads it off its clocks, a worker is told it with every column (kw, 32_land.js)
  k() { const d = Walk.dayT || 0; return Life.T - (d < DAY_S ? 14 * d / DAY_S : 14 + 10 * (d - DAY_S) / NIGHT_S); },
  kw: null,
  clockAt(lt) { const k = this.kw != null ? this.kw : typeof Walk !== 'undefined' && typeof Life !== 'undefined' ? this.k() : 0, h = (((lt - k) % 24 + 24) % 24 + 1e-9) % 24, d = h < 14 ? h / 14 * DAY_S : DAY_S + (h - 14) / 10 * NIGHT_S; return (lt - h) * 60 + d; },
  // humidity of the air at a point of the drifting frame: 0 dry … 1 a thunderstorm
  humid(x, z) {
    if (this.mode) return WX.M[this.mode];
    const t = this.tw, s = this.seed;
    return .62 * vnoise((x + t * 3) / 5600, (z - t * 2) / 5600, s + 911) + .38 * vnoise((x - t * 4) / 2300, (z + t * 3) / 2300, s + 912) + this.bias;
  },
  // the cloud of a grid cell at this moment → this._c { x, z, a — how much of a cloud it is, R, rain, st, p — three puffs [x, z, r] }, or null
  cloud(i, j) {
    const G = WX.G, s = this.seed, c = this._c, h1 = hash2(i, j, s + 921), h2 = hash2(i, j, s + 922), h3 = hash2(i, j, s + 923), h4 = hash2(i, j, s + 924);
    const x = (i + .2 + .6 * h1) * G, z = (j + .2 + .6 * h2) * G, m = this.humid(x, z);
    const life = .5 + .5 * Math.sin(TAU * (this.tw / (480 + 600 * h4) + h3)), a = clamp((m - .22) / .5, 0, 1.15) * (.45 + .55 * life);
    if (a < .07) return null;
    const R = G * (.2 + .78 * a); c.x = x; c.z = z; c.a = a; c.R = R; c.rain = clamp((m - .6) / .06, 0, 1); c.st = clamp((m - .71) / .05, 0, 1);
    for (let k = 0; k < 3; k++) { const an = TAU * (h3 + k / 3 + .1 * h4); c.p[k * 3] = x + Math.cos(an) * R * .42; c.p[k * 3 + 1] = z + Math.sin(an) * R * .42; c.p[k * 3 + 2] = R * (.62 + .26 * hash2(i * 3 + k, j, s + 925)); }
    return c;
  },
  // ---- the map: a level at a time, built in its back buffer a few clouds per frame, then swapped in ----
  // The levels (19_wx.js): level l is WX.N texels of WX.S << l cells around the eye. span(l): how far from the eye level l surely holds
  // the weather at full weight (its half side less the band where it blends out, less how far the eye may walk before the level is
  // made anew). levels(view): how many of them a view of that many cells needs, so that the last one covers it whole.
  span(l) { return (WX.N * (.5 - 1 / 14) * WX.S - 1024 - WX.S) * (1 << l); },
  levels(view) { let n = 1; while (n < WX.L && this.span(n - 1) < view) n++; return n; },
  skyR() { return this.span(WX.L - 1) / 1.15; },   // the view the whole map of the clouds is made for: the curve of the sky on the little planet
  // the curve of the sky for a land bent by k from the flat radius w on, seen from the height E: o[0] its k, o[1] its flat radius
  curve(k, w, E, o = [0, 0]) {
    const R = Math.max(w / .4, this.skyR()), ws = Math.max(w, R * .4);
    o[0] = Math.min(k, Render.planetK(R, E, ws, 0, this._sk || (this._sk = [0, 0, 0, 0, 0]))); o[1] = ws; return o;
  },
  reach() { return WX.N * WX.S / 2 * (1 << Math.max(0, this.nl - 1)); },   // the half side of the last level alive
  // how much of the sky light and of the sun a cloud of that weather leaves: the twin of wxLit (19_wx.js), from the same numbers
  light(r, g, b) { const L = WXL, c = sstep(L.c0, L.c1, r), gl = 1 - L.gloom * (L.gc * sstep(L.g0, L.g1, r) + L.gr * g + L.gs * b), o = this._li || (this._li = [0, 0, 0]); o[0] = (1 - L.sky * c - L.th * b) * gl; o[1] = 1 - L.sun * c; o[2] = (1 - L.csky * c - L.cth * b) * gl; return o; },
  begin(l, qx, qz) {
    const S = WX.S << l, N = WX.N, G = WX.G, ox = (Math.floor(qx / S) - N / 2) * S, oz = (Math.floor(qz / S) - N / 2) * S;
    const L = this.lv[l] || (this.lv[l] = { S, map: null, back: null, ox: 0, oz: 0, age: 0 }); if (!L.back) L.back = new Uint8Array(N * N * 4);
    // rain or a storm chosen in the menu: a deck all over, three to five voxels thick (the noise of the puffs makes its top uneven)
    const fl = this.mode >= 3 ? 204 : 0;
    if (fl) { const b = L.back, st = this.mode === 4 ? 255 : 0, nz = this.nz, ax = ox / S, az = oz / S; for (let i = 0; i < b.length; i += 4) { b[i] = fl; b[i + 1] = 235; b[i + 2] = st; b[i + 3] = 3 + (nz[(((az + (i >> 10)) & 63) << 6) | ((ax + (i >> 2 & 255)) & 63)] * 3 | 0); } }
    else L.back.fill(0);
    // n: the clouds of one frame. A cloud costs about 0.2 µs to ask and 13 µs for the texels of its puffs on level 0, a quarter of that
    // a level up: every level takes the frame what the single map took (70 clouds of level 0)
    this.job = { l, ox, oz, i0: Math.floor(ox / G) - 1, i1: Math.floor((ox + N * S) / G) + 1, j: Math.floor(oz / G) - 1, j1: Math.floor((oz + N * S) / G) + 1, n: Math.round(924 / (.2 + 13 / (1 << 2 * l))) }; this.job.i = this.job.i0;
  },
  // Level 0 is the clouds themselves: a texel takes the densest puff over its middle, roughened by the noise. A coarser texel holds the
  // mean of the fine ones under it, which is what a mip level is, without making the fine ones: a puff is spread over the texel
  // (its radius grows by the texel, its density falls by the same area, so it keeps its mass), the noise is its mean, and the puffs
  // add up as covers do, 1 − Π(1 − lap·D): neighbours overlap, and lap is the share of a puff that is not under another one (fitted
  // to the means of level 0; tools/wxfar.test.mjs holds the fit). Rain and thunder are the share of the puff dense enough for them:
  // over a puff the density v·den is spread evenly from 0 to den, so the share is the integral of the same ramp level 0 applies.
  step(n) {
    const J = this.job, L = this.lv[J.l], S = L.S, N = WX.N, b = L.back, nz = this.nz, fine = J.l === 0, e2 = (S * S - WX.S * WX.S) * .5, nf = .62 + .76 * this.nzm, ramp = (d, a) => d < a ? 0 : d < a + .3 ? (d - a) * (d - a) / .6 : .15 + d - a - .3;
    for (; n > 0 && J.j <= J.j1; n--) {
      const c = this.cloud(J.i, J.j);
      if (c) {
        const den = .6 + .55 * c.a, mass = den < 1 ? den * den / 2 : den - .5, kr = c.rain * ramp(den, .45) / mass, ks = c.st * ramp(den, .4) / mass;
        for (let k = 0; k < 9; k += 3) {
          const hs = this.tall(c.p[k + 2], c.st), cut = WXC.min / 255 / den;   // the body: how many voxels the puff stands at its middle, and where its rim is
          const px = c.p[k], pz = c.p[k + 1], r2 = c.p[k + 2] * c.p[k + 2] + e2, i0 = 1 / (c.p[k + 2] * c.p[k + 2]), r = fine ? c.p[k + 2] : Math.sqrt(r2), ir = 1 / r2, A = fine ? 0 : den * nf * WX.lap * c.p[k + 2] * c.p[k + 2] * ir;
          const x0 = Math.max(0, Math.floor((px - r - J.ox) / S)), x1 = Math.min(N - 1, Math.floor((px + r - J.ox) / S)), z0 = Math.max(0, Math.floor((pz - r - J.oz) / S)), z1 = Math.min(N - 1, Math.floor((pz + r - J.oz) / S));
          for (let tz = z0; tz <= z1; tz++) {
            const az = J.oz / S + tz, dz = (tz + .5) * S + J.oz - pz;
            for (let tx = x0; tx <= x1; tx++) {
              const dx = (tx + .5) * S + J.ox - px, v = 1 - (dx * dx + dz * dz) * ir; if (v <= 0) continue; const o = (tz * N + tx) * 4;
              if (fine) {
                const vn = v * (.62 + .76 * nz[((az & 63) << 6) | ((J.ox / S + tx) & 63)]), D = Math.min(1, vn * den), d8 = D * 255 | 0;
                if (d8 > b[o]) b[o] = d8;
                if (d8 >= WXC.min) { const nt = this.stand(hs * (.7 + .6 * nz[(((az * 3 + 17) & 63) << 6) | ((J.ox / S + tx) * 3 + 5 & 63)]), vn - cut); if (nt > b[o + 3]) b[o + 3] = nt; }   // the same noise, finer: turrets
                if (c.rain > 0) { const g = clamp((D - .45) / .3, 0, 1) * c.rain * 255 | 0; if (g > b[o + 1]) b[o + 1] = g; }
                if (c.st > 0) { const g = clamp((D - .4) / .3, 0, 1) * c.st * 255 | 0; if (g > b[o + 2]) b[o + 2] = g; }
              } else {
                const D = Math.min(1, v * A);
                b[o] = 255.5 - (255 - b[o]) * (1 - D);
                if (kr > 0) b[o + 1] = 255.5 - (255 - b[o + 1]) * (1 - Math.min(1, D * kr));
                if (ks > 0) b[o + 2] = 255.5 - (255 - b[o + 2]) * (1 - Math.min(1, D * ks));
                // the body on a far level: the puff itself, not spread over the texel (the mean of a cover is wider than the cloud), with
                // the mean of its noise: as much of the sky and as tall as on level 0 (tools/cloud.test.mjs measures both)
                const v0 = (1 - (dx * dx + dz * dz) * i0) * nf;
                if (v0 * den * 255 >= WXC.min) { const nt = this.stand(hs, v0 - cut); if (nt > b[o + 3]) b[o + 3] = nt; }
              }
            }
          }
        }
      }
      if (++J.i > J.i1) { J.i = J.i0; J.j++; }
    }
    if (J.j > J.j1) {   // done: the new level takes over
      this.hint(b); const m = L.map; L.map = b; L.back = m; L.ox = J.ox; L.oz = J.oz; L.age = 0; this.job = null; if (fine) { this.map = b; this.ox = J.ox; this.oz = J.oz; }
      if (!IN_WORKER) {
        this.mkTex(); gl.activeTexture(gl.TEXTURE0 + WX_U); gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.tex); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, J.l, N, N, 1, gl.RGBA, gl.UNSIGNED_BYTE, b); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4); gl.activeTexture(gl.TEXTURE0);
        if (typeof Wgpu !== 'undefined' && Wgpu.dev) Wgpu.putWxLayer(J.l, b);
      }
    }
  },
  // The body of a cloud (19_wx.js WXC). tall: how many voxels a puff of radius r stands at its middle: a cloud is about as tall as it
  // is wide, a thundercloud towers. stand: the voxels of a column where the puff is v thick over its rim (0 at the rim, about 1 in
  // the middle, more where the noise swells it): a dome with steep sides, as a heap of cumulus has.
  tall(r, st) { return clamp(r * 1.1 / WXC.DH, 2, 16) * (1 + .5 * st); },
  stand(hs, v) { return v <= 0 ? 1 : Math.min(WXC.NT, Math.max(1, Math.ceil(hs * Math.pow(v, .8)))); },
  // the hints of a finished level for the ray (19_wx.js): bit 7 of A where the 4 x 4 block of the texel, widened by a texel on every
  // side, holds a cloud, bit 6 where its 16 x 16 block does (widened: the body between four texels is made of all four, so a block is
  // clear for the ray only with its ring, and two clear blocks side by side leave no seam between them to be read)
  hint(b) {
    const N = WX.N, set = (X, Z, n, bit) => { for (let z = Z; z < Z + n; z++) for (let o = (z * N + X) * 4 + 3, e = o + n * 4; o < e; o += 4) b[o] |= bit; };
    const any = (X, Z, n) => { for (let z = Math.max(0, Z - 1), z1 = Math.min(N, Z + n + 1); z < z1; z++) for (let x = Math.max(0, X - 1), x1 = Math.min(N, X + n + 1), o = (z * N + x) * 4 + 3; x < x1; x++, o += 4) if (b[o] & 63) return true; return false; };
    for (let o = 3; o < b.length; o += 4) b[o] &= 63;
    for (let Z = 0; Z < N; Z += 16) for (let X = 0; X < N; X += 16) { if (!any(X, Z, 16)) continue; set(X, Z, 16, 64);
      for (let z4 = Z; z4 < Z + 16; z4 += 4) for (let x4 = X; x4 < X + 16; x4 += 4) if (any(x4, z4, 4)) set(x4, z4, 4, 128); }
  },
  mkTex() {
    if (this.tex) return; const N = WX.N, t = this.tex = gl.createTexture(), T = gl.TEXTURE_2D_ARRAY;
    gl.activeTexture(gl.TEXTURE0 + WX_U); gl.bindTexture(T, t); gl.texImage3D(T, 0, gl.RGBA8, N, N, WX.L, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(N * N * 4 * WX.L));
    gl.texParameteri(T, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(T, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(T, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(T, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); gl.activeTexture(gl.TEXTURE0);
    Mem.setTex('wx', N * N * 4 * WX.L);
  },
  // which level holds a point of the world (the finest that does), -1: none
  holds(x, z) {
    for (let l = 0; l < this.nl; l++) { const L = this.lv[l], ix = Math.floor((x - this.dx - L.ox) / L.S), iz = Math.floor((z - this.dz - L.oz) / L.S); if (ix >= 0 && iz >= 0 && ix < WX.N && iz < WX.N) return l; }
    return -1;
  },
  // what the map says at a point of the world: k = 0 cloud, 1 rain, 2 thunder (0…1). The finest level that holds the point answers
  at(x, z, k) {
    if (!this.map || !this.on) return 0;
    for (let l = 0, N = WX.N; l < this.nl; l++) { const L = this.lv[l], ix = Math.floor((x - this.dx - L.ox) / L.S), iz = Math.floor((z - this.dz - L.oz) / L.S); if (ix >= 0 && iz >= 0 && ix < N && iz < N) return L.map[(iz * N + ix) * 4 + k] / 255; }
    return 0;
  },
  // The body of a cloud is a field of heights between the middles of the texels: the cell between four of them is cut into WXC.sub
  // small columns a side, each as tall as the four heights blended at its middle, in steps as fine as it is narrow (stand2). So a
  // cloud of the near level is of cubes four times smaller than its texels, with a rounded rim, and it is the same cloud as its map.
  // col: the cell of the ray over a point (the twin of wxCell, 19_wx.js) → o { l level, x0, z0, x1, z1 its corners, n: into how
  // many small columns a side it is cut (0: nothing stands in it: a block clear with its ring, or four empty texels), h: the four
  // heights, ix, iz: the first of the four texels }. false: no level holds the point.
  col(x, z, o) {
    for (let l = 0, N = WX.N; l < this.nl; l++) {
      const L = this.lv[l], S = L.S, cx = L.ox + this.dx, cz = L.oz + this.dz, fx = (x - cx) / S - .5, fz = (z - cz) / S - .5, ix = Math.floor(fx), iz = Math.floor(fz);
      if (ix < 0 || iz < 0 || ix > N - 2 || iz > N - 2) continue;
      const M = L.map, i = (iz * N + ix) * 4 + 3, a = M[i], m = a & 128 ? 1 : a & 64 ? 4 : 16, h = o.h; this._h.reads++;
      o.l = l; o.n = 0;
      o.ix = ix; o.iz = iz;
      if (m > 1) { const bx = Math.floor(ix / m) * m, bz = Math.floor(iz / m) * m;   // (clear with its ring; no farther than the level reaches: past it the next level answers)
        o.x0 = cx + Math.max(bx - .5, .5) * S; o.z0 = cz + Math.max(bz - .5, .5) * S; o.x1 = cx + Math.min(bx + m + .5, N - .5) * S; o.z1 = cz + Math.min(bz + m + .5, N - .5) * S; return true; }
      h[0] = a & 63; h[1] = M[i + 4] & 63; h[2] = M[i + N * 4] & 63; h[3] = M[i + N * 4 + 4] & 63; this._h.reads += 3;
      o.x0 = cx + (ix + .5) * S; o.z0 = cz + (iz + .5) * S; o.x1 = o.x0 + S; o.z1 = o.z0 + S; if (h[0] | h[1] | h[2] | h[3]) o.n = WXC.sub[Math.min(l, WXC.sub.length - 1)]; return true;
    }
    return false;
  },
  // the small column of a blended height hs (voxels) d from the eye (the clouds thin out towards the end of the map): nt voxels from
  // nb over the base, in steps of 1/n. Under half a voxel there is none; a thin one floats up to a voxel over the base (the rim of a
  // cloud is rounded from under too)
  stand2(hs, d, n, o) {
    const nt = Math.floor(hs * (1 - sstep(.7, 1, d / this.reach())) * n + .5) / n;
    if (nt < .5) { o.nt = o.nb = 0; return; }
    o.nt = nt; o.nb = Math.floor(clamp((WXC.rim + .5 - nt) / 2, 0, 1) * n + .5) / n;
  },
  // The height of a straight line of sight over the eye in the unbent world, t cells along it (dy: its climb a cell, h: its run a cell):
  // the little planet draws far things lower (pk: its k and its flat radius), so the line climbs through the world as a parabola.
  rayY(t, dy, h) { const e = Math.max(0, h * t - this.pk[1]); return dy * t + this.pk[0] * e * e; },
  // the first t after t0 at which that line is Y over the eye (1e9: never)
  rayRoot(Y, t0, dy, h) {
    const k = this.pk[0], w = this.pk[1], tb = k > 0 && h > 1e-6 ? w / h : 1e9;
    if (t0 < tb && Math.abs(dy) > 1e-7) { const t = Y / dy; if (t > t0 && t <= tb) return t; }
    if (tb < 1e8) { const A = k * h * h, B = dy - 2 * k * h * w, D = B * B - 4 * A * (k * w * w - Y);
      if (D >= 0) { const q = Math.sqrt(D), a = (-B - q) / (2 * A), b = (-B + q) / (2 * A), m = Math.max(t0, tb); if (a > m) return a; if (b > m) return b; } }
    return 1e9;
  },
  // The first voxel of a cloud along a ray from the eye (d: a unit vector), no farther than tmax: the twin of wxCast (19_wx.js), which
  // draws the clouds, step for step. Two grids, one inside the other (Amanatides and Woo 1987; the hierarchy after Museth 2014): the
  // cells between the texels of the clipmap, where clear blocks are crossed in one step by their hints, and inside a cell that holds a
  // cloud its small columns, walked with no more reads of the map (and not at all when the ray passes over or under all four heights).
  // → the distance (0: the eye is inside a cloud), or -1; this._h says the face (nx, ny, nz), the column (nb, nt, l, i), the voxel
  // from the base (slab), the steps taken and the texels read.
  cast(ex, ey, ez, dx, dy, dz, tmax = 1e9, steps = 128) {
    const H = this._h, o = this._cl, DH = WXC.DH, R = WXC.rim + .5, h = Math.hypot(dx, dz), B = WXC.H - ey, top = B + (WXC.NT + 1) * DH; let t = 0, ent = 3; H.steps = H.reads = 0;
    // (px, pz): the push across the side the ray has just crossed: the next cell is asked for a little way inside it (a point on the side
    // itself falls to either cell by the rounding, and a ray along an axis would stand still)
    let px = 0, pz = 0;
    if (!this.on || !this.map) return -1;
    if (B > 0 || top < 0) { t = Math.min(this.rayRoot(B, 0, dy, h), this.rayRoot(top, 0, dy, h)); if (t > 1e8) return -1; ent = 2; }   // an eye under or over the layer: straight to where the ray meets it
    for (let i = 0; i < steps && t <= tmax; i++) {
      H.steps++; if (!this.col(ex + dx * t + px, ez + dz * t + pz, o)) break;
      const tx = Math.abs(dx) > 1e-7 ? ((dx > 0 ? o.x1 : o.x0) - ex) / dx : 1e9, tz = Math.abs(dz) > 1e-7 ? ((dz > 0 ? o.z1 : o.z0) - ez) / dz : 1e9;
      const te = Math.max(Math.min(tx, tz), t), ya = this.rayY(t, dy, h), yb = this.rayY(te, dy, h);
      if (Math.max(ya, yb) < B || Math.min(ya, yb) > top) {   // under or over the layer all the way through the cell: on to where the ray meets the layer
        const r = Math.min(this.rayRoot(B, t, dy, h), this.rayRoot(top, t, dy, h)); if (r > 1e8) break;
        if (r > te) { t = r; ent = 2; px = pz = 0; continue; } }
      const n = o.n, g = o.h, hm = n ? Math.max(g[0], g[1], g[2], g[3]) : 0, rb = clamp((R - hm) / 2, 0, 1);
      if (n && !(Math.min(ya, yb) > B + (hm + rb + 1 / n) * DH || Math.max(ya, yb) < B + (rb - 1 / n) * DH)) {   // (no small column of the cell is lower or taller than that)
        const ss = (o.x1 - o.x0) / n; let ts = t, es = ent, qx = px, qz = pz;
        for (let k = 0; k < 8; k++) {
          const su = clamp(Math.floor((ex + dx * ts + qx - o.x0) / ss), 0, n - 1), sv = clamp(Math.floor((ez + dz * ts + qz - o.z0) / ss), 0, n - 1), x0 = o.x0 + su * ss, z0 = o.z0 + sv * ss, u = (su + .5) / n, v = (sv + .5) / n;
          const sx = Math.abs(dx) > 1e-7 ? ((dx > 0 ? x0 + ss : x0) - ex) / dx : 1e9, sz = Math.abs(dz) > 1e-7 ? ((dz > 0 ? z0 + ss : z0) - ez) / dz : 1e9, tes = Math.max(Math.min(sx, sz), ts);
          this.stand2((g[0] * (1 - u) + g[1] * u) * (1 - v) + (g[2] * (1 - u) + g[3] * u) * v, Math.hypot(x0 + ss / 2 - ex, z0 + ss / 2 - ez), n, o);
          if (o.nt > 0) {
            const c0 = B + o.nb * DH, c1 = c0 + o.nt * DH, y0 = this.rayY(ts, dy, h), y1 = this.rayY(tes, dy, h); let T = -1;
            if (y0 > c0 && y0 < c1) { T = es === 3 ? 0 : ts; H.nx = es === 0 ? -Math.sign(dx) : 0; H.nz = es === 1 ? -Math.sign(dz) : 0; H.ny = es < 2 ? 0 : y0 - c0 < c1 - y0 ? -1 : 1; H.slab = Math.floor((y0 - B) / DH * n) / n; }
            else if (y0 >= c1 && y1 < c1) { T = ts + (y0 - c1) / (y0 - y1) * (tes - ts); H.nx = H.nz = 0; H.ny = 1; H.slab = o.nb + o.nt - 1 / n; }
            else if (y0 <= c0 && y1 > c0) { T = ts + (c0 - y0) / (y1 - y0) * (tes - ts); H.nx = H.nz = 0; H.ny = -1; H.slab = o.nb; }
            if (T >= 0) { H.nb = o.nb; H.nt = o.nt; H.l = o.l; H.i = ((v < .5 ? o.iz : o.iz + 1) * WX.N + (u < .5 ? o.ix : o.ix + 1)) * 4; return T <= tmax ? T : -1; }
          }
          if (tes >= te - Math.max(.01, te * 1e-6)) break;
          es = sx < sz ? 0 : 1; ts = tes; const dl = Math.max(.05, ts * 1e-5); qx = es ? 0 : Math.sign(dx) * dl; qz = es ? Math.sign(dz) * dl : 0;
        }
      }
      ent = tx < tz ? 0 : 1; t = te; const dl = Math.max(.05, t * 1e-5); px = ent ? 0 : Math.sign(dx) * dl; pz = ent ? Math.sign(dz) * dl : 0;
    }
    return -1;
  },
  // Whether a cloud stands between the eye (ex, ey, ez) and a point (x, y, z) as it is seen (a far point is drawn lower on the little
  // planet: 77_airway.js asks with the height it draws at). The depth of the clouds hides what is drawn with the land by itself; this
  // is for whatever is drawn without it.
  hides(ex, ey, ez, x, y, z) {
    const D = Math.hypot(x - ex, y - ey, z - ez); if (!(D > 1e-6)) return false;
    return this.cast(ex, ey, ez, (x - ex) / D, (y - ey) / D, (z - ez) / D, D) >= 0;
  },
  // ---- every frame of the walk ----
  tick(dt, p, w, indoor) {
    if (!this.on) return;
    const tw = this.clock(), jump = Math.abs(tw - this.tw) > 5 + 3 * dt * (Walk.tk || 1), R = WX.N * WX.S / 2; this.tw = tw; this.dx = this.vx * tw; this.dz = this.vz * tw;
    const qx = p.x - this.dx, qz = p.z - this.dz;
    // The levels the view needs (a little ahead of it: the view grows smoothly, a level is there before the land it covers shows).
    // After a jump of the clock all of them are made at once; otherwise one job at a time, a portion a frame: the level that is the
    // most overdue (its age against its period WX.P, or the eye this far from its middle) goes next.
    const want = this.levels((this.bent ? Math.max(w.fogR || 0, this.skyR()) : w.fogR || 0) * 1.15), lv = this.lv;   // (a sky with a curve of its own is seen as far as its map goes)
    for (let l = want; l < lv.length; l++) if (lv[l] && lv[l].map && !(this.job && this.job.l === l)) { lv[l].back = lv[l].map; lv[l].map = null; }   // a level the view no longer needs: made anew before it is shown again
    if (!this.map || jump || this.dirty) { this.dirty = false; for (let l = 0; l < want; l++) { this.begin(l, qx, qz); while (this.job) this.step(1e9); } }
    else {
      for (let l = 0; l < want; l++) if (lv[l]) lv[l].age += dt;
      if (this.job) this.step(this.job.n);
      if (!this.job) { let bl = -1, bu = 1;
        for (let l = 0; l < want; l++) { const L = lv[l], h = R << l, u = !L || !L.map ? 9 + want - l : Math.max(L.age / WX.P[l], Math.max(Math.abs(qx - L.ox - h), Math.abs(qz - L.oz - h)) / Math.max(1024, 512 << l)); if (u > bu) { bu = u; bl = l; } }
        if (bl >= 0) this.begin(bl, qx, qz); }
    }
    { let n = 0; while (n < want && lv[n] && lv[n].map) n++; this.nl = n; }
    // the weather over the player's head, eased: sounds, the tone of the sky and of the fog, the wind
    // (an eye that has climbed through the base of the clouds is over the weather: no rain on it, no grey dome, the sun is out)
    const k = Math.min(1, dt * 1.5), up = 1 - sstep(WX.H - 40, WX.H + 40, p.y), c = this.at(p.x, p.z, 0) * up, r = this.at(p.x, p.z, 1) * up, s = this.at(p.x, p.z, 2) * up;
    this.c += (c - this.c) * k; this.r += (r - this.r) * k; this.s += (s - this.s) * k;
    this.gloom = .4 * sstep(.2, .75, this.c) + .2 * this.r + .4 * this.s;
    if ((this.scanT -= dt) <= 0) { this.scanT = 2; w.T.biome(p.x, p.z); this.cold = w.T.b === 1 ? 1 : 0; this.folk(); }
    this.snow += ((this.cold || 0) - this.snow) * Math.min(1, dt * .5);
    Wind.wx = .5 * this.r + .9 * this.s;
    for (let i = 0; i < 3; i++) Sky.ray[i] *= 1 - .9 * Math.min(1, this.c * 1.4);   // no beams of light under a cloud
    Sfx.rain(this.r * (1 - .75 * this.snow));
    // a rainbow may stand in the rain around when the sun is out over the eye and below 42° (higher, the whole circle is under the horizon);
    // where it stands is up to the shader: opposite the sun, only where the view meets falling rain
    { const e = Sky.sun[1]; this.bow = sstep(-.02, .05, e) * (1 - sstep(.6, .67, e)) * (1 - sstep(.35, .7, this.c)) * (1 - this.snow) * (Sky.classic ? 0 : 1); }
    // lightning
    const si = Math.floor(tw / WX.slot); if (si !== this.si) { this.si = si; this.strikes(si, p); }
    for (let i = this.plan.length - 1; i >= 0; i--) { const q = this.plan[i]; if (tw >= q.t) { this.plan.splice(i, 1); if (tw - q.t < 1) this.strike(q, p, w); } }
    for (let i = this.bolts.length - 1; i >= 0; i--) { const b = this.bolts[i]; if (!this.hold && (b.t += dt) > .3) this.bolts.splice(i, 1); }   // hold: a bolt stays lit (for pictures)
    for (let i = this.booms.length - 1; i >= 0; i--) { const b = this.booms[i]; if ((b.t -= dt) <= 0) { this.booms.splice(i, 1); Sfx.thunder(b.k); } }
    const b = this.bolts[0]; if (b && this.lit(b)) { this.fl = Math.max(this.fl, b.k); this.flx = b.x; this.flz = b.z; } else this.fl *= Math.exp(-dt * 10);
    if (this.fl < .01) this.fl = 0;
  },
  // which cells of the lightning grid are struck in this slot of time
  strikes(si, p) {
    if (this.snow > .5) return;   // no thunder in a snowfall
    const C = WX.cell, s = this.seed, R = 3200, i0 = Math.floor((p.x - this.dx - R) / C), i1 = Math.floor((p.x - this.dx + R) / C), j0 = Math.floor((p.z - this.dz - R) / C), j1 = Math.floor((p.z - this.dz + R) / C);
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const h = hash2(i + si * 131, j - si * 71, s + 931); if (h > .012) continue;
      const x = (i + hash2(i, j + si, s + 932)) * C + this.dx, z = (j + hash2(i + si, j, s + 933)) * C + this.dz;
      if (h < .012 * this.at(x, z, 2)) this.plan.push({ t: (si + hash2(i - si, j, s + 934)) * WX.slot, x, z, sd: (h * 1e9) | 0 });
    }
  },
  lit(b) { const t = b.t; return t < .07 || t > .12 && t < .19 || t > .24 && t < .28; },   // a bolt flickers: three strokes down one channel
  // a bolt from the base of the cloud to the ground: a broken line of vertical and level bars, with a branch or two that end in the air
  strike(q, p, w) {
    let g = w.T.at(q.x, q.z); g = Math.max(g, WL);
    const R = RNG(q.sd), d = Math.hypot(q.x - p.x, q.z - p.z), H = Math.max(WX.H, g + 200), bars = [], n = 13;
    const walk = (x, y, z, y1, n, sp, tx, tz) => {
      for (let k = 0; k < n; k++) {
        const f = (k + 1) / n, ny = y + (y1 - y) / (n - k), nx = tx == null ? x + R.range(-sp, sp) : lerp(x, tx, 1 / (n - k)) + R.range(-sp, sp) * (1 - f), nz = tz == null ? z + R.range(-sp, sp) : lerp(z, tz, 1 / (n - k)) + R.range(-sp, sp) * (1 - f);
        bars.push([x, ny, z, x, y, z], [Math.min(x, nx), ny, z, Math.max(x, nx), ny, z], [nx, ny, Math.min(z, nz), nx, ny, Math.max(z, nz)]);
        if (tx != null && k > 2 && k < n - 3 && R.chance(.22)) walk(nx, ny, nz, ny - (y - y1) * R.range(.15, .3), 4, 26, null, null);
        x = nx; y = ny; z = nz;
      }
    };
    walk(q.x + R.range(-90, 90), H, q.z + R.range(-90, 90), g, n, 30, q.x, q.z);
    const k = clamp(1.15 - d / 3600, .2, 1);
    this.bolts.unshift({ x: q.x, z: q.z, t: 0, k, bars, y1: H, h: H - g }); if (this.bolts.length > 3) this.bolts.length = 3;
    this.booms.push({ t: d / 1700, k });   // sound takes its time: 340 m/s
    if (typeof Evt !== 'undefined' && d < 600) Evt.emit({ k: 'noise', x: q.x, z: q.z, r: 60 });
  },
  // the neighbours of the home street who are caught by the rain outdoors run home (some do not mind a little rain: a matter of temper)
  folk() {
    if (typeof Town === 'undefined' || this.snow > .5) return;
    for (const c of Town.ppl) {
      if (!c.fam || c.hide || !c.steps) continue;
      const r = this.at(c.x, c.z, 1); if (r < .3) { if (r < .05) c.wxF = 0; continue; }
      if (Life.inHouse(c.fam, c.x, c.z)) { c.wxF = 0; continue; } if (c.wxF) continue;
      c.wxF = 1; if (hash2(c.fam.i, c.n, 941) < .15 && this.at(c.x, c.z, 2) < .3) continue;
      Life.flee(c, '☔ ' + tr('бежит домой от дождя', 'is running home out of the rain'), 40, '☔ ' + tr('пережидает дождь дома', 'is waiting out the rain at home'));
    }
  },
  // ---- drawing ----
  // the uniforms of the weather for a program that has the main fragment shader
  bind(u, cam) {
    if (!u.uWx) return; if (!this.tex) this.mkTex();
    gl.uniform1i(u.uWx, WX_U); const on = this.live && this.map;
    if (on) { gl.uniform4f(u.uWxO, this.nl, 0, 0, this.live); gl.uniform3fv(u.uWxL, this.corners(cam)); gl.uniform2f(u.uWxE, this.r, this.snow); } else gl.uniform4f(u.uWxO, 0, 0, 0, 0);
  },
  // uWxL: the corner of every level from the eye and 1 / its side
  corners(cam) { const a = this._lu; for (let l = 0; l < this.nl; l++) { const L = this.lv[l]; a[l * 3] = L.ox + this.dx - cam.eye[0]; a[l * 3 + 1] = L.oz + this.dz - cam.eye[2]; a[l * 3 + 2] = 1 / (WX.N * L.S); } return a; },
  // The light of the sky with the flash of a bolt in it. What a cloud takes of it is taken where the cloud is (wxLit, 19_wx.js):
  // the weather over the eye does not dim the light of a place under another sky.
  ambient() { const a = this.amb, f = this.live ? this.fl : 0; a[0] = Sky.amb[0] + f * .5; a[1] = Sky.amb[1] + f * .55; a[2] = Sky.amb[2] + f * .7; return a; },
  fog() { return this.live ? 1 - .42 * this.gloom : 1; },
  sky(u, cam) {
    if (!this.tex) this.mkTex();
    gl.uniform1i(u.uWx, WX_U); const on = this.live && this.map;
    if (!on) { gl.uniform4f(u.uWxO, 0, 0, 0, 0); return; }
    gl.uniform4f(u.uWxO, this.nl, 0, 0, Math.min(1, this.live)); gl.uniform3fv(u.uWxL, this.corners(cam));
    gl.uniform4f(u.uWxH, Math.max(WX.H - cam.eye[1], 170), WX.DH, this.reach(), this.gloom);
    // the clouds as bodies (19_wx.js): where their base is from the eye, how many steps a ray may take (more on a faster device; none from
    // straight above without perspective: the map shows the land), the bend of the little planet around the eye, the depth of the camera
    const pk = this.pk, bent = cam.bk > 0 && Math.hypot(cam.eye[0] - cam.bx, cam.eye[2] - cam.bz) < 8;
    // THE SKY HAS A CURVE OF ITS OWN. The land is bent so that its far edge sets behind the horizon, and that edge follows the view; the
    // clouds are not what the view ends at. Bent with the land of a short view they came down to the horizon a kilometre away and stood
    // there as a white wall over the far land. Their curve is that of the widest view the map of the clouds has (Wx.skyR), never
    // tighter, so the sky is the same at every quality; a view wider than that bends them as it bends its land.
    this.bent = bent;
    if (bent) this.curve(cam.bk, cam.bw, cam.eye[1], pk); else pk[0] = pk[1] = 0;
    gl.uniform4f(u.uWxC, WX.H - cam.eye[1], cam.ortho ? 0 : clamp(Math.round(64 + 5 * Quality.cur()), 64, 128), pk[0], pk[1]);
    gl.uniform3fv(u.uWxF, cam.f); gl.uniform2f(u.uWxZ, cam.p[10], cam.p[14]);
    { const a = this._li2 || (this._li2 = new Float32Array(WX.L * 2)); for (let l = 0; l < this.nl; l++) { const L = this.lv[l]; a[l * 2] = ((L.ox / L.S) % 1024 + 1024) % 1024; a[l * 2 + 1] = ((L.oz / L.S) % 1024 + 1024) % 1024; } gl.uniform2fv(u.uWxI, a); }
    gl.uniform4f(u.uFl, this.flx - cam.eye[0], this.flz - cam.eye[2], this.fl, WX.N);
    const S = Sky.sun; gl.uniform4f(u.uBow, -S[0], -S[1], -S[2], Render.uw ? 0 : this.bow);
  },
  // after the scene of an eye, blending on: the bolts and the drops
  draw(cam) {
    if (!this.live || !this.map || Render.uw) return;
    const b = this.bolts[0];
    if (b && this.lit(b)) {
      const pd = Math.max(0, Math.hypot(b.x - cam.bx, b.z - cam.bz) - cam.bw), dy0 = cam.bk > 0 ? pd * pd * cam.bk : 0, w = 2.5 + Math.hypot(b.x - cam.eye[0], b.z - cam.eye[2]) / 220, col = [1, 1, .9, 1];
      gl.disable(gl.CULL_FACE);
      // on the little planet the far land sinks below the horizon and the clouds do not: the foot of the bolt follows the land, its top stays at the cloud
      // A bolt beyond the far plane of the camera is drawn nearer and smaller by the same factor: the same place on the screen.
      const e = cam.eye, k = Math.min(1, cam.far * .8 / (Math.hypot(b.x - e[0], b.z - e[2]) + 120)), X = v => e[0] + (v - e[0]) * k, Y = v => e[1] + (v - e[1]) * k, Z = v => e[2] + (v - e[2]) * k;
      for (const s of b.bars) {
        const d0 = dy0 * clamp((b.y1 - s[1]) / b.h, 0, 1), d1 = dy0 * clamp((b.y1 - s[4]) / b.h, 0, 1), y = s[1] - d0, h = s[4] - d1 - y;
        Render.box(cam, X(s[0] - w / 2), Y(y), Z(s[2] - w / 2), (s[3] - s[0] + w) * k, (h + w * .5) * k, (s[5] - s[2] + w) * k, col); Render.box(cam, X(s[0]), Y(y), Z(s[2]), (s[3] - s[0] + .01) * k, h * k, (s[5] - s[2] + .01) * k, col, 1);
      }
      gl.enable(gl.CULL_FACE);
    }
    let r = 0; for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) r = Math.max(r, this.at(cam.eye[0] + i * WX.S, cam.eye[2] + j * WX.S, 1));
    if (r <= 0) return;
    const u = PRN.u, sn = this.snow > .5 ? 1 : 0, lv = Walk.w && Walk.w.lv, ok = lv && lv.tex, d = Render.day, wv = 4 + 10 * Wind.s;
    gl.useProgram(PRN.p); gl.uniformMatrix4fv(u.uVP, false, cam.vp); gl.uniform3fv(u.uEye, cam.eye); gl.uniform1f(u.uT, this.tw % 512); gl.uniform1f(u.uSnow, sn);
    if (sn) { gl.uniform3f(u.uVel, Wind.e.x * wv * .5, -7, Wind.e.z * wv * .5); gl.uniform3f(u.uTail, 0, .55, 0); gl.uniform4f(u.uCol, .5 + .5 * d, .52 + .48 * d, .6 + .4 * d, .95); }
    else { const vx = Wind.e.x * wv, vz = Wind.e.z * wv; gl.uniform3f(u.uVel, vx, -62, vz); gl.uniform3f(u.uTail, vx * -.055, 62 * .055, vz * -.055); gl.uniform4f(u.uCol, .3 + .5 * d, .34 + .52 * d, .45 + .5 * d, .55); }
    gl.uniform4f(u.uWxO, this.ox + this.dx - cam.eye[0], this.oz + this.dz - cam.eye[2], 1 / (WX.N * WX.S), this.live); gl.uniform1i(u.uWx, WX_U);
    gl.uniform1i(u.uLight, 2); gl.uniform1f(u.uLMix, ok ? 1 : 0); if (ok) { gl.uniform3f(u.uLSize, lv.sx, lv.sy, lv.sz); gl.uniform3f(u.uLOrg, lv.tx, lv.ty, lv.tz); gl.uniform2f(u.uLWrap, lmod(lv.tx, lv.sx), lmod(lv.tz, lv.sz)); }
    gl.bindVertexArray(null); gl.drawArrays(gl.LINES, 0, WX.drops * 2);
    gl.useProgram(PM.p);
  },
};
