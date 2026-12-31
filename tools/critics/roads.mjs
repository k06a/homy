// The critic of the roads: every road of a square of the world (seven settlement cells wide round the home, three wide far away),
// looked at twice: as the generator answers (Terr.at along the axis of every road, cell by cell) and as it is built (a body driven along
// a lane of it on the real blocks, lib.mjs sweep).
// What the generator answers:
//   road.lost    — along its axis a road has no surface of its own and none of another road at its height (it ends in the air, a hole,
//                  something else was laid over it)
//   road.offline — the surface of a road lies more than 3 cells above or below the profile the road itself gives (the land between a
//                  bridge end and a tunnel mouth left as it was, a cut not made)
//   road.step    — along its axis the surface jumps more than a wheel climbs from one cell to the next
//   road.wet     — the surface of a road (on the ground or on a deck) lies under the water of its place
//   road.clash   — another road's surface at the same point less than a vehicle's height apart but not level (a deck too low to pass
//                  under, a lane over a lane)
//   road.grade   — a stretch steeper than the limit of its class allows (RD_CLS[].sl, with a quarter to spare)
//   road.bend    — a bend tighter than a bus can turn (Kin: KIN_R)
//   road.tree    — a tree, a giant, a bush or a fallen trunk of the wild stands on a carriageway
//   road.house   — a building of a settlement plan stands on a road of the network
// What is built, block by block along the axis:
//   road.bare    — in a land of snow a stretch of a road under the open sky has no snow on it while the rest of the road has (one
//                  generator lays the road on the land and another its decks: the snow is a law of the way, not of who laid it)
// What is built (a bus body along the right lane, outside the junctions: those have tools/xing.test.mjs and tools/drive.test.mjs):
//   lane.step / lane.wall / lane.hole / lane.wet / lane.scrape / lane.edge / lane.low / lane.steep — as in lib.mjs
// Knobs: LANE (cells of lane driven per square, default 6000; 0: none).
import { sweep, BODY, forget } from './lib.mjs';
const STEP = 2, CLR = 15, RMIN = 26, OFFP = 3, RAIL_SL = .047, RAIL_R = 40;
export const KINDS = ['road.lost', 'road.offline', 'road.step', 'road.wet', 'road.clash', 'road.grade', 'road.bend', 'road.tree', 'road.house', 'road.bare', 'road.throw', 'town.throw', 'lane.step', 'lane.wall', 'lane.hole', 'lane.wet', 'lane.scrape', 'lane.edge', 'lane.low', 'lane.steep'];
// one road or one track along its axis, as the generator answers (o: { P: 'road' | 'rail', inside, onIsl, inJ })
export function axis(K, C, r, o) {
  const { W, G, T } = K, RD_CLS = G.RD_CLS, P = o.P, rail = P === 'rail', { inside, onIsl, inJ } = o;
  // every surface of a road at a point: [road, its height, on a deck]
  const surf = (x, z) => { T.q = 0; T.dk = null; T.rdb = 0; const h = T.at(x, z), out = []; out.wl = Math.max(T.pool || 0, W.getWL()); out.tn = T.tn || T.rtn; if (T.rd && T.rdg && T.rdr && T.rd !== 5) out.push([T.rdr, h, 0]); if (T.dk) for (const e of T.dk) if (e.d <= e.r.w && e.r.cls !== 5) out.push([e.r, e.y, 1]); return out; };
  const C0 = rail ? { sl: RAIL_SL } : RD_CLS[r.cls] || RD_CLS[2], name = rail ? `track ${String(r.key).slice(0, 36)}` : `road ${String(r.key).slice(0, 36)} (class ${r.cls})`;
  let py = null, pl = 0, lostAt = null, wet = null, clash = null, offp = null;
  const endWet = () => { if (wet) C.add(P + '.wet', wet.x, wet.z, `${name}: ${wet.n} cells of its ${wet.dk ? 'deck' : 'surface'} under water, up to ${wet.d.toFixed(1)} deep`, wet.d + wet.n / 20, wet.y); wet = null; };
  const endClash = () => { if (clash) C.add(P + '.clash', clash.x, clash.z, `${name} and road ${String(clash.o.key).slice(0, 30)} (class ${clash.o.cls}): ${clash.d.toFixed(1)} cells apart over ${clash.n} cells`, CLR - clash.d + clash.n / 20, clash.y); clash = null; };
  const endOff = () => { if (offp) C.add(P + '.offline', offp.x, offp.z, `${name}: ${offp.n} cells of its surface up to ${offp.d.toFixed(1)} cells off its own profile`, offp.d + offp.n / 20, offp.y); offp = null; };
  for (let i = 0; i + 1 < r.n; i++) {
    const ax = r.px[i], az = r.pz[i], bx = r.px[i + 1], bz = r.pz[i + 1], d = Math.hypot(bx - ax, bz - az) || 1, mx = (ax + bx) / 2, mz = (az + bz) / 2;
    if (!inside(mx, mz)) { py = null; continue; }
    C.unit(rail ? 'track cells' : 'road cells', Math.round(d));
    // the profile: the grade of the stretch, the bend at its start
    const gr = Math.abs(r.hy[i + 1] - r.hy[i]) / d; if (gr > C0.sl * 1.25 + .01 && !(r.br && (r.br[i] >= .5 || r.br[i + 1] >= .5))) C.add(P + '.grade', mx, mz, `${name}: 1 in ${(1 / gr).toFixed(1)}, the limit is 1 in ${Math.round(1 / (C0.sl * 1.25 + .01))}`, gr / C0.sl, r.hy[i]);
    if (i > 0 && !r.ramp) { const ux = ax - r.px[i - 1], uz = az - r.pz[i - 1], vx = bx - ax, vz = bz - az, lu = Math.hypot(ux, uz), lv = Math.hypot(vx, vz), cr = ux * vz - uz * vx, ch = Math.hypot(bx - r.px[i - 1], bz - r.pz[i - 1]); if (lu > 4 && lv > 4 && Math.abs(cr) > 1e-6) { const R = lu * lv * ch / (2 * Math.abs(cr)); if (R < (rail ? RAIL_R : RMIN) && !inJ(ax, az)) C.add(P + '.bend', ax, az, `${name}: a bend of radius ${R.toFixed(0)} cells`, RMIN / R, r.hy[i]); } }
    // the surface, cell by cell
    const n = Math.max(1, Math.round(d));
    for (let u = 0; u < n; u++) {
      const t = u / n, x = Math.round(ax + (bx - ax) * t), z = Math.round(az + (bz - az) * t), y0 = r.hy[i] + (r.hy[i + 1] - r.hy[i]) * t, Sf = surf(x, z);
      let me = Sf.find(s => s[0] === r);
      if (!me) {
        const oth = Sf.find(s => Math.abs(s[1] - y0) < 3);
        if (!oth) { if (r.tn && r.tn[i] || Sf.tn || onIsl(x, z)) { py = null; pl = 0; continue; } if (!pl) lostAt = [x, z, y0]; pl++; py = null; continue; }
        me = oth;
      }
      if (pl >= 3) C.add(P + '.lost', lostAt[0], lostAt[1], `${name}: no surface for ${pl} cells of its axis`, 2 + Math.min(20, pl / 8), lostAt[2]); pl = 0;
      if (me[0] === r && !Sf.tn && Math.abs(me[1] - y0) > OFFP) { if (!offp) offp = { x, z, y: me[1], n: 0, d: 0 }; offp.n++; offp.d = Math.max(offp.d, Math.abs(me[1] - y0)); } else endOff();
      if (py != null && Math.abs(me[1] - py) > STEP) C.add(P + '.step', x, z, `${name}: ${py.toFixed(1)} → ${me[1].toFixed(1)}`, Math.abs(me[1] - py), me[1]);
      py = me[1];
      // (cells next to each other with the same fault are one place)
      if (!Sf.tn && me[1] < Sf.wl - .5) { if (!wet) wet = { x, z, y: me[1], n: 0, d: 0, dk: me[2] }; wet.n++; wet.d = Math.max(wet.d, Sf.wl - me[1]); } else endWet();
      let cl = null; for (const o of Sf) if (o[0] !== me[0]) { const dy = Math.abs(o[1] - me[1]); if (dy > STEP && dy < CLR) { cl = [o[0], dy]; break; } }
      if (cl) { if (!clash) clash = { x, z, y: me[1], n: 0, d: cl[1], o: cl[0] }; clash.n++; clash.d = Math.min(clash.d, cl[1]); } else endClash();
    }
  }
  endWet(); endClash(); endOff();
  if (pl >= 3) C.add(P + '.lost', lostAt[0], lostAt[1], `${name}: no surface for ${pl} cells of its axis`, 2 + Math.min(20, pl / 8), lostAt[2]);
}
// the snow of one road, on the blocks: every second cell of its axis in a land of snow (Terr.b 1) whose surface is its own, on the
// land or on a deck, dry, with nothing over it for the height of a roof (a tunnel, a covered bridge, a deck above keep the snow off).
// Returns [cells looked at, bare ones, cells on a deck, bare ones on a deck]; a run of bare cells is one finding
export function snow(K, C, r, o) {
  const { W, G, T, L } = K, B = L.B, { inside } = o, name = `road ${String(r.key).slice(0, 36)} (class ${r.cls})`, out = [0, 0, 0, 0]; let bare = null;
  const end = () => { if (bare) C.add('road.bare', bare.x, bare.z, `${name}: ${bare.n * 2} cells of its ${bare.dk ? 'deck' : 'surface'} without the snow of the road`, 1 + Math.min(8, bare.n / 16), bare.y); bare = null; };
  for (let i = 0; i + 1 < r.n; i++) {
    const ax = r.px[i], az = r.pz[i], bx = r.px[i + 1], bz = r.pz[i + 1], d = Math.hypot(bx - ax, bz - az) || 1, n = Math.max(1, Math.round(d / 2));
    if (!inside((ax + bx) / 2, (az + bz) / 2)) { end(); continue; }
    for (let u = 0; u < n; u++) {
      const t = u / n, x = Math.round(ax + (bx - ax) * t), z = Math.round(az + (bz - az) * t);
      T.q = 0; T.dk = null; T.rdb = 0; const h = T.at(x, z); if (!W.Eco.snowy(T, x, z) || T.tn || T.rtn) { end(); continue; }
      const wl = Math.max(T.pool || 0, W.getWL()); let y = null, dk = 0;
      if (T.dk) for (const e of T.dk) if (e.r === r && e.d <= e.r.w) { y = e.y; dk = 1; }
      if (y == null && T.rd && T.rdg && T.rdr === r && !T.pool) y = h;
      if (y == null || y < wl) { end(); continue; }
      let Y = Math.floor(y) + 3, id = 0; for (; Y >= Math.floor(y) - 3; Y--) { id = L.get(x, Y, z); if (id && !L.plant[id] && L.transp[id] !== 2) break; id = 0; }
      if (!id) { end(); continue; }   // (a gap between the planks of a rope bridge)
      let roof = false; for (let k = 2; k < 48 && !roof; k++) { const v = L.get(x, Y + k, z); if (v && !L.plant[v]) roof = true; } if (roof) { end(); continue; }
      const sn = G.Shape.base(L, id) === B.snow; out[0]++; out[2] += dk;
      if (sn) end(); else { out[1]++; out[3] += dk; if (!bare) bare = { x, z, y: Y, n: 0, dk }; bare.n++; }
    }
    if (L.cols.size > 4000) forget(K);
  }
  end(); return out;
}
export function run(K, C, sq, opt = {}) {
  const { W, G, T, L, ST } = K, { Roads, Xing, Span } = W, RD_CLS = G.RD_CLS, S = G.RD_STEP || 16;
  const rr = sq.r || 0, x0 = (sq.gx - rr) * ST, z0 = (sq.gz - rr) * ST, x1 = (sq.gx + rr + 1) * ST, z1 = (sq.gz + rr + 1) * ST, inside = (x, z) => x >= x0 && x < x1 && z >= z0 && z < z1, where = sq.home ? 'home square' : `square ${sq.gx},${sq.gz}`;
  if (!Roads.ok(T)) return;
  const N = T._rn || Roads.init(T);
  const J = Xing.find(T, (x0 + x1) / 2, (z0 + z1) / 2, (rr + .5) * ST + 300), roads = Roads.list(T, x0, z0, x1, z1, 1).filter(r => r.cls !== 5 && !r.rail);
  for (const o of J) for (const r of Xing.ramps(T, N, o.j)) if (!r.rnd) { if (!r.hy) Span.prof(T, N, r); roads.push(r); }
  const isl = []; for (const o of J) for (const s of o.j.isl || []) isl.push(s);
  const onIsl = (x, z) => isl.some(o => Math.hypot(x - o.x, z - o.z) < o.ri + 3), inJ = (x, z) => J.some(o => Math.hypot(x - o.x, z - o.z) < (o.j.plan ? o.j.plan.R : 70));
  const seen = new Set(), ctx = { P: 'road', inside, onIsl, inJ };
  for (const r of roads) { if (seen.has(r.key)) continue; seen.add(r.key); axis(K, C, r, ctx); }
  { let n = 0; for (const r of roads) if (seen.delete(r.key)) n += snow(K, C, r, ctx)[0]; if (n) C.unit('snowy road cells', n * 2); }
  // the wild on the carriageways
  { const on = (x, z, pad) => Roads.on(T, x, z, pad, false); let n = 0;
    for (const t of T.smalls(x0, z0, x1, z1, [])) { n++; if (on(t.x + .5, t.z + .5, t.H > 24 ? 1.5 : 1)) C.add('road.tree', t.x, t.z, `a tree (${t.sp || 'tree'}, ${t.H} cells) on a road, ${where}`, 1 + t.H / 20); }
    for (const t of T.giants(x0, z0, x1, z1, [])) { n++; if (on(t.x, t.z, t.r)) C.add('road.tree', t.x, t.z, `a giant tree on a road, ${where}`, 4); }
    for (const t of T.unders(x0, z0, x1, z1, [])) { n++; if (on(t.x + .5, t.z + .5, 1)) C.add('road.tree', t.x, t.z, `a ${t.kind} on a road, ${where}`, 1); }
    C.unit('wild things', n); }
  // the buildings of the settlements on the roads of the network
  { const SM = W.SM; for (const s of W.Settle.over(T, x0, z0, x1, z1, [])) { if (!inside(s.x, s.z)) continue; let P; try { P = W.Settle.plan(L, s); } catch (e) { C.add('town.throw', s.x, s.z, `the plan of ${s.name} threw ${String(e && e.message || e).slice(0, 100)}`, 10); continue; } C.unit('settlements');
      let n = 0, at = null; for (let j = 0; j < P.S; j += 2) for (let i = 0; i < P.S; i += 2) if (P.m[j * P.S + i] === SM.BLD && Roads.on(T, P.ox + i, P.oz + j, -2, false)) { n++; at = at || [P.ox + i, P.oz + j]; }
      if (n) C.add('road.house', at[0], at[1], `${n * 4} cells of buildings of ${s.name} on a road of the network`, 2 + n / 20); } }
  // what is built: a bus along the right lane of every road, outside the junctions
  let left = opt.lane == null ? 6000 : +opt.lane; const done = new Set();
  for (const r of roads) {
    if (left <= 0) break; if (r.ramp || done.has(r.key)) continue; done.add(r.key);
    const C0 = RD_CLS[r.cls] || RD_CLS[2], off = r.cls === 1 ? 0 : C0.md + (C0.w - C0.md) / (2 * Math.max(1, C0.ln)); let run = [];
    const flush = () => {
      if (run.length >= 4 && left > 0) { const l = G.Navi.line(run), s1 = Math.min(l.L - 2, left); if (s1 > 8) { const res = sweep(K, l, 2, s1, BODY.bus); left -= res.n; C.unit('lane cells', res.n); for (const s of res.spots) C.add('lane.' + s.kind, s.x, s.z, `${s.what}, ${s.n} cells, road ${String(r.key).slice(0, 30)} (class ${r.cls}), ${where}`, s.sev + Math.min(4, s.n / 8), s.y); } }
      run = []; if (L.cols.size > 4000) forget(K);
    };
    for (let i = 0; i < r.n; i++) {
      const x = r.px[i], z = r.pz[i]; if (!inside(x, z) || inJ(x, z) || r.tn && r.tn[i]) { flush(); continue; }
      const a = Math.max(0, i - 1), b = Math.min(r.n - 1, i + 1), dx = r.px[b] - r.px[a], dz = r.pz[b] - r.pz[a], d = Math.hypot(dx, dz) || 1; run.push([x - dz / d * off, z + dx / d * off]);
    }
    flush();
  }
  forget(K);
}
