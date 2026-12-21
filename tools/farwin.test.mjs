// A far level of a building carries its windows as long as a window is larger than the cube of the level
// (docs/ARCHITECTURE.md "One law of sight", a stand-in owes the look of what it stands for): node tools/farwin.test.mjs
// The first far levels (cubes of 0.4 and 0.8 m) stood a building as bare boxes in the colour of its wall: at the limit of the exact
// voxels every window and every lit room of a house went out at once. Settle.lodWin reads the windows from the very function that
// writes the exact wall (Arch.wall, Settle.wallId), so there is no second rule of where a window is.
//  1. on the 0.4 m level every window of the exact wall at least a cube wide has a pane over it, and a pane covers glass (or a bar
//     between two lights of one window), never a pier; the panes lie one cell in front of the wall, at the height of the window;
//  2. a lit window is a lit pane; an unlit one is glass;
//  3. on the 0.8 m level windows apart by less than a cube are one pane, and nothing smaller than half a cube is shown;
//  4. a wall all of glass (a slab of glass already) gets only its lit windows; a blind side and an arcade get nothing;
//  5. a volume cut by the edge of a tile gives each tile its part and nothing outside it;
//  6. the far tile asks for it on the levels of meshes only (not for the fields of the ray horizon, not for the coarse levels).
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { VM_FAST } from './vmfast.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), SRC = path.join(ROOT, 'src/game');
const src = f => fs.readFileSync(path.join(SRC, f), 'utf8');
const bad = [], ok = (c, s) => { if (!c) bad.push(s); };
const settle = src('34_settle.js'), terr = src('31_terrain.js');
const cut = (s, a, b) => { const i = s.indexOf(a), j = s.indexOf(b, i); if (i < 0 || j < 0) throw new Error('not found: ' + a); return s.slice(i, j + b.length); };
const ctx = vm.createContext({ console });
vm.runInContext(VM_FAST + `${cut(terr, 'function hash2(x, z, s) {', '\n}')}
${src('36_arch.js')}
const Settle = {
${cut(settle, '  wallId(v, side, u, len, yy) {', '\n  },')}
${cut(settle, '  lodWin(v, gy, X0, Z0, size, step, box, qb, I) {', '\n  },')}
};
globalThis.X = { Settle, Arch };`, ctx);
const { Settle, Arch } = ctx.X;
const WL = 1, W2 = 2, GL = 3, LIT = 4, LG = 9, I = { lodGlass: LG };
const vol = o => Object.assign({ x0: 100, z0: 200, x1: 141, z1: 229, y0: 0, h: 54, fh: 18, wl: WL, w2: W2, gl: GL, lit: LIT, door: 0, dw: 2, dh: 10, wp: 7, ww: 4, ws: 5, wh: 7, acc: 0, seed: 77, pw: 0 }, o);
const GY = 60, wall = (v, side, u, len, yy) => v.F ? Arch.wall(v, v.F, side, u, len, yy) : Settle.wallId(v, side, u, len, yy);
const panes = (v, step, X0 = 0, Z0 = 0, size = 1024) => { const out = []; Settle.lodWin(v, GY, X0, Z0, size, step, (qb, x0, y0, z0, x1, y1, z1, id) => out.push({ x0: x0 + X0, y0, z0: z0 + Z0, x1: x1 + X0, y1, z1: z1 + Z0, id }), [], I); return out; };
// the cells of the row of cells in front of a wall that a pane covers at height y: side, u
const SIDES = v => [[0, v.x1 - v.x0 + 1, u => [v.x0 + u, v.z0 - 1]], [1, v.z1 - v.z0 + 1, u => [v.x1 + 1, v.z0 + u]], [2, v.x1 - v.x0 + 1, u => [v.x0 + u, v.z1 + 1]], [3, v.z1 - v.z0 + 1, u => [v.x0 - 1, v.z0 + u]]];
const over = (P, x, y, z) => P.find(p => x >= p.x0 && x < p.x1 && z >= p.z0 && z < p.z1 && y >= p.y0 && y < p.y1);
const check = (name, v, step) => {
  const P = panes(v, step); let wins = 0, miss = 0, pier = 0, lit = 0, litOk = 0;
  for (const p of P) ok((p.x1 - p.x0 === 1 || p.z1 - p.z0 === 1) && p.y1 > p.y0, `${name}: a pane is one cell thick`);
  for (const [side, len, at] of SIDES(v)) for (let f = 0; f < v.h / v.fh; f++) {
    // the rows of this storey that hold glass, and its runs in the widest of them
    let row = -1, best = 0; for (let fy = 0; fy < v.fh; fy++) { let n = 0; for (let u = 0; u < len; u++) { const id = wall(v, side, u, len, f * v.fh + fy); if (id === GL || id === LIT) n++; } if (n > best) { best = n; row = fy; } }
    if (row < 0) { for (let u = 0; u < len; u++) { const [x, z] = at(u); ok(!over(P, x, GY + v.y0 + f * v.fh + (v.fh >> 1), z), `${name}: no pane on a storey without glass (side ${side})`); } continue; }
    const yy = f * v.fh + row, g = u => { const id = wall(v, side, u, len, yy); return id === GL || id === LIT; };
    for (let u = 0; u < len; u++) {
      const [x, z] = at(u), p = over(P, x, GY + v.y0 + yy, z);
      if (g(u)) { let a = u; while (a > 0 && g(a - 1)) a--; let b = u; while (b < len - 1 && g(b + 1)) b++; if (u === a) { wins++; if (b - a + 1 >= step && !over(P, x, GY + v.y0 + yy, z)) miss++; }
        if (wall(v, side, u, len, yy) === LIT && u === a) { lit++; if (p && p.id === LIT) litOk++; } }
      else if (p) { let l = u; while (l > 0 && !g(l - 1)) l--; let r = u; while (r < len - 1 && !g(r + 1)) r++; if (l === 0 || r === len - 1 || r - l + 1 >= Math.max(step, 2)) pier++; }
    }
  }
  return { n: P.length, wins, miss, pier, lit, litOk, P };
};

