// The borders of the world (src/game/30_lv.js Lv.edge, src/game/39_edge.js, docs/WORLDGEN.md rule 9), without a browser.
// Two pieces of the world that are made apart agree along the border they share because both read one record of it: its ports
// (a road, a railway, a path crossing: where, how high, how wide) and its water with the level. This test holds the frame and the built
// world to that, over many worlds:
//  1. the frame: both chunks get the same record of their border; a border reads only levels above its own; a chunk reads only the
//     borders its padding reaches (the audit);
//  2. the records of the borders between settlement cells are the same whatever order and copy of the game they are asked in, and the
//     road lists of the two cells a border parts name the same ports as the border itself;
//  3. the built land (Terr.at, column by column, on both sides of every border walked):
//       · a named port is built on both sides, at one height (a road on the ground, a deck, a tunnel);
//       · a road built at the border is a named port (nothing crosses beside the ports);
//       · water stands at one level on both sides, never as a wall above a lower neighbour, and only where the record names water;
//  4. the gates of the settlements: the road arrives at the height of the street that takes it over (no step a car cannot drive).
//   node tools/seam.test.mjs            SEEDS=1,2,3 for other seeds · V=1 prints every finding · WIDE=1 walks more borders
// What is found is counted by kind against tools/seam.known.json: a ratchet, the counts may only fall (UPDATE=1 lowers them, never
// raises one). The kinds that hold today are not in it and must stay at zero: frame, order, lists, road, wall, lvl.
//   new   water where the natural land of the border is dry (a cutting or a skirt below the water level)
//   port  a line named at a border without a surface at its height on one side (two lines laid over each other, each cutting the other)
//   gate  a road that ends at a settlement with no way on without a step (a bridge that ends over water, a road above the town)
import fs from 'node:fs';
import path from 'node:path';
import { game, ROOT } from './gen/load.mjs';
const FILE = path.join(ROOT, 'tools/seam.known.json'), known = fs.existsSync(FILE) ? JSON.parse(fs.readFileSync(FILE, 'utf8')) : {};
let bad = 0; const seen = new Map(), V = !!process.env.V;
const fail = (kind, m) => { bad++; const n = (seen.get(kind) || 0) + 1; seen.set(kind, n); if (V || n <= 3) console.log('FAIL', kind + ':', m); }, ok = (c, kind, m) => { if (!c) fail(kind, typeof m === 'function' ? m() : m); };
const t0 = performance.now(), A = await game(), { Lv, LV_S } = A;

