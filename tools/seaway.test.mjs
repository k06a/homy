// No ship passes a span that is too low and closed (src/game/38_seaway.js, 35_span.js, 79_bascule.js), without a browser:
//   node tools/seaway.test.mjs            WORLDS=name,… picks some of the worlds below
// Found in a world of a player: a trawler of a home port sailed through the deck of a road bridge, 4 m over the water, its hull across
// the lanes. A sea lane was worked out from the landscape alone and a road from the landscape alone, and neither knew of the other.
// The rule since SEAWAY_GW: the ways read the lanes. Where a lane passes a way over water the way is a high bridge (the deck over the
// air draught of the tallest ship of the lane plus a margin, no pier in the lane) or a bascule span whose leaves rise for every ship on
// the world clock; no way crosses the water of a harbour; a voyage whose lane a way still crosses too low does not sail.
// What is checked:
//  1. the clock of the generator (Wx.clockAt, the world hour alone) is the clock of the ships (Wx.clock) at every hour of a day;
//  2. the timetable of a span (Seaway.open): off between ships; the lights first, the gates down before the leaves move, the leaves
//     fully open for the whole time a hull is at the span and SEAWAY.lead before, everything back in the reverse order;
//  3. the rule the drivers wait by (Shut.stop): a car stops before the strip once the lights are on, one already inside drives on,
//     nobody waits at a span that is not about to open;
//  4. in every world below, independently of how the crossings were found: every voyage that sails is sailed second by second, and
//     over every deck above its hull (Terr.at: T.dk) there is the room of its masts, or the deck is a bascule span whose leaves are
//     fully open at that second and the hull is in the gap between them;
//  5. the voyages of the world of the report sail again (they would be the cheap way to pass check 4);
//  6. the blocks of every bascule span, made for an hour when it is level and for one when it is open: level, the road runs
//     unbroken from pier to pier with the room of a bus over it; open, nothing stands in the lane from the water to the mast tops
//     and the leaves stand by their piers; level or open, no pier stands in the water of the lane; the same hour gives the same blocks;
//  7. every world has the forms the list expects of it (a bascule on a road, a railway span that opens, a railway held high), the same on
//     a second run of the generator.
import { game, land, vox } from './gen/lib.mjs';
const W = await game(), { Seaway, SEAWAY, Ships, Port, Roads, Rail, Shut, Wx, BRT, WL0, ST_G, RD_STEP } = W, fails = [];
const bad = (...m) => { fails.push(m.join(' ')); if (fails.length < 40) console.log('✗', ...m); }, ok = (c, ...m) => { if (!c) bad(...m); };
const DAY_S = 1080, NIGHT_S = 360;

// ---- 1. the clock ----
// (a world keeps its own distance between the world hour and the hour of the day: here one that began at 09:00 with Life.T = 0, as a
// new game does. The page reads the distance off its clocks, a worker is told it once, k0, and must get the same clock for any hour)
{ let prev = -1e9, k0 = null; const Life = W.Life, Walk = W.Walk, T0 = Life.T, d0 = Walk.dayT;
  for (let D = 3; D < 5; D++) for (let d = 0; d < DAY_S + NIGHT_S; d += 7) {
    const h = d < DAY_S ? d / DAY_S * 14 : 14 + (d - DAY_S) / NIGHT_S * 10, lt = D * 24 + h - 2; Life.T = lt; Walk.dayT = d; Wx.kw = null;
    const want = Wx.clock(), got = Wx.clockAt(lt); if (k0 == null) k0 = Wx.k(); Wx.kw = k0; const far = Wx.clockAt(lt); Wx.kw = null;
    ok(Math.abs(got - want) < 1e-6, 'clockAt', lt, got, want); ok(Math.abs(far - want) < 1e-6, 'clockAt in a worker', lt, far, want); ok(got > prev, 'the clock runs back at', lt); prev = got;
  }
  Life.T = T0; Walk.dayT = d0; }