// ---- 1, 2. the 0.4 m level: a plain house, and facades of the architect's grammar ----
const plain = vol({});
{ const r = check('plain', plain, 2);
  ok(r.n > 20 && r.wins > 20, `a house with windows has panes on the 0.4 m level: ${r.n} panes for ${r.wins} windows`);
  ok(r.miss === 0, `every window a cube wide has its pane: ${r.miss} of ${r.wins} without`);
  ok(r.pier === 0, `no pane lies over a pier: ${r.pier}`);
  ok(r.lit > 0 && r.litOk === r.lit, `a lit window is a lit pane: ${r.litOk} of ${r.lit}`);
  ok(r.P.every(p => p.id === LIT || p.id === LG), 'a pane is lit or glass');
  ok(r.P.every(p => (p.y0 - GY) % 18 === 5 && p.y1 - p.y0 === 7), 'a pane stands at the sill and is as high as the window'); }
for (const [name, F] of [['bars', { wp: 7, ww: 3, ws: 5, wh: 8, mu: 1, fr: 2, bd: 1 }], ['panes', { wp: 9, ww: 5, ws: 4, wh: 9, mu: 4, cn: 2, qn: 2 }], ['frame', { wp: 8, ww: 4, ws: 5, wh: 7, tb: 1, sh: 1 }], ['top', { wp: 7, ww: 3, ws: 5, wh: 8, ts: 6, th: 5, gs: 3, gh: 10, at: 2 }]]) {
  const v = vol({ F, nf: 3, rid: 7, ac: 8 }), r = check(name, v, 2);
  ok(r.n > 10 && r.miss === 0 && r.pier === 0, `facade "${name}": ${r.n} panes, ${r.miss} windows of ${r.wins} without a pane, ${r.pier} panes over piers`);
}

