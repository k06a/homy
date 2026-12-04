// The travelling circus without a browser (src/game/79_circus.js).
//   node tools/circus.test.mjs           — the checks (towns of many cultures, both kinds, every layout)
//   node tools/circus.test.mjs map <dir> — pictures of the towns with the ground of the circus (PPM): the big top red, wagons blue, pen yellow,
//                                          the caravan's ways off the street green (in) and purple (out), its trucks where they stop as dots
// Checked: the ground comes out the same twice; it is free ground of the levelled disc (no building, thing, tree crown or road under the
// big top, its wagons or its pen); enough towns have room for it; the circus week (one town of a circuit a week, shows only while it is
// in town, the big top up from noon of the first day to the morning of the sixth); through a show day the residents who go to the
// circus are in a seat round the ring during their show, face the ring, and get there and back with no jumps; the caravan (79_caravan.js):
// its ways in and out come out the same twice, keep off buildings, yards, things and tree trunks, the rigs stand side by side on the free
// ground of the circus without touching, and they come only on the Wednesday morning and leave on the Monday morning.
// @parts CIRCUS=a,b
import fs from 'node:fs';
import path from 'node:path';
process.env.GW = process.env.GW || /const GENV = \{[^}]*gw: (\d+)/.exec(fs.readFileSync(new URL('../src/game/75_seed.js', import.meta.url), 'utf8'))[1];
const { load, fakeLand, town } = await import('./city.mjs');
const Life = { T: 12, h: 12 };
const stubs = () => ({ Life, LIFE_DOGS: ['Rex', 'Bim'], LIFE_FUR: [['#a0a0a0', '#808080']], TOWN_COL: { skin: ['#e8b89a'], car: ['#b8443c'] }, sexed: (s, t) => t, Sit: {}, Evt: { list: [] }, toast() {},
  Sfx: { play() {} }, Mind: { like: () => 1 }, Town: { cars: [], ready: () => true }, _turn: (a, b) => b, lifeOn: () => true });
const mkX = () => { const X = load(['77_folk', '77_folk_cars', '77_folk_fam', '77_folk_ways', '79_caravan', '79_circus', '79_fest', '79_icevan'], stubs(), 'X.Folk = Folk; X.Fest = Fest; X.Circus = Circus; X.CIRCUS = CIRCUS; X.Caravan = Caravan; X.CARAVAN = CARAVAN; X.HOUR_S = HOUR_S'); X.Settle.tree = () => {}; return X; };
const X = mkX(), X2 = mkX();
const { Folk, Circus, CIRCUS, Caravan, CARAVAN, SM, CULT } = X;
const setH = (D, h) => { Life.h = h; Life.T = D * 24 + h; };
// a circuit of two towns: this one on even circus weeks (the region of a real world comes from its settlement cells)
for (const Y of [X, X2]) Y.Circus.towns = (T, s) => ({ list: [s, { gx: s.gx + 1, gz: s.gz, x: s.x + 400, z: s.z + 150 }], off: 0 });

const TOWNS = [];
CULT.forEach((cu, i) => { const kind = 1 + (i & 1), lay = X.ST_LAYOUTS[kind]; TOWNS.push({ style: cu.f, cu: cu.id, kind, layout: lay[(i >> 1) % lay.length], seed: 11 + i * 13 }); });
const part = process.env.CIRCUS, only = process.env.ONLY, pick = only ? TOWNS.filter(t => only.split(',').includes(t.cu)) : part === 'a' ? TOWNS.slice(0, TOWNS.length >> 1) : part === 'b' ? TOWNS.slice(TOWNS.length >> 1) : TOWNS;
const mk = (Y, o) => { const L = fakeLand(Y, null), s = town(Y, L, o), P = Y.Settle.plan(L, s), A = Y.Folk.pop(P, s); Y.Folk.nav(P); return { L, s, P, A }; };
const sig = v => JSON.stringify(v, (k, x) => typeof x === 'number' ? Math.round(x * 100) : x);
const FREE = [0, SM.FIELD, SM.FIELD2, SM.PARK, 13];

