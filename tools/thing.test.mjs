// A thing is matter (docs/ARCHITECTURE.md "A thing is matter"): node tools/thing.test.mjs
// Whatever takes or changes the cubes of the world does the same to the cubes of a thing, and what is left of the thing is the thing it
// was. A door was the exception four times over: its leaf was no cell of it at all (only what never moves was), the ray of the pickaxe
// and of the brush went through it, a blast took a thing whole or not at all, and a thing that lost its footing in a blast went down
// whole (the doors of a house that was blown up stood on its rubble). Here, on the front door of the home and on a piece of furniture:
// - the body of a door is its frame and its leaf;
// - the pickaxe meets the door where its body is and takes that cube: the door is still the door, it opens, it is saved and sent with
//   its hole; one step of the history, undo and redo;
// - the brush makes a cube of the door of the block in the hand;
// - a wide pickaxe takes the cubes of a thing that blocks, and the cells it took are free; a part of a thing cut off from what holds
//   it comes down as cubes;
// - a blast takes of a thing the cubes inside its ball, the rest is the thing;
// - a door on a wall the foot of which a blast took comes down as the wall does, as cubes that lie on something: no door stands lower
//   than it stood.
import './chrome.mjs';
import assert from 'node:assert';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const P = { type: 'cottage', floors: 2, beds: 3, baths: 2, size: 1, garage: 1, garden: 2, pool: 0, trees: 2, flowers: 1, terrace: 1, fence: 1, furnish: 1, roof: 'any', style: 'any', site: ['town'], biome: 'meadow', town: 2, pets: 1 };
const browser = await puppeteer.launch({ executablePath: process.env.CHROME || '/opt/pw-browsers/chromium', headless: 'new', protocolTimeout: 0, args: ['--ignore-gpu-blocklist', '--enable-webgl', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'] });
const sleep = ms => new Promise(r => setTimeout(r, ms));
try {
  const page = await browser.newPage(), errs = []; page.on('pageerror', e => { errs.push(e.message); console.log('PAGE ERROR', e.message); });
  await page.setViewport({ width: 852, height: 393, deviceScaleFactor: 1 });
  await page.goto('file://' + (process.env.PAGE || path.join(ROOT, 'index.html')));
  const ev = js => page.evaluate(js), until = async (js, what) => { for (let i = 0; i < 600; i++) { if (await ev(js).catch(() => false)) return; await sleep(500); } throw new Error('timed out: ' + what); };
  await until('typeof G !== "undefined" && G.Lib.done && G.Lib.loaded >= G.Lib.total', 'the library');
  await ev(`localStorage.setItem('hsh.lang', JSON.stringify('en')); Object.assign(G.P, ${JSON.stringify(P)}); G.UIStart.setSeed(20261129); G.Game.play(); 1`); await until('!!G.Walk.w && !!G.Walk.hud', 'the world'); await sleep(8000);
  await until('G.Walk.w.insts.some(i => i && /^door/.test(i.it.id))', 'the things of the home (they come with its walls)');
  let ok = 0; const check = (c, what) => { assert(c, what); ok++; console.log('✓', what); };
  await ev(`(() => { const W = G.Walk, w = W.w, B = G.Boom;
    window.run = s => { for (let i = 0; i < s * 60; i++) W.update(1 / 60); return 1; };
    G.Law.harm = () => false; G.Fix.on = 0; G.Occ.body = () => null; if (!W.p.fly) W.act('fly');
    G.Grass.tick = () => {};   // (the low plants come and go as blocks by themselves, and the ground under them changes its shade: not what is compared here)
    window.body = i => G.Cmd.cells(w, i);   // the cubes of a thing as blocks: x, y, z, id, …
    window.sum = (x0, y0, z0, x1, y1, z1) => { let h = 2166136261, n = 0; for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) { let id = w.get(x, y, z); const o = w.occAt(x, y, z) ? 1 : 0; if (id && w.pm[id] === G.MAT.grass) id = 1;   /* (the lawn changes its shade by itself: mown strips, worn paths) */ if (id || o) { n++; h = Math.imul(h ^ (id * 2 + o + x * 31 + y * 131 + z * 977), 16777619); } } return [n, h >>> 0]; };
    window.insts = () => w.insts.filter(i => i).length;
    // the cells of a box as they are, and what differs from such a picture (the first few: x, y, z, [block, thing] then and now)
    window.snap = (x0, y0, z0, x1, y1, z1) => { const a = []; for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) a.push(w.get(x, y, z), w.occAt(x, y, z) ? 1 : 0); return a; };
    window.differ = (a, x0, y0, z0, x1, y1, z1) => { const o = []; let k = 0, n = 0; for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++, k += 2) { const id = w.get(x, y, z), oc = w.occAt(x, y, z) ? 1 : 0; if ((id !== a[k] && !(w.pm[id] === G.MAT.grass && w.pm[a[k]] === G.MAT.grass)) || oc !== a[k + 1]) { n++; if (o.length < 8) o.push([x, y, z, a[k], a[k + 1], id, oc, JSON.stringify(w.pal[a[k]] || 0), JSON.stringify(w.pal[id] || 0)]); } } return [n, o]; };
    // the front door: the door across the x axis with the yard before it (the least of anything in the 22 cells before it: the doors
    // between rooms have rooms there. Up to build 716 it was the door nearest to the gate, which in a wide home is one between rooms)
    const full = i => { let n = 0; for (let y = i.y + 1; y < i.y + 30; y++) for (let z = i.z - 24; z < i.z - 1; z++) for (let x = i.x - 10; x < i.x + i.d[0] + 10; x++) if (w.get(x, y, z) || w.occAt(x, y, z)) n++; return n; };
    window.D = w.insts.filter(i => i && /^door/.test(i.it.id) && !i.r && !i.h).map(i => [full(i), i]).sort((a, b) => a[0] - b[0])[0][1];
    window.at = (T, y) => w.insts.find(i => i && i.id === T.id && i.x === T.x && i.z === T.z && (y == null ? i.y === T.y : i.y < T.y)) || null;   // the thing that stands at the place of T now (y: lower than it)
    window.has = (b, x, y, z) => { for (let q = 0; q < b.length; q += 4) if (b[q] === x && b[q + 1] === y && b[q + 2] === z) return b[q + 3]; return 0; };
    window.settle = async () => { for (let k = 0; k < 240 && B.list.length + B.jobs.length; k++) { run(.25); await new Promise(r => setTimeout(r, 4)); } for (let k = 0; k < 80; k++) { run(.5); await new Promise(r => setTimeout(r, 120)); if (!(G.Crash.jobs.size + (G.Crash.bat ? 1 : 0) + G.Crash.list.filter(p => p.cmd).length + B.q.length + B.aft.length + G.Crash.wait.size)) break; } return 1; };
    return 1; })()`);
  const D = await ev('[D.it.id, D.x, D.y, D.z, D.d[0], D.d[1], D.d[2], D.it.meta.walk ? 1 : 0]'); console.log('the front door', JSON.stringify(D));
  const [, dx, dy, dz, dw, dh] = D;
  // the land round the door, with its workers
  await ev(`(async () => { const w = G.Walk.w, p = G.Walk.p; Object.assign(p, { x: ${dx} + ${dw} / 2, y: ${dy} - 1, z: ${dz} - 6.5, vy: 0, yaw: 0, pitch: 0 }); const t = performance.now(); do { w.update(p.x, p.y, p.z, 200, w.fx, w.fz); await new Promise(r => setTimeout(r, 4)); } while (!w._idle && performance.now() - t < 20000); return 1; })()`);
  await ev('run(1)'); await sleep(1500);

  // 1. the body of a door
  const nb = await ev('body(D).length / 4'); console.log('cubes of the door', nb, 'of a box of', dw * dh);
  check(nb >= dw * dh * .8, 'the body of a door is its frame and its leaf: ' + nb + ' cubes of ' + dw * dh);

  // 2. the pickaxe on the door (the eye is in front of the leaf, 6 cells away, and looks straight at it)
  const box = [dx - 2, dy - 2, dz - 2, dx + dw + 1, dy + dh + 1, dz + 2], S0 = await ev(`sum(${box})`), n0 = await ev('insts()'), h0 = await ev('G.Hist.at');
  const look = `(() => { const h = G.Walk.pick(innerWidth / 2, innerHeight / 2, false); window.HIT = h; return h ? [h.thing && at(D) === h.thing ? 1 : 0, h.x, h.y, h.z, h.id | 0, Math.round(h.t * 10) / 10] : null; })()`;
  await until('Math.hypot(G.Walk.cam.eye[0] - G.Walk.p.x, G.Walk.cam.eye[2] - G.Walk.p.z) < 1', 'a drawn frame: the eye of the camera is where the player was put');
  const hit = await ev(`G.Build.mode = 'del'; G.Build.dig = 1; ${look}`); console.log('the pickaxe looks at', JSON.stringify(hit));
  check(hit && hit[0] === 1, 'the ray of the pickaxe meets the door, not what is behind it');
  check(hit[1] >= dx && hit[1] < dx + dw && hit[2] >= dy && hit[2] < dy + dh && hit[3] === dz, 'at a cube of its body: ' + hit.slice(1, 4));
  await ev('G.Build.tap(HIT); 1'); await ev('run(1)');
  const a1 = await ev(`(() => { const d = at(D), b = d ? body(d) : []; window.D1 = d; return [d && d !== D ? 1 : 0, b.length / 4, has(b, ${hit.slice(1, 4)}), G.Walk.w.get(${hit.slice(1, 4)}), G.Hist.at, G.Hist.list[G.Hist.at - 1].e, d ? d.open : 0, d && d.it.model.parts.some(p => p.a && p.a.t === 'open' && p.no + p.nt > 0) ? 1 : 0, JSON.stringify(sum(${box})), insts()]; })()`);
  console.log('after the pickaxe [the door there, its cubes, the cube hit in it, a block there, steps, step, open, a leaf that turns, the blocks round it, things]', JSON.stringify(a1));
  check(a1[0] === 1 && a1[1] === nb - 1 && a1[2] === 0 && a1[3] === 0, 'the pickaxe took that cube of the door and nothing else: ' + a1[1] + ' of ' + nb + ' left');
  check(a1[8] === JSON.stringify(S0) && a1[9] === n0, 'the door is still a thing at its place: no block of the world came or went');
  check(a1[4] === h0 + 1 && a1[5] === '⛏️', 'as one step of the pickaxe');
  check(a1[6] > .9 && a1[7] === 1, 'the door with a hole in it opens as before (open ' + (+a1[6]).toFixed(2) + ')');
  { const h = await ev(look); check(!h || h[0] === 0 || h[1] !== hit[1] || h[2] !== hit[2], 'the ray goes through the hole now'); }
  { const r = await ev(`(() => { const r = JSON.parse(JSON.stringify(G.dbg.instRow(D1))), q = G.dbg.rowInst(G.Lib.byId[r[0]], r); return [q.it === D1.it ? 1 : 0, body(q).length / 4, r.length, JSON.stringify(r[10])]; })()`); console.log('the row of the save and of the network', JSON.stringify(r));
    check(r[0] === 1 && r[1] === nb - 1, 'the door is saved and sent with its hole: the row gives the same thing back'); }
  await ev('G.Build.undoLast(); 1'); await ev('run(.5)');
  check(await ev('at(D) === D ? 1 : 0') === 1 && await ev('body(at(D)).length / 4') === nb && await ev('insts()') === n0, 'undo: the door is whole again');
  await ev('G.Hist.redo(G.Walk.w); 1'); await ev('run(.5)');
  check(await ev('at(D) === D1 ? 1 : 0') === 1, 'redo: the door with the hole');
  await ev('G.Hist.undo(G.Walk.w); 1'); await ev('run(.5)');
  check(await ev('at(D) === D ? 1 : 0') === 1 && JSON.stringify(await ev(`sum(${box})`)) === JSON.stringify(S0), 'and undone again: the world as it was');

  // 3. the brush on the door: the cube is made of the block in the hand, and the door is the door
  { const r = await ev(`(() => { const B = G.Build, w = G.Walk.w, b0 = B.blk; B.blk = { m: G.MAT.metal, c: '#ff2a6d' }; B.mode = 'paint'; B.fill = false; const h = G.Walk.pick(innerWidth / 2, innerHeight / 2, false), n0 = D.slots.length;
      try { B.tap(h); } finally { B.blk = b0; B.mode = 'look'; } const d = at(D), b = body(d);
      return [h && h.thing === D ? 1 : 0, d !== D ? 1 : 0, b.length / 4, has(b, h.x, h.y, h.z) === w.bid(G.MAT.metal, '#ff2a6d') ? 1 : 0, d.slots.length - n0, JSON.stringify(d.slots[d.slots.length - 1]), G.Hist.list[G.Hist.at - 1].e, w.get(h.x, h.y, h.z)]; })()`);
    console.log('after the brush [met the door, another instance, its cubes, the cube is of the block in the hand, colour slots more, the last slot, step, a block there]', JSON.stringify(r));
    check(r[0] === 1 && r[1] === 1 && r[2] === nb && r[3] === 1 && r[7] === 0, 'the brush made that cube of the door of the block in the hand: ' + r[5]);
    check(r[6] === '🎨', 'as one step of the brush');
    await ev('G.Build.undoLast(); 1'); await ev('run(.5)'); check(await ev('at(D) === D ? 1 : 0') === 1, 'undo: the door in its own colours'); }

  // 4. a wide pickaxe on a thing that blocks: the nearest piece of furniture of some size, hit from above
  const F = await ev(`(() => { const w = G.Walk.w, p = G.Walk.p; window.F = w.insts.filter(i => i && !i.it.meta.walk && !i.h && !i.it.model.anim && body(i).length >= 48 * 4 && body(i).length <= 2000 * 4).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0]; const B1 = body(F);
    let k = 0; for (let q = 0; q < B1.length; q += 4) if (B1[q + 1] > B1[k + 1]) k = q;   // one of its top cubes
    const x = B1[k], y = B1[k + 1], z = B1[k + 2]; window.HF = { x, y, z, nx: 0, ny: 1, nz: 0, t: 1, id: 0, inst: w.insts.indexOf(F) + 1 };
    return [F.it.id, F.x, F.y, F.z, B1.length / 4, x, y, z, w.occAt(x, y, z) === HF.inst ? 1 : 0]; })()`);
  console.log('a thing that blocks', JSON.stringify(F));
  check(F[8] === 1, 'the cell on top of it is its own');
  const fb = [F[1] - 2, F[2] - 2, F[3] - 2, F[1] + 40, F[2] + 40, F[3] + 40], S1 = await ev(`sum(${fb})`), h1 = await ev('G.Hist.at');
  await ev(`(() => { const B = G.Build; B.mode = 'del'; B.dig = 2; B.tap(HF); B.mode = 'look'; B.dig = 1; return 1; })()`); await ev('run(.5)');
  { const a = await ev(`(() => { const w = G.Walk.w, f = at(F), b = f ? body(f) : []; return [f && f !== F ? 1 : 0, b.length / 4, has(b, ${F[5]}, ${F[6]}, ${F[7]}), w.occAt(${F[5]}, ${F[6]}, ${F[7]}), G.Hist.at, f ? w.occAt(b[0], b[1], b[2]) === w.insts.indexOf(f) + 1 ? 1 : 0 : 0]; })()`);
    console.log('after the pickaxe of two [the thing there, its cubes, the cube hit, who holds that cell, steps, its other cells are its own]', JSON.stringify(a));
    check(a[0] === 1 && a[1] < F[4] && a[1] >= F[4] - 8 && a[2] === 0 && a[4] === h1 + 1, 'the pickaxe took the cubes in its box, the thing is there with the rest: ' + a[1] + ' of ' + F[4]);
    check(a[3] === 0 && a[5] === 1, 'the cells it took are free, the others still block'); }
  await ev('G.Build.undoLast(); 1'); await ev('run(.5)');
  check(await ev('at(F) === F ? 1 : 0') === 1 && JSON.stringify(await ev(`sum(${fb})`)) === JSON.stringify(S1), 'undo: the thing is whole, the world as it was');

  // 1b. a model whose maker names no body has its mask as its body: a ship is baked apart from the catalog (in a worker, or here) and
  // sends the fields of its model back by a list of their names, which had no body in it: the page threw at every ship it met
  { const r = await ev(`(() => { try { const S = G.Ships, k = G.SHIP.K.slice().sort((a, b) => a.L - b.L)[0].id, it = { id: 'ship', key: k + '~0', vn: 0 };
      S.fill(it, S.bake(k, 0)); const m = it.model; return [k, m.body === m.mask ? 1 : 0, m.mask.length, m.bytes > 0 ? 1 : 0]; } catch (e) { return String(e && e.stack || e).slice(0, 300); } })()`);
    console.log('a ship made here [kind, its body is its mask, cells, bytes counted]', JSON.stringify(r));
    check(Array.isArray(r) && r[1] === 1 && r[3] === 1, 'a model made without a body of its own (a ship) has its mask as its body: ' + (Array.isArray(r) ? r[0] : r)); }

  // 4b. a part of a thing cut off from what holds it comes down: a tall solid piece of furniture is put in the yard, free of any wall, and
  // the pickaxe takes a whole layer out of it, two cubes over the ground. The two layers under the cut stand, the ones over it lie as blocks
  { const r = await ev(`(() => { const w = G.Walk.w, B = G.Build;
      const it = G.Lib.items.filter(i => i.top !== 'town' && !i.meta.walk && !i.meta.animal && i.meta.size[1] >= 28 && i.meta.size[1] <= 48 && i.meta.size[0] <= 24 && i.meta.size[2] <= 16).find(i => { const m = i.model; return m && !m.anim && m.body.every(v => v); });
      if (!it) return 'no tall solid item in the library'; const m = it.model; let pl = null;
      for (let z = ${dz} - 12; z > ${dz} - 34 && !pl; z--) for (let x = ${dx} - 14; x < ${dx} + 20 && !pl; x++) { let g = ${dy} + 2; while (g > 1 && !w.get(x, g, z)) g--; let ok = true;
        for (let k = -1; k <= m.cd && ok; k++) for (let i = -1; i <= m.cw && ok; i++) { if (!w.solid(x + i, g, z + k)) ok = false; for (let j = 1; j <= m.ch + 1 && ok; j++) if (w.get(x + i, g + j, z + k) || w.occAt(x + i, g + j, z + k)) ok = false; }
        if (ok) pl = [x, g + 1, z]; }
      if (!pl) return 'no free flat ground in the yard'; window.TI = it; window.PL = pl; window.U = G.dbg.makeInst(it, pl[0], pl[1], pl[2], 0); w.addInst(U); const h = G.Hist.at;
      B.mode = 'del'; const n = B.setBlocks([], [pl[0], pl[1] + 2, pl[2], pl[0] + m.cw - 1, pl[1] + 2, pl[2] + m.cd - 1]); B.mode = 'look';
      const u = at(U), b = u ? body(u) : [], c = G.Hist.list[G.Hist.at - 1]; let top = 0, lie = 0, hang = 0; for (let q = 1; q < b.length; q += 4) if (b[q] > top) top = b[q];
      for (let i = 0; i < c.rec.length; i++) if (c.rec.to(i) && w.get(c.rec.x(i), c.rec.y(i), c.rec.z(i)) === c.rec.to(i)) { lie++; if (G.Crash.loose(w, c.rec.x(i), c.rec.y(i), c.rec.z(i))) hang++; }
      const out = [it.id, m.cw, m.ch, m.cd, n, b.length / 4, top - pl[1], lie, hang, G.Hist.at - h];
      B.undoLast(); out.push(at(U) === U ? 1 : 0, body(U).length / 4); w.removeInst(U); return out; })()`);
    console.log('a tall thing cut through [item, its box, cubes the pickaxe took, cubes left, its top over the ground, blocks laid, of them over air, steps, undone: itself, its cubes]', JSON.stringify(r));
    assert(Array.isArray(r), r);
    check(r[4] === r[1] * r[3] && r[5] === r[1] * r[3] * 2 && r[6] === 1, 'the layers under the cut are the thing: ' + r[5] + ' cubes, two high');
    check(r[7] === r[1] * r[3] * (r[2] - 3) && r[8] === 0 && r[9] === 1, 'the part over the cut came down as cubes that lie on something, in the same step: ' + r[7]);
    check(r[10] === 1 && r[11] === r[1] * r[2] * r[3], 'undo: the thing is whole'); }

  // 4c. a thing that stands on end at a wall (h 2) is matter as well: what blocks is the box around it, its body is every cube of the
  // model, each once, inside that box, whichever way it is turned; the pickaxe takes cubes of it, one step, and the undo gives it back
  { const r = await ev(`(() => { const w = G.Walk.w, B = G.Build, it = TI, m = it.model, n0 = m.body.reduce((a, v) => a + (v ? 1 : 0), 0), out = [];
      for (let r = 0; r < 4; r++) { const u = G.dbg.makeInst(it, PL[0], PL[1], PL[2], r, null, 0, 2), Q = new Set(); let n = 0, ins = 1, box = 0;
        G.dbg.maskCells(it, r, (x, y, z, v, q) => { n++; Q.add(q); if (!(x >= 0 && y >= 0 && z >= 0 && x < u.d[0] && y < u.d[1] && z < u.d[2])) ins = 0; }, 2, 1);
        G.dbg.maskCells(it, r, () => box++, 2);
        out.push(n === n0 && Q.size === n0 && ins && box === u.d[0] * u.d[1] * u.d[2] ? 1 : 0); }
      const U = G.dbg.makeInst(it, PL[0], PL[1], PL[2], 0, null, 0, 2); w.addInst(U); const h = G.Hist.at;
      B.mode = 'del'; const n = B.setBlocks([], [PL[0], PL[1] + 1, PL[2], PL[0], PL[1] + 1, PL[2] + U.d[2] - 1]); B.mode = 'look';
      const u = w.insts.find(i => i && i !== U && i.it.base === (it.base || it) && i.x === U.x && i.y === U.y && i.z === U.z);
      out.push(n, u ? u.h : -1, u ? body(u).length / 4 : 0, n0, G.Hist.at - h, w.insts.includes(U) ? 1 : 0); B.undoLast(); out.push(w.insts.includes(U) ? 1 : 0, body(U).length / 4); w.removeInst(U); return out; })()`);
    console.log('a thing on end [its body is its cubes in its box for r 0..3, cubes the pickaxe took, what is left: on end, cubes; cubes of the whole, steps, the old one there; undone: there, cubes]', JSON.stringify(r));
    check(r[0] && r[1] && r[2] && r[3], 'on end: the body is every cube of the model once, inside the box that blocks, whichever way it is turned');
    check(r[4] > 0 && r[6] < r[7] && (r[5] === 2 || r[6] === 0) && r[8] === 1 && r[9] === 0, 'on end: the pickaxe took ' + r[4] + ' cubes, what is left stands on end, one step');
    check(r[10] === 1 && r[11] === r[7], 'on end, undo: the thing is whole'); }

  // 5. a blast beside the door: a charge of reach 8 on the ground 6 cells to the left of the door, one cell in front of the wall. The near
  // post and the near half of the leaf are in its ball, the far post is 11 cells away, out of it (the ball ends at 1.16 of its reach)
  const R = await ev('G.BOOM.R(3)'), bx = dx - 6, bz = dz - 1, far = [dx + dw - 1, dy, dz];
  const fd = Math.hypot(far[0] - bx, far[2] - bz); console.log('reach', R, 'the far post is', fd.toFixed(1), 'cells from the charge');
  assert(fd > R * 1.16 + .5 && Math.hypot(dx - bx, dz - bz) < R * .84, 'the door is half in the ball');
  const wide = [bx - 2 * R - 4, dy - 2 * R, bz - 2 * R - 4, bx + 2 * R + 4, dy + 4 * R, bz + 2 * R + 4], S2 = await ev(`sum(${wide})`), h2 = await ev('G.Hist.at');
  await ev(`window.B2 = body(D); window.SN = snap(${wide}); G.Boom.add(${bx}, ${dy}, ${bz}, 3, .25, true); 1`); await ev('run(1)'); await ev('settle()');
  { const a = await ev(`(() => { const w = G.Walk.w, d = at(D), b = d ? body(d) : []; let inb = 0, left = 0, blk = 0; for (let q = 0; q < B2.length; q += 4) { const r = Math.hypot(B2[q] - ${bx}, B2[q + 1] - ${dy}, B2[q + 2] - ${bz}); if (r < ${R} * .8) { inb++; if (has(b, B2[q], B2[q + 1], B2[q + 2])) left++; } }
      return [d ? d === D ? 2 : 1 : 0, b.length / 4, has(b, ${far}) ? 1 : 0, inb, left, G.Hist.list.slice(0, G.Hist.at).some(c => c.e === '🧨') ? 1 : 0, at(D, 1) ? 1 : 0]; })()`);
    console.log('after the blast [the door there (2: untouched), its cubes, the foot of the far post, cubes deep in the ball, of them still its, a blast in the history, a door lower down]', JSON.stringify(a));
    check(a[5] === 1 && a[3] > 0 && a[4] === 0, 'the ball took the cubes of the door inside it: ' + a[3]);
    check(a[0] === 1 && a[2] === 1 && a[1] < nb && a[6] === 0, 'what is left is the door, on its far post: ' + a[1] + ' cubes of ' + nb); }
  await ev(`(() => { const H = G.Hist; while (H.at > ${h2}) G.Build.undoLast(); return 1; })()`); await ev('run(.5)');
  { const r = await ev(`[at(D) === D ? 1 : 0, JSON.stringify(sum(${wide})), insts(), G.Hist.at, G.Hist.list.slice(${h2}).map(c => c.e + ' ' + c.n).join(' | ')]`); console.log('after the undo [the door, the world, things, steps, what was undone]', JSON.stringify(r), 'before', JSON.stringify(S2), n0); if (r[1] !== JSON.stringify(S2)) console.log('cells that differ', JSON.stringify(await ev(`differ(SN, ${wide})`)));
    check(r[0] === 1 && r[1] === JSON.stringify(S2) && r[2] === n0, 'undo: the door, the wall and the ground are back'); }

  // 6. a blast that takes the footing of a door and no cube of it. A wall twelve cells high is built in the yard, a door like the front
  // door is put on top of it, and a charge of reach 8 goes off at the foot of the wall: the door is a reach and a half away, out of the
  // ball, the lower part of the wall is torn out and what is left of it comes down (gravity). The door went down whole and stood on the
  // rubble; now it comes down as the wall does
  const wz = dz - 14, top = dy + 12, yard = [dx - 2 * R - 4, dy - 2 * R, wz - 2 * R - 4, dx + dw + 2 * R + 4, top + dh + 4, wz + 2 * R + 4];
  const T = await ev(`(() => { const w = G.Walk.w, B = G.Build, cells = [], id = w.bid(G.MAT.stone, '#8a8f98');
    for (let x = ${dx}; x < ${dx + dw}; x++) { let g = ${dy} + 2; while (g > 1 && !w.get(x, g, ${wz})) g--; for (let y = g + 1; y < ${top}; y++) if (!w.occAt(x, y, ${wz})) cells.push([x, y, ${wz}, id]); }   // from the ground up: a wall that floats loses no support
    B.mode = 'add'; B.setBlocks(cells); B.mode = 'look';
    window.T = G.dbg.makeInst(D.it, ${dx}, ${top}, ${wz}, 0, D.slots, 0, 0); w.addInst(T); window.B3 = body(T);
    return [cells.length, G.Boom.hold(w, T).b, G.Boom.near(T, ${dx} + ${dw} / 2 + .5, ${dy} + .5, ${wz} - .5) / ${R}]; })()`);
  console.log('the wall and the door on it [blocks of the wall, cells of the door that rest on it, how far the door is from the charge, in reaches]', JSON.stringify(T));
  assert(T[0] >= dw * 10 && T[1] >= 2 && T[2] > 1.2, 'the door stands on the wall, out of the ball');
  await ev('run(.5)'); await ev(`window.SY = snap(${yard}); 1`); const S3 = await ev(`sum(${yard})`), h3 = await ev('G.Hist.at'), n3 = await ev('insts()');
  await ev(`G.Boom.add(${dx} + (${dw} >> 1), ${dy}, ${wz} - 1, 3, .25, true); 1`); await ev('run(1)'); await ev('settle()');
  { const a = await ev(`(() => { const w = G.Walk.w, c = G.Hist.list.slice(0, G.Hist.at).reverse().find(c => c.e === '🧨'), ids = new Set(); for (let q = 3; q < B3.length; q += 4) ids.add(B3[q]);
      let lie = 0, hang = 0, low = 0; const R = c.rec, seen = new Set();
      for (let i = 0; i < R.length; i++) { const id = R.to(i), x = R.x(i), y = R.y(i), z = R.z(i); if (!ids.has(id) || w.get(x, y, z) !== id || seen.has(x + ',' + y + ',' + z)) continue; seen.add(x + ',' + y + ',' + z); lie++; if (G.Crash.loose(w, x, y, z)) hang++; if (y < ${top}) low++; }
      let wall = 0; for (let x = ${dx}; x < ${dx + dw}; x++) if (w.get(x, ${top} - 1, ${wz})) wall++;
      return [at(T) ? 1 : 0, at(T, 1) ? 1 : 0, lie, hang, low, B3.length / 4, wall, at(T, 1) ? at(T, 1).y : 0]; })()`);
    console.log('after the blast at the foot of the wall [the door at its place, a door lower down, blocks of its colours laid by the blast, of them over air, lower than the door stood, its cubes, the top row of the wall left, where the lower door stands]', JSON.stringify(a));
    check(a[6] === 0, 'the wall under the door came down');
    check(a[0] === 0 && a[1] === 0, 'no door stands on the rubble: a thing that lost its footing does not go down whole');
    check(a[2] >= a[5] * .5 && a[3] === 0 && a[4] === a[2], 'it came down as cubes, and each lies on something: ' + a[2] + ' of ' + a[5]); }
  await ev(`(() => { const H = G.Hist; while (H.at > ${h3}) G.Build.undoLast(); return 1; })()`); await ev('run(.5)');
  { const r = await ev(`[at(T) === T ? 1 : 0, JSON.stringify(sum(${yard})), insts(), G.Hist.at, JSON.stringify(differ(SY, ${yard}))]`); console.log('after the undo [the door, the world, things, steps, cells that differ]', JSON.stringify(r), 'before', JSON.stringify(S3), n3, h3);
    check(r[0] === 1 && r[1] === JSON.stringify(S3) && r[2] === n3, 'undo: the wall stands again with the door on it'); }
  assert.deepEqual(errs, [], 'no errors on the page');
  console.log(`✅ ${ok} checks passed`);
} finally { await browser.close(); }
