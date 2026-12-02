// Vehicle windows are see-through: node tools/windows.test.mjs
// Anton (build 416): "В поезде должны быть прозрачные окна". Two causes are checked here, for every vehicle of TOWN_VEH that carries people
// (it has seats; a towed camper or a trailer is a closed box) and a sample of every class of street car (CAR):
//   1. a window is a hole in the body filled with glass: looking into the model from any side (x, z), a run of glass voxels at its skin must
//      end in an empty voxel (the cabin), never in a solid one (the coaches of build 319 had glass laid over a solid wall: dark windows);
//   2. the glass of a model is drawn clear (62_items.js instColors gives the shader MAT_CLEAR, 20_gl.js draws it at a low alpha), not as the
//      tinted, streaked pane of a house window.
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { Model, itemDef } from '../build/dsl.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
for (const f of fs.readdirSync(path.join(ROOT, 'build/items')).sort()) await import(pathToFileURL(path.join(ROOT, 'build/items', f)));
const { BUS, PLANE } = await import('../build/items/96_town.mjs'), { CAR, TOW } = await import('../build/items/71_cars.mjs');
const { TRACTOR_TOOL, TRUCK } = await import('../build/items/96_work.mjs');
const src = fs.readFileSync(path.join(ROOT, 'src/game/74_town.js'), 'utf8'), a = src.indexOf('const TOWN_VEH'), b = src.indexOf('const TOWN_EMO');
const VEH = new Function('CAR', 'BUS', 'PLANE', 'TOW', 'TRACTOR_TOOL', 'TRUCK', src.slice(a, b) + '; return TOWN_VEH;')(CAR, BUS, PLANE, TOW, TRACTOR_TOOL, TRUCK);
{ const t = fs.readFileSync(path.join(ROOT, 'src/game/79_train.js'), 'utf8'); new Function('TOWN_VEH', 'TOWN_EMO', t.slice(t.indexOf('TOWN_VEH.train_loco'), t.indexOf('const TRAIN_LOOK')))(VEH, {}); }
const ALL = Object.keys(VEH).filter(id => VEH[id].seats && VEH[id].seats.length).map(id => [id, null]);
for (const c in CAR.body) for (let n = 0; n < 12; n++) { const mk = CAR.make(CAR.look(c, n)); ALL.push([c + '~' + n, { meta: { size: mk.size, slots: mk.slots }, fn: mk.draw }]); }
let bad = 0, models = 0, glassy = 0;
for (const [id, look] of ALL) {
  const def = look || itemDef(id); if (!def) continue; models++;
  const m = new Model(id, def.meta); def.fn(m); const [W, H, D] = def.meta.size;
  const gs = new Set(def.meta.slots.map((s, i) => s[2] === 'glass' ? i : -1).filter(i => i >= 0)); if (!gs.size) continue; glassy++;
  const at = (x, y, z) => { if (x < 0 || y < 0 || z < 0 || x >= W || y >= H || z >= D) return 0; for (const p of m.parts) { if (!p.g) continue; const v = m.big ? p.g.get(x, y, z) : p.g[(y * D + z) * W + x]; if (v) return v; } return 0; };
  const glass = v => v && gs.has((v - 1) >> 3);
  let blind = 0, seen = 0;
  // look in along a line: skip the air, then a run of glass at the skin must open into air
  const line = (n, f) => { let i = 0; while (i < n && !f(i)) i++; if (i >= n || !glass(f(i))) return; const i0 = i; while (i < n && glass(f(i))) i++; seen += i - i0; if (i < n && f(i)) blind += i - i0; };
  for (let y = 0; y < H; y++) for (let z = 0; z < D; z++) { line(W, i => at(i, y, z)); line(W, i => at(W - 1 - i, y, z)); }
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { line(D, i => at(x, y, i)); line(D, i => at(x, y, D - 1 - i)); }
  // lamp lenses and mirrors are glass on a solid back on purpose: a window is a big pane, so a model fails when more than a tenth of its glass is blind
  if (blind > seen * .1) { bad++; console.log(`✗ ${id}: ${blind} of ${seen} voxels of glass at the skin lie on a solid wall`); }
}
// 2. the shader rule
const items = fs.readFileSync(path.join(ROOT, 'src/game/62_items.js'), 'utf8'), gl = fs.readFileSync(path.join(ROOT, 'src/game/20_gl.js'), 'utf8'), mats = fs.readFileSync(path.join(ROOT, 'src/game/08_mats.js'), 'utf8');
const CLEAR = +(/const MAT_CLEAR = (\d+)/.exec(mats) || [])[1];
assert(CLEAR > 0 && /s\[1\] === MAT\.glass \? MAT_CLEAR/.test(items), 'the glass of a model must reach the shader as MAT_CLEAR (62_items.js instColors)');
const al = /m == (\d+)\) \{ al = ([\d.]+);/g; let r, aC = null, aG = null; while ((r = al.exec(gl))) { if (+r[1] === CLEAR) aC = +r[2]; if (+r[1] === 8) aG = +r[2]; }
assert(aC != null && aC <= .12 && aC < aG, `the clear glass of a model must be drawn nearly invisible (alpha ${aC}, house glass ${aG})`);
assert(!bad, bad + ' vehicles have blind windows');
console.log(`✓ ${glassy} of ${models} vehicle models have glass; every window goes through the body; model glass is clear (alpha ${aC}, a house pane ${aG})`);
