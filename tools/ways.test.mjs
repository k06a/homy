// @parts PART=ends,slack,cliff,band,twin,moves,passes,isls,ring,vill,foot,air,square,stop
// The faults of the railway and the road network that tools/navi.test.mjs and tools/rail.mjs found in the current worlds (KNOWN lists
// until build 468), each fixed in its generator, each held here by a test of the rule that fixes it (docs/ARCHITECTURE.md
// "The network is one net"):
//   ends  — Rail.make returns for every region (the plan of a loop whose last town was left out was asked again for ever, tools/rail.mjs
//           test): the regions of three worlds that never came back, each built under a time limit
//   slack — Rail.slack: a junction moves a track only within the band its platforms, settlements and the other crossings close by leave
//           it (the loop through Long Ashby)
//   cliff — no cliff in a track next to a crossing (two crossings 43 points apart held the track 43 cells apart, seed 4242)
//   twin  — Rail.twin: a road that crosses a loop twice close by crosses it the same way at both (the level crossing at -3535,-4706)
//   moves — Rail.reachW: every platform level, a station stands where its platform reaches the held stretches next to it (East Plaza);
//           a town no place brings within reach is left out of the loop
//   ends  — Rail.make: the search for a loop ends (a town alone that its line could not serve made it go on for ever, seed 20261146)
//   isls  — Xing.isls: the islands of a road's roundabouts do not depend on whether the road was profiled before; no way crosses one
//   ring  — Navi.isle: the way of a car round the island of a roundabout lies on the ring road (a circle of class 6 at the island's
//           rr), whatever road it came by. The arc kept the lane offset of that road: by a road of two or three lanes each way the way
//           ran 20 to 36 cells outside the ring, over the grass, through railings and off the edge of a deck (found by
//           tools/critics.test.mjs: seed 987654321 at 850,1566 and 1582,3597)
//   vill  — Vill.grow: the streets of a village are one net, and a footpath or a road that comes in ends on it
//   foot  — Span.fx / Roads.walk: a footpath crosses a road or a railway on it unless there is room in fact (FP_CLR under a deck or over
//           a tunnel: two lines on the ground have none, a plank bridge ran through a railway embankment), and goes round the islands
//           of the roundabouts
//   air   — Air.find / Span.prof: the road of an airport is built at its own profile all the way (the field stood up to 14 cells off
//           the height of its town with no run for the road to make it; the pad of the field cut the road down)
//   square — Urban.stands / Urban.bypass: a square is paved and furnished: no way of a car (the net of the town's traffic, the net and the
//           ways of the navigator) runs over a cell of a square where a market stall, a fountain, a bench or a tree leaves a car no room,
//           and streets that met only on the square are joined round it (a taxi drove into a stall on the main square of Elgby)
//   stop   — Taxi.stop: where the way of a taxi to a person ends. Never on the piece from the road to the person's own place (the walk),
//           and never round a bend that doubles back within its last cells when the person is a few steps from where the bend begins
//           (in the world of that report the taxi called to a street by the square drove on past the person, across the street and
//           round, and stood before a kerb for good)
//   node tools/ways.test.mjs            — all parts; PART=twin node tools/ways.test.mjs — one
import { load, fakeLand } from './city.mjs';
import { GW } from './genv.mjs';
import vm from 'node:vm';
const X = load(['31_terrforms', '31_terrgeo', '35_roads', '35_span', '35_track', '35_track_net', '35_track_route', '35_track_trunk', '35_tunnel', '38_air', '38_port', '38_seaway', '73_navi', '73_kin', '79_taxi'], { BigMap: {}, Minimap: {}, StShare: {}, now: () => performance.now(), Volc: { reach: () => 1 }, Lock: { reg() {} }, Ent: { reg() {} } },
  'const _wrap = a => { a = (a + Math.PI) % TAU; return (a < 0 ? a + TAU : a) - Math.PI; }; X.Taxi = Taxi; X.TAXI = TAXI; X.Terr = Terr; X.getWL = () => WL; X.Roads = Roads; X.ST_G = ST_G; X.RD_STEP = RD_STEP; X.RD_CLS = RD_CLS; X.Navi = Navi; X.Xing = Xing; X.Span = Span; X.Rail = Rail; X.Vill = Vill; X.Xplan = Xplan; X.Air = Air;' +
  'X.C = { LN_GW, RL_W, XG_CLR, RL_PL, RL_XR, RL_BAND_GW, RL_TWIN_GW, RL_PASS_GW, RL_MEET_GW, RL_CTL_GW, VIL_NET_GW, VIL_IN_GW, FP_X_GW, FP_CLR, FP_ROOM_GW, SP_TOL_GW, AIR_RD_GW };');
const { Settle, Roads, Rail, Xing, Span, Vill, C } = X, G = X.ST_G, S = X.RD_STEP;
const only = process.env.PART ? process.env.PART.split(',') : null, part = p => !only || only.includes(p);
let fails = 0; const fail = m => { fails++; console.log('FAIL', m); }, ok = m => console.log('ok  ', m);
const world = (seed, site, gw = GW) => { const T = new X.Terr(seed, 120, 124, { site, gw }); T.at(0, 0); return T; };
const loops = T => Rail.list(T, -2 * G, -2 * G, 3 * G, 3 * G, 1);
const SEEDS = [20261129, 20261139, 7, 123456, 99, 4242];
for (const c of ['RL_BAND_GW', 'RL_TWIN_GW', 'RL_PASS_GW', 'VIL_NET_GW', 'FP_X_GW', 'SP_TOL_GW']) if (C[c] > GW) fail(`${c} ${C[c]} is above GENV.gw ${GW}: the rule is not in the current worlds`);

