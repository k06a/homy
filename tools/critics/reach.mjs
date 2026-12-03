// The critic of reach: from the home a road vehicle gets to every settlement, railway station, airport and sea port within R cells.
// The way is the one the game gives its drivers (the taxi, the police, the fire engine: Navi.start → Navi.ends → Navi.carWay, 73_navi.js),
// and a body as wide as a car is driven along it on the real blocks (lib.mjs sweep: the ground finder and the limits of the driving
// physics). A destination is reached when the way goes along the network, ends near it and nothing on it stops the body.
//   reach.none — no way along the roads: the navigator gives the straight line (the place is not on the network at all)
//   reach.gap  — the network ends more than GAP cells short of the place (a station, an airport or a port no road comes to)
//   reach.cut  — a destination whose way has at least one spot that stops a vehicle
//   way.off    — a stretch of the way that lies on no road, deck or street (the line the navigator draws leaves the network: round a
//                roundabout outside its ring, across the bare plan of a town no street of which meets the road)
//   way.step / way.wall / way.hole / way.wet — the spots that stop a vehicle, each counted once however many ways pass it
//   way.scrape / way.edge / way.low / way.steep — spots a vehicle still gets through (a side touches, half the body over an edge, a low
//                deck or crown, a steep climb)
// Knobs: R (cells, default 5000 = 1 km), DEST (the nearest n destinations only), BODY=bus.
import { sweep, BODY, BLOCKS, forget, where, drivable } from './lib.mjs';
export const KINDS = ['reach.none', 'reach.gap', 'reach.cut', 'reach.throw', 'way.off', 'way.step', 'way.wall', 'way.hole', 'way.wet', 'way.scrape', 'way.edge', 'way.low', 'way.steep'];
const GAP = 120, OFF = 8;
export function destinations(K, R) {
  const { W, G, T, ST } = K, out = [], g = Math.ceil(R / ST), seen = new Set();
  const add = (kind, name, x, z, o) => { const k = kind + Math.round(x) + ',' + Math.round(z); if (seen.has(k) || Math.hypot(x, z) > R) return; seen.add(k); out.push(Object.assign({ kind, name, x, z, d: Math.hypot(x, z) }, o)); };
  for (let gz = -g; gz <= g; gz++) for (let gx = -g; gx <= g; gx++) { const s = W.Settle.cell(T, gx, gz).s; if (s) add(['village', 'town', 'city'][s.kind] || 'place', s.name, s.x, s.z, { s }); }
  if (G.Rail && G.Rail.ok(T)) for (const r of G.Rail.list(T, -R, -R, R, R, 0)) for (const q of r.st || []) { const i = Math.min(r.n - 1, Math.max(0, Math.round(q.i))), p = G.Rail.door ? G.Rail.door(T, r, q) : [r.px[i], r.pz[i]]; add('station', q.name || (q.s && q.s.name) || '?', p[0], p[1], { st: q, rail: r }); }   // (a car serves a station at the kerb of its forecourt, Rail.door: its hall may stand 160 cells along the platform from the middle)
  if (G.Air && G.Air.ok(T)) { const AG = 4 * ST, a = Math.ceil(R / AG); for (let rz = -a; rz <= a; rz++) for (let rx = -a; rx <= a; rx++) { const A = G.Air.site(T, rx, rz); if (A) add('airport', A.name, A.fx, A.fz, { air: A }); } }
  if (W.Port && W.Port.ok(T)) for (const P of W.Port.around(T, 0, 0, g)) add('port', P.name, P.x, P.z, { port: P });
  return out.sort((a, b) => a.d - b.d);
}
// the way of a service car from a to b: { l (the line it drives), off: [cells off the network at the start, at the end], straight }
export function way(K, a, b) {
  const { G, L } = K, N = G.Navi, J = N.start(L, { x: a[0], z: a[1] }, { x: b[0], z: b[1] }, true); let n = 0; while (!N.step(L, J, 1e9)) if (++n > 1e5) throw new Error('the navigator does not end');
  const P = J.out.pts, off = J.out.off || [Math.hypot(P[1][0] - P[0][0], P[1][1] - P[0][1]), Math.hypot(P[P.length - 1][0] - P[P.length - 2][0], P[P.length - 1][1] - P[P.length - 2][1])];
  const raw = N.ends(L, P, null), l = N.carWay(raw);
  return { l, off, straight: P.length <= 2, len: J.out.len };
}
export function run(K, C, opt = {}) {
  const { W, T } = K, R = +(opt.R || 5000), body = BODY[opt.body || 'car'], home = [T.lx / 2, W.ROAD.c];
  let D = destinations(K, R); if (opt.dest) D = D.slice(0, opt.dest);
  const seen = new Set(), by = {}; let reached = 0;
  for (const d of D) {
    C.unit('destinations'); by[d.kind] = by[d.kind] || [0, 0]; by[d.kind][1]++;
    const at = `${d.kind} ${d.name} at ${Math.round(d.x)},${Math.round(d.z)}`;
    let w; try { w = way(K, home, [d.x, d.z]); } catch (e) { C.add('reach.none', d.x, d.z, `${at}: the navigator threw ${String(e && e.message || e).slice(0, 120)}`, 10); continue; }
    if (w.straight && d.d > 60) { C.add('reach.none', d.x, d.z, `${at}: no way along the roads, a straight line of ${Math.round(d.d)} cells`, 10); continue; }
    let bad = 0;
    if (w.off[1] > GAP) { bad++; C.add('reach.gap', d.x, d.z, `${at}: the network ends ${Math.round(w.off[1])} cells short of it`, w.off[1] / 100); }
    const s0 = w.off[0] + 14, s1 = w.l.L - w.off[1] - 14; let first = null;
    if (s1 > s0) {
      // the line itself: every cell of it on something a car may be on (runs of more than OFF cells off it are counted)
      { let run = 0, st = null, mid = null; const end = () => { if (run > OFF) { const k = 'off:' + Math.round(st[0] / 8) + ',' + Math.round(st[1] / 8); if (!seen.has(k)) { seen.add(k); C.add('way.off', mid[0], mid[1], `${run} cells of the way to ${d.kind} ${d.name} off every road and street; ${where(K, mid[0], mid[1])}`, 2 + run / 40); } } run = 0; };
        for (let s = s0; s <= s1; s += 2) { const p = K.G.Navi.at(w.l, s); if (drivable(K, p.x, p.z)) end(); else { if (!run) st = [p.x, p.z]; run += 2; if (run <= 2 || run % 40 === 0) mid = [p.x, p.z]; } } end(); }
      const r = sweep(K, w.l, s0, s1, body); C.unit('cells', r.n);
      for (const s of r.spots) {
        if (BLOCKS[s.kind] && !first) first = s;
        const k = s.kind + ':' + Math.round(s.x / 8) + ',' + Math.round(s.z / 8); if (seen.has(k)) continue; seen.add(k);
        C.add('way.' + s.kind, s.x, s.z, `${s.what}, ${s.n} cells of the way to ${d.kind} ${d.name}; ${where(K, s.x, s.z)}`, s.sev + Math.min(4, s.n / 8), s.y);
      }
    }
    if (first) { bad++; C.add('reach.cut', first.x, first.z, `${at}: the way of ${Math.round(w.l.L)} cells is stopped at ${Math.round(first.x)},${Math.round(first.z)} (${first.kind}: ${first.what})`, 5 + (BLOCKS[first.kind] || 0), first.y); }
    if (!bad) { reached++; by[d.kind][0]++; }
    if (K.L.cols.size > 5000) forget(K);
  }
  forget(K);
  C.note(`${reached} of ${D.length} destinations within ${R} cells reached by a ${body.name}: ` + Object.entries(by).map(([k, v]) => `${k} ${v[0]}/${v[1]}`).join(', '));
  C.reached = reached; C.dests = D.length;
}
