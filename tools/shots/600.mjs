// The garage of a house (GAR_GW in src/game/37_estate.js, "the garage of a house" in src/game/77_folk_cars.js): a room a car drives
// into, the car of the household inside, the door that rolls up for it. And the car of a post (FOLK_DUTY and Folk.duty there): the
// ambulance of a hospital and the patrol car of a police station, each with the two of its shift.
import { FOLK_START } from './folk.lib.mjs';
// garHome(): the first town around with a car that sleeps in a garage and drives on a working day. OUT() puts the clock to the moment
// of its first leg at which the middle of the car is on the line of the door, NIGHT() to three in the night, both with the camera on
// the side of the way, 38 cells from the door; NEAR() a few minutes before the leg with the camera at the height of a person, 17 cells from the door (a player
// within 16 opens it). DOOR(): how far up the door is (0 down, 1 up).
// bigShop(): the first town around with a household whose big shopping of the week is driven (Folk.big); BIG() puts the clock to the
// way back from the shop to the car, the camera on the clearest side of the car park.
const LIB = `window.garHome = () => { const F = G.Folk, W = G.Walk, FX = [0, 1, 0, -1], FZ = [-1, 0, 1, 0]; for (const s of towns()) { if (!s.kind) continue; const P = G.Settle.plan(W.w, s); F.pop(P, s); const D = weekday();
  for (const d of F.gars(P)) { const q = d.q, hh = q.gar === d.G && q.own, c = hh && (hh.cars || []).find(c => c.st === q); if (!c) continue;
    F.budget = 1e9; const day = F.day(P, c.drv, D), j = day.V.findIndex(v => v.car && (v.car.a || v.car.pv.car.b) === q); if (j < 0) continue; const ed = F.left(P, c.drv, day, j), tp = ed === undefined ? null : F.trip(P, c.drv, day, j); if (!tp) continue;
    let h = null; const o = {}; for (let t = ed + tp.t1; t < ed + tp.t1 + 60 / 77; t += .25 / 77) { const st = F.carAt(P, c.drv, D, t, null, o); if (st && st.mv && Math.hypot(st.x - d.x, st.z - d.z) < 3) { h = t; break; } } if (h == null) continue;
    const fx = FX[d.dir], fz = FZ[d.dir], cam = (k, r, y, pt) => see(s, d, r || 46, y || 13, pt || -.25, fx * .82 - fz * .57 * k, fz * .82 + fx * .57 * k);
    window.OUT = () => { setDay(D, h); F.budget = 1e9; return cam(1); }; window.NIGHT = () => { setDay(D, 3); G.Walk.night = false; return cam(1); }; window.NEAR = () => { setDay(D, h - .1); return cam(.25, 17, -9, -.05); }; window.D0 = d; window.S0 = s; window.P0 = P; OUT();
    return s.name + ': the ' + c.kind + ' of household ' + hh.i + ' in its garage at ' + q.x + ', ' + q.z + ', the door at ' + d.x + ', ' + d.z + ' towards ' + d.dir + ', out at ' + F.hm(h); } } return 0; };
window.bigShop = () => { const F = G.Folk, W = G.Walk; for (const s of towns()) { if (!s.kind) continue; const P = G.Settle.plan(W.w, s); F.pop(P, s);
  for (const hh of P.hh) { const bg = F.big(P, hh); if (!bg) continue; let D = F.dayN() + 1; while (((D % 7) + 7) % 7 !== bg.wd) D++;
    F.budget = 1e9; const pr = F.pair(P, hh, D, bg.wd); if (!pr || !pr.w.big) continue; const day = F.day(P, bg.a, D), k = day.V.findIndex(v => v.big); if (k < 0 || !day.V[k].car || !day.V[k + 1] || !day.V[k + 1].car) continue;
    const ed = F.left(P, bg.a, day, k + 1), tp = ed === undefined ? null : F.trip(P, bg.a, day, k + 1); if (!tp || !tp.a || tp.t1 < .03) continue;
    const q = tp.a, mid = { x: (q.x + bg.pl.x) / 2, z: (q.z + bg.pl.z) / 2 }, h = ed + tp.t1 * .28;
    window.BIG = () => { setDay(D, h); F.budget = 1e9; const at = F.state(P, bg.a, D, h), tg = at ? { x: (at.x + q.x) / 2, z: (at.z + q.z) / 2 } : mid; view(P, s, tg, 15, 4.5, -.12); return [bg.a, bg.b].map(m => { const st = F.state(P, m, D, h); return st ? Math.round(st.x) + ',' + Math.round(st.z) + (st.drv ? ' in the car' : ' on foot') + (st.carry ? ' with a bag' : '') : 'nowhere'; }).join(' | '); }; window.S0 = s; window.P0 = P; BIG();
    return s.name + ': household ' + hh.i + ' (' + bg.a.name + ' and ' + bg.b.name + ') at the ' + bg.pl.sh.kind + ' at ' + Math.round(bg.pl.x) + ', ' + Math.round(bg.pl.z) + ' on day ' + D + ', back to the car at ' + F.hm(h) + ', the stall at ' + q.x + ', ' + q.z; } } return 0; };
window.DOOR = () => D0.inst ? 'the door is ' + D0.inst.use.toFixed(2) + ' up' : 'no door made'; 1`.replace(/\n/g, ' ');
// crew(kind): the first town around with a venue of the kind whose car goes out on a round on one of the next days. RIDE() puts the
// clock to the middle of the drive to the first stop, BACK() to the last steps of the two from the door of the stop to the car; both with
// the camera on the car. Returns who is where.
const CREW = `window.crew = kind => { const F = G.Folk, W = G.Walk; for (const s of towns()) { if (!s.kind) continue; const P = G.Settle.plan(W.w, s); F.pop(P, s);
  for (const drv of P.own) { const C = drv.car; if (!C.duty || C.duty.kind !== kind) continue;
    for (let D = F.dayN() + 1; D < F.dayN() + 8; D++) { F.budget = 1e9; const day = F.day(P, drv, D), k = day.V.findIndex(v => v.du && v.car); if (k < 0 || !day.V[k + 1] || !day.V[k + 1].car) continue;
      const e1 = F.left(P, drv, day, k), t1 = e1 === undefined ? null : F.trip(P, drv, day, k), e2 = F.left(P, drv, day, k + 1), t2 = e2 === undefined ? null : F.trip(P, drv, day, k + 1); if (!t1 || !t2 || t2.t1 < .03) continue;
      const who = h => [drv, C.mate].map(m => { const st = F.state(P, m, D, h); return m.name + ' ' + (st ? Math.round(st.x) + ',' + Math.round(st.z) + (st.drv ? ' in the car' : ' on foot') : 'indoors'); }).join(' | ');
      const at = (h, r, y, pt, mid) => { setDay(D, h); F.budget = 1e9; const o = {}, c = F.carAt(P, drv, D, h, null, o), w = mid && F.state(P, drv, D, h); view(P, s, w ? { x: (c.x + w.x) / 2, z: (c.z + w.z) / 2 } : { x: c.x, z: c.z }, r, y, pt); return F.hm(h) + ': ' + who(h); };
      window.RIDE = () => at(e1 + t1.t1 + t1.t2 * .4, 24, 8, -.2); window.BACK = () => at(e2 + Math.max(t2.t1 * .3, t2.t1 - 4.5 / 77), 17, 5, -.13, 1); window.S0 = s; window.P0 = P; RIDE();
      return s.name + ': the ' + C.kind + ' of the ' + kind + ' at ' + C.duty.x + ', ' + C.duty.z + ' (' + drv.name + ' and ' + C.mate.name + ') on day ' + D + ', out at ' + F.hm(e1) + ' to ' + F.plName(day.V[k].p); } } } return 0; }; 1`.replace(/\n/g, ' ');
