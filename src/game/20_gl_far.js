// ---------- The far layer at its own resolution (WebGL2 path) ----------
// Contract: renders coarse LOD rings (0.8 m cubes and beyond) + RayFar horizon into an f× coarser offscreen FBO when
// pixel error allows (factor 2..4), then composites under the sharp near world by depth.
const FS_FARC = `#version 300 es
precision highp float;
uniform highp sampler2D uC, uD; uniform vec4 uR; uniform vec2 uS; out vec4 o;
void main(){
  ivec2 p = ivec2((gl_FragCoord.xy - uR.xy)*uS); vec4 c = texelFetch(uC, p, 0); if (c.a < .02) discard;
  o = vec4(c.rgb, 1.); gl_FragDepth = min(texelFetch(uD, p, 0).r, .9999999);
}`;
const FarLayer = {
  P: compile(VS_FS, FS_FARC), fbo: null, col: null, dep: null, w: 0, h: 0, f: 1, on: false, off: false, cur: [0, 0, 1, 1],
  factor(cam, L) {
    if (this.off || (typeof Wgpu !== 'undefined' && Wgpu.rec) || !L || !L.inf || VR.two || cam.all || Render.tgt || Render.uw || cam !== Walk.cam || Render.cur[0] || Render.cur[1]) return 1;
    const e = Render.rt.h / (L.lodC * 2 * Math.tan(cam.fov / 2));
    return Math.floor(clamp(e / 2, 1, 4));
  },
  begin(cam, L) {
    const f = this.factor(cam, L); this.f = f; if (f < 2) return this.on = false;
    const rt = Render.rt, w = Math.ceil(rt.w / f), h = Math.ceil(rt.h / f);
    if (w !== this.w || h !== this.h || !this.fbo) {
      if (this.fbo) { gl.deleteFramebuffer(this.fbo); gl.deleteTexture(this.col); gl.deleteTexture(this.dep); }
      const tex = (ifmt, fmt, type) => {
        const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, ifmt, w, h, 0, fmt, type, null);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); return t;
      };
      this.col = tex(...Glow.fmt()); this.dep = tex(gl.DEPTH_COMPONENT24, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT);
      this.fbo = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.col, 0); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, this.dep, 0);
      this.w = w; this.h = h; Mem.setTex('far', w * h * (Glow.ok ? 12 : 8));
    }
    const c = this.cur, r = Render.cur; for (let i = 0; i < 4; i++) c[i] = r[i];
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo); r[0] = r[1] = 0; r[2] = Math.ceil(c[2] / f); r[3] = Math.ceil(c[3] / f);
    gl.viewport(0, 0, r[2], r[3]); gl.scissor(0, 0, r[2], r[3]);
    gl.clearColor(0, 0, 0, 0); gl.depthMask(true); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    L.farM = 2 * f * 2 * Math.tan(cam.fov / 2) / Render.rt.h;
    return this.on = true;
  },
  end() {
    const c = this.cur, r = Render.cur, lw = r[2], lh = r[3]; for (let i = 0; i < 4; i++) r[i] = c[i];
    gl.bindFramebuffer(gl.FRAMEBUFFER, Render.rt.fbo); gl.viewport(r[0], r[1], r[2], r[3]); gl.scissor(r[0], r[1], r[2], r[3]);
    gl.useProgram(this.P.p); const u = this.P.u;
    gl.activeTexture(gl.TEXTURE11); gl.bindTexture(gl.TEXTURE_2D, this.col); gl.uniform1i(u.uC, 11);
    gl.activeTexture(gl.TEXTURE12); gl.bindTexture(gl.TEXTURE_2D, this.dep); gl.uniform1i(u.uD, 12); gl.activeTexture(gl.TEXTURE0);
    gl.uniform4f(u.uR, r[0], r[1], r[2], r[3]); gl.uniform2f(u.uS, lw / r[2], lh / r[3]);
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.ALWAYS); gl.depthMask(true); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE);
    gl.bindVertexArray(null); gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.depthFunc(gl.LEQUAL); gl.enable(gl.CULL_FACE); Stats.draws++;
  },
};
