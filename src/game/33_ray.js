// ---------- the far horizon drawn by a ray (☰ → 🔭) ----------
// The far levels of the landscape (cubes of 3.2 m and bigger) can be drawn without any mesh: every tile is a 32×32 field of
// columns (the height of the top and its colour) kept in one texture, a "clipmap" with a layer per level that wraps around,
// and one full-screen pass walks the ray of every pixel over those columns. The cost is per pixel and does not grow with
// the distance; a tile takes 4 KB instead of a mesh. Trees, houses and towns of those levels become columns.
// A texel: 9 bits of height, 2 bits of the parity of the wrap (a stale tile from one turn of the texture away is told apart),
// a "holds data" bit, then the colour as 6-7-6 bits. The first RAYC levels (the ones that still have trees) get a second
// layer for the crowns, slabs with air under them: 9 bits of the bottom, 6 of the thickness (in twos), a "trunk" bit (a thin
// trunk stands in the middle of the cell, from the ground to the crown), the colour as 5-6-5 bits.
const RAYK = 3, RAYS = 1024, RAYFAR = 2, RAYC = 2;   // the first level the ray takes (cubes of 3.2 m); how many times farther the view reaches with it
const VS_RAY = `#version 300 es
void main(){ vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2)); gl_Position = vec4(p*2. - 1., 1., 1.); }`;
const FS_RAY = `#version 300 es
precision highp float; precision highp int; precision highp sampler2DArray;
uniform vec4 uRect, uPl; uniform vec3 uF, uR, uU, uEye, uSun, uAmb, uSunC, uFogCol, uDirt, uBark;
uniform float uTime, uFogR, uLodC, uFar, uShOn; uniform int uTop; uniform sampler2DArray uClip;
out vec4 o;
const float FOGB[16] = float[16](0.,8.,2.,10.,12.,4.,14.,6.,3.,11.,1.,9.,15.,7.,13.,5.);
${typeof FOG_GLSL === 'undefined' ? '' : FOG_GLSL}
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
  int k = ${RAYK}, ax = 0; float s = SAT(float(2 << k)*uLodC/dth), sEnd = k >= uTop ? SAT(uFar + 40.) : SAT(float(4 << k)*uLodC/dth);
  int kind = 0, tax = 0; float hs = 0., hy = 0., hp = -1., drop = 1e9; uint w = 0u;
  for (int i = 0; i < 900; i++) {
    if (s >= sEnd) { if (k >= uTop) break; k++; sEnd = k >= uTop ? SAT(uFar + 40.) : SAT(float(4 << k)*uLodC/dth); continue; }
    float st = float(2 << k), yin = uEye.y + sl*s + bend(s);
    if (yin > 400. && sl + 2.*uPl.z*max(0., s - uPl.w) > 0.) break;   // above everything and rising
    ivec2 c = ivec2(floor((e + dir*(s + st*.002))/st));
    vec2 tb = ((vec2(c) + sg)*st - e)*inv; float se = min(min(tb.x, tb.y), sEnd);
    vec4 t = texelFetch(uClip, ivec3(c & ${RAYS - 1}, k - ${RAYK}), 0);
    uint v = U32(t);
    if (((v >> 11) & 1u) == 1u && ((v >> 9) & 3u) == uint(((c.x >> 10) & 1) | (((c.y >> 10) & 1) << 1))) {
      // kinds of a hit: 1 the side of a column, 2 its top; 3-5 the side, top and underside of a crown; 6 a trunk
      float h = float(v & 511u), yout = uEye.y + sl*se + bend(se), best = 1e9;
      if (yin < h) { best = s; kind = 1; hy = yin; w = v; drop = hp < 0. ? 1e9 : h - hp; }
      else {
        if (yout < h) { best = s + (se - s)*(yin - h)/(yin - yout); kind = 2; hy = h; w = v; }
        if (k < ${RAYK + RAYC}) {
          uint u = U32(texelFetch(uClip, ivec3(c & ${RAYS - 1}, k + ${LODN - 2 * RAYK}), 0)); float th = float((u >> 9) & 63u)*2.;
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
  if (kind == 0) discard;
  vec3 c = kind < 3 ? vec3(float((w >> 13) & 63u)/63., float((w >> 19) & 127u)/127., float((w >> 26) & 63u)/63.) : kind == 6 ? uBark : vec3(float((w >> 16) & 31u)/31., float((w >> 21) & 63u)/63., float((w >> 27) & 31u)/31.);
  if (kind == 1 && c.g > c.r*1.12 && c.g > c.b*1.25 && drop > 5.*float(1 << k)) c = uDirt;   // a tall step of a grassy slope shows earth, as the meshes do
  if (kind == 6) ax = tax;
  bool top = kind == 2 || kind == 4;
  vec3 wn = top ? vec3(0., 1., 0.) : kind == 5 ? vec3(0., -1., 0.) : ax == 0 ? vec3(-sign(dir.x), 0., 0.) : vec3(0., 0., -sign(dir.y));
  // the same light as the far tiles get in the main shader (open sky, no cast shadows that far)
  float ndl = dot(wn, uSun), ind = .87 + .09*wn.y + .05*wn.x;
  vec3 lit = uAmb*ind + uSunC*max(ndl, 0.);
  if (uShOn < -.5) lit = uAmb*(.72 + .32*ndl);
  c *= .94*max(lit, vec3(1.,.86,.62)*.28*ind);
  vec3 wp = vec3(e.x + dir.x*hs, hy, e.y + dir.y*hs), vd = wp - uEye;
  float fN = fogN(normalize(vd), uTime);
  float fw2 = smoothstep(uFogR*.45, uFogR*.8, length(vd)*(1. + .3*(fN - .5)));
  if (fw2 > 0. && fw2 < 1.) fw2 = clamp(floor(fw2*6. + (FOGB[(lp.x & 3) + (lp.y & 3)*4] + .5)/16.)/6., 0., 1.);
  o = vec4(mix(c, fogC(uFogCol, fN), fw2), 1.);
}`;
const RayFar = {
  on: !IN_WORKER && store.get('ray', 0) === 1, P: null, tex: null, own: null, zero: null, land: null, dirt: [.4, .3, .2], bark: [.3, .2, .1], ms: 0, n: 0,
  // the texture belongs to one land at a time (the world the player walks in)
  bind(L) {
    if (this.land === L && this.tex) return;
    if (!this.P) this.P = compile(VS_RAY, FS_RAY);
    if (this.tex) gl.deleteTexture(this.tex);
    const n = LODN - RAYK + RAYC; this.tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.tex); gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 1, gl.RGBA8, RAYS, RAYS, n);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_S, gl.REPEAT); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_T, gl.REPEAT);
    this.own = []; for (let i = 0; i < LODN - RAYK; i++) this.own.push(new Float64Array(1024).fill(NaN));
    this.zero = this.zero || new Uint8Array(LODT * LODT * 4); this.land = L; Mem.setTex('ray', RAYS * RAYS * n * 4);
    const u8 = new Uint8Array(16); L._fill(L.B.dirt, u8, 0); this.dirt = [u8[8] / 255, u8[9] / 255, u8[10] / 255]; L._fill(L.B.bark, u8, 0); this.bark = [u8[8] / 255, u8[9] / 255, u8[10] / 255];
  },
  drop(L) { if (this.land !== L) return; if (this.tex) gl.deleteTexture(this.tex); this.tex = null; this.land = null; Mem.setTex('ray', 0); },
  // a tile of the field goes into its place in the texture; the tile that lay there (one turn of the texture away) is forgotten
  put(L, k, tx, tz, d) {
    this.bind(L);
    const l = k - RAYK, sl = (tx & 31) + (tz & 31) * 32, key = ckey(tx, tz), old = this.own[l][sl];
    if (old === old && old !== key) L.lods[k].delete(old);
    this.own[l][sl] = key;
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.tex); gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, (tx & 31) * LODT, (tz & 31) * LODT, l, LODT, LODT, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(d.buf, 0, LODT * LODT * 4));
    if (l < RAYC) gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, (tx & 31) * LODT, (tz & 31) * LODT, LODN - RAYK + l, LODT, LODT, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(d.buf, LODT * LODT * 4, LODT * LODT * 4));
    return { f: 1, no: 0, nt: 0, x0: d.x0, z0: d.z0, x1: d.x1, z1: d.z1, y0: 0, y1: 0, M: null, mesh: { free: () => this.clear(L, k, tx, tz) } };
  },
  clear(L, k, tx, tz) {
    if (this.land !== L || !this.tex) return;
    const l = k - RAYK, sl = (tx & 31) + (tz & 31) * 32; if (this.own[l][sl] !== ckey(tx, tz)) return;
    this.own[l][sl] = NaN; gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.tex); gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, (tx & 31) * LODT, (tz & 31) * LODT, l, LODT, LODT, 1, gl.RGBA, gl.UNSIGNED_BYTE, this.zero);
    if (l < RAYC) gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, (tx & 31) * LODT, (tz & 31) * LODT, LODN - RAYK + l, LODT, LODT, 1, gl.RGBA, gl.UNSIGNED_BYTE, this.zero);
  },
  // one pass over the pixels nothing nearer has covered (the depth test against the far plane does that for free)
  draw(L, cam, ro) {
    const top = L.lodTop(); if (top < RAYK || this.land !== L || !this.tex || !ro.fogR) return;
    const u = this.P.u, t = Math.tan(cam.fov / 2), r = Render.cur, sx = cam.sx || t * cam.aspect, sy = cam.sy || t, dy = Render.day;
    gl.useProgram(this.P.p);
    gl.uniform4f(u.uRect, r[0], r[1], r[2], r[3]); gl.uniform3fv(u.uF, cam.sf || cam.f);
    gl.uniform3f(u.uR, cam.r[0] * sx, cam.r[1] * sx, cam.r[2] * sx); gl.uniform3f(u.uU, cam.u[0] * sy, cam.u[1] * sy, cam.u[2] * sy);
    gl.uniform3fv(u.uEye, cam.eye); gl.uniform4f(u.uPl, L.px, L.pz, cam.bk || 0, cam.bw || 0);
    gl.uniform3fv(u.uSun, Sky.L); gl.uniform3fv(u.uAmb, Sky.amb); gl.uniform3fv(u.uSunC, Sky.dc); gl.uniform1f(u.uShOn, Sky.classic ? -1 : 0);
    gl.uniform3f(u.uFogCol, dy, dy, dy); gl.uniform3fv(u.uDirt, this.dirt); gl.uniform3fv(u.uBark, this.bark); gl.uniform1f(u.uTime, Render.time); gl.uniform1f(u.uFogR, ro.fogR);
    gl.uniform1f(u.uLodC, L.lodC); gl.uniform1f(u.uFar, L.farR()); gl.uniform1i(u.uTop, top);
    gl.activeTexture(gl.TEXTURE9); gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.tex); gl.uniform1i(u.uClip, 9); gl.activeTexture(gl.TEXTURE0);
    gl.disable(gl.CULL_FACE); gl.bindVertexArray(null); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.enable(gl.CULL_FACE); Stats.draws++;
  },
  // the switch in the menu: the far tiles of the other kind are dropped and come back in the new one
  set(on, L) {
    this.on = !!on; store.set('ray', on ? 1 : 0);
    if (L) L.rayDrop();
    if (!on && L) this.drop(L);
  },
};