// ---- 3. the 0.8 m level ----
{ const a = panes(plain, 2), b = panes(plain, 4);
  ok(b.length > 0 && b.length < a.length / 2, `on the 0.8 m level the windows of a storey with piers under a cube wide are one pane: ${b.length} panes for ${a.length}`);
  const thin = vol({ wp: 9, ww: 1, ws: 5, wh: 7 }); ok(panes(thin, 4).length === 0 && panes(thin, 2).length > 0, 'a window under half a cube wide is not shown on that level, and is on the finer one');
  const low = vol({ wh: 1 }); ok(panes(low, 4).length === 0, 'nor a window under half a cube high'); }

// ---- 4. a wall of glass, a blind side, an arcade, a volume with no glass ----
{ const g = vol({ acc: 3, band: 1 }), P = panes(g, 2);
  let lit = 0; for (const [side, len] of SIDES(g)) for (let f = 0; f < 3; f++) { let was = 0; for (let u = 0; u < len; u++) { const l = Settle.wallId(g, side, u, len, f * 18 + 1) === LIT; if (l && !was) lit++; was = l; } }
  ok(lit > 0 && P.length === lit && P.every(p => p.id === LIT), `a wall all of glass gets its lit windows and nothing else: ${P.length} panes for ${lit} lit windows`);
  const b = vol({ F: { wp: 7, ww: 3, ws: 5, wh: 8 }, nf: 3, pw: 0b0101 }), Pb = panes(b, 2);
  ok(Pb.length > 0 && Pb.every(p => p.x1 - p.x0 === 1), 'a blind side (a party wall) has no panes, the open sides have');
  ok(panes(vol({ F: { pr: 1, ap: 8 } }), 2).length === 0 && panes(vol({ gl: 0 }), 2).length === 0 && panes(vol({ lo: 1 }), 2).length === 0, 'an arcade, a volume without glass and a low annex get none'); }

// ---- 5. the edge of a tile ----
{ const all = panes(plain, 2), cell = p => (p.x1 - p.x0) * (p.y1 - p.y0) * (p.z1 - p.z0), sum = L => L.reduce((s, p) => s + cell(p), 0);
  const clip = (L, X0, Z0, S) => L.map(p => ({ ...p, x0: Math.max(p.x0, X0), z0: Math.max(p.z0, Z0), x1: Math.min(p.x1, X0 + S), z1: Math.min(p.z1, Z0 + S) })).filter(p => p.x1 > p.x0 && p.z1 > p.z0);
  let total = 0; for (const [X0, Z0] of [[64, 192], [128, 192], [64, 128], [128, 128], [64, 256], [128, 256]]) { const part = clip(panes(plain, 2, X0, Z0, 64), X0, Z0, 64); total += sum(part); }
  ok(total === sum(all), `the tiles a building lies in hold all its panes between them, each cell once: ${total} of ${sum(all)}`);
  ok(panes(plain, 2, 1024, 1024, 64).length === 0, 'a tile far from the building is given nothing'); }

// ---- 6. who asks ----
ok(/Settle\.lodBox\(this, X0, Z0, size, huge \? 2 : big \? 1 : 0, box, _lq, fld \? 0 : step\)/.test(src('32_land_lod.js')), 'the far tile hands its step to the settlement (none for a field of the ray horizon)');
ok(/if \(!big && step\) this\.lodWin\(v, gy, X0, Z0, size, step, box, qb, I\)/.test(settle), 'the windows are asked for on the first levels only, for every volume of a building');
ok(/Arch\.wall\(v, F, side, u, len, yy\) : this\.wallId\(v, side, u, len, yy\)/.test(cut(settle, '  lodWin(v, gy, X0, Z0, size, step, box, qb, I) {', '\n  },')), 'the windows of the far level are read from the function that writes the exact wall');

if (bad.length) { console.error('farwin.test: ' + bad.length + ' failed\n  ' + [...new Set(bad)].slice(0, 30).join('\n  ')); process.exit(1); }
console.log('farwin.test: ok');
