// Settlements (34_settle.js, 36_arch.js, 37_urban.js, 47_venue.js, 77_folk.js): every style with every variant of its grammar in every size
// it comes in, and the real towns around a few homes. For each plan:
//  · no two buildings share more than a wall (their volumes may touch, not overlap), and no building stands on the carriageway;
//  · every door (homes and shops) opens onto a cell that is not inside a building and that is joined to the streets;
//  · the streets of a town are one net (a piece cut off from the rest is a street nobody can drive to);
//  · trees, benches, bus stops and playground things stand outside the buildings, trees not on the carriageway;
//  · (real towns) residents walking through a day are never inside the walls of a building.
// New styles, grammar variants and venues are picked up from ST_STYLES, Arch.G and the plans themselves.
import { land, seeds, many } from './lib.mjs';
export async function run(R, W) {
  const G = W.G, SM = W.SM, base = land(W, { seed: 7, site: ['town'], biome: 'meadow' }), L = base.L;
  const NET = new Set([SM.ROAD, SM.LINE, SM.PATH]), FOOT = new Set([SM.WALK, SM.PLAZA, SM.PATH]), CARRIAGE = new Set([SM.ROAD, SM.LINE, SM.KEEP]);   // KEEP: the corridor of a road of the world through the town (35_roads.js)
  let towns = 0, blds = 0, doors = 0, walkers = 0;
  const check = (P, s, id, folk) => {
    towns++; const S = P.S, m = P.m, ox = P.ox, oz = P.oz, inP = (x, z) => x >= 0 && z >= 0 && x < S && z < S;
    // the volumes in plan cells; a cell inside (not on the wall line) of a volume that comes down to the ground is "in" (upper storeys
    // may hang over a walk: jetties, houses on stilts). An open volume on posts (F.pr: an arcade, a porch, a veranda) is walked through
    const inner = new Int32Array(S * S), vols = [];
    P.bld.forEach((b, bi) => { blds++; for (const v of b.vols) { vols.push([bi, v]); if (v.y0 >= 9 || (v.F && v.F.pr)) continue; for (let z = v.z0 + 1; z < v.z1; z++) for (let x = v.x0 + 1; x < v.x1; x++) { const i = x - ox, k = z - oz; if (inP(i, k)) inner[k * S + i] = bi + 1; } } });
    // 1. overlaps between buildings (the volumes of one building overlap on purpose), and buildings on the carriageway
    const grid = new Map(), key = (x, z) => (x >> 5) * 65536 + (z >> 5);
    for (const [bi, v] of vols) for (let gx = v.x0 >> 5; gx <= v.x1 >> 5; gx++) for (let gz = v.z0 >> 5; gz <= v.z1 >> 5; gz++) { const k = gx * 65536 + gz; if (!grid.has(k)) grid.set(k, []); grid.get(k).push([bi, v]); }
    const seen = new Set();
    for (const list of grid.values()) for (let a = 0; a < list.length; a++) for (let b = a + 1; b < list.length; b++) {
      const [i, u] = list[a], [j, v] = list[b]; if (i === j) continue; const pk = Math.min(i, j) * 1e6 + Math.max(i, j); if (seen.has(pk)) continue;
      // a car park (37_garage.js) is one far block (lo) around its decks and its own stair tower: a building inside that block is its tower
      const inside = (o, l) => o.x0 >= l.x0 && o.x1 <= l.x1 && o.z0 >= l.z0 && o.z1 <= l.z1; if ((u.lo && inside(v, u)) || (v.lo && inside(u, v))) continue;
      const dx = Math.min(u.x1, v.x1) - Math.max(u.x0, v.x0), dz = Math.min(u.z1, v.z1) - Math.max(u.z0, v.z0), dy = Math.min(u.y0 + u.h, v.y0 + v.h) - Math.max(u.y0, v.y0);
      if (dx >= 1 && dz >= 1 && dy >= 1) { seen.add(pk); R.fail(`${id}: buildings ${i} and ${j} overlap by ${dx + 1}×${dz + 1} cells at ${Math.max(u.x0, v.x0)},${Math.max(u.z0, v.z0)}`); }
    }
    for (const [bi, v] of vols) { let n = 0; for (let z = v.z0 + 1; z < v.z1; z++) for (let x = v.x0 + 1; x < v.x1; x++) { const i = x - ox, k = z - oz; if (inP(i, k) && CARRIAGE.has(m[k * S + i])) n++; } R.ok(!n, () => `${id}: building ${bi} stands on ${n} cells of the carriageway at ${v.x0},${v.z0}`); }
    // 2. the streets (carriageways and village paths; car parks join them across the sidewalk, see tools/urban.test.mjs): one net (8 neighbours: a diagonal street is drawn in steps)
    // the footpaths of parks (38_plaza.js, PATH cells inside P.parks) are walks of their own, not streets
    const pk = new Uint8Array(S * S); for (const k of P.parks || []) if (k.fl) for (let z = Math.floor(k.z - k.d / 2) - 1; z <= k.z + k.d / 2 + 1; z++) for (let x = Math.floor(k.x - k.w / 2) - 1; x <= k.x + k.w / 2 + 1; x++) { const i = x - ox, j = z - oz; if (inP(i, j)) pk[j * S + i] = 1; }
    // so are the paths trodden from the doorsteps of houses no street comes up to (34_settle.js doors, P.dp)
    for (const q of P.dp || []) pk[q] = 1;
    const comp = new Int32Array(S * S); let nc = 0; const sizes = [];
    for (let q = 0; q < S * S; q++) if (pk[q] && m[q] === SM.PATH) comp[q] = -1;
    for (let q = 0; q < S * S; q++) { if (comp[q] || !NET.has(m[q])) continue; nc++; let n = 0; const st = [q]; comp[q] = nc;
      while (st.length) { const p = st.pop(), x = p % S, z = (p / S) | 0; n++; for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) { const X = x + dx, Z = z + dz; if (!inP(X, Z)) continue; const r = Z * S + X; if (!comp[r] && NET.has(m[r])) { comp[r] = nc; st.push(r); } } }
      sizes.push(n); }
    // a piece that runs out of the town goes on as a road of the world (35_roads.js): only a piece shut inside the town is cut off
    const main = sizes.indexOf(Math.max(...sizes)) + 1, exits = new Set(), Rr = (S - 1) / 2;
    for (let q = 0; q < S * S; q++) if (comp[q] && Math.hypot(q % S - Rr, ((q / S) | 0) - Rr) >= Rr - 14) exits.add(comp[q]);
    const cut = sizes.filter((n, i) => i + 1 !== main && n >= 30 && !exits.has(i + 1));
    R.ok(!cut.length, () => `${id}: pieces of streets of ${cut.join(', ')} cells are shut inside the town, cut off from its main net of ${sizes[main - 1]} cells`);
    // 3. doors: the cell in front is outside every building and joined (through cells outside buildings and water) to the main street net
    const reach = new Uint8Array(S * S), st = []; for (let q = 0; q < S * S; q++) if (comp[q] === main) { reach[q] = 1; st.push(q); }
    while (st.length) { const p = st.pop(), x = p % S, z = (p / S) | 0; for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const X = x + dx, Z = z + dz; if (!inP(X, Z)) continue; const r = Z * S + X; if (!reach[r] && !inner[r] && m[r] !== SM.WATER) { reach[r] = 1; st.push(r); } } }
    { let lost = 0, ex = null; for (let q = 0; q < S * S; q++) if (FOOT.has(m[q]) && !reach[q]) { lost++; ex = ex || [ox + q % S, oz + ((q / S) | 0)]; }
      R.ok(lost < 10, () => `${id}: ${lost} cells of sidewalks and squares cannot be walked to from the streets (one at ${ex})`); }
    const door = (what, x, z, own) => { doors++; const i = Math.floor(x) - ox, k = Math.floor(z) - oz; if (!inP(i, k)) return R.fail(`${id}: the ${what} door at ${x},${z} is outside the plan`);
      let ok = false; for (let a = -1; a <= 1 && !ok; a++) for (let b = -1; b <= 1 && !ok; b++) if (inP(i + a, k + b) && reach[(k + b) * S + i + a]) ok = true;
      R.ok(ok, () => `${id}: the ${what} door at ${Math.floor(x)},${Math.floor(z)} opens ${inner[k * S + i] ? 'inside building ' + (inner[k * S + i] - 1) + (own ? ' (its own: ' + [own.x0, own.z0, own.x1, own.z1, 'side ' + own.door] + ')' : '') : 'onto a place cut off from the streets'}`); };
    for (const h of P.homes) door('home', h.x, h.z);
    for (const sh of P.shops) door(sh.kind, sh.x, sh.z, sh.v);
    // 4. things outside the buildings
    const out = (what, x, z, road) => { const i = Math.floor(x) - ox, k = Math.floor(z) - oz; if (!inP(i, k)) return; const q = k * S + i; R.ok(!inner[q], () => `${id}: a ${what} at ${Math.floor(x)},${Math.floor(z)} stands inside building ${inner[q] - 1}`); if (road) R.ok(!CARRIAGE.has(m[q]), () => `${id}: a ${what} at ${Math.floor(x)},${Math.floor(z)} stands on the carriageway`); };
    for (const t of P.trees) out('tree', t.x, t.z, true);
    // street lamps: off the carriageway of the plan and off every road of the world that runs through the town (Roads: T.rd after T.at)
    const T = s.gx != null && P.L && P.L.T && P.L.T.at ? P.L.T : null;
    for (const l of P.lamps || []) { out('street lamp', l[0], l[1], true); if (T && P.L.inf !== false) { T.at(l[0] + .5, l[1] + .5); const rd = T.rd; R.ok(!rd || rd === 5, () => `${id}: a street lamp at ${l[0]},${l[1]} stands on a road of the world (class ${rd})`); } }
    for (const b of P.seats) out('bench seat', b.x, b.z);
    for (const b of P.stops || []) out('bus stop', b.x, b.z);
    for (const b of P.play) out(b.k, b.x, b.z);
    // 5. residents through a day: whoever walks the streets is outside the walls (a porch or a veranda in front of a door is a volume
    // too: the first two cells inside a volume are let through)
    if (folk) {
      const F = G.Folk, A = F.pop(P, s); F.reset && F.reset(); F.rc = new Map();
      for (const ag of A.slice(0, 40)) for (let h = 6.5; h < 21.5; h += .2) {
        F.budget = 1e9; G.Life.h = h; G.Life.T = 48 + h; const o = F.state(P, ag, 2, h); if (!o || !o.go || o.drv) continue; walkers++;
        const i = Math.floor(o.x) - ox, k = Math.floor(o.z) - oz; if (!inP(i, k)) continue; const b = inner[k * S + i];
        if (b) { const v = P.bld[b - 1].vols.find(v => v.y0 < 9 && !(v.F && v.F.pr) && o.x > v.x0 + 2 && o.x < v.x1 - 2 && o.z > v.z0 + 2 && o.z < v.z1 - 2); if (v) R.fail(`${id}: ${String(ag.name).replace(/[⁠-⁤]/g, '|')} walks through building ${b - 1} at ${o.x.toFixed(1)},${o.z.toFixed(1)}, ${h.toFixed(1)} h, on the way to "${String(o.v.tx).replace(/[⁠-⁤]/g, '|').slice(0, 40)}"`); }
      }
    }
  };
  // every style, every variant of its grammar, every size it comes in (one layout each, in turn), a town made by hand far from home
  let n = 0;
  for (const style of Object.keys(W.ST_STYLES)) for (let va = 0; va < (W.Arch.G[style] || [0]).length; va++) for (const kind of [0, 1, 2]) {
    if (!W.ST_STYLES[style].kinds[kind]) continue; const layout = W.ST_LAYOUTS[kind][n++ % 4], seed = 11 + n * 31;
    const s = { gx: 0, gz: 0, x: 20000 + n * 2000, z: 20000, y: 70, R: [190, 300, 460][kind], kind, b: n % 7 === 0 ? 1 : 0, style, layout, seed, wall: false, name: 'Test', plan: null };
    W.Arch.force = va; let P; try { P = W.Settle.plan(L, s); } catch (e) { R.fail(`${style}/${va} kind ${kind} ${layout}: the plan threw ${e.stack.split('\n').slice(0, 2).join(' ')}`); continue; } finally { W.Arch.force = null; }
    check(P, s, `${style} variant ${va} kind ${kind} ${layout} seed ${seed}`, false);
  }
  // the real towns around homes
  for (const seed of seeds(many(3), 3)) {
    const w = land(W, { seed, site: ['town'] }), T = w.L.T, S = W.Settle.over(T, -3000, -3000, 3000, 3000, []).sort((a, b) => Math.hypot(a.x, a.z) - Math.hypot(b.x, b.z)).slice(0, 3);
    for (const s of S) { let P; try { P = W.Settle.plan(w.L, s); } catch (e) { R.fail(`seed ${seed} town at ${s.x},${s.z}: the plan threw ${e.stack.split('\n').slice(0, 2).join(' ')}`); continue; } check(P, s, `seed ${seed} ${s.style} kind ${s.kind} ${s.layout} at ${Math.round(s.x)},${Math.round(s.z)}`, true); }
  }
  R.log(`${towns} towns, ${blds} buildings, ${doors} doors, ${walkers} moments of residents walking`);
}
