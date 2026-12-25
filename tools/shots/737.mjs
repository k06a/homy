// The history of edits packs what is over (Recs.seal, src/game/68_hist.js): eight of the largest charges in a row, each of them a step
// that can be taken back, and the same place once all of them are.
import { game, TOWN, LOAD } from './lib.mjs';
const LIB = `window.run = s => { for (let i = 0; i < s * 30; i++) G.Walk.update(1 / 30); return 1; };
window.look = () => { const W = G.Walk, p = W.p; W.night = false; W.dayT = 400; G.Wx.setMode(1); G.Fp.on = false; if (!p.fly) W.act('fly'); Object.assign(p, { x: 75, y: 150, z: -150, vy: 0, yaw: 0, pitch: -.75 }); return 1; };
window.gy = (x, z) => { const w = G.Walk.w; let y = Math.floor(w.T.at(x, z)) + 3; while (y > 2 && !w.get(x, y - 1, z)) y--; return y; };
window.held = () => { const H = G.Hist; let raw = 0; for (const c of H.list) if (c.rec) raw += c.rec.length * 10; return H.list.length + ' steps, ' + Math.round(H.bytes / 1024) + ' KB held, ' + Math.round(raw / 1024) + ' KB as rows, packed ' + H.list.filter(c => c.rec && c.rec.zip).length; }; 1`.replace(/\n/g, ' ');
// (each charge goes off when the rubble of the one before it lies: a step whose pieces fall into a later crater is another matter)
const BANG = i => [`(() => { window.h0 ??= G.Hist.at; G.Fix.on = 0; const x = ${15 + (i % 4) * 42}, z = ${-85 + (i >> 2) * 50}; G.Boom.add(x, gy(x, z), z, 14, .2, true); run(.4); for (let k = 0; k < 400 && G.Boom.jobs.length; k++) run(.1); return 1; })()`, 'until:!G.Crash.jobs.size && !G.Crash.bat', 'run(8)', 'until:!G.Crash.jobs.size && !G.Crash.bat', 'run(4)'];
// … and eight that go off while the rubble of the ones before them still falls (Hist.hand)
const FAST = `(() => { window.h0 = G.Hist.at; G.Fix.on = 0; for (let i = 0; i < 8; i++) { const x = 15 + (i % 4) * 42, z = -85 + (i >> 2) * 50; G.Boom.add(x, gy(x, z), z, 14, .2, true); run(.4); for (let k = 0; k < 400 && G.Boom.jobs.length; k++) run(.1); } return held(); })()`;
export default {
  start: [...game({ ...TOWN, town: 2 }, 20261129), LIB, 'look()', LOAD],
  shots: [
    { name: 'undo-eight-craters', note: 1, title: '↩️ Eight of the largest charges in a row: every one of them is a step of the history, and once nothing moves in it any more, water included, it is kept packed', steps: [...[0, 1, 2, 3, 4, 5, 6, 7].flatMap(BANG), 'run(60)', '(()=>{ for (let i = 0; i < 4000 && G.Hist.list.some(c => c.rec && !c.rec.zip); i++) G.Hist.tidy(.5); return held(); })()', 'look()', LOAD, 'wait:3000'] },
    { name: 'undo-all-taken-back', note: 1, title: '↩️ The same place after all eight are taken back from the packed history', steps: ['(()=>{ while (G.Hist.at > h0) G.Build.undoLast(); return held(); })()', 'run(1)', 'look()', LOAD, 'wait:3000'] },
    { name: 'overlap-taken-back', note: 3, title: '🧨 Eight charges that went off while the rubble of the ones before them was falling, all taken back: no holes', steps: [FAST, 'until:!G.Crash.jobs.size && !G.Crash.bat', 'run(8)', 'until:!G.Crash.jobs.size && !G.Crash.bat', 'run(4)', '(()=>{ while (G.Hist.at > h0) G.Build.undoLast(); return held(); })()', 'run(1)', 'look()', LOAD, 'wait:18000'] },
  ],
};
