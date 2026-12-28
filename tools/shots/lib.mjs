// Helpers for the per-build screenshot lists (tools/shots/<build>.mjs, used by tools/release.mjs).
// A list is { start: [...steps], shots: [{ name, title, steps: [...] }] }; steps are tools/shot.mjs steps,
// a picture is taken after the steps of each shot. The release text shows each picture under the note of build/notes.mjs it
// illustrates: give a shot `note: <n>` (1-based, the order of the notes) when its title shares few words with that note (tools/relnotes.mjs).
const HIDE = toast => `(()=>{const s=document.createElement('style'); s.textContent='${toast ? '' : '#toast,'}#ver,#upd,#news{display:none!important}'; document.head.appendChild(s); return 1})()`;
// the catalog library has streamed in: Create works from here on
// build everything in view at the current quality without waiting for frames (a software renderer draws one in seconds)
// (in short steps with the page let go between them: the land is built by workers, and no answer of theirs comes in while the page is busy)
export const LOAD = `until:(async()=>{const w=G.Walk.w,p=G.Walk.p,t=performance.now(); w.fogR=G.Quality.view(); do { const t1=performance.now(); do w.update(p.x,p.y,p.z,200,w.fx,w.fz); while (!w._idle&&performance.now()-t1<20); if (!w._idle) await new Promise(r=>setTimeout(r,0)); } while (!w._idle&&performance.now()-t<8000); return w._idle})()`;
export const READY = 'until:G.Lib.done && G.Lib.loaded >= G.Lib.total';
// a new game with the given start-screen parameters and seed, standing in the house; toast: keep the game messages visible
export const game = (P, seed, toast) => ['wait:6000', `localStorage.setItem('hsh.lang', JSON.stringify('en')); Object.assign(G.P, ${JSON.stringify(P)}); G.UIStart.setSeed(${seed}); 1`, 'wait:25000', READY, 'G.Game.play(); 1', 'until:!!G.Walk.w', 'wait:12000', HIDE(toast)];
// a world by its code (the one the start screen shows and takes), standing in the house
export const byCode = (code, toast) => ['wait:6000', `localStorage.setItem('hsh.lang', JSON.stringify('en')); 1`, 'wait:20000', READY, `G.UIStart.typed(${JSON.stringify(code)}); 1`, 'wait:8000', 'G.Game.play(); 1', 'until:!!G.Walk.w', 'wait:10000', HIDE(toast)];
// A software renderer draws a frame of the game in a second or two. NODRAW: the draw calls draw nothing from here on (as tools/perf.mjs
// counts them), so the game runs at its own pace through a long flight or a wait; DRAW: the real drawing is back (for a picture)
export const NODRAW = `(()=>{ const g = document.getElementById('c').getContext('webgl2'); for (const f of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced']) g[f] = () => {}; return 1 })()`;
export const DRAW = `(()=>{ const g = document.getElementById('c').getContext('webgl2'); for (const f of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced']) delete g[f]; return 1 })()`;
// A fast flight in a straight line: speed cells a second (8 times the flight speed by default) for fly seconds of the game, so it
// ends at the same place whatever the frame rate, 80 cells over the land, while the ray horizon changes the size of its texture every
// 3 s (and no sooner than 4 frames), at least six times (it waits at the end for them): what the frame-rate controller does to it when
// it moves the view radius (a software renderer never moves the quality, so the size is switched by hand, through the same call the
// controller ends in). Then the player stands 12 cells over the ground.
// The page gets T0 and T1 (the flight began, ended; wait for it with 'until:!!window.T1'), sizes, frames, far (cells flown), gy
// (the height the player is held at) and RayFar.need0 (the rule for the size, to be put back).
export const fastFlight = ({ fly = 20, speed = 208, yaw = .6 } = {}) => `(()=>{ const W = G.Walk, p = W.p, w = W.w, R = G.RayFar; W.night = false; W.dayT = 400; if (!p.fly) W.act('fly'); window.T0 = performance.now(); window.T1 = 0; window.sizes = 0; window.frames = 0; window.far = 0;
  let last = T0, big = false, tS = T0, fS = 0; const D = ${speed * fly}, x0 = p.x, z0 = p.z, ux = -Math.sin(${yaw}), uz = -Math.cos(${yaw});
  R.need0 = R.need0 || R.need; R.need = () => big ? 1024 : 512;
  const tick = () => { const n = performance.now(), dt = Math.min(.5, (n - last) / 1000); last = n;
    if (!window.T1 && (window.far < D || window.sizes < 6)) { window.frames++; window.far = Math.min(D, window.far + ${speed} * dt); p.x = x0 + ux * window.far; p.z = z0 + uz * window.far; p.y = Math.max(p.y, w.T.at(p.x, p.z) + 80); p.vy = 0; p.yaw = ${yaw}; p.pitch = -.4;
      if (n - tS > 3000 && window.frames - fS >= 4) { tS = n; fS = window.frames; big = !big; window.sizes++; } }
    else { if (!window.T1) { window.T1 = n; big = false; p.y = Math.max(w.T.at(p.x, p.z), 0) + 12; p.pitch = -.3; window.gy = p.y; } p.x = x0 + ux * D; p.z = z0 + uz * D; p.y = window.gy; p.vy = 0; }
    requestAnimationFrame(tick); }; tick(); return 1 })()`.replace(/\n/g, ' ');
