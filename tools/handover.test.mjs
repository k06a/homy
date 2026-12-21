// A land handed over to another thread is the same land (docs/ARCHITECTURE.md "What a maker is spared it is handed whole"):
// node tools/handover.test.mjs            (SEEDS=20261133,20261140 · V=1 lists what differs)
// A town had towers on the page (their furniture, their lifts, their residents) and other, lower houses in the blocks of the world:
// upper storeys of furniture hung in the air. The plan of a settlement is made by every thread for itself, and two threads made two
// plans: the page's terrain works its road to town out while it is being made (Terr.roadPlan, Terr.mkLink), a worker's terrain is
// spared that work and takes the result (opt.tPre). What the page's making had left behind did not all come along:
//   · the settlements it had asked for on the way were sited on a land whose home street was not decided yet; the worker sited the
//     same cells later, on the finished land, and got other towns in other places (so another railway, another station road, other
//     streets, other houses in every town of the region);
//   · the road to town came without its width and its heights, so no block of the worker's land held it;
//   · the town at its end came as a copy that was no settlement of the worker's land, so the worker's town did not know its avenue.
// No browser: the whole game in a Node vm (tools/gen/load.mjs), the page's land, the message the pool sends of it (LodPool.hello,
// through structuredClone as postMessage does), the land a worker makes of that message (LodPool.serve1). Asked the same questions:
//   1. the road to town is whole on both sides and ends in a settlement of its own land;
//   2. the settlements round the home are the same, whichever thread sites them and in whatever order it comes to them;
//   3. the ground is the same along the road to town and round the home;
//   4. the roads that end in a town are the same, the railways of the regions round the home have the same stations;
//   5. the plans of the towns of the reports are the same: the same houses of the same height in the same places;
//   6. a preview is not the world. The picture of the start screen and a saved game shown before it is entered are made by a terrain
//      that leaves the roads between the settlements out (hole, _fastHz), and the game took over what it had made: the streets of
//      the towns grown with no road coming in, mills and wind farms sited as if no road were there, no airport. The terrain of the
//      game that follows a preview (Terr.left, Terr.adopt: a new game; Land.real: a saved game entered) answers as a terrain that
//      never was one: the ground record of every town, the roads into it, the mills, the wind farms, the airports.
import { game, land } from './gen/lib.mjs';
import { GW } from './genv.mjs';
const W = await game(), gw = +(process.env.GW || GW), V = !!process.env.V, G = W.ST_G;
// the worlds of the two reports (a new game in a town, tools/shots/lib.mjs TOWN) with the towns that differed, and two more kinds of land
// (relief: the landforms a new game has round its home, the start screen's own list: a table land with a canyon, a volcano, a rift.
// They are placed after the road to town is worked out, so the land a town was sited on is not the land of the finished terrain)
const TOWN = { site: 'town', biome: 'meadow', town: 2, relief: ['canyon', 'cave', 'volcano', 'rift', 'sink'], furnish: false, gw };
const LIST = [
  { seed: 20261133, spec: TOWN, at: [-2316, -4190] },
  { seed: 20261140, spec: TOWN, at: [-967, 808], pre: 0 },
  { seed: 987654321, spec: { site: ['town', 'river'], town: 2, furnish: false, gw }, pre: 0 },
  { seed: 7, spec: { site: ['island', 'sea'], town: 2, relief: ['canyon', 'volcano'], furnish: false, gw }, pre: 0 },
].filter(o => !process.env.SEEDS || process.env.SEEDS.split(',').map(Number).includes(o.seed));
const fails = [], ok = (c, m, d) => { if (c) console.log('✓ ' + m); else { fails.push(m); console.log('✗ ' + m + (d ? '\n    ' + d : '')); } };
const ssig = s => !s ? '-' : [s.name, s.kind, s.x, s.z, s.y, s.R, s.style, s.cu || '', s.layout, s.seed].join('/');
const near = (T, x, z) => { let b = null, bd = 1e9; for (let gz = Math.floor(z / G) - 1; gz <= Math.floor(z / G) + 1; gz++) for (let gx = Math.floor(x / G) - 1; gx <= Math.floor(x / G) + 1; gx++) { const s = W.Settle.cell(T, gx, gz).s, d = s ? Math.hypot(s.x - x, s.z - z) : 1e9; if (d < bd) { bd = d; b = s; } } return b; };
const psig = P => {
  let h = 2166136261 >>> 0; for (let i = 0; i < P.m.length; i++) h = Math.imul(h ^ P.m[i], 16777619) >>> 0;
  const B = P.bld.map(b => [b.x0, b.z0, b.x1, b.z1].join(',') + ':' + b.vols.map(v => [v.x0, v.z0, v.x1, v.z1, v.y0, v.h, v.k, v.seed].join(',')).join('+')).sort();
  return { mask: h, n: B.length, top: Math.max(0, ...P.bld.map(b => Math.max(...b.vols.map(v => v.y0 + v.h)))), B };
};
// a record as one number: its numbers and arrays in order, a settlement by its name (one object in one terrain, another in the next)
const dsig = v => { let h = 2166136261 >>> 0, n = 0; const f = x => { h = Math.imul(h ^ (x * 1000 | 0), 16777619) >>> 0; n++; };
  JSON.stringify(v, (k, x) => { if (x && typeof x === 'object' && x.gx !== undefined && x.name) return x.name; if (ArrayBuffer.isView(x)) { for (let i = 0; i < x.length; i++) f(x[i]); return 0; } if (typeof x === 'number') f(x); return Object.prototype.toString.call(x) === '[object Map]' ? [...x] : x; });
  return h.toString(16) + '/' + n; };
