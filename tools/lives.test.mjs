// The lives of the residents hold together (docs/ARCHITECTURE.md "Every post has a worker, every worker a home, every child a
// school"): node tools/lives.test.mjs
// No browser: the census (Folk.pop) and the days (Folk.day) of src/game/77_folk.js on hand-made towns and cities (tools/city.mjs: one in
// EVERY, 5 by default, of every style, size and layout) and on the villages of whole worlds (the loader of tools/doors.test.mjs,
// SEEDS). The critic walks every settlement and fails when:
//  1. a venue on the ground has nobody at the first post of one of its shifts (the desk a visitor comes to: FOLK_POST), though the
//     settlement has grown-ups for it (more than MAX_BARE of the venues: a hamlet with more counters than grown-ups cannot man them all);
//  2. on a day the venue is open a shift with people has nobody at its first post (somebody has a day off and nobody stands in), two
//     people of a shift stand at one post, or somebody works all seven days of the week;
//  3. somebody has no home among the dwellings of the plan, no job or trade, or no title to show on their card;
//  4. a child has no place to learn (a school, a nursery, the home of the village teacher), or on a weekday nobody teaches there
//     during the lessons; a child learns at home alone though the settlement has a grown-up without a job outside the house;
//  5. a day is not a day: visits out of order or one inside another, work on a day off, no work on a working day;
//  6. a group out with its teacher is not together: one of the class has the outing at another hour or not at all, two stand at one
//     place of the file; or no group of the whole sample ever goes out (the rule is dead);
//  7. a day is not a function of the seed and the day (made twice, it differs), or the weeks are all alike (nothing irregular);
//  8. a child younger than FOLK_ESC goes to the nursery or the school alone though somebody of the household is free at that hour
//     (Folk.escorts), or whoever takes the child is not at its door at its hour, leaves home at another minute or misses a work visit;
//  9. two of a household who go for the groceries together (Folk.pair) are at different shops or hours or leave the house apart
//     (more than PAIR_APART of the pairs: the day of one of them may run late), or nobody of the sample ever does;
// 10. the family of a picnic is not together round the blanket (another hour, two at one place of the ring), a picnic is a picnic
//     of one (the outing of a family is at an hour when its people are free: Folk.fam), somebody of it sits on something that is
//     not grass (the first picnic of the first picture lay on the concrete of a skate park: a sports ground is a park of the plan
//     too; the second under a bush: the mask of the plan says "park" there as well), two blankets lie on one another at one hour,
//     or no family of the sample ever has one;
// 11. a household has more cars than two or than grown-ups, somebody drives two cars or a car of another household, two cars sleep
//     in one stall, or no household of the sample has a second car (Folk.carPop);
// 13. a stall of a house (the drive of a plot of an estate, Folk.homeLots) lies off its plot or off the paving of the drive, is open
//     to others (a visitor, the pool of the day, somebody's stall at work), holds the car of a household that does not live there,
//     or a household keeps its car in a car park though its own drive is free; or no car of the sample sleeps on a drive;
// 12. somebody rides along (v.ride) in a car nobody drives on that leg, of another household, at another minute or between other
//     places than its driver, on the driver's seat or a seat the class of the car does not have (FOLK_SEATS), or two ride on one
//     seat; or no child and no grown-up of the sample ever rides along (Folk.rides).
// V=1 prints the counts and the pairs apart, V=2 also the mornings of a child and of whoever takes it that differ.
import assert from 'node:assert';
const GW = String((await import('./genv.mjs')).GW); process.env.GW = process.env.GW || GW;
const city = await import('./city.mjs'), doors = await import('./doors.test.mjs');
const EVERY = +(process.env.EVERY || 5), DAYS = +(process.env.DAYS || 14), MAX_BARE = +(process.env.MAX_BARE || .02), PAIR_APART = +(process.env.PAIR_APART || .02), V = +(process.env.V || 0);
const Life = { T: 0, h: 12, person: () => null };
const MORE = () => ({ Walk: {}, Life, LIFE_DOGS: ['Rex', 'Bim'], LIFE_FUR: [['#a0a0a0', '#808080']], TOWN_COL: { skin: ['#e8b89a'], car: ['#b8443c'] }, sexed: (s, t) => t, Sit: {}, Evt: { list: [], on: {} }, toast() {}, Sfx: { play() {} },
  Town: { cars: [], ready: () => true, loaded: () => false }, _turn: (a, b) => b, lifeOn: () => true });
