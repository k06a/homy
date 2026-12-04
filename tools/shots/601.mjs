// Build 601: the horizon of the little planet hides what lies behind it (src/game/19_horizon.js). A world by its code, the eye in the
// air, the near land held out of the picture as on a place just come to (hzMode('holes') in tools/shots/lib.mjs: no exact voxels, no
// 0.4 m level). The first picture is that hole with the law switched off, as up to build 588: the land behind the bend of the globe is
// drawn into it, under the horizon. The second is the same frame with the law: the hole shows no land of the far side. The third, the
// whole world: the law takes nothing away there (tools/horizonpage.test.mjs counts the pixels).
import { byCode, NODRAW, DRAW, HZ_LIB } from './lib.mjs';
const CODE = '014a961f120001411c780030a2098b0cc3080004000000000000000092c48b0180';
const LIB = `{ const st = document.createElement('style'); st.textContent = '#tools{display:none!important}'; document.head.appendChild(st); }
window.FLY = { y: 150 };
{ const W = G.Walk, f = W.update; W.update = function (dt) { const p = W.p; p.y = FLY.y; p.vy = 0; return f.apply(this, arguments); }; }
window.eye = () => { const W = G.Walk, p = W.p; if (W.tp) W.act('tp'); if (!p.fly) W.act('fly'); W.night = false; W.dayT = 300; G.Wx.mode = 1; G.Wx.dirty = true; G.Fp.on = false; G.Quality.lock = 5; p.yaw = Math.PI / 2; p.pitch = -.5; return 1; };
window.settled = () => { const w = G.Walk.w; return !w.ltodo.length && !w.lloc.length && !w.lpend.size && !w.lready.length && !!w._idle; }; 1`.replace(/\n/g, ' ');
export default { scenes: [
  { id: 'horizon', start: [...byCode(CODE, true), LIB, 'eye()', NODRAW, 'wait:3000', 'until:settled()', DRAW, HZ_LIB, 'wait:3000'], shots: [
    { name: 'far-side-in-the-hole-before', note: 0, title: 'Before (the law switched off, as up to build 588): the near land is not there yet, and the land behind the bend of the little planet is drawn into the hole, under the horizon', steps: ["hzMode('holes'); G.Horizon.on = 0; 1", 'wait:8000'] },
    { name: 'far-side-hidden', note: 0, title: 'The same frame with the law: what lies behind the horizon is hidden by the globe itself, and the hole shows no land of the far side', steps: ["hzMode('holes'); G.Horizon.on = 1; 1", 'wait:8000'] },
    { name: 'whole-world-unchanged', note: 1, title: 'The whole world from the same place: the law takes away nothing that was in sight', steps: ["hzMode('full'); 1", 'wait:8000'] },
  ] },
] };
