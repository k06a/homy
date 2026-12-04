// @parts PART=1,2,3,4
// Venue floor plans (47_venue.js, 47_vplan.js, 79_bldg.js): every venue of the towns of 12 seeds is generated (Venue.inner) and checked
// in its own frame (u along the front, w inward, the door at u = mid, w = 0) on a raster of what stands on the floor:
//   reach  — every place of a person (spots: staff, browse, queue, sit, lie, cell) is reached from the door by a walker 2 cells
//            (40 cm) wide, round every fitting, partition and the stair hall of the flats above
//   way    — the way a person is sent along (spot.via, then the spot) never passes through a fitting
//   home   — the residents of the flats above reach the far end of the way to their stairs through the shop, at every kind
//   zones  — the critic of 47_vplan.js: back of house, kitchen behind the pass, WC, sizes and aisles from real
//            norms, customers never walk through the staff rooms (Grade-like findings, see Vplan.grade)
//   node tools/venue.test.mjs            — the 12 seeds of doors.test.mjs (PART=1..4 a quarter of them); GW=n another generator version;
//                                          KIND=a,b only those kinds; SEEDS=a,b only those seeds
//   node tools/venue.test.mjs list       — every failing venue printed; PIC=n draws the first n plans of each kind as text
// Only the trades with a plan programme (Vplan.TRADE, marked * in the table) fail the run; EVERY=1 makes every kind count
// (the other building families get their plans in later batches, see docs/PLANS.md).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { load, fakeLand } from './doors.test.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

