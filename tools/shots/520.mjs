// v516: what the seed says of far cells comes from a worker (Facts, src/game/32_land.js): the ports and their voyages, the chairlifts.
// The sea (seed 11, the port of Jodhsar): the port's own ship lying at its pier, found by a worker; a tap on it names its port (the port
// of a home voyage was lost: the tap threw), and the 🛳️ button on the pier beside it (the port has a tug and a paddle steamer of its own:
// the pictures take the one that carries passengers). The mountains (seed 20261129, the world of
// tools/lift.test.mjs): the chairs of the nearest lift going round, the lift found by a worker (the page's own answer is thrown away first).
// The ship is put at the berth by moving the clock of the ships once (Ships.clock: 230 s of its 260 s at the pier are left), before its
// body is made; a voyage is in Ships.list a moment after its cell is answered, so the steps wait for it (until:). The camera is set
// from the ship itself in the frame of its port (Port.uv: u across the pier, v out to sea), since the generator moves the ports.
import { game, TOWN, LOAD } from './lib.mjs';
const LIB = `{ const st = document.createElement('style'); st.textContent = '#tools{display:none!important}'; document.head.appendChild(st); }
window.PT = n => G.Port.around(G.Walk.w.T, 0, 0, 7).find(p => p.name === n);
window.run = secs => { const W = G.Walk; for (let i = 0; i < 60 * secs; i++) W.update(1 / 60); return 1; };
window.aim = (P, cu, cv, h, tu, tv, th) => { const W = G.Walk, p = W.p; if (W.tp) W.act('tp'); const [x, z] = G.Port.xz(P, cu, cv), [tx, tz] = G.Port.xz(P, tu, tv); p.fly = true; p.x = x; p.z = z; p.y = h; p.vy = 0; p.yaw = Math.atan2(tx - x, tz - z); p.pitch = -Math.atan2(h - (th || 60), Math.hypot(tx - x, tz - z)); W.night = false; run(.2); return 1; };
window.HV = name => G.Ships.list.filter(V => V.kind === 'home' && V.ends[0].P.name === name && G.SHIP.K[V.q.i] && V.legs.some(g => g.k === 'dock')).sort((a, b) => b.q.pax - a.q.pax)[0];   /* the ship of the port people may board (a cruise round the bay), if it has one */
window.home = (name, left) => { const S = G.Ships, V = HV(name); if (!V) return 0; let t = 0; for (const g of V.legs) { if (g.k === 'dock') { const want = t + g.T - left, off = ((want - G.Wx.clock() - V.ph) % V.T + V.T) % V.T; S.clock = () => G.Wx.clock() + off; return V.id; } t += g.T; } return 0; };
window.ship = name => { const V = HV(name); run(.1); return V && G.Town.cars.find(c => c.kind === 'ship' && c.G === V); };
window.camP = (name, du, dv, h, up) => { const W = G.Walk, p = W.p, P = PT(name), c = ship(name); if (!c) return 0; if (W.tp) W.act('tp'); const [u, v] = G.Port.uv(P, c.x, c.z), [x, z] = G.Port.xz(P, u + Math.sign(u) * du, v + dv); p.fly = true; p.x = x; p.z = z; p.y = 60 + h; p.vy = 0; p.yaw = Math.atan2(c.x - x, c.z - z); p.pitch = -Math.atan2(h - (up || 8), Math.hypot(c.x - x, c.z - z)); W.night = false; W.syncButtons(); run(.2); return 1; };
window.KEEP = () => { document.querySelectorAll('.toast-keep').forEach(e => e.remove()); const t = document.querySelector('#toast'); if (t && !t.classList.contains('hidden')) { const c = t.cloneNode(true); c.id = ''; c.classList.add('toast-keep'); t.parentNode.appendChild(c); } return 1; };
window.onPier = name => { const W = G.Walk, p = W.p, P = PT(name), c = ship(name); if (!c) return 0; const [u, v] = G.Port.uv(P, c.x, c.z), [x, z] = G.Port.xz(P, Math.sign(u) * 10, Math.min(P.PL - 14, v)); if (p.fly) W.act('fly'); Object.assign(p, { x, z, y: P.y + 1, vy: 0 }); run(1.5); if (!W.tp) W.act('tp'); W.tpZ = 2.2; p.yaw = Math.atan2(c.x - x, c.z - z) + .7; p.pitch = -.16; run(.5); return !!G.Ships.near; }; 1`.replace(/\n/g, ' ');
const Q = `(()=>{ G.Quality.lock = 7; G.Wx.mode = 1; G.Wx.dirty = true; return 1 })()`;   // fair weather
const PORT = 'Jodhsar';
// the nearest lift: the camera below its bottom station, looking up the line. The generator's own list finds it; then the page forgets it
// (its cache and the facts), so the chairs in the picture are those of the lift a worker found
const LIFT = `(()=>{ const W = G.Walk, p = W.p, T = W.w.T, r = G.Lift.near(p.x, p.z, 4000).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0]; if (!r) return 0; window.LR = { key: r.key, gx: r.gx, gz: r.gz };
  T.skc = null; G.Facts.got = new Map(); if (W.tp) W.act('tp'); p.fly = true; p.x = r.x - r.dx * 34 + r.dz * 22; p.z = r.z - r.dz * 34 - r.dx * 22; p.y = r.y0 + 16; p.vy = 0; const tx = r.x + r.dx * 70, tz = r.z + r.dz * 70, ty = r.y0 + (r.y1 - r.y0) * 70 / r.D + 10;
  p.yaw = Math.atan2(tx - p.x, tz - p.z); p.pitch = Math.atan2(ty - p.y, Math.hypot(tx - p.x, tz - p.z)); W.night = false; W.syncButtons(); return 1 })()`.replace(/\n/g, ' ');