if (process.argv[2] === 'map') {
  const dir = process.argv[3] || 'tmp/circus'; fs.mkdirSync(dir, { recursive: true });
  const { drawMap } = await import('./city.mjs');
  for (const o of pick.slice(0, 8)) {
    const L = fakeLand(X, null), s = town(X, L, o), P = X.Settle.plan(L, s); X.Folk.pop(P, s); X.Folk.nav(P);
    const f = path.join(dir, `${o.cu}-${o.kind}.ppm`); drawMap(X, L, s, f, 1);
    const buf = fs.readFileSync(f), hd = buf.indexOf(10, buf.indexOf(10, buf.indexOf(10) + 1) + 1) + 1, S = P.S, img = buf.subarray(hd);
    const dot = (x, z, c, r) => { for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) { if (a * a + b * b > r * r) continue; const X0 = Math.round(x - P.ox) + a, Z0 = Math.round(z - P.oz) + b; if (X0 >= 0 && Z0 >= 0 && X0 < S && Z0 < S) { const q = (Z0 * S + X0) * 3; img[q] = c[0]; img[q + 1] = c[1]; img[q + 2] = c[2]; } } };
    const cs = Circus.site(P); if (cs) { dot(cs.x, cs.z, [220, 40, 40], CIRCUS.tent); for (const w of cs.wag) dot(w.x, w.z, [40, 80, 220], 4); for (const a of cs.pen) dot(a.x, a.z, [240, 220, 40], 3); }
    const cv = cs && Caravan.plan(P); if (cv) for (const [L, c] of [[cv.A, [40, 200, 60]], [cv.B, [200, 40, 200]]]) for (const w of L) { for (let i = w.o0; i + 3 < w.p.length && i + 2 < w.o1; i += 2) { const n = Math.ceil(Math.hypot(w.p[i + 2] - w.p[i], w.p[i + 3] - w.p[i + 1])); for (let j = 0; j < n; j += 2) dot(w.p[i] + (w.p[i + 2] - w.p[i]) * j / n, w.p[i + 1] + (w.p[i + 3] - w.p[i + 1]) * j / n, c, 1); } dot(w.stop[0], w.stop[1], c, 3); }
    fs.writeFileSync(f, buf); console.log(f, cs ? 'circus ground' : 'no room');
  }
  process.exit(0);
}

