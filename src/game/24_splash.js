// Splashes: whatever drops into water throws up voxel droplets, leaves rings running over the surface and is heard.
// One call, Splash.at(x, y, z, k): a point of the water surface and the strength of the entry (0.2 a step into the water, 1 a jump
// from a height). The droplets are the flying cubes of 78_crash.js (ballistic, no collisions), the rings are four uniforms of the
// water shader (20_gl.js, uRip): nothing is stored in the world and nothing costs anything while the water is quiet.
const SPLASH = { n: 4, speed: 7, life: 2.6, far: 260 };   // rings at once, cells per second, seconds; further than this from the player nothing happens
const Splash = {
  rip: new Float32Array(16), src: [],   // for the shader: x, z, radius, strength; the rings: [x, z, age, strength]
  ids(L) { return L._spl || (L._spl = [L.bid(MAT.plain, '#ffffff'), L.bid(MAT.plain, '#e4f5ff'), L.bid(MAT.plain, '#bfe6fa')]); },
  at(x, y, z, k) {
    const p = Walk.p, d = Math.hypot(x - p.x, z - p.z); if (d > SPLASH.far || !Walk.w) return;
    k = clamp(k, .15, 1.6); const ids = this.ids(Walk.w), n = Math.round((10 + 26 * k) * (d > 90 ? .5 : 1)), q = Math.sqrt(k);
    for (let i = 0; i < n; i++) {   // a crown: every third droplet goes almost straight up, the rest fly out in a ring
      const a = (i + Math.random()) / n * TAU, up = i % 3 === 0, v = (up ? 1.5 : 5 + 6 * Math.random()) * q, vy = (up ? 15 + 9 * Math.random() : 7 + 8 * Math.random()) * q;
      Crash.dust(x + Math.cos(a) * .6 - .5, y - .4, z + Math.sin(a) * .6 - .5, ids[i % 3], Math.cos(a) * v, vy, Math.sin(a) * v, vy / 20 + .06, .35 + .35 * Math.random());   // it lives until it is back on the water
    }
    if (d < 90) for (let i = 0, m = Math.round(4 + 8 * k); i < m; i++) this.bubbles(x, y - 1 - Math.random() * (2 + 7 * k), z, y, 1, 1 + k);   // the air dragged under comes back up
    this.src.push([x, z, 0, Math.min(1, .35 + .65 * k)]); if (this.src.length > SPLASH.n) this.src.shift();
    if (d < 120) Sfx.splash(k * (1 - d / 150));
  },
  bids(L) { return L._bub || (L._bub = [L.bid(MAT.glow, '#d9f3ff'), L.bid(MAT.glow, '#a8dcf2')]); },   // bubbles shine by themselves: seen from below, a small cube would show only its unlit faces
  // n bubbles from around (x, y, z) rise to the surface at height top and are gone there: the same flying cubes, without gravity
  bubbles(x, y, z, top, n, r = .5) {
    if (!Walk.w || top - y < .5) return; const ids = this.bids(Walk.w);
    for (let i = 0; i < n; i++) { const vy = 4.5 + 3.5 * Math.random(), s = .28 + .32 * Math.random(), by = y + (Math.random() - .5) * r; Crash.dust(x + (Math.random() - .5) * r * 2 - .5, by - .5, z + (Math.random() - .5) * r * 2 - .5, ids[i % 2], (Math.random() - .5) * .8, vy, (Math.random() - .5) * .8, Math.min(5, (top - by) / vy), s, 0); }
  },
  tick(dt) {
    const S = this.src, R = this.rip; if (!S.length) return; R.fill(0);
    for (let i = S.length - 1; i >= 0; i--) { const s = S[i]; if ((s[2] += dt) > SPLASH.life) S.splice(i, 1); }
    S.forEach((s, i) => { const u = s[2] / SPLASH.life; R[i * 4] = s[0]; R[i * 4 + 1] = s[1]; R[i * 4 + 2] = .8 + SPLASH.speed * s[2] * (.6 + .4 * s[3]); R[i * 4 + 3] = s[3] * Math.min(1, 1.6 * (1 - u)); });
  },
};
