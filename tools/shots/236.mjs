// the hand column finds room for the wings: a long row of the tool's options (⛏️ ➖ 3×3×3 ➕ 📐 Область) no longer runs under them
import { game, TOWN } from './lib.mjs';
const Q = `(()=>{ G.Quality.lock = 7; return 1 })()`;
const RU = `(()=>{ G.I18N.set('ru', true); G.Walk.refreshSub(); return 1 })()`;
const start = [...game(TOWN, 20261129), Q, RU, 'wait:20000'];
const tool = (m, fly) => `(()=>{ const W = G.Walk; if (!!W.p.fly !== ${!!fly}) W.act('fly'); W.setMode('${m}'); G.Build.dig = 3; W.refreshSub(); W.layoutHud(); return 1 })()`;
export default {
  scenes: [
    { id: 'max', w: 430, h: 838, dpr: 2, start, shots: [
      { name: 'pickaxe-flying-pro-max', title: 'iPhone Pro Max in Safari, pickaxe, flying: the wings moved up beside ▲, the whole pickaxe row is free', steps: [tool('del', 1), 'wait:4000'] },
      { name: 'pickaxe-walking-pro-max', title: 'The same on foot', steps: [tool('del', 0), 'wait:4000'] },
    ] },
    { id: 'small', w: 375, h: 667, dpr: 2, start, shots: [
      { name: 'dynamite-375', title: 'iPhone SE size, dynamite 🧨: its ➕ no longer runs under the wings', steps: [tool('boom', 0), 'wait:4000'] },
    ] },
    { id: 'land', w: 852, h: 393, dpr: 2, start, shots: [
      { name: 'pickaxe-landscape', title: 'Phone on its side, pickaxe, flying', steps: [tool('del', 1), 'wait:4000'] },
    ] },
  ],
};
