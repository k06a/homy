// ---------- the size of the picture and what it weighs (Render.plan, weigh, scr, cost, fine) ----------
// The scene and the post-processing run at a low resolution, one game "pixel" = k×k screen pixels (Render.resize, 20_gl.js).
// The canvas holds the game's pixels, not the screen's: the browser stretches it k times without smoothing (image-rendering:
// pixelated, style.css), the very picture a blit to a canvas of the screen's size made, and the canvas with its copy for the
// compositor weighs k×k times less (a phone at 3 device pixels a point and k = 2: 25 MB → 6). Only a pass that draws finer than a
// game pixel takes the screen's own pixels (rt.big: the lenses of a phone viewer, an instrument looked through, 79_art.js).
// Contract: plan and weigh are pure functions of their arguments (tools/slim.test.mjs, part step); cost(px) is what Quality.fits
// asks before a step of the quality; none of them changes anything.
Object.assign(Render, {
  // does a pass of this frame draw finer than a game pixel (then the canvas is as large as the screen, see resize)
  fine() { return !!this.present || !!(Optic.on && !VR.two); },
  // The picture of a screen of cw×ch device pixels at a pixel size px: [k screen pixels a game pixel, its width, its height].
  plan(cw, ch, px) { const k = Math.max(1, Math.round(Math.min(cw, ch) / px)); return [k, Math.ceil(cw / k), Math.ceil(ch / k)]; },
  // What it weighs, bytes: the colour targets (the picture, the finished one, its HDR codes) and the depth, plus the canvas itself with
  // its copy for the compositor (b: bytes a pixel of the targets; big: the canvas has the screen's pixels).
  weigh(w, h, cw, ch, b, big) { return w * h * b + (big ? cw * ch : w * h) * 8; },
  scr() { const tg = this.tgt, dpr = Math.min(window.devicePixelRatio || 1, 3); return [tg && tg.w || Math.max(2, Math.round(innerWidth * dpr)), tg && tg.h || Math.max(2, Math.round(innerHeight * dpr)), dpr]; },
  // Every texture that has the picture's size, were the picture drawn at the pixel size px, bytes (Quality.fits asks before a step):
  // the targets and the canvas exactly, the rest (the far pass, the bloom, the HDR twin) by the number of pixels.
  cost(px) {
    const rt = this.rt, S = this.scr(), p = this.plan(S[0], S[1], px), T = Mem.texs, at = rt.w * rt.h || 1;
    return this.weigh(p[1], p[2], S[0], S[1], Glow.fmt()[0] === gl.RGBA16F ? 20 : 16, rt.big) + ((T.far || 0) + (T.bloom || 0) + (T.hdr || 0)) * p[1] * p[2] / at;
  },
});
