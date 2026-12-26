// @parts PART=1,2,3
// The lifts of tall buildings (src/game/49_dwell.js HOIST_GW: the shaft; src/game/77_hoist.js: the car, its drive and its controller;
// docs/ARCHITECTURE.md "A building higher than one climbs on foot has a lift").
//   1  the towns: every building whose top floor lies more than 12 m over its ground floor has a lift, and the shaft the game draws is
//      whole: open from the lowest stop to the top one, walled, a doorway and a lobby with a floor on every storey, the stairs beside it
//   2  the car on the one rail physics: a run between two floors keeps the comfort limits (speed, acceleration), never passes its
//      floor and stops level with it; a full car and an empty one alike (the counterweight)
//   3  the controller: collective control (up calls on the way up, then down), nobody waits for ever, an idle car goes home
//   node tools/hoist.test.mjs [list]        GW=n another generator version, SEEDS=a,b other worlds
import { game } from './gen/load.mjs';
import { fakeLand } from './doors.test.mjs';
import { GW as GW0 } from './genv.mjs';
import { blocks, buildings } from './inside.mjs';
const E = process.env, PART = E.PART ? +E.PART : 0, list = process.argv[2] === 'list', GW = +(E.GW || GW0);
const SEEDS = E.SEEDS ? E.SEEDS.split(',').map(Number) : [20261140, 20261139, 7, 123456, 20261133, 4242, 2718], SITES = [['town'], ['river'], ['island', 'sea'], ['forest'], ['lake'], ['cliff', 'sea']];
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL ' + m); } else if (E.V) console.log('  ok ' + m); };
const t0 = performance.now(), W = await game(), { Dwell, HOIST, HOIST_GW } = W;
const land = (seed, n, gw = GW) => { const L = fakeLand(W); L.T = new W.Terr(seed, 120, 124, { site: SITES[n % SITES.length], gw }); L.opt = { gw }; return L; };

