// Who lives in the endless caves (src/game/72_cavern.js), without a browser: node tools/cavern.test.mjs
// Rules (docs/ARCHITECTURE.md, "The caves have no end"):
//  1. the dwellers of a cell are a pure function of the seed, and everybody's place one of the clock: a fresh copy of the game agrees;
//  2. every species is met, every hall has somebody, and their numbers are kept (nobody crowds a frame);
//  3. nobody jumps: from one moment to the next a dweller moves no farther than its pace allows;
//     and nobody walks through another: walkers of a cell stay a body apart, along their route and where the routes of two families end;
//  4. in the voxels: a walker has a floor under it and air round it, a swimmer is in water, a flyer finds air over what stands in its way;
//  5. they are harmless and mind the player: a pebbling stands while it is looked at, a hare hurries, a moth comes near but not to the skin.
import assert from 'node:assert';
import { game, land } from './gen/lib.mjs';
const W = await game(), W2 = await game(), spec = seed => ({ seed, site: ['town'], biome: 'meadow', town: 1, outs: [] }), N = 2, { Cavern: C, CAVERN_KIND: KIND, CAVERN_HALL: HALLS } = W;
const cells = (w, seed) => { const T = land(w, spec(seed)).L.T, out = new Map(); for (let gz = -N; gz < N; gz++) for (let gx = -N; gx < N; gx++) { const r = T.deepLife(gx, gz); if (r) out.set(gx + ',' + gz, { r, g: w.Cavern.people(r, T.s + 5600, gx, gz) }); } return out; };
const A = cells(W, 1), B = cells(W2, 1), met = new Map(); let all = 0, most = 0;
assert.equal(JSON.stringify([...A]), JSON.stringify([...B]), 'two copies of the game disagree about who lives in the caves');
for (const [k, c] of A) {
  let n = 0; for (const g of c.g) { met.set(g.sp, (met.get(g.sp) || 0) + g.n); n += g.n; assert.ok(KIND[g.sp], 'an unknown species ' + g.sp); assert.ok(g.pts || g.h, `${g.id} lives nowhere`); }
  all += n; most = Math.max(most, n); assert.ok(n < 220, `cell ${k}: a crowd of ${n}`);
  for (const h of c.r.h) assert.ok(c.g.some(g => g.h === h || g.pts && g.pts.some((x, i) => i % 3 === 0 && Math.hypot(x - h.x, g.pts[i + 2] - h.z) < 4)), `cell ${k}: nobody lives in the hall ${h.k}`);
}
for (const s of Object.keys(KIND)) assert.ok(met.get(s) > 0, 'never met: ' + s);
for (const s of Object.keys(HALLS)) assert.ok(HALLS[s].length, s);
// ---- 3: the pace ----
{ const o = [0, 0, 0, 0], p = [0, 0, 0, 0], dt = .25; let worst = 0;
  for (const c of A.values()) for (const g of c.g) for (let i = 0; i < g.n; i++) for (let t = 1000; t < 1090; t += dt * 7) { C.at(g, i, t, o); C.at(g, i, t + dt, p); const v = Math.hypot(p[0] - o[0], p[2] - o[2]) / dt, lim = g.pts ? g.K.v * 2.6 + 3 : 9; worst = Math.max(worst, v / lim); assert.ok(v <= lim, `${g.id} (${g.sp}) runs ${v.toFixed(1)} cells a second`); }
  assert.ok(worst > .05);
  const len = sp => W.ITEM_DEFS.find(d => d.id === sp).meta.size[2] / 4; let pairs = 0, close = 0, at = '';
  for (const [k, c] of A) { const w = c.g.filter(g => g.pts); for (let t = 5000; t < 5600; t += 11) { const P = []; for (const g of w) for (let i = 0; i < g.n; i++) { C.at(g, i, t, o); P.push([o[0], o[1], o[2], g.sp, g.id]); }
    for (let i = 0; i < P.length; i++) for (let j = 0; j < i; j++) { const a = P[i], b = P[j], d = Math.hypot(a[0] - b[0], a[2] - b[2]); if (d > 24 || Math.abs(a[1] - b[1]) > 8) continue; pairs++; if (d < (len(a[3]) + len(b[3])) / 2 * .85) { close++; at = `${k} at ${t}: ${a[3]} ${a[4]} and ${b[3]} ${b[4]}, ${d.toFixed(1)} apart`; } } } }
  console.log('pairs near each other', pairs, 'one in another', close, at); assert.ok(pairs > 200 && close / pairs < .005, `dwellers walk through each other: ${close} of ${pairs}, ${at}`); }
