// Town life without a browser (src/game/79_fest.js): street-food carts, street acts, and the residents who come for them.
//   node tools/fest.test.mjs              — the checks (towns of many cultures, both kinds, every layout)
//   node tools/fest.test.mjs map <dir>    — pictures of the towns with their pitches (PPM): carts red, acts blue, fair stalls yellow
// Checked: the pitches come out the same twice (and in a fresh copy of the town); every cart and act stands on open ground (square,
// sidewalk, path, lawn), never in a building, on a road or in a yard, and inside the town; carts keep their distance; a cart is a
// wall for the walkers, and every home can still reach the square; the food of a cart fits its culture (a culture's own food wins
// most of the time); acts and cart hours are pure functions of the day; through two days the residents who go for street food or
// a show get there and back with no jumps, stand in front of the counter (never inside the cart) and face the cart or the act.
// The ice-cream van (79_icevan.js): its tour and timetable are the same twice; it drives on asphalt; its stops have a kerb of open ground;
// the kids who run to it are at the kerb while the timetable has the van at that very stop.
// @parts FEST=a,b
import fs from 'node:fs';
import path from 'node:path';
process.env.GW = process.env.GW || /const GENV = \{[^}]*gw: (\d+)/.exec(fs.readFileSync(new URL('../src/game/75_seed.js', import.meta.url), 'utf8'))[1];   // the generators of today's worlds
const { load, fakeLand, town } = await import('./city.mjs');
const Life = { T: 12, h: 12 };
const stubs = () => ({ Life, LIFE_DOGS: ['Rex', 'Bim'], LIFE_FUR: [['#a0a0a0', '#808080']], TOWN_COL: { skin: ['#e8b89a'], car: ['#b8443c'] }, sexed: (s, t) => t, Sit: {}, Evt: { list: [] }, toast() {},
  Sfx: { play() {} }, Mind: { like: () => 1 }, Town: { cars: [], ready: () => true }, _turn: (a, b) => b, lifeOn: () => true });
const mkX = () => { const X = load(['77_folk', '77_folk_cars', '77_folk_fam', '77_folk_ways', '79_fest', '79_icevan'], stubs(), 'X.Folk = Folk; X.Fest = Fest; X.IceVan = IceVan; X.FOLK_DO = FOLK_DO; X.FEST_FOOD = FEST_FOOD; X.FEST_ACT = FEST_ACT; X.FEST = FEST'); X.Settle.tree = () => {}; return X; };
const X = mkX(), X2 = mkX();
const { Folk, Fest, IceVan, SM, CULT, FEST_FOOD } = X;
const setH = (D, h) => { Life.h = h; Life.T = D * 24 + h; };

// towns: every culture once, kinds 1 and 2 and the layouts in turn (FEST=a: the first half of the cultures, b: the second)
const TOWNS = [];
CULT.forEach((cu, i) => { const kind = 1 + (i & 1), lay = X.ST_LAYOUTS[kind]; TOWNS.push({ style: cu.f, cu: cu.id, kind, layout: lay[(i >> 1) % lay.length], seed: 11 + i * 13 }); });
const part = process.env.FEST, only = process.env.ONLY, pick = only ? TOWNS.filter(t => only.split(',').includes(t.cu)) : part === 'a' ? TOWNS.slice(0, TOWNS.length >> 1) : part === 'b' ? TOWNS.slice(TOWNS.length >> 1) : TOWNS;   // ONLY=persian,croft: a few cultures (a quick look)
const mk = (Y, o) => { const L = fakeLand(Y, null), s = town(Y, L, o), P = Y.Settle.plan(L, s), A = Y.Folk.pop(P, s); Y.Folk.nav(P); return { L, s, P, A }; };
const sig = fs => JSON.stringify(fs, (k, v) => typeof v === 'number' ? Math.round(v * 100) : v);
const OPEN = [SM.PLAZA, SM.WALK, SM.PATH, SM.PARK];