export default { scenes: [
  { id: 'sea', start: [...game({ ...TOWN, site: ['town'] }, 11, true), LIB, Q, 'wait:8000'], shots: [
    { name: 'port-own-ship', note: 1, title: `The port of ${PORT}, far from home: its own ship at the pier. What sails from a port is worked out by a worker now, and the ship is there a moment after the answer`, steps: [`aim(PT("${PORT}"), 200, PT("${PORT}").PL + 100, 150, 0, PT("${PORT}").PL * .6, 60)`, `until:home("${PORT}", 230)`, `until:!!ship("${PORT}")`, `camP("${PORT}", 150, 190, 85)`, LOAD, 'wait:12000', LOAD, 'wait:6000'] },
    { name: 'port-tap', note: 2, title: 'A tap on the ship of a port names its port again (the tap used to throw, and nobody could board a cruise round the bay)', steps: [`camP("${PORT}", 95, 70, 38)`, LOAD, 'wait:10000', `(()=>{ const c = ship("${PORT}"); G.Ships.tap(c); return KEEP() })()`, 'wait:300'] },
    { name: 'port-board', note: 2, title: 'On the pier beside it: 🛳️ Board is offered again', steps: ['(()=>{ document.querySelectorAll(".toast-keep").forEach(e => e.remove()); return 1 })()', `until:onPier("${PORT}")`, LOAD, 'wait:12000'] },
  ] },
  { id: 'lift', start: [...game({ type: 'north', site: ['mount'], biome: 'snow' }, 20261129), 'G.Quality.lock = 7; G.Wx.mode = 1; G.Wx.dirty = true; 1'], shots: [
    { name: 'lift-chairs', note: 3, title: 'The chairs of a lift going round: the lifts of the slopes around are found by a worker, and a new game no longer begins with a second of looking for them', steps: [LIFT, 'until:G.Facts.has("lift", LR.gx, LR.gz) && G.Town.cars.some(c => c.kind === "lift" && c.lk === LR.key)', LOAD, 'wait:15000', LOAD, 'wait:6000'] },
  ] },
] };
