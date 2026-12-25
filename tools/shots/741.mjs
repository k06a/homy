// Build 741: what belongs to a yard keeps its way in, and the corners of a road are arcs (tools/yardway.test.mjs, tools/roadturn.test.mjs).
// All in the critics' world 987654321: the farm of Haardrecht (79_bldg.js FARM_GATE_GW), a house on stilts of Bay Soleil (37_estate.js
// GATE_BACK_GW), the road past the corner of an airfield (35_roads.js RD_TURN_GW).
import { game, view, LOAD } from './lib.mjs';
const P = { site: ['mount'], town: 2, furnish: false };
// the first farm of the settlements round the home, looked at from before its gate, over the trees of the street
const FARM = `G => { const T = G.Walk.w.T; for (const s of G.Settle.over(T, -6000, -6000, 6000, 6000, [])) { const P = G.Settle.plan(G.Walk.w, s), q = (P.place || []).find(p => p.k === 'farm'); if (!q) continue;
  const mx = (q.x0 + q.x1) / 2, mz = (q.z0 + q.z1) / 2, v = P.bld.map(b => b.vols[0]).find(v => v && v.h === 16 && v.x0 >= q.x0 && v.x1 <= q.x1 && v.z0 >= q.z0 && v.z1 <= q.z1); if (!v) continue;
  const bx = (v.x0 + v.x1) / 2, bz = (v.z0 + v.z1) / 2, d = [[0, 1], [0, -1], [1, 0], [-1, 0]].map(([x, z]) => [x, z, x ? (x > 0 ? q.x1 - v.x1 : v.x0 - q.x0) : (z > 0 ? q.z1 - v.z1 : v.z0 - q.z0)]).filter(e => e[0] ? q.x1 - q.x0 < q.z1 - q.z0 : q.x1 - q.x0 > q.z1 - q.z0).sort((a, b) => a[2] - b[2])[0];
  console.log('farm', s.name, JSON.stringify(q), JSON.stringify([v.x0, v.z0, v.x1, v.z1, v.door]), d.join()); return [bx + d[0] * 62, bz + d[1] * 62, s.y + 48, Math.atan2(-d[0], -d[1]), -.62]; } return [0, 0, 200, 0, -1]; }`.replace(/\n/g, ' ');
const GATE = 'G => [-2867, -2624, G.Walk.w.T.at(-2867, -2637) + 22, Math.PI, -.7]', ROAD = 'G => [5270, -1330, G.Walk.w.T.at(5340, -1470) + 170, 2.55, -.8]';
export default {
  start: [...game(P, 987654321), '(()=>{ G.Fp.on = false; return 1 })()', ...view(FARM, 0, 60000), LOAD],
  shots: [
    { name: 'barn-behind-the-gate', note: 0, title: '🚜 The barn of a farm stands inside its fence, its door looks out of the gate', steps: [...view(FARM, 0, 30000), LOAD] },
    { name: 'gate-clear-of-the-stairs', note: 1, title: '🏝️ The gate of a house on stilts folds back from the stairs', steps: [...view(GATE, 0, 60000), LOAD] },
    { name: 'road-round-the-airfield', note: 2, title: '🛣️ A road turns round the corner of an airfield in an arc', steps: [...view(ROAD, 0, 60000), LOAD] },
  ],
};
