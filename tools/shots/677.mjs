// Build 677: the frame of the sports grounds runs on a town nobody has counted the residents of yet (tools/planown.test.mjs). The
// world of the report; the player comes to the nearest town with a ground on a lot of its own before its census is made, and the
// free ball of the ground lies there. The line at the top is written from the game's numbers at that moment.
import { byCode, LOAD } from './lib.mjs';
const CODE = '01ad5981df0401431c6400201b8191084205000500000000000000009a0698010001';
const GO = `(()=>{ const W = G.Walk, w = W.w, p = W.p, T = []; G.Settle.at(w.T, p.x, p.z); const c0 = w.T._stl; W.night = false; G.Quality.lock = 3; G.Wx.setMode(1); G.Law.harm = () => false; if (G.Fp) G.Fp.on = false;
  for (let gz = -8; gz <= 8; gz++) for (let gx = -8; gx <= 8; gx++) { const q = G.Settle.cell(w.T, gx + c0.gx, gz + c0.gz).s; if (q && q.kind >= 1) T.push(q); }
  T.sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z));
  for (const q of T.slice(0, 12)) { const P = G.Settle.plan(w, q), g = (P.gnd || []).find(g => ['pitch', 'box', 'basket', 'tennis'].includes(g.k)); if (!g) continue;
    window.S0 = q; window.G0 = g; window.FOLK0 = !!P.folk; const a = Math.atan2(g.uz, -g.ux), d = 26;
    p.fly = true; p.x = g.x + Math.sin(a) * d; p.z = g.z + Math.cos(a) * d; p.y = q.y + 14; p.vy = 0; p.yaw = Math.atan2(g.x - p.x, g.z - p.z); p.pitch = -.5; return q.name + ' ' + g.k; }
  return 'none'; })()`.replace(/\n/g, ' ');
const LABEL = `(()=>{ const S = G.Sport, P = S.P, e = document.createElement('div');
  e.style.cssText = 'position:fixed;left:8px;right:8px;top:8px;z-index:99;background:rgba(0,0,0,.72);color:#fff;font:600 14px/1.35 system-ui,sans-serif;padding:8px 10px;border-radius:10px;text-align:center';
  e.textContent = S0.name + ': census made before the first frame of the grounds: ' + (FOLK0 ? 'yes' : 'no') + ' · grounds ' + (P ? S.grounds(P).length : 0) + ' · free balls ' + S.free.size;
  document.body.appendChild(e); return e.textContent; })()`.replace(/\n/g, ' ');
export default {
  start: [...byCode(CODE), GO, LOAD, 'wait:8000'],
  shots: [
    { name: 'ground-free-ball', title: 'A ground of a town just entered, in the world of the report: its free ball lies there before the residents are counted', note: 1, steps: [LABEL, 'wait:3000'] },
  ],
};
