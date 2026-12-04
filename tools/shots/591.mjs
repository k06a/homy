// The car by its house (Folk.homeLots in src/game/77_folk_cars.js): the paved drive of a plot of an estate holds the car of the
// household that lives there.
import { FOLK_START } from './folk.lib.mjs';
// driveHome(): the first town around with a car on the drive of its house. AIM() puts the clock to an early hour of a working day at
// which the car has not left yet (the hour before its driver's first leg by car, not before 5) and the camera above the drive.
const LIB = `window.driveHome = () => { const F = G.Folk, W = G.Walk; for (const s of towns()) { if (!s.kind) continue; const P = G.Settle.plan(W.w, s); F.pop(P, s); const D = weekday();
  for (const l of P.hl || []) { const q = l.stalls[0], hh = q.own; if (!hh) continue; const c = (hh.cars || []).find(c => c.st === q); if (!c) continue;
    const day = F.day(P, c.drv, D), v = day.V.find(v => v.car), h = Math.max(5, Math.min(8, (v ? v.dep : 9) - 1)), pos = { x: q.x + .5, z: q.z + .5 };
    const aim = () => { setDay(D, h); F.budget = 1e9; view(P, s, pos, 17, 11, -.52); return 1; }; aim(); window.AIM = aim; window.S0 = s; window.P0 = P; window.Q0 = q;
    return s.name + ': the ' + c.kind + ' of household ' + hh.i + ' on its drive at ' + q.x + ', ' + q.z + ' at ' + F.hm(G.Life.h) + (v ? ', leaves at ' + F.hm(v.dep) : ', stays today'); } } return 0; };
window.THERE = () => G.Town.cars.filter(c => Math.hypot(c.x - Q0.x - .5, c.z - Q0.z - .5) < 3).map(c => c.kind + ' ' + c.x.toFixed(1) + ', ' + c.z.toFixed(1)).join('; ') || 'no car on the drive'; 1`.replace(/\n/g, ' ');
export default {
  start: [...FOLK_START, LIB],
  shots: [
    { name: 'car-on-drive', note: 0, title: 'Early morning in an estate: the family car stands on the drive of its own house', steps: ['driveHome()', 'run(150)', 'wait:20000', 'AIM()', 'run(30)', 'THERE()', 'run(2)', 'wait:700'] },
  ],
};