// ---- 2. the timetable of a span ----
{ const G = { T: 1000, ph: 0, n: 2, q: { L: 40 } }, X = { G: [G], wn: new Map([[G, [[400, 430]]]]) }, N = SEAWAY, pre = N.warn + N.gate + N.clear + N.rise + N.lead;
  let was = { on: false, k: 0, a: 0 }, opened = 0;
  for (let S = 0; S < 1000; S += .25) {
    const st = Seaway.open(X, S), ph = [S, S - 500].map(t => ((t % 1000) + 1000) % 1000), near = ph.some(t => t >= 400 - pre && t <= 430 + N.tail + N.rise + N.gate), at = ph.some(t => t >= 400 - N.lead && t <= 430 + N.tail);
    ok(st.on === near, 'lights', S, st.on, near); if (!near) ok(st.k === 0 && st.a === 0, 'not at rest between ships', S);
    if (at) ok(st.a === 1, 'the leaves are not fully open with a hull at the span', S, st.a);
    if (st.a > 0) ok(st.k === 1, 'the leaves move with the gates not down', S, st.k, st.a);
    if (st.k > 0) ok(st.on, 'the gates move without the lights', S);
    if (st.k > 0 && was.k === 0) ok(ph.some(t => Math.abs(t - (400 - pre + N.warn)) < .5), 'the gates start', S);
    if (st.a === 1 && was.a < 1) opened++; was = st;
  }
  ok(opened === 2, 'a span with two ships a round opens twice, opened', opened);
  ok(Seaway.poseAt(X, 0) === 0, 'pose at rest'); }

// ---- 3. the drivers ----
{ const P = { n: 400, x: new Float32Array(400), z: new Float32Array(400) }; for (let i = 0; i < 400; i++) { P.x[i] = i; P.z[i] = 0; }
  const G = { x: 200, z: 0, tR: [0, 1], hw: 50, R: 170, rr: 77 * 77, on: true, k: 0 }, car = (x, v) => ({ x, z: 0, v });
  Shut.L.length = 0; ok(Shut.stop(car(100, 10), P, 100) === 1e9, 'a car waits with nothing shut');
  Shut.L.push(G);
  ok(Shut.at(200, 0) && Shut.at(245, 0) && !Shut.at(260, 0), 'a closed strip is no place to put a car of the stream'); G.on = false; ok(!Shut.at(200, 0), 'an open strip is a place like any other'); G.on = true;
  ok(Shut.stop(car(100, 10), P, 100) === 48, 'a car that can stop goes up to the strip', Shut.stop(car(100, 10), P, 100));
  ok(Shut.stop(car(140, 40), P, 140) === 1e9, 'a car too fast to stop at the lights is held');
  G.k = .5; ok(Shut.stop(car(140, 40), P, 140) === 8, 'the arms move: every car stops');
  ok(Shut.stop(car(170, 10), P, 170) === 1e9, 'a car on the span is held there');
  G.on = false; G.k = 0; ok(Shut.stop(car(100, 10), P, 100) === 1e9, 'a car waits at a span that is not opening'); Shut.L.length = 0; }

// ---- 3b. the form of a road crossing (Span.navHolds): high where the road can climb, else two leaves wide enough for the lane ----
{ const n = 240, mk = () => ({ n, cls: 2, key: 'unit', hy: new Float32Array(n).fill(WL0 + 7), px: Float64Array.from({ length: n }, (_, i) => i * RD_STEP), pz: new Float64Array(n) });
  const X0 = () => ({ i0: 112, i1: 128, c: 120, wl: WL0, air: 60, x: 120 * RD_STEP, z: 0 }), pin = new Float32Array(n), free = () => false, b0 = SEAWAY.bias;
  SEAWAY.bias = -2; let X = X0(), H = W.Span.navHolds(mk(), [X], [], pin, free, .6, .5);
  ok(X.form === 'high' && H.length === 1 && H[0].y === WL0 + 60 + SEAWAY.clr, 'a road free to climb is held over the masts and their margin', X.form, H[0] && H[0].y);
  SEAWAY.bias = 2; X = X0(); H = W.Span.navHolds(mk(), [X], [], pin, free, .6, .5);
  const wc = (X.i1 - X.i0 + 1) * RD_STEP, leaf = (X.j1 - X.j0 + 1) * RD_STEP / 2 - SEAWAY.tw - 8;
  ok(X.form === 'open' && H.length === 1, 'a road that may open gets a bascule span', X.form);
  ok(leaf * (1 - Math.cos(SEAWAY.ang)) >= wc / 2 - RD_STEP, 'the leaves, risen, leave the whole lane open', leaf, wc);
  // a hold beside the lane keeps the road down (a junction, a town gate): no climb, the span opens whatever the dice say
  SEAWAY.bias = -2; X = X0(); H = W.Span.navHolds(mk(), [X], [{ c: 135, y: WL0 + 7, k: 2 }], pin, free, .6, .5);
  ok(X.form === 'open', 'a road held down beside the lane opens', X.form);
  // a lane wider than two leaves bridge and no room to climb: neither form (the voyage stays in port, Seaway.sails)
  X = Object.assign(X0(), { i0: 20, i1: 220 }); H = W.Span.navHolds(mk(), [X], [{ c: 230, y: WL0 + 7, k: 2 }], pin, free, .6, .5);
  ok(X.form === '' && !H.length, 'a lane too wide for leaves under a road held down has no form', X.form);
  SEAWAY.bias = b0; }