// the generator ends: the regions that never came back (builds 477 to 486), each built under a time limit, and what they get now
if (part('ends')) {
  for (const [seed, site, rx, rz] of [[5150, ['town', 'river'], 0, 1], [260429754, ['forest'], -1, -1], [4242, ['town'], -2, 2]]) {
    const T = world(seed, site); let r, t = 0;
    globalThis._gen = () => Rail.loop(T, rx, rz); try { r = vm.runInThisContext('_gen()', { timeout: 60000 }); } catch (e) { t = 1; }
    if (t) fail(`seed ${seed} ${site.join('+')} region ${rx},${rz}: Rail.loop does not return`);
    else if (r && r.st.length) ok(`seed ${seed} ${site.join('+')} region ${rx},${rz}: a railway with ${r.st.length} station${r.st.length > 1 ? 's' : ''} (${r.st.map(q => q.name).join(', ')})`);
    else ok(`seed ${seed} ${site.join('+')} region ${rx},${rz}: no railway (${Rail.why})`);
  }
}
// the reproductions: what the KNOWN lists of navi.test / rail.mjs held at the previous generator version, gone at this one
if (part('slack')) {
  // Rail.slack(i, dir) is the room to the edge of the band the holds leave: every hold h allows h.y ± (|i − h.c| − h.k)·s, and every other
  // crossing of the loop within RL_XR points the line's height there ± half the grade between them. A point that lies outside that band
  // has no room either way (worlds since RL_MEET_GW: its holds already disagree about it, and a junction that moved it towards one of
  // them left a step beside the other, seed 101 line ln2147581951)
  const T = world(99, ['river']), L = loops(T), s = X.RD_CLS[7].sl * S; let n = 0, bad = 0, outside = 0;
  for (const r of L) for (let i = 0; i < r.n - 1; i += 7) {
    const y = Rail.yat(T, r, i, 1); let lo = -1e9, hi = 1e9;
    for (const h of r.H0) { const d = Rail.dI(r, i, h.c), m = Math.max(0, d - h.k) * s; lo = Math.max(lo, h.y - m); hi = Math.min(hi, h.y + m); }
    const E = C.RL_XR * S, x = r.px[i], z = r.pz[i];
    for (const o of Roads.cand(T, T._rn, x - E, z - E, x + E, z + E, [])) if (!o.rail) for (const c of X.Xplan.xs(T, T._rn, r, o)) {
      const ir = c.A === r ? c.iA : c.iB, d = Rail.dI(r, i, ir); if (d < .5 || d > C.RL_XR) continue;
      const m = Math.max(0, d - 8) * s / 2, yo = Rail.yat(T, r, ir, 1); lo = Math.max(lo, yo - m); hi = Math.min(hi, yo + m);
    }
    const up = Rail.slack(T, r, i, 1), dn = Rail.slack(T, r, i, -1); n++;
    const off = T.gw >= C.RL_MEET_GW && (y < lo - .05 || y > hi + .05); if (off) outside++;
    if (Math.abs(up - (off ? 0 : Math.min(1e3, Math.max(0, hi - y)))) > 1e-3 || Math.abs(dn - (off ? 0 : Math.min(1e3, Math.max(0, y - lo)))) > 1e-3) bad++;
  }
  bad ? fail(`Rail.slack: ${bad} of ${n} points not the band of their holds`) : ok(`Rail.slack: the band of the holds at ${n} points (${outside} outside it: no room)`);
  // the loop through Long Ashby (seed 99 river): the junction 12 points past the village moved the track 6 cells, the village lost its level
  // (the worlds just before LN_GW: since then the towns of that region are joined by a line, which goes round the village)
  const TL = world(99, ['river'], C.LN_GW - 1), r = loops(TL).find(r => r.key === 'rl2147516416'); let off = 0;
  for (let i = 0; i < r.n; i++) { const o = Settle.at(TL, r.px[i], r.pz[i]); if (o && o.name === 'Long Ashby' && Math.hypot(r.px[i] - o.x, r.pz[i] - o.z) < o.R && Math.abs(r.hy[i] - o.y) > .6) off++; }
  off ? fail(`seed 99: the loop runs through Long Ashby off its level at ${off} points`) : ok('seed 99: the loop runs through Long Ashby at its level');
  // and at the version before the rule the fault is there (the test catches it)
  const T0 = world(99, ['river'], C.RL_BAND_GW - 1), r0 = loops(T0).find(r => r.key === 'rl2147516416'); let off0 = 0;
  for (let i = 0; i < r0.n; i++) { const o = Settle.at(T0, r0.px[i], r0.pz[i]); if (o && o.name === 'Long Ashby' && Math.hypot(r0.px[i] - o.x, r0.pz[i] - o.z) < o.R && Math.abs(r0.hy[i] - o.y) > .6) off0++; }
  off0 ? ok(`gw ${C.RL_BAND_GW - 1}: the fault is caught (${off0} points)`) : fail(`gw ${C.RL_BAND_GW - 1}: the old fault is not seen: the test would not catch it`);
}
// no cliff in a track between two crossings close by: one crossing may move the track only by half the grade to the other (Rail.slack).
// Steep steps of other causes are printed (a long flat bridge deck on a climbing line, a town out of reach: see docs/ARCHITECTURE.md)
if (part('cliff')) {
  const steps = gw => { let n = 0, two = 0; for (const seed of SEEDS) { const T = world(seed, ['town'], gw);
    for (const r of loops(T)) { const XH = Xing.holds(T, T._rn, r), s = X.RD_CLS[7].sl * S, dd = (a, b) => Rail.dI(r, a, b);
      for (let i = 1; i < r.n; i++) if (Math.abs(r.hy[i] - r.hy[i - 1]) > s * 2 + .3) {
        n++; const A = XH.filter(h => h.c <= i && dd(i, h.c) < C.RL_XR || h.c > i && dd(i, h.c) < C.RL_XR);
        // between two crossings, each moved off the line: the band rule is broken
        const m = A.filter(h => Math.abs(h.y - Rail.yat(T, r, h.c, 1)) > 1);
        if (A.length >= 2 && m.length && A.some(h => h.c < i) && A.some(h => h.c >= i) && m.some(h => !h.kb)) { two++; if (gw === GW) console.log('  cliff between crossings', seed, r.key, i, Math.round(r.px[i]), Math.round(r.pz[i]), (r.hy[i] - r.hy[i - 1]).toFixed(1)); }
        else if (gw === GW) console.log('  info: steep step', seed, r.key, i, Math.round(r.px[i]), Math.round(r.pz[i]), (r.hy[i] - r.hy[i - 1]).toFixed(1));
      } } }
    return [n, two]; };
  const [n, two] = steps(GW), [n0, two0] = steps(C.RL_TWIN_GW - 1);
  two ? fail(`${two} cliffs in the tracks between two crossings`) : ok(`no cliff in a track between two crossings`);
  // no step steeper than twice the grade anywhere in a track (Span.hold, SP_TOL: two holds at the line's height, a bridge and a level
  // crossing 31 points apart on a line falling at the full grade, met with 0.02 cells to spare and left a step of 22 cells, seed 123456)
  n ? fail(`${n} steep steps in the tracks`) : ok(`no steep step in a track (${n0} at gw ${C.RL_TWIN_GW - 1})`);
  two0 ? ok(`gw ${C.RL_TWIN_GW - 1}: ${two0} cliffs between crossings are caught`) : fail(`gw ${C.RL_TWIN_GW - 1}: no cliff between crossings seen: the test would not catch it`);
}
// a junction moves a track only within the band its platforms, settlements and the other crossings leave it (Rail.slack), in every way
// it is decided: a road held at a town's level by water (seed 99, Österdal: the road out of the town and its ring road meet at the line,
// the track went 24 cells up over the one and stayed level with the other two points on, the station 25 points on was not level)
if (part('band')) {
  let cp = 0, out = 0; const over = gw => { let n = 0, bad = 0; for (const seed of SEEDS) for (const site of [['town'], ['river']]) { const T = world(seed, site, gw);
    for (const r of loops(T)) { for (const h of Xing.holds(T, T._rn, r)) { if (h.j.lc || h.j.sg) continue; n++;
      // (worlds since RL_CTL_GW: the line a junction moves the track from is the one its control points have shaped, Rail.pre, and the points themselves lie within the room the track's own holds leave, Rail.room)
      const post = C.RL_CTL_GW && gw >= C.RL_CTL_GW ? 1 : 0, y = Rail.yat(T, r, h.c, post ? 0 : 1), d = h.y - y; if (Math.abs(d) > Rail.slack(T, r, h.c, d, post) + 2.05) { bad++; if (gw === GW) console.log('  over the band', seed, site, r.key, Math.round(h.j.x), Math.round(h.j.z), 'by', d.toFixed(1), 'room', Rail.slack(T, r, h.c, d, post).toFixed(1)); } }
      if (C.RL_CTL_GW && gw >= C.RL_CTL_GW) for (const q of r.HP || []) { if (!q.ct) continue; cp++; const [l, h] = Rail.room(T, r, q.c, 2); if (q.y < l - .05 || q.y > h + .05) { out++; if (gw === GW) console.log('  a control point outside its room', seed, site, r.key, q.c.toFixed(1), q.y.toFixed(1), l.toFixed(1), h.toFixed(1)); } } } }
    return [n, bad]; };
  const [n, bad] = over(GW), [, bad0] = over(C.RL_BAND_GW - 1);
  bad ? fail(`${bad} of ${n} grade separations move a track beyond its band`) : ok(`${n} grade separations: every track within its band`);
  if (C.RL_CTL_GW && GW >= C.RL_CTL_GW) out ? fail(`${out} of ${cp} control points of the tracks lie outside the room of their track`) : ok(`${cp} control points of the tracks (Rail.ctl): each within the room of its track`);
  bad0 ? ok(`gw ${C.RL_BAND_GW - 1}: ${bad0} moves beyond the band are caught`) : fail(`gw ${C.RL_BAND_GW - 1}: no move beyond the band: the test would not catch it`);
}
// every level crossing of the loops: road and track at one height; a road that crosses a loop twice within reach: one kind at both
if (part('twin')) {
  let xs = 0, bad = 0, tw = 0, mix = 0, held = 0;
  for (const seed of SEEDS) {
    const T = world(seed, ['town']), N = T._rn;
    for (const r of loops(T)) {
      for (const j of r.xs) { const o = j.A.rail ? j.B : j.A, io = j.A.rail ? j.iB : j.iA, ir = j.A.rail ? j.iA : j.iB; Roads.prof(T, N, o); xs++; if (Math.abs(Xing.hy(o, io) - Xing.hy(r, ir)) > 1.05) { bad++; console.log('  crossing off', seed, Math.round(j.x), Math.round(j.z), Xing.hy(o, io).toFixed(1), Xing.hy(r, ir).toFixed(1)); } }
      for (const o of Roads.cand(T, N, r.x0, r.z0, r.x1, r.z1, [])) {
        const J = Xing.pair(T, N, r, o); if (J.length < 2) continue; const io = j => j.A === o ? j.iA : j.iB;
        for (let a = 0; a < J.length; a++) for (let b = a + 1; b < J.length; b++) {
          if (!!J[a].lc === !!J[b].lc) continue; const g = J[a].lc ? J[b] : J[a], l = J[a].lc ? J[a] : J[b], yo = g.A === o ? g.yA : g.yB, s = X.RD_CLS[o.cls].sl * S;
          // (a road that an interchange or a settlement right at the track holds at the track's own level crosses it level whatever its
          // other crossing is: Rail.junc, "never a cliff"; the road is where its own holds put it at both, no crossing asks it to climb.
          // Seed 99: a line crosses the road out of an interchange at -1473,1609 and passes 83 cells under it 42 points on)
          const yl = Xing.hy(r, l.A === r ? l.iA : l.iB), rch = (n, y) => n ? Math.min(Math.max(y, n.y - n.d * n.s), n.y + n.d * n.s) : y;
          const nO = Xing.npin(o, io(l)), nJ = Xing.jpin(T, o, io(l), (X.RD_CLS[o.cls].w + C.RL_W + 12) / Math.max(.42, l.sn) / S);
          if ((nO || nJ) && Math.abs(rch(nJ, rch(nO, yl)) - yl) <= 2 && Math.abs(rch(nJ, rch(nO, yl + C.XG_CLR)) - yl) < C.XG_CLR && Math.abs(rch(nJ, rch(nO, yl - C.XG_CLR)) - yl) < C.XG_CLR) { held++; continue; }
          tw++; if (Math.abs(io(g) - io(l)) < Xing.hk(o, g).k + (X.RD_CLS[o.cls].w + 14) / S + Math.abs(yo - Xing.hy(r, l.A === r ? l.iA : l.iB)) / s) { mix++; console.log('  twin crossings of one road, one level, one bridge, too close:', seed, o.key, Math.round(l.x), Math.round(l.z)); }
        }
      }
    }
  }
  bad ? fail(`${bad} of ${xs} level crossings with the road off the track`) : ok(`${xs} level crossings: road and track at one height`);
  mix ? fail(`${mix} pairs of crossings of one road with one loop, a level crossing within reach of a bridge`) : ok(`${tw} pairs of a level crossing and a bridge of one road and one track, all out of each other's reach (${held} more where the road is held at the track's level)`);
}
// every platform level; how many pairs of held stretches (platforms, settlements passed) the grade still cannot join
if (part('moves')) {
  let L = 0, pairs = 0, bad = 0, plat = 0, st = 0;
  for (const seed of SEEDS) for (const site of [['town'], ['river'], ['island', 'sea']]) {
    const T = world(seed, site), s = X.RD_CLS[7].sl * S;
    for (const r of loops(T)) {
      L++; const H = Rail.passes(T, r);
      for (let a = 0; a < H.length; a++) for (let b = a + 1; b < H.length; b++) { if (!H[a].q && !H[b].q) continue; const d = Rail.dI(r, H[a].c, H[b].c); pairs++; if (Math.abs(H[a].y - H[b].y) > Math.max(0, d - H[a].k - H[b].k) * s + .05) { bad++; if (bad < 5) console.log('  unreachable holds', seed, site, r.key, H[a].c, H[a].y, H[b].c, H[b].y); } }
      for (const q of r.st) { st++; for (let k = -10; k <= 10; k++) if (Math.abs(r.hy[Rail.wrap(r, q.i + k)] - q.y) > .6) { plat++; console.log('  platform not level', seed, site, q.name); break; } }
    }
  }
  // (a pair farther apart than a station may move, RL_SLIDE, is left as it was: a step in the track that tools/rail.mjs counts as steep)
  bad ? fail(`${bad} of ${pairs} pairs of a platform and another held stretch out of the grade's reach (${L} loops)`) : ok(`${pairs} pairs of a platform and another held stretch within the grade's reach (${L} loops)`);
  plat ? fail(`${plat} of ${st} platforms not level`) : ok(`${st} platforms level`);
  // East Plaza (seed 99): the city 9 cells lower began 4 points past its platform at the version before the rule
  const T0 = world(99, ['town'], C.RL_PASS_GW - 1), r0 = loops(T0).find(r => r.key === 'rl2147450879'), q0 = r0.st.find(q => q.name === 'East Plaza');
  let lv = true; for (let k = -10; k <= 10; k++) if (Math.abs(r0.hy[Rail.wrap(r0, q0.i + k)] - q0.y) > .6) lv = false;
  lv ? fail(`gw ${C.RL_PASS_GW - 1}: East Plaza level: the test would not catch the old fault`) : ok(`gw ${C.RL_PASS_GW - 1}: the fault is caught (East Plaza not level)`);
}
// the islands of a road asked before and after its profile are the same list; no point of a route of the navigator on an island
if (part('isls')) {
  let n = 0, bad = 0, isl = 0;
  for (const seed of [20261140, 20261129]) {
    const T = world(seed, seed === 20261140 ? ['river'] : ['town']), N = T._rn;
    for (const r of Roads.list(T, -G, -G, 2 * G, 2 * G, 0)) {
      if (r.hy) continue; const a = Xing.isls(T, N, r).map(s => s.x + ',' + s.z).sort().join(' '); Roads.prof(T, N, r); const b = (r.isl || []).map(s => s.x + ',' + s.z).sort().join(' ');
      n++; isl += (r.isl || []).length; if (a !== b) { bad++; console.log('  islands differ', r.key, a, '|', b); }
    }
  }
  bad ? fail(`${bad} of ${n} roads: other islands before their profile`) : ok(`${n} roads: the same ${isl} islands before and after their profile`);
  // the way of seed 20261140 from Inverloch to Gouhuizen ran across the island at 1467,-612 (on a road not profiled yet)
  for (const car of [false, true]) {
    const T = world(20261140, ['river']), w = fakeLand(X, null); w.T = T; w.opt = { gw: GW }; w.inf = 1; X.Navi.full = 1;
    const J = X.Navi.start(w, { x: 1916, z: -983 }, { x: 1195, z: -986 }, car); let k = 0; while (!X.Navi.step(w, J, 1e9)) if (++k > 1e5) break;
    let on = 0; for (const p of J.out.pts) if (Math.hypot(p[0] - 1467, p[1] + 612) < 78) on++;
    on ? fail(`seed 20261140 ${car ? 'car' : 'foot'}: ${on} points of the way on the island at 1467,-612`) : ok(`seed 20261140 ${car ? 'car' : 'foot'}: the way goes round the island at 1467,-612`);
  }
}
if (part('ring')) {
  const RC = X.RD_CLS, HW = 5;   // half a car
  for (const cls of [2, 3, 4]) {
    const C = RC[cls], l = C.md ? C.md + 1.4 + (C.w - 4 - C.md) / C.ln * (C.ln - .5) : C.w * .5, rr = C.w + 18, isl = { x: 0, z: 0, ri: rr - 8, rr, y: 0 }, seg = [];
    for (let x = -480; x <= 480; x += 16) seg.push([x, 0, l]);
    const A = X.Navi.isle([isl], seg), B = X.Navi.lane(A), R = isl.ri + 4.5; let n = 0, worst = 0;
    for (let i = 1; i < A.length - 1; i++) if (Math.abs(Math.hypot(A[i][0], A[i][1]) - R) < .01) { n++; worst = Math.max(worst, Math.abs(Math.hypot(B[i][0], B[i][1]) - rr)); }
    n > 4 && worst <= RC[6].w - HW ? ok(`a class ${cls} road through a roundabout: the ${n} points of the arc within ${worst.toFixed(1)} cells of the middle of the ring`) : fail(`a class ${cls} road through a roundabout: the arc of the way is ${worst.toFixed(1)} cells off the middle of the ring road (half its width is ${RC[6].w}), ${n} points`);
  }
}
// the search for a loop ends: a pass of Rail.make leaves a town out or turns a one-town line to its next side, so a region of at most 6
// towns asks Rail.reachW a few times. A town alone whose line met a village out of its reach was left out, and the search went on with
// no town and the same line for ever: the world of seed 20261146 (region 0,-1, Gordane) never came up
if (part('passes')) {
  const rw = Rail.reachW, mk = Rail.make; let n = 0, most = 0, loops = 0, regs = 0, hang = 0;   // n: asked by the loop being made (one loop may ask for another)
  Rail.reachW = function (...a) { if (++n > 12) throw new Error('no end'); return rw.apply(this, a); };
  Rail.make = function (...a) { const n0 = n; n = 0; try { return mk.apply(this, a); } finally { most = Math.max(most, n); n = n0; } };
  for (const seed of [20261146, 20261129, 4242, 99]) {
    try {
      const T = world(seed, ['town']);
      for (let rz = -2; rz <= 2; rz++) for (let rx = -2; rx <= 2; rx++) { regs++; if (Rail.loop(T, rx, rz)) loops++; }
      if (seed === 20261146) { const r = Rail.loop(T, 0, -1); r && r.st && r.st.length === 1 ? ok(`the town alone of seed ${seed} has its line round its next side (${r.st[0].name})`) : fail(`the town alone of seed ${seed} has no line (${Rail.why})`); }
    } catch (e) { if (e.message !== 'no end') throw e; hang++; console.log('  the search does not end', seed); }
  }
  Rail.reachW = rw; Rail.make = mk;
  hang ? fail(`${hang} worlds: the search for a railway loop does not end`) : ok(`${regs} regions, ${loops} loops: the search ends (Rail.reachW asked ${most} times at most)`);
}
// the streets of a village: one net (pieces that touch, Vill.grow's own test of touching); a footpath that comes in ends on a street,
// and a road that ends at the village has a street up to its very end (before VIL_IN_GW an arm sent to a road could stop short of it)
if (part('vill')) {
  let vs = 0, split = 0, ft = 0, loose = 0, rd = 0, bare = 0;
  const short = (T, s, V) => { let n = 0; for (const e of Roads.into(T, s)) { rd++; let d = 1e9; for (const q of V.st) for (let k = 0; k < q.p.length; k += 2) d = Math.min(d, Math.hypot(q.p[k] - e.x, q.p[k + 1] - e.z)); if (d > 3) { n++; if (T.gw >= C.VIL_IN_GW) console.log('  road ends with no street', T.seed, s.name, Math.round(e.x), Math.round(e.z), Math.round(d)); } } return n; };
  for (const seed of [20261140, 20261129, 20261139, 7, 123456, 99, 4242, 777]) {
    const T = world(seed, ['town']), w = fakeLand(X, null); w.T = T; w.opt = { gw: GW }; w.inf = 1;
    for (let gz = -2; gz <= 2; gz++) for (let gx = -2; gx <= 2; gx++) {
      const s = Settle.cell(T, gx, gz).s; if (!s || s.kind !== 0) continue; const V = Vill.make(T, s); if (!V || !V.st || !V.st.length) continue; vs++;
      const st = V.st, up = st.map((q, i) => i), f = i => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; };
      for (const q of st) for (const o of st) if (o.i > q.i && f(o.i) !== f(q.i)) { let t = false; for (let k = 0; k < q.p.length && !t; k += 2) for (let m = 0; m < o.p.length; m += 2) if (Math.hypot(q.p[k] - o.p[m], q.p[k + 1] - o.p[m + 1]) < q.w + o.w + 8) { t = true; break; } if (t) up[f(o.i)] = f(q.i); }
      const c = new Set(st.map(q => f(q.i))); if (c.size > 1) { split++; console.log('  village in pieces', seed, s.name, c.size); }
      for (const e of Roads.feetInto(T, s)) { if (Math.hypot(e.x - s.x, e.z - s.z) > s.R + 40) continue; ft++; let d = 1e9; for (const q of st) for (let k = 0; k < q.p.length; k += 2) d = Math.min(d, Math.hypot(q.p[k] - e.x, q.p[k + 1] - e.z)); if (d > 24) { loose++; console.log('  footpath ends off the streets', seed, s.name, Math.round(e.x), Math.round(e.z), Math.round(d)); } }
      bare += short(T, s, V);
    }
  }
  split ? fail(`${split} of ${vs} villages with streets in pieces`) : ok(`${vs} villages: one street net each`);
  loose ? fail(`${loose} of ${ft} footpaths into a village end off its streets`) : ok(`${ft} footpaths into villages end on a street`);
  bare ? fail(`${bare} of ${rd} roads that end at a village have no street to their end`) : ok(`${rd} roads that end at a village: a street up to the end of each`);
  { const T = world(20261139, ['town'], C.VIL_IN_GW - 1), s = Settle.cell(T, 1, 1).s, n = s && s.kind === 0 ? short(T, s, Vill.make(T, s)) : -1;   // Porto Sole: the arm towards Costa Bianco's road stopped 110 cells short
    n > 0 ? ok(`the check: before VIL_IN_GW ${n} road of ${s.name} ended with no street`) : fail(`the check finds no bare road end in the old world (${n})`); }
}
// footpaths and roads: a footpath meets a road at its height or passes with room; never on an island
if (part('foot')) {
  // every crossing of a footpath with a road or a railway is level, or has room in fact: FP_CLR between them and the upper of the two
  // on a deck there (or the lower one in a tunnel). Two lines on the ground have no room, however far apart their heights
  const flag = (r, f) => Span.bore(r, f) ? 'tunnel' : Span.over(r, f) ? 'deck' : 'ground';
  const count = (T, x0, z0, x1, z1, say) => {
    const N = T._rn, J = Xing.near4(T, N, x0, z0, x1, z1), IL = [], R = { xs: 0, low: 0, isl: 0, fp: 0, rails: 0 }; for (const j of J) for (const s of j.isl) IL.push(s);
    for (const r of Roads.paths(T, x0, z0, x1, z1)) {
      if (r.cls !== 5) continue; Span.fprof(T, r); R.fp++;
      for (let i = 0; i < r.n; i++) for (const s of IL) if (Math.hypot(r.px[i] - s.x, r.pz[i] - s.z) < s.ri) { R.isl++; if (say) console.log('  footpath on an island', T.s, r.key, Math.round(s.x), Math.round(s.z)); i = r.n; break; }
      for (const o of Rail.cand(T, r.x0, r.z0, r.x1, r.z1, Roads.cand(T, N, r.x0, r.z0, r.x1, r.z1, []))) {
        if (o.cls === 5) continue; const c = []; Roads.cross(r, o, c); if (!c.length) continue; if (o.rail) Rail.prof(T, N, o); else Roads.prof(T, N, o);
        for (let q = 0; q < c.length; q += 3) { R.xs++; if (o.rail) R.rails++;
          const fr = Xing.near(r, c[q + 1], c[q + 2]), fo = Xing.near(o, c[q + 1], c[q + 2]), d = Xing.hy(o, fo) - Xing.hy(r, fr), a = flag(r, fr), b = flag(o, fo);
          if (Math.abs(d) <= 1.5 || Math.abs(d) >= C.FP_CLR && (d > 0 ? b === 'deck' || a === 'tunnel' : a === 'deck' || b === 'tunnel')) continue;
          R.low++; if (say) console.log(`  a footpath (${a}) crosses a ${o.rail ? 'railway' : 'road'} (${b}) ${d.toFixed(1)} off its height`, T.s, r.key, o.key, Math.round(c[q + 1]), Math.round(c[q + 2])); }
      }
    }
    return R;
  };
  const tot = { xs: 0, low: 0, isl: 0, fp: 0, rails: 0 }, FAR = [31337, ['cliff', 'sea'], -3200, 0, -1600, 3200];   // (FAR: a plank bridge under a railway on an embankment, tools/seam.test.mjs)
  for (const [seed, site, x0, z0, x1, z1] of [[20261129, ['town'], -G, -G, 2 * G, 2 * G], [20261139, ['town'], -G, -G, 2 * G, 2 * G], [20261140, ['town'], -G, -G, 2 * G, 2 * G], [7, ['town'], -G, -G, 2 * G, 2 * G], [123456, ['town'], -G, -G, 2 * G, 2 * G], FAR]) {
    const R = count(world(seed, site), x0, z0, x1, z1, true); for (const k in tot) tot[k] += R[k];
  }
  tot.low ? fail(`${tot.low} of ${tot.xs} crossings of a footpath with a road or a railway neither level nor with room (${C.FP_CLR} cells under a deck or over a tunnel)`) : ok(`${tot.xs} crossings of ${tot.fp} footpaths with roads and railways (${tot.rails}): level, or with room to pass`);
  tot.isl ? fail(`${tot.isl} footpaths across the island of a roundabout`) : ok(`no footpath across an island`);
  { const R0 = count(world(FAR[0], FAR[1], C.FP_ROOM_GW - 1), FAR[2], FAR[3], FAR[4], FAR[5], false);   // the reproduction
    R0.low ? ok(`gw ${C.FP_ROOM_GW - 1}: ${R0.low} footpath passes ${C.FP_CLR} cells under a line that lies on the ground there (seed ${FAR[0]})`) : fail(`the reproduction no longer shows the footpath through the embankment at gw ${C.FP_ROOM_GW - 1}`); }
}
if (part('air')) {
  // every column the road of an airport lays (not the island of a roundabout on it, not where another road of its corridor is nearer)
  // lies at the road's own profile, and the profile is no steeper than its class
  const Air = X.Air, count = (T, say) => { const N = T._rn, R = { n: 0, off: 0, worst: 0, steep: 0 };
    for (let rz = -3; rz <= 3; rz++) for (let rx = -3; rx <= 3; rx++) { const A = Air.site(T, rx, rz); if (!A) continue; R.n++; const r = Air.road(T, A); Roads.prof(T, N, r);
      const IL = []; for (const j of Xing.near4(T, N, r.x0 - 80, r.z0 - 80, r.x1 + 80, r.z1 + 80)) for (const q of j.isl) IL.push(q);
      let st = 0; for (let i = 0; i < r.n; i++) { if (i) R.steep = Math.max(R.steep, Math.abs(r.hy[i] - r.hy[i - 1]) / S); if (IL.some(q => Math.hypot(r.px[i] - q.x, r.pz[i] - q.z) < q.ri + 2)) continue;
        const h = T.at(Math.round(r.px[i]), Math.round(r.pz[i])), e = T.dk && T.dk.find(e => e.r === r); if (T.rdr !== r && !e) continue; st = Math.max(st, Math.abs((e ? e.y : h) - r.hy[i])); }
      R.worst = Math.max(R.worst, st); if (st > 1.5) { R.off++; if (say) console.log(`  the road of the airport of ${A.name} (seed ${T.s}) is built ${st.toFixed(1)} off its profile; the field at ${A.y}, the town at ${A.s.y}`); } }
    return R; };
  const tot = { n: 0, off: 0, worst: 0, steep: 0 };
  for (const [seed, site] of [[20261129, ['town']], [5, ['town', 'lake']], [777, ['town']]]) { const R = count(world(seed, site), true); tot.n += R.n; tot.off += R.off; tot.worst = Math.max(tot.worst, R.worst); tot.steep = Math.max(tot.steep, R.steep); }
  tot.off || !tot.n ? fail(`${tot.off} of ${tot.n} airport roads are built off their own profile (${tot.worst.toFixed(1)} cells at most)`) : ok(`${tot.n} airport roads: built at their profile (${tot.worst.toFixed(1)} off at most)`);
  tot.steep > X.RD_CLS[2].sl + .005 ? fail(`an airport road climbs ${tot.steep.toFixed(3)} a cell, its class allows ${X.RD_CLS[2].sl.toFixed(3)}`) : ok(`no airport road steeper than its class (${tot.steep.toFixed(3)} of ${X.RD_CLS[2].sl.toFixed(3)})`);
  { const R0 = count(world(20261129, ['town'], C.AIR_RD_GW - 1), false); R0.off ? ok(`gw ${C.AIR_RD_GW - 1}: ${R0.off} of ${R0.n} airport roads of seed 20261129 were cut down by the pad of their field (${R0.worst.toFixed(1)} cells at most)`) : fail(`the reproduction no longer shows an airport road off its profile at gw ${C.AIR_RD_GW - 1}`); }
}
// A square (PLAZA on the plan: the main square, a forecourt, a yard) is paved, and the plan counts paving as what a car drives on; what
// the square is furnished with is in the boxes of the plan. The street pieces of a town are drawn to the middle of its square, so both
// nets ran over it, through the stalls. Here what stands on the squares is found from the plan itself (not Urban.stands): the cells of
// a square within half a car (4 cells) of a box wheels do not climb, or of a tree.
if (part('square')) {
  const { Navi, Urban, SM } = X, full = Navi.full; Navi.full = 1;
  const mk = (seed, opt, gw = GW) => { const T = new X.Terr(seed, 120, 124, { ...opt, gw }); T.at(0, 0); const w = fakeLand(X, null); w.T = T; w.opt = { gw }; w.inf = 1; return w; };
  const taken = P => { const S = P.S, m = P.m, r = 4, b = new Uint8Array(S * S), mark = (x0, z0, x1, z1) => { for (let z = Math.max(0, z0 - r - P.oz); z <= Math.min(S - 1, z1 + r - P.oz); z++) for (let x = Math.max(0, x0 - r - P.ox); x <= Math.min(S - 1, x1 + r - P.ox); x++) if (m[z * S + x] === SM.PLAZA) b[z * S + x] = 1; };
    for (const q of P.boxes || []) if (q[4] >= 2 && q[1] <= 12) mark(q[0], q[2], q[3], q[5]); for (const t of P.trees || []) mark(Math.round(t.x), Math.round(t.z), Math.round(t.x), Math.round(t.z)); return b; };
  const route = (w, a, b) => { const J = Navi.start(w, { x: a[0], z: a[1] }, { x: b[0], z: b[1] }, true); let n = 0; while (!Navi.step(w, J, 1e9)) if (++n > 1e5) throw new Error('no end'); return J.out; };
  const fresh = P => { delete P._tg; delete P._sb; delete P._drv; delete P._drvc; P.net = null; };
  const parts = (N, E, car) => { const g = new Int32Array(N.length).fill(-1); let n = 0; for (let i = 0; i < N.length; i++) { if (g[i] >= 0 || !N[i].e.some(k => !car || E[k].cc !== Infinity)) continue; const st = [i]; g[i] = n; while (st.length) { const k = st.pop(); for (const ei of N[k].e) { const e = E[ei], o = e.a === k ? e.b : e.a; if (g[o] < 0 && !(car && e.cc === Infinity)) { g[o] = n; st.push(o); } } } n++; } return n; };
  // one town: the edges of both nets and 24 ways across it between its streets, against what stands on its squares
  const look = (w, s) => {
    const P = Settle.plan(w, s), S = P.S, tk = taken(P), on = (x, z) => { const i = Math.round(x - P.ox), j = Math.round(z - P.oz); return i >= 0 && j >= 0 && i < S && j < S && tk[j * S + i]; };
    const line = (ax, az, bx, bz) => { const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az))); let h = 0; for (let k = 0; k <= n; k++) if (on(ax + (bx - ax) * k / n, az + (bz - az) * k / n)) h++; return h; };
    const R = { tg: 0, net: 0, ways: 0, thru: 0, cells: 0, at: null, pt: 0, pn: 0 }, G = Navi.tg(P, s.kind), net = P.rd ? Urban.net(P) : null;
    if (G) { for (const e of G.E) if (e.cc !== Infinity && line(G.N[e.a].x, G.N[e.a].z, G.N[e.b].x, G.N[e.b].z)) R.tg++; R.pt = parts(G.N, G.E, true); }
    if (net) { for (const e of net.E) if (line(net.N[e.a].x, net.N[e.a].z, net.N[e.b].x, net.N[e.b].z)) R.net++; R.pn = parts(net.N, net.E, false); }
    const ends = []; if (G) for (let k = 0; k < 12; k++) { const a = k * Math.PI / 6, m = Navi.near(G, s.x + Math.cos(a) * s.R * .45, s.z + Math.sin(a) * s.R * .45, true); let b = null; for (const o of m.values()) if (!b || o.d < b.d) b = o; if (b) ends.push([b.x, b.z]); }
    for (let i = 0; i < ends.length; i++) for (const j of [(i + 6) % ends.length, (i + 4) % ends.length]) { if (j === i) continue; const p = route(w, ends[i], ends[j]).pts; let h = 0; R.ways++;
      for (let k = 1; k < p.length; k++) if (Math.hypot(p[k][0] - s.x, p[k][1] - s.z) < s.R && Math.hypot(p[k - 1][0] - s.x, p[k - 1][1] - s.z) < s.R) { const c = line(p[k - 1][0], p[k - 1][1], p[k][0], p[k][1]); if (c && !R.at) R.at = [Math.round(p[k][0]), Math.round(p[k][1])]; h += c; }
      if (h) { R.thru++; R.cells += h; } }
    return R;
  };
  // the same town with the rule off (nothing stands anywhere): what the nets were before
  const before = (w, s) => { const P = Settle.plan(w, s), st = Urban.stands; Urban.stands = Q => new Uint8Array(Q.S * Q.S); fresh(P); let R; try { R = look(w, s); } finally { Urban.stands = st; fresh(P); } return R; };
  const towns = [];
  { const w = mk(5228564, { site: ['island'], biome: 'desert' }, 89); towns.push([w, Settle.at(w.T, -3722, 920), 'the square of the report']); }   // the world of the report (gw 89)
  { const w = mk(20261139, { site: ['town'] }); for (let gz = -1; gz <= 1; gz++) for (let gx = -1; gx <= 1; gx++) { const s = Settle.cell(w.T, gx, gz).s; if (s && s.kind > 0) towns.push([w, s, '']); }
  }
  { const w = mk(20261129, { site: ['town'] }, 91), s = Settle.over(w.T, 2464, 2196, 2544, 2276, []).find(q => q.kind > 0);   // (the town as the worlds of gw 91 have it)
    if (s) towns.push([w, s, 'streets that meet only on the square']); else fail('seed 20261129 gw 91: no town at 2504,2236 (the town whose streets met only on its square)'); }
  { const w = mk(20261140, { site: ['river'] }); for (let gz = -1; gz <= 1; gz++) for (let gx = -1; gx <= 1; gx++) { const s = Settle.cell(w.T, gx, gz).s; if (s && s.kind > 0) towns.push([w, s, '']); } }
  let n = 0, old = 0, split = 0;
  for (const [w, s, why] of towns) {
    if (!s) { fail('no town where one is expected'); continue; } n++;
    const B = before(w, s), R = look(w, s), id = `seed ${w.T.s} ${s.name}`;
    if (R.tg || R.net) fail(`${id}: ${R.tg} edges of the navigator's car net and ${R.net} of the traffic net run through what stands on a square`);
    if (R.thru) fail(`${id}: ${R.thru} of ${R.ways} ways of a car run through what stands on a square (${R.cells} cells, first at ${R.at})`);
    if (R.pt > B.pt || R.pn > B.pn) fail(`${id}: the rule leaves the town in more parts (the navigator's car net ${B.pt} → ${R.pt}, the traffic net ${B.pn} → ${R.pn}): streets that met on the square are not joined round it`);
    if (B.thru || B.tg || B.net) old++;
    if (why) {
      // the reproductions: before the rule the car nets of this town ran through the stalls; with the rule and no way round, its net fell apart
      if (why === 'the square of the report') B.tg && B.net ? ok(`${id}: before the rule ${B.tg} edges of the navigator's car net and ${B.net} of the traffic net ran through what stands on its square, now ${R.tg} and ${R.net}`) : fail(`${id}: the old fault is not seen (no edge of a car net through the stalls with the rule off): the test would not catch it`);
      else { const P = Settle.plan(w, s), by = Urban.bypass; Urban.bypass = () => []; fresh(P); const G = Navi.tg(P, s.kind), net = Urban.net(P), a = parts(G.N, G.E, true), b = parts(net.N, net.E, false); Urban.bypass = by; fresh(P);
        a > R.pt && b > R.pn ? (split++, ok(`${id}: without the way round the square its nets fall in ${a} and ${b} parts, with it ${R.pt} and ${R.pn}`)) : fail(`${id}: the town no longer shows streets that meet only on its square (${a}/${b} parts without the way round, ${R.pt}/${R.pn} with it): the test would not catch a lost way round`); }
    }
  }
  if (!fails) ok(`${n} towns: no car net and no way of a car through what stands on a square (before the rule: in ${old} of them)`);
  Navi.full = full;
}
// Where the way of a taxi to a person ends (Taxi.stop, 79_taxi.js). The navigator's way ends with a piece from the road to the person's own
// place; the car keeps to the road, and it does not drive a bend that turns back on itself within the last cells of the way to save the
// person a few steps. Persons stand by the kerbs of the streets of real towns, either side, and the taxi comes from four sides.
if (part('stop')) {
  const { Navi, Taxi, TAXI } = X, full = Navi.full; Navi.full = 1;
  const mk = (seed, o, gw = GW) => { const T = new X.Terr(seed, 120, 124, { ...o, gw }); T.at(0, 0); const w = fakeLand(X, null); w.T = T; w.opt = { gw }; w.inf = 1; return w; };
  const way = (w, a, b) => { const J = Navi.start(w, { x: a[0], z: a[1] }, { x: b[0], z: b[1] }, true); let n = 0; while (!Navi.step(w, J, 1e9)) if (++n > 1e5) throw new Error('no end'); const raw = J.out.pts; return [Navi.carWay(raw), raw]; };   // (the way along the roads and streets, as the game hands it over where both ends are on them: no piece over open land, Navi.ends)
  // how far the line turns away from the direction it had `tail` cells before its end (radians, the most over those cells; the direction
  // over steps of 3 cells: a rounded corner of a line is made of pieces far shorter than a cell)
  const bend = (l, tail) => { const P = l.pts, C = l.cum, at = s => { let i = 0; while (i < P.length - 2 && C[i + 1] < s) i++; const d = C[i + 1] - C[i], f = d > 0 ? Math.min(1, Math.max(0, (s - C[i]) / d)) : 0; return [P[i][0] + (P[i + 1][0] - P[i][0]) * f, P[i][1] + (P[i + 1][1] - P[i][1]) * f]; };
    const s0 = Math.max(0, l.L - tail), hd = s => { const a = at(s), b = at(Math.min(l.L, s + 3)); return Math.atan2(b[0] - a[0], b[1] - a[1]); }; if (l.L - s0 < 6) return 0;
    const h0 = hd(s0); let m = 0; for (let q = s0 + 3; q < l.L - 1; q += 3) { let d = Math.abs(hd(q) - h0) % (2 * Math.PI); if (d > Math.PI) d = 2 * Math.PI - d; m = Math.max(m, d); } return m; };
  const look = (w, p, from) => { const R = { n: 0, hop: 0, back: 0, far: 0, was: 0, at: null };
    for (const a of from) { const [l, raw] = way(w, a, p); if (l.L < 60) continue; const hop = raw[raw.length - 1][2] == null, s = Taxi.stop(l, raw, p[0], p[1]), e = s.pts[s.pts.length - 1]; R.n++;
      if (bend(Navi.line(l.pts.slice(0, hop ? -1 : l.pts.length)), TAXI.tail) > TAXI.bend) R.was++;   // (the road part of the navigator's own line)
      if (hop && s.L > l.L - .01 && l.L - l.cum[l.cum.length - 2] > 1) { R.hop++; R.at = R.at || p; }   // the walk is driven
      if (bend(s, TAXI.tail) > TAXI.bend + .2) { R.back++; R.at = R.at || p; }
      if (Math.hypot(e[0] - p[0], e[1] - p[1]) > 60) { R.far++; R.at = R.at || p; } }
    return R; };
  // the person of the report: on the main street east of the square of Elgby, nearer to its middle than the lane of the car runs
  { const w = mk(5228564, { site: ['island'], biome: 'desert' }, 89), p = [-3533, 786], from = [[-3900, 1000], [-3700, 700], [-3400, 900], [-3600, 1000]], R = look(w, p, from);
    // the old rule of the lane (the right of the direction between the two neighbours of a point, whatever they are) and the old end of
    // the taxi's way (the nearest point of the whole line): the hook at the end of the way, driven to its tip
    const lane = Navi.lane, stop = Taxi.stop; let old = 0;
    Navi.lane = P => { if (P.length < 3) return P; const out = [P[0]]; for (let i = 1; i < P.length - 1; i++) { const dx = P[i + 1][0] - P[i - 1][0], dz = P[i + 1][1] - P[i - 1][1], d = Math.hypot(dx, dz) || 1, o = P[i][2] || 0; out.push([P[i][0] - dz / d * o, P[i][1] + dx / d * o]); } out.push(P[P.length - 1]); return out; };
    try { for (const a of from) { const [l] = way(w, a, p); if (bend(l, TAXI.tail + 12) > TAXI.bend) old++; } } finally { Navi.lane = lane; Taxi.stop = stop; }
    if (R.hop || R.back || R.was) fail(`Elgby, the person of the report at -3533,786: ${R.was} of ${R.n} ways of the navigator double back at their end, ${R.hop} ways of the taxi end on the walk across the street, ${R.back} double back within their last ${TAXI.tail} cells`);
    else if (!old) fail('Elgby, the person of the report: the old rule of the lane no longer makes a hook at the end of the way (the old fault is not shown: find another place for this check)');
    else ok(`Elgby, the person of the report: with the old rule of the lane ${old} of ${R.n} ways doubled back at their end (a hook a lane wide), now none, and the taxi's way ends on the road`); }
  // persons by the kerbs of whole towns
  const towns = [];
  { const w = mk(5228564, { site: ['island'], biome: 'desert' }, 89); towns.push([w, Settle.at(w.T, -3722, 920)]); }
  { const w = mk(20261139, { site: ['town'] }); for (let gz = -1; gz <= 1; gz++) for (let gx = -1; gx <= 1; gx++) { const s = Settle.cell(w.T, gx, gz).s; if (s && s.kind > 0) towns.push([w, s]); } }
  let n = 0, was = 0, hop = 0, back = 0, far = 0, pn = 0, at = null;
  for (const [w, s] of towns) { const P = Settle.plan(w, s), G2 = P && Navi.tg(P, s.kind); if (!G2) continue;
    const E = G2.E.filter(e => e.cc !== Infinity && e.len > 30), from = [0, 1, 2, 3].map(k => [s.x + Math.cos(k * Math.PI / 2 + .4) * (s.R + 150), s.z + Math.sin(k * Math.PI / 2 + .4) * (s.R + 150)]);
    for (let k = 0; k < 16 && E.length; k++) { const e = E[(k * 7919) % E.length], A = G2.N[e.a], B = G2.N[e.b], t = .2 + .6 * ((k * 37) % 10) / 10, dx = (B.x - A.x) / e.len, dz = (B.z - A.z) / e.len, o = (k % 2 ? 1 : -1) * (2 + k % 5);
      const R = look(w, [A.x + (B.x - A.x) * t + dz * o, A.z + (B.z - A.z) * t - dx * o], from); pn++; n += R.n; was += R.was; hop += R.hop; back += R.back; far += R.far; at = at || (R.at && [s.name, ...R.at.map(Math.round)]); } }
  if (hop || back || far) fail(`${hop} of ${n} ways of a taxi to ${pn} persons by the kerbs of ${towns.length} towns end on the walk to the person, ${back} double back within their last ${TAXI.tail} cells, ${far} end more than 60 cells from the person (first: ${at})`);
  else ok(`${n} ways of a taxi to ${pn} persons by the kerbs of ${towns.length} towns end on the road, without a bend back at the end and within 60 cells of the person (the navigator's own ways doubled back at the end in ${was} of them)`);
  Navi.full = full;
}
console.log(fails ? `${fails} FAILED` : 'ok'); process.exit(fails ? 1 : 0);
