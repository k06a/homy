// The critic of the settlements: the plan of every village, town and city of a square (Settle.plan: the map of what each cell is),
// read as a resident and a driver would use it. It knows nothing of how a plan is grown (a grid, a weave, a village along a road).
//   town.cutoff — a piece of the streets (30 cells of carriageway or more) that no carriageway, car park or square joins to the rest:
//                 a car that is there never leaves, a car outside never comes
//   town.gate   — the streets of a settlement come within 6 cells of no road of the network: nothing drives in or out
//   town.blind  — a building farther than 150 cells (30 m) from every street, pavement, square, path and car park: nobody walks to its door
//   town.wet    — a street cell that lies under the water of its place
//   town.step   — between two street cells next to each other the ground jumps more than a wheel climbs (2 cells)
//   town.tree   — a tree of the wild stands on a carriageway or a car park of the plan
//   town.grown  — a tree of the wild stands inside the walls of a building
//   town.empty  — a settlement on the map with no building in its plan
//   town.stop   — the shelter of a bus stop (its posts, glass, bench and sign; the roof may hang over the kerb) stands on a carriageway
//                 of the plan: a wall across a street, where a street joins the one the stop serves
export const KINDS = ['town.cutoff', 'town.gate', 'town.blind', 'town.wet', 'town.step', 'town.empty', 'town.tree', 'town.grown', 'town.stop', 'town.throw'];
const PIECE = 30, DOOR = 150, STEP = 2;
export function run(K, C, sq) {
  const { W, T, L, ST } = K, SM = W.SM, Roads = W.Roads;
  const rr = sq.r || 0, x0 = (sq.gx - rr) * ST, z0 = (sq.gz - rr) * ST, x1 = (sq.gx + rr + 1) * ST, z1 = (sq.gz + rr + 1) * ST;
  for (const s of W.Settle.over(T, x0, z0, x1, z1, [])) {
    if (!(s.x >= x0 && s.x < x1 && s.z >= z0 && s.z < z1)) continue;
    let P; try { P = W.Settle.plan(L, s); } catch (e) { C.add('town.throw', s.x, s.z, `the plan of ${s.name} threw ${String(e && e.message || e).slice(0, 100)}`, 10); continue; }
    C.unit('settlements'); const S = P.S, m = P.m, N = S * S, name = `${['village', 'town', 'city'][s.kind] || 'place'} ${s.name}`, wx = i => P.ox + i % S, wz = i => P.oz + (i / S | 0);
    const drive = v => v === SM.ROAD || v === SM.LOT || v === SM.KEEP || v === SM.PLAZA, foot = v => drive(v) || v === SM.WALK || v === SM.PATH;
    // the pieces of what a car drives on (4 neighbours)
    const comp = new Int32Array(N), size = [0], roadIn = [0], at = [0], q = new Int32Array(N); let nc = 0, bld = 0, roads = 0;
    for (let i = 0; i < N; i++) { if (m[i] === SM.BLD) bld++; if (!drive(m[i]) || comp[i]) continue; nc++; let h = 0, t = 0, n = 0, r = 0, a = -1; q[t++] = i; comp[i] = nc;
      while (h < t) { const c = q[h++], x = c % S; n++; if (m[c] === SM.ROAD) { r++; if (a < 0) a = c; }
        if (x > 0 && !comp[c - 1] && drive(m[c - 1])) { comp[c - 1] = nc; q[t++] = c - 1; } if (x < S - 1 && !comp[c + 1] && drive(m[c + 1])) { comp[c + 1] = nc; q[t++] = c + 1; }
        if (c >= S && !comp[c - S] && drive(m[c - S])) { comp[c - S] = nc; q[t++] = c - S; } if (c < N - S && !comp[c + S] && drive(m[c + S])) { comp[c + S] = nc; q[t++] = c + S; } }
      size.push(n); roadIn.push(r); at.push(a); roads += r; }
    C.unit('street cells', roads);
    if (!bld) { C.add('town.empty', s.x, s.z, `${name}: no building in its plan`, 3); continue; }
    let main = 0; for (let k = 1; k <= nc; k++) if (roadIn[k] > roadIn[main]) main = k;
    for (let k = 1; k <= nc; k++) if (k !== main && roadIn[k] >= PIECE) C.add('town.cutoff', wx(at[k]), wz(at[k]), `${name}: ${roadIn[k]} cells of streets joined to the rest by no carriageway (the rest: ${roadIn[main]} cells)`, 2 + roadIn[k] / 200);
    const net = (x, z) => { T.q = 0; T.dk = null; T.at(x, z); return !!(T.rd && T.rd !== 5 && T.rd !== 7 && T.rdr) || Roads.on(T, x, z, 2, false); };   // a road of the network here (as the land answers)
    // the gate: a cell of the main piece on a road of the network (or on its corridor kept in the plan)
    if (main && Roads.ok(T)) { const g = new Uint8Array(N), lane = v => drive(v) || v === SM.PATH; let h = 0, t = 0, gate = false, k = 0;
      for (let i = 0; i < N; i++) if (comp[i] === main) { g[i] = 1; q[t++] = i; }
      while (h < t && !gate) { const c = q[h++], x = c % S; if (m[c] === SM.KEEP || k++ % 3 === 0 && (net(wx(c), wz(c)) || net(wx(c) + 6, wz(c)) || net(wx(c) - 6, wz(c)) || net(wx(c), wz(c) + 6) || net(wx(c), wz(c) - 6))) { gate = true; break; }
        for (const o of [x > 0 ? c - 1 : -1, x < S - 1 ? c + 1 : -1, c - S, c + S]) if (o >= 0 && o < N && !g[o] && lane(m[o])) { g[o] = 1; q[t++] = o; } }
      if (!gate) C.add('town.gate', s.x, s.z, `${name}: neither its ${roadIn[main]} cells of streets nor the lanes that leave them come within 6 cells of a road of the network`, 6); }
    // the doors: how far every cell is from something a foot goes on (through anything, up to DOOR + 1 steps)
    { const d = new Uint16Array(N); let h = 0, t = 0; for (let i = 0; i < N; i++) if (foot(m[i])) { d[i] = 1; q[t++] = i; }
      while (h < t) { const c = q[h++], x = c % S, v = d[c]; if (v > DOOR) continue; if (x > 0 && !d[c - 1]) { d[c - 1] = v + 1; q[t++] = c - 1; } if (x < S - 1 && !d[c + 1]) { d[c + 1] = v + 1; q[t++] = c + 1; } if (c >= S && !d[c - S]) { d[c - S] = v + 1; q[t++] = c - S; } if (c < N - S && !d[c + S]) { d[c + S] = v + 1; q[t++] = c + S; } }
      const seen = new Uint8Array(N); let houses = 0;
      for (let i = 0; i < N; i++) { if (m[i] !== SM.BLD || seen[i]) continue; houses++; let hh = 0, tt = 0, near = false, n = 0; const q2 = []; q2.push(i); seen[i] = 1;
        while (hh < q2.length) { const c = q2[hh++], x = c % S; n++; if (d[c]) near = true; for (const o of [x > 0 ? c - 1 : -1, x < S - 1 ? c + 1 : -1, c - S, c + S]) if (o >= 0 && o < N && !seen[o] && m[o] === SM.BLD) { seen[o] = 1; q2.push(o); } }
        if (!near && n >= 16) C.add('town.blind', wx(i), wz(i), `${name}: a building of ${n} cells more than ${DOOR} cells from every street, pavement, path and square`, 1 + n / 100); }
      C.unit('buildings', houses); }
    // the wild in the plan: a tree of the forest on a carriageway or inside the walls of a building
    { let st = 0, sa = null, bt = 0, ba = null, n = 0; const cell = (x, z) => { const i = Math.floor(x) - P.ox, j = Math.floor(z) - P.oz; return i < 0 || j < 0 || i >= S || j >= S ? 0 : m[j * S + i]; };
      for (const t of T.smalls(P.ox, P.oz, P.ox + S, P.oz + S, []).concat(T.giants(P.ox, P.oz, P.ox + S, P.oz + S, []))) { n++; const v = cell(t.x, t.z); if (v === SM.ROAD || v === SM.LOT) { st++; sa = sa || [t.x, t.z]; } else if (v === SM.BLD) { bt++; ba = ba || [t.x, t.z]; } }
      C.unit('wild trees in plans', n);
      if (st) C.add('town.tree', sa[0], sa[1], `${name}: ${st} trees of the wild on its carriageways and car parks`, 1 + st / 5);
      if (bt) C.add('town.grown', ba[0], ba[1], `${name}: ${bt} trees of the wild inside its buildings`, 1 + bt / 5); }
    // the ground of the streets: under water, a step between neighbours (every second cell)
    { const hs = new Float32Array(N).fill(NaN), wl0 = W.getWL(); let wet = 0, wa = null, step = 0, sa = null, sd = 0;
      for (let j = 0; j < S; j += 2) for (let i = 0; i < S; i += 2) { const c = j * S + i; if (m[c] !== SM.ROAD) continue; T.q = 0; T.dk = null; const y = T.at(P.ox + i, P.oz + j); hs[c] = y; if (T.tn || T.rtn || T.dk && T.dk.length) { hs[c] = NaN; continue; }
        if (y < Math.max(T.pool || 0, wl0) - .5) { wet++; wa = wa || [P.ox + i, P.oz + j]; }
        for (const o of [i >= 2 ? c - 2 : -1, j >= 2 ? c - 2 * S : -1]) if (o >= 0 && hs[o] === hs[o] && Math.abs(hs[o] - y) > 2 * STEP) { step++; if (Math.abs(hs[o] - y) > sd) { sd = Math.abs(hs[o] - y); sa = [P.ox + i, P.oz + j]; } } }
      if (wet) C.add('town.wet', wa[0], wa[1], `${name}: ${wet * 4} cells of its streets under water`, 2 + wet / 50);
      if (step) C.add('town.step', sa[0], sa[1], `${name}: ${step} places where the ground of a street jumps (up to ${sd.toFixed(1)} cells over two cells)`, 1 + sd / 2 + step / 50); }
    // the shelters of the bus stops (Settle A.stop: what stands on the ground lies 5 cells before and 7 after the stop along the street, on its line and 1 behind)
    for (const b of P.stops || []) { C.unit('bus stops'); let on = 0;
      for (let a = -5; a <= 7; a++) for (let d = 0; d <= 1; d++) { const x = b.hz ? b.x + a : b.x + d * b.sg, z = b.hz ? b.z + d * b.sg : b.z + a, i = x - P.ox, j = z - P.oz, v = i >= 0 && j >= 0 && i < S && j < S ? m[j * S + i] : 0; if (v === SM.ROAD || v === SM.LINE) on++; }
      if (on) C.add('town.stop', b.x, b.z, `${name}: the shelter of a bus stop stands on ${on} cells of a carriageway`, 3 + on / 10); }
  }
}