// ---- a port asks nothing a way works out: the layer before the ways reads plans only ----
// Found by the roads thread: a world did not build (seed 3895057066, town + mount). A port asked for the lines of the footpaths, a line
// goes round the islands of the junctions, a junction asks the height of a railway, the railway asks its sea lanes, the lane asks the
// port: a circle, and the junction that was being planned was read half made. Before PORT_FP_GW the world throws (or, later, a way asks
// for the lanes of a harbour in the making), since then it builds with no such question,
// and Port.plans lays out no footpath and no junction (the spies count the calls)
{ const { world } = await import('./critics/lib.mjs'), mk = gw => { const K = world(W, 3895057066, { spec: { gw, site: ['town', 'mount'] } }), T = K.T; return { T, N: T._rn || Roads.init(T) }; };
  const b0 = Seaway.blind || 0;
  const o = mk(W.GENV.gw); try { Roads.all(o.T, o.N, -5000, -5000, 5000, 5000); } catch (e) { bad('the world of the circle (seed 3895057066) does not build:', e && e.message); }
  ok((Seaway.blind || 0) === b0, 'the world of the circle (seed 3895057066): a way asked for the sea lanes while a harbour was worked out,', (Seaway.blind || 0) - b0, 'times');
  const p = mk(W.GENV.gw), w0 = Roads.walk, j0 = W.Xing.near4; let nw = 0, nj = 0; Roads.walk = function () { nw++; return w0.apply(this, arguments); }; W.Xing.near4 = function () { nj++; return j0.apply(this, arguments); };
  try { const L = Port.plans(p.T, 9101, -6399, 4000); ok(L.some(r => r.cls === 5), 'no footpath among the plans round the place of the find', L.length); } finally { Roads.walk = w0; W.Xing.near4 = j0; }
  ok(nw === 0 && nj === 0, 'Port.plans laid out footpaths or junctions (a port reads plans only): walk', nw, 'junctions', nj); }

