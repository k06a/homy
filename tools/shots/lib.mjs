// Helpers for the per-build screenshot lists (tools/shots/<build>.mjs, used by tools/release.mjs).
// A list is { start: [...steps], shots: [{ name, title, steps: [...] }] }; steps are tools/shot.mjs steps,
// a picture is taken after the steps of each shot. The release text shows each picture under the note of build/notes.mjs it
// illustrates: give a shot `note: <n>` (1-based, the order of the notes) when its title shares few words with that note (tools/relnotes.mjs).
const HIDE = toast => `(()=>{const s=document.createElement('style'); s.textContent='${toast ? '' : '#toast,'}#ver,#upd,#news{display:none!important}'; document.head.appendChild(s); return 1})()`;
// the catalog library has streamed in: Create works from here on
// build everything in view at the current quality without waiting for frames (a software renderer draws one in seconds)
export const LOAD = `until:(()=>{const w=G.Walk.w,p=G.Walk.p,t=performance.now(); w.fogR=G.Quality.view(); do w.update(p.x,p.y,p.z,200,w.fx,w.fz); while (!w._idle&&performance.now()-t<8000); return w._idle})()`;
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
