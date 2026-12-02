// v410: big ships and sea ports (build/items/72_ships.mjs, src/game/38_port.js, src/game/77_ship.js): the 20 kinds side by side at sea, a
// ferry at the pier of Havdal (seed 11: the ferry line Havdal ↔ Jodhsar), the 🛳️ button on the pier, the deck of the ferry under way.
// The ships of a line are put at the berth by moving their clock (Ships.clock), the fleet is a row of ships lying still (a voyage of one
// 'dock' leg), far from the lane of the line so the ferries do not sail through the picture.
import { game, TOWN, LOAD } from './lib.mjs';
const LIB = `{ const st = document.createElement('style'); st.textContent = '#tools{display:none!important}'; document.head.appendChild(st); }
window.PT = n => G.Port.around(G.Walk.w.T, 0, 0, 7).find(p => p.name === n);
window.run = secs => { const W = G.Walk; for (let i = 0; i < 60 * secs; i++) W.update(1 / 60); return 1; };
window.aim = (P, cu, cv, h, tu, tv, th) => { const W = G.Walk, p = W.p; if (W.tp) W.act('tp'); const [x, z] = G.Port.xz(P, cu, cv), [tx, tz] = G.Port.xz(P, tu, tv); p.fly = true; p.x = x; p.z = z; p.y = h; p.vy = 0; p.yaw = Math.atan2(tx - x, tz - z); p.pitch = -Math.atan2(h - (th || 60), Math.hypot(tx - x, tz - z)); W.night = false; run(.2); return 1; };
window.berth = (name, left) => { const S = G.Ships, P = PT(name); for (const V of S.list) { if (V.kind !== 'line') continue; let t = 0; for (let j = 0; j < V.legs.length; j++) { const g = V.legs[j]; if (g.k === 'dock' && Math.hypot(g.b.x - P.x, g.b.z - P.z) < P.PL + 200) { const want = t + g.T - left, off = ((want - G.Wx.clock() - V.ph) % V.T + V.T) % V.T; S.clock = () => G.Wx.clock() + off; return V.q.i; } t += g.T; } } return 'no line'; };
window.docked = name => { const P = PT(name); run(.1); return G.Town.cars.some(c => c.kind === 'ship' && c.G.kind === 'line' && Math.hypot(c.x - P.x, c.z - P.z) < P.PL + 300); };
window.FL = new Map(); window.clrF = () => { for (const c of FL.values()) { const i = G.Town.cars.indexOf(c); if (i >= 0) G.Town.cars.splice(i, 1); } FL.clear(); return 1; };
window.fleet = (P, ids, uc, vc, gap) => { const S = G.Ships, yaw = Math.atan2(P.ux, P.uz); let W0 = 0; for (const id of ids) W0 += G.SHIP.look(id, 0).B * 5 + gap; let v = vc - W0 / 2;
  for (const id of ids) { const q = G.SHIP.look(id, 0), w = q.B * 5; v += w / 2; if (!FL.has(id)) { const m = S.m.get(id + '~0'); if (m && m.model) { const [x, z] = G.Port.xz(P, uc, v), b = { x, z, yaw, P: null }, Gv = { id: 'show:' + id, kind: 'home', q, legs: [{ k: 'dock', T: 1e9, b }], T: 1e9, n: 1, ends: [b], ph: 0 }, c = S.make(Gv, 0, [x, z, yaw, 0, 0, 0]); if (c) FL.set(id, c); } } v += w / 2 + gap; }
  for (const id of ids) if (!FL.has(id) && !S.m.has(id + '~0')) S.it(id, 0);
  return ids.every(id => FL.has(id)); };
window.BIG = ['tanker', 'container', 'bulk', 'lng', 'cruise', 'carrier', 'ferry', 'icebreaker', 'research', 'destroyer'];
window.SMALL = ['tug', 'trawler', 'catferry', 'river', 'paddle', 'tallship', 'superyacht', 'yacht', 'hover', 'barge'];
window.onPier = name => { const W = G.Walk, p = W.p, P = PT(name); const [x, z] = G.Port.xz(P, 14, P.PL - 60); if (p.fly) W.act('fly'); Object.assign(p, { x, z, y: P.y, vy: 0, pitch: -.1 }); run(1); if (!W.tp) W.act('tp'); W.tpZ = 2.2; p.yaw = Math.atan2(P.ux, P.uz) - .75; p.pitch = -.18; run(.5); return !!G.Ships.near; };
window.deck = () => { const W = G.Walk, p = W.p, c = G.Ships.trip && G.Ships.trip.c; if (!c) return 'not aboard'; W.tpZ = 3; p.yaw = c.yaw + 2.6; p.pitch = -.22; run(.2); return Math.round(c.v); }; 1`.replace(/\n/g, ' ');
const Q = `(()=>{ G.Quality.lock = 7; G.Wx.mode = 1; G.Wx.dirty = true; return 1 })()`;   // fair weather
const VC = 'PT("Havdal").PL + 1800';
export default { scenes: [{ id: 'sea',
  start: [...game({ ...TOWN, site: ['town'] }, 11, true), LIB, Q, 'wait:8000'],
  shots: [
    { name: 'ships-big', note: 1, title: 'The big ones side by side: a tanker, a container ship, a bulk carrier, a gas carrier with its domes, a cruise liner, a car carrier, a ferry, an icebreaker, a research vessel and a destroyer', steps: [`aim(PT("Havdal"), -1750, ${VC} - 1350, 700, -1380, ${VC} + 50)`, `until:fleet(PT("Havdal"), BIG, -1400, ${VC}, 50)`, 'run(.2)', LOAD, 'wait:15000'] },
    { name: 'ships-small', note: 1, title: 'And the smaller ones: a tug, a trawler, a fast catamaran, a river cruiser, a paddle steamer, a tall ship, a superyacht, a yacht, a hovercraft and a barge', steps: ['clrF()', `aim(PT("Havdal"), -1660, ${VC} - 600, 300, -1380, ${VC} + 20)`, `until:fleet(PT("Havdal"), SMALL, -1400, ${VC}, 30)`, 'run(.2)', LOAD, 'wait:15000'] },
    { name: 'ships-port', note: 2, title: 'The port of Havdal: the pier out to deep water, the ferry of the line to Jodhsar at its berth and the port’s own ship at the other side', steps: ['clrF()', 'berth("Havdal", 200)', 'aim(PT("Havdal"), 380, PT("Havdal").PL + 200, 110, 60, PT("Havdal").PL * .5, -50)', 'until:docked("Havdal")', LOAD, 'wait:15000'] },
    { name: 'ships-board', note: 6, title: 'On the pier by the ferry: 🛳️ Board leads you up the gangway', steps: ['berth("Havdal", 45)', 'until:docked("Havdal")', 'onPier("Havdal")', LOAD, 'wait:12000'] },
    { name: 'ships-deck', note: 5, title: 'On the deck of the ferry under way to Jodhsar: the ship carries you along as it rides the waves', steps: ['G.Walk.act("sail"); 1', 'run(12)', 'run(125)', 'deck()', LOAD, 'wait:12000'] },
  ],
}] };