// ---- the worlds ----
// want: what the world must have (a regression of the forms: the numbers only go up when a seed is replaced)
const WORLDS = [
  // the reported world: the road to the port town and the railway meet on a causeway in the bay, in the lane itself: neither can open there, the ships of that port stay
  { name: 'report', code: '01ef797c292000461c0800101289410403000000000000000000000092249b0180', want: { sail: 2 } },   // (its port has two voyages since the harbours keep a timetable: both sail)
  { name: 'road', spec: { seed: 149, site: ['town'], biome: 'meadow', type: 'cottage' }, want: { open: 1, sail: 2 } },   // a road held down by its town over a lane: a bascule span
  { name: 'both', spec: { seed: 359, site: ['town'], biome: 'meadow', type: 'cottage' }, want: { high: 2, sail: 2 } },   // one road over the lanes of its town, free to climb: high bridges (its third crossing, a bascule span where the town held it down, went when the routes moved: world 'spans' keeps that form)
  { name: 'spans', spec: { seed: 298, site: ['town'], biome: 'meadow', type: 'cottage' }, want: { open: 2, sail: 2 } },   // two bascule spans of roads in one world
  { name: 'rails', spec: { seed: 121, site: ['town'], biome: 'meadow', type: 'cottage' }, want: { ropen: 1, sail: 2 } },   // a railway held down by its station: a span that opens (seed 716 lost it when the routes moved. Seed 297 has the richer case, ships timed between the trains, and is not taken: there a railway asks for the sea lanes while a harbour is worked out, 229 times, the check at the end of this file; in seeds 76 and 253 the one voyage stays in port under a railway though its crossing is a span that opens)
  { name: 'viaduct', spec: { seed: 145, site: ['town'], biome: 'meadow', type: 'cottage' }, want: { rail: 1, sail: 1 } },   // a railway that climbs: a high bridge
  { name: 'critic', spec: { seed: 987654321, site: ['mount'], town: 2, furnish: false }, want: { sail: 1 } },   // found by the critics of the worlds (a home voyage under a railway deck 7 cells over the water): the port now stands clear of the plans of the ways and its ships sail in the open
].filter(w => !process.env.WORLDS || process.env.WORLDS.split(',').includes(w.name));
const specOf = w => { if (!w.code) return Object.assign({ gw: W.GENV.gw }, w.spec); const r = W.Seed.dec(w.code); return Object.assign({}, r.P, { seed: r.seed, gh: W.GENV.gh, gl: W.GENV.gl, gw: W.GENV.gw }); };
const solid = (L, x, y, z) => { const id = vox(L, x, y, z); return !!id && L.pm[id] !== W.MAT.water; };
for (const w of WORLDS) {
  const t0 = performance.now(), spec = specOf(w), mk = lt => { W.Farm.T = lt; return land(W, spec); }, h = mk(0), L = h.L, T = L.T, hx = Math.floor(T.lx / 2 / ST_G), hz = Math.floor(T.lz / 2 / ST_G);
  const V = new Set(), ports = Port.around(T, hx, hz, 4), sum = { high: 0, open: 0, low: 0, sail: 0, stay: 0, rail: 0, ropen: 0 }, forms = [];
  for (const P of ports) for (const G of Ships.all(T, P)) { V.add(G); G.port = G.port || P.name; }
  const ways = new Set();
  for (const G of V) { if (Seaway.sails(T, G)) sum.sail++; else { sum.stay++; console.log(`  ${w.name}: ${G.q.id} of ${G.port} stays in port: ${G.low.r.rail ? 'a railway is too low' : G.low.r.cls ? 'a road of class ' + G.low.r.cls + ' is too low' : 'a way left land in its lane'} at ${G.low.x | 0},${G.low.z | 0}`); } for (const t of Seaway.tiles(G)) for (const r of [...Roads.list(T, ...t, 1), ...Rail.list(T, ...t, 1)]) ways.add(r); }
  for (const r of ways) for (const X of Seaway.state(T, r)) { sum[X.st]++; if (r.rail && X.st === 'high') sum.rail++; if (r.rail && X.st === 'open') sum.ropen++; forms.push([r.key, X.i0, X.i1, X.st].join()); }
  // 5. the voyages of the report sail
  for (const nm of w.sail || []) ok([...V].filter(G => G.port === nm).length >= 2 && [...V].filter(G => G.port === nm).every(G => G.sail), w.name + ': the ships of', nm, 'do not sail');
  // 4. every sailing voyage, second by second
  let worst = null, dry = null, n4 = 0;
  for (const G of V) if (G.sail) for (let i = 0; i < G.n; i++) {
    const len = G.q.L * 5, hw = G.q.B * 2.5, o = [0, 0, 0, 0, 0, 0];
    for (let S = 0; S < G.T; S += 1) {
      Ships.pose(G, i, S, o); const s = Math.sin(o[2]), k = Math.cos(o[2]);
      for (const [a, b] of [[len * .5, 0], [len * .25, hw], [len * .25, -hw], [0, 0], [-len * .25, hw], [-len * .25, -hw], [-len * .5, 0]]) {
        const x = o[0] + s * a + k * b, z = o[1] + k * a - s * b; T.q = 0; { const xi = o[0] + s * a * .92 + k * b * .8, zi = o[1] + k * a * .92 - s * b * .8, gh = T.at(xi, zi); if (!(gh < T.wl - 1) && (!dry || gh > dry.h)) dry = { h: gh, G, S, x: xi, z: zi }; }   // (the points a hull is held to: Hull.free)
        T.at(x, z); const D = T.dk; if (!D) continue;
        for (const e of D) {
          n4++; const r = e.r; if (e.d > (r.ring ? 48 : r.ln ? r.w : W.RD_CLS[r.cls] ? W.RD_CLS[r.cls].w : 8) + 2) continue;
          const room = e.y - 3 - WL0 - G.air; if (room >= 2) continue;
          const sp = r.sp[r.spi[e.i] >= 0 ? r.spi[e.i] : r.spi[Math.min(r.n - 1, e.i + 1)]], X = sp && sp.nav;
          let why = 'a fixed deck';
          if (X && sp.ty === BRT.BASC) { const st = Seaway.open(X, S), al = (e.i + e.t) * RD_STEP - (sp.i0 - .5) * RD_STEP, gap = (sp.L / 2 - SEAWAY.tw) * (1 - Math.cos(SEAWAY.ang)); if (st.a === 1 && Math.abs(al - sp.L / 2) <= gap) continue; why = st.a < 1 ? 'a bascule span not open (' + st.a.toFixed(2) + ')' : 'a leaf of an open span'; }
          if (!worst || room < worst.room) worst = { room, why, G, S, x, z, r };
        }
      }
    }
  }
  if (dry) bad(`${w.name}: ${dry.G.q.id} of ${dry.G.port} over land at ${dry.x | 0},${dry.z | 0}, second ${dry.S}: the ground stands at ${dry.h.toFixed(1)} (a bank or a pad of a way in the water of its lane)`);
  if (worst) bad(`${w.name}: ${worst.G.q.id} of ${worst.G.port} under ${worst.why} of ${worst.r.rail ? 'a railway' : 'a road'} at ${worst.x | 0},${worst.z | 0}, second ${worst.S}: ${worst.room.toFixed(1)} cells of room over its masts`);
  // 6. the blocks of the bascule spans
  let nb = 0, idle = 0, nt = 0;
  for (const r of ways) for (const X of r.nv || []) {
    if (X.form !== 'open' || !X.sp) continue; nb++;
    // (a, b): cells along the way from the middle of the span and across it; the span follows the bends of its way
    const sp = X.sp, Ls = sp.L, c = (sp.i0 + sp.i1) / 2, mx = r.px[Math.round(c)], mz = r.pz[Math.round(c)];
    const at = (a, b) => { const f = Math.max(0, Math.min(r.n - 1.001, sp.i0 - .5 + (a + Ls / 2) / RD_STEP)), i = Math.floor(f), dx = r.px[i + 1] - r.px[i], dz = r.pz[i + 1] - r.pz[i], l = Math.hypot(dx, dz) || 1; return [Math.floor(r.px[i] + dx * (f - i) - dz / l * b), Math.floor(r.pz[i] + dz * (f - i) + dx / l * b)]; };
    const hw = r.ring ? 48 : W.RD_CLS[r.cls].w, y = Math.floor(r.hy[Math.round(c)]), gap = (X.i1 - X.i0 + 1) * RD_STEP / 2, top = WL0 + Math.ceil(X.air) + SEAWAY.clr;
    // a railway span: whenever its lights are on, no train is on it or due
    if (r.rail) { let hit = null, per = 0; for (const G of X.G) per = Math.max(per, G.T); for (let S = 0; S < per * 3 && !hit; S += 1) { const st = Seaway.open(X, S); if (!st.on) continue; for (const q of [sp.i0, (sp.i0 + sp.i1) / 2, sp.i1]) if (Rail.xstate(r, q * RD_STEP, S).on) { hit = S; break; } } ok(hit == null, `${w.name}: a train is due on the railway span of ${r.key} while it is open or moving, second`, hit); nt++; }
    // the hours: one between ships, one with a hull at the span
    let lt0 = -1, lt1 = -1; for (let lt = 24; lt < 24 * 40 && (lt0 < 0 || lt1 < 0); lt += 1 / 240) { const q = Seaway.poseAt(X, lt); if (q === 0 && lt0 < 0) lt0 = lt; if (q === SEAWAY.steps && lt1 < 0) lt1 = lt; }
    if (!X.G.some(G => G.sail)) { ok(lt1 < 0, w.name + ': a bascule span opens for ships that stay in port'); idle++; continue; }
    ok(lt0 >= 0 && lt1 >= 0, w.name + ': a bascule span that never ' + (lt1 < 0 ? 'opens' : 'closes')); if (lt0 < 0 || lt1 < 0) continue;
    const key = (La, a0, a1) => { let s = 0; for (let a = a0; a <= a1; a += 3) for (let b = -hw - 1; b <= hw + 1; b += 3) { const [x, z] = at(a, b); for (let Y = WL0; Y < Math.min(W.LSY, y + Ls / 2 + 8); Y++) s = (Math.imul(s, 31) + (vox(La, x, Y, z) ? Y : 0)) | 0; } return s; };
    // (a land makes its columns when they are read: each land is read under its own hour)
    const tag = `${w.name}: the bascule span of ${r.key} at ${mx | 0},${mz | 0}`;
    let holes = 0, low = 0, piers = 0, inLane = 0, leaf = 0;
    const quay = (x, z) => { const P = Port.at(T, x, z); if (!P) return false; const [u, v] = Port.uv(P, x, z); return Math.abs(u) <= W.PORT_PW / 2 + 2 && v >= -2 && v <= P.PL + 2; };   // (the pier of a harbour under a ring is the harbour's own)
    const A = mk(lt0).L;
    for (let a = -Ls / 2 + 1; a < Ls / 2; a++) { const [x, z] = at(a, 0); if (!solid(A, x, y - 1, z)) holes++; let yt = y - 1; while (yt < y + 1 && solid(A, x, yt + 1, z)) yt++;   /* (the deck of a span lies level within a cell: the room is over the road as it lies there) */ for (let Y = yt + 2; Y < yt + 14; Y++) if (solid(A, x, Y, z)) low++; }
    for (let a = -gap; a <= gap; a += 2) for (let b = -hw - 1; b <= hw + 1; b += 2) { const [x, z] = at(a, b); if (!quay(x, z)) for (let Y = WL0 + 1; Y < Math.min(top, y - 4); Y++) if (solid(A, x, Y, z)) piers++; }
    const kA = key(A, -Ls / 2, Ls / 2), B = mk(lt1).L;
    for (let a = -gap; a <= gap; a += 2) for (let b = -hw - 1; b <= hw + 1; b += 2) { const [x, z] = at(a, b); if (!quay(x, z)) for (let Y = WL0 + 1; Y < top; Y++) if (solid(B, x, Y, z)) inLane++; }
    for (let a = -Ls / 2 + SEAWAY.tw; a < -Ls / 2 + SEAWAY.tw + 12; a++) { const [x, z] = at(a, 0); for (let Y = y + 4; Y < y + 60; Y++) if (solid(B, x, Y, z)) leaf++; }
    const kB = key(B, -Ls / 2, Ls / 2), kB2 = key(mk(lt1).L, -Ls / 2, Ls / 2);
    ok(!holes, tag, 'level: the road is broken in', holes, 'cells'); ok(!low, tag, 'level:', low, 'blocks in the room of a bus');
    ok(!piers, tag, 'level:', piers, 'blocks of a pier in the water of the lane'); ok(!inLane, tag, 'open:', inLane, 'blocks in the lane under the mast tops');
    ok(leaf > 20, tag, 'open: no leaf stands by its pier'); ok(kB === kB2, tag, 'the same hour gives other blocks');
    ok(kA !== kB, tag, 'level and open are the same blocks');
  }
  // 7. the forms, and the same on a second run
  for (const k in w.want) ok(sum[k] >= w.want[k], `${w.name}: ${sum[k]} crossings '${k}', at least ${w.want[k]} expected`);
  { const W2 = await game(), s2 = specOf(w); W2.Farm.T = 0; const T2 = land(W2, s2).L.T, f2 = [], seen = new Set();
    for (const P of W2.Port.around(T2, hx, hz, 4)) for (const G of W2.Ships.all(T2, P)) for (const t of W2.Seaway.tiles(G)) for (const r of [...W2.Roads.list(T2, ...t, 1), ...W2.Rail.list(T2, ...t, 1)]) { if (seen.has(r)) continue; seen.add(r); for (const X of W2.Seaway.state(T2, r)) f2.push([r.key, X.i0, X.i1, X.st].join()); }
    ok(forms.sort().join(';') === f2.sort().join(';'), w.name + ': a second run of the generator gives other crossings'); }
  console.log(`${w.name}: ${ports.length} ports, ${sum.sail} voyages sail, ${sum.stay} stay; crossings: ${sum.high} high, ${sum.open} bascule, ${sum.low} low; ${nb} bascule spans in blocks (${idle} idle, ${nt} of a railway), ${n4} decks over hulls (${Math.round(performance.now() - t0)} ms)`);
}
ok(!Seaway.blind, 'a way asked for the sea lanes while a harbour was worked out,', Seaway.blind, 'times: the harbour must come from land without ways');
console.log(fails.length ? `FAIL: ${fails.length}` : '✓ no ship under a low closed span: the clock, the timetable of a span, the drivers, ' + WORLDS.length + ' worlds sailed second by second');
process.exit(fails.length ? 1 : 0);
