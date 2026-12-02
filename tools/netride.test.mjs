// Another player's vehicle never leaves a stale count behind, and one throwing system never stops the loops: node tools/netride.test.mjs
// (no browser: the game in a Node vm, tools/gen/load.mjs)
// Build 392 froze in a shared world (Anton, Safari: "null is not an object (evaluating 'e.vu[0]')" every beat): Net.rideIn dropped the
// units of a player's vehicle (pl.vu = null) when the ride changed but kept pl.vn, the count of posed units that only Net.tick sets. Every
// reader that trusts `pl.vn ? pl.vu[i]` (Lamps.tick, Lamps.emit, Radio, Net.bodies, Drive) threw. In a hidden tab Bg.step ran
// Walk.update and Net.tick in one try, so the throw in Lamps.tick (inside Walk.update) skipped Net.tick, the one step that would have
// set pl.vn again: the error fed itself, and back on screen the same throw ended the frame loop (frame() asked for its next frame last).
// 1. random sequences of joins, rides, ride changes, leaves and ticks keep `!pl.vn || pl.vu && pl.vu.length >= pl.vn`, and the readers
//    of the count never throw;
// 2. Bg.step runs its parts each on its own: Walk.update throwing still lets Net.tick run;
// 3. frame() asks for the next frame even when the frame throws.
import { game } from './gen/lib.mjs';

const W = await game(), G = W.G, N = G.Net;
let bad = 0;
const fail = m => { bad++; if (bad <= 20) console.log('✗ ' + m); };

// ---- 1. the count follows the units ----
{
  N.role = 'host';
  const IDS = ['car', 'car_van~3', 'car~7', 'car_pickup~1', 'no_such_vehicle', null];
  const ride = k => k == null ? null : [[k, null, 0, 0, 0, 0, 0]];
  let s = 12345; const rnd = n => { s = (Math.imul(s, 1103515245) + 12345) >>> 0; return (s >>> 8) % n; };
  // what Net.tick does for the vehicles (81_net.js): the units of the last pose and the count of them
  const tick = pl => { const U = pl.vd ? N.units(pl) : null; pl.vn = U && U.length === (pl.vd ? pl.vd.length : 0) ? U.length : 0; };
  const readers = [['Lamps.tick', () => G.Lamps.tick(1 / 60)], ['Net.bodies', () => N.bodies()], ['Horn.net', () => { for (const id of N.players.keys()) G.Horn.net(id, false, 0); }]];   // (Horn.net: the host's 'hn' message, Anton's v392 log)
  let steps = 0, reads = 0;
  for (let run = 0; run < 40; run++) {
    N.players.clear();
    for (let i = 0; i < 400; i++) {
      const id = 1 + rnd(3), pl = N.players.get(id), op = rnd(4);
      if (!pl || op === 0) N.addPlayer({ id, n: 'p' + id, v: ride(IDS[rnd(IDS.length)]) });
      else if (op === 1) N.rideIn(pl, ride(IDS[rnd(IDS.length)]));
      else if (op === 2) tick(pl);
      else { pl.c = pl.c || {}; pl.e = pl.e || {}; }   // a body on screen: Net.bodies walks its vehicle too
      steps++;
      for (const q of N.players.values()) if (q.vn && !(q.vu && q.vu.length >= q.vn)) fail(`run ${run} step ${i}: player ${q.id} has vn ${q.vn} but ${q.vu ? q.vu.length + ' units' : 'no units'}`);
      for (const [k, f] of readers) { reads++; try { f(); } catch (e) { if (/\bvu\b|null|undefined/.test(e.message)) fail(`run ${run} step ${i}: ${k} threw ${e.message}`); } }
    }
  }
  // the exact case of build 392: a posed vehicle, then a new ride before the next tick
  N.players.clear(); N.addPlayer({ id: 9, n: 'p9', v: ride('car') }); const pl = N.players.get(9); tick(pl);
  if (pl.vn !== 1) fail(`the first ride was not posed (vn ${pl.vn})`);
  N.rideIn(pl, ride('car_van~3'));
  try { G.Lamps.tick(1 / 60); } catch (e) { fail('Lamps.tick after a ride change threw ' + e.message); }
  if (pl.vn && !pl.vu) fail('rideIn kept vn ' + pl.vn + ' without units');
  N.players.clear(); N.role = null;
  console.log(`1. ${steps} steps of 3 players, ${reads} reads of the count`);
}

// ---- 2. Bg.step: the parts are independent ----
{
  const B = G.Bg, ran = [], keep = B.parts.slice();
  B.want = () => true;
  B.parts = [() => { ran.push('walk'); throw new TypeError("null is not an object (evaluating 'e.vu[0]')"); }, () => ran.push('me'), () => { throw new Error('anim'); }, () => ran.push('net')];
  for (let i = 0; i < 5; i++) B.step();
  if (ran.filter(x => x === 'net').length !== 5) fail(`Net.tick ran ${ran.filter(x => x === 'net').length} of 5 beats after Walk.update threw`);
  const errs = [...G.Guard.errs.values()].filter(E => E.sys === 'Bg');   // (each error reaches Guard, 01_guard.js: two kinds, five times each)
  if (errs.length !== 2 || errs.some(E => E.n !== 5)) fail(`Guard got ${errs.map(E => E.msg + ' ×' + E.n).join(', ')} (two kinds ×5 expected)`);
  B.parts = keep; delete B.want;
  console.log(`2. Bg.step: net ran ${ran.filter(x => x === 'net').length}/5 beats, Guard counted ${errs.map(E => E.n).join('+')}`);
}

// ---- 3. frame(): the loop outlives a throwing frame ----
{
  const R = G.Render, V = G.VR, f0 = R.frame, r0 = V.raf; let asked = 0;
  V.raf = () => { asked++; };
  R.frame = () => { throw new Error('render broke'); };
  for (let i = 0; i < 3; i++) try { G.frame(); } catch (e) { fail('frame() let the error out: ' + e.message); }
  if (asked !== 3) fail(`frame() asked for ${asked} next frames after 3 throwing frames`);
  R.frame = f0; V.raf = r0;
  console.log(`3. frame(): ${asked}/3 next frames asked after a throw`);
}

console.log(bad ? `✗ ${bad} failures` : '✓ netride ok');
process.exit(bad ? 1 : 0);
