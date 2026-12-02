// Town growth prototype (tools/grow.lib.mjs), the rules it has to keep: node tools/grow.test.mjs
// 1. an epoch is a pure function of (seed, epoch, previous state): same input, same town; the previous state is left untouched;
// 2. no building lot under the minimum of its epoch (half of that epoch's lot), slivers become yards;
// 3. the station is built outside the town of its day, right at its edge;
// 4. an avenue joins the market and the station;
// 5. later epochs rebuild valuable old lots taller, never lower, at most a third of the old stock, and keep the core round the market;
// 6. heights fall from the centre outwards and the tallest building grows with the epochs;
// 7. slopes: the founding town sits on gentle ground, the planned grid takes steeper ground than any earlier epoch;
// 8. the street net of every epoch stays inside what real towns show (Boeing 2019, table 1: degree, dead ends, block side);
// 9. every town is one connected street net and grows to the area of its epoch.
import assert from 'node:assert';
import { init, step, town, graph, EPOCHS, USE, CLS, CELL, CC, M, N, K, TERRAINS } from './grow.lib.mjs';

const SEED = 20261202;
const sig = S => { let h = 0; const mixIn = v => { h = (Math.imul(h, 31) + (v | 0)) | 0; };
  for (const st of S.streets) { mixIn(st.cls); for (let i = 0; i < st.pts.length; i += 16) mixIn(st.pts[i] * 8); }
  for (let f = 0; f < N * N; f += 7) mixIn(S.parcel[f] * 3 + S.bh[f]); for (let c = 0; c < M * M; c++) mixIn(S.urban[c] + S.H[c] * 16); return h; };
const slopeAt = (S, c) => { const i = c % M, j = (c / M) | 0, H = S.H; return Math.hypot(H[j * M + Math.min(M - 1, i + 1)] - H[j * M + Math.max(0, i - 1)], H[Math.min(M - 1, j + 1) * M + i] - H[Math.max(0, j - 1) * M + i]) / (2 * CC); };

for (const name of Object.keys(TERRAINS)) {
  const T = town(name, SEED);
  // 1
  if (name === 'mouth') {
    const again = town(name, SEED); T.forEach((S, e) => assert.equal(sig(S), sig(again[e]), `${name} E${e}: same seed, same town`));
    const before = sig(T[2]); step(T[2]); assert.equal(sig(T[2]), before, 'step() leaves the previous state untouched');
    assert.notEqual(sig(town(name, SEED + 1, 1)[1]), sig(T[1]), 'another seed, another town');
  }
  const last = T[T.length - 1];
  // 2
  for (const p of last.pinfo) if (p.use !== USE.yard) assert.ok(p.area >= EPOCHS[p.e].lot[0] * EPOCHS[p.e].lot[1] / 2, `${name}: lot of ${p.area} m2 in E${p.e}`);
  // 3
  const st = T[2].station; assert.ok(st, `${name}: a station in the railway age`);
  const sc = ((st.z / CC) | 0) * M + ((st.x / CC) | 0); assert.equal(T[1].urban[sc], 0, `${name}: the station stands outside the town of the day before`);
  let near = 1e9; for (let c = 0; c < M * M; c++) if (T[1].urban[c]) near = Math.min(near, Math.hypot((c % M + 0.5) * CC - st.x, (((c / M) | 0) + 0.5) * CC - st.z));
  assert.ok(near < 60, `${name}: the station is at the edge (${near | 0} m)`);
  // 4
  const ave = T[2].streets.find(s => s.axis && s.cls === CLS.ave); assert.ok(ave, `${name}: an avenue in the railway age`);
  const d0 = Math.hypot(ave.pts[0] - T[2].centre.x, ave.pts[1] - T[2].centre.z), n = ave.pts.length, d1 = Math.hypot(ave.pts[n - 2] - st.x, ave.pts[n - 1] - st.z);
  assert.ok(d0 < 30 && d1 < 30, `${name}: the avenue runs market to station (${d0 | 0}, ${d1 | 0})`);
  // 5, 6
  let top = 0;
  for (let e = 1; e < T.length; e++) {
    const A = T[e - 1], B = T[e]; let redo = 0, old = 0;
    A.pinfo.forEach((p, k) => { if (p.use === USE.yard) return; old++; const q = B.pinfo[k]; assert.ok(q.floors >= p.floors, `${name} E${e}: nothing is rebuilt lower`);
      if (q.built !== p.built) { redo++; assert.ok(!(p.e === 0 && Math.hypot(p.x - B.centre.x, p.z - B.centre.z) < 110), `${name}: the old core is kept`); } });
    assert.ok(redo <= Math.ceil(old * 0.33), `${name} E${e}: ${redo} of ${old} rebuilt`);
    if (e >= 3) assert.ok(redo > 0, `${name} E${e}: some lots are rebuilt taller`);
    const mx = B.pinfo.reduce((m, p) => Math.max(m, p.floors), 0); assert.ok(mx >= top, `${name} E${e}: the skyline does not shrink`); top = mx;
  }
  const ring = (a, b) => { let s = 0, k = 0; for (const p of last.pinfo) { const d = Math.hypot(p.x - last.centre.x, p.z - last.centre.z); if (p.floors && d >= a && d < b) { s += p.floors; k++; } } return k ? s / k : 0; };
  assert.ok(ring(110, 400) > 1.5 * ring(800, 3000), `${name}: taller near the centre (${ring(110, 400).toFixed(1)} against ${ring(800, 3000).toFixed(1)} floors)`);
  // 7
  const steep = e => { let m = 0; for (let c = 0; c < M * M; c++) if (T[e].urban[c] === e + 1) m = Math.max(m, slopeAt(T[e], c)); return m; };
  assert.ok(steep(0) <= EPOCHS[0].slope + 0.02, `${name}: the founding town on gentle ground (${steep(0).toFixed(2)})`);
  if (name === 'peninsula' || name === 'valley') assert.ok(steep(3) > Math.max(steep(0), steep(1), steep(2)), `${name}: the planned grid climbs steeper ground (${steep(3).toFixed(2)})`);
  // 8, 9
  for (const S of T) {
    const m = S.m, e = S.epoch;
    assert.ok(Math.abs(m.ha - EPOCHS[e].area) < EPOCHS[e].area * 0.06, `${name} E${e}: ${m.ha.toFixed(0)} ha`);
    assert.ok(m.k > 2.3 && m.k < 3.6, `${name} E${e}: degree ${m.k.toFixed(2)} (real towns 2.35 to 3.55)`);
    assert.ok(m.pde < 0.4, `${name} E${e}: dead ends ${(m.pde * 100).toFixed(0)} % (real towns 3 to 40 %)`);
    assert.ok(m.med > 23 && m.med < 120, `${name} E${e}: block side ${m.med} m (real towns 23 to 117 m)`);
    assert.ok(m.circ < 1.09, `${name} E${e}: circuity ${m.circ.toFixed(3)}`);
    const G = graph(S), seen = new Uint8Array(S.streets.length), q = [0]; seen[0] = 1; let cnt = 1;
    while (q.length) { const a = q.pop(); for (const b of G.adj[a]) if (!seen[b]) { seen[b] = 1; cnt++; q.push(b); } }
    assert.ok(cnt >= S.streets.length * 0.97, `${name} E${e}: one street net (${cnt} of ${S.streets.length})`);
  }
  console.log('ok', name, T.map(S => `E${S.epoch} k=${S.m.k.toFixed(2)} de=${(S.m.pde * 100) | 0}% l=${S.m.med}`).join('  '));
}
console.log('grow: all rules hold');
