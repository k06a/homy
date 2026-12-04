// The post without a browser (src/game/79_post.js).
//   node tools/post.test.mjs        — the checks (towns of many cultures, both kinds, every layout)
// Checked: the post boxes stand where people walk and cars do not (a walk, a square, a path or the bare ground by a street; never on a
// road, a lawn, in a building or a tree), apart from each other and from
// the carts, stalls and acts, and are walls for the walkers; a town with a post office has its boxes; the residents who post a letter
// stand in front of the slot (never inside the box) and face it; each postman walks the round of his boxes after the doors and gets to
// every one; the post van has a way along the streets (drivable ground) to the kerb by the post office and on out of the town, comes on
// working days only and before anybody fetches a parcel; everybody gets there and back with no jumps.
// @parts POST=a,b
import fs from 'node:fs';
process.env.GW = process.env.GW || /const GENV = \{[^}]*gw: (\d+)/.exec(fs.readFileSync(new URL('../src/game/75_seed.js', import.meta.url), 'utf8'))[1];
const { load, fakeLand, town } = await import('./city.mjs');
const Life = { T: 12, h: 12 };
const stubs = () => ({ Life, LIFE_DOGS: ['Rex', 'Bim'], LIFE_FUR: [['#a0a0a0', '#808080']], TOWN_COL: { skin: ['#e8b89a'], car: ['#b8443c'] }, sexed: (s, t) => t, Sit: {}, Evt: { list: [] }, toast() {},
  Sfx: { play() {} }, Mind: { like: () => 1 }, Town: { cars: [], ready: () => true, pathOf(p) { const x = [], z = []; for (let i = 0; i + 3 < p.length; i += 2) { const k = Math.max(1, Math.round(Math.hypot(p[i + 2] - p[i], p[i + 3] - p[i + 1]))); for (let j = 0; j < k; j++) { x.push(p[i] + (p[i + 2] - p[i]) * j / k); z.push(p[i + 1] + (p[i + 3] - p[i + 1]) * j / k); } } x.push(p[p.length - 2]); z.push(p[p.length - 1]); return { x, z, n: x.length }; } }, _turn: (a, b) => b, lifeOn: () => true });
const mkX = () => { const ST = stubs(), X = load(['77_folk', '77_folk_cars', '77_folk_fam', '77_folk_ways', '79_caravan', '79_circus', '79_fair', '79_fest', '79_icevan', '79_post'], ST, 'X.Folk = Folk; X.Fest = Fest; X.Post = Post; X.POST = POST; X.Circus = Circus; X.Urban = Urban; X.setG = (k, v) => { globalThis[k] = v; }'); X.Settle.tree = () => {}; X.ST = ST;
  X.Circus.towns = (T, s) => ({ list: [{ gx: s.gx + 1, gz: s.gz, x: s.x + 400, z: s.z + 150 }], off: 0 });   // the circus is away (circus.test)
  return X; };
const X = mkX();
const { Folk, Fest, Post, POST, SM, CULT, Urban } = X;
const setH = (D, h) => { Life.h = h; Life.T = D * 24 + h; };
const TOWNS = [];
CULT.forEach((cu, i) => { const kind = 1 + (i & 1), lay = X.ST_LAYOUTS[kind]; TOWNS.push({ style: cu.f, cu: cu.id, kind, layout: lay[(i >> 1) % lay.length], seed: 11 + i * 13 }); });
const part = process.env.POST, only = process.env.ONLY, pick = only ? TOWNS.filter(t => only.split(',').includes(t.cu)) : part === 'a' ? TOWNS.slice(0, TOWNS.length >> 1) : part === 'b' ? TOWNS.slice(TOWNS.length >> 1) : TOWNS;
const mk = (Y, o) => { const L = fakeLand(Y, null), s = town(Y, L, o), P = Y.Settle.plan(L, s), A = Y.Folk.pop(P, s); Y.Folk.nav(P); return { L, s, P, A }; };

