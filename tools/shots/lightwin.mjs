// The window of light moves with the player and makes only what came in; an edit lights only its own place (Land.lightTick,
// LightVol in 35_light.js). The label says what the last job of the light made again and how much of the texture it sent.
// (tools/shots/<build>.mjs re-exports this list)
import { game, TOWN, LOAD } from './lib.mjs';
const SETH = `const setH=t=>{const W=G.Walk,L=G.Life,h0=L.hourOf(W.dayT||0);let d=0;while(L.hourOf(d+1)<t&&d<1e5)d++;W.dayT=d;L.T+=t-h0;L.h=t;};`;
const HOOK = `(() => { const w = G.Walk.w, lv = w.lv; if (lv.hooked) return 1; lv.hooked = 1; const bg = lv.begin; window.LJ = { n: 0 }; lv.begin = function (W, B) { LJ.n++; LJ.B = B ? B.slice() : null; LJ.t = performance.now(); return bg.call(this, W, B); }; return 1; })()`;
const LIGHT = `(() => { const w = G.Walk.w; for (let i = 0; i < 40 && (w.ltT = -1e9, !w.lightTick(1e6) || w.lv.job || w.ltBox); i++); LJ.ms = performance.now() - LJ.t; return 1; })()`;
const LABEL = what => `(() => { const lv = G.Walk.w.lv, all = lv.sx * lv.sy * lv.sz * 4, B = LJ.B;
  let d = document.getElementById('ltlab'); if (!d) { d = document.createElement('div'); d.id = 'ltlab'; d.style.cssText = 'position:fixed;left:12px;bottom:12px;z-index:99;background:rgba(0,0,0,.72);color:#fff;font:14px/1.45 monospace;padding:8px 12px;border-radius:8px;white-space:pre'; document.body.appendChild(d); }
  d.textContent = '${what}\\nmade again: ' + (B ? (B[3] - B[0]) + ' x ' + (B[4] - B[1]) + ' x ' + (B[5] - B[2]) + ' cells of ' + lv.sx + ' x ' + lv.sy + ' x ' + lv.sz : 'the whole window') + '\\nsent to the card: ' + (lv.up / 1048576).toFixed(1) + ' of ' + (all / 1048576).toFixed(1) + ' MB (' + Math.round(lv.up / all * 100) + '%)\\nthe job took ' + LJ.ms.toFixed(0) + ' ms'; return 1; })()`.replace(/\n/g, ' ');
const WALK = `(() => { const W = G.Walk, w = W.w, p = W.p; p.z += 34; for (let i = 0; i < 3; i++) { W.update(1 / 60); w.update(p.x, p.y, p.z, 2, w.fx, w.fz); } return 1; })()`;
const LAMP = `(() => { const W = G.Walk, w = W.w, p = W.p, x = Math.floor(p.x), z = Math.floor(p.z) + 10, id = w.pal.findIndex((q, i) => i && w.pm[i] === G.MAT.glow); let y = Math.floor(p.y) + 4; while (y > 0 && !w.get(x, y, z)) y--; for (let i = 1; i <= 3; i++) w.set(x, y + i, z, w.B.stone); w.set(x, y + 4, z, id); return 1; })()`;
export default {
  scenes: [
    { id: 'lightwin', w: 1000, h: 640, start: [...game(TOWN, 20261129), LOAD, `(()=>{ ${SETH} setH(22.5); return 1 })()`, 'wait:4000', HOOK], shots: [
      { name: 'light-move', note: 1, title: 'Night by the house, 34 cells further along the street: the window of light moved and only the slab that came in was lit and sent to the card', steps: [WALK, LIGHT, LABEL('the window moved by 32 cells'), 'wait:6000'] },
      { name: 'light-edit', note: 1, title: 'A lamp on a post put ahead: only its place with the reach of the light around it is made again', steps: [LAMP, LIGHT, LABEL('a lamp put on a post'), 'wait:4000'] },
    ] },
  ],
};
