// Towns that grow (src/game/34_weave.js, GENV.gw WEAVE_GW). Anton (2026-12-02): towns look thoughtless and alike, a regular circle of straight lines. The defect, as numbers (run with GW=<WEAVE_GW − 1> to see the old generator fail them):
//   1. every town was levelled as a disc: the levelled ground of a town must follow what was built (roundness, tools/weave.lib.mjs)
//   2. one template per town, straight lines: the streets of the towns must differ in order φ (Boeing 2019), share of bent streets,
//      T vs X junctions, and no two towns may come out alike
// and the rules of the generator:
//   3. deterministic: the same record twice and from a fresh world; plain data
//   4. streets stay on the town's land (not over water, inside R), every street is joined to the network
//   5. the traditions are what they say: a planned grid is ordered, a medina has dead ends and no order, a star has its avenues
//   6. cost: the record of a city in well under the old plan's time. Measured as work, not by the wall clock (tools/cost.mjs: processor
//      time in units of a gauge): the limit of 150 ms was missed on a loaded runner of the merge queue (173 ms) by a record that takes 74
//      The record alone, with the net of roads, railways and paths round the town made before it: what the net costs whoever asks first is
//      the matter of tools/cone.test.mjs (printed here too), and grew the figure to 270 ms while the record itself took 120
// Anton (2026-12-02, City Bonnieux): more roads than cars, far too many streets for so small a town. Towns to the measure
// of real small towns (WVS_GW; run with GW=<WVS_GW − 1> to see the old generator fail 7 and 8):
//   7. asphalt (roadway and lines) is at most a quarter of the town's ground on average (it was 31 %; a small historic town is 15-25 %)
//   8. a house stands on a street: at most 5 % of the buildings lie more than 6 m (30 cells) from a street, walk, square or path
//   9. the street networks measure like real cities of the same tradition (Boeing 2019, tools/weave.real.mjs): mean degree inside the
//      range of the group, dead ends no more than in any of the 100 cities, planned towns more four-way and of a higher degree than grown ones
//  10. every road that comes in reaches a street of its town (seed 20261129 at WEAVE_GW: 13 of 31 roads stopped 130-544 cells short, so the
//      cars of Urban.gate found no street and dead-ended; run with GW=<WVS_GW − 1> to see it)
//  11. every street lies on the ground its town levels (the field of Vill.d; the plan of the town draws a street only there). At WVS_GW
//      the way of a road that comes in could run along the very edge of the town, past where its ground ends: the plan left those pieces
//      out, so the road in was cut off from the streets (seed 20261139 Millworth: 437 cells of such street, Manahana 125; the navigator
//      then crossed the town over the street mask, tools/navi.test.mjs). Run with GW=<WV_RIM_GW − 1> to see how much
//  12. a town keeps what it grew: the streets it made hang together as one network with the avenue from home. A star city with the
//      avenue lost every street but the avenue (the axes of a star start at the edge of the square, the avenue is one straight piece of
//      two points, and what hangs together was told from the nearest point of the nearest street alone: seed 20261140, Gouhuizen, 22
//      streets made and 1 kept, both its roads left without a street). Run with GW=<WV_BODY_GW − 1> to see it
//   node tools/weave.test.mjs            (about 2 min; FULL=1 every culture × kind × 3 seeds)
import { load as loadCity, fakeLand, town } from './city.mjs';
import { load as loadWorld } from './roads.mjs';
import { towns } from './weave.mjs';
import { stats, roundness, fromSegs, graph, phiFloor } from './weave.lib.mjs';
import { REAL, range } from './weave.real.mjs';
import { meter } from './cost.mjs';
import { GW as GENV_GW } from './genv.mjs';
const RIM_TOL = 1;   // (cells: the field is sampled on a grid)

const GW = +(process.env.GW || GENV_GW), FULL = !!process.env.FULL;
let fails = 0; const fail = m => { fails++; console.log('FAIL', m); }, ok = (c, m) => { if (!c) fail(m); };
const med = a => { const b = a.slice().sort((x, y) => x - y); return b[Math.floor(b.length / 2)]; }, mean = a => a.reduce((s, v) => s + v, 0) / (a.length || 1);
const sd = a => { const m = mean(a); return Math.sqrt(mean(a.map(v => (v - m) ** 2))); };

