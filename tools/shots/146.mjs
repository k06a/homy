// curtains and blinds answer a tap: tied-back curtains, long curtains and blinds, before, half-way and after
import { game, TOWN } from './lib.mjs';
const SET = `(()=>{ const W = G.Walk, p = W.p, put = (id, x, y, z) => { const i = G.dbg.makeInst(G.Lib.byId[id], x, y, z, 2); W.w.addInst(i); return i; }; W.night = false;
const x = Math.round(p.x), y = Math.round(p.y), z = Math.round(p.z); window.C = [put('curtains', x - 14, y, z + 12), put('curtains_long', x - 5, y, z + 12), put('blinds', x + 6, y + 3, z + 12)];
window.tapc = () => { for (const c of C) G.Build.tap({ inst: W.w.insts.indexOf(c) + 1 }); G.Build.select(null); return 1; }; p.yaw = 0; p.pitch = .12; return 1; })()`.replace(/\n/g, ' ');
// the headless frames are slow, so the half-way picture sets the state itself
export default {
  start: [...game(TOWN, 20261129), SET],
  shots: [
    { name: 'curtains-open', title: 'Blinds, long curtains and tied-back curtains as placed', steps: ['wait:4000'] },
    { name: 'curtains-half', title: 'Half-way after a tap: the panels glide together, the blinds go up', steps: [`tapc(); G.Use.act.length = 0; for (const c of C) c.use = .5; 1`, 'wait:3000'] },
    { name: 'curtains-closed', title: 'After the tap: curtains drawn, blinds up', steps: [`for (const c of C) c.use = 1; 1`, 'wait:3000'] },
  ],
};
