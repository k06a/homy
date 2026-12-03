// Build 558: the far land stays when the rings of detail move (src/game/33_ray.js RayFar.resize / up, src/game/32_land.js
// Land.lodAbove). The world of the report by its code, from the air. The texture of the ray horizon is made to change its side the
// way the binoculars and the frame-rate controller make it (tools/handover.test.mjs part 8 does the same), and the picture is taken
// in the very next frame: the land past the mesh levels is still there, its tiles moved into the new texture. Up to build 557 that
// frame showed sky and water in its place, and the tiles came back over the next seconds. The second picture: through the binoculars.
import { byCode, NODRAW, DRAW } from './lib.mjs';
const CODE = '014a961f120001411c780030a2098b0cc3080004000000000000000092c48b0180';
const LIB = `{ const st = document.createElement('style'); st.textContent = '#tools{display:none!important}'; document.head.appendChild(st); }
window.FLY = { y: 190 };
{ const W = G.Walk, f = W.update; W.update = function (dt) { const p = W.p; p.y = FLY.y; p.vy = 0; return f.apply(this, arguments); }; }
window.eye = () => { const W = G.Walk, p = W.p; if (W.tp) W.act('tp'); if (!p.fly) W.act('fly'); W.night = false; W.dayT = 300; G.Wx.mode = 1; G.Wx.dirty = true; G.Fp.on = false; G.Quality.lock = 5; p.yaw = Math.PI / 2; p.pitch = -.2; return 1; };
window.settled = () => { const w = G.Walk.w; return !w.ltodo.length && !w.lloc.length && !w.lpend.size && !w.lready.length && !!w._idle; };
window.side = () => { const R = G.RayFar, to = R.rs === 512 ? 1024 : 512; R.need0 = R.need0 || R.need; R.need = () => to; G.frame(performance.now()); return R.rs; }; 1`.replace(/\n/g, ' ');
export default { scenes: [
  { id: 'side', start: [...byCode(CODE, true), LIB, 'eye()', NODRAW, 'wait:3000', 'until:settled()', DRAW, 'wait:4000'], shots: [
    { name: 'horizon-stays-when-its-texture-changes', note: 2, title: 'The frame right after the texture of the ray horizon changed its side (what the frame-rate controller and the binoculars cause): the far land is all there, its tiles moved into the new texture. Up to build 557 this frame showed sky and water past the near levels, and the land came back seconds later', steps: ['side()'] },
    { name: 'through-the-binoculars', note: 1, title: 'The same view through the binoculars: every ring of detail three times wider, the far land drawn all the way while the finer tiles come', steps: ['G.RayFar.need = G.RayFar.need0; G.Walk.setZoom(-1); 1', 'wait:5000'] },
  ] },
] };