// ---- 4: the voxels of one cell ----
{ const seed = 1, L = land(W, spec(seed)).L, v = (x, y, z) => { const b = L.col(Math.floor(x) >> 4, Math.floor(z) >> 4).ch[y >> 4]; return typeof b === 'number' ? b : b[(y & 15) << 8 | (Math.floor(z) & 15) << 4 | (Math.floor(x) & 15)]; };
  const solid = (x, y, z) => { const b = v(x, y, z); return b && !L.plant[b] && L.transp[b] !== 2; }, wet = (x, y, z) => { const b = v(x, y, z); return b && L.transp[b] === 2; }, o = [0, 0, 0, 0], n = { walk: [0, 0], fly: [0, 0], swim: [0, 0] };
  for (const g of A.get('0,-2').g.concat(A.get('1,0') ? A.get('1,0').g : [])) for (let i = 0; i < Math.min(g.n, 2); i++) for (let t = 500; t < 900; t += 50) {
    C.at(g, i, t, o); const [x, y, z] = o; let ok = false;
    if (g.pts) { for (let Y = Math.floor(y) + 5; Y > y - 9 && !ok; Y--) if (solid(x, Y - 1, z) && !solid(x, Y, z) && !solid(x, Y + 1, z) && !solid(x, Y + 2, z)) ok = true; }
    else if (g.bay) ok = wet(x, Math.floor(y), z) || wet(x, Math.floor(y) + 1, z);
    else for (let k = 0; k < 16 && !ok; k++) ok = !solid(x, Math.floor(y) + k, z);
    const m = n[g.pts ? 'walk' : g.bay ? 'swim' : 'fly']; m[0]++; if (ok) m[1]++; else m.at = `${g.sp} at ${o.slice(0, 3).map(Math.round)}`;
  }
  for (const k in n) if (n[k][0]) assert.ok(n[k][1] / n[k][0] > .97, `of ${n[k][0]} places of those who ${k} only ${n[k][1]} are good, one is ${n[k].at}`);
  assert.ok(n.walk[0] > 100 && n.fly[0] > 30, 'too few places looked at'); console.log('places', JSON.stringify(n)); }
// ---- 5: what they make of the player ----
{ const see = (sp, d, yaw) => { const m = {}, K = KIND[sp]; W.Walk.cam = { eye: [0, 8, 0], f: [Math.sin(yaw), 0, Math.cos(yaw)] }; let r; for (let i = 0; i < 100; i++) r = C.mind(m, { K }, { x: 0, y: 0, z: 0 }, [0, 0, d], .1); return [r, m.pull || 0]; };
  assert.equal(see('pebbling', 15, 0)[0], 0, 'a pebbling walks while it is looked at'); assert.ok(see('pebbling', 15, Math.PI)[0] > 0, 'a pebbling stands though nobody looks');
  assert.ok(see('moss_hare', 6, 0)[0] > 1, 'a hare does not hurry'); assert.equal(see('lantern_snail', 3, 0)[0], 0, 'a snail does not mind who stands over it'); assert.equal(see('lantern_snail', 30, 0)[0], 1);
  const q = see('ember_moth', 5, 0)[1]; assert.ok(q > .3 && q < 1, 'a moth does not come to look: ' + q); assert.ok(see('ember_moth', 80, 0)[1] < .01); }
console.log(`✓ cavern: ${A.size} cells, ${all} dwellers of ${met.size} species, at most ${most} in a cell: ` + [...met].map(e => e.join(' ')).join(', '));
