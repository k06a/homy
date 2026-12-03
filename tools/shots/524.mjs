// Build 524: no ship under a bridge (src/game/38_port.js Port.open / Port.find, src/game/77_ship.js Ships.sound, src/game/77_hull.js
// Hull.free). The world of the find by its code, as it was made (world version 89): the pier of Santa Branca and the road bridge that
// leaves the shore beside it, seen from the air and from the roadway where the bow of the trawler lay: the berth is empty now, a voyage
// with a bridge over its water is not sailed. The same world as the generator makes it now (the code patched to the current version on
// the page: Seed.patch): the pier stands along the shore, clear of the bridge. And a city of seed 70 whose pier moved out from under the
// road by the shore, with its own ship at the berth. The ports are found on the page when the pictures are taken (by name in the world
// of the find, by what is built round them in seed 70): the worlds move on with the generator.
import { byCode, game, TOWN, LOAD } from './lib.mjs';
const CODE = '01ef797c292000461c0800101289410403000000000000000000000092249b0180';
const LIB = `{ const st = document.createElement('style'); st.textContent = '#tools{display:none!important}'; document.head.appendChild(st); }
window.run = secs => { const W = G.Walk; for (let i = 0; i < 60 * secs; i++) W.update(1 / 60); return 1; };
window.ports = () => { const W = G.Walk, T = W.w.T; if (!window.H0) window.H0 = [Math.floor(W.p.x / 1600), Math.floor(W.p.z / 1600)]; return G.Port.around(T, H0[0], H0[1], 8); };
/* the decks over the water round a port (in the frame of its pier: u across, v out to sea), and the middle of them */
window.decks = (P, U, V) => { const T = G.Walk.w.T, L = []; for (let v = -40; v <= P.PL + V; v += 12) for (let u = -U; u <= U; u += 12) { const [x, z] = G.Port.xz(P, u, v), h = T.at(x, z); if (T.dk && h < 60) L.push([x, z, T.dk[0].y, u, v]); } return L; };
window.mid = L => { let x = 0, z = 0, y = 0; for (const q of L) { x += q[0]; z += q[1]; y += q[2]; } return [x / L.length, z / L.length, y / L.length]; };
window.eye = (x, z, y, tx, tz, ty) => { const W = G.Walk, p = W.p; if (W.tp) W.act('tp'); p.fly = true; W.night = false; window.EYE = [x, z, y]; p.x = x; p.z = z; p.y = y; p.vy = 0; p.yaw = Math.atan2(tx - x, tz - z); p.pitch = -Math.atan2(y - ty, Math.hypot(tx - x, tz - z)); return 1; };
window.hold = secs => { const W = G.Walk, p = W.p; for (let i = 0; i < 60 * secs; i++) { W.update(1 / 60); p.x = EYE[0]; p.z = EYE[1]; p.y = EYE[2]; p.vy = 0; } return 1; };
window.goPort = name => { const P = window.PT = ports().find(q => q.name === name); if (!P) return 'no port ' + name + ' among ' + ports().map(q => q.name).join(', '); const [x, z] = G.Port.xz(P, 0, P.PL / 2); eye(x, z, 200, x + P.nx, z + P.nz, 60); hold(2); return P.name + ' at ' + P.x + ', ' + P.z; };
/* from the air beyond the end of the pier, looking back at the shore: the pier, both berths and what is built beside them */
window.air = (out, side, up) => { const P = PT, D = decks(P, 900, 300), m = D.length ? mid(D) : null, sd = m && G.Port.uv(P, m[0], m[1])[0] < 0 ? -1 : 1, [x, z] = G.Port.xz(P, sd * side, P.PL + out), [tx, tz] = G.Port.xz(P, sd * side * .5, P.PL * .45); eye(x, z, 60 + up, tx, tz, 62); hold(1); return D.length + ' deck points over the water by the pier'; };
/* over the roadway of the bridge by the old berth (the left one: the home ship's), looking along the road out to sea */
window.road = () => { const P = PT, T = G.Walk.w.T; let b = null; for (const q of decks(P, 140, 0)) if (q[4] > 120 && q[4] < P.PL - 60 && (!b || Math.abs(q[4] - (P.PL - 116)) < Math.abs(b[4] - (P.PL - 116)))) b = q; if (!b) return 'no deck over the berths';
  T.at(b[0], b[1]); const e = T.dk[0], r = e.r, dx = r.px[e.i + 1] - r.px[e.i], dz = r.pz[e.i + 1] - r.pz[e.i], l = Math.hypot(dx, dz), s = (dx * P.nx + dz * P.nz) < 0 ? -1 : 1, ax = dx / l * s, az = dz / l * s, cx = b[0] + e.l * az * s, cz = b[1] - e.l * ax * s;   /* (cx, cz): on the middle line of the road */
  eye(cx - ax * 210, cz - az * 210, e.y + 44, cx + ax * 30, cz + az * 30, e.y); hold(1);   /* (well over the traffic: a body standing in the lane stops the cars) */ return 'on the road of class ' + r.cls + ' ' + (e.y - 60).toFixed(1) + ' cells over the water'; };
/* seed 70: the port with a home voyage that has the most built over the water round it (its pier had to keep clear of that) */
window.byBridge = () => { const T = G.Walk.w.T; let b = null; for (const P of ports()) { const V = G.Port.loop(T, P), H = V && G.Ships.home(T, P, -1, P.home, V); if (!H) continue; const n = decks(P, 400, 150).length; if (n && (!b || n > b.n)) b = { P, n, H }; } if (!b) return 'no port with a ship by a bridge';
  window.PT = b.P; window.LV = b.H; const [x, z] = G.Port.xz(b.P, 0, b.P.PL / 2); eye(x, z, 200, x + b.P.nx, z + b.P.nz, 60); hold(2); return b.P.name + ' (' + b.H.q.id + ', ' + b.H.q.L + ' m), deck points ' + b.n; };
/* the home ship at its berth: the clock of the ships is put to the middle of its stay */
window.dock = () => { const S = G.Ships, V = LV, want = V.legs[0].T * .5, off = ((want - G.Wx.clock() - V.ph) % V.T + V.T) % V.T; S.clock = () => G.Wx.clock() + off; return 'dock ' + Math.round(V.legs[0].T) + ' s'; };
window.baked = () => { run(.1); return !!G.Ships.it(LV.q.id, LV.q.n); };   /* the model of the ship bakes in a worker: wait between the steps */
window.ship = (d, up) => { const P = PT, B = LV.legs[0].b, D = decks(P, 400, 150), m = mid(D), ax = B.x - m[0], az = B.z - m[1], l = Math.hypot(ax, az); let c = G.Town.cars.find(q => q.kind === 'ship' && q.G === LV) || null; if (c) G.Ships.step(c, 0);
  const sx = P.nx * .8 + ax / l * .6, sz = P.nz * .8 + az / l * .6, sl = Math.hypot(sx, sz); eye(B.x + sx / sl * d, B.z + sz / sl * d, 60 + up, (B.x + m[0]) / 2, (B.z + m[1]) / 2, 64); hold(2); c = G.Town.cars.find(q => q.kind === 'ship' && q.G === LV) || null;
  return c ? 'ship at ' + Math.round(c.x) + ', ' + Math.round(c.z) + ', the nearest deck ' + Math.round(Math.min(...D.map(q => Math.hypot(q[0] - c.x, q[1] - c.z)))) + ' cells from it' : 'no ship'; }; 1`.replace(/\n/g, ' ');