// The mesh levels of the far land (0 to 2) held back from here on, as if they were still on their way, and the player up cells over the
// ground looking down at pitch: only the fields of the ray horizon and the exact voxels are there (after fastFlight)
export const holdNear = (up = 320, pitch = -1.25) => `(()=>{ const W = G.Walk, p = W.p, w = W.w, lp = w.lodPlan.bind(w); if (G.RayFar.need0) G.RayFar.need = G.RayFar.need0;
  w.lodPlan = () => { lp(); w.ltodo = w.ltodo.filter(t => t[0] >= 3); w.lloc = w.lloc.filter(t => t[0] >= 3); }; w.lplan = null;
  window.gy = Math.max(w.T.at(p.x, p.z), 0) + ${up}; p.pitch = ${pitch}; window.TH = performance.now(); window.hold = setInterval(() => { for (let k = 0; k < 3; k++) if (w.lods[k].size) { for (const l of w.lods[k].values()) l.mesh.free(); w.lods[k].clear(); } }, 30); return 1 })()`.replace(/\n/g, ' ');
// the house in a town used for street and traffic pictures
export const TOWN = { type: 'cottage', floors: 2, beds: 3, baths: 2, size: 1, garage: 1, garden: 2, pool: 0, trees: 2, flowers: 1, terrace: 1, fence: 1, furnish: 1, roof: 'any', style: 'any', site: 'town', biome: 'meadow', town: 2, pets: 1 };
// fly the camera to [x, z, y, yaw, pitch] = view(G) (a JS arrow function as text), run the world for secs of game time, then let the picture settle
export const view = (fn, secs = 0, settle = 30000, idle = false) => [`(()=>{ const W=G.Walk,p=W.p; W.night=false; p.fly=true; const [x,z,y,yaw,pitch]=(${fn})(G); const put=()=>{p.x=x; p.z=z; p.y=y; p.vy=0}; put(); p.yaw=yaw; p.pitch=pitch; for(let i=0;i<60*${secs};i++){ W.update(1/60); put(); } return 1 })()`, 'wait:' + settle, ...(idle ? [LOAD, 'wait:15000'] : [])];
// The horizon of the little planet (src/game/19_horizon.js) in pictures and in tools/horizonpage.test.mjs. hzMode(m) says what of the
// land the next frames draw: 'full' all of it; 'holes' the near land not there yet (no exact voxels, no 0.4 m level: the far levels
// show through, as on a place just come to); 'far' only the land farther than the horizon stands (HZ.d: far tiles wholly behind it,
// the ray horizon from there on, 12% farther: its rings start within 5% of their radius by a dither); 'none' no land. hzLine() works the line of the eye out by search, apart from the law (the body at window.HZG, 59 when not set).
// hzFrame(law) draws one frame with the law on or off and reads it; hzSlope(i) is the slope of the sight line of pixel i of it.
export const HZ_LIB = `(()=>{ const W = G.Walk, w = W.w, R = G.Render, gl = document.getElementById('c').getContext('webgl2'), F = G.RayFar, dp = w.drawPass.bind(w), ri = w.rayIn.bind(w), fd = F.draw.bind(F); window.HZM = 'full'; window.HZ = { d: 1e9, a: 0 };
  const dist = (l, e) => Math.hypot(Math.max(l.x0 - e[0], 0, e[0] - l.x1), Math.max(l.z0 - e[2], 0, e[2] - l.z1));
  w.drawPass = (cam, pass) => { const m = window.HZM; if (m === 'full') return dp(cam, pass); const g = w.groups, L = w.lods, e = W.cam.eye; w.groups = new Map();
    w.lods = L.map((t, k) => { if (m === 'holes' && k) return t; const o = new Map(); if (m === 'far') for (const [key, l] of t) if (dist(l, e) > HZ.d) o.set(key, l); return o; });
    try { dp(cam, pass); } finally { w.groups = g; w.lods = L; } };
  w.rayIn = () => window.HZM === 'far' ? Math.max(ri(), HZ.d * 1.12 / (16 * w.lodC)) : ri();
  F.draw = (L, cam, ro) => { if (window.HZM !== 'none') fd(L, cam, ro); };
  window.hzMode = m => { window.HZM = m; return m; };
  window.hzLine = () => { const c = W.cam, k = c.bk, bw = c.bw, E = c.eye[1], g = window.HZG == null ? 59 : window.HZG, far = w.farR() * 2; let a = -1e9, d = 0; if (!(k > 0)) return window.HZ = { d: 1e9, a: 0 };
    for (let j = 1; j <= 400000; j++) { const t = far * j / 400000, s = (g - k * Math.max(0, t - bw) ** 2 - E) / t; if (s > a) { a = s; d = t; } } return window.HZ = { d, a, k, w: bw, E, R: w.farR() }; };
  window.hzFrame = law => { const H = G.Horizon, rt = R.rt; const on0 = H && H.on; if (H) H.on = law ? 1 : 0; R.frame(window.TF || (window.TF = performance.now()), 0); gl.finish(); if (H) H.on = on0;
    gl.bindFramebuffer(gl.FRAMEBUFFER, rt.fbo2); const a = new Uint8Array(rt.w * rt.h * 4); gl.readPixels(0, 0, rt.w, rt.h, gl.RGBA, gl.UNSIGNED_BYTE, a); gl.bindFramebuffer(gl.FRAMEBUFFER, null); return a; };
  window.hzSlope = i => { const c = W.cam, rt = R.rt, t = Math.tan(c.fov / 2), sx = c.sx || t * c.aspect, sy = c.sy || t, f = c.sf || c.f, px = (i % rt.w + .5) / rt.w * 2 - 1, py = (Math.floor(i / rt.w) + .5) / rt.h * 2 - 1;
    const x = f[0] + px * c.r[0] * sx + py * c.u[0] * sy, y = f[1] + px * c.r[1] * sx + py * c.u[1] * sy, z = f[2] + px * c.r[2] * sx + py * c.u[2] * sy; return y / Math.hypot(x, z); };
  return 1 })()`.replace(/\n/g, ' ');

