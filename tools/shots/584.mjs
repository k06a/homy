// Build 580: the land left behind stays until its coarser tiles have come (src/game/32_land.js Land.lodPlan / lodOver, LODKEEP).
// The world of the report by its code, from the air: a flight of 1500 cells with the two mesh levels over the finest one kept away
// (workers busy ahead, in the extreme), then the look back from higher up. The finest tiles of the land flown over are still there.
// Up to build 568 they went 930 cells behind the player whatever had come in their place, and a band of sky lay across the land
// (tools/handover.test.mjs part 9 counts it: 14 of 12,731 watched points lost).
import { byCode, NODRAW, DRAW } from './lib.mjs';
const CODE = '014a961f120001411c780030a2098b0cc3080004000000000000000092c48b0180';
const LIB = `{ const st = document.createElement('style'); st.textContent = '#tools{display:none!important}'; document.head.appendChild(st); }
window.FLY = { y: 190, v: 104, left: 0 };
{ const W = G.Walk, f = W.update; W.update = function (dt) { const p = W.p; if (FLY.left > 0) { const s = Math.min(FLY.left, FLY.v * Math.min(dt, .05)); p.x -= s; FLY.left -= s; } p.y = FLY.y; p.vy = 0; return f.apply(this, arguments); }; }
window.eye = yaw => { const W = G.Walk, p = W.p; if (W.tp) W.act('tp'); if (!p.fly) W.act('fly'); W.night = false; W.dayT = 300; G.Wx.mode = 1; G.Wx.dirty = true; G.Fp.on = false; G.Quality.lock = 5; p.yaw = yaw; p.pitch = -.42; return 1; };
window.settled = () => { const w = G.Walk.w; return !w.ltodo.length && !w.lloc.length && !w.lpend.size && !w.lready.length && !!w._idle; };
window.away = () => { const P = G.LodPool, F = G.FarCache, s = P.send, k = F.kept; P.send = function (L, t) { return t[0] === 1 || t[0] === 2 ? 0 : s.apply(P, arguments); }; F.kept = function (L, t) { return t[0] === 1 || t[0] === 2 ? false : k.apply(F, arguments); }; return 1; }; 1`.replace(/\n/g, ' ');
export default { scenes: [
  { id: 'behind', start: [...byCode(CODE, true), LIB, 'eye(-Math.PI / 2)', NODRAW, 'G.Walk.p.x = 6048; 1', 'wait:3000', 'until:settled()', 'away(); FLY.left = 1500; 1', 'until:FLY.left <= 0', 'FLY.y = 520; eye(Math.PI / 2)', 'wait:600', DRAW, 'wait:4000'], shots: [
    { name: 'land-left-behind-stays', note: 1, title: 'The look back after a flight of 300 m with the coarser tiles of the land behind not made yet: the land flown over is whole, its fine tiles kept until the coarser ones come. Up to build 568 a band of sky lay across it 190 m behind the player', steps: [] },
  ] },
] };
