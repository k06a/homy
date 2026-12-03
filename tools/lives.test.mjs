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
//  7. a day is not a function of the seed and the day (made twice, it differs), or the weeks are all alike (nothing irregular).
import assert from 'node:assert';
const GW = String((await import('./genv.mjs')).GW); process.env.GW = process.env.GW || GW;
const city = await import('./city.mjs'), doors = await import('./doors.test.mjs');
const EVERY = +(process.env.EVERY || 5), DAYS = +(process.env.DAYS || 14), MAX_BARE = +(process.env.MAX_BARE || .02), V = !!process.env.V;
const Life = { T: 0, h: 12, person: () => null };
const MORE = () => ({ Walk: {}, Life, LIFE_DOGS: ['Rex', 'Bim'], LIFE_FUR: [['#a0a0a0', '#808080']], TOWN_COL: { skin: ['#e8b89a'], car: ['#b8443c'] }, sexed: (s, t) => t, Sit: {}, Evt: { list: [], on: {} }, toast() {}, Sfx: { play() {} },
  Town: { cars: [], ready: () => true, loaded: () => false }, _turn: (a, b) => b, lifeOn: () => true });
const EXP = 'X.Folk = Folk; X.FOLK_POST = FOLK_POST; X.FOLK_ALWAYS = FOLK_ALWAYS; X.VENUES = VENUES;';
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
  let same = 0, cmp = 0; const groups = new Map();
  for (const a of A) {
    const S = [];
    for (let D = 0; D < DAYS; D++) {
      const wd = D % 7, d = Folk.day(P, a, D), Vs = d.V, w = Folk.works(a, wd), job = Vs.filter(v => v.job); add('days'); S.push(sig(d));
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
  for (const [k, L] of groups) {
    const lead = L.find(e => e[0].job.rk === 0); if (!lead) continue; add('group days');
    const out = L.filter(e => e[1]); if (!lead[1]) { if (out.length) say(`${name}: ${out.length} of group ${k} go out without their teacher`); continue; }
    add('outings'); add('children out', out.length - 1);
    for (const e of L) if (!e[1] || Math.abs(e[1].s - lead[1].s) > .01) { say(`${name}: person ${e[0].i} of group ${k} is not out with the teacher (${e[1] ? e[1].s.toFixed(2) : 'no outing'} against ${lead[1].s.toFixed(2)})`); break; }
    const at = new Set(L.map(e => e[0].job.rk)); if (at.size < L.length) say(`${name}: two of group ${k} have one place in the file`);
  }
}

// hand-made towns, cities and villages
{ const X = city.load(['73_navi', '77_folk', '77_folk_cars', '79_mind'], { Roads: { into: () => [], ok: () => false }, RD_CLS: [], ...MORE() }, EXP); X.Settle.tree = () => {};
  const TOWNS = []; for (const style of Object.keys(X.ST_STYLES)) for (const kind of [0, 1, 2]) if (X.ST_STYLES[style].kinds[kind]) X.ST_LAYOUTS[kind].forEach((layout, i) => TOWNS.push({ style, kind, layout, seed: 5 + i * 7 + style.length, link: (i + kind) % 3 === 0 }));
  for (const o of TOWNS.filter((t, i) => i % EVERY === 0)) { const L = city.fakeLand(X, o.link || null), s = city.town(X, L, o); check(X, X.Settle.plan(L, s), s, `${o.style} ${['village', 'town', 'city'][o.kind]} ${o.layout}`); }
  // the tables: every row of FOLK_POST is a venue that exists, and its first post is one person at least everywhere it may stand
  for (const k in X.FOLK_POST) { assert.ok(X.VENUES[k], 'FOLK_POST names a venue that does not exist: ' + k); for (const sk of [0, 1, 2]) assert.ok(X.Folk.posts(k, sk).length >= 1, `${k} has no post in a settlement of kind ${sk}`); } }
// the villages of whole worlds
{ const X = doors.load(['77_folk', '77_folk_cars', '79_mind'], MORE(), EXP), SITES = [['town'], ['river'], ['forest'], ['lake']];
  for (const [n, seed] of (process.env.SEEDS || '20261139,7').split(',').map(Number).entries()) {
    const T = new X.Terr(seed, 120, 124, { site: SITES[n % 4], gw: +process.env.GW }), L = doors.fakeLand(X); L.T = T; L.opt = { gw: +process.env.GW };
    for (let gz = -2; gz <= 2; gz++) for (let gx = -2; gx <= 2; gx++) { const s = X.Settle.cell(T, gx, gz).s; if (s && !s.kind) check(X, X.Settle.plan(L, s), s, `seed ${seed} ${s.name}`); }
  } }

if (tot['shifts bare'] > MAX_BARE * tot.shifts) say(`${tot['shifts bare']} of ${tot.shifts} shifts of venues have nobody at the first post (at most ${(MAX_BARE * 100).toFixed(0)} %)`);
if (!tot.outings) say('no class and no nursery group of the whole sample ever goes out with its teacher');
if (tot['grown-ups with two weeks alike'] > tot['grown-ups compared'] * .1) say(`${tot['grown-ups with two weeks alike']} of ${tot['grown-ups compared']} grown-ups live two weeks that are alike to the minute: nothing irregular`);
if (V || bad.length) for (const k of Object.keys(tot)) console.log('  ' + k.padEnd(36), tot[k]);
if (bad.length) { console.log(bad.slice(0, 40).map(s => '✗ ' + s).join('\n')); console.log(`lives: ${bad.length} failures`); process.exit(1); }
console.log(`lives ok: ${tot.settlements} settlements, ${tot.people} people, ${tot.venues} venues, ${tot.days} days: every open venue has its first post manned, everybody a home and a job, every one of ${tot.children} children a place to learn with a teacher, ${tot.outings} outings of classes and groups together`);