// ---- 1. the frame ----
{
  const mk = W => new W.Terr(7, 120, 140, { site: ['town'], gw: W.GENV.gw }), T = mk(A);
  Lv.def('sm_up', { lv: 'D', make: (T, i, j) => ({ v: A.lvHash(T.s, 5, i, j, 0, 0) }) });
  // a border of level B: a port where the hash of the border says so, at a height taken from the district above
  Lv.edge('sm_edge', { lv: 'B', reads: { sm_up: 0 }, make: (T, ax, i, j, x0, z0, s) => ({ ax, i, j, t: A.lvHash(T.s, 6, ax, i, j, 0) % s, y: Lv.get(T, 'sm_up', Lv.idx('sm_up', x0), Lv.idx('sm_up', z0)).v % 50 }) });
  Lv.def('sm_cell', { lv: 'B', reads: { sm_edge: 0 }, make: (T, i, j) => [0, 1, 2, 3].map(d => Lv.side(T, 'sm_edge', i, j, d)) });
  ok(Lv.side(T, 'sm_edge', 3, -2, 1) === Lv.side(T, 'sm_edge', 4, -2, 0) && Lv.side(T, 'sm_edge', 3, -2, 3) === Lv.side(T, 'sm_edge', 3, -1, 2), 'frame', 'the two chunks of a border got different records');
  ok(Lv.side(T, 'sm_edge', 3, -2, 0) !== Lv.side(T, 'sm_edge', 3, -2, 1) && Lv.side(T, 'sm_edge', 3, -2, 0) !== Lv.side(T, 'sm_edge', 3, -2, 2), 'frame', 'two different borders share a record');
  Lv.audit = true; Lv.viol.length = 0;
  for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) Lv.get(mk(A), 'sm_cell', i, j);
  ok(!Lv.viol.length, 'frame', () => 'a correct border was flagged: ' + Lv.viol.slice(0, 3).join('; '));
  Lv.def('sm_far', { lv: 'B', reads: { sm_edge: 0 }, make: (T, i, j) => Lv.side(T, 'sm_edge', i + 1, j, 1) });   // the far side of its neighbour
  Lv.def('sm_corner', { lv: 'B', reads: { sm_edge: 0 }, make: (T, i, j) => Lv.border(T, 'sm_edge', 0, i, j - 1) });   // a border that only meets its corner
  Lv.def('sm_undecl', { lv: 'B', reads: {}, make: (T, i, j) => Lv.side(T, 'sm_edge', i, j, 0) });
  Lv.edge('sm_wide', { lv: 'B', reads: { sm_up: 0 }, make: (T, ax, i, j, x0, z0) => Lv.get(T, 'sm_up', Lv.idx('sm_up', x0) + 2, Lv.idx('sm_up', z0)) });   // a district it does not touch
  for (const id of ['sm_far', 'sm_corner', 'sm_undecl']) { Lv.viol.length = 0; Lv.get(mk(A), id, 0, 0); ok(Lv.viol.length === 1, 'frame', `${id}: a read of a border outside the declared reach was not caught (${Lv.viol.length})`); }
  Lv.viol.length = 0; Lv.border(mk(A), 'sm_wide', 0, 1, 1); ok(Lv.viol.length === 1, 'frame', `a border reading a chunk it does not touch was not caught (${Lv.viol.length})`);
  Lv.audit = false; Lv.viol.length = 0;
  let threw = false; try { Lv.edge('sm_self', { lv: 'B', reads: { sm_cell: 0 } }); } catch (e) { threw = true; } ok(threw && !Lv.defs.has('sm_self'), 'frame', 'a border reading chunks of its own level was accepted');
  threw = false; try { Lv.get(T, 'sm_edge', 0, 0); } catch (e) { threw = true; } ok(threw, 'frame', 'Lv.get made a border as if it were a chunk');
  console.log('frame: one record per border, the audit catches a far border, a corner, an undeclared read, a border reading its own level');
}

// ---- 1b. a look aside leaves the land as it was ----
// Terr.withProbe asks the land of another place in the middle of a piece of work and puts the state of the terrain back. The climate
// is read from four nodes kept in hand for the cell of the last point (Terr.biome): the look aside put back which cell that was and
// not the nodes, so the next point of the same cell read the climate of the place looked at, and with it other land (a table land
// 60 cells high came and went at one column by the order the borders were asked in: world 777, x = -1, z = -3200).
{
  const T = new A.Terr(777, 120, 140, { site: ['town'], gw: A.GENV.gw, relief: ['volcano', 'canyon'] }); let bad = 0, n = 0;
  for (const [x, z, dx, dz] of [[-1, -3200, 4800, 0], [100, 100, 0, 9600], [-2500, 1800, -7000, 3000], [40, -3190, 48 * 3, 48 * 5]]) {
    T.biome(x, z); const c = Array.from(T._c), h = T.natC(x, z); T.withProbe(0, 1, () => T.natC(x + dx, z + dz)); T.biome(x, z); n++;
    if (c.some((v, i) => v !== T._c[i]) || T.natC(x, z) !== h) bad++;
  }
  ok(!bad, 'frame', `after a look aside (Terr.withProbe) the climate or the land of the place in hand is another at ${bad} of ${n} places`);
}