// ---- 1, 2: the plans of towns of every culture (flat land, no roads: what the generator itself makes) ----
{
  process.env.GW = String(GW);
  const X = loadCity(), F = [];
  const cus = X.CULT.map(c => c.id), seeds = FULL ? [3, 5, 8] : [5];
  const t0 = performance.now();
  for (const cu of cus) for (const kind of [1, 2]) for (const seed of seeds) {
    if (!FULL && (cus.indexOf(cu) + kind) % 2) continue;   // half of the culture × kind pairs
    const C = X.CULT.find(c => c.id === cu), L = fakeLand(X), s = town(X, L, { style: C.f, cu, kind, layout: X.ST_LAYOUTS[kind][(cus.indexOf(cu) + seed) % 4], seed: seed * 101 + kind + cus.indexOf(cu) * 7919 });
    const P = X.Settle.plan(L, s), st = s.wv ? s.wv.st : fromSegs(P.sg);
    const m = stats(st, { edge: (x, z) => s.wv ? X.Vill.d(s.wv, x, z) > -40 : Math.hypot(x - s.x, z - s.z) > s.R - 60 });
    m.round = s.wv ? roundness((x, z) => X.Vill.d(s.wv, x, z) <= 0, s.x, s.z, s.R) : 1;   // before WEAVE_GW the town was levelled as a disc (Settle.pad)
    m.id = `${cu} k${kind} s${seed}` + (s.wv ? ` ${s.wv.tr.core}+${s.wv.tr.ext}` : ` ${s.layout}`); F.push(m);
    // 7: the share of the town's ground under asphalt; 8: how far each building lies from the way in front of it
    const SM = X.SM, c = {}; let tot = 0;
    for (let z = 0; z < P.S; z += 2) for (let x = 0; x < P.S; x += 2) { const v = P.m[z * P.S + x], inT = s.wv ? X.Vill.d(s.wv, P.ox + x, P.oz + z) <= 0 : Math.hypot(x - s.R, z - s.R) < s.R - 10; if (!inT && !v) continue; tot++; c[v] = (c[v] || 0) + 1; }
    m.asph = ((c[SM.ROAD] || 0) + (c[SM.LINE] || 0)) / (tot || 1);
    const D = X.Weave.front(P.m, P.S, [SM.ROAD, SM.LINE, SM.WALK, SM.PLAZA, SM.PATH]), at = (x, z) => { const u = x - P.ox, w = z - P.oz; return u >= 0 && w >= 0 && u < P.S && w < P.S ? D[w * P.S + u] : 1e9; };
    m.nb = P.bld.length; m.far = 0;
    for (const b of P.bld) { let d = 1e9; for (let x = b.x0; x <= b.x1; x++) d = Math.min(d, at(x, b.z0), at(x, b.z1)); for (let z = b.z0; z <= b.z1; z++) d = Math.min(d, at(b.x0, z), at(b.x1, z)); if (d > 30) m.far++; }
    // 9: the graph of the streets (crossings, T-ends and dead ends as nodes)
    if (s.wv) { m.g = graph(s.wv.st, { edge: (x, z) => X.Vill.d(s.wv, x, z) > -40 }); m.grp = s.wv.tr.core === 'medina' ? 'medina' : s.wv.tr.core === 'burg' || s.wv.tr.core === 'strip' ? 'organic' : 'planned'; }
  }
  const ms = (performance.now() - t0) / F.length;
  const R = F.map(m => m.round), P = F.map(m => m.phi), Bn = F.map(m => m.bent);
  console.log(`plans: ${F.length} towns, ${ms.toFixed(0)} ms each · round median ${med(R).toFixed(2)} max ${Math.max(...R).toFixed(2)} · φ mean ${mean(P).toFixed(2)} sd ${sd(P).toFixed(2)} · bent mean ${mean(Bn).toFixed(2)} · T ${mean(F.map(m => m.T)).toFixed(2)} X ${mean(F.map(m => m.X)).toFixed(2)} dead ${mean(F.map(m => m.dead)).toFixed(2)}`);
  ok(med(R) < .9, `1: the towns are levelled as discs (median roundness ${med(R).toFixed(2)}, must be < 0.9)`);
  for (const m of F) if (m.round > .97 && process.env.V) console.log("  round:", m.id, m.round.toFixed(2));
  ok(R.filter(r => r > .97).length <= F.length * .1, `1: ${R.filter(r => r > .97).length} of ${F.length} towns are round (> 0.97)`);
  ok(sd(P) >= .15, `2: the order of the streets hardly differs between towns (φ sd ${sd(P).toFixed(2)}, must be ≥ 0.15)`);
  ok(P.filter(v => v > .6).length >= F.length * .1 && P.filter(v => v < .3).length >= F.length * .1, `2: too few ordered (φ > 0.6: ${P.filter(v => v > .6).length}) or organic (φ < 0.3: ${P.filter(v => v < .3).length}) towns of ${F.length}`);
  ok(mean(Bn) >= .4, `2: straight lines: only ${(mean(Bn) * 100).toFixed(0)} % of the street length bends (must be ≥ 40 %)`);
  ok(Bn.filter(v => v < .15).length <= F.length * .25, `2: ${Bn.filter(v => v < .15).length} of ${F.length} towns are all straight lines`);
  // no two towns alike: the distance to the nearest other town in the measures (φ, bent, T, X, dead, round)
  const vec = m => [m.phi, m.bent, m.T, m.X, m.dead, m.round];
  let twins = 0; for (let i = 0; i < F.length; i++) { let bd = 9; for (let j = 0; j < F.length; j++) if (i !== j) bd = Math.min(bd, Math.hypot(...vec(F[i]).map((v, k) => v - vec(F[j])[k]))); if (bd < .03) { twins++; if (twins < 4) console.log('  twin:', F[i].id); } }
  ok(twins <= F.length * .1, `2: ${twins} of ${F.length} towns have a twin (measures within 0.03)`);
  // 7, 8
  const A = F.map(m => m.asph), nb = F.reduce((t, m) => t + m.nb, 0), far = F.reduce((t, m) => t + m.far, 0);
  console.log(`asphalt: mean ${(mean(A) * 100).toFixed(1)} % max ${(Math.max(...A) * 100).toFixed(0)} % · buildings ${nb}, ${far} (${(far / nb * 100).toFixed(1)} %) farther than 6 m from a street`);
  for (const m of F) if (m.asph > .33) console.log('  asphalt:', m.id, (m.asph * 100).toFixed(0), '%');
  ok(mean(A) <= .25, `7: more roads than town: asphalt is ${(mean(A) * 100).toFixed(1)} % of the towns' ground on average (must be ≤ 25 %)`);
  ok(A.filter(a => a > .33).length <= F.length * .05, `7: ${A.filter(a => a > .33).length} of ${F.length} towns are more than a third asphalt`);
  ok(far <= nb * .05, `8: ${far} of ${nb} buildings stand off the streets (> 6 m, must be ≤ 5 %)`);
  // 9
  const G = F.filter(m => m.g), deMax = Math.max(...Object.values(REAL).map(r => r.de)), gm = (g, k) => mean(G.filter(m => m.grp === g).map(m => m.g[k]));
  for (const g of ['organic', 'medina', 'planned']) if (G.some(m => m.grp === g)) {
    const [lo, hi] = range(g, 'k'); console.log(`  ${g}: k ${gm(g, 'k').toFixed(2)} (real ${lo}-${hi}) · dead ${gm(g, 'de').toFixed(2)} · 4-way ${gm(g, 'w4').toFixed(2)}`);
    ok(gm(g, 'k') >= lo - .15 && gm(g, 'k') <= hi + .15, `9: ${g} towns: mean degree ${gm(g, 'k').toFixed(2)} outside the real ${lo}-${hi}`);
    ok(gm(g, 'de') <= deMax + .05, `9: ${g} towns: ${(gm(g, 'de') * 100).toFixed(0)} % dead ends, more than any real city (${(deMax * 100).toFixed(0)} %)`);
  }
  if (G.length) ok(gm('planned', 'w4') > gm('organic', 'w4') && gm('planned', 'k') > gm('organic', 'k'), `9: planned towns are not more four-way and connected than grown ones`);
}

