// Every idle column of exact voxels is kept packed, around the player too (src/game/32_cold.js, Land.raw / cool in 32_land.js,
// docs/VOXTREE.md step 5a): the pictures are drawn and read from packed columns, and the label counts them (the bricks as kept
// against the same bricks spread out, 16 bits a cell). (tools/shots/<build>.mjs re-exports this list)
import { game, TOWN, LOAD } from './lib.mjs';
const LABEL = `(() => { const w = G.Walk.w; let n = 0, z = 0, b = 0, raw = 0; for (const c of w.cols.values()) { n++; if (c.z) { z++; for (const v of c.z) if (v < 0) b++; } else for (const a of c.ch) if (typeof a !== 'number') raw++; }
  let d = document.getElementById('coldlab'); if (!d) { d = document.createElement('div'); d.id = 'coldlab'; d.style.cssText = 'position:fixed;left:12px;bottom:12px;z-index:99;background:rgba(0,0,0,.72);color:#fff;font:14px/1.45 monospace;padding:8px 12px;border-radius:8px;white-space:pre'; document.body.appendChild(d); }
  d.textContent = 'columns ' + n + ', packed ' + z + '\\nbricks of cells: ' + b + ' packed, ' + raw + ' spread out\\nkept ' + ((G.Cold.bytes() + raw * 8192) / 1048576).toFixed(2) + ' MB, spread out ' + ((b + raw) * 8192 / 1048576).toFixed(2) + ' MB'; return 1; })()`.replace(/\n/g, ' ');
const IDLE = `(() => { const W = G.Walk, w = W.w, p = W.p; for (let i = 0; i < 150; i++) w.update(p.x, p.y, p.z, 2, w.fx, w.fz); return 1; })()`;   // the frames a column waits before it is packed
export default {
  scenes: [
    { id: 'coldnear', w: 1000, h: 640, start: [...game(TOWN, 20261129), LOAD], shots: [
      { name: 'packed-near', note: 1, title: 'By the house, every column packed: the street is drawn, lit and walked from the packed form (before this build the columns within 136 cells of the player stayed spread out)', steps: [IDLE, LABEL, 'wait:6000'] },
      { name: 'packed-write', note: 1, title: 'A pillar of stone put on the path ahead: only the column written into is spread out, the rest stay packed', steps: [`(() => { const W = G.Walk, w = W.w, p = W.p, x = Math.floor(p.x), z = Math.floor(p.z) + 14; let y = Math.floor(p.y) + 4; while (y > 0 && !w.get(x, y, z)) y--; for (let k = 1; k <= 14; k++) for (let d = 0; d < 2; d++) w.set(x + d, y + k, z, w.B.stone); for (let i = 0; i < 8; i++) w.update(p.x, p.y, p.z, 20, w.fx, w.fz); return 1; })()`, 'wait:1500', LABEL, 'wait:6000'] },
    ] },
  ],
};
