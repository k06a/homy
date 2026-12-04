// The faces of near bricks live on the card only (Land.buildGroup, QMesh.join in 20_gl.js): the label counts the faces the
// card holds and the bytes of their records still kept in memory (before this build: all of them, 16 bytes a face).
// (tools/shots/<build>.mjs re-exports this list)
import { game, TOWN, LOAD } from './lib.mjs';
const LABEL = `(() => { const w = G.Walk.w; let q = 0, mem = 0, n = 0; for (const g of w.groups.values()) q += g.mesh.nq + g.mesh.nt; for (const c of w.cols.values()) if (c.mesh) for (const m of c.mesh) if (m) { n++; if (m.vo) mem += m.vo.length + m.vt.length; }
  let d = document.getElementById('quadlab'); if (!d) { d = document.createElement('div'); d.id = 'quadlab'; d.style.cssText = 'position:fixed;left:12px;bottom:12px;z-index:99;background:rgba(0,0,0,.72);color:#fff;font:14px/1.45 monospace;padding:8px 12px;border-radius:8px;white-space:pre'; document.body.appendChild(d); }
  d.textContent = 'bricks with faces ' + n + ', groups ' + w.groups.size + '\\nfaces on the card ' + q + ' (' + (q * 16 / 1048576).toFixed(2) + ' MB)\\ntheir records in memory ' + (mem / 1048576).toFixed(2) + ' MB\\ncolumns in memory ' + (w.mem() / 1048576).toFixed(2) + ' MB'; return 1; })()`.replace(/\n/g, ' ');
const IDLE = `(() => { const W = G.Walk, w = W.w, p = W.p; for (let i = 0; i < 150; i++) w.update(p.x, p.y, p.z, 2, w.fx, w.fz); return 1; })()`;
const PILLAR = `(() => { const W = G.Walk, w = W.w, p = W.p, x = Math.floor(p.x), z = Math.floor(p.z) + 14; let y = Math.floor(p.y) + 4; while (y > 0 && !w.get(x, y, z)) y--; for (let i = 1; i <= 6; i++) for (let a = 0; a < 2; a++) for (let b = 0; b < 2; b++) w.set(x + a, y + i, z + b, w.B.stone); for (let i = 0; i < 30; i++) w.update(p.x, p.y, p.z, 2, w.fx, w.fz); return 1; })()`;
export default {
  scenes: [
    { id: 'quadscard', w: 1000, h: 640, start: [...game(TOWN, 20261129), LOAD], shots: [
      { name: 'quads-card', note: 1, title: 'By the house: every face is drawn from the card and no copy of the records is kept in memory beside it', steps: [IDLE, LABEL, 'wait:6000'] },
      { name: 'quads-edit', note: 1, title: 'A pillar of stone put on the path ahead: its bricks are meshed, the rest of their groups is copied on the card, and nothing stays in memory after', steps: [PILLAR, LABEL, 'wait:3000'] },
    ] },
  ],
};
