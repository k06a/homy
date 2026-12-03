// The ways of a settlement are clear for a car, on the real blocks: node tools/clearway.test.mjs
//   SEEDS=n worlds (default 6) · GW=<n> the world version (default: the current one) · V=1 lists every spot · SEED=<n> I=<i> one world
//   (I: its number in the run, which gives it its site and biome)
// A taxi reaches a settlement along the car edges of the navigator (Navi.tg: the streets of the plan, the avenue from the home street
// and its roundabout). Three things stood in its way at the middle of settlements (the critics of the worlds, 2026-12-03: a car from the
// home reached 2 of 25 destinations):
//   square — the car net ran across the paving of the main square, through its trees and its fountain. A square is the walker's: where
//            the plan has a street round it (P.sqp) no car edge lies on its paving (SQP_GW, 34_weave.js; Settle.drv, the one rule)
//   middle — the well, the cross or the old tree of a village stood on the very point where its streets meet. It stands beside the way
//            now, 12 cells and more off every car edge, or not at all where the streets leave no room (VIL_MID_GW, Plaza.aside)
//   crowns — the low boughs and the aerial roots of the planted trees hung down over the street beside them: over a carriageway a
//            planted tree has nothing lower than ST_CLEAR (ST_CLEAR_GW, Settle.clear)
//   kerb   — the way of a car to a place on the square ended with a straight line from the street across the paving, under the awning
//            of a stall (seed 987654321, Waldau): it ends on the street now, at the kerb, and the rest is walked (Navi.town0)
// The last word is the body: along every car edge within NEAR cells of the middle of a settlement (the ring of the square, the crossing
// of a village) a car's body (5 cells either side of the line, from a step over the ground up to its roof) meets nothing solid, and
// over the cells of a carriageway within FAR cells of the middle (the whole of most settlements) nothing of a tree hangs lower than
// ST_CLEAR: the leaves of a tree planted three cells from a village lane hung 1.8 m over it 130 cells from the middle (seed 20261129,
// Sakusaki: the crown was kept whole within five cells of its trunk; ST_LEAF_GW keeps only the wood there).
import { game, land, seeds } from './gen/lib.mjs';
import { GW } from './genv.mjs';
const W = await game(), G = W.G, SM = W.SM, Settle = W.Settle, Navi = G.Navi, Gr = G.Ground, MAT = W.MAT;
const src = (await import('node:fs')).readFileSync(new URL('../src/game/34_settle.js', import.meta.url), 'utf8') + (await import('node:fs')).readFileSync(new URL('../src/game/34_vill.js', import.meta.url), 'utf8') + (await import('node:fs')).readFileSync(new URL('../src/game/34_weave.js', import.meta.url), 'utf8');
const num = n => { const m = src.match(new RegExp('^const ' + n + ' = (\\d+);', 'm')); if (!m) throw new Error('no constant ' + n); return +m[1]; };
const ST_CLEAR_GW = num('ST_CLEAR_GW'), VIL_MID_GW = num('VIL_MID_GW'), SQP_GW = num('SQP_GW'), ST_CLEAR = num('ST_CLEAR');
const gw = +(process.env.GW || GW), N = +process.env.SEEDS || 6, V = process.env.V, NEAR = 72, FAR = 400, HW = 5, HT = 10, STEP = 2;
const SITES = [['town'], ['town', 'river'], ['forest'], ['town', 'sea'], ['mount'], ['town', 'lake']], BIOMES = ['meadow', 'tropic', 'snow', 'desert', 'autumn'];
let bad = 0; const fail = m => { bad++; if (bad <= 30) console.log('✗ ' + m); }, ok = m => console.log('ok   ' + m);
for (const [n, v] of [['ST_CLEAR_GW', ST_CLEAR_GW], ['VIL_MID_GW', VIL_MID_GW], ['SQP_GW', SQP_GW]]) if (v > GW) fail(`${n} ${v} is above GENV.gw ${GW}: the rule is not in the current worlds`);

