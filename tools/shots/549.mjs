// Build 545: a coarser level stays drawn until its finer replacement is there (src/game/32_land.js Land.covered / lodPast / lodOver /
// rayIn, src/game/33_ray.js FS_RAY uIn). The world of the report by its code, from the air: a flight of 1.5 rings of the ray horizon
// to land seen far away, with the tiles of the mesh level next to the ray horizon held back (the slowest workers there can be:
// tools/handover.test.mjs holds them the same way). The first picture is taken at the stop: the land flown to is still drawn, by the
// coarse columns of the ray horizon standing in. Up to build 544 that level was drawn only outside its ring, and the same view was a
// band of sky across the ground. The second picture: the tiles let in, the same view in fine detail.
import { byCode, NODRAW, DRAW } from './lib.mjs';
const CODE = '014a961f120001411c780030a2098b0cc3080004000000000000000092c48b0180';
const LIB = `{ const st = document.createElement('style'); st.textContent = '#tools{display:none!important}'; document.head.appendChild(st); }
window.FLY = { v: 0, y: 190, left: 0 };
{ const W = G.Walk, f = W.update; W.update = function (dt) { const p = W.p; if (FLY.left > 0) { const s = Math.min(FLY.left, FLY.v * Math.min(dt, .05)); p.x += s; FLY.left -= s; } p.y = FLY.y; p.vy = 0; return f.apply(this, arguments); }; }
window.eye = () => { const W = G.Walk, p = W.p; if (W.tp) W.act('tp'); if (!p.fly) W.act('fly'); W.night = false; W.dayT = 300; G.Wx.mode = 1; G.Wx.dirty = true; G.Fp.on = false; G.Quality.lock = 5; p.yaw = Math.PI / 2; p.pitch = -.42; return 1; };
window.hold = on => { const P = G.LodPool, F = G.FarCache; if (!P.send0) { P.send0 = P.send; F.kept0 = F.kept; } P.send = on ? function (L, t, id, p) { return t[0] === 2 ? 0 : P.send0.call(P, L, t, id, p); } : P.send0; F.kept = on ? function (L, t) { return t[0] === 2 ? false : F.kept0.call(F, L, t); } : F.kept0; G.Walk.w.lplan = null; return 1; };
window.settled = () => { const w = G.Walk.w; return !w.ltodo.length && !w.lloc.length && !w.lpend.size && !w.lready.length && !!w._idle; };
window.go = () => { hold(1); FLY.v = 208; FLY.left = Math.round(G.Walk.w.lodR(3) * 1.5); return FLY.left + ' cells'; }; 1`.replace(/\n/g, ' ');
export default { scenes: [
  { id: 'flight', start: [...byCode(CODE, true), LIB, 'eye()', NODRAW, 'wait:3000', 'until:settled()', 'go()', 'until:FLY.left <= 0', 'wait:2000', DRAW], shots: [
    { name: 'coarse-land-stands-in', note: 1, title: 'At the end of a flight to land seen far away, the finer tiles of the place still on their way (held back for the picture): the land is drawn all the same, by the coarse columns of the ray horizon. Up to build 544 this view was a band of sky across the ground', steps: ['wait:6000'] },
    { name: 'fine-land-arrived', note: 1, title: 'The same view once the finer tiles have come: they take the place over, and the coarse ones are let go only now', steps: [NODRAW, 'hold(0)', 'wait:2000', 'until:settled()', DRAW, 'wait:6000'] },
  ] },
] };