// a venue in its local frame: the raster of fittings (1 — blocks a walker, 2 — wall or stair hall), the spots and their ways
export function local(X, P, sh) {
  const v = sh.v, dir = sh.dir, hz = !(dir & 1), len = hz ? v.x1 - v.x0 + 1 : v.z1 - v.z0 + 1, dep = hz ? v.z1 - v.z0 + 1 : v.x1 - v.x0 + 1, mid = len >> 1;
  const pt = (u, w) => dir === 0 ? [v.x0 + u, v.z0 + w] : dir === 1 ? [v.x1 - w, v.z0 + u] : dir === 2 ? [v.x0 + u, v.z1 - w] : [v.x0 + w, v.z0 + u];
  const inv = (x, z) => dir === 0 ? [x - v.x0, z - v.z0] : dir === 1 ? [z - v.z0, v.x1 - x] : dir === 2 ? [x - v.x0, v.z1 - z] : [z - v.z0, x - v.x0];
  const inn = X.Venue.inner(P, sh), g = new Uint8Array(len * dep), y0 = v.y0;
  for (let u = 0; u < len; u++) for (let w = 0; w < dep; w++) if (u === 0 || u === len - 1 || w === 0 || w === dep - 1) g[w * len + u] = 2;
  for (const q of inn.x) {
    if (q[4] < y0 + 1 || q[1] > y0 + 8) continue;   // a rug, or a thing hung above the head
    const a = inv(q[0], q[2]), c = inv(q[3], q[5]), u0 = Math.max(0, Math.min(a[0], c[0])), u1 = Math.min(len - 1, Math.max(a[0], c[0])), w0 = Math.max(0, Math.min(a[1], c[1])), w1 = Math.min(dep - 1, Math.max(a[1], c[1]));
    for (let w = w0; w <= w1; w++) for (let u = u0; u <= u1; u++) if (!g[w * len + u] || g[w * len + u] === 3) g[w * len + u] = q[4] >= y0 + v.fh - 3 && q[1] <= y0 ? 4 : q[1] <= y0 + 1 && q[4] <= y0 + 1 ? 3 : 1;   // 3: a seat (sat on, stepped round), 4: a partition
  }
  // the stair hall of the flats above (Dwell.clip keeps the fittings out of it; its walls are drawn by Dwell.draw)
  const b = P.bld.find(o => o.shop === sh), d = b && X.Dwell.lay(P, b), st = d && d.st;
  if (st && d.sb < d.s0) { const r = st.rect(st.u0 - 8, st.wr - 2, st.uE + (st.ins ? 3 : 1), st.e + (st.ins ? 3 : 1)), a = inv(r[0], r[1]), c = inv(r[2], r[3]); for (let w = Math.max(0, Math.min(a[1], c[1])); w <= Math.min(dep - 1, Math.max(a[1], c[1])); w++) for (let u = Math.max(0, Math.min(a[0], c[0])); u <= Math.min(len - 1, Math.max(a[0], c[0])); u++) g[w * len + u] = 2; }
  // the residents' way to the stairs: the three cells along the end of the hall away from the stairs (Vplan.hall ap), free
  const H = X.Vplan && st && d.sb < d.s0 ? X.Vplan.hall(P, sh, inv) : null;
  if (H) for (let w = Math.max(0, H.ap.w0); w <= Math.min(dep - 2, H.ap.w1); w++) for (let u = Math.max(1, H.ap.u0); u <= Math.min(len - 2, H.ap.u1); u++) if (g[w * len + u] === 2) g[w * len + u] = 0;
  g[mid] = 0; if (mid + 1 < len) g[mid + 1] = 0; if (mid - 1 >= 0) g[mid - 1] = 0;   // the door
  const sp = [];
  for (const k in inn.spots) for (const s of inn.spots[k]) { if (k === 'out') continue; const p = inv(Math.floor(s.x), Math.floor(s.z)); sp.push({ k, u: p[0], w: p[1], via: (s.via || []).map(q => inv(Math.floor(q[0]), Math.floor(q[1]))), up: s.y - P.s?.y }); }
  return { len, dep, mid, g, sp, inn, pt, inv, plan: inn.plan || null, H };
}
// the cells a walker 2 × 2 reaches from the door (its low corner at the cell): free where all four are free
export function reach(V) {
  const { len, dep, g, mid } = V, ok = (u, w) => u >= 0 && w >= 0 && u + 1 < len && w + 1 < dep && !g[w * len + u] && !g[w * len + u + 1] && !g[(w + 1) * len + u] && !g[(w + 1) * len + u + 1];
  const seen = new Uint8Array(len * dep), q = [];
  for (const u of [mid - 1, mid]) if (ok(u, 0)) { seen[u] = 1; q.push(u); }
  while (q.length) { const c = q.pop(), u = c % len, w = (c / len) | 0; for (const [du, dw] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nu = u + du, nw = w + dw; if (ok(nu, nw) && !seen[nw * len + nu]) { seen[nw * len + nu] = 1; q.push(nw * len + nu); } } }
  return seen;
}
// a person can stand at (u, w): a cell next to it (or under it) is reached by the walker
function near(V, seen, u, w) { for (let dw = -2; dw <= 1; dw++) for (let du = -2; du <= 1; du++) { const a = u + du, b = w + dw; if (a >= 0 && b >= 0 && a < V.len && b < V.dep && seen[b * V.len + a]) return true; } return false; }
// the cells of the way door → via → spot that go through a fitting (the last 3 cells before the spot may cross a chair or a bed)
function wayHits(V, s) {
  const pts = [[V.mid, 1], ...s.via, [s.u, s.w]]; let hit = 0;
  for (let i = 1; i < pts.length; i++) {
    const [u0, w0] = pts[i - 1], [u1, w1] = pts[i], n = Math.max(Math.abs(u1 - u0), Math.abs(w1 - w0), 1);
    for (let k = 0; k <= n; k++) { const u = Math.round(u0 + (u1 - u0) * k / n), w = Math.round(w0 + (w1 - w0) * k / n); if (i === pts.length - 1 && Math.abs(u - s.u) + Math.abs(w - s.w) <= 3) continue; const c = V.g[w * V.len + u]; if (c === 1 || c === 2 || c === 4) hit++; }
  }
  return hit;
}
export function pic(V, seen) {
  const rows = []; for (let w = V.dep - 1; w >= 0; w--) { let r = ''; for (let u = 0; u < V.len; u++) { const c = V.g[w * V.len + u], s = V.sp.find(q => q.u === u && q.w === w); const bk = V.plan && V.plan.rooms.find(q => u >= q.u0 && u <= q.u1 && w >= q.w0 && w <= q.w1); r += s ? s.k[0].toUpperCase() : c === 2 ? '#' : c === 4 ? '|' : c === 1 ? 'o' : c === 3 ? 'h' : bk ? (seen && seen[w * V.len + u] ? bk.t[0] : ',') : seen && seen[w * V.len + u] ? '.' : ' '; } rows.push(r); }
  return rows.join('\n');
}
// the residents reach the far end of the way to their stairs (the flats above are entered through the shop: doors.test.mjs)
function home(V, seen) { for (let w = V.H.ap.w1 - 3; w <= V.H.ap.w1; w++) for (let u = V.H.ap.u0 - 1; u <= V.H.ap.u1; u++) if (u >= 0 && w >= 0 && u < V.len && w < V.dep && seen[w * V.len + u]) return true; return false; }
const cmd = process.argv[2] || 'test';
// a plan that breaks a norm of its trade (a kitchen or a stockroom under its share, a toilet too small) where the stair hall of the flats
// above takes the whole back of a small unit: what remains of these waits for the flats' own entrance (building family 4, docs/PLANS.md)
const NORM = +(process.env.NORM || .02);
if (import.meta.url === new URL('file://' + path.resolve(process.argv[1] || '')).href) {
  const X = load(), GW = +(process.env.GW || /GENV = \{[^}]*gw: (\d+)/.exec(fs.readFileSync(path.join(ROOT, 'src/game/75_seed.js'), 'utf8'))[1]);
  const ALL = [20261139, 20261140, 7, 123456, 99, 20261133, 4242, 31337, 555, 8080, 2718, 161803], SITES = [['town'], ['river'], ['island', 'sea'], ['forest'], ['lake'], ['cliff', 'sea']];
  const seeds = process.env.SEEDS ? process.env.SEEDS.split(',').map(Number) : process.env.PART ? ALL.filter((_, i) => i % 4 === +process.env.PART - 1) : ALL;
  const by = {}, picN = {}; let n = 0, badV = 0, normV = 0, famN = 0, resV = 0; const t0 = performance.now();
  for (const [j, seed] of seeds.entries()) for (const site of process.env.ALL ? SITES : [SITES[(ALL.includes(seed) ? ALL.indexOf(seed) : j) % SITES.length]]) {
    const T = new X.Terr(seed, 120, 124, { site, gw: GW }), L = fakeLand(X); L.T = T; L.opt = { gw: GW };
    for (let gz = -2; gz <= 2; gz++) for (let gx = -2; gx <= 2; gx++) {
      const s = X.Settle.cell(T, gx, gz).s; if (!s) continue;
      const P = X.Settle.plan(L, s);
      for (const sh of P.shops) {
        if (process.env.KIND && !process.env.KIND.split(',').includes(sh.kind)) continue;
        const V = local(X, P, sh), seen = reach(V), o = by[sh.kind] || (by[sh.kind] = { n: 0, sp: 0, lost: 0, way: 0, bad: 0, f: {} }); n++; o.n++;
        let lost = 0, way = 0;
        if (V.H) { const ok = home(V, seen); if (!ok) { lost++; o.res = (o.res || 0) + 1; resV++; if (process.env.WHO || cmd === 'list') console.log('  lost', sh.kind, 'residents', 'seed', seed, s.name, [sh.x, sh.z] + ''); } }
        for (const s of V.sp) { o.sp++; if (s.k !== 'cell' && !near(V, seen, s.u, s.w)) { lost++; if (process.env.WHO) console.log('  lost', sh.kind, s.k, s.u, s.w); } if (wayHits(V, s)) way++; }
        o.lost += lost; o.way += way;
        const G = V.plan && X.Vplan ? X.Vplan.grade(V.plan, V) : null; if (G) for (const f of G.f) o.f[f.k] = (o.f[f.k] || 0) + 1;
        const bad = lost || way || (G && G.err), fam = !X.Vplan || X.Vplan.TRADE[sh.kind] || process.env.EVERY; if (bad) { o.bad++; if (fam) { if (lost || way) badV++; else normV++; } }
        if (fam) famN++;
        if (bad && cmd === 'list') console.log(`${sh.kind} seed ${seed} ${s.name}: ${lost} places out of reach, ${way} ways through fittings${G ? ' ' + G.f.map(f => f.k).join(' ') : ''}`);
        if (process.env.PIC && (!process.env.BAD || bad) && (picN[sh.kind] = (picN[sh.kind] || 0) + 1) <= +process.env.PIC) console.log(`\n${sh.kind} ${V.len}×${V.dep} seed ${seed} ${s.name}${G ? ' ' + JSON.stringify(G.f) : ''}\n` + pic(V, seen));
      }
    }
  }
  // the case that showed it, kept: the vet's of the town Willowwood in the panel world 987654321 of tools/critics.test.mjs has flats over
  // it, and shelves along its side wall up to the mouth of the residents' way (world version 117: Vplan.keep at every kind)
  if (!process.env.SEEDS && !process.env.KIND && cmd === 'test' && GW >= 117 && (!process.env.PART || process.env.PART === '1')) {
    const { game } = await import('./gen/load.mjs'), { world } = await import('./critics/lib.mjs');
    const W = await game(), K = world(W, 987654321, { spec: { gw: GW } }); let seen1 = 0;
    for (const s of W.Settle.over(K.T, 1984, -4190, 5984, -190, [])) {
      if (s.name !== 'Willowwood') continue;
      for (const sh of W.Settle.plan(K.L, s).shops) { if (sh.kind !== 'vet') continue; const V = local(W, W.Settle.plan(K.L, s), sh); seen1++; if (!V.H) { console.log('the vet\'s of Willowwood has no stair hall behind it any more: find another case'); resV++; } else if (!home(V, reach(V))) { console.log('the vet\'s of Willowwood (panel world 987654321): the residents do not get to their stairs'); resV++; } }
    }
    if (!seen1) { console.log('no vet\'s in Willowwood of the panel world 987654321 any more: find another case'); resV++; }
  }
  const ks = Object.keys(by).sort((a, b) => by[b].n - by[a].n);
  for (const k of ks) { const o = by[k]; console.log(`${X.Vplan && X.Vplan.TRADE[k] ? '*' : ' '}${k.padEnd(10)} ${String(o.n).padStart(4)} venues  ${String(o.bad).padStart(4)} bad   places ${o.sp}: ${o.lost} out of reach, ${o.way} ways through fittings ${Object.keys(o.f).length ? JSON.stringify(o.f) : ''}`); }
  // the residents' way to their stairs counts at every kind, with a plan programme or without (the flats over a vet's, a salon, a gym
  // are entered through the shop as well: a shelf across the mouth of that way leaves a storey of homes nobody gets to)
  const fail = badV || resV || normV > Math.ceil(NORM * famN);   // (in whole venues: a part of 131 venues may keep 3)
  if (resV) console.log(`${resV} shops stand in the residents' way to the stairs of the flats above (none allowed, of any kind)`);
  console.log(`${fail ? 'FAILED' : 'ok'}: ${n} venues; of the ${famN} that count ${badV} with a person out of reach or a way through a fitting (none allowed), ${normV} against a norm of the plan (at most ${Math.round(NORM * 100)} %), ${Math.round((performance.now() - t0) / 1000)} s`);
  process.exit(fail ? 1 : 0);
}