const KIND = ['village', 'town', 'city'], st = { worlds: 0, places: 0, edges: 0, cells: 0, body: 0, low: 0, sq: 0, mid: 0, mids: 0, nomid: 0, way: 0, kerbs: 0, kerb: 0, ways: 0, trees: 0 };
const mat = (L, id) => { const m = L.pm[id]; for (const k in MAT) if (MAT[k] === m) return k; return 'block'; };
const tree = (L, id) => { const m = L.pm[id]; return m === MAT.wood || m === MAT.leaves || m === MAT.bark; };
// (wood is a tree's where leaves are over it in its column: the beams of a stand or a shelter on a car park are wood too)
const leaf = (L, id) => L.pm[id] === MAT.leaves, crown = (L, X, y, Z) => { for (let k = y + 1; k < y + 60; k++) { const b = L.get(X, k, Z); if (b && leaf(L, b)) return true; } return false; };
for (const [i, seed] of (process.env.SEED ? [[+(process.env.I || 0), +process.env.SEED]] : seeds(N, 97).entries())) {
  const spec = { seed, site: SITES[i % SITES.length], biome: BIOMES[i % BIOMES.length], town: 2, furnish: false, gw }, id = `seed ${seed} ${JSON.stringify(spec.site)} ${spec.biome}`;
  let w; try { w = land(W, spec); } catch (e) { fail(`${id}: the world threw ${e.message}`); continue; }
  const L = w.L, T = L.T; st.worlds++; W.Walk.w = L; if (G.Fauna) G.Fauna.w = L; Navi.full = 1;   // (the finder of loaded land reads the world the player walks in)
  const S = Settle.over(T, -5000, -5000, 5000, 5000, []).sort((a, b) => Math.hypot(a.x, a.z) - Math.hypot(b.x, b.z)).slice(0, 4);
  for (const s of S) {
    let P, NG; try { P = Settle.plan(L, s); NG = Navi.tg(P, s.kind); } catch (e) { fail(`${id}: the plan of ${s.name} at ${s.x},${s.z} threw ${e.message}`); continue; }
    if (!NG) continue; st.places++;
    const at = `${id}: ${KIND[s.kind]} ${s.name} at ${s.x},${s.z}`, vil = s.kind === 0, gy = s.y, m = P.m, PS = P.S, mv = (x, z) => { const a = Math.round(x - P.ox), b = Math.round(z - P.oz); return a < 0 || b < 0 || a >= PS || b >= PS ? 0 : m[b * PS + a]; };
    const cx = P.ox + (PS >> 1), cz = P.oz + (PS >> 1), E = NG.E.filter(e => e.cc !== Infinity), Nn = NG.N;
    // square: no car edge on the paving of a square the plan gave a street round
    if (P.sqp && gw >= SQP_GW) { let k = 0; for (const e of E) { const a = Nn[e.a], b = Nn[e.b], d = Math.hypot(b.x - a.x, b.z - a.z); for (let t = 0; t <= d; t += 1.5) if (mv(a.x + (b.x - a.x) * t / (d || 1), a.z + (b.z - a.z) * t / (d || 1)) === SM.PLAZA) { k++; break; } } if (k) { st.sq += k; fail(`${at}: ${k} car edges lie on the paving of the square`); } }
    // kerb: the way of a car from the home to the middle of a square ends on a street, not on the paving, and no farther from the square than a street is broad
    if (P.sqp) { const J = Navi.start(L, { x: T.lx / 2, z: W.ROAD.c }, { x: P.sqp.x, z: P.sqp.z }, true); let n = 0; while (!Navi.step(L, J, 1e9) && ++n < 1e5); const q = J.out && J.out.pts, e = q && q[q.length - 1];
      if (e && J.out.road && q.length > 2) { st.kerbs++; const on = mv(e[0], e[1]), far = !Settle.inSq(P, e[0], e[1], 40); if (on === SM.PLAZA && !P.sqp.thru || far) { st.kerb++; fail(`${at}: the way of a car to the middle of the square ends ${on === SM.PLAZA ? 'on its paving' : 'far from it'}, at ${e[0].toFixed(0)},${e[1].toFixed(0)}`); } } }
    // middle: the centrepiece of a village stands off every car edge
    const dl = (px, pz, a, b) => { const ux = b.x - a.x, uz = b.z - a.z, t = Math.max(0, Math.min(1, ((px - a.x) * ux + (pz - a.z) * uz) / (ux * ux + uz * uz || 1))); return Math.hypot(px - a.x - ux * t, pz - a.z - uz * t); };
    if (vil && gw >= VIL_MID_GW) { if (!P.mid) st.nomid++; else { st.mids++; let d = 1e9; for (const e of E) d = Math.min(d, dl(P.mid[0], P.mid[1], Nn[e.a], Nn[e.b])); if (d < 12) { st.mid++; fail(`${at}: the centrepiece at ${P.mid} stands ${d.toFixed(0)} cells from the line of a car's way`); } } }
    // body and crowns: the car edges near the middle (and near the centrepiece), on the blocks
    const mids = [[cx, cz]]; if (P.mid) mids.push(P.mid);
    const seen = new Set(), low = new Set(), spots = [];
    for (const e of E) {
      const a = Nn[e.a], b = Nn[e.b], d = Math.hypot(b.x - a.x, b.z - a.z); if (d < .5 || !mids.some(q => dl(q[0], q[1], a, b) <= FAR)) continue; if (mids.some(q => dl(q[0], q[1], a, b) <= NEAR)) st.edges++;
      const ux = (b.x - a.x) / d, uz = (b.z - a.z) / d;
      for (let t = 0; t <= d; t += 1) { const px = a.x + ux * t, pz = a.z + uz * t, md = Math.min(...mids.map(q => Math.hypot(px - q[0], pz - q[1]))); if (md > FAR) continue; const body = md <= NEAR;
        for (let j = -HW; j <= HW; j++) {
          const X = Math.floor(px - uz * j), Z = Math.floor(pz + ux * j), key = X * 65536 + Z; if (seen.has(key)) continue; seen.add(key);
          if (body) { st.cells++;
            if (Gr.cell(L, X, Z, gy + STEP, gy - STEP, 0) < 0 && !j) { st.way++; if (V) console.log(`     ${at}: no ground within a step of the level of the place at ${X},${Z}`); }
            const up = Gr.hit(L, X, Z, gy + STEP + 1, gy + HT);
            if (up >= 0) { st.body++; spots.push([X, Z, up - gy, mat(L, L.get(X, up, Z)), 'body']); continue; } }
          if (!low.has(key) && Settle.way(P, vil, X, Z)) { low.add(key); st.ways++; for (let y = gy + HT; y < gy + ST_CLEAR; y++) { const b2 = L.get(X, y, Z); if (b2 && tree(L, b2)) { st.low++; spots.push([X, Z, y - gy, mat(L, b2), 'low']); break; } } }
        } }
    }
    // crowns, wherever a car may go: round every tree of the plan within FAR cells of the middle, the cells of a way (Settle.way: the net of
    // the car edges leaves out the lanes too narrow for it, and a way to a house at the end of one runs along them all the same)
    { const done = new Set(); for (const g of P.grid.values()) for (const t of g.t || []) { const tk = t.x * 65536 + t.z; if (done.has(tk) || !mids.some(q => Math.hypot(t.x - q[0], t.z - q[1]) <= FAR)) continue; done.add(tk); st.trees++; const rr = t.rr || 12;
        for (let dz = -rr; dz <= rr; dz++) for (let dx = -rr; dx <= rr; dx++) { const X = t.x + dx, Z = t.z + dz, key = X * 65536 + Z; if (low.has(key) || !Settle.way(P, vil, X, Z)) continue; low.add(key); st.ways++;
          for (let y = gy + STEP + 1; y < gy + ST_CLEAR; y++) { const b2 = L.get(X, y, Z); if (b2 && tree(L, b2) && (leaf(L, b2) || crown(L, X, y, Z))) { st.low++; spots.push([X, Z, y - gy, mat(L, b2), 'low']); break; } } } } }
    if (spots.length) { const by = {}; for (const q of spots) by[q[4] + ' ' + q[3]] = (by[q[4] + ' ' + q[3]] || 0) + 1; fail(`${at}: ${spots.length} cells of the car's way near the middle are not clear (${Object.entries(by).map(([k, v]) => `${k} ${v}`).join(', ')}); the first at ${spots[0][0]},${spots[0][1]}, ${spots[0][2]} cells up`); if (V) for (const q of spots.slice(0, 40)) console.log('     ' + q.join(' ')); }
    L.cols.clear(); L.lastCol = null;
  }
}
console.log(`gw ${gw}: ${st.worlds} worlds, ${st.places} settlements with streets, ${st.edges} car edges near the middle, ${st.cells} cells of a car's body: ${st.body} with something solid in the body, ${st.low} of ${st.ways} cells of a way (along the car edges and round ${st.trees} planted trees) within ${FAR} cells with a tree lower than ${ST_CLEAR} over them; ${st.sq} car edges on a square; ${st.mids} village centrepieces (${st.nomid} villages without): ${st.mid} in a car's way; ${st.kerbs} ways of a car to the middle of a square: ${st.kerb} end on its paving or far from it; ${st.way} points of the line with no ground at the level of the place`);
if (!st.places || !st.edges) fail('no settlement with car edges was met: has the test lost its worlds?');
if (!bad) ok('the ways at the middle of every settlement are clear for a car'); else process.exitCode = 1;
