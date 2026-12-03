// every thing of the catalog has a haunt (Haunt, src/game/45_furnish.js): boards on end against the wall of a shop, the things of the
// street before it, goods from the shelves inside, the things of the yard shelves on the lot of the home.
import S from './369.mjs';
import { LOAD } from './lib.mjs';
// shopAt(pred): the nearest shop of the street whose world answers pred(s, insts); the player flies before its front. inside(): into its
// door, looking down the floor. yard(): over the back of the home lot.
const LIB = `window.shopAt = pred => { const W = G.Walk, w = W.w; for (let k = 2; k < 80; k++) for (const i of [k, -k]) { if (!w.T.built(i)) continue; const s = w.slot(i); if (!s.shop) continue; w.slotWorld(s); if (pred(s, s.w.insts.filter(Boolean))) { window.SH = s; window.GY = s.w.meta.spawn.y + w.ly; return s.shop + ' ' + i; } } return 0; };
window.front = (dx, dz, yaw, pitch) => look(SH.x0 + 60 + dx, GY - 4, dz, yaw, pitch);
window.onEnd = (s, I) => I.filter(q => q.h === 2).length;
window.endX = () => { const q = SH.w.insts.find(q => q && q.h === 2); return q.x + q.d[0] / 2 - 60; }; 1`.replace(/\n/g, ' ');
export default {
  start: [...S.start, LIB],
  shots: [
    { name: 'found-board-on-end', title: 'A board stands on end against the wall of a shop, beside the door', steps: ['shopAt((s, I) => onEnd(s, I) >= 1)', 'front(endX(), 10, 0, 0)', 'wait:4000', LOAD, 'front(endX() + 2, 15, -.15, -.05)', 'wait:9000'] },
    { name: 'found-shop-front', title: 'What stands before a shop comes from the shelves of the catalog: boards, bicycles, things of the street', steps: ['shopAt((s, I) => I.filter(q => !q.inside && q.z < 30 && q.id !== "bench").length >= 3)', 'front(0, -6, 0, 0)', 'wait:4000', LOAD, 'front(0, 0, 0, .02)', 'wait:9000'] },
    { name: 'found-shop-goods', title: 'A furniture shop takes goods from the shelves by its own seed: no two shops show the same', steps: ['shopAt(s => s.shop === "furniture")', 'front(0, 10, 0, 0)', 'wait:4000', LOAD, 'look(SH.x0 + 60, GY, 33, 0, -.15)', 'wait:9000'] },
    { name: 'found-yard', title: 'The yard of the home: things of the garden shelves lie and stand on the lawn, off every way', steps: ['(()=>{ const m = G.Walk.w.meta, w = G.Walk.w; window.GY = m.spawn.y; return look(m.spawn.x, m.spawn.y + 60, m.oz + (m.plan ? m.plan.D : 60) + 70, Math.PI, -.75); })()', 'wait:4000', LOAD, 'wait:9000'] },
  ],
};