// ---- 2–4. real worlds ----
const SEEDS = process.env.SEEDS ? process.env.SEEDS.split(',').map(Number) : null, WIDE = !!process.env.WIDE;
const WORLDS = [
  { seed: 20261129, site: ['town'] }, { seed: 777, site: ['town'], relief: ['volcano', 'canyon'] }, { seed: 4242, site: ['town', 'river'] },
  { seed: 20261202, site: ['town', 'cliff'] }, { seed: 31337, site: ['cliff', 'sea'] }, { seed: 5, site: ['town', 'lake'] }, { seed: 99, site: ['sea'] },
  { seed: 1234, site: ['town', 'cliff', 'river'], relief: ['rift', 'sink'] }, { seed: 8086, site: ['island'] }, { seed: 271828, site: ['town', 'mount'], relief: ['canyon'] },
  { seed: 161803, site: ['river', 'forest'], biome: 'swamp' }, { seed: 4004, site: ['town', 'cliff', 'lake'], biome: 'snow' },
].filter(w => !SEEDS || SEEDS.includes(w.seed)).concat((SEEDS || []).filter(s => ![20261129, 777, 4242, 20261202, 31337, 5, 99, 1234, 8086, 271828, 161803, 4004].includes(s)).map(seed => ({ seed, site: ['town', 'cliff'] })));
const R = WIDE ? 3 : 2, G = LV_S.B;
const mkT = (W, w) => new W.Terr(w.seed, 120, 140, { site: w.site, gw: W.GENV.gw, relief: w.relief || [], biome: w.biome });
const tot = { borders: 0, ports: 0, wet: 0, cols: 0, gates: 0 };
for (const w of WORLDS) {
  const name = `${w.seed}/${w.site.join('+')}${w.relief ? '/' + w.relief.join('+') : ''}`, T = mkT(A, w), N = T._rn || A.Roads.init(T), tw = performance.now();
  const list = []; for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) for (let ax = 0; ax < 2; ax++) list.push([ax, i, j]);
  // -- 2. one record, whoever asks --
  const B = await game(), TB = mkT(B, w), rec = new Map();
  for (const [ax, i, j] of list.slice().reverse()) rec.set(ax + ',' + i + ',' + j, JSON.stringify(B.Lv.border(TB, 'cross', ax, i, j)));
  for (const [ax, i, j] of list) {
    const e = Lv.border(T, 'cross', ax, i, j), key = ax + ',' + i + ',' + j, at = `${name} border ${ax ? 'z' : 'x'} = ${(ax ? j : i) * G}, ${ax ? 'x' : 'z'} from ${(ax ? i : j) * G}`;
    tot.borders++; tot.ports += e.ports.length; tot.wet += e.wet.length;
    ok(JSON.stringify(e) === rec.get(key), 'order', `${at}: the record differs when asked in another order in another copy of the game`);
    const L = (ax ? j : i) * G, u0 = (ax ? i : j) * G, u1 = u0 + G, pj = JSON.stringify(e.ports);
    for (const side of [0, 1]) {   // the lists of the two cells the border parts
      const c = A.Roads.cell(T, N, ax ? i : i - 1 + side, ax ? j - 1 + side : j), mine = JSON.stringify(A.Edge.ports(c.roads, ax, L, u0, u1, 0, c.isl));
      ok(mine === pj, 'lists', () => `${at}: the cell on the ${side ? 'far' : 'near'} side lists other lines at its border than the border names: ${diff(JSON.parse(mine), e.ports)}`);
    }
    // -- 3. the built land on both sides --
    // a column: whether a line of the network lies on it, every surface a line can have there (the ground, levelled to the line;
    // a deck over the point; the floor of a tunnel under it) and the water standing in it (Land.gen floors the ground: water where floor(h) < level)
    const col = (a, u) => { const x = ax ? u : a, z = ax ? a : u, h = T.at(x, z), sf = [h]; if (T.dk) for (const e of T.dk) sf.push(e.y); if (T.rdb) sf.push(T.rdb); if (T.tn) sf.push(T.tn); if (T.rtn) sf.push(T.rtn);
      const pl = T.pool && Math.floor(h) < T.pool;
      return { h, rd: T.rd, id: T.rd ? String(T.rdr.key) : '', sf, ws: pl ? T.pool : Math.floor(h) < T.wl ? T.wl : -1, pl, run: pl && T.run, fl: T.flat, lk: T.lk }; };
    const cov = new Uint8Array(G), wet = new Int16Array(G).fill(-1);
    for (const p of e.ports) for (let t = Math.max(0, p.t0 - 1); t <= Math.min(G - 1, p.t1 + 1); t++) cov[t] = 1;
    for (const s of e.wet) for (let t = Math.max(0, s.t0 - 1); t <= Math.min(G - 1, s.t1 + 1); t++) wet[t] = s.y;
    const P = [], Q = []; for (let t = 0; t < G; t++) { P.push(col(L - 1, u0 + t)); Q.push(col(L, u0 + t)); } tot.cols += 2 * G;
    const here = t => ax ? `${u0 + t}, ${L}` : `${L}, ${u0 + t}`;
    let run = { road: 0, wall: 0, lvl: 0, new: 0 };   // a finding is counted once per stretch, not per cell
    const once = (k, c, m) => { if (!c) { run[k] = 0; return; } if (!run[k]++) fail(k, m()); };
    for (let t = 0; t < G; t++) {
      const a = P[t], b = Q[t];
      // a line on both sides of the border crosses it: the record names it
      once('road', a.rd && b.rd && !cov[t], () => `${at}: a ${a.rd === 7 ? 'railway' : a.rd === 5 ? 'path' : 'road'} (${a.id}${b.id !== a.id ? ' / ' + b.id : ''}) is built on both sides at ${here(t)}, and the border names no port there`);
      // water: one level on both sides, no wall of water above a lower neighbour, none where the natural land is dry
      const wall = a.ws >= 0 && b.ws < 0 && b.h < a.ws - 1.5 || b.ws >= 0 && a.ws < 0 && a.h < b.ws - 1.5;
      once('wall', wall, () => `${at}: water stands as a wall at ${here(t)}: level ${Math.max(a.ws, b.ws)} beside dry ground at ${Math.round(a.ws >= 0 ? b.h : a.h)}`);
      // (running water on both sides, T.run, is one stream stepping down its slope: a cascade, whose falling sheet tools/spring.test.mjs
      // holds to the rule of no water beside air. Both sides read the one traced line, so there is nothing for them to disagree on)
      once('lvl', a.ws >= 0 && b.ws >= 0 && Math.abs(a.ws - b.ws) > 1 && !(a.run && b.run), () => `${at}: the water on the two sides stands at ${a.ws} and ${b.ws} at ${here(t)}`);
      // (a pool of a waterfall, its brook, a pond: laid by Terr.at, not in the record yet; held to one level on both sides above)
      once('new', (a.ws >= 0 && !a.pl || b.ws >= 0 && !b.pl) && wet[t] < 0, () => `${at}: water (level ${Math.max(a.ws, b.ws)}) at ${here(t)} where the natural land of the border is dry (ground ${a.h.toFixed(2)}/${b.h.toFixed(2)}, levelled ${+a.fl.toFixed(2)}/${+b.fl.toFixed(2)}${a.rd || b.rd ? ', on a road' : ''}${a.lk || b.lk ? ', on the road to town' : ''})`);
    }
    // the core of every port (both columns well inside the carriageway): each side has a surface at the port's height. A footpath on
    // the ground is the ground itself (it levels nothing): its two sides are within a step of each other.
    const nat = (a, u) => { const q = T.q; T.q = 0; const h = ax ? T.natC(u, a) : T.natC(a, u); T.q = q; return h; };
    const cl = A.Roads.cell(T, N, ax ? i : i - 1, ax ? j - 1 : j);
    for (const p of A.Edge.ports(cl.roads, ax, L, u0, u1, 2, cl.isl)) {
      let miss = 0, n = 0, wt = -1, wy = 0, ws = null;
      for (let t = p.t0; t <= p.t1; t++) {
        const y = A.Edge.y(p, t); n++;
        // (a cell of the port where both columns lie on another line is that line's: a footpath that runs into the carriageway of a
        // road beside the border ends under it, and the road has its own port there)
        if (P[t].rd && Q[t].rd && P[t].id !== p.id && Q[t].id !== p.id) { n--; continue; }
        // (a footpath along a border on a hillside: its two sides differ by what the natural land does there, and no more)
        if (p.k === 'foot' && !p.f) { const d = Math.abs(P[t].h - Q[t].h); if (d > 2 && d > Math.abs(nat(L - 1, u0 + t) - nat(L, u0 + t)) + 1) { miss++; if (wt < 0) { wt = t; wy = P[t].h; ws = Q[t]; } } continue; }
        for (const c of [P[t], Q[t]]) if (!c.sf.some(v => Math.abs(v - y) <= 1.5)) { miss++; if (wt < 0) { wt = t; wy = y; ws = c; } break; }
      }
      ok(!miss, 'port', () => `${at}: the ${p.k} ${p.id} (${['on the ground', 'a deck', 'a tunnel'][p.f]}) crosses at ${p.t0}…${p.t1}, but at ${miss} of ${n} cells one side has no surface at its height, e.g. at ${here(wt)}: the line at ${wy.toFixed(1)}, the column has ${ws.sf.map(v => v.toFixed(1)).join(', ')}`);
    }
  }
  // -- 4. the gates of the settlements of the area --
  for (let j = -R; j < R; j++) for (let i = -R; i < R; i++) {
    const s = A.Settle.cell(T, i, j).s; if (!s) continue;
    for (const g of A.Edge.gates(T, s)) {
      tot.gates++; if (g.k !== 'road') continue;
      // from the end of the road a car gets into the settlement: over steps of a cell at most (the columns around the gate, 4 ways)
      // it reaches a point 20 cells further in. A road that arrives above or below the streets is shut off by a step all round.
      const gx = Math.round(g.x), gz = Math.round(g.z), W = 30, S = 2 * W + 1, H = new Float32Array(S * S).fill(NaN), hs = (x, z) => { const k = (z - gz + W) * S + x - gx + W; if (isNaN(H[k])) { const h = T.at(x, z); H[k] = T.rdb > h ? T.rdb : h; } return H[k]; };
      const d0 = Math.hypot(g.x - s.x, g.z - s.z), seenC = new Uint8Array(S * S), st = [gx, gz]; let inn = false; seenC[W * S + W] = 1;
      while (st.length && !inn) { const z = st.pop(), x = st.pop(), h = hs(x, z); if (Math.hypot(x - s.x, z - s.z) <= d0 - 20) { inn = true; break; }
        for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + dx, nz = z + dz; if (Math.abs(nx - gx) > W || Math.abs(nz - gz) > W) continue; const k = (nz - gz + W) * S + nx - gx + W; if (seenC[k]) continue; if (Math.abs(hs(nx, nz) - h) <= 1.01) { seenC[k] = 1; st.push(nx, nz); } } }
      ok(inn, 'gate', () => `${name}: the road ${g.id} (class ${g.c}) ends at ${gx}, ${gz} at the height ${g.y} and no way without a step leads on into ${['the village', 'the town', 'the city'][s.kind]} at ${Math.round(s.x)}, ${Math.round(s.z)} (it stands at ${s.y})`);
    }
  }
  console.log(`${name}: ${list.length} borders in ${Math.round((performance.now() - tw) / 100) / 10} s`);
}
function diff(a, b) { const k = p => `${p.k} ${p.id} ${p.t0}…${p.t1}/${p.f}`, A = new Set(a.map(k)), B = new Set(b.map(k)); return 'only the cell: ' + ([...A].filter(x => !B.has(x)).slice(0, 3).join('; ') || 'none') + ' · only the border: ' + ([...B].filter(x => !A.has(x)).slice(0, 3).join('; ') || 'none'); }
console.log(`${WORLDS.length} worlds: ${tot.borders} borders, ${tot.ports} ports, ${tot.wet} stretches of water, ${tot.gates} gates, ${tot.cols} columns walked`);
// the ratchet (not with other seeds: the counts belong to the worlds of the list)
let over = 0;
if (!SEEDS && !WIDE) {
  for (const [k, n] of seen) { const lim = known[k] || 0; if (n > lim) { over += n - lim; console.log(`FAIL ${k}: ${n} found, ${lim ? 'more than the ' + lim + ' known (tools/seam.known.json)' : 'and none is allowed'}`); } }
  const kn = Object.keys(known).filter(k => known[k] > 0).map(k => `${k} ${seen.get(k) || 0} of at most ${known[k]}`); if (kn.length) console.log('known: ' + kn.join(' · '));
  if (process.env.UPDATE) { const next = {}; for (const k of Object.keys(known)) { const v = Math.min(known[k], seen.get(k) || 0); if (v > 0) next[k] = v; } fs.writeFileSync(FILE, JSON.stringify(next, null, 1) + '\n'); console.log('tools/seam.known.json lowered to', JSON.stringify(next)); }
  else if (Object.keys(known).some(k => (seen.get(k) || 0) < known[k])) console.log('fewer than known: UPDATE=1 lowers the ceilings');
} else over = bad;
console.log(over ? `${over} failure(s)` : 'OK', Math.round((performance.now() - t0) / 1000) + ' s'); process.exit(over ? 1 : 0);
