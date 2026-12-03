// Build 505: the lake of the top has an outlet (31_terrforms.js Terr.outlet, OUT_GW), and a levelled lot that the skirt of a cutting dips
// into is no longer half flooded (31_terrain.js Terr.at). Each place twice: the world as it was made at the world version before the
// rule, and the same seed made now.
import { READY, LOAD, view } from './lib.mjs';
const HIDE = `(()=>{const s=document.createElement('style'); s.textContent='#toast,#ver,#upd,#news{display:none!important}'; document.head.appendChild(s); return 1})()`;
// the world of the remark of 2026-12-02 by its seed code (cliff + mountains, desert) at world version 84, and at the versions of this build
const CODE = '01712ad9782001431c3000a02281430c4000000200000000000000009204090180';
const code = now => ['wait:6000', `localStorage.setItem('hsh.lang', JSON.stringify('en')); G.UIStart.typed(G.Seed.patch('${CODE}', ${now ? 'G.GENV' : 'Object.assign({}, G.GENV, { gw: 84 })'})); 1`, 'wait:25000', READY, 'G.Game.play(); 1', 'until:!!G.Walk.w', 'G.Wx.setMode && G.Wx.setMode(1); 1', 'wait:12000', HIDE, LOAD];
// a cliff world of seed 7 as it was made at world version gw (0: now)
const cliff = gw => ['wait:6000', `localStorage.setItem('hsh.lang', JSON.stringify('en')); G.UIStart.typed(G.Seed.enc(Object.assign({}, G.P, { site: ['cliff'], biome: 'meadow', town: 1 }, G.GENV${gw ? `, { gw: ${gw} }` : ''}), 7)); 1`, 'wait:25000', READY, 'G.Game.play(); 1', 'until:!!G.Walk.w', 'G.Wx.setMode && G.Wx.setMode(1); 1', 'wait:12000', HIDE, LOAD];
// looking at (tx, tz) from (x, z, y)
const look = (x, z, y, tx, tz, pitch) => view(`G => [${x}, ${z}, ${y}, Math.atan2(${tx} - ${x}, ${tz} - ${z}), ${pitch}]`, 0, 20000, true);
// the camera at the first outlet of the east rise (Terr.outlet): k 0 over the notch looking down the stream, k 1 in the bed under its
// steepest stretch looking up the stream
const OUT = k => `G => { const T = G.Walk.w.T; let o = null; for (let i = -16; i <= 28 && !o; i++) o = T.outlet(1, i); const S = o.st, P = S.P; let a, b, back, side, up, pitch; if (${k}) { let best = 0, si = S.open; for (let i = S.open; i + 20 < S.n; i++) { const d = P[i * 4 + 2] - P[(i + 20) * 4 + 2]; if (d > best) { best = d; si = i; } } a = (si + 30) * 4; b = (si + 4) * 4; back = 0; side = 0; up = 5; pitch = -.16; } else { a = (S.open + 6) * 4; b = a + 48 * 4; back = 26; side = 6; up = 16; pitch = -.42; } a = Math.min(a, (S.n - 1) * 4); const dx = P[b] - P[a], dz = P[b + 1] - P[a + 1], d = Math.hypot(dx, dz) || 1, x = P[a] - dx / d * back - dz / d * side, z = P[a + 1] - dz / d * back + dx / d * side; return [x, z, P[a + 2] + up, Math.atan2(P[b] - x, P[b + 1] - z), pitch]; }`;
export default {
  scenes: [
    { id: 'outlet-before', start: cliff(84), shots: [{ name: 'outlet-before', note: 1, title: '💧 Before: the lake of the top stood against the dry rim of the basin and simply ended there', steps: view(OUT(0), 0, 20000, true) }] },
    { id: 'outlet-after', start: cliff(0), shots: [
      { name: 'outlet', note: 1, title: '💧 Now: the same place in the same seed. The lake leaves through a notch in its bank and runs down the rise as a stream', steps: view(OUT(0), 0, 20000, true) },
      { name: 'rapids', note: 1, title: '💧 The same stream from its bed, looking up its steepest stretch: a step of a cell at a time on its way into the basin', steps: view(OUT(1), 0, 20000, true) }] },
    { id: 'lot-before', start: code(false), shots: [{ name: 'lot-before', note: 2, title: '🏡 Before: a levelled lot by the shore, with the slope of a railway cutting dipping into it. Half of it was drained, half flooded: water over dry land', steps: look(985, 88, 128, 940, 128, -.95) }] },
    { id: 'lot-after', start: code(true), shots: [{ name: 'lot-after', note: 2, title: '🏡 Now: the same place in the same seed. The lot is dry up to the bank of the cutting', steps: look(985, 88, 128, 940, 128, -.95) }] },
  ],
};