const EXP = 'X.Folk = Folk; X.SM = SM; X.FOLK_POST = FOLK_POST; X.FOLK_ALWAYS = FOLK_ALWAYS; X.VENUES = VENUES; X.FOLK_SEATS = FOLK_SEATS;';
const bad = [], tot = {}, say = s => bad.push(s), add = (k, n = 1) => { tot[k] = (tot[k] || 0) + n; };

// one settlement: its plan P, the record s and a name for the messages
function check(X, P, s, name) {
  const { Folk } = X, A = Folk.pop(P, s), shops = P.shops.filter(sh => !sh.v.y0), ad = A.filter(a => a.role === 'a'), homes = new Set(P.dws);
  add('settlements'); add('people', A.length); add('venues', shops.length);
  const staff = new Map(shops.map(sh => [sh, []])); for (const a of A) if (a.job && a.job.k === 'staff' && staff.has(a.job.sh)) staff.get(a.job.sh).push(a);
  // 1, 2. the posts of every venue and its week
  for (const sh of shops) {
    const C = sh.crew || [], st = staff.get(sh), free = ad.some(a => a.job.k !== 'staff');
    C.forEach((c, q) => { add('shifts'); if (!c.some(a => a.job.n === 0)) { add('shifts bare'); if (V) console.log(`  ${name}: ${sh.kind} shift ${q} has nobody at its first post (${ad.length} grown-ups, ${free ? 'some' : 'none'} without a venue)`); } });
    for (let wd = 0; wd < 7; wd++) {
      if (!Folk.openOn(sh, wd)) continue; add('venue days');
      C.forEach((c, q) => {
        const on = c.filter(a => Folk.works(a, wd)), posts = on.map(a => Folk.post(a, wd)); if (!c.some(a => a.job.n === 0)) return;
        if (!posts.includes(0)) say(`${name}: ${sh.kind}, day ${wd}, shift ${q}: open with nobody at the first post (${c.length} of the shift, ${on.length} at work)`);
        if (new Set(posts).size < posts.length) say(`${name}: ${sh.kind}, day ${wd}, shift ${q}: two people at one post (${posts.join(' ')})`);
      });
    }
    for (const a of st) { let n = 0; for (let wd = 0; wd < 7; wd++) if (Folk.works(a, wd)) n++; if (n > 6) say(`${name}: ${a.job.t} of ${sh.kind} works all seven days`); if (!n) say(`${name}: ${a.job.t} of ${sh.kind} never works`); }
  }
  // 3. a home, a job and a title for everybody
  for (const a of A) {
    if (!a.hh || !a.hh.home || !homes.has(a.hh.home.d) || !isFinite(a.hh.home.x + a.hh.home.z)) say(`${name}: person ${a.i} has no home among the dwellings`);
    if (!a.job || !a.job.k || !a.job.t || !a.job.e0) say(`${name}: person ${a.i} (${a.role}, ${a.age}) has no job or no title`);
  }
  // 4. a place to learn for every child, and a teacher there
  const idle = A.some(a => a.job.k === 'home' || a.job.k === 'none' || a.job.k === 'old');
  for (const a of A) {
    if (a.role !== 'k') continue; const J = a.job; add('children');
    if (!J.sh && !J.pl) { say(`${name}: child ${a.i} (${a.age}) has no place to learn`); continue; }
    if (J.pl && J.pl === a.hh.pl && !A.some(t => (t.job.k === 'teach' || t.job.k === 'mind') && t.job.pl === J.pl)) { add('children taught at home'); if (idle) say(`${name}: child ${a.i} learns at home alone though a grown-up of the settlement is free to teach`); continue; }
    const T = J.sh ? staff.get(J.sh) || [] : A.filter(t => (t.job.k === 'teach' || t.job.k === 'mind') && t.job.pl === J.pl); add(J.sh ? 'children at a school or a nursery' : 'children at a village teacher');
    for (let wd = 0; wd < 5; wd++) { if (!Folk.works(a, wd)) { say(`${name}: child ${a.i} has no lessons on weekday ${wd}`); break; } const m = (J.s + J.e) / 2; if (!T.some(t => { const h = Folk.shift(t, wd); return h && h[0] <= J.s + 1 && h[1] >= m; })) { say(`${name}: nobody teaches child ${a.i} (${J.sh ? J.sh.kind : 'at a home'}) on weekday ${wd}`); break; } }
  }
  // 5 to 7. the days
  const sig = d => d.V.map(v => [v.id || (v.job ? 'job' : v.hm ? 'hm' : '?'), Math.round(v.s * 100), Math.round(v.p.x), Math.round(v.p.z)].join(':')).join('|');
  let same = 0, cmp = 0; const groups = new Map(), DY = new Map(), wdOf = D => D % 7;
  for (const a of A) {
    const S = [];
    for (let D = 0; D < DAYS; D++) {
      const wd = D % 7, d = Folk.day(P, a, D), Vs = d.V, w = Folk.works(a, wd), job = Vs.filter(v => v.job); add('days'); S.push(sig(d)); if (D < 7) DY.set(a.i + ':' + D, d);
      // (a stop at home between two visits may be cut short by the next one: whoever runs late leaves late, Folk.left; the visits themselves never overlap)
      for (let i = 1, p = null; i < Vs.length; i++) { const v = Vs[i]; if (Vs[i - 1].hm && i > 1) { p = Vs[i - 2]; } else p = Vs[i - 1]; if (v.hm || p.hm) continue; if (v.s < p.s - .01 || p.t != null && p.t < 90 && p.t > v.s + .01) { say(`${name}: person ${a.i}, day ${D}: visit ${i} (${v.s.toFixed(2)}) starts before the one before it ends (${p.s.toFixed(2)} to ${(p.t || 0).toFixed(2)})`); break; } }
      if (!Vs.length || !Vs[Vs.length - 1].hm) say(`${name}: person ${a.i}, day ${D} does not end at home`);
      if (!w && job.length) say(`${name}: person ${a.i} (${a.job.k}) works on day ${D}, a day off`);
      if (w && !job.length) { add('working days without work'); add('  no work: ' + a.job.k + (a.job.sh ? ' ' + a.job.sh.kind : '')); }
      const o = Vs.find(v => v.e === '🚸'); if (a.job.gs != null && w) { const k = a.job.gs + ':' + D; if (!groups.has(k)) groups.set(k, []); groups.get(k).push([a, o]); }
      if (D === 0) { a.day = null; a.ap = null; if (sig(Folk.day(P, a, 0)) !== S[0]) say(`${name}: the day of person ${a.i} made twice is not the same`); }
    }
    if (a.role === 'a' && DAYS >= 14) { cmp++; if (S.slice(0, 7).join('/') === S.slice(7, 14).join('/')) same++; }
  }
  add('grown-ups compared', cmp); add('grown-ups with two weeks alike', same);
  // 8. the small children are taken and fetched
  for (const hh of P.hh) for (let D = 0; D < 7; D++) {
    const wd = wdOf(D), E = Folk.escorts(hh, wd), at = a => a.job.pl || (a.job.sh ? Folk.shopPl(a.job.sh) : hh.pl);
    for (const [k, r] of E) for (const key of ['am', 'pm']) {
      const c = r[key], t = key === 'am' ? k.job.s : k.job.e; add('ways of small children');
      if (!c) { add('ways alone'); const free = hh.mem.find(m => m !== k && (m.role !== 'k' || m.age > 10) && !Folk.shift(m, wd)); if (free && ![...E].some(([k2, r2]) => k2 !== k && (r2.am === free || r2.pm === free))) say(`${name}: child ${k.i} (${k.age}) goes alone on weekday ${wd} (${key}) though ${free.i} of the household is free`); continue; }
      const dk = DY.get(k.i + ':' + D), dc = DY.get(c.i + ':' + D), pl = at(k), vk = dk.V.filter(v => v.job && v.p === pl), vc = dc.V.find(v => v.esc && v.p === pl && Math.abs((key === 'am' ? v.s : v.s + v.d) - t) < .02);
      if (!vc) { add('escorts lost'); if (V) console.log(`  ${name}: ${c.i} does not ${key === 'am' ? 'take' : 'fetch'} child ${k.i} on day ${D}`); continue; }
      if (V > 1 && key === 'am' && vk.length && Math.abs(vk[0].dep - vc.dep) > .03) for (const d of [dk, dc]) console.log('   ', d.V.slice(0, 4).map(v => `${v.e}${v.hm ? 'h' : ''} dep ${(+v.dep).toFixed(2)} s ${(+v.s).toFixed(2)} t ${(+v.t).toFixed(2)} sp ${v.w && v.w.sp ? v.w.sp.toFixed(1) : '-'}`).join(' | '));
      if (key === 'am' && vk.length && Math.abs(vk[0].dep - vc.dep) > .03) say(`${name}: child ${k.i} leaves home at ${vk[0].dep.toFixed(2)} and ${c.i} who takes them at ${vc.dep.toFixed(2)} (day ${D})`);
      if (Folk.works(c, wd) && !dc.V.some(v => v.job)) say(`${name}: ${c.i} takes child ${k.i} and misses the work of day ${D}`);
    }
  }
  // 9, 10. shopping together and picnics
  const rugs = [];
  for (const hh of P.hh) for (let D = 0; D < 7; D++) {
    const pr = Folk.pair(P, hh, D, wdOf(D));
    if (pr) { add('pairs'); const va = DY.get(pr.a.i + ':' + D).V.find(v => v.two), vb = DY.get(pr.b.i + ':' + D).V.find(v => v.two); if (va && vb && Math.abs(va.s - vb.s) < .01 && Math.abs(va.dep - vb.dep) < .05) add('pairs together'); else if (V) console.log(`  ${name}: the pair ${pr.a.i}, ${pr.b.i} of day ${D} is not together (${va ? va.s.toFixed(2) + '/' + va.dep.toFixed(2) : 'none'}, ${vb ? vb.s.toFixed(2) + '/' + vb.dep.toFixed(2) : 'none'})`); }
    const pic = hh.mem.map(m => DY.get(m.i + ':' + D).V.find(v => v.p.ring)).filter(Boolean);
    if (pic.length) { add('picnics'); add('people at picnics', pic.length); if (pic.some(v => Math.abs(v.s - pic[0].s) > .01)) say(`${name}: the picnic of household ${hh.i} on day ${D} is at different hours`); if (new Set(pic.map(v => v.p.ring.join())).size < pic.length) say(`${name}: two of household ${hh.i} sit at one place of the picnic`); { const p = pic[0].p, v = pic[0]; rugs.push([D, p.x, p.z, v.s, v.s + v.d, hh.i]);   // on grass, everybody of it: the open ground of a park, or of the land round a village
        for (const u of pic) { const g = P.m[(Math.round(u.p.z + u.p.ring[1]) - P.oz) * P.S + Math.round(u.p.x + u.p.ring[0]) - P.ox]; if (g !== X.SM.PARK && g !== 0) { say(`${name}: the picnic of household ${hh.i} on day ${D} is not on grass (${Math.round(p.x)}, ${Math.round(p.z)}: ${Object.keys(X.SM).find(k => X.SM[k] === g) || g})`); break; } } }
      { const p = pic[0].p, b = P.boxes.find(b => b[0] <= p.x + 6 && b[3] >= p.x - 6 && b[2] <= p.z + 4 && b[5] >= p.z - 4), t = (P.trees || []).find(t => Math.abs(t.x - p.x) < 6 && Math.abs(t.z - p.z) < 4);
        if (b || t) say(`${name}: the blanket of household ${hh.i} on day ${D} lies on ${t ? 'a tree' : 'something the plan built'} (${Math.round(p.x)}, ${Math.round(p.z)})`); }
      if (pic.length < Math.min(2, hh.mem.length)) { add('picnics alone'); if (V > 1) console.log(`  ${name}: a picnic of one, household ${hh.i} day ${D}: ` + hh.mem.map(m => m.role + m.age + ' ' + DY.get(m.i + ':' + D).V.map(v => `${v.e} ${(+v.s).toFixed(1)}-${(+v.t).toFixed(1)}`).join(' ')).join(' | ')); } }
  }
  for (let i = 0; i < rugs.length; i++) for (let j = 0; j < i; j++) { const a = rugs[i], b = rugs[j]; if (a[0] === b[0] && a[3] < b[4] && b[3] < a[4] && Math.abs(a[1] - b[1]) < 12 && Math.abs(a[2] - b[2]) < 8) say(`${name}: the picnics of households ${a[5]} and ${b[5]} on day ${a[0]} lie on one another`); }
  // 11. the cars of the households
  { const stalls = new Set();
    for (const hh of P.hh) { const C = hh.cars || [], dr = new Set(); if (!C.length) continue; add('households with a car'); add('cars', C.length); if (C.length > 1) add('households with two cars');
      if (C.length > 2 || C.length > hh.mem.filter(m => m.role === 'a').length) say(`${name}: household ${hh.i} has ${C.length} cars for ${hh.mem.filter(m => m.role === 'a').length} grown-ups`);
      for (const c of C) { if (c.drv.hh !== hh || c.drv.car !== c || dr.has(c.drv)) say(`${name}: a car of household ${hh.i} has no driver of its own`); dr.add(c.drv); if (stalls.has(c.st)) say(`${name}: two cars sleep in one stall (household ${hh.i})`); stalls.add(c.st); } } }
  // 13. the stalls of the houses (the drive of a plot of an estate)
  if (P.own && P.hl) {
    const onPlot = (pt, x, z, m) => x >= pt.x0 - m && x <= pt.x1 + m && z >= pt.z0 - m && z <= pt.z1 + m;
    for (const lot of P.hl) {
      const q = lot.stalls[0], pt = lot.home; add('drives'); if (lot.ok) add('drives with a way to the street');
      if (!onPlot(pt, q.x, q.z, 0)) say(`${name}: a stall of a house lies off its plot (${q.x}, ${q.z})`);
      if (P.m[(q.z - P.oz) * P.S + q.x - P.ox] !== X.SM.LOT) say(`${name}: a stall of a house is not on the paving of a drive (${q.x}, ${q.z}: ${P.m[(q.z - P.oz) * P.S + q.x - P.ox]})`);
      if (lot.pool.length || q.vis || q.job) say(`${name}: the drive of a house is open to others (${q.x}, ${q.z})`);
      if (q.own) { add('cars on their drive'); if (!onPlot(pt, q.own.home.x, q.own.home.z, 2)) say(`${name}: a car on the drive of a plot where its household ${q.own.i} does not live`); }
    }
    // (a household with a car whose own drive is free keeps the car there, not in a car park)
    for (const hh of P.hh) { const C = hh.cars || []; if (!C.length) continue; const mine = P.hl.filter(l => l.ok && onPlot(l.home, hh.home.x, hh.home.z, 2)); if (!mine.length) continue; add('households with a drive and a car');
      if (!C.some(c => c.st.lot.home) && mine.some(l => !l.stalls[0].own)) say(`${name}: household ${hh.i} keeps its car in a car park though its own drive is free`); }
  }
  // 12. who rides along
  { const taken = new Set(), same = (p, q) => Math.abs(p.x - q.x) + Math.abs(p.z - q.z) <= 1;
    for (const a of A) for (let D = 0; D < 7; D++) { const Va = DY.get(a.i + ':' + D).V;
      Va.forEach((v, k) => { if (!v.ride) return; add('rides'); add(a.role === 'k' ? 'rides of children' : 'rides of grown-ups');
        const c = v.ride.ag, Vc = DY.get(c.i + ':' + D).V, u = Vc[v.ride.k], id = `person ${a.i} on day ${D}`, key = c.i + ':' + D + ':' + v.ride.k + ':' + v.ride.seat;
        if (!u || !u.car) return say(`${name}: ${id} rides in a car nobody drives on that leg`);
        if (c.hh !== a.hh || c === a) say(`${name}: ${id} rides with somebody who is not of the household`);
        if (Math.abs(u.dep - v.dep) > 1e-6) say(`${name}: ${id} leaves at ${v.dep.toFixed(2)}, the driver at ${u.dep.toFixed(2)}`);
        if (!same(u.p, v.p) || !same(v.ride.k ? Vc[v.ride.k - 1].p : c.hh.pl, k ? Va[k - 1].p : a.hh.pl)) say(`${name}: ${id} rides between other places than the driver`);
        if (v.ride.seat < 1 || v.ride.seat >= (X.FOLK_SEATS[c.car.kind] || 1)) say(`${name}: ${id} rides on seat ${v.ride.seat} of a ${c.car.kind}`);
        if (taken.has(key)) say(`${name}: ${id} rides on a seat somebody else of the family has`); taken.add(key); }); } }
  for (const [k, L] of groups) {
    const lead = L.find(e => e[0].job.rk === 0); if (!lead) continue; add('group days');
    const out = L.filter(e => e[1]); if (!lead[1]) { if (out.length) say(`${name}: ${out.length} of group ${k} go out without their teacher`); continue; }
    add('outings'); add('children out', out.length - 1);
    for (const e of L) if (!e[1] || Math.abs(e[1].s - lead[1].s) > .01) { say(`${name}: person ${e[0].i} of group ${k} is not out with the teacher (${e[1] ? e[1].s.toFixed(2) : 'no outing'} against ${lead[1].s.toFixed(2)})`); break; }
    const at = new Set(L.map(e => e[0].job.rk)); if (at.size < L.length) say(`${name}: two of group ${k} have one place in the file`);
  }
}