const T = { towns: 0, site: 0, seats: 0, away: 0, out: 0, jump: 0, worst: 0, at: '', went: 0, cv: 0, cvNo: {}, offway: 0, offAt: '' };
const GO = [0, SM.FIELD, SM.FIELD2, SM.PARK, 13, SM.ROAD, SM.LINE, SM.LOT, SM.PLAZA, SM.WALK, SM.PATH];
for (const o of pick) {
  const id = `${o.cu} (${o.style}) kind ${o.kind} ${o.layout}`;
  const a = mk(X, o), b = mk(X2, o), P = a.P, s = a.s; T.towns++;
  const cs = Circus.site(P);
  if (sig(cs) !== sig(X2.Circus.site(b.P))) throw new Error('the ground of the circus is not deterministic: ' + id);
  if (!cs) continue; T.site++;
  // free ground: the big top, its wagons and its pen
  const S = P.S, at = (x, z) => P.m[Math.min(S - 1, Math.max(0, Math.floor(z - P.oz))) * S + Math.min(S - 1, Math.max(0, Math.floor(x - P.ox)))];
  const clear = (x, z, r, what) => {
    for (let dz = -r; dz <= r; dz += 2) for (let dx = -r; dx <= r; dx += 2) { if (dx * dx + dz * dz > r * r) continue; const v = at(x + dx, z + dz); if (!FREE.includes(v)) throw new Error(`${what} on ground ${v} at ${Math.round(x + dx)},${Math.round(z + dz)}: ${id}`); }
    for (const bl of P.bld) for (const v of bl.vols) { const qx = Math.max(v.x0, Math.min(x, v.x1)), qz = Math.max(v.z0, Math.min(z, v.z1)); if (Math.hypot(qx - x, qz - z) < r) throw new Error(`${what} in a building: ${id}`); }
    for (const t of P.trees) if (Math.hypot(t.x - x, t.z - z) < r + 2) throw new Error(`${what} on a tree: ${id}`);
    if (Math.hypot(x - s.x, z - s.z) + r > s.R + 8) throw new Error(`${what} off the levelled ground: ${id}`);
  };
  clear(cs.x, cs.z, CIRCUS.tent + 2, 'the big top'); for (const w of cs.wag) clear(w.x, w.z, 6, 'a wagon'); for (const q of cs.pen) clear(q.x, q.z, 4, 'an animal');
  // the week: here on even circus weeks only; shows only while in town; the big top up from noon of day 0 to the morning of day 5
  for (let D = 0; D < 28; D++) {
    const q = Circus.week(D), here = Circus.here(P, D), even = q.W % 2 === 0;
    if (!!here !== even) throw new Error('the circus is in the wrong town on day ' + D + ': ' + id);
    const L = Circus.shows(P, D); if (!even && L.length || even && q.d <= 4 && !L.length || q.d > 4 && L.length) throw new Error('shows on a wrong day ' + D + ': ' + id);
    for (const h of [8, 11, 13, 22]) { const up = Circus.up(P, D, h), want = even && (q.d === 0 ? h >= 12 : q.d < 5 || q.d === 5 && h < 9); if (up !== want) throw new Error(`the big top up=${up} on day ${D} at ${h}: ${id}`); }
  }
  // the caravan: the same ways twice; every way on ground a truck may take, clear of buildings and trunks; the rigs on the ground apart
  const cv = Caravan.plan(P);
  if (sig(cv && cv.A.map(w => w.p)) !== sig((q => q && q.A.map(w => w.p))(X2.Caravan.plan(b.P)))) throw new Error('the ways of the caravan are not deterministic: ' + id);
  if (!cv) T.cvNo[Caravan.no] = (T.cvNo[Caravan.no] || 0) + 1;
  else {
    T.cv++;
    const bad = (x, z) => { const v = at(x, z); if (!GO.includes(v)) return 'ground ' + v; for (const bl of P.bld) for (const q of bl.vols) if (x > q.x0 - 1 && x < q.x1 + 1 && z > q.z0 - 1 && z < q.z1 + 1) return 'a building'; for (const t of P.trees) if (Math.hypot(t.x - x, t.z - z) < 1.5) return 'a tree'; return null; };
    // the way off the street (from the street point to the rows; the streets themselves are the town's own) and the rows
    for (const [nm, L] of [['in', cv.A], ['out', cv.B]]) for (const w of L) for (let i = w.o0; i + 3 < w.p.length && i + 2 < w.o1; i += 2) {
      const p = w.p, n = Math.ceil(Math.hypot(p[i + 2] - p[i], p[i + 3] - p[i + 1]));
      for (let j = 0; j < n; j++) { const x = p[i] + (p[i + 2] - p[i]) * j / n, z = p[i + 1] + (p[i + 3] - p[i + 1]) * j / n, why = bad(x, z); if (why) { T.offway++; if (!T.offAt) T.offAt = `${id} ${nm}: ${why} at ${Math.round(x)},${Math.round(z)}`; if (process.env.DBG) console.log('OFF', nm, i, w.o1, Math.round(x), Math.round(z), 'g', Math.round(cv.g.x), Math.round(cv.g.z), JSON.stringify(Array.from(w.p.slice(i - 2, i + 6)).map(Math.round))); } }
    }
    // the rigs where they stand: a truck (23 cells) and its wagon (21) in a row, 10 wide: on free ground of the circus, apart from each other
    const [ux, uz] = cv.u, rig = (c, dir) => { const L = []; for (let f = -32; f <= 11; f += 2) for (let o = -5; o <= 5; o += 2.5) L.push([c[0] + ux * f * dir + uz * o, c[1] + uz * f * dir - ux * o]); return L; };
    for (const [L, dir] of [[cv.A, -1], [cv.B, 1]]) {
      const pts = L.map(w => rig(w.stop, dir));
      for (const q of pts) for (const [x, z] of q) { if (!FREE.includes(at(x, z))) throw new Error(`a rig stands on ground ${at(x, z)}: ${id}`); if (Math.hypot(x - s.x, z - s.z) > s.R + 6) throw new Error('a rig stands off the levelled ground: ' + id); }
      for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) { const d = Math.hypot(L[i].stop[0] - L[j].stop[0], L[i].stop[1] - L[j].stop[1]); if (d < CARAVAN.lat - .5) throw new Error('two rigs stand on each other: ' + id); }
    }
    for (let D = 0; D < 14; D++) for (const h of [8, 9.5, 11, 12.5, 10.5]) for (let k = 0; k < CARAVAN.n; k++) {
      const q = Circus.week(D), here = Circus.here(P, D), a = Caravan.at(P, D, h, k), want = !!here && (q.d === 0 && h >= CARAVAN.arr + k * CARAVAN.gap / X.HOUR_S && h < 12 || q.d === 5 && h >= 9);
      if (!!a !== want) throw new Error(`the caravan on day ${D} at ${h} rig ${k}: ${!!a}: ${id}`);
    }
  }
  // the residents through a weekday and a weekend day of the circus week
  for (const D of [3, 5].map(d => d + 2)) {
    Folk.reset(); Folk.rc = new Map(); const last = new Map(), dt = 1 / 300, came = new Set(), L = Circus.shows(P, D);
    for (let h = 9; h < 22; h += dt) {
      setH(D, h);
      for (const ag of a.A) {
        Folk.budget = 1e9; const st = Folk.state(P, ag, D, h); if (st === undefined) throw new Error('a way was not found in time: ' + id);
        const pr = last.get(ag.i);
        if (st && pr) { const d = Math.hypot(st.x - pr.x, st.z - pr.z); if (d > (st.drv || pr.drv ? 14 : 9)) { T.jump++; if (d > T.worst) { T.worst = d; T.at = `${id} ${ag.name} D${D} ${h.toFixed(3)}`; } } }
        last.set(ag.i, st ? { x: st.x, z: st.z, drv: st.drv } : null);
        if (!st || st.go || st.drv || st.v.id !== 'circus' || !st.v.p.circus) continue;
        if (!came.has(st.v)) { came.add(st.v); T.went++; }
        const t = L.find(t => h >= t + .05 && h < t + CIRCUS.show - .05); if (t == null) continue;
        const r = Math.hypot(st.x - cs.x, st.z - cs.z); T.seats++;
        if (r < CIRCUS.seat[0] - 1 || r > CIRCUS.seat[1] + 1) { T.out++; if (process.env.DBG) console.log('OUT', id, ag.name, r.toFixed(1)); }
        if (Math.cos(st.yaw - Math.atan2(cs.x - st.x, cs.z - st.z)) < .5) T.away++;
      }
    }
  }
}
console.log(`caravan in ${T.cv}/${T.site} towns with a circus ${JSON.stringify(T.cvNo)}; off its way ${T.offway}${T.offAt ? ' (' + T.offAt + ')' : ''}`);
console.log(`towns ${T.towns}, with ground for the circus ${T.site}; residents who went ${T.went}, seat checks ${T.seats}, out of the rows ${T.out}, looking away ${T.away}; jumps ${T.jump}${T.jump ? ' worst ' + T.worst.toFixed(1) + ' ' + T.at : ''}`);
if (T.site < T.towns * .4) throw new Error('too few towns have room for the circus');
if (T.jump) throw new Error('somebody jumped');
if (T.cv < T.site * .8) throw new Error('too few towns with a circus have a way in for the caravan');
if (T.offway) throw new Error('the caravan leaves its way: ' + T.offAt);
if (!T.went) throw new Error('nobody goes to the circus');
if (T.out > T.seats * .02) throw new Error('the audience is not in its seats during the show');
if (T.away > T.seats * .05) throw new Error('the audience looks away from the ring');
console.log('ok');
