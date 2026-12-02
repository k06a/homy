// Helpers for the per-build screenshot lists (tools/shots/<build>.mjs, used by tools/release.mjs).
// A list is { start: [...steps], shots: [{ name, title, steps: [...] }] }; steps are tools/shot.mjs steps,
// a picture is taken after the steps of each shot. The release text shows each picture under the note of build/notes.mjs it
// illustrates: give a shot `note: <n>` (1-based, the order of the notes) when its title shares few words with that note (tools/relnotes.mjs).
const HIDE = toast => `(()=>{const s=document.createElement('style'); s.textContent='${toast ? '' : '#toast,'}#ver,#upd,#news{display:none!important}'; document.head.appendChild(s); return 1})()`;
// the catalog library has streamed in: Create works from here on
// build everything in view at the current quality without waiting for frames (a software renderer draws one in seconds)
export const LOAD = `until:(()=>{const w=G.Walk.w,p=G.Walk.p,t=performance.now(); w.fogR=G.Quality.view(); for(;!w._idle&&performance.now()-t<8000;) w.update(p.x,p.y,p.z,200,w.fx,w.fz); return w._idle})()`;
export const READY = 'until:G.Lib.done && G.Lib.loaded >= G.Lib.total';
// a new game with the given start-screen parameters and seed, standing in the house; toast: keep the game messages visible
export const game = (P, seed, toast) => ['wait:6000', `localStorage.setItem('hsh.lang', JSON.stringify('en')); Object.assign(G.P, ${JSON.stringify(P)}); G.UIStart.setSeed(${seed}); 1`, 'wait:25000', READY, 'G.Game.play(); 1', 'until:!!G.Walk.w', 'wait:12000', HIDE(toast)];
// the house in a town used for street and traffic pictures
export const TOWN = { type: 'cottage', floors: 2, beds: 3, baths: 2, size: 1, garage: 1, garden: 2, pool: 0, trees: 2, flowers: 1, terrace: 1, fence: 1, furnish: 1, roof: 'any', style: 'any', site: 'town', biome: 'meadow', town: 2, pets: 1 };
// fly the camera to [x, z, y, yaw, pitch] = view(G) (a JS arrow function as text), run the world for secs of game time, then let the picture settle
export const view = (fn, secs = 0, settle = 30000, idle = false) => [`(()=>{ const W=G.Walk,p=W.p; W.night=false; p.fly=true; const [x,z,y,yaw,pitch]=(${fn})(G); const put=()=>{p.x=x; p.z=z; p.y=y; p.vy=0}; put(); p.yaw=yaw; p.pitch=pitch; for(let i=0;i<60*${secs};i++){ W.update(1/60); put(); } return 1 })()`, 'wait:' + settle, ...(idle ? [LOAD, 'wait:15000'] : [])];