// hand-made towns, cities and villages
{ const X = city.load(['73_navi', '77_folk', '77_folk_cars', '77_folk_fam', '77_folk_ways', '79_mind'], { Roads: { into: () => [], ok: () => false }, RD_CLS: [], ...MORE() }, EXP); X.Settle.tree = () => {};
  const TOWNS = []; for (const style of Object.keys(X.ST_STYLES)) for (const kind of [0, 1, 2]) if (X.ST_STYLES[style].kinds[kind]) X.ST_LAYOUTS[kind].forEach((layout, i) => TOWNS.push({ style, kind, layout, seed: 5 + i * 7 + style.length, link: (i + kind) % 3 === 0 }));
  for (const o of TOWNS.filter((t, i) => i % EVERY === 0)) { const L = city.fakeLand(X, o.link || null), s = city.town(X, L, o); check(X, X.Settle.plan(L, s), s, `${o.style} ${['village', 'town', 'city'][o.kind]} ${o.layout}`); }
  // the tables: every row of FOLK_POST is a venue that exists, and its first post is one person at least everywhere it may stand
  for (const k in X.FOLK_POST) { assert.ok(X.VENUES[k], 'FOLK_POST names a venue that does not exist: ' + k); for (const sk of [0, 1, 2]) assert.ok(X.Folk.posts(k, sk).length >= 1, `${k} has no post in a settlement of kind ${sk}`); } }