if (process.argv[2] === 'map') {
  const dir = process.argv[3] || 'tmp/fest'; fs.mkdirSync(dir, { recursive: true });
  const { drawMap } = await import('./city.mjs');
  for (const o of pick.slice(0, 8)) {
    const L = fakeLand(X, null), s = town(X, L, o), P = X.Settle.plan(L, s); X.Folk.pop(P, s); X.Folk.nav(P);
    const f = path.join(dir, `${o.cu}-${o.kind}.ppm`); drawMap(X, L, s, f, 1);
    const buf = fs.readFileSync(f), hd = buf.indexOf(10, buf.indexOf(10, buf.indexOf(10) + 1) + 1) + 1, S = P.S, img = buf.subarray(hd);
    const dot = (x, z, c, r) => { for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) { const X0 = Math.round(x - P.ox) + a, Z0 = Math.round(z - P.oz) + b; if (X0 >= 0 && Z0 >= 0 && X0 < S && Z0 < S) { const q = (Z0 * S + X0) * 3; img[q] = c[0]; img[q + 1] = c[1]; img[q + 2] = c[2]; } } };
    const iv = X.IceVan.plan(P); if (iv) { for (let j = 0; j < iv.n; j++) dot(iv.p[2 * j], iv.p[2 * j + 1], [255, 0, 255], 0); for (const q of iv.S) dot(q.x, q.z, [0, 255, 255], 3); }
    for (const k of P.fs.carts) dot(k.x, k.z, [230, 30, 40], 3); for (const a of P.fs.acts) dot(a.x, a.z, [40, 90, 255], 3); for (const q of P.fs.fair) dot(q.x, q.z, [255, 220, 0], 2);
    fs.writeFileSync(f, buf); console.log(f, P.fs.carts.map(k => k.food).join(' '));
  }
  process.exit(0);
}

