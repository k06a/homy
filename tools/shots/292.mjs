// v292: the police drive like real cars the whole way (no black moment), push a car out of their way, and a reload keeps the cell
import { game, TOWN, LOAD } from './lib.mjs';
// TK(s, cond): s seconds of the world (until cond). shoot(tx, ty, tz, d, ang, up): the police stand still (Law.hold), a free camera looks at
// (tx, ty, tz) from d cells away, up cells higher. back(): the player returns and the world goes on. off(): out of whatever the player rides
const LIB = `window.TK = (s, cond) => { const W = G.Walk; for (let i = 0; i < s * 30; i++) { W.update(1 / 30); if (cond && cond()) break; } return G.Law.st; };
window.shoot = (tx, ty, tz, d, ang, up) => { const W = G.Walk, p = W.p, L = G.Law; L.hold = 1; W.joy = [0, 0]; W.keys = {};
  if (!window.P0) window.P0 = { x: p.x, y: p.y, z: p.z, yaw: p.yaw };
  const x = tx + Math.sin(ang) * d, z = tz + Math.cos(ang) * d, y = ty + up; p.fly = true; Object.assign(p, { x, y, z, vy: 0, yaw: Math.atan2(tx - x, tz - z), pitch: Math.atan2(ty - y, d) }); return 1; };
window.back = () => { const W = G.Walk, p = W.p; if (window.P0) { p.fly = false; Object.assign(p, P0, { vy: 0 }); window.P0 = null; } G.Law.hold = 0; return 1; };
window.off = () => { const W = G.Walk, L = G.Law; if (W.ride) { L.let = 1; G.Drive.exit(true); L.let = 0; } return 1; }; 1`.replace(/\n/g, ' ');
const day = '(()=>{ G.Walk.dayT = 420; G.Fp.on = false; return 1 })()';
export default {
  start: [...game({ ...TOWN, site: ['town'] }, 20261129, true), LIB, day, 'wait:4000'],
  shots: [
    { name: 'push-car', title: 'A car stands in the way of a patrol car: it slows down, stops, and after a second pushes the car aside, the way the player does', steps: [
      // a parked car on the home street and a patrol car coming along it
      `(()=>{ const W = G.Walk, L = G.Law, w = W.w; L.reset(w); L.wanted(); L.next = 1e9; const [gx, gz] = L.gate(), y = G.Ground.road(gx, gz);
        const k = G.Drive.own('car', null, gx + 40, y, gz, Math.PI / 2, 0); G.Town.place(k, 0); window.PK = k; window.PK0 = [k.x, k.z];
        const c = L.make('car_police', gx - 40, gz, Math.PI / 2); c.y = y; G.Town.place(c, 0); G.Town.cars.push(c); L.cars.push(c); window.PC = c;
        c.lg = { k: 'leave', l: G.Navi.line([[gx - 40, gz], [gx + 160, gz]]), s: 0, V: 40 }; c.gen = 1; return 1 })()`,
      'TK(12, () => Math.hypot(PK.x - PK0[0], PK.z - PK0[1]) > 3)',
      '(()=>{ const c = PC, k = PK; return shoot((c.x + k.x) / 2, c.y + 2, (c.z + k.z) / 2, 38, Math.atan2(k.x - c.x, k.z - c.z) + 1.9, 18) })()', LOAD, 'wait:12000'] },
    { name: 'ride-full', title: 'Caught: the ride to the station is driven the whole way, through the town, with no black moment', steps: [
      `(()=>{ back(); const W = G.Walk, L = G.Law, w = W.w; off(); L.reset(w); const p = W.p; p.fly = false; const [gx, gz] = L.gate(); p.x = gx; p.z = gz + 14; p.y = G.Ground.road(p.x, p.z) + 1; TK(1); L.wanted(); L.next = 1e9; L.send(); return 1 })()`,
      'until:(()=>{ G.Law.TK = TK(3, () => G.Law.cops.length || G.Law.cars.some(c => c.lg && c.lg.done)); const L = G.Law; if (!L.cops.length && L.cars[0] && L.cars[0].lg && L.cars[0].lg.done) L.out(L.cars[0]); return L.cops.length > 0 })()',
      '(()=>{ const L = G.Law; L.arrest(L.cops[0]); return 1 })()',
      // a third of the way to the station, in steps with real time between them for the land to load on the way
      'until:(()=>{ const L = G.Law; TK(3); const c = L.car, g = c && c.lg; return L.st === 3 && g && g.k === "go" && g.l && g.s > Math.min(900, g.l.L * .35) })()',
      '(()=>{ const W = G.Walk; G.Law.hold = 1; W.p.pitch = -.05; return 1 })()', 'wait:8000'] },
    { name: 'cell-reload', title: 'Reloaded in the cell: you are still there, with the time that was left', steps: [
      '(()=>{ G.Law.hold = 0; return 1 })()', 'until:(()=>{ TK(3); return G.Law.st === 4 })()', 'TK(20)',
      // what a reload does: the saved state is read back into a reset police (Ent 'law'), and restored once the town is there
      `(()=>{ const W = G.Walk, L = G.Law, K = G.Ent.kinds.law, rows = JSON.parse(JSON.stringify(K.save(W.w))); L.reset(W.w); K.load(rows, K.v, W.w); return 1 })()`,
      'until:(()=>{ TK(.1); return !G.Law.pend })()', 'TK(1.5)', '(()=>{ G.Law.hold = 1; return 1 })()', 'wait:3000'] },
  ],
};
