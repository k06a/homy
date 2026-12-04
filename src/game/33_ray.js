// ---------- the far horizon drawn by a ray (always on since v288; the mesh tiles stay only as a fallback) ----------
// The far levels of the landscape (cubes of 3.2 m and bigger) can be drawn without any mesh: every tile is a 32×32 field of
// columns (the height of the top and its colour) kept in one texture, a "clipmap" with a layer per level that wraps around,
// and one full-screen pass walks the ray of every pixel over those columns. The cost is per pixel and does not grow with
// the distance; a tile takes 4 KB instead of a mesh. Trees, houses and towns of those levels become columns.
// A texel: 9 bits of height, 2 bits of the parity of the wrap (a stale tile from one turn of the texture away is told apart),
// a "holds data" bit, then the colour as 6-7-6 bits. The first RAYC levels (the ones that still have trees) get a second
// layer for the crowns, slabs with air under them: 9 bits of the bottom, 6 of the thickness (in twos), a "trunk" bit (a thin
// trunk stands in the middle of the cell, from the ground to the crown), the colour as 5-6-5 bits.
// Why it is the only mode (measured on an M5 Max at 2048×1536, same view and radius; tools/ray.bench.mjs): the mesh rings add a ring of
// tiles per doubling of the distance, and their pixel-sized faces are the worst case of a rasterizer (2×2 quads shaded for one pixel):
// 20 km took 29.6 ms, 713k triangles, 549 draws as meshes and 8.9 ms, 155k, 273 by the ray (the pass alone 0.2-1.1 ms). The ray costs
// per pixel, so on a weak GPU the frame-rate controller answers with fewer pixels, as for everything else. Meshes are used only where
// the ray cannot be: the big map (it looks straight down at one level), the start screen preview, and a GPU that fails the shader.
const RAYK = 3, RAYFAR = 2, RAYC = 2;   // the first level the ray takes (cubes of 3.2 m); how many times farther the view reaches with it
const VS_RAY = `#version 300 es
void main(){ vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2)); gl_Position = vec4(p*2. - 1., 1., 1.); }`;
const FS_RAY = `#version 300 es
precision highp float; precision highp int; precision highp sampler2DArray;
uniform vec4 uRect, uPl; uniform vec3 uF, uR, uU, uEye, uSun, uAmb, uSunC, uFogCol, uDirt, uBark;
uniform vec4 uHz; uniform float uTime, uFogR, uLodC, uFar, uShOn, uIn; uniform int uTop, uHi, uMsk, uSh, uSkip; uniform sampler2DArray uClip, uMax;
out vec4 o;
const float FOGB[16] = float[16](0.,8.,2.,10.,12.,4.,14.,6.,3.,11.,1.,9.,15.,7.,13.,5.);
${typeof FOG_GLSL === 'undefined' ? '' : FOG_GLSL}
${typeof WX_GLSL === 'undefined' ? '' : WX_GLSL}
uniform float uDay;
// the little planet: beyond uPl.w the picture bends down, so against the real heights the ray bends up
float bend(float s){ float d = max(0., s - uPl.w); return d*d*uPl.z; }
void main(){
  vec2 p = (gl_FragCoord.xy - uRect.xy)/uRect.zw*2. - 1.;
  vec3 rd = normalize(uF + p.x*uR + p.y*uU);
  float L = length(rd.xz); if (L < 1e-4) discard;
  vec2 dir = rd.xz/L; if (abs(dir.x) < 1e-6) dir.x = 1e-6; if (abs(dir.y) < 1e-6) dir.y = 1e-6;
  float sl = rd.y/L; vec2 e = uEye.xz, q = e - uPl.xy, inv = 1./dir, sg = step(0., dir);
  // the rings are circles around the player with the same dither as the borders of the mesh levels: s where the ray leaves a circle
  float qb = dot(q, dir), qc = dot(q, q);
  ivec2 lp = ivec2(gl_FragCoord.xy) >> 1; float dth = 1. + (FOGB[(lp.x & 3) + (lp.y & 3)*4]/16. - .47)*.1;
#define U32(t) (uint(t.r*255. + .5) | uint(t.g*255. + .5) << 8 | uint(t.b*255. + .5) << 16 | uint(t.a*255. + .5) << 24)
#define SAT(r) (-qb + sqrt(max(0., qb*qb - qc + (r)*(r))))
#define OK(v, c) (((v >> 11) & 1u) == 1u && ((v >> 9) & 3u) == uint(((c.x >> uSh) & 1) | (((c.y >> uSh) & 1) << 1)))
  int k = ${RAYK}, ax = 0; float s = SAT(float(2 << k)*uLodC*uIn/dth), sEnd = k >= uTop ? SAT(uFar + 40.) : SAT(float(4 << k)*uLodC/dth);
  int kind = 0, tax = 0, lk = -1; ivec2 lt = ivec2(0); float hs = 0., hy = 0., hp = -1., drop = 1e9; uint w = 0u;
  // A ray that is under the ground when it reaches the first ring has its surface nearer, where the meshes draw. While those meshes are
  // on their way (a new place, the stop after a fast flight) the pixel is a hole, and the ray must not paint it: up to build 502 it took
  // the side of the first column it started in, every pixel of one bearing the same one, and the land under the player was a fan of
  // streaks from the point below (Anton, 2026-12-03). So the ray looks three columns back (the fields are kept that far inside the ring):
  // well under the ground there means no picture; above it there, a column it starts inside is a real wall (a cliff at the border).
  // Behind the horizon of the little planet the globe itself hides the land (19_horizon.js). In the bent picture this ray is a straight
  // line of the slope sl: under the line of the horizon (uHz.y) it has nothing to show farther than the horizon stands (uHz.x). Up to
  // build 588 it went on, bent up, and painted the land of the far side into every hole of the near land.
  float hzS = sl < uHz.y ? uHz.x : 1e9;
  float s0 = s; bool known = false;
  { float st = float(2 << k), sp = s0 - st*3.;
    if (sp > 0.) { ivec2 c = ivec2(floor((e + dir*sp)/st)); uint v = U32(texelFetch(uClip, ivec3(c & uMsk, 0), 0));
      if (((v >> 11) & 1u) == 1u && ((v >> 9) & 3u) == uint(((c.x >> uSh) & 1) | (((c.y >> uSh) & 1) << 1))) { if (uEye.y + sl*sp + bend(sp) < float(v & 511u) - st*1.5) discard; known = true; } } }
  for (int i = 0; i < 900; i++) {
    if (s >= sEnd) { if (k >= uTop) break; k++; sEnd = k >= uTop ? SAT(uFar + 40.) : SAT(float(4 << k)*uLodC/dth); continue; }
    float st = float(2 << k), yin = uEye.y + sl*s + bend(s);
    if (s >= hzS) break;   // behind the horizon: the globe hides the rest of the way
    if (yin > 400. && sl + 2.*uPl.z*max(0., s - uPl.w) > 0.) break;   // above everything and rising
    ivec2 c = ivec2(floor((e + dir*(s + st*.002))/st));
    // a new tile: its highest top is known (a tiny texture, zero for a tile not loaded), and a ray that stays above it crosses
    // the whole tile in one step. The ray is convex (the planet bends it up), so its lowest point is at one of the ends
    // when it only rises or only falls there.
    ivec2 tc = c >> 5;
    if (uSkip == 1 && (tc != lt || k != lk)) {
      lt = tc; lk = k;
      float m = texelFetch(uMax, ivec3(tc & (uMsk >> 5), k - ${RAYK}), 0).r*510.;
      if (m == 0.) { ivec2 t2 = tc; for (int j = k + 1; j <= uHi && m == 0.; j++) { t2 >>= 1; m = texelFetch(uMax, ivec3(t2 & (uMsk >> 5), j - ${RAYK}), 0).r*510.; } }   // (not loaded: the coarser tile kept in its place, see below)
      if (m == 0. && k > ${RAYK}) { ivec2 t2 = tc << 1; for (int j = 0; j < 4; j++) m = max(m, texelFetch(uMax, ivec3((t2 + ivec2(j & 1, j >> 1)) & (uMsk >> 5), k - 1 - ${RAYK}), 0).r*510.); }   // (or the finer tiles of a place left behind)
      vec2 tt = ((vec2(tc) + sg)*st*32. - e)*inv; float sT = min(min(tt.x, tt.y), sEnd), yT = uEye.y + sl*sT + bend(sT);
      if ((sl + 2.*uPl.z*max(0., s - uPl.w) >= 0. && yin > m) || (sl + 2.*uPl.z*max(0., sT - uPl.w) <= 0. && yT > m)) { hp = -1.; ax = tt.x < tt.y ? 0 : 1; s = max(sT, s + st*.001); continue; }
    }
    vec2 tb = ((vec2(c) + sg)*st - e)*inv; float se = min(min(tb.x, tb.y), sEnd);
    vec4 t = texelFetch(uClip, ivec3(c & uMsk, k - ${RAYK}), 0);
    uint v = U32(t); bool have = OK(v, c), own = have;
    // a tile of this level that is not loaded yet: the tile of the next level is kept in its place until it is (Land.lodPast), and
    // its columns stand in (twice as coarse, without the crowns). Up to build 544 the ray saw nothing there: the fog.
    if (!have) { ivec2 c2 = c; for (int j = k + 1; j <= uHi; j++) { c2 >>= 1; uint v2 = U32(texelFetch(uClip, ivec3(c2 & uMsk, j - ${RAYK}), 0)); if (OK(v2, c2)) { v = v2; have = true; break; } } }   // (not loaded: a coarser tile kept in its place, of any level up to the highest that holds a tile, uHi: Land.lodOver, lodAbove)
    // behind the player it is the other way round: the finer tile is kept until the coarser one of its place has come (Land.lodOver)
    if (!have && k > ${RAYK}) { ivec2 c2 = c << 1; uint v2 = U32(texelFetch(uClip, ivec3(c2 & uMsk, k - 1 - ${RAYK}), 0)); if (OK(v2, c2)) { v = v2; have = true; } }
    if (have) {
      // kinds of a hit: 1 the side of a column, 2 its top; 3-5 the side, top and underside of a crown; 6 a trunk
      float h = float(v & 511u), yout = uEye.y + sl*se + bend(se), best = 1e9;
      // (a column met from the unknown, a tile not loaded yet or the start of the ring with nothing known before it, far under its top:
      // what the ray would have hit is not known, so no wall is made up for it, a curtain in the colour of the column's top)
      if (yin < h && hp < 0. && h - yin > st*1.5 && !(known && s < s0 + st*.5)) break;
      if (yin < h) { best = s; kind = 1; hy = yin; w = v; drop = hp < 0. ? 0. : h - hp; }
      else {
        if (yout < h) { best = s + (se - s)*(yin - h)/(yin - yout); kind = 2; hy = h; w = v; }
        if (own && k < ${RAYK + RAYC}) {
          uint u = U32(texelFetch(uClip, ivec3(c & uMsk, k + ${LODN - 2 * RAYK}), 0)); float th = float((u >> 9) & 63u)*2.;
          if (th > 0.) {
            // a crown is a slab over the column with air under it: the ray passes below, between the trunks
            float cb = float(u & 511u), ct = cb + th, sc = 1e9, cy = 0.; int kc = 0;
            if (yin < ct && yin >= cb) { sc = s; kc = 3; cy = yin; }
            else if (yin >= ct && yout < ct) { sc = s + (se - s)*(yin - ct)/(yin - yout); kc = 4; cy = ct; }
            else if (yin < cb && yout > cb) { sc = s + (se - s)*(cb - yin)/(yout - yin); kc = 5; cy = cb; }
            if (kc > 0 && sc < best) { best = sc; kind = kc; hy = cy; w = u; }
            if (((u >> 15) & 1u) == 1u) {
              vec2 cc = (vec2(c) + .5)*st, t0 = (cc - st*.15 - e)*inv, t1 = (cc + st*.15 - e)*inv, mn = min(t0, t1), mx = max(t0, t1);
              float ta = max(mn.x, mn.y), tz = min(mx.x, mx.y), yt = uEye.y + sl*ta + bend(ta);
              if (ta < tz && ta > s && ta < best && yt < cb && yt >= h) { best = ta; kind = 6; hy = yt; tax = mn.x > mn.y ? 0 : 1; }
            }
          }
        }
      }
      if (kind > 0) { hs = best; break; }
      hp = h;
    } else hp = -1.;
    ax = tb.x < tb.y ? 0 : 1; s = max(se, s + st*.001);
  }
  if (kind == 0 || hs > hzS) discard;
  vec3 c = kind < 3 ? vec3(float((w >> 13) & 63u)/63., float((w >> 19) & 127u)/127., float((w >> 26) & 63u)/63.) : kind == 6 ? uBark : vec3(float((w >> 16) & 31u)/31., float((w >> 21) & 63u)/63., float((w >> 27) & 31u)/31.);
  if (kind == 1 && c.g > c.r*1.12 && c.g > c.b*1.25 && drop > 5.*float(1 << k)) c = uDirt;   // a tall step of a grassy slope shows earth, as the meshes do
  if (kind == 6) ax = tax;
  bool top = kind == 2 || kind == 4;
  vec3 wn = top ? vec3(0., 1., 0.) : kind == 5 ? vec3(0., -1., 0.) : ax == 0 ? vec3(-sign(dir.x), 0., 0.) : vec3(0., 0., -sign(dir.y));
  // the same light as the far tiles get in the main shader (open sky, no cast shadows that far), under the same weather: the cloud
  // over this very point takes its sun and its sky light, its rain wets the ground and hangs between it and the eye (19_wx.js)
  vec3 wp = vec3(e.x + dir.x*hs, hy, e.y + dir.y*hs), vd = wp - uEye;
  vec4 wx = wxMap(vd.xz); vec3 wl = wxLit(wx);
  float ndl = dot(wn, uSun), ind = .87 + .09*wn.y + .05*wn.x;
  c = wxWet(c, wx, 1.);
  vec3 lit = uAmb*(ind*wl.x) + uSunC*(max(ndl, 0.)*wl.y);
  if (uShOn < -.5) lit = uAmb*(wl.z*(.72 + .32*ndl));
  c *= .94*max(lit, vec3(1.,.86,.62)*.28*ind);
  c = wxHaze(c, wx, length(vd), 1., uDay);
  float fN = fogN(normalize(vd), uTime);
  float fw2 = step(uFogR*.6, length(vd)*(1. + .45*(fN - .5)));   // opaque billows, as in FS_MAIN
  if (fw2 > 0. && fw2 < 1.) fw2 = clamp(floor(fw2*6. + (FOGB[(lp.x & 3) + (lp.y & 3)*4] + .5)/16.)/6., 0., 1.);
  o = vec4(mix(c, fogC(uFogCol, fN), fw2), 1.);
}`;
const RayFar = {
  on: !IN_WORKER, P: null, tex: null, mx: null, rs: 512, ts: 4, skip: 1, bench: 0, own: null, zero: null, land: null, dirt: [.4, .3, .2], bark: [.3, .2, .1], ms: 0, n: 0,
  // the texture belongs to one land at a time (the world the player walks in)
  // The side of the texture follows the ring it has to hold. A level keeps its tiles out to 1.3 of its ring and asks again for any
  // tile missing within 1.08 of it, so two tiles one turn of the texture apart (2·(2.16·lodC + 61) cells) would push each other
  // out for ever: the side must exceed that (fit: the largest lodC a side holds; 512: 90, 1024: 209, 2048: 445). An M5 Max at
  // 2048×1536 has lodC ≈ 284, where 1024 reloaded 200 tiles in 15 s standing still. The texture may take an eighth of the memory
  // budget at most (top: 1024 on a phone or a tablet, 29 MB; 2048 on a computer, 117 MB), and lodC is held to what it holds
  // (cap(), Walk.draw): on a phone the far rings start a little nearer rather than the page being killed. A smaller side is taken
  // back only well inside its limit. A tile itself does not depend on the side: when the side changes the tiles move (resize).
  fit(s) { return (s - 122) / 4.32; },
  top() { const n = LODN - RAYK + RAYC; let s = 2048; while (s > 512 && s * s * n * 4 > Mem.budget * 1048576 / 8) s >>= 1; return s; },
  cap() { return this.fit(this.top()); },
  need(L) { const c = L.lodC, t = this.top(), ok = s => s >= t || c <= this.fit(s) * (s >= this.rs ? 1 : .9); return ok(512) ? 512 : ok(1024) ? 1024 : 2048; },
  // a GPU that cannot build the pass (or hold its texture) draws the far levels as meshes, as before the ray
  fail(L, e) { console.warn('ray horizon off:', e && e.message ? e.message.slice(0, 300) : e); this.on = false; this.dead = true; if (L) { L.rayDrop(); this.drop(L); } },
  bind(L) {
    if (this.land === L && this.tex) return true;
    if (!this.P) try { this.P = compile(VS_RAY, FS_RAY); } catch (e) { this.fail(L, e); return false; }
    while (gl.getError()) ;
    if (this.tex) { gl.deleteTexture(this.tex); gl.deleteTexture(this.mx); }
    const n = LODN - RAYK + RAYC, rs = this.rs, nt = rs >> 5; this.tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.tex); gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 1, gl.RGBA8, rs, rs, n);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_S, gl.REPEAT); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_T, gl.REPEAT);
    // the highest top of every tile, in twos (0: no tile there): the ray skips a tile it flies over
    this.mx = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.mx); gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 1, gl.R8, nt, nt, LODN - RAYK);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    this.own = []; for (let i = 0; i < LODN - RAYK; i++) this.own.push(new Float64Array(nt * nt).fill(NaN));
    this.zero = this.zero || new Uint8Array(LODT * LODT * 4); this.land = L; Mem.setTex('ray', rs * rs * n * 4);
    if (gl.getError() === gl.OUT_OF_MEMORY) { this.fail(L, 'no memory for the texture'); return false; }
    const u8 = new Uint8Array(16); L._fill(L.B.dirt, u8, 0); this.dirt = [u8[8] / 255, u8[9] / 255, u8[10] / 255]; L._fill(L.B.bark, u8, 0); this.bark = [u8[8] / 255, u8[9] / 255, u8[10] / 255];
    return true;
  },
  // Another side of the texture (the size of a cell on the screen changed: the frame-rate controller moved the view radius, the
  // binoculars, the window): THE TILES MOVE to their places in the new texture (a tile's place is its coordinates modulo the side, so
  // every place changes; each tile keeps the 4 or 8 KB it was made of for that). Up to build 557 the texture was dropped and every
  // tile of the ray horizon was asked for again: all the land past the mesh levels went blank for the seconds the workers needed (500
  // tiles and more), every time the size moved over a limit. Now nothing is built again and nothing leaves the picture. Two tiles
  // one turn of a smaller texture apart cannot both stay: the nearer one does (as put() lets the new one push the old one out).
  resize(L, rs) {
    const had = this.land === L && !!this.tex; this.rs = rs; this.ts = Math.log2(rs) - 5; if (!had) return;
    gl.deleteTexture(this.tex); gl.deleteTexture(this.mx); this.tex = this.mx = null; if (!this.bind(L)) return;   // (no memory for it: fail() has dropped the tiles)
    const tm = (1 << this.ts) - 1, px = L.px, pz = L.pz; let moved = 0, out = 0;
    for (let k = RAYK; k < LODN; k++) {
      const m = L.lods[k], own = this.own[k - RAYK], T = []; for (const [key, t] of m) if (t.f && t.buf) T.push([Math.hypot((t.x0 + t.x1) / 2 - px, (t.z0 + t.z1) / 2 - pz), key, t]); else m.delete(key);
      T.sort((a, b) => a[0] - b[0]);
      for (const [, key, t] of T) { const tx = Math.floor(key / 65536) - 32768, tz = key % 65536 - 32768, sl = (tx & tm) + ((tz & tm) << this.ts); if (own[sl] === own[sl]) { m.delete(key); out++; continue; } own[sl] = key; this.up(k, tx, tz, t); moved++; }
    }
    this.moved = moved; this.pushed = out; if (out) L.lplan = null;   // (the tiles pushed out are asked for again where they are wanted)
  },
  drop(L) { if (this.land !== L) return; if (this.tex) { gl.deleteTexture(this.tex); gl.deleteTexture(this.mx); } this.tex = null; this.land = null; Mem.setTex('ray', 0); },
  // a tile of the field goes into its place in the texture; the tile that lay there (one turn of the texture away) is forgotten
  put(L, k, tx, tz, d) {
    if (!this.bind(L)) return { f: 1, no: 0, nt: 0, x0: d.x0, z0: d.z0, x1: d.x1, z1: d.z1, y0: 0, y1: 0, M: null, mesh: { free() {} } };
    const l = k - RAYK, tm = (1 << this.ts) - 1, sl = (tx & tm) + ((tz & tm) << this.ts), key = ckey(tx, tz), old = this.own[l][sl];
    if (old === old && old !== key) L.lods[k].delete(old);
    this.own[l][sl] = key;
    const u = new Uint32Array(d.buf), nn = LODT * LODT; let m = 1;
    for (let q = 0; q < nn; q++) { let h = u[q] & 511; if (u.length > nn) { const c = u[nn + q], th = (c >>> 9 & 63) * 2; if (th && (c & 511) + th > h) h = (c & 511) + th; } if (h > m) m = h; }
    const t = { f: 1, buf: d.buf, m: Math.min(255, m + 1 >> 1), no: 0, nt: 0, x0: d.x0, z0: d.z0, x1: d.x1, z1: d.z1, y0: 0, y1: 0, M: null, mesh: { free: () => { t.buf = null; this.clear(L, k, tx, tz); } } };   // (buf, m: what it was made of and its top, kept for resize)
    this.up(k, tx, tz, t); return t;
  },
  // the texels of tile t into its place. Each texel says which turn of the texture its tile is of (two bits, FS_RAY OK: a tile left
  // from one turn away is no tile of this place); that depends on the side, so it is written here, not where the tile is made.
  up(k, tx, tz, t) {
    const l = k - RAYK, ts = this.ts, tm = (1 << ts) - 1, X = tx & tm, Z = tz & tm, nn = LODT * LODT, u = new Uint32Array(t.buf, 0, nn), par = (((tx >> ts) & 1) | ((tz >> ts) & 1) << 1) << 9;
    for (let q = 0; q < nn; q++) u[q] = (u[q] & ~(3 << 9) | par) >>> 0;
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.tex); gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, X * LODT, Z * LODT, l, LODT, LODT, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(t.buf, 0, nn * 4));
    if (l < RAYC) gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, X * LODT, Z * LODT, LODN - RAYK + l, LODT, LODT, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(t.buf, nn * 4, nn * 4));
    this.one = this.one || new Uint8Array(1); this.one[0] = t.m;
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.mx); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, X, Z, l, 1, 1, 1, gl.RED, gl.UNSIGNED_BYTE, this.one); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
  },
  clear(L, k, tx, tz) {
    if (this.land !== L || !this.tex) return;
    const l = k - RAYK, tm = (1 << this.ts) - 1, X = tx & tm, Z = tz & tm, sl = X + (Z << this.ts); if (this.own[l][sl] !== ckey(tx, tz)) return;
    this.own[l][sl] = NaN; gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.tex); gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, X * LODT, Z * LODT, l, LODT, LODT, 1, gl.RGBA, gl.UNSIGNED_BYTE, this.zero);
    if (l < RAYC) gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, X * LODT, Z * LODT, LODN - RAYK + l, LODT, LODT, 1, gl.RGBA, gl.UNSIGNED_BYTE, this.zero);
    this.one[0] = 0; gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.mx); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, X, Z, l, 1, 1, 1, gl.RED, gl.UNSIGNED_BYTE, this.one); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
  },
  // one pass over the pixels nothing nearer has covered (the depth test against the far plane does that for free)
  draw(L, cam, ro) {
    { const rs = this.need(L); if (rs !== this.rs) this.resize(L, rs); }
    const top = L.lodTop(); if (top < RAYK || this.land !== L || !this.tex || !ro.fogR) return;
    const u = this.P.u, t = Math.tan(cam.fov / 2), r = Render.cur, sx = cam.sx || t * cam.aspect, sy = cam.sy || t, dy = Render.day;
    gl.useProgram(this.P.p);
    gl.uniform4f(u.uRect, r[0], r[1], r[2], r[3]); gl.uniform3fv(u.uF, cam.sf || cam.f);
    gl.uniform3f(u.uR, cam.r[0] * sx, cam.r[1] * sx, cam.r[2] * sx); gl.uniform3f(u.uU, cam.u[0] * sy, cam.u[1] * sy, cam.u[2] * sy);
    gl.uniform3fv(u.uEye, cam.eye); gl.uniform4f(u.uPl, L.px, L.pz, cam.bk || 0, cam.bw || 0); Horizon.uni(u, cam);
    gl.uniform3fv(u.uSun, Sky.L); gl.uniform3fv(u.uAmb, Wx.ambient()); Wx.bind(u, cam); gl.uniform1f(u.uDay, dy); gl.uniform3fv(u.uSunC, Sky.dc); gl.uniform1f(u.uShOn, Sky.classic ? -1 : 0);
    { const fc = dy * Wx.fog(); gl.uniform3f(u.uFogCol, fc, fc, fc); } gl.uniform3fv(u.uDirt, this.dirt); gl.uniform3fv(u.uBark, this.bark); gl.uniform1f(u.uTime, Render.time); gl.uniform1f(u.uFogR, ro.planet ? 1e9 : ro.fogR);
    gl.uniform1f(u.uLodC, L.lodC); gl.uniform1f(u.uIn, L.rayIn()); gl.uniform1f(u.uFar, L.farR()); gl.uniform1i(u.uTop, top); { let hi = LODN - 1; while (hi > top && !L.lods[hi].size) hi--; gl.uniform1i(u.uHi, hi); }
    gl.activeTexture(gl.TEXTURE9); gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.tex); gl.uniform1i(u.uClip, 9); gl.activeTexture(gl.TEXTURE10); gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.mx); gl.uniform1i(u.uMax, 10); gl.activeTexture(gl.TEXTURE0); gl.uniform1i(u.uMsk, this.rs - 1); gl.uniform1i(u.uSh, this.ts + 5); gl.uniform1i(u.uSkip, this.skip);
    gl.disable(gl.CULL_FACE); gl.bindVertexArray(null); gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (this.bench) { const px = new Uint8Array(4), n = this.bench, t0 = now(); for (let i = 0; i < n; i++) gl.drawArrays(gl.TRIANGLES, 0, 3); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); this.ms = (now() - t0) / n; this.bench = 0; }   // a measurement: the pass alone, n times (G.RayFar.bench = n, the answer in ms)
    gl.enable(gl.CULL_FACE); Stats.draws++;
  },
  // tests and benchmarks only (G.RayFar.set(false, w) draws the far levels as meshes again): there is no switch in the game
  set(on, L) {
    this.on = !!on && !this.dead;
    if (L) L.rayDrop();
    if (!this.on && L) this.drop(L);
  },
};
