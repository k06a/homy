// Steps of the history at work together (Hist.hand, src/game/68_hist.js): eight charges that go off while the rubble of the ones before
// them still falls, and the same place once all are taken back.
import { game, TOWN, LOAD } from './lib.mjs';
const LIB = `window.run = s => { for (let i = 0; i < s * 30; i++) G.Walk.update(1 / 30); return 1; };
window.look = () => { const W = G.Walk, p = W.p; W.night = false; W.dayT = 400; G.Wx.setMode(1); G.Fp.on = false; if (!p.fly) W.act('fly'); Object.assign(p, { x: 75, y: 150, z: -150, vy: 0, yaw: 0, pitch: -.75 }); return 1; };
window.gy = (x, z) => { const w = G.Walk.w; let y = Math.floor(w.T.at(x, z)) + 3; while (y > 2 && !w.get(x, y - 1, z)) y--; return y; };
window.held = () => { const H = G.Hist; let raw = 0; for (const c of H.list) if (c.rec) raw += c.rec.length * 10; return H.list.length + ' steps, ' + Math.round(H.bytes / 1024) + ' KB held, ' + Math.round(raw / 1024) + ' KB as rows, packed ' + H.list.filter(c => c.rec && c.rec.zip).length; }; 1`.replace(/\n/g, ' ');
const BANG = `(() => { window.h0 = G.Hist.at; G.Fix.on = 0; for (let i = 0; i < 8; i++) { const x = 15 + (i % 4) * 42, z = -85 + (i >> 2) * 50; G.Boom.add(x, gy(x, z), z, 14, .2, true); run(.4); for (let k = 0; k < 400 && G.Boom.jobs.length; k++) run(.1); } return held(); })()`;
export default {
  start: [...game({ ...TOWN, town: 2 }, 20261129), LIB, 'look()', LOAD],
  shots: [
    { name: 'overlap-taken-back', note: 0, title: '🧨 Eight charges that went off while the rubble of the ones before them was falling, all taken back: no holes', steps: [BANG, 'until:!G.Crash.jobs.size && !G.Crash.bat', 'run(8)', 'until:!G.Crash.jobs.size && !G.Crash.bat', 'run(4)', '(()=>{ while (G.Hist.at > h0) G.Build.undoLast(); return held(); })()', 'run(1)', 'look()', LOAD, 'wait:18000'] },
  ],
};
