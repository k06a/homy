// gravity for the whole world: a pier of a viaduct cut through by the pickaxe takes the deck it carried along, and one undo brings both
// back; blocks put into the air stand; the stones a blast throws lie on the ground;
// the largest charge (50 cells across): the bar at its top and the crater it makes; the undo of a blast with somebody in the crater: a
// tow truck and animals that came into the crater after the blast stand on the lawn when the undo puts the ground back, not under it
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
    { id: 'top',
      start: [...game({ ...TOWN, site: ['town'] }, 20261129), LIB, '(()=>{ window.eye = () => look(52, Y0 + 30, -34, Math.atan2(8 - 52, 8 + 34), -.62); return 1 })()', '(()=>{ G.Quality.lock = 7; G.Fp.on = false; G.Law.harm = () => false; G.Fix.on = 0; window.Y0 = gy(8, 8); window.H0 = G.Hist.at; return eye() })()', 'wait:6000', ...DRAW, 'wait:1500'],
      shots: [
        { name: 'top-bar', note: 6, title: 'The dynamite bar after twenty presses of ➕: it stops at charge 9, 50 cells across', steps: [`(()=>{ const W = G.Walk; W.setMode('boom'); G.Boom.setPow(1); for (let i = 0; i < 20; i++) W.act('pow+'); eye(); return [G.Boom.pow, G.BOOM.R(G.Boom.pow) * 2] })()`, ...DRAW, 'wait:3000'] },
        { name: 'top-crater', note: 6, title: 'The crater of the largest charge on the home lawn: 10 metres across, with the house for scale', steps: ['(()=>{ G.Boom.add(8, Y0, 8, G.BOOM.top, .25, true); for (let i = 0; i < 6000 && (G.Boom.list.length || G.Boom.jobs.length || G.Hist.at === H0); i++) run(1 / 60); return [G.Boom.list.length, G.Boom.jobs.length, G.Hist.at] })()', ...steps(8), 'settle()', ...steps(3), '(()=>{ G.Walk.setMode("look"); return eye() })()', ...DRAW, 'wait:6001'] },
      ] },
    { id: 'undo',
      // (the builders would mend the crater meanwhile: this is about the undo)
      start: [...game({ ...TOWN, site: ['town'] }, 20261129), LIB, '(()=>{ window.eye = () => look(34, Y0 + 15, -16, Math.atan2(8 - 34, 8 + 16), -.5); return 1 })()', '(()=>{ G.Quality.lock = 7; G.Fp.on = false; G.Law.harm = () => false; G.Fix.on = 0; window.Y0 = gy(8, 8); window.H0 = G.Hist.at; return eye() })()', 'wait:6000', ...DRAW, 'wait:1500',
        '(()=>{ G.Boom.add(8, Y0, 8, 6, .25, true); for (let i = 0; i < 6000 && (G.Boom.list.length || G.Boom.jobs.length || G.Hist.at === H0); i++) run(1 / 60); return [G.Boom.list.length, G.Boom.jobs.length, G.Hist.at] })()', ...steps(6), 'settle()', ...steps(3)],
      shots: [
        { name: 'undo-crater', note: 7, title: 'After a blast of power 6 on the lawn a tow truck has come down into the crater, and a few animals with it', steps: [`(()=>{ const T = G.Town, O = G.Occ, c = T.build('car_tow', 8.5, 8.5, Math.PI / 2, { solo: 1, seed: 3 }); T.cars.push(c); c.y = gy(8, 8); Object.assign(c, { edge: false, mode: 'park', dir: 1, v: 0, empty: true, still: 1 }); O.fit(c, { R: 6, turn: 0 }); G.Drive.settle(c); T.place(c, 0); window.TC = c;
          let k = 0; for (const q of G.Fauna.list) { if (!q || q.in || q.hide || q.aq || q.ufo || q.mv === 'fly' || q.mv === 'swim') continue; const a = k * 2.1, x = 8 + Math.round(Math.cos(a) * 5), z = 8 + Math.round(Math.sin(a) * 5), to = O.stand(x + .5, gy(x, z), z + .5, 6, q); if (!to) continue; q.x = to[0]; q.y = to[1]; q.z = to[2]; q.vy = 0; q.hp = null; q.go = false; q.nv = null; q.em = null; q.wait = 60; if (++k >= 3) break; }
          eye(); return [c.x, c.y, c.z, Y0, k] })()`.replace(/\n\s*/g, ' '), ...DRAW, 'wait:6000'] },
        { name: 'undo-back', note: 7, title: 'The blast is undone: the ground, the hedge and the fence are back, and the truck and the animals are on top of what came back (the tail of the truck rests on the hedge), not under the ground. The truck used to be left under it and broke its way out', steps: ['(()=>{ while (G.Hist.at > H0) G.Build.undoLast(); eye(); return [TC.y, Y0, G.Occ.scan(G.Walk.p, 60).length] })()', ...DRAW, 'wait:6000'] },
      ] },
  ],
};