// The ride of the film page (?drive, 98_film.js) in the idiom of the director a picture is named by (CINE_SHOTS of 79_cine.js). A software renderer
// draws a frame in a second, so a wait by the clock on the wall is a handful of frames and every picture is the first view: the wait here is
// secs of the shot itself (at a standing one: till the vehicle is so many cells away), undrawn, and then the world stands still for the picture.
// at: the clock of the day in seconds, 0 at seven in the morning; when: a condition for the start (as others close by), waited for 90 s of the game at most.
export const RIDE = ['wait:3000', `setTimeout(() => { location.search = '?drive&t=0'; }, 50); 1`, 'wait:4000', READY, 'until:!!(G.Cruise.on && G.Cine.shot)', 'if (G.Tour) G.Tour.hold = 1; 1', 'wait:15000'];
export const ride = (id, secs, at, when = 'true') => [NODRAW, `(()=>{ const W = G.Walk, C = G.Cine, D = G.CINE_SHOTS['${id}'], up = W._up || (W._up = W.update); let mine = null, w = 0; window.RODE = 0; ${at == null ? '' : `W.dayT = ${at}; `}W.update = function (dt) {
  const r = up.call(W, dt), c = G.Taxi.car; if (!c || !c.lg) return r;
  if (!mine || C.shot !== mine) { if ((w += dt) < 90 && !(${when})) return r; let S = { id: '${id}', D, a: [1, .4, .6, .5], T: 30 }; if (D.at) S = C.stand(c, S, .1, C.env(c)); if (S) { C.take(S, c); mine = C.shot; mine.cut = true; mine.T = 60; } return r; }
  if ((D.at ? mine.t < mine.lead + 1 && Math.hypot(c.x - mine.E[0], c.z - mine.E[2]) < ${secs} : mine.t >= ${secs}) && G.Walk.w._idle) { W.update = () => {}; window.RODE = 1; } return r; }; return 1; })()`, 'until:!!window.RODE', DRAW, 'wait:6000'];
