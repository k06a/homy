// The garage of a house (GAR_GW in src/game/37_estate.js, "the garage of a house" in src/game/77_folk_cars.js): a room a car drives
// into, the car of the household inside, the door that rolls up for it.
import { FOLK_START } from './folk.lib.mjs';
// garHome(): the first town around with a car that sleeps in a garage and drives on a working day. OUT() puts the clock to the moment
// of its first leg at which the middle of the car is on the line of the door, NIGHT() to three in the night, both with the camera on
// the side of the way, 38 cells from the door; NEAR() a few minutes before the leg with the camera at the height of a person, 17 cells from the door (a player
// within 16 opens it). DOOR(): how far up the door is (0 down, 1 up).
const LIB = `window.garHome = () => { const F = G.Folk, W = G.Walk, FX = [0, 1, 0, -1], FZ = [-1, 0, 1, 0]; for (const s of towns()) { if (!s.kind) continue; const P = G.Settle.plan(W.w, s); F.pop(P, s); const D = weekday();
  for (const d of F.gars(P)) { const q = d.q, hh = q.gar === d.G && q.own, c = hh && (hh.cars || []).find(c => c.st === q); if (!c) continue;
    F.budget = 1e9; const day = F.day(P, c.drv, D), j = day.V.findIndex(v => v.car && (v.car.a || v.car.pv.car.b) === q); if (j < 0) continue; const ed = F.left(P, c.drv, day, j), tp = ed === undefined ? null : F.trip(P, c.drv, day, j); if (!tp) continue;
    let h = null; const o = {}; for (let t = ed + tp.t1; t < ed + tp.t1 + 60 / 77; t += .25 / 77) { const st = F.carAt(P, c.drv, D, t, null, o); if (st && st.mv && Math.hypot(st.x - d.x, st.z - d.z) < 3) { h = t; break; } } if (h == null) continue;
    const fx = FX[d.dir], fz = FZ[d.dir], cam = (k, r, y, pt) => see(s, d, r || 46, y || 13, pt || -.25, fx * .82 - fz * .57 * k, fz * .82 + fx * .57 * k);
    window.OUT = () => { setDay(D, h); F.budget = 1e9; return cam(1); }; window.NIGHT = () => { setDay(D, 3); G.Walk.night = false; return cam(1); }; window.NEAR = () => { setDay(D, h - .1); return cam(.25, 17, -9, -.05); }; window.D0 = d; window.S0 = s; window.P0 = P; OUT();
    return s.name + ': the ' + c.kind + ' of household ' + hh.i + ' in its garage at ' + q.x + ', ' + q.z + ', the door at ' + d.x + ', ' + d.z + ' towards ' + d.dir + ', out at ' + F.hm(h); } } return 0; };
window.DOOR = () => D0.inst ? 'the door is ' + D0.inst.use.toFixed(2) + ' up' : 'no door made'; 1`.replace(/\n/g, ' ');
export default {
  start: [...FOLK_START, LIB],
  shots: [
    { name: 'garage-out', note: 0, title: 'A working morning: the door of the garage is up and the family car backs out onto its drive', steps: ['garHome()', 'run(150)', 'wait:20000', 'OUT()', 'run(70)', 'OUT()', 'run(3)', 'DOOR()', 'wait:700'] },
    { name: 'garage-near', note: 0, title: 'A few minutes before the drive: whoever walks up to the door has it rolled up, the car stands inside', steps: ['NEAR()', 'run(90)', 'NEAR()', 'run(3)', 'DOOR()', 'wait:700'] },
    { name: 'garage-night', note: 0, title: 'The same garage in the night: the car inside, the door down', steps: ['NIGHT()', 'run(90)', 'DOOR()', 'wait:700'] },
  ],
};
