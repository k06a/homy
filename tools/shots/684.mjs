// Build 684: a town is one plan on the page and in the blocks of the world (tools/handover.test.mjs). The world of the report: a new
// game in a town, seed 20261133, the town of Upper Hampton 4 km from home. Its tallest house, a tower on a podium, stood in the plan
// of the page (furniture, lifts, residents) while the blocks of the world held another, low house there. The line at the top is
// written from the game's numbers at that moment: the height of the house in the plan and the top block of the world on its place.
import { game, TOWN, view, LOAD } from './lib.mjs';
const AT = [-2316, -4190];
const FIND = `(()=>{ const W = G.Walk, w = W.w, T = w.T; W.night = false; G.Wx.setMode(1); let s = null, bd = 1e9; for (let gz = -4; gz <= -2; gz++) for (let gx = -3; gx <= -1; gx++) { const q = G.Settle.cell(T, gx, gz).s, d = q ? Math.hypot(q.x - ${AT[0]}, q.z - ${AT[1]}) : 1e9; if (d < bd) { bd = d; s = q; } }
  const P = G.Settle.plan(w, s); let b = null, top = 0; for (const o of P.bld) for (const v of o.vols) if (v.y0 + v.h > top) { top = v.y0 + v.h; b = o; }
  window.S0 = s; window.B0 = b; window.TOP0 = top; return s.name + ' ' + top; })()`.replace(/\n/g, ' ');
const LABEL = `(()=>{ const w = G.Walk.w, b = B0, cx = Math.round((b.x0 + b.x1) / 2), cz = Math.round((b.z0 + b.z1) / 2); let y = S0.y + TOP0 + 40; while (y > S0.y && !w.get(cx, y, cz)) y--;
  const e = document.createElement('div'); e.style.cssText = 'position:fixed;left:8px;right:8px;top:8px;z-index:99;background:rgba(0,0,0,.72);color:#fff;font:600 14px/1.35 system-ui,sans-serif;padding:8px 10px;border-radius:10px;text-align:center';
  e.textContent = S0.name + ': the tallest house of the plan is ' + TOP0 + ' blocks high, the blocks of the world on its place reach ' + (y - S0.y); document.body.appendChild(e); return e.textContent; })()`.replace(/\n/g, ' ');
export default {
  start: [...game(TOWN, 20261133), FIND, ...view(`G => { const b = B0, cx = (b.x0 + b.x1) / 2, cz = (b.z0 + b.z1) / 2; return [cx + 190, cz + 190, S0.y + 150, Math.atan2(-1, -1), -.1]; }`, 0, 60000), LOAD, 'wait:20000'],
  shots: [
    { name: 'town-tower', title: 'The tower of Upper Hampton stands in the blocks of the world where the plan of the town has it', note: 1, steps: [LABEL, 'wait:3000'] },
  ],
};
