// The railways (src/game/35_track.js, worlds since GENV.gw 23) without a browser.
//   node tools/rail.mjs map <file.ppm> [seed cx cz span px]   — the land, the roads, the loops (black and white), stations (blue), crossings (red)
//   node tools/rail.mjs test                                  — checks over many seeds
//   node tools/rail.mjs info [seed]                           — the loops around home: length, stations, crossings, bridges
import { load, drawMap } from './roads.mjs';
import fs from 'node:fs';
const X = load(), R = X.Roads, RL = X.Rail, G = X.ST_G, GW = +(process.env.GW || (await import('./genv.mjs')).GW);
const world = (seed, site) => new X.Terr(seed, 120, 124, { site: site || ['town'], gw: GW });
const cmd = process.argv[2];
const ppmRead = f => { const b = fs.readFileSync(f), m = /^P6\s+(\d+)\s+(\d+)\s+255\s/.exec(b.toString('latin1', 0, 40)); return { W: +m[1], H: +m[2], o: m[0].length, b }; };
function railMap(T, file, cx, cz, span, W) {
  drawMap(X, T, file, cx, cz, span, W);
  const P = ppmRead(file), sc = span / W, px = (x, z, c, r) => { const u = Math.round((x - cx) / sc + W / 2), v = Math.round((z - cz) / sc + W / 2); for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) { if (u + a < 0 || v + b < 0 || u + a >= W || v + b >= W) continue; const o = P.o + ((v + b) * W + u + a) * 3; P.b[o] = c[0]; P.b[o + 1] = c[1]; P.b[o + 2] = c[2]; } };
  for (const r of RL.list(T, cx - span / 2, cz - span / 2, cx + span / 2, cz + span / 2, 1)) {
    for (let i = 0; i < r.n; i++) px(r.px[i], r.pz[i], r.br[i] ? [255, 255, 255] : (i >> 2) & 1 ? [0, 0, 0] : [240, 240, 240], 1);
    for (const q of r.st) px(r.px[q.i], r.pz[q.i], [40, 90, 255], 4);
    for (const j of r.xs) px(j.x, j.z, [255, 30, 30], 3);
  }
  fs.writeFileSync(file, P.b);
}
if (cmd === 'map') {
  const a = process.argv, T = world(+(a[4] || 20261129)); const t0 = performance.now();
  railMap(T, a[3], +(a[5] || 0), +(a[6] || 0), +(a[7] || 16000), +(a[8] || 800)); console.log('map', Math.round(performance.now() - t0), 'ms');
}
if (cmd === 'info') {
  const T = world(+(process.argv[3] || 20261129)); let t0 = performance.now();
  const L = RL.list(T, -2 * G, -2 * G, 3 * G, 3 * G, 0); console.log('lines', Math.round(performance.now() - t0), 'ms', L.length);
  t0 = performance.now(); RL.list(T, -2 * G, -2 * G, 3 * G, 3 * G, 1); console.log('heights', Math.round(performance.now() - t0), 'ms');
  for (const r of L) {
    const tt = RL.tt(r), xs = r.xs.length, fly = []; for (const j of X.Xing.pair ? [] : []) fly.push(j);
    console.log(r.key, 'len', r.len, 'stations', r.st.map(q => q.name + '@' + q.i).join(', '), 'crossings', xs, 'spans', r.sp.length, r.sp.map(s => X.SP_NAME[s.ty] + ':' + s.L).join(' '), 'period', Math.round(tt.P), 's trains', tt.m);
  }
}
if (cmd === 'test') {
  let bad = 0, loops = 0, st = 0, xs = 0, fly = 0, steep = 0; const fail = m => { bad++; console.log('FAIL', m); };
  for (const seed of [20261129, 20261139, 7, 123456, 99, 4242]) for (const site of [['town'], ['river'], ['island', 'sea']]) {
    const A = world(seed, site), B = world(seed, site);
    for (let gz = -2; gz <= 2; gz++) for (let gx = -2; gx <= 2; gx++) A.at(gx * G + 800, gz * G + 800);
    const LA = RL.list(A, -2 * G, -2 * G, 3 * G, 3 * G, 1), LB = []; for (let gz = 2; gz >= -2; gz--) for (let gx = 2; gx >= -2; gx--) for (const r of RL.list(B, gx * G, gz * G, gx * G + G, gz * G + G, 1)) if (!LB.includes(r)) LB.push(r);
    const sig = r => r.key + ':' + r.n + ':' + Math.round(r.px[r.n >> 1]) + ':' + r.hy[r.n >> 1].toFixed(2) + ':' + r.st.length + ':' + r.xs.length;
    const sa = new Set(LA.map(sig)), sb = new Set(LB.map(sig)); for (const k of sa) if (!sb.has(k)) fail(`seed ${seed} ${site}: loop ${k} differs with the order of the questions`);
    for (const r of LA) {
      loops++; st += r.st.length; xs += r.xs.length; const s = 16 / 40;
      if (!r.ln && (Math.abs(r.px[0] - r.px[r.n - 1]) > .01 || Math.abs(r.hy[0] - r.hy[r.n - 1]) > .01)) fail(`${r.key}: not closed`);   // (a line from town to town is open: its timetable in tools/rline.test.mjs)
      for (let i = 1; i < r.n; i++) { const d = Math.abs(r.hy[i] - r.hy[i - 1]); if (d > s * 2 + .3) { steep++; if (steep < 12) console.log('steep', r.key, i, d.toFixed(2), r.hy[i - 1].toFixed(1), r.hy[i].toFixed(1)); } }
      // the track keeps clear of the settlements, of the home and its street
      for (let i = 0; i < r.n; i += 2) { const o = X.Settle.at(A, r.px[i], r.pz[i]); if (o && Math.hypot(r.px[i] - o.x, r.pz[i] - o.z) < o.R && Math.abs(r.hy[i] - o.y) > .6) { fail(`${r.key} runs through ${o.name} (kind ${o.kind}) at ${r.hy[i].toFixed(1)}, not at its level ${o.y}`); break; } }
      const hz = A._rn.hz; for (let i = 0; i < r.n; i++) if (r.px[i] > hz[0] && r.px[i] < hz[2] && r.pz[i] > hz[1] && r.pz[i] < hz[3]) { fail(`${r.key} runs through the home zone`); break; }
      // the stations: the platform within reach of its town, flat at its height
      for (const q of r.st) { const d = Math.hypot(r.px[q.i] - q.s.x, r.pz[q.i] - q.s.z) - q.s.R; if (d < 40 || d > 400) fail(`${r.key}: station ${q.name} ${Math.round(d)} cells from the edge`); for (let k = -10; k <= 10; k++) { const i = RL.wrap(r, q.i + k); if (Math.abs(r.hy[i] - q.y) > .6) { fail(`${r.key}: platform of ${q.name} not level (${r.hy[i].toFixed(1)} vs ${q.y})`); break; } } }
      // a level crossing: the track and the road at one height there
      for (const j of r.xs) { const o = j.A.rail ? j.B : j.A, io = j.A.rail ? j.iB : j.iA, ir = j.A.rail ? j.iA : j.iB; R.prof(A, A._rn, o); const yo = X.Xing.hy(o, io), yr = X.Xing.hy(r, ir); if (Math.abs(yo - yr) > 1.05) fail(`${r.key}: crossing at ${Math.round(j.x)},${Math.round(j.z)} road ${yo.toFixed(1)} track ${yr.toFixed(1)}`); }
      // the timetable: every train goes round, the crossing opens and closes
      const tt = RL.tt(r); if (!r.ln && !(tt.P > 0 && tt.seg.length === r.st.length)) fail(`${r.key}: timetable`);
      if (!r.ln) { let last = RL.at(r, 0, 0).s, run = 0; for (let t = 1; t < tt.P; t += 1) { const q = RL.at(r, 0, t), d = ((q.s - last) % tt.L + tt.L) % tt.L; if (d > 62) { fail(`${r.key}: train jumps ${d.toFixed(1)} at ${t}`); break; } run += d; last = q.s; }
      if (Math.abs(run - tt.L) > 70) fail(`${r.key}: one period runs ${Math.round(run)} of ${Math.round(tt.L)}`); }
      if (r.xs.length) { const j = r.xs[0], s0 = (j.A.rail ? j.iA : j.iB) * 16; let on = 0, off = 0; for (let t = 0; t < tt.P; t += 2) RL.xstate(r, s0, t).on ? on++ : off++; if (!on || !off) fail(`${r.key}: crossing always ${on ? 'closed' : 'open'}`); }
    }
  }
  console.log(`${loops} loops, ${st} stations, ${xs} level crossings, steep steps ${steep}`);
  if (steep) fail(`${steep} steps in the tracks steeper than twice the grade (a train follows them: none may be left)`);
  // (worlds since RL_MEET_GW) the grade lines far round the home, in the worlds where the critic of the railways found steps (2026-12-03) and in
  // others: a loop turned back through a village 4 points behind the platform of a city 7 cells higher (seed 20261202 at 3329,6811), another
  // through a village and on past the skirt of a town 7 cells higher (seed 20261129 at 3881,6388); in worlds before RL_OVER_GW a loop was
  // asked a storey over a highway held at its city's level between two crossings with another loop (seed 987654321 at -915,-3098 and
  // -603,-3261, steps of 9 and 21 cells). And two at crossings of open lines: a road beside a greater road was given the track's height at
  // that road's bridge three points on (seed 17 at -4153,-8382, a step of 14 cells), a track was lifted to a level crossing within the flat
  // of the next one (seed 101 at 6996,-2666). No step in any grade line, and every loop meets the holds of its line (Rail.unmet)
  if (X.RL_MEET_GW && GW >= X.RL_MEET_GW) {
    // the runs of a track along a road in the worlds below: a ceiling that only falls. The two left: seed 4, the loop rl2147516415 runs beside the dirt
    // road e2147647485:2147516414 at 1981,-2269 for 144 cells and crosses it by a corner of its plan with a short leg (Rail.square has no room);
    // seed 12, the line ln2147516416 goes round the airfield of its town where the town's ring road o2147581954 passes the field, 288 cells at 3097,3707
    const SIDE_KNOWN = 2;
    // the crossings of a railway and a road under 30° in the same worlds, a ceiling that only falls: those Rail.square has no room to turn (a corner of a
    // plan with a short leg, a platform's straight, a road that passes an airfield where the line goes round it)
    const SHARP_KNOWN = 10;
    let far = 0, lines = 0, um = 0, tight = 0, rmin = 1e9, side = 0, sideL = 0, bed = 0, dbl = 0, knot = 0, lcb = 0, sharp = 0;
    // (worlds of the route rules) the land under every track of every double line of these worlds, walked the way the critic of the railways walks it
    // (tools/critics/rails.mjs lanes): no step. A road bridge over a double line was as long as over one track, and the feet of its abutments
    // stood on the outer rails (the report of 2026-12-03; seed 1045821913 forest at 3692,1040: 14 cells up and down on each track). At world
    // version 102 these worlds had 34 such steps in six of them; the deck sized by the whole bed (Rail.bedW of RD_FIT_GW) leaves 26 in one,
    // the route rules none
    const { lanes } = await import('./critics/rails.mjs');
    // (a gate the tools do not hand out reads as "not yet" and its checks are silently skipped: the checks of the route rules were, after a merge)
    for (const k of ['RL_MEET_GW', 'RL_TURN_GW', 'RL_SIDE_GW', 'LN_XR_GW', 'LN_PLAT_GW', 'RL_PAIR_GW', 'RL_CTL_GW', 'LN_LEAD', 'RL_RMIN']) if (!X[k]) fail(`tools/roads.mjs does not hand out ${k}`);
    const FAR = [[987654321, ['mount'], 6400], [20261129, ['town', 'mount'], 8000], [20261202, ['town'], 6400], [17, ['town'], 8000], [101, ['town'], 8000], [55, ['town'], 6400], [3418645655, ['town'], 6400], [123456, ['town'], 6400], [4, ['town'], 6400], [15, ['town'], 6400], [13, ['town'], 8000],
      // (and what the critic found in worlds of other sites: a step of 45.6 between two crossings, a line through a village of a forest, the throats of two yards)
      [37, ['town'], 8000], [1045821913, ['forest'], 6400], [1271045454, ['lake', 'forest'], 6400], [1171619097, ['any'], 6400],
      // (a loop through the yard of a terminus: both held at the town's height, one lifted a storey inside its own yard, steps of 12 and 5.7)
      [1469671222, ['river'], 6400],
      // (a loop that went round a village and back across itself; a double line between a town and its airfield: on the pad of the field,
      // then a storey up beside the field's road without the room for it, steps of 18.7, 5.9 and 4)
      [2127033232, ['forest'], 8000], [12, ['town'], 8000], [8086, ['town'], 8000],
      // (a road on a deck over the platform of a terminus: 6 and 2 cells from its middle)
      [22, ['town'], 6400], [20, ['town'], 6400]];
    // a railway crosses itself nowhere: two pieces of its line that are not neighbours do not cut each other
    const knots = r => { const m = r.n - 1, o = (ax, az, bx, bz, cx, cz) => (bx - ax) * (cz - az) - (bz - az) * (cx - ax); let n = 0;
      for (let i = 0; i < m; i++) for (let j = i + 2; j < m; j++) { if (!r.ln && !i && j === m - 1) continue; const a = [r.px[i], r.pz[i], r.px[i + 1], r.pz[i + 1]], b = [r.px[j], r.pz[j], r.px[j + 1], r.pz[j + 1]];
        if (o(a[0], a[1], a[2], a[3], b[0], b[1]) * o(a[0], a[1], a[2], a[3], b[2], b[3]) < 0 && o(b[0], b[1], b[2], b[3], a[0], a[1]) * o(b[0], b[1], b[2], b[3], a[2], a[3]) < 0) { n++; console.log('knot', r.key, i, j, Math.round(r.px[i]) + ',' + Math.round(r.pz[i])); } }
      return n; };
    // a road is no bridge where it meets a track on the level, unless there is water under it (the two share one bank: Span.emb)
    const lcbr = r => { let n = 0; for (const j of r.xs || []) { const O = j.A === r ? j.B : j.A, i = Math.round(j.A === r ? j.iB : j.iA); if (O.rail || !O.br || !O.br[i] || O.wet && O.wet[i] || O.wl && O.gn && O.gn[i] < O.wl[i] - 1) continue; n++; console.log('a bridge at a level crossing', r.key, O.key, Math.round(j.x) + ',' + Math.round(j.z)); } return n; };
    // Rail.room, the heights a hold with a flat piece may take between what cannot move: a platform at 73 over points 50 ± 5 of an open line leaves a
    // flat of 2 points each way round point 40 the grade of 3 points (its nearer end is 3 points from the platform's), whatever height the line has there
    { const s7 = X.RD_CLS[7].sl * X.RD_STEP, q = { ln: 1, n: 100, p0: new Float32Array(100).fill(80), H0: [{ c: 50, y: 73, k: 5 }] }, [lo, hi] = RL.room({ gw: GW }, q, 40, 2), [l2, h2] = RL.room({ gw: GW }, q, 50, 2), [l3, h3] = RL.room({ gw: GW }, { ln: 1, n: 100, p0: q.p0, H0: [] }, 40, 2);
      if (Math.abs(lo - (73 - 3 * s7)) > 1e-6 || Math.abs(hi - (73 + 3 * s7)) > 1e-6 || l2 !== 73 || h2 !== 73 || l3 > -1e8 || h3 < 1e8) fail(`Rail.room: ${lo.toFixed(2)}..${hi.toFixed(2)} round a platform at 73, expected ${(73 - 3 * s7).toFixed(2)}..${(73 + 3 * s7).toFixed(2)}; on it ${l2}..${h2}`); }
    // The way out of a yard, on made ground (no world: the discs of the settlements are given). A yard runs along +x and ends at 160,0, a
    // settlement of radius 440 stands 430 cells ahead of it, the line goes on to a yard at 1300,0.
    if (X.RL_TURN_GW && GW >= X.RL_TURN_GW && X.LN_LEAD) { const sd0 = RL.sdiscs, town = { name: 'ahead' }, own = { name: 'own' }, corners = V => { let m = 1e9; for (let i = 2; i + 3 < V.length; i += 2) m = Math.min(m, RL.rcorner(V[i - 2], V[i - 1], V[i], V[i + 1], V[i + 2], V[i + 3])); return m; };
      try {
        // Rail.skirt: the way round begins at the tangent of the end, not with a step back to a corner of the polygon behind it: no corner under 40
        RL.sdiscs = () => [{ o: town, x: 590, z: 0, R: 440 }];
        const V = RL.skirt({ gw: GW }, [0, 0, 160, 0, 600, 10, 1300, 0, 1460, 0], () => 0, new Set(['0,0', '160,0', '1300,0', '1460,0']), []), m = V ? corners(V) : 0, back = V ? V[4] < 160 - 1 : 1;
        if (!V || m < 40 || back) fail(`Rail.skirt from a yard that faces a settlement: ${V ? 'tightest corner ' + m.toFixed(0) + (back ? ', the way begins with a step back to x ' + V[4].toFixed(0) : '') : 'no way'}`);
        // Rail.yroom (the curve begins at x 100): no settlement ahead: room; one of radius 300 whose rim is there: none; the same one 200 to the side: room on the
        // other side; that side taken by the yard's own town: none
        const q = { c: [0, 0], ux: 1, uz: 0, E: own }, Uy = X.LN_UC + 100, L = X.LN_LEAD, ask = D => { RL.sdiscs = () => D; return RL.yroom({ gw: GW }, q, Uy, () => 0); };
        const r0 = ask([]), r1 = ask([{ o: town, x: 400, z: 0, R: 300 }]), r2 = ask([{ o: town, x: 400, z: 200, R: 300 }]), r3 = ask([{ o: town, x: 400, z: 200, R: 300 }, { o: own, x: 100, z: -400, R: 400 - L }]);
        if (!r0 || r1 || !r2 || r3) fail(`Rail.yroom: free ${r0}, a settlement dead ahead ${r1}, to one side ${r2}, with the own town on the other side ${r3} (true, false, true, false expected)`);
      } finally { RL.sdiscs = sd0; }
      // Rail.xrail, a railway across a yard (the yard from 0,0 to 600,0 level at 80, the loop straight across it at x 300, a storey is 24 cells,
      // the grade .727 a point): no loop: 0; a loop free of holds: 1 (it passes as a road that can); held at 80 at the crossing (it runs through
      // the town at its level): what a road that cannot pass counts; held at 80 twelve points away: the same (8.7 cells of room);
      // held 60 points away: 1; and a loop that runs along the yard in its bed is in it for all that length
      if (X.LN_XR_GW && GW >= X.LN_XR_GW) { const d0 = RL.drafts; try {
        const mk = (H0, along) => { const n = 121, px = new Float32Array(n), pz = new Float32Array(n); for (let i = 0; i < n; i++) { px[i] = along ? (i - 60) * 16 + 300 : 300; pz[i] = along ? 20 : (i - 60) * 16; } return { rail: 1, n, px, pz, p0: new Float32Array(n).fill(80), H0, x0: -1e4, x1: 1e4, z0: -1e4, z1: 1e4 }; };
        const ask = L => { RL.drafts = () => L; return RL.xrail({ gw: GW }, 0, 0, 600, 0, 80); };
        const a0 = ask([]), a1 = ask([mk([])]), a2 = ask([mk([{ c: 60, y: 80, k: 2 }])]), a3 = ask([mk([{ c: 48, y: 80, k: 0 }])]), a4 = ask([mk([{ c: 0, y: 80, k: 0 }])]), a5 = ask([mk([{ c: 60, y: 104, k: 40 }], 1)]), a6 = ask([Object.assign(mk([{ c: 60, y: 80, k: 2 }]), { ln: 1 })]);
        if (a0 !== 0 || a1 !== 1 || a2 !== X.LN_XBAD || a3 !== X.LN_XBAD || a4 !== 1 || a5 !== 1 || a6 !== 0) fail(`Rail.xrail: none ${a0}, free ${a1}, held at the yard's level there ${a2}, twelve points away ${a3}, sixty points away ${a4}, along the yard a storey up ${a5}, a line of a neighbour ${a6} (0, 1, ${X.LN_XBAD}, ${X.LN_XBAD}, 1, 1, 0 expected)`);
      } finally { RL.drafts = d0; } }
      // Rail.xcount, a road across a yard (the yard along x, the middle of its platform at 0,0, level at 80; the road free of holds, so it
      // could pass a storey over): across the platform and 150 cells along it, where the train stands, it counts as a road that cannot pass;
      // in the throat (340 cells) and behind the train towards the buffers (400 cells) as one that can
      if (X.LN_PLAT_GW && GW >= X.LN_PLAT_GW) { const c0 = X.Roads.cand, p0 = X.Xing.pin, n0 = X.Xing.npin; try {
        const mk = x => { const n = 41, px = new Float32Array(n).fill(x), pz = new Float32Array(n); for (let i = 0; i < n; i++) pz[i] = (i - 20) * 16 + 8; return { key: 'made', cls: 1, n, px, pz, x0: x, x1: x, z0: -312, z1: 328 }; };
        X.Xing.pin = () => null; X.Xing.npin = () => null;
        const ask = x => { X.Roads.cand = () => [mk(x)]; return RL.xcount({ gw: GW }, null, { c: [0, 0], ux: 1, uz: 0, E: { y: 80 } }, RL.yU({ tk: 1 })); };
        const a0 = ask(0), a1 = ask(150), a2 = ask(340), a3 = ask(-400), b0 = (X.Roads.cand = () => [mk(0)], RL.xcount({ gw: X.LN_PLAT_GW - 1 }, null, { c: [0, 0], ux: 1, uz: 0, E: { y: 80 } }, RL.yU({ tk: 1 })));
        if (a0 !== X.LN_XBAD || a1 !== X.LN_XBAD || a2 !== 1 || a3 !== 1 || b0 !== 1) fail(`Rail.xcount: a road across the platform ${a0}, 150 cells along it ${a1}, in the throat ${a2}, behind the train ${a3}, across the platform a world version before ${b0} (${X.LN_XBAD}, ${X.LN_XBAD}, 1, 1, 1 expected)`);
      } finally { X.Roads.cand = c0; X.Xing.pin = p0; X.Xing.npin = n0; } }
      // Rail.lack, the town a loop leaves out (two towns, A the smaller; holds as Rail.passes gives them): a platform of A at 75 and the
      // skirt of B at 131 with 62 points of grade between them: A; the same with 90 points between: none; a platform and a village
      // without a station too near: the town of the platform; a line: none
      if (X.RL_PAIR_GW && GW >= X.RL_PAIR_GW) { const p0 = RL.passes; try {
        const A = { R: 200, gx: 1, gz: 1, name: 'A' }, B = { R: 300, gx: 2, gz: 1, name: 'B' }, V = { R: 60, gx: 3, gz: 1, name: 'V' }, r = { n: 741, st: [{ s: A }, { s: B }] };
        const ask = (H, ln) => { RL.passes = () => H.map(h => ({ ...h })); const o = RL.lack({ gw: GW }, ln ? { ...r, ln: 1 } : r); return o ? o.name : 'none'; }, pa = { c: 1, y: 75, k: 16, q: { s: A } }, pb = { c: 400, y: 131, k: 16, q: { s: B } };
        const l0 = ask([pa, { c: 96, y: 131, k: 17, o: B }, pb]), l1 = ask([pa, { c: 124, y: 131, k: 17, o: B }, pb]), l2 = ask([pa, { c: 60, y: 131, k: 6, o: V }, { c: 300, y: 75, k: 16, q: { s: B } }]), l3 = ask([{ c: 700, y: 75, k: 16, q: { s: A } }, { c: 20, y: 131, k: 16, q: { s: B } }], 1);
        if (l0 !== 'A' || l1 !== 'none' || l2 !== 'A' || l3 !== 'none') fail(`Rail.lack: a platform and a skirt too near ${l0}, far enough ${l1}, a platform and a village ${l2}, the two ends of a line ${l3} (A, none, A, none expected)`);
      } finally { RL.passes = p0; } }
      // Rail.ctl, the control points roads leave on a track's line (the line level at 100 along x, a road across it at point 20): a dirt road
      // that can only be at 92 where a level crossing may be: the track comes to it; the same where none may be (a platform, a double
      // line): the track a storey over it at 116; a road at 99: nothing (the road takes the last cell); a road that can be anywhere from 70
      // to 76: nothing (it passes a storey under); a road nothing holds: nothing; a street held at 110 where no level crossing may be: the
      // track a storey under it at 86; and where the track's own holds leave room from 90 to 110 only: nothing, no height there is one it
      // can take
      if (X.RL_CTL_GW && GW >= X.RL_CTL_GW) { const S = { cand: X.Roads.cand, xs: X.Xplan.xs, pin: X.Xing.pin, band: X.Xing.band, level: RL.level, room: RL.room }; try {
        const n = 41, r = { key: 'r', rail: 1, ln: 1, n, px: Float32Array.from({ length: n }, (_, i) => (i - 20) * 16), pz: new Float32Array(n), x0: -320, x1: 320, z0: 0, z1: 0 };
        const o = { key: 'o', cls: 1, n, px: new Float32Array(n), pz: Float32Array.from({ length: n }, (_, i) => (i - 20) * 16), x0: 0, x1: 0, z0: -320, z1: 320 }, hy = new Float32Array(n).fill(100);
        X.Roads.cand = () => [o]; X.Xplan.xs = () => [{ A: o, B: r, iA: 20, iB: 20, x: 0, z: 0 }];
        const ask = (B, lv, p, rm) => { X.Xing.pin = () => p == null ? null : p; X.Xing.band = () => B; RL.level = () => lv; RL.room = () => rm || [-1e9, 1e9]; const H = RL.ctl({ gw: GW, q: 0, nat: () => 100 }, null, r, () => hy, []); return H.length ? H.map(h => h.c + ':' + h.y).join() : 'none'; };
        const c = [ask({ lo: 92, hi: 92 }, true), ask({ lo: 92, hi: 92 }, false), ask({ lo: 99, hi: 99 }, true), ask({ lo: 70, hi: 76 }, false), ask(null, true), ask(null, false, 110), ask({ lo: 92, hi: 92 }, false, null, [90, 110])], want = ['20:92', '20:116', 'none', 'none', 'none', '20:86', 'none'];
        if (c.join(' ') !== want.join(' ')) fail(`Rail.ctl: the control points of a road held at 92 with a level crossing, without one, at 99, free from 70 to 76, held by nothing, a street at 110, no room: ${c.join(' ')} (${want.join(' ')} expected)`);
      } finally { X.Roads.cand = S.cand; X.Xplan.xs = S.xs; X.Xing.pin = S.pin; X.Xing.band = S.band; RL.level = S.level; RL.room = S.room; } }
      // Rail.pick, the control points of one track chosen together (a line; the grade .727 cells a point): a point that may be a storey
      // over its road at 156.6 or under it at 117.6 (the line at 143.1) and 50 points on one that may be at 159.3 or 112.7 (the line at
      // 120.9): each alone would take the nearest, 43.9 cells apart with 33.4 of grade between; together both go under. With a hold of the
      // line at 150 thirty points before the first: both go over. And two points that have one height each, too far apart for the grade:
      // the one that moves the line less keeps its height, the other takes none
      if (X.RL_CTL_GW && GW >= X.RL_CTL_GW) {
        const r = { n: 600, ln: 1 }, A = C => ({ c: 100, y: 143.1, C }), B = C => ({ c: 150, y: 120.9, C }), say = H => H.sort((a, b) => a.c - b.c).map(h => h.c + ':' + h.y).join(' ') || 'none';
        const k = [say(RL.pick(r, [A([156.6, 117.6]), B([159.3, 112.7])], [])), say(RL.pick(r, [A([156.6, 117.6]), B([159.3, 112.7])], [{ c: 70, y: 150, k: 2 }])), say(RL.pick(r, [A([156.6]), B([112.7])], []))], want = ['100:117.6 150:112.7', '100:156.6 150:159.3', '150:112.7'];
        if (k.join(' | ') !== want.join(' | ')) fail(`Rail.pick: two points alone, with a hold of the line before them, with one height each: ${k.join(' | ')} (${want.join(' | ')} expected)`);
      }
      // Rail.ease: a step aside (two right angles 69 cells apart between edges that run side by side) becomes a slant: no corner under RL_RMIN,
      // the ends where they were, and the line still comes from z 0 and leaves at z 69
      const E = RL.ease([0, 0, 400, 0, 400, 69, 900, 69], 0, null, null), n = E.length, me = corners(E);
      if (me < X.RL_RMIN || E[0] !== 0 || E[1] !== 0 || E[n - 2] !== 900 || E[n - 1] !== 69 || E[3] !== 0 || E[n - 3] !== 69) fail(`Rail.ease of a step aside: tightest corner ${me.toFixed(0)}, polygon ${Array.from(E, v => Math.round(v)).join(' ')}`);
      // Rail.kept with a box (an airfield a way went round): a piece drawn anew through the box is refused, one that stays out of it is not, and
      // a piece whose old way was in the box already is not held to it
      { const B = [{ b: [100, 100, 200, 200] }], k1 = RL.kept(B, [0, 0, 250, 0, 250, 300], [0, 0, 250, 300]), k2 = RL.kept(B, [0, 0, 250, 0, 250, 300], [0, 0, 260, 10, 250, 300]), k3 = RL.kept(B, [0, 150, 300, 150], [0, 150, 150, 160, 300, 150]);
        if (k1 || !k2 || !k3) fail(`Rail.kept with a box: through it ${k1}, round it ${k2}, in it before ${k3} (false, true, true expected)`); }
      // Rail.ease where a way leaves the border of an airfield 19 cells past its corner (a jog: left, then right again; the border along z 4222
      // to the corner at 3918, the box of the field two points inside it): one corner on the border in place of the jog, none under RL_RMIN
      { const J = [3097, 4222, 3918, 4222, 3918, 4203, 4002, 4184, 4263, 3895], E2 = RL.ease(J.slice(), 0, new Set(), (a, b) => RL.kept([{ b: [3129, 3030, 3886, 4190] }], a, b)), m2 = corners(E2);
        if (m2 < X.RL_RMIN || E2.length !== 8 || E2[3] !== 4222) fail(`Rail.ease of a jog at the corner of an airfield: tightest corner ${m2.toFixed(0)}, polygon ${Array.from(E2, v => Math.round(v)).join(' ')}`); }
      // Rail.ease of two corners that turn the same way a short edge apart (a trunk meets the border of an airfield 42 cells before the corner
      // it comes in by, seed 40 at -8021,7784: a bend of radius 13): one corner where the edges before and after meet, on the border
      { const C = [-8414, 7720, -8022, 7800, -8012, 7759, -8012, 7352], E3 = RL.ease(C.slice(), 0, new Set(), (a, b) => RL.kept([{ b: [-7980, 7384, -6792, 8141] }], a, b)), m3 = corners(E3);
        if (m3 < X.RL_RMIN || E3.length !== 6 || E3[2] !== -8012) fail(`Rail.ease of two corners turning the same way: tightest corner ${m3.toFixed(0)}, polygon ${Array.from(E3, v => Math.round(v)).join(' ')}`); }
      // Rail.around: a way that nicks the border of an airfield (in and out again 7 cells on, seed 3418645655 at 7531,-4084: a bend of radius 21)
      // gets one point there, not two; a point of the way itself that Air.dodge leaves beside one of its own stays (it may be a platform's end)
      { const d0 = X.Air.dodge; try {
        X.Air.dodge = (T, V) => [V[0], V[1], 7528, -4084, 7535, -4084, 7535, -4084, V[4], V[5]]; const A1 = RL.around({ gw: GW }, [6892, -3882, 7533, -4085, 8092, -3713]);
        X.Air.dodge = (T, V) => [V[0], V[1], V[2], V[3], 105, 0, V[4], V[5], 400, 0]; const A2 = RL.around({ gw: GW }, [0, 0, 100, 0, 110, 0]);
        if (A1.join() !== '6892,-3882,7528,-4084,8092,-3713' || A2.join() !== '0,0,100,0,110,0,400,0') fail(`Rail.around: a nick ${A1.join(' ')}, own points ${A2.join(' ')}`);
      } finally { X.Air.dodge = d0; } }
      // Rail.square, a track crosses a road at 30° or wider: a road along z = 0. A piece that crosses it at 15° gets two points and crosses at 40°,
      // its ends where they were; one that crosses at 60° and the straight of a platform (both ends fixed) stay; a corner beside the road whose
      // pieces do not cross sharply but whose rounding does (at 13°) goes, the two points stand between its neighbours
      { const I = new Map(), e = [-1000, 0, 1000, 0, 20]; for (let gx = -8; gx <= 7; gx++) for (const gz of [-1, 0]) I.set(gx * 65536 + gz, [e]);
        const ang = (E, k) => Math.atan2(Math.abs(E[k + 3] - E[k + 1]), Math.abs(E[k + 2] - E[k])) * 180 / Math.PI;
        const S1 = RL.square([-600, -160, 600, 160], I, null, null), S2 = RL.square([-300, -520, 300, 520], I, null, null), S3 = RL.square([-600, -160, 600, 160], I, new Set(['-600,-160', '600,160']), null);
        const S4 = RL.square([-700, -30, 0, -30, 500, 330], I, null, null), S5 = RL.square([-600, -160, 600, 160], I, null, () => false);
        if (S1.length !== 8 || S1[0] !== -600 || S1[7] !== 160 || Math.abs(ang(S1, 2) - 40) > .5 || corners(S1) < X.RL_RMIN) fail(`Rail.square of a crossing at 15°: ${Array.from(S1, v => Math.round(v)).join(' ')}, the crossing at ${S1.length === 8 ? ang(S1, 2).toFixed(1) : '?'}°`);
        if (S2.length !== 4 || S3.length !== 4 || S5.length !== 4) fail(`Rail.square: a crossing at 60° ${S2.length / 2} points, a fixed straight ${S3.length / 2}, a way that must be kept ${S5.length / 2} (2 each expected)`);
        if (S4.length !== 8 || S4[0] !== -700 || S4[6] !== 500 || Math.abs(ang(S4, 2) - 40) > .5 || corners(S4) < X.RL_RMIN) fail(`Rail.square of a corner beside a road: ${Array.from(S4, v => Math.round(v)).join(' ')}`); }
      // Rail.cuts, the plan of a loop stays a simple polygon (a square 0..100; a way round in place of its third side): through the first
      // side: cut; outside the square: none; along the second side (touching it all along): none
      { const P = [[0, 0], [100, 0], [100, 100], [0, 100]], c1 = RL.cuts(P, [100, 100], [50, -50], 2), c2 = RL.cuts(P, [100, 100], [50, 150], 2) || RL.cuts(P, [50, 150], [0, 100], 2), c3 = RL.cuts(P, [100, 100], [100, 0], 2);
        if (!c1 || c2 || c3) fail(`Rail.cuts: across the plan ${c1}, outside it ${c2}, along a side ${c3} (true, false, false expected)`); }
      // Span.emb at a level crossing (worlds since SP_HELD_GW; the crossing at point 15.2 of the road, held 1.4 points each way): the points it
      // holds and one beyond are on the ground, the next is free to be a bridge; asked without the rule, none is held
      { const H = [{ c: 15.2, k: 1.4, j: { up: -1, lc: 1 } }], S = X.Span, e = [15, 17, 18].map(i => S.emb(H, i, 142, false, true)), e0 = S.emb(H, 15, 142, false, false);
        if (!e[0] || !e[1] || e[2] || e0) fail(`Span.emb at a level crossing: at it ${e[0]}, 1.8 points on ${e[1]}, 2.8 points on ${e[2]}, without the rule ${e0} (true, true, false, false expected)`); }
    }
    // the radius of the track at a point: the circle through it and the points before and after it (the critic of the railways: a bend under
    // 40 cells is tighter than a train of three cars takes)
    const rad = (ax, az, bx, bz, cx, cz) => { const a = Math.hypot(bx - cx, bz - cz), b = Math.hypot(ax - cx, az - cz), c = Math.hypot(ax - bx, az - bz), s = Math.abs((bx - ax) * (cz - az) - (bz - az) * (cx - ax)); return s < 1e-9 ? 1e9 : a * b * c / (2 * s); };
    // a run of a track along a road: four points or more in a row inside the two beds of one road and within 17° of its direction (a
    // track crosses a road, it does not share its ground: the critics of the roads and of the railways, 2026-12-03)
    // the crossings of a railway with a road at under 30°, by the two ways as they are laid (the direction over the points either side)
    const sharps = (T, r) => {
      let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9, n = 0; for (let i = 0; i < r.n; i++) { x0 = Math.min(x0, r.px[i]); x1 = Math.max(x1, r.px[i]); z0 = Math.min(z0, r.pz[i]); z1 = Math.max(z1, r.pz[i]); }
      const dir = (w, i) => { const a = Math.max(0, i - 1), b = Math.min(w.n - 1, i + 2), x = w.px[b] - w.px[a], z = w.pz[b] - w.pz[a], l = Math.hypot(x, z) || 1; return [x / l, z / l]; };
      for (const o of new Set(X.Roads.cand(T, T._rn, x0, z0, x1, z1, []))) {
        if (o.rail || o.cls === 7 || o.cls === 5) continue;
        for (let k = 0; k + 1 < o.n; k++) { const ex = o.px[k], ez = o.pz[k], dx = o.px[k + 1] - ex, dz = o.pz[k + 1] - ez; if (ex < x0 - 40 || ex > x1 + 40 || ez < z0 - 40 || ez > z1 + 40) continue;
          for (let i = 0; i + 1 < r.n; i++) { const ax = r.px[i], az = r.pz[i]; if (Math.abs(ax - ex) > 48 || Math.abs(az - ez) > 48) continue; const tx = r.px[i + 1] - ax, tz = r.pz[i + 1] - az, den = tx * dz - tz * dx; if (Math.abs(den) < 1e-9) continue;
            const s = ((ex - ax) * dz - (ez - az) * dx) / den, u = ((ex - ax) * tz - (ez - az) * tx) / den; if (s < 0 || s >= 1 || u < 0 || u >= 1) continue;
            const a = dir(r, i), b = dir(o, k), g = Math.asin(Math.min(1, Math.abs(a[0] * b[1] - a[1] * b[0]))) * 180 / Math.PI; if (g < 30) { n++; if (process.env.V) console.log('sharp', r.key, o.key, 'class', o.cls, Math.round(ax) + ',' + Math.round(az), g.toFixed(0) + '°'); } } }
      }
      return n;
    };
    const along = (T, r) => {
      let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9, n = 0; for (let i = 0; i < r.n; i++) { x0 = Math.min(x0, r.px[i]); x1 = Math.max(x1, r.px[i]); z0 = Math.min(z0, r.pz[i]); z1 = Math.max(z1, r.pz[i]); }
      for (const o of X.Roads.cand(T, T._rn, x0 - 100, z0 - 100, x1 + 100, z1 + 100, [])) {
        if (o.rail || o.cls === 7 || o.cls === 5) continue; const lim = (o.w + 8) / 2 + 6; let run = 0, s0 = 0;
        const end = () => { if (run >= 4) { n++; sideL += run * 16; if (side + n < 12) console.log('along', r.key, o.key, 'points', s0 + '..' + (s0 + run - 1), Math.round(r.px[s0]) + ',' + Math.round(r.pz[s0])); } run = 0; };
        for (let i = 0; i + 1 < r.n; i++) {
          const x = r.px[i], z = r.pz[i]; if (x < o.x0 - lim || x > o.x1 + lim || z < o.z0 - lim || z > o.z1 + lim) { end(); continue; }
          let tx = r.px[i + 1] - x, tz = r.pz[i + 1] - z, hit = 0; const tl = Math.hypot(tx, tz) || 1; tx /= tl; tz /= tl;
          for (let k = 0; k + 1 < o.n && !hit; k++) { const ax = o.px[k], az = o.pz[k], dx = o.px[k + 1] - ax, dz = o.pz[k + 1] - az, l2 = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l2)); hit = Math.hypot(ax + dx * t - x, az + dz * t - z) < lim && Math.abs(tx * dx + tz * dz) / Math.sqrt(l2) > Math.cos(17 * Math.PI / 180); }
          if (hit) { if (!run) s0 = i; run++; } else end();
        }
        end();
      }
      return n;
    };
    // no road crosses a railway where a train stands (Rail.slide at a stop, Rail.xcount at a terminus): the crossings of the track of every
    // station within half a train (190 cells) of the middle of its platform. A footpath may cross there
    const stand = (T, r) => { const N = T._rn || X.Roads.init(T); let n = 0;
      for (const q of r.st || []) { const i = Math.round(q.i) % r.n, x = r.px[i], z = r.pz[i];
        for (const o of new Set(X.Roads.cand(T, N, x - 270, z - 270, x + 270, z + 270, []))) { if (o.rail || o.cls === 5 || o.cls === 7) continue;
          for (const j of X.Xing.pair(T, N, r, o)) { let d = Math.abs((j.A === r ? +j.iA : +j.iB) - q.i); if (!r.ln) d = Math.min(d, r.n - 1 - d); if (d * 16 > 190) continue; n++; console.log('a road across a standing train', r.key, q.name, o.key, Math.round(j.x) + ',' + Math.round(j.z)); } } }
      return n; };
    let plat = 0; const gPLAT = X.LN_PLAT_GW && GW >= X.LN_PLAT_GW;
    const gTURN = X.RL_TURN_GW && GW >= X.RL_TURN_GW, gSIDE = X.RL_SIDE_GW && GW >= X.RL_SIDE_GW, gMEET = X.RL_MEET_GW && GW >= X.RL_MEET_GW;
    for (const [seed, site, D] of FAR) {
      const T = world(seed, site);
      for (const r of RL.list(T, -D, -D, D, D, 1)) { lines++;
        for (let i = 1; i < r.n; i++) { const d = Math.abs(r.hy[i] - r.hy[i - 1]); if (d > .4 * 2 + .3) { far++; if (far < 12) console.log('step', seed, r.key, i, Math.round(r.px[i]) + ',' + Math.round(r.pz[i]), d.toFixed(2)); } }
        if (!r.ln) { const o = RL.unmet(T, r); if (o) { um++; console.log('unmet', seed, r.key, o.name); } }
        if (gSIDE) { side += along(T, r); sharp += sharps(T, r); }
        if (gMEET) { knot += knots(r); lcb += lcbr(r); }
        if (gPLAT) plat += stand(T, r);
        if (gTURN && r.ln && r.tk === 2) { dbl++; lanes({ G: X, T }, { add: (k, x, z, text) => { bed++; if (bed < 12) console.log('bed', seed, text, x + ',' + z); }, unit() {} }, r, () => true); }
        if (gTURN) { const m = r.n - 1, w = i => r.ln ? i : ((i % m) + m) % m;
          for (let i = r.ln ? 1 : 0; i < m; i++) { const a = w(i - 1), c = w(i + 1), R = rad(r.px[a], r.pz[a], r.px[i], r.pz[i], r.px[c], r.pz[c]); if (R < rmin) rmin = R; if (R < 40) { tight++; if (tight < 12) console.log('bend', seed, r.key, i, Math.round(r.px[i]) + ',' + Math.round(r.pz[i]), 'radius', R.toFixed(0)); } } }
      }
    }
    console.log(`far round the home: ${lines} railways in ${FAR.length} worlds, steps ${far}, loops that do not meet their holds ${um}` + (gTURN ? `, bends under 40 cells ${tight} (the tightest ${rmin.toFixed(0)})` : '')
      + (gSIDE ? `, runs along a road ${side} (${sideL} cells), crossings of a road under 30° ${sharp}` : '') + (gMEET ? `, railways that cross themselves ${knot}, bridges at level crossings ${lcb}` : '') + (gTURN ? `, steps of the land under the tracks of ${dbl} double lines ${bed}` : '') + (gPLAT ? `, roads across a standing train ${plat}` : ''));
    if (plat) fail(`${plat} roads cross a railway where a train stands at a station (Rail.slide, Rail.xcount)`);
    if (knot) fail(`${knot} places where a railway crosses itself (the plan of a loop is a simple polygon, Rail.cuts)`); if (lcb) fail(`${lcb} roads on a bridge at their level crossing with a track (Span.emb)`);
    if (bed) fail(`${bed} steps of the land under a track of a double line (a deck spans the whole bed, Rail.bedW; a track meets its holds together, Rail.room)`);
    if (far) fail(`${far} steps in the grade lines far round the home`); if (um) fail(`${um} loops laid through a settlement whose level the track cannot meet`); if (tight) fail(`${tight} bends of a railway tighter than 40 cells`);
    if (sharp > SHARP_KNOWN) fail(`${sharp} crossings of a railway and a road under 30°, ${SHARP_KNOWN} known (Rail.square): V=1 lists them`); else if (sharp < SHARP_KNOWN) console.log(`fewer sharp crossings than known (${sharp} < ${SHARP_KNOWN}): lower SHARP_KNOWN in tools/rail.mjs`);
    if (side > SIDE_KNOWN) fail(`${side} runs of a track along a road in its bed, ${SIDE_KNOWN} known`); else if (side < SIDE_KNOWN) console.log(`fewer runs along a road than known (${side} < ${SIDE_KNOWN}): lower SIDE_KNOWN in tools/rail.mjs`);
  }
  // where the stations of the loops stand along their lines: a road crossing the line within half a train and 6 points of a station crosses
  // under the standing train. There a road may only go over the track and the track, level, cannot make room for it. Counted on the loops
  // as they are built round 26 homes, a ratchet for worlds since RL_OVER_GW (before it: 6 of 60 stations; none since), with the count of cities that keep a station
  if (X.RL_OVER_GW) {
    const UNDER = 0, E = 286; let n = 0, under = 0, city = 0;
    for (const seed of [20261139, 20261140, 7, 99, 123456, 5150, 4242, 1, 2, 3, 4, 5, 6, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20]) {
      const T = world(seed); T.at(0, 0); const N = T._rn || R.init(T);
      for (const r of new Set(RL.cand(T, -6000, -6000, 6000, 6000, []))) { if (r.ln) continue;
        for (const q of r.st || []) { n++; if (q.s.kind === 2) city++;
          const x = r.px[q.i], z = r.pz[q.i]; let tx = r.px[(q.i + 1) % r.n] - r.px[(q.i + r.n - 1) % r.n], tz = r.pz[(q.i + 1) % r.n] - r.pz[(q.i + r.n - 1) % r.n]; const l = Math.hypot(tx, tz) || 1; tx /= l; tz /= l; const nx = -tz, nz = tx; let hit = 0;
          for (const o of new Set(R.cand(T, N, x - E - 40, z - E - 40, x + E + 40, z + E + 40, []))) { if (o.rail || o.ring || o.ramp || o.cls === 5) continue;
            for (let i = 0; i + 1 < o.n && !hit; i++) { const sa = (o.px[i] - x) * nx + (o.pz[i] - z) * nz, sb = (o.px[i + 1] - x) * nx + (o.pz[i + 1] - z) * nz; if ((sa > 0) === (sb > 0)) continue; const f = sa / (sa - sb), d = (o.px[i] + (o.px[i + 1] - o.px[i]) * f - x) * tx + (o.pz[i] + (o.pz[i + 1] - o.pz[i]) * f - z) * tz; if (Math.abs(d) <= E) hit = o.cls; } if (hit) break; }
          if (hit) { under++; if (process.env.V) console.log('under', seed, q.s.name, Math.round(x), Math.round(z), 'a road of class', hit); } } }
    }
    console.log(`${n} stations of loops around 26 homes (${city} of cities), ${under} with a road under the standing train`);
    if (GW >= X.RL_OVER_GW) { if (under > UNDER) fail(`${under} stations stand where a road crosses under the train, the ceiling is ${UNDER}`); if (city < 19) fail(`only ${city} cities have a station on a loop (21 when the rule was written, 22 before it): the rule that leaves a town out of its loop takes too many`); }
  }
  // worlds since RL_REACH_GW: a loop stays within its region's towns ±R ± RL_REACH (Rail.towns), else it is not built. The bound must hold by
  // itself, not by dropping loops: no region of these worlds may lose its loop to it, and the farthest overhang is printed against the margin
  if (X.RL_REACH_GW) {
    let n = 0, lost = 0, far = 0; const make = RL.make;
    RL.make = function (T, rx, rz) { const r = make.call(this, T, rx, rz); if (!r && this.why === 'reach') { lost++; fail(`seed ${T.s} region ${rx},${rz}: loop dropped by RL_REACH`); } if (r) { n++; const B = this.towns(T, rx, rz).box, o = X.RL_REACH - Math.min(r.x0 - B[0], r.z0 - B[1], B[2] - r.x1, B[3] - r.z1); far = Math.max(far, o); } return r; };
    for (const seed of [20261129, 20261139, 7, 123456, 99, 4242, 20261202, 777]) for (const site of [['town'], ['river'], ['island', 'sea']]) {
      const T = new X.Terr(seed, 120, 124, { site, gw: X.RL_REACH_GW }); for (let rz = -2; rz <= 2; rz++) for (let rx = -2; rx <= 2; rx++) RL.loop(T, rx, rz);
    }
    RL.make = make;
    console.log(`gw ${X.RL_REACH_GW}: ${n} loops, ${lost} dropped by the reach bound, farthest overhang ${Math.round(far)} of ${X.RL_REACH} cells beyond the towns`);
  }
  // worlds since RL_PASS_GW: Rail.make leaves a town out of the loop when the grade cannot reach it and plans the loop again; every plan
  // must cost the loop a town or a side of its last town, so the planning ends. It did not: with the last town left out the old plan was
  // asked again for ever (seed 5150 by the sea in the desert, region 0,0: the golden world of this seed never came back; seed 260429754
  // in a forest, region -1,-1: Terr.at(-2160, -2736) never returned; seed 20261146 in a town house, region 0,-1: the game never started)
  if (X.RL_PASS_GW && GW >= X.RL_PASS_GW) {
    const reach = RL.reachW; let asks = 0, cap = 0;
    RL.reachW = function (T, N, W) { if (++asks > cap) throw new Error('asked ' + asks + ' times'); return reach.call(this, T, N, W); };
    for (const [seed, site, biome] of [[5150, ['town', 'sea'], 'desert'], [260429754, ['forest']], [20261146, ['town']], [20261129, ['town']], [4242, ['town']], [99, ['town']]]) {
      const T = new X.Terr(seed, 120, 124, { site, biome, gw: GW }); RL.init(T);
      for (let rz = -1; rz <= 1; rz++) for (let rx = -1; rx <= 1; rx++) {
        const TW = RL.towns(T, rx, rz); if (!TW) continue; asks = 0; cap = (TW.S.length + 4) * (X.RL_OVER_GW && GW >= X.RL_OVER_GW ? 2 : 1);   // a town a plan, and the four sides of the last one (since RL_OVER_GW twice: the plan by the sides clear of the cities, then the plan by the old sides)
        const q0 = T.q; T.q = 0; try { RL.make(T, rx, rz); } catch (e) { if (!/^asked/.test(e.message)) throw e; fail(`seed ${seed} ${site} region ${rx},${rz}: the loop of ${TW.S.length} towns was planned more than ${cap} times: the planning does not end`); } T.q = q0;
      }
    }
    RL.reachW = reach;
  }
  console.log(bad ? `${bad} FAILED` : 'ok'); process.exit(bad ? 1 : 0);
}