const Q = `(()=>{ G.Quality.lock = 7; G.Fp.on = false; G.Wx.mode = 1; G.Wx.dirty = true; G.Walk.dayT = 300; return 1 })()`;   // fair weather by day, and no body of the player in a picture taken from the air
// the land round a far place: with the game running first (its columns come from the workers between the frames), then all of it
const land = ['until:(()=>{ hold(.5); return G.Walk.w._idle })()', LOAD, 'wait:10000'];
// the same world at the current world version: the code is patched on the page
const now = code => byCode(code, true).map(s => s.startsWith('G.UIStart.typed(') ? `G.UIStart.typed(G.Seed.patch(${JSON.stringify(code)}, { gw: G.GENV.gw })); 1` : s);
export default { scenes: [
  { id: 'was', start: [...byCode(CODE, true), LIB, Q, 'wait:8000', 'goPort("Santa Branca")', ...land], shots: [
    { name: 'bridge-berth-empty', note: 1, title: 'The world of the find as it was made (world version 89): the road bridge leaves the shore beside the pier of Santa Branca and runs over its left berth. The trawler that lay there across the roadway has no voyage any more: a voyage with a bridge over its water is not sailed', steps: ['air(300, 150, 150)', ...land, 'air(300, 150, 150)', 'wait:1500'] },
    { name: 'bridge-road-clear', note: 1, title: 'The same bridge along its roadway, where the bow of the ship lay across the lane: the road is clear, the old pier runs beside it', steps: ['road()', ...land, 'road()', 'wait:1500'] },
  ] },
  { id: 'now', start: [...now(CODE), LIB, Q, 'wait:8000', 'goPort("Santa Branca")', ...land], shots: [
    { name: 'port-beside-bridge', note: 2, title: 'The same seed as the generator makes it now (world version 92): the port of Santa Branca stands along the shore, where nothing is built over its pier and its berths; the bridge crosses the strait beside it', steps: ['air(420, 260, 190)', ...land, 'air(420, 260, 190)', 'wait:1500'] },
  ] },
  { id: 'city', start: [...game({ ...TOWN, site: ['town'] }, 70, true), LIB, Q, 'wait:8000', 'byBridge()', ...land], shots: [
    { name: 'ship-clear-of-bridge', note: 2, title: 'A port by a bridge in another world (seed 70): its own ship at the berth, the whole voyage checked with its hull, nothing built over the water it lies on', steps: ['dock()', 'until:baked()', 'dock()', 'ship(560, 250)', ...land, 'dock()', 'ship(560, 250)', 'wait:1500'] },
  ] },
] };
