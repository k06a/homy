// Bridges and interchanges of the road network (src/game/35_span.js, worlds since GENV.gw 15) without a browser.
//   node tools/bridges.mjs test                — over many seeds: determinism, every kind seen, heights of grade separations, ramps that meet their roads
//   node tools/bridges.mjs stats               — how many of each kind
//   node tools/bridges.mjs find <b|j> <kind>   — where the first bridge / junction of a kind is (seed, x, z) for screenshots
import { load } from './roads.mjs';
const X = load(), R = X.Roads, G = X.ST_G, A = 3;
const SEEDS = (process.env.SEEDS || '20261139,20261140,7,123456,99,5150,4242,1,2,3,4,5,6,8').split(',').map(Number), SITES = [['town'], ['river', 'mount']];
const GW = +(process.env.GW || 22), world = (seed, site) => new X.Terr(seed, 120, 124, { site, gw: GW });   // GW: the version of the worlds (bridges since 15)
function scan(T) {
  const roads = R.list(T, -A * G, -A * G, A * G, A * G, 1), paths = R.paths(T, -A * G, -A * G, A * G, A * G); for (const r of paths) R.fprof(T, r);
  const J = X.Xing.find(T, 0, 0, A * G); return { roads, paths, J };
}
const cmd = process.argv[2];
if (cmd === 'stats' || cmd === 'test') {
  let bad = 0, checks = 0; const fail = m => { bad++; if (bad < 40) console.log('FAIL', m); }, ok = (c, m) => { checks++; if (!c) fail(typeof m === 'function' ? m() : m); };
  const nb = new Array(X.SP_NAME.length).fill(0), nj = new Array(X.XG_NAME.length).fill(0); let gorges = 0, t0 = performance.now(), ramps = 0, bigOk = 0;
  for (const seed of SEEDS) for (const site of SITES) {
    const T = world(seed, site), S = scan(T);
    for (const r of S.roads.concat(S.paths)) for (const sp of r.sp || []) { nb[sp.ty]++; if (sp.wf < .3 && sp.dep > 20) gorges++; }
    for (const { j } of S.J) nj[j.ty]++;
    if (cmd !== 'test') continue;
    // the same bridges and junctions whatever is asked first
    const T2 = world(seed, site); for (let gz = A - 1; gz >= -A; gz--) for (let gx = A - 1; gx >= -A; gx--) T2.at(gx * G + 700, gz * G + 900);
    const S2 = scan(T2), sig = r => r.key + ':' + (r.sp || []).map(s => s.i0 + '-' + s.i1 + ':' + s.ty).join(','), jsig = j => j.key + ':' + j.ty + ':' + j.yA.toFixed(1) + ':' + j.yB.toFixed(1);
    const a = new Set(S.roads.map(sig)), b = new Set(S2.roads.map(sig)); for (const k of a) if (!b.has(k)) { fail(`seed ${seed}: spans of ${k.slice(0, 60)} differ with the order of the questions`); break; }
    const ja = new Set(S.J.map(o => jsig(o.j))), jb = new Set(S2.J.map(o => jsig(o.j))); ok(ja.size === jb.size && [...ja].every(k => jb.has(k)), `seed ${seed}: junctions differ with the order of the questions`);
    for (const { j } of S.J) {
      const N = T._rn; X.Span.prof(T, N, j.A); X.Span.prof(T, N, j.B);
      const hA = X.Xing.hy(j.A, j.iA), hB = X.Xing.hy(j.B, j.iB);
      ok(Math.abs(hA - j.yA) < .6 && Math.abs(hB - j.yB) < .6, () => `${X.XG_NAME[j.ty]} at ${j.x | 0},${j.z | 0}: roads at ${hA.toFixed(1)} / ${hB.toFixed(1)}, held at ${j.yA.toFixed(1)} / ${j.yB.toFixed(1)}`);
      if (j.up >= 0) { const U = j.up ? j.B : j.A, iu = Math.round(j.up ? j.iB : j.iA); ok(Math.abs(j.yA - j.yB) >= 20, `${X.XG_NAME[j.ty]} at ${j.x | 0},${j.z | 0}: only ${Math.abs(j.yA - j.yB).toFixed(1)} cells between the levels`); ok(U.br[iu] === 1, `${X.XG_NAME[j.ty]} at ${j.x | 0},${j.z | 0}: the upper road is not a bridge over the lower one`); }
      else ok(Math.abs(j.yA - j.yB) < .01, `${X.XG_NAME[j.ty]}: an at-grade junction at two heights`);
      for (const r of X.Xing.ramps(T, N, j)) {
        ramps++; if (r.rnd) { ok(r.hy.every(v => v === r.hy[0]), 'a roundabout that is not level'); continue; }
        // both ends of a ramp lie on (beside) one of the two roads, at its height
        for (const e of [0, r.n - 1]) {
          let best = 1e9, dh = 1e9; for (const M of [j.A, j.B]) { const f = X.Xing.near(M, r.px[e], r.pz[e]), [x, z] = X.Xing.pt(M, f), d = Math.hypot(x - r.px[e], z - r.pz[e]) - M.w, h = Math.abs(X.Xing.hy(M, f) - r.hy[e]); if (d < 14 && h < 2.5 || d < best && !(best < 14 && dh < 2.5)) { best = d; dh = h; } }   // the end meets one of them (it may pass over or under the other there)
          const isl = j.isl.find(s => Math.abs(Math.hypot(r.px[e] - s.x, r.pz[e] - s.z) - s.rr) < 12);
          ok(isl || best < 14 && dh < 2.5, () => `${X.XG_NAME[j.ty]} at ${j.x | 0},${j.z | 0}: a ramp end ${best.toFixed(1)} cells off its road, ${dh.toFixed(1)} cells off its height`);
        }
        let st = 0; for (let i = 1; i < r.n; i++) st = Math.max(st, Math.abs(r.hy[i] - r.hy[i - 1]) / 16); ok(st < .26, `${X.XG_NAME[j.ty]} at ${j.x | 0},${j.z | 0}: a ramp ${st.toFixed(2)} steep`);
      }
    }
    // the road goes onto every bridge without a gap: along the middle of the road around each end of a span, the point is road on the land or a deck of that road
    for (const r of S.roads.concat(S.paths)) for (const sp of r.sp || []) for (const e of [sp.i0, sp.i1]) {
      let gap = 0; for (let u = -24; u <= 24; u++) { const f = Math.max(0, Math.min(r.n - 1.001, e + u / 16)), i = Math.floor(f), t = f - i, x = r.px[i] + (r.px[i + 1] - r.px[i]) * t, z = r.pz[i] + (r.pz[i + 1] - r.pz[i]) * t;
        T.at(x, z); const c = T._rn.lc; if (c && c.isl && c.isl.some(s => Math.hypot(x - s.x, z - s.z) < s.ri + 1)) continue;   // the island of a roundabout
        if (!(T.rdr === r && T.rdg || T.dk && T.dk.some(d => d.r === r) || T.rd && T.rdr !== r)) gap++; }
      ok(!gap, () => `${r.key}: ${gap} cells without road or deck where it goes onto a ${X.SP_NAME[sp.ty]} at ${r.px[e] | 0},${r.pz[e] | 0}`);
    }
    // the kind fits what the span crosses: the big kinds only over wide water the road crosses (water on both sides at its middle) or a wide deep gorge;
    // over another road a beam (or a short arch), over shallow ground no tower, cable or truss
    for (const r of S.roads) for (const sp of r.sp || []) {
      const big = sp.ty === 3 || sp.ty === 4 || sp.ty === 5 || sp.ty === 6 || sp.ty === 9, gorge = (sp.ty === 5 || sp.ty === 6) && sp.wf < .3 && sp.dep > 60 && sp.L > 360, at = `${r.px[(sp.i0 + sp.i1) >> 1] | 0},${r.pz[(sp.i0 + sp.i1) >> 1] | 0}`;
      ok(!big || sp.cr || gorge, () => `${r.key}: a ${X.SP_NAME[sp.ty]} ${sp.L} long over ${sp.wf < .3 ? 'dry land ' + sp.dep.toFixed(0) + ' deep' : 'water it does not cross'} at ${at}`);
      if (r.fo && r.fo[(sp.i0 + sp.i1) >> 1] && !r.ramp) ok(sp.ty === 0 || sp.ty === 1 && sp.L <= 96, () => `${r.key}: a ${X.SP_NAME[sp.ty]} over another road at ${at}`);
      if (sp.wf < .3 && sp.dep < 16) ok(sp.ty === 0 || sp.ty === 1 || sp.ty === 7, () => `${r.key}: a ${X.SP_NAME[sp.ty]} on a deck ${sp.dep.toFixed(0)} over the land at ${at}`);
      if (sp.cr) bigOk++;
    }
    // bridges stand above the water; a road never climbs steeper than its class allows (but for the short ramps of the holds)
    for (const r of S.roads) {
      const lim = R.cls(r.cls).sl * 16; let steep = 0;
      for (let i = 1; i < r.n; i++) if (Math.abs(r.hy[i] - r.hy[i - 1]) > lim * 2.5 + .5) steep++;
      ok(steep <= 2, `${r.key}: ${steep} steep steps`);
      for (const sp of r.sp || []) for (let i = sp.i0; i <= sp.i1; i++) if (r.gn[i] < r.wl[i] - 1) { ok(r.hy[i] >= r.wl[i] + (sp.ty === 10 ? 1.9 : 3), `${r.key}: a ${X.SP_NAME[sp.ty]} deck at ${r.hy[i].toFixed(1)} over water at ${r.wl[i]}`); break; }
    }
  }
  console.log('bridges:', X.SP_NAME.map((n, i) => n + ' ' + nb[i]).join(', '), '·', gorges, 'over dry gorges ·', bigOk, 'spans across wide water');
  console.log('junctions:', X.XG_NAME.map((n, i) => n + ' ' + nj[i]).join(', '), '·', ramps, 'ramps', '·', Math.round(performance.now() - t0), 'ms');
  if (cmd === 'test') {
    nb.forEach((v, i) => ok(v > 0, `no ${X.SP_NAME[i]} bridge in ${SEEDS.length} seeds`)); nj.forEach((v, i) => ok(v > 0, `no ${X.XG_NAME[i]} in ${SEEDS.length} seeds`)); ok(gorges > 0, 'no bridge over a dry gorge');
    // old worlds keep their roads: gw 14 has no spans, no junction objects
    const T = new X.Terr(20261139, 120, 124, { site: ['town'], gw: 14 }), L = R.list(T, -G, -G, G, G, 1); ok(L.every(r => !r.sp) && !T._rn.xp, 'a gw 14 world got bridges or junctions of gw 15');
    console.log(`${bad ? 'FAILED' : 'ok'}: ${checks} checks`); process.exit(bad ? 1 : 0);
  }
}
if (cmd === 'find') {
  const k = process.argv[3], ty = +process.argv[4];
  for (const seed of SEEDS) for (const site of SITES) { const T = world(seed, site), L = k === 'j' ? X.Xing.find(T, 0, 0, A * G, ty) : X.Span.find(T, 0, 0, A * G, ty); if (L.length) { const h = L[0]; console.log(JSON.stringify({ seed, site, x: Math.round(h.x), z: Math.round(h.z), y: Math.round(h.y), name: h.name })); process.exit(0); } }
  console.log('none');
}
