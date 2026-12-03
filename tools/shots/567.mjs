// gravity for the whole world: a pier of a viaduct cut through by the pickaxe takes the deck it carried along, and one undo brings both
// back; blocks put into the air stand; the stones a blast throws lie on the ground
import { game, TOWN } from './lib.mjs';
const PUMP = `(()=>{ const w = G.Walk.w, p = G.Walk.p, t = performance.now(); do w.update(p.x, p.y, p.z, 200, w.fx, w.fz); while (!w._idle && performance.now() - t < 2500); return 1 })()`;
const DRAW = [PUMP, 'wait:1200', PUMP, 'wait:1200', PUMP, 'wait:1200', PUMP];
const LIB = `window.run = s => { const W = G.Walk; for (let i = 0; i < s * 60; i++) W.update(1 / 60); return 1; };
window.look = (x, y, z, yaw, pitch) => { const W = G.Walk, p = W.p; if (!p.fly) W.act('fly'); W.night = false; Object.assign(p, { x, y, z, vy: 0, yaw, pitch }); return 1; };
window.gy = (x, z) => { const w = G.Walk.w; let y = Math.floor(w.T.at(x, z)) + 3; while (!w.get(x, y - 1, z)) y--; return y; };
window.pick = (cells, mode) => { const B = G.Build, m = B.mode; B.mode = mode; const n = B.setBlocks(cells); B.mode = m; return n; };
window.solid = (x, y, z) => { const w = G.Walk.w, id = w.get(x, y, z); return id && w.transp[id] !== 2; };
window.settle = () => { G.Crash.settle(); return 1; }; 1`.replace(/\n/g, ' ');
const steps = s => { const o = []; for (let i = 0; i < s; i++) o.push('run(1)', 'wait:250'); return o; };   // the gravity kernel answers between the steps
const QUIET = '(()=>{ G.Quality.lock = 7; G.Fp.on = false; G.Law.harm = () => false; G.Fix.on = 0; return 1 })()';
// the pier of the viaduct of world 20261129 at (1374, -994): its deck top is at 131, the cut at 105
const PX = 1374, PZ = -994, PY = 105, EYE = `look(${PX} + 62.5, 150, ${PZ} + 30.5, Math.atan2(-62, -30), -.42)`;
// gravity asks its questions over frames and its kernel answers from a worker: frames are stepped until nothing is asked, falls or flies
const FALLEN = 'until:(run(.5), !G.Bear.busy() && !G.Crash.jobs.size && !G.Crash.bat && !G.Crash.list.length && !G.Crash.parts.length)';
export default {
  scenes: [
    { id: 'pier',
      start: [...game({ ...TOWN, site: ['town'] }, 20261129), LIB, QUIET, EYE, ...DRAW, ...DRAW, ...DRAW, 'wait:4000'],
      shots: [
        { name: 'pier-before', note: 1, title: 'A viaduct in the hills: its deck stands on piers 64 cells apart', steps: [EYE, ...DRAW, 'wait:3000'] },
        { name: 'pier-cut', note: 1, title: 'The pickaxe took a slice out of one pier: the deck that pier carried has come down, some 25 cells to each side; the next piers keep theirs', steps: [`(()=>{ const C = []; for (let Y = ${PY} - 2; Y <= ${PY} + 2; Y++) for (let Z = ${PZ} - 8; Z <= ${PZ} + 8; Z++) for (let X = ${PX} - 8; X <= ${PX} + 8; X++) if (solid(X, Y, Z)) C.push([X, Y, Z, 0]); window.H0 = G.Hist.at; return pick(C, 'del') })()`, ...steps(2), FALLEN, 'settle()', ...steps(2), EYE, ...DRAW, 'wait:4000'] },
        { name: 'pier-back', note: 3, title: 'One undo: the pier and the bridge are back, cell for cell', steps: ['(()=>{ G.Hist.undo(G.Walk.w); return G.Hist.at })()', ...steps(2), EYE, ...DRAW, 'wait:4000'] },
      ] },
    { id: 'air',
      start: [...game({ ...TOWN, site: ['town'] }, 20261129), LIB, QUIET, '(()=>{ window.Y0 = gy(8, 8); window.eye = () => look(30, Y0 + 16, -14, Math.atan2(8 - 30, 8 + 14), -.35); return eye() })()', 'wait:6000'],
      shots: [
        { name: 'air-blocks', note: 2, title: 'Blocks put into the air over the lawn stand there, and the block taken out of the middle of the row took nothing along: gravity acts on the loss of support, never on its absence', steps: [`(()=>{ const w = G.Walk.w; let id = 1; for (let i = 1; i < w.pal.length; i++) if (w.pm[i] === G.MAT.brick) { id = i; break; } const C = []; for (let x = 2; x <= 14; x++) for (let z = 6; z <= 9; z++) C.push([x, Y0 + 10, z, id]); for (let y = 11; y <= 13; y++) C.push([8, Y0 + y, 8, id]); pick(C, 'add'); run(1); pick([[5, Y0 + 10, 7, 0], [5, Y0 + 10, 8, 0], [11, Y0 + 10, 7, 0]], 'del'); return C.length })()`, ...steps(3), '(()=>eye())()', ...DRAW, 'wait:3000'] },
      ] },
    { id: 'rubble',
      start: [...game({ ...TOWN, site: ['town'] }, 20261139), LIB, QUIET, '(()=>{ window.eye = () => look(104, 100, 72, Math.atan2(82 - 104, 54 - 72), -.6); window.H0 = G.Hist.at; return eye() })()', ...DRAW, 'wait:4000'],
      shots: [
        { name: 'rubble-down', note: 4, title: 'After the largest charge by a house: the stones thrown onto its roof came down with the roof and lie on the ground. Fifteen of them used to stay in the air here, 13 to 15 cells up', steps: ['(()=>{ G.Boom.add(70, 78, 33, G.BOOM.top, .25, true); for (let i = 0; i < 6000 && (G.Boom.list.length || G.Boom.jobs.length || G.Hist.at === H0); i++) run(1 / 60); return G.Hist.at })()', ...steps(10), 'settle()', ...steps(3), '(()=>eye())()', ...DRAW, 'wait:4000'] },
      ] },
  ],
};
