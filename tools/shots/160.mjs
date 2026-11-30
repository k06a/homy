// items of an adjustable size: curtains fitted to any window, sofas by the seat, shelves, tables, rugs, fences; the size buttons of a selected item
import { game, TOWN } from './lib.mjs';
// a stage in the sky: a floor and a wall; ps(id, [w, h, d], dx, dy, dz) puts an item of that size against it, cam(back, up, pitch) sets the view
const SET = `(()=>{ const W = G.Walk, p = W.p, w = W.w; W.night = false; p.fly = true; p.y += 40;
const x = Math.round(p.x), y = Math.round(p.y), z = Math.round(p.z), L = [];
for (let i = -34; i < 34; i++) for (let k = -30; k < 15; k++) w.set(x + i, y - 1, z + k, w.bid('wood', '#c9a26e'));
for (let i = -34; i < 34; i++) for (let j = 0; j < 22; j++) w.set(x + i, y + j, z + 14, w.bid('plain', '#e8e2d5'));
window.ps = (id, sz, dx, dy, dz, r) => { const i = G.dbg.makeInst(G.Lib.sized(G.Lib.get(id), sz), x + dx, y + dy, z + dz, r == null ? 2 : r); w.addInst(i); L.push(i); return i; };
window.clr = () => { G.Build.select(null); for (const i of w.insts) if (i && Math.abs(i.x - x) < 40 && Math.abs(i.z - z) < 34 && i.y >= y) w.removeInst(i); return 1; };
window.cam = (back, up, pitch) => { p.x = x + .5; p.z = z - back; p.y = y + up; p.vy = 0; p.yaw = 0; p.pitch = pitch; return 1; };
return cam(8, 4, .1); })()`.replace(/\n/g, ' ');
const CURT = `clr(); ps('curtains', [16, 24, 3], -21, 9, 13); ps('curtains', [32, 48, 3], -15, 3, 13); ps('curtains', [64, 40, 3], -4, 5, 13).use = 1;
ps('blinds', [48, 16, 2], -2, 16, 13); ps('curtains_long', [24, 72, 4], 15, 1, 13); ps('blinds', [16, 44, 2], 23, 6, 13); cam(13, 9, -.06)`.replace(/\n/g, ' ');
const SOFA = `clr(); ps('sofa_long', [96, 16, 20], -12, 0, 8); ps('sofa_long', [20, 16, 20], -19, 0, -1); ps('sofa_chester', [44, 15, 20], -11, 0, -1); ps('sofa_modern', [72, 14, 20], 3, 0, -1); cam(16, 9, -.38)`.replace(/\n/g, ' ');
const MIX = `clr(); ps('bookshelf', [12, 24, 8], -24, 0, 12); ps('bookshelf', [20, 40, 8], -20, 0, 12); ps('bookshelf', [44, 64, 8], -14, 0, 12); ps('shelf_loft', [56, 49, 8], -1, 0, 12);
ps('wall_shelf', [60, 4, 5], 0, 15, 12); ps('counter', [60, 18, 12], 15, 0, 11); ps('wall_cabinet', [48, 14, 7], 15, 8, 12); ps('tile_panel', [60, 12, 1], 15, 5, 13);
ps('rug_persian', [80, 1, 48], -22, 0, -4, 0); ps('dining_table', [56, 15, 22], -17, 0, -1); ps('rug_runner', [16, 1, 96], 2, 0, -14, 0);
ps('fence', [80, 15, 2], 8, 0, 4); ps('fence_iron', [76, 26, 4], 8, 0, -2); ps('bed_double', [48, 18, 44], 8, 0, -16); ps('ladder', [10, 80, 6], 31, 0, 12); cam(24, 14, -.42)`.replace(/\n/g, ' ');
// the real path: select, press the buttons, look at the panel
const UI = `clr(); (()=>{ let c = ps('curtains', [32, 48, 3], -4, 4, 13); const W = G.Walk; G.Build.select(c); for (const a of ['sz0+', 'sz0+', 'sz0+', 'sz1-', 'sz1-']) W.act(a); return cam(4, 5, .12); })()`;
export default {
  start: [...game(TOWN, 20261129), SET],
  shots: [
    { name: 'size-curtains', title: 'Curtains and blinds of any width and length: tied back, drawn, long, short', steps: [CURT, 'wait:6000'] },
    { name: 'size-buttons', title: 'A selected item that can change its size shows a row per axis: ➖ size in centimetres ➕', steps: [UI, 'wait:6000'] },
    { name: 'size-sofas', title: 'Sofas from one seat to seven: cushions and places to sit follow the length', steps: [SOFA, 'wait:6000'] },
    { name: 'size-furniture', title: 'Bookcases, shelves, kitchen units, tables, rugs, beds, fences and ladders stretched and shrunk', steps: [MIX, 'wait:6000'] },
  ],
};
