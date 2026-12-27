// The roads of a cell of the land (Roads.candCell): every road between two places whose bank comes into the cell is in its list, the list is
// the same whatever was asked before, and a road is not made for a cell that its line can not reach (Roads.segBox against brute force).
//   node tools/candcell.test.mjs
import { game } from './gen/load.mjs';
let bad = 0; const fail = m => { bad++; if (bad < 12) console.log('FAIL', m); };
const W = await game(), { Roads, ST_G, RD_CLS } = W;
{ // the distance of a segment from a rectangle: 400 of them against 2000 points along the segment
  let s = 7; const rnd = () => (s = s * 16807 % 2147483647) / 2147483647, q = () => Math.round(rnd() * 200 - 100);
  for (let i = 0; i < 400; i++) {
    const p = [q(), q(), i % 9 ? q() : 0, i % 7 ? q() : 0]; if (i % 9 === 0) p[2] = p[0]; if (i % 7 === 0) p[3] = p[1];
    const x0 = q(), z0 = q(), x1 = x0 + 1 + rnd() * 80, z1 = z0 + 1 + rnd() * 80; let m = 1e9;
    for (let k = 0; k <= 2000; k++) { const x = p[0] + (p[2] - p[0]) * k / 2000, z = p[1] + (p[3] - p[1]) * k / 2000; m = Math.min(m, Math.hypot(Math.max(x0 - x, 0, x - x1), Math.max(z0 - z, 0, z - z1))); }
    const d = Roads.segBox(...p, x0, z0, x1, z1); if (Math.abs(d - m) > .2) fail(`segment ${p} and the rectangle ${[x0, z0, x1, z1].map(Math.round)}: ${d.toFixed(2)}, by hand ${m.toFixed(2)}`);
  }
}
let cells = 0, roads = 0, boxed = 0;
for (const [seed, relief, gx0, gz0] of [[4242, [], 0, 4], [20261129, ['canyon'], 20, -30], [777, ['volcano', 'canyon'], -12, 9]]) {
  const mk = () => { const T = new W.Terr(seed, 120, 140, { site: ['town'], gw: W.GENV.gw, relief }); return [T, Roads.init(T)]; };
  const n = 4, [T, N] = mk(), lists = new Map(), keys = L => L.filter(r => !r.rail).map(r => r.key).join(' ');
  for (let gz = gz0; gz < gz0 + n; gz++) for (let gx = gx0; gx < gx0 + n; gx++) lists.set(gx + ',' + gz, Roads.candCell(T, N, gx, gz, true));
  // every road of the places around, made: does its bank come into the cell
  const all = []; for (let gz = gz0 - 4; gz < gz0 + n + 4; gz++) for (let gx = gx0 - 4; gx < gx0 + n + 4; gx++) for (const e of Roads.own(T, N, gx, gz)) all.push(Roads.edge(T, N, e));
  for (const [k, L] of lists) {
    const [gx, gz] = k.split(',').map(Number), x0 = gx * ST_G, z0 = gz * ST_G, x1 = x0 + ST_G, z1 = z0 + ST_G, S = new Set(L); cells++; roads += L.length;
    for (const r of all) {
      if (S.has(r)) continue; if (r.x0 <= x1 && r.x1 >= x0 && r.z0 <= z1 && r.z1 >= z0) boxed++;
      const e = RD_CLS[r.cls].w + RD_CLS[r.cls].sk + 3;
      for (let i = 0; i < r.n; i++) if (r.px[i] > x0 - e && r.px[i] < x1 + e && r.pz[i] > z0 - e && r.pz[i] < z1 + e) { fail(`${seed}: the road ${r.key} comes into the cell ${k} and is not in its list`); break; }
    }
  }
  // asked the other way round, and after every road is made
  const [T2, N2] = mk(); for (const [k, L] of [...lists].reverse()) { const [gx, gz] = k.split(',').map(Number); if (keys(Roads.candCell(T2, N2, gx, gz, true)) !== keys(L)) fail(`${seed}: the list of the cell ${k} hangs on what was asked before`); }
  N._cc0.clear(); for (const [k, L] of lists) { const [gx, gz] = k.split(',').map(Number); if (keys(Roads.candCell(T, N, gx, gz, true)) !== keys(L)) fail(`${seed}: the list of the cell ${k} hangs on which roads are made`); }
}
console.log(bad ? `${bad} failure(s)` : `candcell: ok, ${roads} roads in the lists of ${cells} cells, ${boxed} left out though the box about them touches the cell`); process.exit(bad ? 1 : 0);
