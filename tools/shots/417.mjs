// v417: the truck crane lifts cars and rubble and sets them down anywhere; the fire engine raises its ladder and puts out the burning tree
// with the water monitor at its top, and the fire brigade on a call does the same (79_arm.js)
import { game, TOWN, LOAD } from './lib.mjs';
// crane(kind, x, z, yaw, seed, col): a vehicle on the street with the player at the wheel (its body painted col); run(n): n frames;
// cam(yaw, pitch, zoom): third person around it; aim(x, y, z): the crosshair on that spot (seen from straight above, Arm.at);
// pile(x, z, n): a heap of rubble, n blocks a side, loose on the road; tree(k): the k-th tree from the player (not within 60 cells of the tree before it), burning;
// brigade(t): the fire brigade called to it, its engine stopped 34 cells short of the tree (only for the picture: it stands there)
const LIB = `window.run = n => { const W = G.Walk; for (let i = 0; i < n; i++) W.update(1 / 60); return 1; };
window.crane = (kind, x, z, yaw, seed, col) => { const W = G.Walk, p = W.p, T = G.Town; if (p.fly) W.act('fly'); if (W.tp) W.act('tp'); if (W.ride) { G.Drive.exit(true); G.Drive.end(); } T.carT = 1e9; T.routeT = 1e9; T.rdN = 1e9; T.cars.length = 0;
  const c = T.build(kind, x, z, yaw, { solo: 1, seed, col }); c.empty = true; c.crew.length = 0; c.occ.length = 0;   /* (nobody in it, like a vehicle left parked: with every seat taken the wheel is not given up) */ T.cars.push(c); const g = G.Ground.at(x, z, W.w.meta.spawn.y + 2); c.y = g == null ? Math.floor(W.w.meta.spawn.y) : g; c.mode = 'park'; c.v = 0; T.place(c, 0);
  Object.assign(p, { x: x + 3, y: c.y, z, vy: 0, yaw, pitch: -.1, ground: true }); window.HC = c; G.Drive.enter({ u: c, n: 0, now: 1 }); G.Drive.end(); p.yaw = yaw; return c.id; };
window.other = (kind, x, z, yaw, seed, col) => { const T = G.Town, c = T.build(kind, x, z, yaw, { solo: 1, seed, col }); T.cars.push(c); const g = G.Ground.at(x, z, G.Walk.w.meta.spawn.y + 2); c.y = g == null ? Math.floor(G.Walk.w.meta.spawn.y) : g; c.mode = 'park'; c.v = 0; T.place(c, 0); return c; };
window.cam = (yaw, pitch, z) => { const W = G.Walk, p = W.p; if (!W.tp) W.act('tp'); p.yaw = yaw; p.pitch = pitch; if (z != null) W.setZoom(z); return 1; };
window.aim = (x, y, z) => { G.Arm.at = [x, y, z]; return 1; };
window.pile = (x, z, n) => { const w = G.Walk.w, M = G.MAT, g = G.Ground.at(x, z, 90), ids = ['#9a4a32', '#b0603e', '#7c7a74', '#c9c3b6'].map(c => w.bid(c === '#7c7a74' ? M.concrete : M.brick, c)); let k = 0;
  for (let dx = 0; dx < n; dx++) for (let dz = 0; dz < n; dz++) { const h = 1 + ((dx * 7 + dz * 3) % 3 === 0 ? 1 : 0) + (dx > 0 && dz > 0 && dx < n - 1 && dz < n - 1 ? 1 : 0); for (let dy = 0; dy < h; dy++) { w.set(x + dx, g + dy, z + dz, ids[(dx * 5 + dz * 3 + dy) % 4]); k++; } }
  window.PG = g; return k; };
window.tree = (k = 0) => { const W = G.Walk, T = W.w.T, p = W.p, O = window.TT, t = T.smalls(p.x - 500, p.z - 500, p.x + 500, p.z + 500, []).filter(t => !G.Law.own(t.x, t.z) && !t.palm && !(O && Math.hypot(t.x - O.x, t.z - O.z) < 60)).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[k];   /* (from the player: the trees round a home are far apart, and a brigade comes only to a fire within its reach of the player) */ G.Fire.tap({ x: t.x, y: Math.floor(T.at(t.x, t.z)), z: t.z }); window.TT = t; window.FF = G.Fire.list[G.Fire.list.length - 1]; return t.x + ',' + t.z; };
window.brigade = () => { const W = G.Walk, T = W.w.T, Tn = G.Town, t = TT; G.Law.reset(W.w); G.Fire.call('fire', { f: FF }); const eng = () => [...Tn.calls.values()][0]; for (let i = 0; i < 600 && !eng(); i++) W.update(1 / 30); const c = eng(); if (!c) return 0; window.EC = c;
  const sc = Tn._sc || (Tn._sc = Tn.stepCall); Tn.stepCall = function (c2, dt, p) { if (c2 !== EC) return sc.call(this, c2, dt, p); c2.cAt = 1; c2.v = 0; c2.ct += dt; c2.inst = Math.floor(performance.now() / 200) % 2 ? c2.instB : c2.instA; };
  c.x = t.x - 34; c.z = t.z + 6; c.yaw = Math.PI / 2; const g = G.Ground.at(c.x, c.z, T.at(c.x, c.z) + 20); c.y = g == null ? Math.ceil(T.at(c.x, c.z)) : g; Tn.place(c, 0); return 1; };
window.roofAt = (x0, z0, x1, z1) => { const w = G.Walk.w; let b = null; for (let x = x0; x <= x1; x += 2) for (let z = z0; z <= z1; z += 2) for (let y = 110; y > 40; y--) if (w.solid(x, y, z) && w.pm[w.get(x, y, z)] !== G.MAT.leaves) { if (!b || y > b[1]) b = [x + .5, y + 1, z + .5]; break; } return b; };
window.look = (tx, ty, tz, d, ang, up) => { const W = G.Walk, p = W.p; if (W.ride) { G.Drive.exit(true); G.Drive.end(); } if (W.tp) W.act('tp'); W.setZoom(0); if (!p.fly) W.act('fly'); const x = tx + Math.sin(ang) * d, z = tz + Math.cos(ang) * d, y = ty + up; Object.assign(p, { x, y, z, vy: 0, yaw: Math.atan2(tx - x, tz - z), pitch: Math.atan2(-up, d) }); return 1; }; 1`.replace(/\n/g, ' ');
const day = '(()=>{ G.Walk.dayT = 420; G.Fp.on = false; return 1 })()';
export default {
  start: [...game({ ...TOWN, site: ['town'] }, 20261129), LIB, day, '(()=>{ G.Quality.lock = 7; return 1 })()', 'wait:8000'],
  shots: [
    { name: 'crane-car', note: 1, title: 'The truck crane: its outriggers down, the boom slews and rises to where the player looks, the hook takes a car on its slings and carries it over the street', steps: [
      'crane("car_crane", -60, -13.5, Math.PI / 2, 5, "#f2b705")', '(()=>{ const v = other("car", -12, -13.5, Math.PI / 2, 9, "#2a6fd6"); window.VC = v; run(30); G.Arm.toggle(); aim(v.x, v.y + 3, v.z); run(600); G.Arm.hook(); aim(-20, HC.y, 2); run(450); window.ST = [G.Arm.stow, G.Arm.tick]; G.Arm.stow = () => {}; G.Arm.tick = () => {}; return VC.y.toFixed(1) })()',
      '(()=>{ G.Law.hold = 1; return look(VC.x - 10, VC.y, VC.z - 4, 58, 2.3, 20) })()', LOAD, 'wait:9000'] },
    { name: 'crane-rubble', note: 2, title: 'Rubble is one piece on the hook: every loose block joined to what is under the hook (not the road or the houses the world made) goes up together and comes down where the hook is', steps: [
      '(()=>{ G.Arm.stow = ST[0]; G.Arm.tick = ST[1]; G.Law.hold = 0; G.Arm.stow(HC); run(200); crane("car_crane", -60, -13.5, Math.PI / 2, 5, "#f2b705"); run(30); G.Arm.toggle(); pile(-18, -16, 4); aim(-16, PG + 3, -14); run(500); G.Arm.hook(); aim(-24, HC.y, -4); run(400); window.LA = HC.arm.load.at.slice(); G.Arm.stow = () => {}; G.Arm.tick = () => {}; return HC.arm.load.n })()',
      '(()=>{ G.Law.hold = 1; return look(LA[0] - 10, LA[1] - 4, LA[2] - 4, 52, 2.3, 16) })()', LOAD, 'wait:9000'] },
    { name: 'crane-folded', note: 3, title: 'Folded the crane drives like any truck (24 tonnes on three axles, slow to get going); 🏗️ (X) deploys the arm only when it stands', steps: [
      '(()=>{ G.Arm.stow = ST[0]; G.Arm.tick = ST[1]; G.Law.hold = 0; G.Arm.stow(HC); run(200); G.Arm.at = null; crane("car_crane", -60, -13.5, Math.PI / 2, 5, "#f2b705"); run(300); return G.Arm.busy(HC) ? "busy" : "folded" })()', 'cam(Math.PI / 2 + 2.3, -.18, .45)', 'wait:12000'] },
    { name: 'fire-ladder', note: 4, title: 'The fire engine: 🪜 raises the turntable ladder towards the crosshair, 💦 held shoots a jet from the monitor at its top over the arc it flies and puts out the burning tree', steps: [
      '(()=>{ const t = tree().split(",").map(Number); crane("car_fire", t[0] - 40, t[1], Math.PI / 2, 5, "#c8281e"); run(240); G.Arm.toggle(); aim(TT.x, Math.floor(G.Walk.w.T.at(TT.x, TT.z)) + 6, TT.z); run(500); G.Fire._wet = G.Fire.wet; G.Fire.wet = () => 0; G.Walk.keys.spray = true; run(90); return 1 })()',
      'cam(Math.PI / 2 + 2.2, -.2, .55)', LOAD, '(()=>{ G.Walk.keys.spray = true; return 1 })()', 'wait:9000'] },
    { name: 'fire-crew', note: 5, title: 'A fire brigade called to a burning tree raises its ladder towards the fire and the crew sprays it from the top while they work', steps: [
      '(()=>{ G.Fire.wet = G.Fire._wet; G.Walk.keys.spray = false; G.Arm.toggle(); run(60); G.Drive.exit(true); G.Drive.end(); G.Town.cars.length = 0; G.Fire.list.length = 0; tree(3); run(120); brigade(); run(420); return EC.arm ? EC.arm.ph.toFixed(2) : "none" })()',
      '(()=>{ G.Law.hold = 1; return look(EC.x + 16, EC.y + 6, EC.z, 44, -2.4, 40) })()', LOAD, 'wait:9000'] },
  ],
};
