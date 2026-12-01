// The road network between settlements (35_roads.js): its edges join every settlement of a 15 × 15 cells area (24 km across) into one
// net, so every village can be driven to from every city. The edges are taken from a wider area; a piece that reaches into it may join the
// rest further out, so only a piece shut inside the area fails.
// The nets of the higher classes alone (roads between towns, motorways between cities) are measured and listed, not checked: the rule
// that builds them may leave a town reachable only through a village.
import { land, seeds, many } from './lib.mjs';
export async function run(R, W) {
  const RD = W.Roads, S = W.Settle, A = 7, M = 3; let all = 0, edges = 0; const lv = [0, 0, 0];
  for (const [i, seed] of seeds(many(5), 9).entries()) {
    const w = land(W, { seed, site: i % 2 ? ['town', 'forest'] : 'any' }), T = w.L.T;
    if (!RD.ok(T)) { R.fail(`seed ${seed}: the road network is off for this world (gw ${T.gw})`); continue; }
    const N = T._rn || RD.init(T), nodes = new Map(), E = [];
    for (let gz = -A - M; gz <= A + M; gz++) for (let gx = -A - M; gx <= A + M; gx++) { if (S.kmax(T, gx, gz) < 0) continue; const s = S.cell(T, gx, gz).s; if (s) nodes.set(s, [gx, gz]); }
    for (let gz = -A - M; gz <= A + M; gz++) for (let gx = -A - M; gx <= A + M; gx++) for (const e of RD.own(T, N, gx, gz)) E.push(e);
    const net = (min, cls) => { const p = new Map(), f = a => { while (p.get(a) !== a) { p.set(a, p.get(p.get(a))); a = p.get(a); } return a; };
      for (const s of nodes.keys()) if (s.kind >= min) p.set(s, s); for (const e of E) if (e.cls >= cls && p.has(e.a) && p.has(e.b)) p.set(f(e.a), f(e.b));
      // pieces of the net with a settlement in the inner area; a piece that also reaches the outer ring may go on beyond it, so it is set aside
      const c = new Map(); for (const [s, [gx, gz]] of nodes) { if (s.kind < min) continue; const r = f(s); if (!c.has(r)) c.set(r, { in: [], out: 0 }); const q = c.get(r); if (Math.abs(gx) <= A && Math.abs(gz) <= A) q.in.push(s); else q.out++; }
      const P = [...c.values()].filter(q => q.in.length).sort((a, b) => b.in.length - a.in.length); return [P[0].in, ...P.slice(1).filter(q => !q.out).map(q => q.in)]; };
    const C = net(0, 1); all += [...nodes.keys()].length; edges += E.length;
    for (const piece of C.slice(1)) R.fail(`seed ${seed}: ${piece.length} settlement(s) have no road to the rest: ${piece.slice(0, 4).map(s => ['village', 'town', 'city'][s.kind] + ' at ' + Math.round(s.x) + ',' + Math.round(s.z)).join('; ')}`);
    lv[0] += C.length; lv[1] += net(1, 2).length; lv[2] += net(2, 3).length;
    // every edge joins two different settlements and is not longer than the rule allows
    for (const e of E) R.ok(e.a !== e.b && e.d <= 1600 * 3.2, `seed ${seed}: the road ${e.key} joins a settlement to itself or is too long (${Math.round(e.d)} cells)`);
  }
  R.log(`${all} settlements, ${edges} roads; nets per world (all / towns and cities / cities): ${lv.map(n => (n / many(5)).toFixed(1)).join(' / ')}`);
}
