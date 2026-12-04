// In the car together (Folk.rides in src/game/77_folk_cars.js): a child driven to the nursery or the school by whoever takes it, two
// of a household on the way to the groceries by car.
import { FOLK_START } from './folk.lib.mjs';
// rideOut(kid): the first leg of a town on which a child (kid) or a grown-up rides along with a driver of the household. AIM() puts
// the clock a moment before the two reach the car in its stall (the clock runs on while the land loads; a car put into the middle of
// its drive by a jump of the clock would stand inside whatever drives there), then the scene runs on: they get in and the car leaves.
// LOOK() waits until the car drives forward and puts the camera ahead of it and a little aside, so the picture shows who sits in it
const LIB = `window.rideOut = kid => { const F = G.Folk, W = G.Walk; for (const s of towns()) { if (!s.kind) continue; const P = G.Settle.plan(W.w, s), A = F.pop(P, s), D0 = weekday();
  for (let D = D0; D < D0 + 21; D++) for (const a of A) { if ((a.role === 'k') !== !!kid) continue; const day = F.day(P, a, D), k = day.V.findIndex(v => v.ride); if (k < 0) continue;
    F.budget = 1e9; const tp = F.trip(P, a, day, k), ed = F.left(P, a, day, k); if (!tp || !tp.car || tp.t2 < .012) continue; const c = day.V[k].ride.ag, at = G.Urban.at2(tp.r2, 5, {}), pos = { x: at.x, z: at.z };
    const aim = () => { setDay(D, ed + tp.t1 - .02); F.budget = 1e9; view(P, s, pos, 12, 6.5, -.45); return 1; }; aim(); window.AIM = aim; window.S0 = s; window.P0 = P; window.WHO = a;
    return s.name + ', day ' + D + ': ' + a.i + ' (' + a.role + a.age + ') rides with ' + c.i + ' in a ' + c.car.kind + ' at ' + F.hm(G.Life.h); } } return 0; };
window.LOOK = () => { const F = G.Folk, st = F.state(P0, WHO, F.dayN(), G.Life.h), c = st && st.v && st.v.ride && st.v.ride.ag, u = c && F.cb.get(c.i); if (!u) return 0; let n = 0; while (!(u.v > 2) && n++ < 40) run(15);
  const x0 = u.x, z0 = u.z; run(6); let dx = u.x - x0, dz = u.z - z0; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l; const at = { x: u.x + dx * 4, z: u.z + dz * 4 }, free = k => { const cx = at.x + dx * 11 - dz * 6 * k, cz = at.z + dz * 11 + dx * 6 * k, m = P0.m[(Math.round(cz) - P0.oz) * P0.S + Math.round(cx) - P0.ox]; return m !== 11 && !G.Town.cars.some(c => c !== u && Math.hypot(c.x - cx, c.z - cz) < 10); };
  const k = free(1) ? 1 : free(-1) ? -1 : free(.2) ? .2 : 1; see(S0, at, 1, 6, -.42, dx * 11 - dz * 6 * k, dz * 11 + dx * 6 * k);
  return u.kind + ' at ' + u.v.toFixed(1) + ' cells a second, ' + n + ' waits, side ' + k + ', aboard ' + F.list.filter(o => !o.hide && Math.hypot(o.x - u.x, o.z - u.z) < 4).map(o => o.ag.i + (o.ag === WHO ? ' rider' : o.ag === c ? ' driver' : '')).join(', '); }; 1`.replace(/\n/g, ' ');
export default {
  start: [...FOLK_START, LIB],
  shots: [
    { name: 'ride-child', note: 1, title: 'A morning by car: the child rides to the nursery beside whoever of the family takes it', steps: ['rideOut(1)', 'run(150)', 'wait:20000', 'AIM()', 'run(200)', 'LOOK()', 'run(2)', 'wait:700'] },
    { name: 'ride-pair', note: 1, title: 'Two of a household drive to the groceries: one at the wheel, the other beside', steps: ['rideOut(0)', 'run(150)', 'wait:20000', 'AIM()', 'run(200)', 'LOOK()', 'run(2)', 'wait:700'] },
  ],
};
