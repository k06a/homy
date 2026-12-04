// Build 619: one law of sight for whatever has a body (src/game/71_vis.js): how far it is shown follows from its size, and it comes
// and goes by a dissolve, never in one frame. A street of the town by day with the traffic stopped; a car is made 16 m ahead and held
// at a share of itself (the answer of Vis.see is capped for it, so the picture does not depend on how fast the frames come), then left whole.
import { LOAD } from './lib.mjs';
import S from './372.mjs';
const PLACE = `(()=>{ const W = G.Walk, T = G.Town; G.Fp.on = false; T.carT = 1e9; T.routeT = 1e9; T.rdN = 1e9; T.cars.length = 0; night(12); eye(-200, Math.floor(W.w.meta.spawn.y) + 14, -13.5, Math.PI / 2, -.12); G.Quality.lock = 7; G.Vis.live = true; return 1 })()`;
// the car at share k of itself: made anew, and whatever Vis.see answers for it is capped at k
const AT = k => `(()=>{ const T = G.Town, V = G.Vis; if (window.VC) T.cars.splice(T.cars.indexOf(VC), 1); V.gh.length = 0; const c = window.VC = other('car', -120, -13.5, Math.PI / 2, 9); window.VK = ${k}; if (!window.VS0) { window.VS0 = V.see.bind(V); V.see = (u, d, cam, cap) => { const s = VS0(u, d, cam, cap); return u.car === VC ? Math.min(s, VK) : s; }; } return 1 })()`;
const WHOLE = `(()=>{ window.VK = 1; return 1 })()`;
export default {
  start: [...S.start, PLACE, 'wait:3000', LOAD],
  shots: [
    { name: 'body-comes-quarter', note: 0, title: 'A car that has just been made 16 m ahead: a quarter of its pixels, in an even pattern. It used to stand there whole in the frame it was made', steps: [AT(.25), 'wait:9000'] },
    { name: 'body-comes-half', note: 0, title: 'A moment later half of it is there; no outlines are drawn through the pattern, so it does not come as a dark cloud, and its shadow comes with it', steps: [AT(.56), 'wait:9000'] },
    { name: 'body-whole', note: 0, title: 'Half a second after it was made the car is whole, with its outline and its shadow', steps: [WHOLE, 'wait:9000'] },
  ],
};
