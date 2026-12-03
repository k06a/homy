// Build 538: the pool of workers outlives its failures (src/game/32_land.js LodPool.bad / fail / use, POOLW). The world of the report
// by its code, from the air above the start, a minute into the game with the picture drawn all the while: the land reaches the horizon.
// Up to build 537 the workers were gone five seconds into every game (a failed answer about memory ended the pool) and the page made the
// view alone: islands of land with the sky between them. The second picture: the workers killed by a script error on purpose, the
// same view from a place the game has not seen, half a minute later: the pool came back and made it.
import { byCode } from './lib.mjs';
const CODE = '014a961f120001411c780030a2098b0cc3080004000000000000000092c48b0180';
const LIB = `{ const st = document.createElement('style'); st.textContent = '#tools{display:none!important}'; document.head.appendChild(st); }
window.up = (dx, h) => { const W = G.Walk, p = W.p; if (W.tp) W.act('tp'); if (!p.fly) W.act('fly'); W.night = false; W.dayT = 300; G.Wx.mode = 1; G.Wx.dirty = true; G.Fp.on = false; p.x += dx; p.y = h; p.vy = 0; p.yaw = .6; p.pitch = -.42; return G.LodPool.ws.length + ' workers'; };
window.kill = () => { const P = G.LodPool; P.ws[0].onerror({ message: 'a worker killed for the picture', preventDefault() {} }); return P.ws.length + ' workers left'; }; 1`.replace(/\n/g, ' ');
export default { scenes: [
  { id: 'air', start: [...byCode(CODE, true), LIB, 'up(0, 150)'], shots: [
    { name: 'land-to-the-horizon', note: 1, title: 'The world of the report from the air, a minute into the game: the workers are all there and the land reaches the horizon. Up to build 537 they were gone after five seconds, and this view was islands of land in the sky', steps: ['wait:50000', 'up(0, 150)', 'wait:2000'] },
    { name: 'pool-back-after-a-crash', note: 2, title: 'A worker is killed by a script error, then the camera goes 3000 cells on to land the game has not made: the pool is back a second later and the new workers make the view', steps: ['kill()', 'up(3000, 150)', 'wait:50000', 'up(0, 150)', 'wait:2000'] },
  ] },
] };