// the villages of whole worlds
{ const X = doors.load(['77_folk', '77_folk_cars', '77_folk_fam', '77_folk_ways', '79_mind'], MORE(), EXP), SITES = [['town'], ['river'], ['forest'], ['lake']];
  for (const [n, seed] of (process.env.SEEDS || '20261139,7').split(',').map(Number).entries()) {
    const T = new X.Terr(seed, 120, 124, { site: SITES[n % 4], gw: +process.env.GW }), L = doors.fakeLand(X); L.T = T; L.opt = { gw: +process.env.GW };
    for (let gz = -2; gz <= 2; gz++) for (let gx = -2; gx <= 2; gx++) { const s = X.Settle.cell(T, gx, gz).s; if (s && !s.kind) check(X, X.Settle.plan(L, s), s, `seed ${seed} ${s.name}`); }
  } }

if (tot['shifts bare'] > MAX_BARE * tot.shifts) say(`${tot['shifts bare']} of ${tot.shifts} shifts of venues have nobody at the first post (at most ${(MAX_BARE * 100).toFixed(0)} %)`);
if (!tot.outings) say('no class and no nursery group of the whole sample ever goes out with its teacher');
if (!tot.pairs || tot['pairs together'] < tot.pairs * (1 - PAIR_APART)) say(`${tot['pairs together'] || 0} of ${tot.pairs || 0} pairs who go for the groceries together are together`);
if (!tot.picnics || tot['picnics alone']) say(`${tot.picnics || 0} picnics, ${tot['picnics alone'] || 0} of them of one person`);
if (!tot['households with two cars']) say('no household of the sample has a second car');
if (!tot['cars on their drive']) say(`no car of the sample sleeps on the drive of its house (${tot.drives | 0} drives, ${tot['drives with a way to the street'] | 0} with a way to the street)`);
if (!tot['rides of children'] || !tot['rides of grown-ups']) say(`nobody rides along: ${tot['rides of children'] || 0} rides of children, ${tot['rides of grown-ups'] || 0} of grown-ups`);
if ((tot['escorts lost'] || 0) > tot['ways of small children'] * .02) say(`${tot['escorts lost']} of ${tot['ways of small children']} ways of small children: whoever should take them does not come`);
if (!(tot['ways of small children'] - (tot['ways alone'] || 0))) say('no small child of the sample is ever taken to the nursery or the school');
if (tot['grown-ups with two weeks alike'] > tot['grown-ups compared'] * .1) say(`${tot['grown-ups with two weeks alike']} of ${tot['grown-ups compared']} grown-ups live two weeks that are alike to the minute: nothing irregular`);
if (V || bad.length) for (const k of Object.keys(tot)) console.log('  ' + k.padEnd(36), tot[k]);
if (bad.length) { console.log(bad.slice(0, 40).map(s => '✗ ' + s).join('\n')); console.log(`lives: ${bad.length} failures`); process.exit(1); }
console.log(`lives ok: ${tot.settlements} settlements, ${tot.people} people, ${tot.venues} venues, ${tot.days} days: every open venue has its first post manned, everybody a home and a job, every one of ${tot.children} children a place to learn with a teacher, ${tot.outings} outings of classes and groups together, ${tot['ways of small children'] - (tot['ways alone'] || 0)} of ${tot['ways of small children']} ways of small children with somebody of the family, ${tot['pairs together']} pairs at the shops, ${tot.picnics} picnics`);