const T = { towns: 0, po: 0, box: 0, full: 0, van: 0, offRoad: 0, pts: 0, letter: 0, front: 0, inside: 0, away: 0, men: 0, rounds: 0, missed: 0, reached: 0, parcel: 0, early: 0, jump: 0, worst: 0, at: '', no: {} };
for (const o of pick) {
  const id = `${o.cu} (${o.style}) kind ${o.kind} ${o.layout}`;
  const a = mk(X, o), P = a.P, s = a.s; T.towns++;
  const fs1 = Fest.site(P), B = fs1.pb, po = Post.office(P); if (!po) continue; T.po++; T.box += B.length; if (B.length === POST.box[s.kind]) T.full++;
  if (!B.length) throw new Error('a town with a post office and no post box: ' + id);
  // the boxes: on a walk or a square, no building, tree, cart, stall or act; apart; walls of the walking grid
  const S = P.S, cell = (x, z) => P.m[Math.min(S - 1, Math.max(0, Math.floor(z - P.oz))) * S + Math.min(S - 1, Math.max(0, Math.floor(x - P.ox)))], nv = P.nav;
  for (const b of B) {
    for (let u = -1; u <= 1; u++) for (let w = -1; w <= 1; w++) { const v = cell(b.x + u, b.z + w); if (![SM.WALK, SM.PLAZA, SM.PATH, 0].includes(v)) throw new Error(`a post box on ground ${v}: ${id}`); }
    for (const bl of P.bld) for (const v of bl.vols) if (b.x > v.x0 - 1 && b.x < v.x1 + 1 && b.z > v.z0 - 1 && b.z < v.z1 + 1 && v.y0 < 12) throw new Error('a post box in a building: ' + id);
    for (const t of P.trees) if (Math.hypot(t.x - b.x, t.z - b.z) < 3) throw new Error('a post box on a tree: ' + id);
    if (nv.c[(Math.floor(b.z - P.oz) >> 1) * nv.W + (Math.floor(b.x - P.ox) >> 1)]) throw new Error('a post box the walkers go through: ' + id);
    for (const q of B) if (q !== b && Math.hypot(q.x - b.x, q.z - b.z) < POST.gap) throw new Error('two post boxes side by side: ' + id);
    for (const k of fs1.carts.concat(fs1.fair, fs1.acts)) if (Math.hypot(k.x - b.x, k.z - b.z) < 9) throw new Error('a post box on a cart, a stall or an act: ' + id);
  }
  // the van: a way along drivable ground to the kerb by the post office and on out of the town
  const pv = Post.plan(P);
  if (pv) {
    T.van++; const p = pv.path; if (Math.hypot(p.x[pv.st] - po.x, p.z[pv.st] - po.z) > 86) throw new Error('the post van stops far from the post office: ' + id);
    for (let i = 0; i < p.n; i += 2) { T.pts++; let ok = false; for (let u = -2; u <= 2 && !ok; u++) for (let w = -2; w <= 2 && !ok; w++) ok = Urban.drv(cell(p.x[i] + u, p.z[i] + w)); if (!ok) T.offRoad++; }
    let wd = 0; for (let D = 0; D < 7; D++) if (Post.van(P, D)) wd++; if (wd !== 6) throw new Error(`the post van comes ${wd} days a week: ${id}`);
    // the van as a vehicle near the player (Post.drive): put on the streets on its way out of the town (it has left the post office, the
    // end of its way is its only stop left) it stays until it stands at that end and nobody looks. It was taken away the frame
    // after it was put there and put there again, every other frame, 240 cells from the player (roadin.test, a town of the sizes by rank)
    { const TW = X.ST.Town, v0 = Post.van(P, 0), h = v0.tl + 2 / 3600, a = Post.vs(P, 0, h);
      if (a && a.go) {
        const q = Math.min(a.s, p.n - 41) | 0, me = { x: p.x[q] + 200, y: s.y, z: p.z[q] };
        TW.cars.length = 0; TW.addRoute = (kind, path, st, stops) => { const c = { kind, x: path.x[st | 0], z: path.z[st | 0], v: 1, units: [], route: { path, s: st, stops, i: 0, at: 0 } }; TW.cars.push(c); return c; };
        X.setG('Walk', { cam: null, p: me }); Post.key = null; Post.car = null; Post.done = null; T.drive = (T.drive || 0) + 1;
        Post.drive(me, P, 0, h); const c = TW.cars[0]; if (!c) throw new Error('the post van is not put on the streets on its way out: ' + id);
        for (let k = 0; k < 5; k++) Post.drive(me, P, 0, h + k / 3600); if (TW.cars[0] !== c || TW.cars.length !== 1) throw new Error('the post van on its way out of the town is taken away before it gets to the end of its way: ' + id);
        c.route.s = c.route.stops[0].s; c.route.at = 1; Post.drive(me, P, 0, h + 1 / 60); if (TW.cars.length) throw new Error('the post van stays at the end of its way with nobody looking: ' + id);
        delete TW.addRoute; X.setG('Walk', undefined); Post.clear(); Post.key = null;
      } }
  } else T.no[Post.no] = (T.no[Post.no] || 0) + 1;
  // a working day: letters, the postman's round, parcels
  const D = 8, v = Post.van(P, D), men = a.A.filter(g => g.job && g.job.k === 'mail');
  T.men += men.length; const mine = new Map(); for (const g of men) { const R = Post.round(P, g); T.rounds += R.length; mine.set(g.i, new Set(R)); }
  for (const b of B) if (men.length && !men.some(g => mine.get(g.i).has(b))) throw new Error('a post box nobody empties: ' + id);
  Folk.reset(); Folk.rc = new Map(); const last = new Map(), dt = 1 / 240, got = new Set(), came = new Set();
  for (let h = 7; h < 20; h += dt) {
    setH(D, h);
    for (const ag of a.A) {
      Folk.budget = 1e9; const st = Folk.state(P, ag, D, h); if (st === undefined) throw new Error('a way was not found in time: ' + id);
      const pr = last.get(ag.i);
      if (st && pr) { const d = Math.hypot(st.x - pr.x, st.z - pr.z); if (d > (st.drv || pr.drv ? 14 : 9)) { T.jump++; if (d > T.worst) { T.worst = d; T.at = `${id} ${ag.name} ${h.toFixed(3)}`; } } }
      last.set(ag.i, st ? { x: st.x, z: st.z, drv: st.drv } : null);
      if (!st || st.go || st.drv) continue; const p = st.v.p;
      if (p && p.pbox) {
        const b = p.pbox, d = Math.hypot(st.x - b.x, st.z - b.z);
        if (st.v.id === 'letter' && !came.has(st.v)) { came.add(st.v); T.letter++; }
        if (d < 1.4) T.inside++; else T.front++;
        if (Math.cos(st.yaw - Math.atan2(b.x - st.x, b.z - st.z)) < .3) T.away++;
        if (ag.job && ag.job.k === 'mail' && d < 4) got.add(b);
      }
      if (st.v.id === 'parcel' && !came.has(st.v)) { came.add(st.v); T.parcel++; if (!v || st.v.s < v.tl) T.early++; }
    }
  }
  for (const g of men) for (const b of mine.get(g.i)) { if (got.has(b)) T.reached++; else T.missed++; }
}
console.log(`towns ${T.towns}, with a post office ${T.po}: boxes ${T.box} (all of them ${T.full}), van ${T.van} ${JSON.stringify(T.no)} (way points ${T.pts}, off the streets ${T.offRoad}); letters ${T.letter} (in front ${T.front}, inside ${T.inside}, looking away ${T.away}); postmen ${T.men}, boxes on their rounds ${T.rounds}, emptied ${T.reached}, missed ${T.missed}; parcels ${T.parcel} (before the van ${T.early}); jumps ${T.jump}${T.jump ? ' worst ' + T.worst.toFixed(1) + ' ' + T.at : ''}`);
if (T.jump) throw new Error('somebody jumped');
if (T.inside) throw new Error('somebody stands inside a post box');
if (T.away > T.front * .05) throw new Error('the people at a post box look away from it');
if (T.missed) throw new Error('a postman did not get to a box of his round');
if (T.letter < T.po * 2) throw new Error('too few people post letters');
if (T.van < T.po * .7) throw new Error('too few towns have a way for the post van');
if (T.offRoad > T.pts * .02) throw new Error('the post van drives off the streets');
if (T.van && !T.drive) throw new Error('no van was followed on its way out of a town');
if (T.early) throw new Error('a parcel fetched before the van came');
if (T.po && T.parcel < T.van) throw new Error('too few parcels fetched');
console.log('ok');