if (!PART || PART === 1) {
  const R = { tall: 0, lift: 0, none: [], bad: [], top: 0, old: 0 };
  for (const [n, seed] of SEEDS.entries()) {
    const L = land(seed, n);
    for (const { s, P, b, d } of buildings(W, L)) {
      const st = d.st, need = (d.n - 1) * d.fh > HOIST.rise, h = Dwell.hoist(d, s.y), name = `seed ${seed} ${s.name} ${b.x0},${b.z0} n ${d.n} fh ${d.fh}`;
      if (need) R.tall++; if (!h) { if (need) R.none.push(name + (st ? st.side ? ' side stairs' : ' u0 ' + st.u0 : ' no stairs')); continue; }
      R.lift++; R.top = Math.max(R.top, d.n);
      const B = blocks(W, L, s, b, d), fp = st.pt || d.pt, a0 = st.u0 - st.ft, a1 = a0 + HOIST.W - 1, b1 = st.e, b0 = b1 - HOIST.D + 1, dm = a0 + (HOIST.W >> 1), sb = d.sb == null ? d.s0 : d.sb;
      const at = (u, w, y) => { const p = fp(u, w); return B.get(p[0], y, p[1]); }, bad = m => { R.bad.push(name + ': ' + m); };
      ok(h.y.length === d.n - sb && h.y[0] === s.y + d.base.y0 + sb * d.fh, name + ': a stop on every storey from the lowest');
      const y0 = h.y[0], y1 = h.y[h.y.length - 1] + d.fh - 2;
      // the car's way: air from the floor of the lowest stop to the ceiling of the top one, a floor under it, walls round it
      let hole = 0, wall = 0; for (let u = a0 + 1; u < a1; u++) for (let w = b0 + 1; w <= b1; w++) { if (!at(u, w, y0 - 1)) bad('no floor under the car'); for (let y = y0; y <= y1; y++) if (at(u, w, y)) hole++; }
      if (hole) bad(hole + ' blocks in the way of the car');
      for (const [i, Y] of h.y.entries()) {
        for (let y = Y; y <= Y + d.fh - 2; y++) {
          for (let w = b0; w <= b1 + 1; w++) for (const u of [a0, a1]) if (!at(u, w, y)) wall++;
          for (let u = a0; u <= a1; u++) { if (!at(u, b1 + 1, y)) wall++; if (!at(u, b0, y) && !(Math.abs(u - dm) <= 1 && y < Y + HOIST.dh)) wall++; }
        }
        for (let u = dm - 1; u <= dm + 1; u++) for (let y = Y; y < Y + HOIST.dh; y++) if (at(u, b0, y)) bad(`storey ${i}: the doorway is shut`);
        // the lobby: a floor and a person's height of air before the door, and on to the floor before the first tread
        for (let u = a0; u < st.u0; u++) for (let w = b0 - 5; w < b0; w++) { if (u > a1 || w < b0) { if (!at(u, w, Y - 1)) bad(`storey ${i}: no floor in the lobby at ${u},${w}`); for (let y = Y; y < Y + 10; y++) if (at(u, w, y)) bad(`storey ${i}: a block in the lobby at ${u},${w},${y - Y}`); } }
        if (B.get(h.door[0], Y, h.door[1]) || B.get(h.out[0], Y, h.out[1]) || !B.get(h.out[0], Y - 1, h.out[1])) bad(`storey ${i}: Dwell.hoist names a door that is not there`);
      }
      if (wall) bad(wall + ' cells of the shaft wall are open');
      if (Math.abs(h.x - (fp(a0 + 3, b0 + 1)[0] + .5)) > 3.1 || Math.hypot(h.ax, h.az) !== 1) bad('Dwell.hoist: the middle of the car or the way out');
    }
    // the same towns before the rule: no lift
    for (const { d } of buildings(W, land(seed, n, HOIST_GW - 1))) if (d.st && d.st.lf) R.old++;
  }
  for (const m of [...new Set(R.bad)].slice(0, list ? 1e9 : 12)) console.log('  ' + m);
  if (list) for (const m of R.none) console.log('  no lift: ' + m);
  console.log(`  part 1: ${R.tall} buildings with a top floor over 12 m, ${R.lift} lifts (the tallest ${R.top} storeys), ${R.none.length} tall without`);
  ok(R.lift >= 8, `the towns have lifts (${R.lift})`);
  ok(!R.bad.length, `shafts with a fault: ${R.bad.length}`);
  ok(!R.none.length, `tall buildings without a lift: ${R.none.length} of ${R.tall}`);
  ok(!R.old, `worlds made before the rule keep their buildings (${R.old} lifts at world version ${HOIST_GW - 1})`);
}
const { Hoist, HOIST_BODY } = W, RUN = W.HOIST_RUN, PH = W.HOIST_PH;
// a frame loop of the controller: f(t, q) may change the inputs; returns what the run did
const drive = (q, secs, inp, f, fps = 60) => {
  const R = { vmax: 0, amax: 0, over: 0, stops: [], t: 0 };
  for (let k = 0; k < secs * fps; k++) {
    const t = k / fps, i0 = inp(t, q), came = Hoist.ctl(q, 1 / fps, i0);
    R.vmax = Math.max(R.vmax, Math.abs(q.v)); if (q.ph === PH.run) R.amax = Math.max(R.amax, Math.abs(q.acc || 0));
    if (q.ph === PH.run && q.tgt >= 0 && q.v) R.over = Math.max(R.over, (q.pos - q.y[q.tgt]) * Math.sign(q.v));   // (how far past its floor, the way it goes)
    if (came >= 0) R.stops.push({ i: came, t, off: Math.abs(q.pos - q.y[came]) });
    if (f && f(t, q, R)) break; R.t = t;
  }
  return R;
};
const Y = n => Array.from({ length: n }, (_, i) => 65 + i * 18);
if (!PART || PART === 2) {
  ok(RUN && PH && HOIST_BODY, 'the constants of the lift are there');
  // every run: one floor and twelve, up and down, empty and full, at 30 and 144 frames a second
  let worst = { v: 0, a: 0, off: 0, over: 0 }, runs = 0;
  for (const fps of [30, 60, 144]) for (const riders of [0, 1, 4]) for (const [a, b] of [[0, 1], [0, 12], [12, 0], [5, 4], [3, 9]]) {
    const q = Hoist.state(Y(13)); q.i = a; q.pos = q.y[a]; q.calls[b] = 1;
    const R = drive(q, 60, () => ({ riders }), (t, q, R) => R.stops.length > 0, fps), st = R.stops[0]; runs++;
    if (!st || st.i !== b) { ok(false, `a car called from floor ${a} to ${b} with ${riders} riders at ${fps} fps arrives (${JSON.stringify(R.stops)})`); continue; }
    worst.v = Math.max(worst.v, R.vmax); worst.a = Math.max(worst.a, R.amax); worst.off = Math.max(worst.off, st.off); worst.over = Math.max(worst.over, R.over);
    if (a === 0 && b === 12 && riders === 1 && fps === 60) { const ideal = (12 * 18) / RUN.v + RUN.v / RUN.a; ok(st.t < ideal * 1.25 + 2, `twelve floors take ${st.t.toFixed(1)} s (a run at the rated speed with the ramps of comfort: ${ideal.toFixed(1)} s)`); }
  }
  console.log(`  part 2: ${runs} runs: top speed ${(worst.v * .2).toFixed(2)} m/s, acceleration ${(worst.a * .2).toFixed(2)} m/s², off the floor ${(worst.off * 200).toFixed(1)} mm, past it ${(worst.over * 200).toFixed(1)} mm`);
  ok(worst.v <= RUN.v * 1.02, `no run is faster than the rated speed (${worst.v.toFixed(2)} of ${RUN.v} cells/s)`);
  ok(worst.a <= RUN.a * 1.05, `no run pushes harder than comfort (${worst.a.toFixed(2)} of ${RUN.a} cells/s²)`);
  ok(worst.off <= RUN.lvl, `the car stops level with its floor within 2 cm (${(worst.off * 200).toFixed(1)} mm)`);
  ok(worst.over <= RUN.lvl, `the car never runs past its floor (${(worst.over * 200).toFixed(1)} mm)`);
  // the counterweight: an empty car is lighter than it, a full one heavier, and the machine holds both
  ok(Hoist.grade(0, 1) < 0 && Hoist.grade(4, 1) > 0 && Hoist.grade(4, -1) < 0, 'an empty car is pulled up by its counterweight, a full one down');
  { const B = HOIST_BODY, g = Math.abs(W.RailPhys.grav(Hoist.grade(4, 1))); ok(g < B.b && g + RUN.a < B.a, `the brake holds a full car and the machine lifts it at the acceleration of comfort (${g.toFixed(2)} cells/s² of weight, brake ${B.b}, traction ${B.a})`); }
}
if (!PART || PART === 3) {
  // collective control: calls ahead are answered in the order of the floors, then the car turns round
  { const q = Hoist.state(Y(10)); for (const k of [7, 3, 5]) q.calls[k] = 1;
    const R = drive(q, 120, () => ({ riders: 0 }), (t, q, R) => R.stops.length === 3); ok(R.stops.map(s => s.i).join() === '3,5,7', `calls 7, 3, 5 from the ground are answered as 3, 5, 7 (${R.stops.map(s => s.i)})`); }
  { const q = Hoist.state(Y(10)); q.i = 5; q.pos = q.y[5]; q.dir = 1; for (const k of [2, 8, 6]) q.calls[k] = 1;
    const R = drive(q, 120, () => ({ riders: 0 }), (t, q, R) => R.stops.length === 3); ok(R.stops.map(s => s.i).join() === '6,8,2', `a car going up from 5 with calls 2, 8, 6 answers 6, 8, then turns round for 2 (${R.stops.map(s => s.i)})`); }
  // a call made while it runs: on the way it is taken, too late it is answered on the way back
  { const q = Hoist.state(Y(10)); q.calls[9] = 1; let put = 0;
    const R = drive(q, 120, (t, q) => { if (!put && q.pos > q.y[2] - 3) { put = 1; return { riders: 0, hall: [4, 2] }; } return { riders: 0 }; }, (t, q, R) => R.stops.length === 3);
    ok(R.stops.map(s => s.i).join() === '4,9,2', `calls from 4 and 2 made 0.6 m before floor 2 at speed: 4 on the way, 2 on the way back (${R.stops.map(s => s.i)})`); }
  // nobody waits for ever: somebody on every floor, all are answered
  { const q = Hoist.state(Y(14)); for (let k = 1; k < 14; k++) q.calls[k] = 1;
    const R = drive(q, 600, () => ({ riders: 0 }), (t, q, R) => R.stops.length === 13); ok(R.stops.length === 13 && R.t < 200, `thirteen floors calling are all answered (${R.stops.length} stops in ${R.t.toFixed(0)} s)`); }
  // the door: it opens at a call from the floor it stands on, somebody in the doorway keeps it open, and it never runs with its door open
  { const q = Hoist.state(Y(6)); let bad = 0, t1 = -1;
    drive(q, 40, t => ({ riders: 0, hall: t < .1 ? [0] : t > 12 && t < 12.1 ? [3] : null, hold: t < 8 }), (t, q) => { if (q.ph === PH.run && q.door > 0) bad++; if (q.ph === PH.run && t1 < 0) t1 = t; });
    ok(!bad, 'the car never moves with its door open'); ok(t1 > 12, `a person in the doorway keeps the door open (it left at ${t1.toFixed(1)} s, called away at 12 s)`); }
  // home: an empty car nobody wants goes down to the ground floor and waits there shut
  { const q = Hoist.state(Y(8)); q.i = 6; q.pos = q.y[6];
    drive(q, RUN.home + 60, () => ({ riders: 0 })); ok(q.i === 0 && q.ph === PH.shut && q.door === 0, `an idle car goes home (floor ${q.i}, door ${q.door})`); }
  // the rider is the attendant: held, the switch runs past the floors; let go, the car stops at the next floor it still can
  { const q = Hoist.state(Y(12)); q.ph = PH.open; q.door = 1; let rel = -1, at = -1;
    const R = drive(q, 90, (t, q) => ({ riders: 1, cmd: rel < 0 ? 1 : 0 }), (t, q, R) => { if (rel < 0 && q.pos > q.y[4] + 3) { rel = t; at = q.pos; } return R.stops.length > 0; });
    const st = R.stops[0]; ok(st && st.i === 5 && q.ph !== PH.run, `the switch let go just past floor 4 at full speed: the car stops at 5, the first it can still stop at (${st && st.i})`);
    const R2 = drive(q, 30, () => ({ riders: 1 }), null); ok(q.i === 5 && q.ph === PH.open, 'and waits there with its door open while its rider has not chosen'); }
  { const q = Hoist.state(Y(12)); q.ph = PH.open; q.door = 1; let rel = -1;
    const R = drive(q, 90, (t, q) => ({ riders: 1, cmd: rel < 0 ? 1 : 0 }), (t, q, R) => { if (rel < 0 && q.pos > q.y[5] - 3) rel = t; return R.stops.length > 0; });
    ok(R.stops[0] && R.stops[0].i === 6, `let go 0.6 m before floor 5 at full speed, too late to stop there: the car stops at 6 (${R.stops[0] && R.stops[0].i})`); }
  { const q = Hoist.state(Y(12)); q.i = 9; q.pos = q.y[9]; q.ph = PH.open; q.door = 1;
    const R = drive(q, 90, t => ({ riders: 1, cmd: -1 }), (t, q, R) => R.stops.length > 0); ok(R.stops[0] && R.stops[0].i === 0, `the switch held down from floor 9 runs to the ground without a stop (${R.stops[0] && R.stops[0].i})`); }
  // the way out asked for between two floors: the next floor
  { const q = Hoist.state(Y(12)); q.calls[11] = 1; let asked = 0;
    const R = drive(q, 90, (t, q) => { const s = !asked && q.pos > q.y[2] + 1; if (s) asked = 1; return { riders: 1, stop: s }; }, (t, q, R) => R.stops.length > 0);
    ok(R.stops[0] && R.stops[0].i === 3, `asked for the way out just past floor 2 at speed, the car stops at 3 (${R.stops[0] && R.stops[0].i})`); }
}
console.log(`${fails ? 'FAILED' : 'ok'}: hoist${PART ? ' part ' + PART : ''} (GW ${GW}) ${Math.round((performance.now() - t0) / 1000)} s`);
process.exit(fails ? 1 : 0);
