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
  // where the stations of the loops stand along their lines: a road crossing the line within half a train and 6 points of a station crosses
  // under the standing train. There a road may only go over the track and the track, level, cannot make room for it. Counted on the loops
  // as they are built round 26 homes, a ratchet for worlds since RL_OVER_GW (before it: 6 of 59 stations; none since), with the count of cities that keep a station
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