// what a terrain says of the land round the home, asked in the order of the list (asking is what fills its caches)
const ASK = {
  'ground records of the towns': (T, g0) => { const a = []; for (let gz = g0 - 2; gz <= g0 + 1; gz++) for (let gx = g0 - 2; gx <= g0 + 2; gx++) { const s = W.Settle.cell(T, gx, gz).s; if (s) a.push(s.name + ':' + dsig(W.Settle.rec(T, gx, gz))); } return a; },
  'roads into the towns': (T, g0) => { const a = []; for (let gz = g0 - 2; gz <= g0 + 1; gz++) for (let gx = g0 - 2; gx <= g0 + 2; gx++) { const s = W.Settle.cell(T, gx, gz).s; if (s && s.kind) a.push(s.name + ':' + W.Roads.into(T, s).map(e => e.r.key).sort().join('+')); } return a; },
  'mills': (T, g0) => { const a = []; for (let gz = g0 - 3; gz <= g0 + 2; gz++) for (let gx = g0 - 3; gx <= g0 + 2; gx++) a.push(gx + ',' + gz + ':' + dsig(T.millOf(gx, gz) || 0)); return a; },
  'wind farms': (T, g0) => { const a = []; for (let gz = g0 - 3; gz <= g0 + 2; gz++) for (let gx = g0 - 3; gx <= g0 + 2; gx++) a.push(gx + ',' + gz + ':' + dsig(T.farmOf(gx, gz) || 0)); return a; },
  'airports': (T, g0) => { const a = []; for (let rz = -2; rz <= 1; rz++) for (let rx = -2; rx <= 1; rx++) { const A = W.Air.ok(T) ? W.Air.site(T, rx, rz) : null; a.push(rx + ',' + rz + ':' + (A ? dsig(W.Air.plainField(A)) : '-')); } return a; },
};
const askAll = (T, g0) => { const o = {}; for (const k in ASK) { T.q = 0; o[k] = ASK[k](T, g0); } return o; };
for (const o of LIST) {
  const who = `seed ${o.seed} ${JSON.stringify(o.spec.site)}`;
  // the page's land, and the worker's made of the message the pool sends
  const A = land(W, Object.assign({ seed: o.seed }, o.spec)).L, TA = A.T;
  // (what the page has made of the settlements so far is not sent here: sharing spares a thread work, it is no source of the world.
  // A thread that was told nothing, or told late, makes the same world by itself)
  const msg = structuredClone(W.LodPool.hello(A, null)); A.pid = 0; msg.st = null;
  W.LodPool.serve1(msg); const B = W.LodPool.gland(msg.id), TB = B.T; W.LodPool.lands.delete(msg.id);
  const g0 = Math.floor(TA.lx / 2 / G);
  // ---- 1. the road to town ----
  {
    const a = TA.link, b = TB.link;
    if (!a) ok(!b, `${who}: no road to town on either side`);
    else {
      const same = !!b && a.x === b.x && a.z0 === b.z0 && a.z1 === b.z1 && a.n === b.n && a.w === b.w && a.sg === b.sg && a.hs === b.hs && !!b.pr && b.pr.length === a.pr.length && a.pr.every((v, i) => v === b.pr[i]);
      ok(same, `${who}: the road to town is handed over whole (its line, its width, its ${a.pr.length} heights)`, b ? `width ${a.w} / ${b.w}, steps ${a.n} / ${b.n}, heights ${b.pr ? b.pr.length : 'none'}` : 'no road');
      ok(!!b && !!b.s && W.Settle.cell(TB, b.s.gx, b.s.gz).s === b.s && ssig(a.s) === ssig(b.s), `${who}: the road to town ends in ${a.s.name}, a settlement of the worker's own land`, b && b.s ? `the worker's cell holds ${ssig(W.Settle.cell(TB, b.s.gx, b.s.gz).s)}` : '');
    }
  }
  // ---- 2. the settlements round the home: the worker comes to them in another order, and knows none from the page but by its making ----
  {
    const R = 3, bad = []; let n = 0;
    for (let gz = g0 + R; gz >= g0 - R - 1; gz--) for (let gx = g0 + R; gx >= g0 - R; gx--) W.Settle.cell(TB, gx, gz);
    for (let gz = g0 - R - 1; gz <= g0 + R; gz++) for (let gx = g0 - R; gx <= g0 + R; gx++) { const a = ssig(W.Settle.cell(TA, gx, gz).s), b = ssig(W.Settle.cell(TB, gx, gz).s); if (a !== '-') n++; if (a !== b) bad.push(`cell ${gx},${gz}: ${a} | ${b}`); }
    ok(!bad.length, `${who}: the same ${n} settlements round the home on both sides`, bad.slice(0, V ? 99 : 3).join('\n    '));
  }
  // ---- 3. the ground ----
  {
    const pts = [], k = TA.link; let bad = 0, first = '';
    if (k) for (let z = k.z0; z >= k.z1; z -= 16) for (const dx of [0, 12, -30]) pts.push([k.x + dx, z]);
    for (let z = -700; z <= 700; z += 100) for (let x = -700; x <= 700; x += 100) pts.push([x, z]);
    for (const [x, z] of pts) {
      TA.q = 0; const ha = TA.at(x, z), la = TA.lk | 0; TB.q = 0; const hb = TB.at(x, z), lb = TB.lk | 0;
      if (!(Math.abs(ha - hb) < 1e-9) || la !== lb) { bad++; first = first || `${x},${z}: ${ha.toFixed(2)}${la ? ' road' : ''} | ${Number(hb).toFixed(2)}${lb ? ' road' : ''}`; }
    }
    ok(!bad, `${who}: the same ground at ${pts.length} places along the road to town and round the home`, `${bad} differ, first at ${first}`);
  }
  // ---- 4. the roads into the towns, the railways ----
  const towns = []; for (let gz = g0 - 2; gz <= g0 + 1; gz++) for (let gx = g0 - 2; gx <= g0 + 2; gx++) { const s = W.Settle.cell(TA, gx, gz).s; if (s && s.kind) towns.push(s); }
  if (o.at) { const s = near(TA, o.at[0], o.at[1]); if (s && !towns.includes(s)) towns.push(s); }
  {
    const bad = []; let n = 0;
    for (const s of towns) {
      const t = W.Settle.cell(TB, s.gx, s.gz).s; if (!t) { bad.push(`${s.name}: no settlement in the worker's cell`); continue; }
      const a = W.Roads.into(TA, s).map(e => e.r.key + ':' + e.end).sort().join(' '), b = W.Roads.into(TB, t).map(e => e.r.key + ':' + e.end).sort().join(' '); n += a ? a.split(' ').length : 0;
      if (a !== b) bad.push(`${s.name}: ${a} | ${t.name}: ${b}`);
    }
    ok(!bad.length, `${who}: the same ${n} roads end in the ${towns.length} towns on both sides`, bad.slice(0, V ? 99 : 3).join('\n    '));
    const rs = T => W.Rail.list(T, (g0 - 3) * G, (g0 - 4) * G, (g0 + 3) * G, (g0 + 2) * G, 0).map(r => r.key + '[' + r.st.map(q => q.name || (q.s && q.s.name)).join(',') + ']').sort().join(' ');
    const a = rs(TA), b = rs(TB);
    ok(a === b, `${who}: the same railways with the same stations (${a ? a.split(' ').length : 0})`, `${a}\n    ${b}`);
  }
  // ---- 5. the plans of the towns of the reports ----
  if (o.at) {
    const s = near(TA, o.at[0], o.at[1]), t = W.Settle.cell(TB, s.gx, s.gz).s;
    const a = psig(W.Settle.plan(A, s)), b = t ? psig(W.Settle.plan(B, t)) : { B: [] };
    const only = a.B.filter(x => !b.B.includes(x)).length;
    ok(a.mask === b.mask && a.B.join(';') === b.B.join(';'), `${who}: ${s.name} is one plan on both sides (${a.n} buildings, the tallest ${a.top})`, `${only} of the page's ${a.n} buildings are not in the worker's ${b.n}; the tallest ${a.top} | ${b.top}`);
  }
  // ---- 6. after a preview ----
  if (o.pre !== 0) {
    const want = askAll(new W.Terr(o.seed, A.lot.sx, A.lot.sz, A.opt), g0);
    const cmp = (T, how) => { const got = askAll(T, g0); for (const k in want) { const d = want[k].filter((v, i) => v !== got[k][i]); ok(!d.length, `${who}: ${how}: the same ${k} (${want[k].length})`, `${d.length} differ: ${d.slice(0, V ? 99 : 2).join(' ')}`); } };
    // a new game: the picture of the start screen was made by a terrain with a hole for the lot, the game's terrain takes what it left
    { const P = new W.Terr(o.seed, A.lot.sx, A.lot.sz, Object.assign({}, A.opt, { hole: 1 })); askAll(P, g0);
      const T = new W.Terr(o.seed, A.lot.sx, A.lot.sz, A.opt); T.adopt(P.left()); cmp(T, 'a game begun after the picture of the start screen');
      ok(!T.link || W.Settle.cell(T, T.link.s.gx, T.link.s.gz).s === T.link.s, `${who}: the road to town ends in a settlement of the terrain that took the preview's over`); }
    // a saved game: its own land was shown on the start screen in the quick mode, then entered
    { const L = land(W, Object.assign({ seed: o.seed }, o.spec)).L; L.T._fastHz = 1; L.opt = Object.assign({}, L.opt, { fastHz: 1 }); askAll(L.T, g0);
      L.real(); ok(!L.T._fastHz && !L.opt.fastHz, `${who}: a saved game entered is no preview any more`); cmp(L.T, 'a saved game entered after its preview'); }
  }
}
if (fails.length) { console.log(`\nhandover: ${fails.length} failed`); process.exit(1); }
console.log('\nhandover: all good');
