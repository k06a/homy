// v445: seaplanes (AIRC.sea in build/items/96_town_air.mjs), their docks off the shore of island villages and port towns
// (src/game/38_dock.js) and the seaplane flights with tickets at the kiosk (src/game/77_plane.js, 38_air.js).
import { game, TOWN, LOAD } from './lib.mjs';
// The world of seed 20261139 has an island village with a dock, Phra Rai, in region (-1, -5) (tools/dock.test.mjs).
// DK: that dock. dcam(u, v, h, tu, tv, th): the flying camera at (u, v) of the dock's frame (u along the water lane, v towards the shore),
// h over the water, looking at (tu, tv, th). don(u, v, yaw): the player on foot on the boardwalk. tk(n, stop): n steps of the world
// (1/30 s) or until stop(). tp(on): the camera behind the player.
const LIB = `(()=>{ G.Fp.on = false; const T = G.Walk.w.T; window.DK = G.Air.dsite(T, -1, -5); if (!DK) return 'no dock';
  window.tk = (n, stop) => { let i = 0; for (; i < n; i++) { G.Walk.update(1 / 30); if (stop && stop()) break; } return i; };
  window.tp = on => { if (!!G.Walk.tp !== on) G.Walk.act('tp'); return 1; };
  window.dcam = (u, v, h, tu, tv, th) => { const W = G.Walk, p = W.p; W.night = false; if (W.ride) { G.Drive.exit(true); G.Drive.end(); } if (!p.fly) W.act('fly');
    const [x, z] = G.Air.xz(DK, u, v), [X, Z] = G.Air.xz(DK, tu, tv); Object.assign(p, { x, z, y: DK.y + h, vy: 0 }); p.yaw = Math.atan2(X - x, Z - z); p.pitch = Math.atan2(th - h, Math.hypot(X - x, Z - z)); return 1; };
  window.don = (u, v, yaw) => { const W = G.Walk, p = W.p; if (W.ride) { G.Drive.exit(true); G.Drive.end(); } if (p.fly) W.act('fly'); const [x, z] = G.Air.xz(DK, u, v); Object.assign(p, { x, z, y: DK.y + 3, vy: 0, yaw, pitch: -.12 }); tk(10); return 1; };
  window.moored = () => G.Town.cars.some(c => c.it && c.it.id === 'plane_sea' && c.q && c.q.gate === DK);
  return DK.name; })()`.replace(/\n/g, ' ');
const SETH = h => `(()=>{ const W = G.Walk, L = G.Life, h0 = L.hourOf(W.dayT || 0); let d = 0; while (L.hourOf(d + 1) < ${h} && d < 1e5) d++; W.dayT = d; L.T += ${h} - h0; L.h = ${h}; return 1 })()`;
// the camera over the water off the dock until a seaplane of the timetable is moored at one of its piers
const DOCK = `(()=>{ dcam(-150, 150, 14, -240, 250, 6); const n = tk(30 * 900, moored); dcam(-150, 150, 14, -240, 250, 6); tk(2); return n; })()`;
// the board at the kiosk, once the network around has been looked up
const BOARD = `(()=>{ don(0, 296, G.Air.yaw(DK, 0, 1)); tk(30 * 40); G.Plane.board(); tp(true); G.Walk.p.pitch = -.15; tk(30 * 4); return document.querySelectorAll('#fly .yr').length; })()`;
// a ticket for the first flight on the board; boarding opens, and the player walks along the finger pier towards the seaplane, seen from behind
const PIER = `(()=>{ const P = G.Plane; tp(false); P.pick(0); tk(30 * 600, () => P.go); tk(30 * 60, () => !P.go || P.go.i >= 3); tk(45); tp(true); tk(3); return P.go ? P.go.i : 0; })()`;
// seated; then the run along the water and the climb out, seen from behind
const TAKEOFF = `(()=>{ const P = G.Plane; tp(false); tk(30 * 120, () => !P.go); const F = P.fl; if (!F) return 'not on board'; tk(30 * 600, () => F.st === 'roll'); tk(30 * 4); tp(true); tk(2); return F.st; })()`;
const LAND = `(()=>{ const F = G.Plane.fl; if (!F) return 'not on board'; tk(30 * 900, () => F.st === 'land'); tk(30 * 2); return F.to.name; })()`;
export default {
  start: [...game({ ...TOWN, site: ['town'] }, 20261139, true), LIB, SETH(12), 'wait:8000'],
  shots: [
    { name: 'sea-dock', note: 2, title: 'A seaplane dock off an island village: the seaplane moored at a finger pier, the boardwalk on piles behind', steps: [DOCK, LOAD, 'wait:12000'] },
    { name: 'sea-board', note: 5, title: 'The board at the kiosk on the boardwalk: seaplane flights with a pier instead of a gate', steps: [BOARD, 'wait:10000'] },
    { name: 'sea-pier', note: 5, title: 'With a ticket: along the finger pier to the seaplane, then onto the float and up its ladder', steps: [PIER, LOAD, 'wait:10000'] },
    { name: 'sea-takeoff', note: 4, title: 'Take-off from the water: the run along the lane and the climb out on the floats', steps: [TAKEOFF, LOAD, 'wait:10000'] },
    { name: 'sea-land', note: 4, title: 'Touchdown on the lane of the other dock', steps: [LAND, LOAD, 'wait:10000'] },
  ],
};
