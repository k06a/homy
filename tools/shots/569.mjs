// Build 569: a way lets the ships through (src/game/38_seaway.js, src/game/35_span.js Span.basc, src/game/79_bascule.js). A road over a
// sea lane as a bascule bridge (seed 149): level with the traffic on it, then open for the ship of the lane, the cars waiting at the
// gates. A railway span that opens between the trains (seed 716), and a railway held high over the masts (seed 145). The spans are
// found on the page when the pictures are taken (Seaway.spans, Seaway.state): the worlds move on with the generator. The clock of the
// world is run forward to the moment asked for (the span is a function of the clock), never set aside.
import { game, TOWN, LOAD } from './lib.mjs';
const LIB = `{ const st = document.createElement('style'); st.textContent = '#tools{display:none!important}'; document.head.appendChild(st); }
window.eye = (x, z, y, tx, tz, ty) => { const W = G.Walk, p = W.p; if (W.tp) W.act('tp'); p.fly = true; W.night = false; window.EYE = [x, z, y]; p.x = x; p.z = z; p.y = y; p.vy = 0; p.yaw = Math.atan2(tx - x, tz - z); p.pitch = -Math.atan2(y - ty, Math.hypot(tx - x, tz - z)); return 1; };
window.hold = (secs, dt) => { const W = G.Walk, p = W.p, n = Math.ceil(secs / (dt || 1 / 60)); for (let i = 0; i < n; i++) { W.update(dt || 1 / 60); p.x = EYE[0]; p.z = EYE[1]; p.y = EYE[2]; p.vy = 0; } return 1; };
/* every voyage round the home with the ways over its lanes (the generator's own answer) */
window.ways = () => { const W = G.Walk, T = W.w.T, S = G.Seaway, out = [], seen = new Set(); if (!window.H0) window.H0 = [Math.floor(W.p.x / 1600), Math.floor(W.p.z / 1600)];
  for (const P of G.Port.around(T, H0[0], H0[1], 4)) for (const V of G.Ships.all(T, P)) { S.sails(T, V); for (const t of S.tiles(V)) for (const r of G.Roads.list(T, ...t, 1).concat(G.Rail.list(T, ...t, 1))) { if (seen.has(r) || !r.hy) continue; seen.add(r); for (const X of S.state(T, r)) out.push(X); } } return out; };
/* the crossing asked for: st 'open' | 'high', rail true | false; the camera goes beside it */
window.pick = (st, rail) => { const X = window.X = ways().find(q => q.st === st && !!q.r.rail === rail && q.G.some(g => g.sail)); if (!X) return 'no ' + st + ' crossing of a ' + (rail ? 'railway' : 'road') + ' among ' + ways().map(q => (q.r.rail ? 'rail ' : 'road ') + q.st).join(', ');
  const r = X.r, i = Math.round(X.c), dx = r.px[i + 1] - r.px[i - 1], dz = r.pz[i + 1] - r.pz[i - 1], l = Math.hypot(dx, dz); window.AX = [dx / l, dz / l]; window.DY = r.hy[i]; eye(X.x, X.z, DY + 200, X.x + dx, X.z + dz, DY); hold(2); return st + ' at ' + Math.round(X.x) + ', ' + Math.round(X.z) + ', deck ' + (DY - X.wl).toFixed(0) + ' cells over the water, ships ' + X.G.map(g => g.q.id).join(); };
/* from beside the way: along (cells along the way from the middle), side (off it), up (over the deck) */
window.look = (along, side, up) => { const [ax, az] = AX; eye(X.x + ax * along - az * side, X.z + az * along + ax * side, DY + up, X.x, X.z, DY + 6); hold(1); return 1; };
/* run the world to the moment the leaves are at a (0 level with no opening near, 1 open with the hull at the span): in longer frames to a little before it, then frame by frame so that everybody stops and starts as they do */
window.at = a => { const S = G.Seaway, c0 = S.clock(); let d = -1; for (let t = 0; t < 4000; t++) { const o = S.open(X, c0 + t), n = S.open(X, c0 + t + 14); if (a ? o.a === 1 && n.a === 1 : !o.on && !S.open(X, c0 + t + 40).on && t > 30) { d = t + (a ? 7 : 0); break; } } if (d < 0) return 'the span never comes to ' + a;
  const fine = a ? 45 : 25; if (d > fine) hold(d - fine, 1 / 20); hold(Math.min(d, fine)); const o = S.open(X, S.clock()); return 'after ' + d + ' s: leaves ' + o.a.toFixed(2) + ', gates ' + o.k.toFixed(2); };
window.seen = () => { const c = G.Town.cars, near = q => Math.hypot(q.x - X.x, q.z - X.z) < 700; return c.filter(q => q.kind === 'ship' && near(q)).length + ' ships, ' + c.filter(q => q.kind !== 'ship' && near(q)).length + ' vehicles near the span'; }; 1`.replace(/\n/g, ' ');
const Q = `(()=>{ G.Quality.lock = 7; G.Fp.on = false; G.Wx.mode = 1; G.Wx.dirty = true; G.Walk.dayT = 300; return 1 })()`;   // fair weather by day, and no body of the player in a picture taken from the air
const land = ['until:(()=>{ hold(.5); return G.Walk.w._idle })()', LOAD, 'wait:10000'];
const world = seed => [...game({ ...TOWN, site: ['town'] }, seed, true), LIB, Q, 'wait:8000'];
export default { scenes: [
  { id: 'road', start: [...world(149), 'pick("open", false)', ...land], shots: [
    { name: 'bascule-level', note: 1, title: 'A road over a sea lane as a bascule bridge: between two ships its leaves lie level and the traffic drives over, no pier stands in the lane', steps: ['at(0)', 'look(-260, 230, 110)', ...land, 'look(-260, 230, 110)', 'seen()', 'wait:1500'] },
    { name: 'bascule-open', note: 2, title: 'The same bridge open for the ship of the lane: the lights and the gates first, the leaves up behind the closed gates, the cars waiting before them', steps: ['at(1)', 'look(-260, 230, 110)', ...land, 'look(-260, 230, 110)', 'seen()', 'wait:1500'] },
    { name: 'bascule-gates', note: 5, title: 'At the gates of the open bridge: everything that drives stops before the same closed strip, as before a level crossing', steps: ['look(-330, 30, 40)', ...land, 'look(-330, 30, 40)', 'seen()', 'wait:1500'] },
  ] },
  { id: 'rails', start: [...world(716), 'pick("open", true)', ...land], shots: [
    { name: 'railway-span-open', note: 3, title: 'A railway over a sea lane beside its station cannot climb, so its span opens: the ship passes between two trains, its timetable fitted to the timetable of the line', steps: ['at(1)', 'look(-300, 110, 70)', ...land, 'at(1)', 'look(-300, 110, 70)', 'seen()', 'wait:1500'] },
  ] },
  { id: 'high', start: [...world(359), 'pick("high", false)', ...land], shots: [
    { name: 'road-high', note: 1, title: 'A road free to climb crosses the lane on a high bridge: its deck over the masts of the tallest ship of the lane, no pier in the lane', steps: ['look(-220, 200, 30)', ...land, 'look(-220, 200, 30)', 'wait:1500'] },
  ] },
  { id: 'viaduct', start: [...world(145), 'pick("high", true)', ...land], shots: [
    { name: 'railway-high', note: 3, title: 'Where the line is free to climb, the railway crosses the lane on a high bridge: its deck over the masts of the tallest ship of the lane, no pier in the lane', steps: ['look(-220, 200, 30)', ...land, 'look(-220, 200, 30)', 'wait:1500'] },
  ] },
] };