export default {
  scenes: [
    { id: 'garage', start: [...FOLK_START, LIB], shots: [
      { name: 'garage-out', note: 0, title: 'A working morning: the door of the garage is up and the family car backs out onto its drive', steps: ['garHome()', 'run(150)', 'wait:20000', 'OUT()', 'run(70)', 'OUT()', 'run(3)', 'DOOR()', 'wait:700'] },
      { name: 'garage-near', note: 0, title: 'A few minutes before the drive: whoever walks up to the door has it rolled up, the car stands inside', steps: ['NEAR()', 'run(90)', 'NEAR()', 'run(3)', 'DOOR()', 'wait:700'] },
      { name: 'garage-night', note: 0, title: 'The same garage in the night: the car inside, the door down', steps: ['NIGHT()', 'run(90)', 'DOOR()', 'wait:700'] },
    ] },
    { id: 'big', start: [...FOLK_START, LIB], shots: [
      { name: 'big-shop', note: 5, title: 'The big shopping of the week: the two of a household walk back to their car in the car park of the market with what they bought', steps: ['bigShop()', 'run(150)', 'wait:15000', 'BIG()', 'run(60)', 'BIG()', 'run(3)', 'wait:700'] },
    ] },
    { id: 'ambulance', start: [...FOLK_START, CREW], shots: [
      { name: 'ambulance-ride', note: 7, title: 'The ambulance of the hospital on its way to a call: the driver at the wheel, the paramedic beside', steps: ['crew("hospital")', 'run(150)', 'wait:15000', 'RIDE()', 'run(60)', 'RIDE()', 'run(3)', 'wait:700'] },
      { name: 'ambulance-call', note: 7, title: 'The call is over: the two of the crew walk back from the door to the ambulance in the car park', steps: ['BACK()', 'run(60)', 'BACK()', 'run(3)', 'wait:700'] },
    ] },
    { id: 'patrol', start: [...FOLK_START, CREW], shots: [
      { name: 'patrol-ride', note: 8, title: 'The patrol car of the police station on its round, the two officers of the shift in it', steps: ['crew("police")', 'run(150)', 'wait:25000', 'RIDE()', 'run(60)', 'RIDE()', 'run(3)', 'wait:700'] },
    ] },
  ],
};
