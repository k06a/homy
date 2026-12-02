// Towns that grow (src/game/34_weave.js, GENV.gw WEAVE_GW). Anton (2026-12-02): "города очень непродуманно и похоже друг на друга. Круг ровный с
// прямыми линиями". The defect, as numbers (run with GW=<WEAVE_GW − 1> to see the old generator fail them):
//   1. every town was levelled as a disc: the levelled ground of a town must follow what was built (roundness, tools/weave.lib.mjs)
//   2. one template per town, straight lines: the streets of the towns must differ in order φ (Boeing 2019), share of bent streets,
//      T vs X junctions, and no two towns may come out alike
// and the rules of the generator:
//   3. deterministic: the same record twice and from a fresh world; plain data
//   4. streets stay on the town's land (not over water, inside R), every street is joined to the network
//   5. the traditions are what they say: a planned grid is ordered, a medina has dead ends and no order, a star has its avenues
//   6. cost: the record of a city in well under the old plan's time
//   node tools/weave.test.mjs            (about 2 min; FULL=1 every culture × kind × 3 seeds)
import { load as loadCity, fakeLand, town } from './city.mjs';
import { load as loadWorld } from './roads.mjs';
import { towns } from './weave.mjs';
import { stats, roundness, fromSegs } from './weave.lib.mjs';
import fs from 'node:fs';

const WGW = +fs.readFileSync(new URL('../src/game/34_weave.js', import.meta.url), 'utf8').match(/WEAVE_GW = (\d+)/)[1];   // the gate, read from the source

const GW = +(process.env.GW || WGW), FULL = !!process.env.FULL;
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
}

if (GW >= WGW) {
  // ---- 3, 4, 6: the record on real land ----
  const X = loadWorld(); let n = 0, tt = 0; const seeds = FULL ? [20261139, 20261200, 20261201, 20261202, 20261203, 20261204] : [20261139, 20261201];
  for (const seed of seeds) {
    const { T, out } = towns(X, seed, GW, 3), { T: T2, out: out2 } = towns(X, seed, GW, 3);
    for (let i = 0; i < out.length; i++) {
      const s = out[i], t0 = performance.now(), V = X.Weave.make(T, s); tt += performance.now() - t0; n++;
      const V2 = X.Weave.make(T2, out2[i]), id = `${seed} ${s.gx},${s.gz} ${s.cu} k${s.kind} ${V.tr.core}+${V.tr.ext}`;
      ok(JSON.stringify(V.st) === JSON.stringify(V2.st) && V.G.D.length === V2.G.D.length && V.G.D.every((v, k) => v === V2.G.D[k]), `3: ${id}: not the same record from a fresh world`);
      delete s.wv; const V3 = X.Weave.make(T, s); ok(JSON.stringify(V3.st) === JSON.stringify(V.st), `3: ${id}: not the same record twice`);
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
    }
  }
  console.log(`records: ${n} towns on real land, ${(tt / n).toFixed(0)} ms each`);
  ok(tt / n < 150, `6: a town's record takes ${(tt / n).toFixed(0)} ms (must be < 150)`);

  // ---- 5: the traditions (flat land, a city) ----
  const T = { gw: GW, link: null, natC: () => 70, nat: () => 70, q: 0 }; X.Roads.ok = () => false;
  const one = (core, ext, seed) => { X.Weave.force = { core, ext, wall: false }; const s = { gx: 0, gz: 0, x: 5000, z: 5000, y: 70, R: 600, kind: 2, cu: 'fachwerk', style: 'euro', seed, geo: 'plain' }; const V = X.Weave.make(T, s); X.Weave.force = null; return { V, m: stats(V.st, { edge: (x, z) => X.Vill.d(V, x, z) > -40 || Math.hypot(x - s.x, z - s.z) > s.R - 60 }) }; };
  for (const seed of [1, 2, 3]) {
    const g = one('indies', 'ensanche', seed); ok(g.m.phi > .8 && g.m.bent < .2, `5: a planned grid is not ordered (φ ${g.m.phi.toFixed(2)}, bent ${g.m.bent.toFixed(2)})`);
    const md = one('medina', 'loops', seed); ok(md.m.phi < .35 && md.m.dead > .05 && md.m.T > .6, `5: a medina is too ordered or has no dead ends (φ ${md.m.phi.toFixed(2)}, dead ${md.m.dead.toFixed(2)}, T ${md.m.T.toFixed(2)})`);
    const sr = one('star', 'wedges', seed); ok(sr.V.st.filter(q => q.art).length >= 5, `5: a star has ${sr.V.st.filter(q => q.art).length} avenues`);
    const bg = one('burg', 'ribbon', seed); ok(bg.m.bent > .4 && bg.m.T > bg.m.X, `5: a burg is straight or crosses more than it meets (bent ${bg.m.bent.toFixed(2)}, T ${bg.m.T.toFixed(2)}, X ${bg.m.X.toFixed(2)})`);
  }
}
console.log(fails ? `${fails} FAILED` : 'weave: all passed');
process.exit(fails ? 1 : 0);