{
  // ---- 3, 4, 6: the record on real land ----
  const X = loadWorld(); let n = 0, ends = 0, short = 0, rimOff = 0; const CM = meter(), NM = meter(); const seeds = FULL ? [20261129, 20261139, 20261200, 20261201, 20261202, 20261203, 20261204] : [20261129, 20261139, 20261201];
  for (const seed of seeds) {
    const { T, out } = towns(X, seed, GW, 3), { T: T2, out: out2 } = towns(X, seed, GW, 3);
    for (let i = 0; i < out.length; i++) {
      const s = out[i], V = NM.run(() => X.Weave.make(T, s)); n++;
      const V2 = X.Weave.make(T2, out2[i]), id = `${seed} ${s.gx},${s.gz} ${s.cu} k${s.kind} ${V.tr.core}+${V.tr.ext}`;
      ok(JSON.stringify(V.st) === JSON.stringify(V2.st) && V.G.D.length === V2.G.D.length && V.G.D.every((v, k) => v === V2.G.D[k]), `3: ${id}: not the same record from a fresh world`);
      delete s.wv; const V3 = CM.run(() => X.Weave.make(T, s)); ok(JSON.stringify(V3.st) === JSON.stringify(V.st), `3: ${id}: not the same record twice`);
      ok(!JSON.stringify(V, (k, v) => v instanceof Float32Array ? 0 : v).includes('"T"'), `3: ${id}: the record holds a reference`);
      // 4: on the land and inside the town
      let wetN = 0, outN = 0;
      for (const q of V.st) for (let k = 0; k < q.p.length; k += 2) { const x = q.p[k], z = q.p[k + 1]; if (Math.hypot(x - s.x, z - s.z) > s.R + 2) outN++; if (!q.art && T.natC(x, z) < X.getWL() - .5) wetN++; }
      ok(!outN, `4: ${id}: ${outN} street points outside the town`); ok(wetN <= 2, `4: ${id}: ${wetN} points of streets over water`);
      // 4: one network: streets joined by an end near another or by a crossing
      const par = V.st.map((_, i) => i), f = i => par[i] === i ? i : (par[i] = f(par[i]));
      const seg = []; V.st.forEach((q, i) => { for (let k = 2; k < q.p.length; k += 2) seg.push([q.p[k - 2], q.p[k - 1], q.p[k], q.p[k + 1], i]); });
      const dseg = (x, z, g) => { const dx = g[2] - g[0], dz = g[3] - g[1], ll = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((x - g[0]) * dx + (z - g[1]) * dz) / ll)); return Math.hypot(x - g[0] - dx * t, z - g[1] - dz * t); };
      V.st.forEach((q, i) => { for (let k = 0; k < q.p.length; k += 2) for (const g of seg) if (g[4] !== i && dseg(q.p[k], q.p[k + 1], g) < 14) par[f(i)] = f(g[4]); });
      const comp = new Set(V.st.map((_, i) => f(i))).size; ok(comp === 1, `4: ${id}: the streets fall into ${comp} separate networks`);
      // 10: the roads in end on a street
      for (const e of X.Roads.into(T, s)) { let bd = 1e9; for (const g of seg) bd = Math.min(bd, dseg(e.x, e.z, g)); ends++; if (bd > 20) { short++; fail(`10: ${id}: a road (class ${e.cls}) ends ${bd.toFixed(0)} cells short of the town's streets`); } }
      // 11: every street lies on the ground of its town
      { let off = 0, worst = 0; for (const g of seg) { const l = Math.hypot(g[2] - g[0], g[3] - g[1]), d = X.Vill.d(V, (g[0] + g[2]) / 2, (g[1] + g[3]) / 2); if (d > RIM_TOL) { off += l; worst = Math.max(worst, d); } }
        rimOff += off; if (off > 0) fail(`11: ${id}: ${off.toFixed(0)} cells of street lie off the ground of the town (up to ${worst.toFixed(1)} cells beyond it)`); }
    }
  }
  const tt = CM.ms();   // (ms of the reference machine: tools/cost.mjs)
  console.log(`with the roads, railways and paths round it asked for the first time: ${(NM.ms() / n).toFixed(0)} ms each`);
  console.log(`records: ${n} towns on real land, ${(tt / n).toFixed(0)} ms each (${(CM.raw() / n).toFixed(0)} ms of this processor, ${CM.slow().toFixed(2)} times the reference machine) · ${ends} roads in, ${short} short of a street · ${rimOff.toFixed(0)} cells of street off the ground of their town`);
  ok(tt / n < 150, `6: a town's record takes ${(tt / n).toFixed(0)} ms (must be < 150)`);

  // ---- 5: the traditions (flat land, a city) ----
  const T = { gw: GW, link: null, natC: () => 70, nat: () => 70, q: 0 }; X.Roads.ok = () => false;
  const one = (core, ext, seed) => { X.Weave.force = { core, ext, wall: false }; const s = { gx: 0, gz: 0, x: 5000, z: 5000, y: 70, R: 600, kind: 2, cu: 'fachwerk', style: 'euro', seed, geo: 'plain' }; const V = X.Weave.make(T, s); X.Weave.force = null; return { V, m: stats(V.st, { edge: (x, z) => X.Vill.d(V, x, z) > -40 || Math.hypot(x - s.x, z - s.z) > s.R - 60 }) }; };
  for (const seed of [1, 2, 3]) {
    const g = one('indies', 'ensanche', seed); ok(g.m.phi > .8 && g.m.bent < .2, `5: a planned grid is not ordered (φ ${g.m.phi.toFixed(2)}, bent ${g.m.bent.toFixed(2)})`);
    // (no order: within 0.14 of what streets drawn at random show at this size, phiFloor; the limit was 0.35 for every size, which is
    // that for the 35 streets of a medina before WVS_GW and below the floor itself for the 20-25 streets of one since)
    const md = one('medina', 'loops', seed); ok(md.m.phi < phiFloor(md.m.n) + .14 && md.m.dead > .05 && md.m.T > .6, `5: a medina is too ordered or has no dead ends (φ ${md.m.phi.toFixed(2)} of ${md.m.n} streets, at most ${(phiFloor(md.m.n) + .14).toFixed(2)}; dead ${md.m.dead.toFixed(2)}, T ${md.m.T.toFixed(2)})`);
    const sr = one('star', 'wedges', seed); ok(sr.V.st.filter(q => q.art).length >= 5, `5: a star has ${sr.V.st.filter(q => q.art).length} avenues`);
    // 12: with the avenue from home (T.link) each tradition keeps as many streets as without it, give or take the ones the avenue takes the place of
    for (const [core, ext] of [['star', 'wedges'], ['star', 'ensanche'], ['indies', 'ensanche'], ['burg', 'ribbon']]) {
      const a = one(core, ext, seed).V.st.length, s2 = { gx: 0, gz: 0, x: 5000, z: 5000, y: 70, R: 600, kind: 2, cu: 'fachwerk', style: 'euro', seed, geo: 'plain' };
      X.Weave.force = { core, ext, wall: false }; T.link = { s: s2, x: s2.x, z0: 0, z1: s2.z + s2.R, pr: 0, w: 20, sg: 1, hs: 0 }; const b = X.Weave.make(T, s2); X.Weave.force = null; T.link = null;
      ok(b.st.length >= a * .6 && b.st.some(q => q.ave) && b.st.filter(q => q.art && !q.ave).length >= 2, `12: a ${core} city with the avenue from home keeps ${b.st.length} streets (${b.st.filter(q => q.art && !q.ave).length} ways out) of the ${a} it has without the avenue (seed ${seed})`);
    }
    const bg = one('burg', 'ribbon', seed); ok(bg.m.bent > .4 && bg.m.T > bg.m.X, `5: a burg is straight or crosses more than it meets (bent ${bg.m.bent.toFixed(2)}, T ${bg.m.T.toFixed(2)}, X ${bg.m.X.toFixed(2)})`);
  }
}
console.log(fails ? `${fails} FAILED` : 'weave: all passed');
process.exit(fails ? 1 : 0);
