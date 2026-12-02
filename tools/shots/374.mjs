// v374: what calls the police now (Anton): a house wall broken by the player's car or a blast, a tree set on fire, a car destroyed in front of
// a witness. A lamp post, a tree or a bus stop knocked down is public property: the builders repair it, nobody is punished. And patrol cars are
// driven by the one physics of every vehicle (Pilot, Drive.phys): solid, pedals and wheel, pushing what they touch
import { game, TOWN, LOAD } from './lib.mjs';
import C from './139.mjs';
const CAR = C.start.find(s => s.startsWith('window.car'));   // car(), go(), ram(), cam(), look() of the crash pictures
const LIB = `window.TK = (s, cond) => { const W = G.Walk; for (let i = 0; i < s * 30; i++) { W.update(1 / 30); if (cond && cond()) break; } return G.Law.st; };
window.shoot = (tx, ty, tz, d, ang, up) => { const W = G.Walk, p = W.p, L = G.Law; L.hold = 1; W.joy = [0, 0]; W.keys = {};
  if (!window.P0) window.P0 = { x: p.x, y: p.y, z: p.z, yaw: p.yaw };
  const x = tx + Math.sin(ang) * d, z = tz + Math.cos(ang) * d, y = ty + up; p.fly = true; Object.assign(p, { x, y, z, vy: 0, yaw: Math.atan2(tx - x, tz - z), pitch: Math.atan2(ty - y, d) }); return 1; };
window.back = () => { const W = G.Walk, p = W.p; if (window.P0) { p.fly = false; Object.assign(p, P0, { vy: 0 }); window.P0 = null; } G.Law.hold = 0; return 1; };
window.off = () => { const W = G.Walk, L = G.Law; if (W.ride) { L.let = 1; G.Drive.exit(true); L.let = 0; } return 1; }; 1`.replace(/\n/g, ' ');
const day = '(()=>{ G.Walk.dayT = 420; G.Fp.on = false; return 1 })()';
export default {
  start: [...game({ ...TOWN, site: ['town'] }, 20261129, true), LIB, CAR, '(()=>{ G.Quality.lock = 7; return 1 })()', day, 'wait:4000'],
  shots: [
    { name: 'pilot-push', title: 'A patrol car is driven by the same physics as the player\'s car: it brakes for a car in its way, then pushes it aside with its bumper', steps: [
      // a parked car on the home street and a patrol car coming along it
      `(()=>{ const W = G.Walk, L = G.Law, w = W.w; L.reset(w); L.wanted(); L.next = 1e9; const [gx, gz] = L.gate(), y = L.ground(gx, gz);
        const k = G.Drive.own('car', null, gx + 40, y, gz, Math.PI / 2, 0); G.Town.place(k, 0); window.PK = k; window.PK0 = [k.x, k.z];
        const c = L.make('car_police', gx - 40, gz, Math.PI / 2); c.y = y; G.Town.place(c, 0); G.Town.cars.push(c); L.cars.push(c); window.PC = c;
        c.lg = { k: 'leave', l: G.Navi.line([[gx - 40, gz], [gx + 160, gz]]), s: 0, V: 40 }; c.gen = 1; return 1 })()`,
      'TK(12, () => Math.hypot(PK.x - PK0[0], PK.z - PK0[1]) > 3)',
      '(()=>{ const c = PC, k = PK; return shoot((c.x + k.x) / 2, c.y + 2, (c.z + k.z) / 2, 38, Math.atan2(k.x - c.x, k.z - c.z) + 1.9, 18) })()', LOAD, 'wait:12000'] },
    { name: 'pole-no-police', title: 'A lamp post knocked down by the car is public property: the repair crew will put it back, nobody calls the police', steps: [
      'back()', 'off()', '(()=>{ const TC = G.Town.cars; for (const o of [window.PK, window.PC]) { const i = TC.indexOf(o); if (i >= 0) TC.splice(i, 1); } G.Law.reset(G.Walk.w); return car("car", 32.5, -18.5, Math.PI) })()', 'ram(40, 30)', 'TK(8)', 'look(40, 90, -20, Math.PI - .3, -.75)', 'wait:8000', '(()=>{ return G.Law.st + (G.Law.alarm ? 10 : 0) })()'] },
    { name: 'crash-police', title: 'The car through the wall of the neighbours\' house: that is a crime, the neighbours phone and the police are on their way', steps: [
      '(()=>{ const b = G.Walk.w.slot(-1).box; window.NX = Math.round((b.x0 + b.x1) / 2) + .5; G.Law.reset(G.Walk.w); return car("car", NX, 22.5, 0) })()', 'ram(45, 14)', '(()=>{ HC.v = 0; return 1 })()', 'TK(12, () => G.Law.st)',
      '(()=>{ return look(NX + 12, G.Walk.w.meta.spawn.y + 5, 14, -.55, -.1) })()', 'wait:8000'] },
    { name: 'car-blast-police', title: 'A car blown up in a town in front of a passer-by: destroying a car is a crime, they phone the police', steps: [
      `(()=>{ const W = G.Walk, L = G.Law, p = W.p, T = W.w.T; if (W.ride) { L.let = 1; G.Drive.exit(true); L.let = 0; } L.reset(W.w); let s = null;
        const [hx, hz] = L.gate(); for (let r = 0; r < 4000 && !s; r += 200) for (let a = 0; a < 6.28 && !s; a += .3) { const q = G.Settle.at(T, hx + r * Math.cos(a), hz + r * Math.sin(a)); if (q && q.R > 100 && G.Settle.plan(W.w, q).bld.length > 20) s = q; }
        if (!p.fly) W.act('fly'); Object.assign(p, { x: s.x, z: s.z, y: s.y + 30, vy: 0 }); return [s.x, s.z] })()`.replace(/\n/g, ' '),
      LOAD, 'until:(TK(1), G.Folk.list.some(c => c.inst && !c.hide))',
      `(()=>{ const W = G.Walk, L = G.Law, w = W.w, p = W.p, TC = G.Town.cars; L.reset(w); G.Evt.reset();
        const free = (x, z) => { const g = Math.round(L.ground(x, z)); for (let dx = -4; dx <= 4; dx++) for (let dz = -4; dz <= 4; dz++) { if (Math.abs(L.ground(x + dx, z + dz) - g) > .6) return false; for (let y = g; y < g + 6; y++) if (w.get(Math.floor(x + dx), y, Math.floor(z + dz))) return false; } return true; };
        let f = null, at = null; for (const c of G.Folk.list) { if (!c.inst || c.hide) continue; for (let k = 0; k < 8 && !at; k++) { const a = k * Math.PI / 4, x = Math.floor(c.x + Math.sin(a) * 12) + .5, z = Math.floor(c.z + Math.cos(a) * 12) + .5; if (free(x, z)) at = [x, z, a]; } if (at) { f = c; break; } }
        if (!at) return 'no place'; const [x, z, a] = at, y = L.ground(x, z); for (const o of TC.filter(o => !o.own && Math.hypot(o.x - x, o.z - z) < 40)) TC.splice(TC.indexOf(o), 1);
        const c = G.Town.build('car', x, z, a + Math.PI / 2, { solo: 1, seed: 9 }); if (TC.indexOf(c) < 0) TC.push(c); c.y = y; c.mode = 'park'; c.v = 0; G.Town.place(c, 0); window.BC = [c.x, c.y, c.z, a]; window.BCC = c;
        if (W.tp) W.act('tp'); if (p.fly) W.act('fly'); const px = f.x + Math.sin(a + 1.2) * 3, pz = f.z + Math.cos(a + 1.2) * 3; Object.assign(p, { x: px, z: pz, y: Math.ceil(L.ground(px, pz)) + 1, vy: 0, yaw: a, pitch: -.1 }); TK(.5);
        const bx = Math.floor(x + Math.sin(a) * 3), bz = Math.floor(z + Math.cos(a) * 3); let by = Math.ceil(L.ground(bx, bz)) + 2; while (!w.get(bx, by - 1, bz) && by > 0) by--; by--;
        G.Boom.last = -1e9; G.Boom.setPow(6); G.Boom.put({ x: bx, y: by, z: bz, nx: 0, ny: 1, nz: 0, id: w.get(bx, by, bz) }); return [!!L.eye(p.x, p.z), G.Boom.list.length] })()`.replace(/\n/g, ' '),
      'TK(14, () => G.Law.st)', '(()=>{ return shoot(BC[0], BC[1] + 2, BC[2], 26, BC[3] + 2.4, 34) })()', LOAD, 'wait:9000', '(()=>{ return [G.Law.st, +(BCC.dmg || 0).toFixed(2), G.Town.cars.includes(BCC), G.Law.alarm && G.Law.alarm.ev && G.Law.alarm.ev.k] })()'] },
  ],
};