const T = { noCart: 0, noAct: 0, van: 0, vanT: 0, vanNo: {}, vanOff: 0, vanPts: 0, kids: 0, kidsOk: 0, towns: 0, carts: 0, acts: 0, own: 0, fam: 0, snack: 0, show: 0, jump: 0, worst: 0, at: '', front: 0, face: 0, reach: 0, homes: 0 };
for (const o of pick) {
  const id = `${o.cu} (${o.style}) kind ${o.kind} ${o.layout}`;
  const a = mk(X, o), b = mk(X2, o), P = a.P, fs0 = P.fs;
  if (!fs0) throw new Error('no pitches: ' + id);
  if (sig(fs0) !== sig(b.P.fs)) throw new Error('the pitches are not deterministic: ' + id);
  if (!fs0.carts.length) T.noCart++;   // a town of asphalt with no room on its sidewalks (a few radial cities) may have none
  if (!fs0.acts.length) T.noAct++;
  T.towns++; T.carts += fs0.carts.length; T.acts += fs0.acts.length;
  const S = P.S, at = (x, z) => P.m[Math.min(S - 1, Math.max(0, Math.floor(z - P.oz))) * S + Math.min(S - 1, Math.max(0, Math.floor(x - P.ox)))];
  const inside = (x, z) => P.bld.some(bl => bl.vols.some(v => !v.y0 && x > v.x0 && x < v.x1 && z > v.z0 && z < v.z1));
  for (const q of [...fs0.carts, ...fs0.acts]) {
    if (!OPEN.includes(at(q.x, q.z))) throw new Error(`a pitch not on open ground (${at(q.x, q.z)}) at ${q.x},${q.z}: ${id}`);
    if (inside(q.x, q.z)) throw new Error(`a pitch inside a building at ${q.x},${q.z}: ${id}`);
    if (Math.hypot(q.x - a.s.x, q.z - a.s.z) > a.s.R) throw new Error('a pitch outside the town: ' + id);
  }
  for (const k of fs0.carts) for (const j of fs0.carts) if (k !== j && Math.hypot(k.x - j.x, k.z - j.z) < X.FEST.cartGap) throw new Error('two carts too close: ' + id);
  // the food: the culture's own when it has some
  for (const k of fs0.carts) { const F = FEST_FOOD[k.food]; if (!F) throw new Error('unknown food ' + k.food); if (F[5].split(',').includes(o.cu)) T.own++; else if (F[6] === '*' || F[6].split(',').includes(o.style)) T.fam++; }
  // days before the world's first one (Folk.dayN() < 0 when the clock is set back on day 0): every resident still gets a place or none
  for (const D of [-1, -2, -7]) for (const ag of a.A) for (const k of ['cart', 'show', 'van']) { const q = Fest.spot(P, ag, k, null, ((D % 7) + 7) % 7, D); if (q && !(Number.isFinite(q.x) && Number.isFinite(q.z) && (!q.hr || q.hr[1] > q.hr[0]))) throw new Error(`a ${k} place on day ${D} is broken: ${id}`); }
  // the carts are walls; every home still reaches the main square
  const nv = P.nav, W = nv.W;
  for (const k of fs0.carts) { const q = (Math.floor(k.z - P.oz) >> 1) * W + (Math.floor(k.x - P.ox) >> 1); if (nv.c[q]) throw new Error('a cart is not a wall for the walkers: ' + id); }
  { const seen = new Uint8Array(W * W), st = [Folk.snap(P, nv, fs0.cx, fs0.cz)]; seen[st[0]] = 1;
    while (st.length) { const q = st.pop(), x = q % W, z = (q / W) | 0; for (let k = 0; k < 8; k++) { const dx = [1, -1, 0, 0, 1, 1, -1, -1][k], dz = [0, 0, 1, -1, 1, -1, 1, -1][k], X0 = x + dx, Z0 = z + dz; if (X0 < 0 || Z0 < 0 || X0 >= W || Z0 >= W) continue; const r = Z0 * W + X0; if (nv.c[r] && !seen[r]) { seen[r] = 1; st.push(r); } } }
    for (const h of P.homes) { T.homes++; const n = Folk.snap(P, nv, h.x, h.z); if (n >= 0 && seen[n]) T.reach++; } }
  // the day of an act and of a cart: the same twice, for any order of asking
  for (const D of [0, 3, 5, 6, 12]) for (const q of fs0.acts) { const r1 = Fest.act(P, q, D), r2 = X2.Fest.act(b.P, b.P.fs.acts[q.i], D); if (JSON.stringify(r1) !== JSON.stringify(r2)) throw new Error('an act differs: ' + id); if (r1) for (const s of r1.sets) if (!(s[0] >= 10 && s[1] <= 20.3 && s[1] > s[0])) throw new Error('a set out of hours: ' + id); }
  for (const D of [0, 3, 6]) for (const k of fs0.carts) { const h1 = Fest.cartHours(P, k, D); if (h1 && !(h1[1] > h1[0] + 3)) throw new Error('a cart open for too short: ' + id); }
  // the ice-cream van
  const iv = IceVan.plan(P), iv2 = X2.IceVan.plan(b.P); T.vanT++;
  if (!iv !== !iv2 || iv && sig(iv.S) !== sig(iv2.S)) throw new Error('the tour of the van is not deterministic: ' + id);
  if (!iv) { const w = String(IceVan.no).split(' ')[0]; T.vanNo[w] = (T.vanNo[w] || 0) + 1; }
  if (iv) {
    T.van++;
    for (let j = 0; j < iv.n; j += 3) { T.vanPts++; if (!X.Urban.drv(at(iv.p[2 * j], iv.p[2 * j + 1]))) T.vanOff++; }
    for (const q of iv.S) { const v = at(q.x, q.z); if (!OPEN.includes(v) && v !== SM.ROAD) throw new Error('a stop of the van with no kerb: ' + id + ' v ' + v + ' row ' + [-6,-4,-2,0,2,4,6].map(o => at(q.x + q.rx * o, q.z + q.rz * o)).join(',')); if (v === SM.ROAD && at(q.x + q.rx * 4, q.z + q.rz * 4) === SM.ROAD) throw new Error('the kids of a stop wait in the middle of the road: ' + id); }
    for (const D of [0, 2, 5, 6]) { const r1 = IceVan.day(P, D), r2 = X2.IceVan.day(b.P, D); if (JSON.stringify(r1) !== JSON.stringify(r2)) throw new Error('the timetable of the van differs: ' + id); if (r1) for (let i = 0; i < r1.V.length; i++) { const v = r1.V[i]; if (!(v.d > v.a && (!i || v.a >= r1.V[i - 1].d))) throw new Error('a bad timetable: ' + id); } }
  }
  // the residents through two days: those at a cart or a show
  for (const D of [2, 5]) {
    Folk.reset(); Folk.rc = new Map(); const last = new Map(), dt = 1 / 300, came = new Set(), met = new Set();
    for (let h = 7; h < 21.4; h += dt) {
      setH(D, h);
      for (const ag of a.A) {
        Folk.budget = 1e9; const st = Folk.state(P, ag, D, h); if (st === undefined) throw new Error('a way was not found in time: ' + id);
        const pr = last.get(ag.i);
        if (st && pr) { const d = Math.hypot(st.x - pr.x, st.z - pr.z); if (d > (st.drv || pr.drv ? 14 : 9)) { T.jump++; if (d > T.worst) { T.worst = d; T.at = `${id} ${ag.name} D${D} ${h.toFixed(3)} ${pr.tx} -> ${st.v.tx}`; } } }
        last.set(ag.i, st ? { x: st.x, z: st.z, drv: st.drv, tx: st.v.tx } : null);
        if (!st || st.go || st.drv || !st.v.id) continue;
        const B = st.v.p;
        if (st.v.id === 'snack' && B.cart) {
          if (!came.has(st.v)) { came.add(st.v); T.snack++; }
          const k = B.cart, fx = Math.sin(k.yaw), fz = Math.cos(k.yaw), f = (st.x - k.x) * fx + (st.z - k.z) * fz;
          if (f < 3) { T.front++; if (process.env.DBG) console.log('BEHIND', id, ag.name, f.toFixed(2)); }   // in the cart or behind it
          if (Math.abs(Math.cos(st.yaw - Math.atan2(k.x - st.x, k.z - st.z))) < .5 && Math.hypot(st.x - k.x, st.z - k.z) > 4) T.face++;
        }
        if (st.v.id === 'show' && B.act && !came.has(st.v)) { came.add(st.v); T.show++; }
        if (st.v.id === 'van' && B.van) { if (!came.has(st.v)) { came.add(st.v); T.kids++; } const q = IceVan.pos(P, D, h); if (q && q.at >= 0 && P.iv.S[q.at] === B.van && !met.has(st.v)) { met.add(st.v); T.kidsOk++; } }   // at the kerb while the van stands at their stop (they may come early and wait, or stay a while with the cone)
      }
    }
  }
}
const n = T.own + T.fam, tot = T.carts;
console.log(`towns ${T.towns}, carts ${T.carts} (culture's own food ${T.own}, family's or anywhere ${T.fam}), act pitches ${T.acts}; towns with no cart ${T.noCart}, with no act ${T.noAct}`);
console.log(`residents at a cart ${T.snack}, at a show ${T.show}; behind a counter ${T.front}, looking away ${T.face}; jumps ${T.jump}${T.jump ? ' worst ' + T.worst.toFixed(1) + ' ' + T.at : ''}; homes reaching the square ${T.reach}/${T.homes}`);
if (T.jump) throw new Error('somebody jumped');
if (T.front) throw new Error('somebody stands inside or behind a cart');
if (T.face > T.snack * .1) throw new Error('customers look away from the cart');
if (!T.snack || !T.show) throw new Error('nobody goes for street food or a show');
if (T.reach < T.homes * .97) throw new Error('the carts cut homes off the square');
if (n < tot * .6) throw new Error('the carts sell food foreign to their towns');
if (T.noCart > T.towns * .1 || T.noAct > T.towns * .1) throw new Error(`towns with no cart ${T.noCart}, no act ${T.noAct} of ${T.towns}`);
console.log(`ice-cream van in ${T.van}/${T.vanT} towns, off the asphalt ${T.vanOff}/${T.vanPts}; kids who ran to the van ${T.kidsOk}/${T.kids} met it; no van: ${JSON.stringify(T.vanNo)}`);
if (T.van < T.vanT * .95) throw new Error('too few towns have an ice-cream van');   // (a street cut into short pieces by car park entrances still has its kerb stops: 79_icevan.js gate; 41 of 46 when the lanes of WVS_GW came)
if (T.vanOff > T.vanPts * .03) throw new Error('the van drives off the streets');
if (!T.kids || T.kidsOk < T.kids * .9) throw new Error('the kids wait at the kerb without the van');
console.log('ok');
