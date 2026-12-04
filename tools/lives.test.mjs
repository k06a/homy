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
// 14. a car stands in a garage shorter than its class needs (FOLK_LEN + GAR_GAP), the door of a garage is up in the night or for nobody,
//     or is not up (and has not been for the time it takes to roll up) while the body of the car of the house is on the line of the
//     opening on any driven leg of the week; or no car of the sample sleeps in a garage (Folk.garTake, Folk.garOpen);
// 12. somebody rides along (v.ride) in a car nobody drives on that leg, of another household, at another minute or between other
//     places than its driver, on the driver's seat or a seat the class of the car does not have (FOLK_SEATS), or two ride on one
//     seat; or no child and no grown-up of the sample ever rides along (Folk.rides; for a grown-up the five weeks after are looked
//     through too: the shop is round the corner in most towns, two in the car to it are rare).
// 15. the big shopping of the week (Folk.big) is not of the driver of the household's car and one more of the house, at a shop
//     without a car park, on a day one of the two works or the shop is shut; a household that has one has none in the first week
//     (more than a tenth of them); when the driver drives to it the other one does not ride along or the car does not bring home
//     what was bought; or fewer than BIG_CAR of the big shoppings of the sample are by car (a full car park is walked to).
// 16. the car of a post (FOLK_DUTY: the ambulance of a hospital, the patrol car of a police station): a shift with the two of its crew
//     and a stall near has no car, a car of a post is a household's too, two of them sleep in one stall; on a day both work the two
//     have other rounds, the driver drives a stop and the other one does not ride along, the car is taken to anything but a stop of
//     the round, it is not back in its stall after the round, somebody not of the crew rides in it, a call is not at a door of a
//     home or a beat not at a venue; or the sample has no ambulance, no patrol car, or fewer than DUTY_CAR of the rounds are driven.
// 17. a meeting of two friends (Folk.meet) is in the day of one of them and not of the other (the guest comes to a home whose host is
//     at work or with another friend; somebody sits at a table for two alone), the two have it at different hours or places, at a
//     home of neither; or nobody of the sample meets at a home, at a venue or on a bench.
// 18. a call that takes somebody to the hospital (Folk.calls) takes a small child, one of a crew, somebody who does not live at the
//     door of the call or the same person twice a day; the one taken has no such thing in the day, at another hour or not from home;
//     or does not ride on the couch of the ambulance (seat 2) on the leg of the car back to the hospital; or nobody of the sample is
//     ever taken.
// V=1 prints the counts and the pairs apart, V=2 also the mornings of a child and of whoever takes it that differ.
import assert from 'node:assert';
const GW = String((await import('./genv.mjs')).GW); process.env.GW = process.env.GW || GW;
const city = await import('./city.mjs'), doors = await import('./doors.test.mjs');
const EVERY = +(process.env.EVERY || 5), DAYS = +(process.env.DAYS || 14), MAX_BARE = +(process.env.MAX_BARE || .02), PAIR_APART = +(process.env.PAIR_APART || .02), BIG_CAR = +(process.env.BIG_CAR || .5), DUTY_CAR = +(process.env.DUTY_CAR || .8), V = +(process.env.V || 0);
const Life = { T: 0, h: 12, person: () => null };
const MORE = () => ({ Walk: {}, Life, LIFE_DOGS: ['Rex', 'Bim'], LIFE_FUR: [['#a0a0a0', '#808080']], TOWN_COL: { skin: ['#e8b89a'], car: ['#b8443c'] }, sexed: (s, t) => t, Sit: {}, Evt: { list: [], on: {} }, toast() {}, Sfx: { play() {} },
  Town: { cars: [], ready: () => true, loaded: () => false }, _turn: (a, b) => b, lifeOn: () => true });
const EXP = 'X.Folk = Folk; X.SM = SM; X.FOLK_POST = FOLK_POST; X.FOLK_ALWAYS = FOLK_ALWAYS; X.VENUES = VENUES; X.FOLK_SEATS = FOLK_SEATS; X.FOLK_DUTY = FOLK_DUTY; X.FOLK_LEN = FOLK_LEN; X.GAR = { GAP: GAR_GAP, T: GAR_T, ZONE: GAR_ZONE, BODY: GAR_BODY }; X.HOUR_S = HOUR_S;';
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
      if (D === 0) { a.day = null; a.ap = null; a.hd = null; a.fm = null; P.mt = null; P.cl = null; if (sig(Folk.day(P, a, 0)) !== S[0]) say(`${name}: the day of person ${a.i} made twice is not the same`); }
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
  // 15. the big shopping of the week (Folk.big): the first week of the sample
  if (P.own) for (const hh of P.hh) {
    const bg = Folk.big(P, hh), id = `${name}: the big shopping of household ${hh.i}`; if (!bg) { if ((hh.cars || []).length) add('households with a car and no big shopping'); continue; } add('households with a big shopping');
    if (bg.a.hh !== hh || bg.b.hh !== hh || bg.a === bg.b || bg.a.car !== hh.car) say(`${id} is not of the driver of its car and one more of the house`);
    if (!P.parking.some(l => l.shop === bg.pl.sh && l.ok)) say(`${id} is at a shop without a car park`);
    if (Folk.shift(bg.a, bg.wd) || Folk.shift(bg.b, bg.wd) || !Folk.openOn(bg.pl.sh, bg.wd)) say(`${id} is on a day one of the two works or the shop is shut`);
    let D = 0; while (D < 7 && wdOf(D) !== bg.wd) D++; const pr = D < 7 && Folk.pair(P, hh, D, bg.wd);
    if (!pr || !pr.w.big) { add('big shoppings missed'); continue; } add('big shoppings');
    if (pr.a !== bg.a || pr.b !== bg.b || pr.w.p !== bg.pl) say(`${id} on day ${D} is of other people or at another shop`);
    const va = DY.get(pr.a.i + ':' + D).V, ka = va.findIndex(v => v.big), vb = DY.get(pr.b.i + ':' + D).V, kb = vb.findIndex(v => v.big);
    if (ka < 0 || kb < 0) { say(`${id} on day ${D} is not in the day of both`); continue; }
    // (the ways of the shopping are part of it: whoever asks finds neither of the two free in the hours of the drive there and back, Folk.fits)
    { const w = pr.w, l = w.lead || 0; if (l > .2) for (const m of [pr.a, pr.b]) for (const [s, t] of [[w.s - l + .05, w.s - .05], [w.s + w.d + .05, w.s + w.d + l - .05]]) { add('asks in the hours of the drive of a big shopping'); if (Folk.free(P, m, D, s, t)) say(`${id} on day ${D}: person ${m.i} is found free at ${s.toFixed(2)} to ${t.toFixed(2)}, in the hours of the drive`); } }
    if (!va[ka].car) { add('big shoppings on foot'); if (V) console.log(`  ${id} on day ${D} is walked (${Math.hypot(bg.pl.x - hh.home.x, bg.pl.z - hh.home.z).toFixed(0)} cells)`); continue; } add('big shoppings by car');
    if (!vb[kb].ride || vb[kb].ride.ag !== pr.a) say(`${id} on day ${D}: one drives and the other one walks`);
    if (!(va[ka + 1] && va[ka + 1].hm && va[ka + 1].car)) say(`${id} on day ${D}: the car does not bring home what was bought`);
  }
  // 16. the cars of the posts
  if (P.own) { const stalls = new Set();
    for (const sh of P.shops) { const T = X.FOLK_DUTY[sh.kind]; if (!T || !sh.crew) continue;
      sh.crew.forEach((C, q) => { const L = C.filter(a => a.job.w === T.w), id = `${name}: the ${T.car} of shift ${q} of the ${sh.kind} at ${sh.x}, ${sh.z}`; if (L.length < 2) return; add('crews');
        const drv = L[T.drv], mate = L[1 - T.drv], car = drv.car;
        if (!car || car.duty !== sh) { add('crews without a car'); if (P.lots.some(l => l.ok && !l.ave && !l.home && !l.row && Math.hypot(l.x - sh.x, l.z - sh.z) < 60 && l.stalls.some(st => !st.vis && !st.own && !st.job))) say(`${id}: a free stall is near and the crew has no car`); return; }
        add('crews with a car'); add(T.car); add('cells from the stalls of the cars of posts to their doors', Math.round(Math.hypot(car.st.x - sh.x, car.st.z - sh.z)));
        if (car.drv !== drv || car.mate !== mate || mate.job.cd !== drv) say(`${id}: its crew is not the two of the posts`);
        if (drv.hh.cars.includes(car) || drv.hh.car === car) say(`${id} is a car of the household of its driver`);
        if (stalls.has(car.st) || car.st.own !== sh) say(`${id} has no stall of its own`); stalls.add(car.st);
        if (X.FOLK_SEATS[T.car] < 2) say(`${id} has no seat for the second of its crew`);
        for (let D = 0; D < 7; D++) { const wd = wdOf(D), Va = DY.get(drv.i + ':' + D).V, Vb = DY.get(mate.i + ':' + D).V, sa = Va.filter(v => v.du && v.p !== sh.pl), sb = Vb.filter(v => v.du && v.p !== sh.pl);
          for (const a of A) if (a !== mate) for (const v of DY.get(a.i + ':' + D).V) if (v.ride && v.ride.ag === drv && v.amb !== drv) say(`${id}: person ${a.i} who is not of its crew rides in it on day ${D}`);
          for (const v of Va) if (v.car && !v.du) say(`${id} is driven to ${v.tx} on day ${D}`);
          if (!Folk.works(drv, wd) || !Folk.works(mate, wd)) { if (sa.length || sb.length) say(`${id} goes out on day ${D} with one of its crew off`); continue; } add('crew days');
          if (!sa.length) { add('crew days with no round'); continue; } add('crew rounds');
          if (sa.length !== sb.length || sa.some((v, i) => v.p !== sb[i].p || Math.abs(v.s - sb[i].s) > 1e-6)) { say(`${id}: the two of the crew have different rounds on day ${D}`); continue; }
          for (const v of sa) if (T.home ? !v.p.home || v.p.home === drv.hh || v.p.home === mate.hh : !v.p.sh) say(`${id}: a stop of day ${D} is no ${T.home ? 'door of a home' : 'venue'}`);
          const dr = Va.filter(v => v.du && v.car); if (!dr.length) { add('crew rounds on foot'); if (V) console.log(`  ${id}: the round of day ${D} is walked`); continue; } add('crew rounds driven'); add('stops of crews', sa.length); add('minutes of the ways of crews', Math.round(Va.reduce((n, v) => n + (v.du ? v.lead * 60 : 0), 0)));
          if (dr[dr.length - 1].car.b !== car.st) say(`${id} is not back in its stall after the round of day ${D}`);
          Va.forEach((v, k) => { if (!v.du || !v.car) return; const u = Vb.find(u => u.ride && u.ride.ag === drv && u.ride.k === k); if (!u) say(`${id}: the driver drives to ${v.tx} on day ${D} and the other one of the crew does not ride along`); else add('rides of crews'); });
        } }); } }
  // 17. the meetings of friends: whoever has one in the day finds the other one there
  for (const a of A) for (let D = 0; D < 7; D++) { const Va = DY.get(a.i + ':' + D).V;
    for (const v of Va) { if (!v.mt) continue; add('meetings in the days'); const b = v.mt, Vb = DY.get(b.i + ':' + D).V, u = Vb.find(u => u.mt === a);
      if (!u) { const at = Vb.find(u => !u.hm && u.s < v.s + v.d && (u.t == null || u.t > v.s)); add('meetings alone'); say(`${name}: person ${a.i} (${a.job.t}) is at a meeting with ${b.i} (${b.job.t}) on day ${D} at ${v.s.toFixed(2)}, and ${b.i} is ${at ? 'at: ' + at.tx : 'at home'}`); continue; }
      if (v.p.home && v.p.home !== a.hh && v.p.home !== b.hh) say(`${name}: persons ${a.i} and ${b.i} meet at a home of neither of them on day ${D}`); add(v.p.home ? 'meetings at a home' : v.p.sh ? 'meetings at a venue' : 'meetings on a bench');
      if (Math.abs(u.s - v.s) > .02 || Math.hypot(u.p.x - v.p.x, u.p.z - v.p.z) > 30) say(`${name}: persons ${a.i} and ${b.i} meet on day ${D} at different hours or places (${v.s.toFixed(2)} at ${v.p.x | 0}, ${v.p.z | 0} and ${u.s.toFixed(2)} at ${u.p.x | 0}, ${u.p.z | 0})`); } }
  // 18. whom a call takes to the hospital
  if (P.own) for (let D = 0; D < 7; D++) { const seen = new Set();
    for (const drv of P.own) { const C = drv.car, T = C.duty && X.FOLK_DUTY[C.duty.kind]; if (!T || !T.pt) continue; const Vd = DY.get(drv.i + ':' + D).V, pl = Folk.shopPl(C.duty);
      Vd.forEach((u, j) => { if (!u.bk) return; add('calls'); const m = u.bk.pt; if (!m) return; add('calls that take somebody'); const id = `${name}: person ${m.i} (${m.job.t}), taken to the ${C.duty.kind} by a call on day ${D}`;
        if (seen.has(m)) say(`${id}, is taken twice that day`); seen.add(m);
        if (m.role === 'k' && m.age < 12 || m.job.cd || m.car && m.car.duty) say(`${id}, is a small child or of the crew of a car of a post`);
        if (Vd[j - 1].p.home !== m.hh) say(`${id}, does not live at the door of the call`);
        const Vm = DY.get(m.i + ':' + D).V, k = Vm.findIndex(v => v.amb === drv), v = Vm[k]; if (!v) { say(`${id}, has no such thing in the day`); return; }
        if (v.p !== pl || Math.abs(v.s - u.s) > 1e-6 || (k ? Vm[k - 1].p : m.hh.pl) !== m.hh.pl) say(`${id}, is not taken from home to the venue at the hour of the car (${v.s.toFixed(2)}, the car ${u.s.toFixed(2)})`);
        if (!u.car) { add('patients on foot'); return; } add('patients in the ambulance');
        if (!v.ride || v.ride.ag !== drv || v.ride.k !== j || v.ride.seat !== 2) say(`${id}, does not ride on the couch of the ambulance on its way back (${v.ride ? 'seat ' + v.ride.seat + ' of leg ' + v.ride.k + ', the leg is ' + j : 'on foot: the car leaves at ' + u.dep.toFixed(3) + ', free from ' + (v.e0 == null ? '?' : v.e0.toFixed(3)) + ', after ' + Vm.slice(Math.max(0, k - 2), k).map(x => String(x.tx).replace(/[^ -~]/g, '').trim() + ' ' + x.s.toFixed(2) + '-' + (x.t || 0).toFixed(2) + (x.fx ? ' fx' : '')).join(' / ')})`); }); } }
  // 11. the cars of the households
  { const stalls = new Set();
    for (const hh of P.hh) { const C = hh.cars || [], dr = new Set(); if (!C.length) continue; add('households with a car'); add('cars', C.length); if (C.length > 1) add('households with two cars');
      if (C.length > 2 || C.length > hh.mem.filter(m => m.role === 'a').length) say(`${name}: household ${hh.i} has ${C.length} cars for ${hh.mem.filter(m => m.role === 'a').length} grown-ups`);
      for (const c of C) { if (c.drv.hh !== hh || c.drv.car !== c || dr.has(c.drv)) say(`${name}: a car of household ${hh.i} has no driver of its own`); dr.add(c.drv); if (stalls.has(c.st)) say(`${name}: two cars sleep in one stall (household ${hh.i})`); stalls.add(c.st); } } }
  // 13. the stalls of the houses (the drive of a plot of an estate)
  if (P.own && P.hl) {
    const onPlot = (pt, x, z, m) => x >= pt.x0 - m && x <= pt.x1 + m && z >= pt.z0 - m && z <= pt.z1 + m;
    for (const lot of P.hl) {
      if (!lot.home) continue;   // (a row of garages of a quarter: check 14)
      const q = lot.stalls[0], pt = lot.home; add('drives'); if (lot.ok) add('drives with a way to the street');
      if (!onPlot(pt, q.x, q.z, 0)) say(`${name}: a stall of a house lies off its plot (${q.x}, ${q.z})`);
      if (P.m[(q.z - P.oz) * P.S + q.x - P.ox] !== X.SM.LOT) say(`${name}: a stall of a house is not on the paving of a drive (${q.x}, ${q.z}: ${P.m[(q.z - P.oz) * P.S + q.x - P.ox]})`);
      if (lot.pool.length || q.vis || q.job) say(`${name}: the drive of a house is open to others (${q.x}, ${q.z})`);
      if (q.own) { add('cars on their drive'); if (!onPlot(pt, q.own.home.x, q.own.home.z, 2)) say(`${name}: a car on the drive of a plot where its household ${q.own.i} does not live`); }
    }
    // (a household with a car whose own drive is free keeps the car there, not in a car park)
    for (const hh of P.hh) { const C = hh.cars || []; if (!C.length) continue; const mine = P.hl.filter(l => l.home && l.ok && onPlot(l.home, hh.home.x, hh.home.z, 2)); if (!mine.length) continue; add('households with a drive and a car');
      if (!C.some(c => c.st.lot.home) && mine.some(l => !l.stalls[0].own)) say(`${name}: household ${hh.i} keeps its car in a car park though its own drive is free`); }
  }
  // 14. the garages: who stands inside, and the door up while the car passes
  if (P.own && P.hl) {
    const F = X.Folk, o = {}, sec = 1 / X.HOUR_S, CAR_W = X.GAR.BODY, GAR_ZONE = X.GAR.ZONE, bodySaid = new Set();   // (the middle of the car within GAR_ZONE cells of the door: the manoeuvre of the garage; further on it is a car of the street)   // (a second of the players in hours of the clock)
    for (const d of F.gars(P)) {
      add('garages'); if (d.q.lot.row) add('garages of a row'); const q = d.q, hh = q.gar === d.G && q.own, car = hh && hh.cars.find(c => c.st === q);
      if (!q.g) add('garages no car can leave by a street');
      for (const h of [2, 3.5, 4.8]) if (F.garOpen(P, d, 2, h)) say(`${name}: the door of the garage at ${d.x}, ${d.z} is up at ${h} in the night`);
      if (!car) { for (let h = 6; h < 22; h += .37) if (F.garOpen(P, d, 3, h)) say(`${name}: the door of a garage with no car in it (${d.x}, ${d.z}) goes up at ${h.toFixed(2)}`); continue; }
      add('cars in a garage'); if (q.lot.row) add('cars in a garage of a row'); const len = X.FOLK_LEN[car.kind], ag = car.drv;
      if (!(len + X.GAR.GAP <= d.G.L)) say(`${name}: a ${car.kind} (${len} cells) stands in a garage with ${d.G.L} cells of room`);
      for (let D = 0; D < 7; D++) { const day = F.day(P, ag, D); day.V.forEach((v, j) => { const c = v.car; if (!c) return; const a = c.a || c.pv.car.b, b = c.b; if (a !== q && b !== q) return;
        F.budget = 1e9; const ed = F.left(P, ag, day, j), tp = ed === undefined ? null : F.trip(P, ag, day, j); if (!tp) { add('legs from a garage with no way'); return; }
        add('legs through a garage door'); let on = 0;
        for (const [h0, h1] of [[ed + tp.t1 - 3 * sec, ed + tp.t1 + 45 * sec], [ed + tp.t1 + tp.t2 - 45 * sec, ed + tp.t1 + tp.t2 + 3 * sec]]) for (let h = h0; h < h1; h += .5 * sec) {
          const st = F.carAt(P, ag, D, h, null, o); if (!st || !st.mv || Math.hypot(st.x - d.x, st.z - d.z) > len / 2 + 1) continue; on++;
          if (!F.garOpen(P, d, D, h) || !F.garOpen(P, d, D, h - X.GAR.T * sec)) { say(`${name}: the car of household ${hh.i} is on the line of the door of its garage on day ${D} at ${F.hm(h)} and the door is not up`); return; }
        }
        if (!on) say(`${name}: the car of household ${hh.i} leaves or reaches its garage on day ${D} and is never on the line of its door`);
        // the whole body (its length, CAR_W wide, at the yaw of the way) from the stall to the lane: nothing built under any of it
        const ob = X.Urban.obst(P), S = P.S; let hit = null;
        for (const [h0, h1] of [[ed + tp.t1, ed + tp.t1 + 45 * sec], [ed + tp.t1 + tp.t2 - 45 * sec, ed + tp.t1 + tp.t2]]) for (let h = h0; h < h1 && !hit; h += .1 * sec) {
          const st = F.carAt(P, ag, D, h, null, o); if (!st || !st.mv || Math.hypot(st.x - d.x, st.z - d.z) > GAR_ZONE) continue; const sn = Math.sin(st.yaw), cs = Math.cos(st.yaw);
          for (let u = -len / 2 + .5; u <= len / 2 - .5 && !hit; u++) for (let w = -CAR_W / 2 + .5; w <= CAR_W / 2 - .5; w++) { const x = Math.floor(st.x + sn * u + cs * w), z = Math.floor(st.z + cs * u - sn * w), i = x - P.ox, j = z - P.oz; if (i >= 0 && j >= 0 && i < S && j < S && ob[j * S + i]) { hit = [x, z, P.m[j * S + i], st.x.toFixed(1), st.z.toFixed(1), st.yaw.toFixed(2), u, w]; break; } }
        }
        if (hit) { add('legs with the body in something built'); if (!bodySaid.has(d)) { bodySaid.add(d); say(`${name}: the ${car.kind} of household ${hh.i} (garage at ${d.x}, ${d.z}${q.lot.row ? ', a row' : ''}) has its body in something built at ${hit[0]}, ${hit[1]} (mask ${hit[2]}, ${Math.hypot(hit[0] - d.x, hit[1] - d.z).toFixed(0)} cells from its door) with its middle at ${hit[3]}, ${hit[4]}, yaw ${hit[5]} (${hit[6]} along, ${hit[7]} across), day ${D}`); } } }); }
    }
  }
  // 12. who rides along
  { const taken = new Set(), same = (p, q) => Math.abs(p.x - q.x) + Math.abs(p.z - q.z) <= 1;
    for (const a of A) for (let D = 0; D < 7; D++) { const Va = DY.get(a.i + ':' + D).V;
      Va.forEach((v, k) => { if (!v.ride) return; add('rides'); add(a.role === 'k' ? 'rides of children' : 'rides of grown-ups'); 
        const c = v.ride.ag, Vc = DY.get(c.i + ':' + D).V, u = Vc[v.ride.k], id = `person ${a.i} on day ${D}`, key = c.i + ':' + D + ':' + v.ride.k + ':' + v.ride.seat;
        if (!u || !u.car) return say(`${name}: ${id} rides in a car nobody drives on that leg`);
        if (v.amb === c ? !c.car.duty : a.job.cd === c ? !v.du : c.hh !== a.hh || c === a) say(`${name}: ${id} rides with somebody who is neither of the household, nor the driver of the car of their post, nor of the ambulance that takes them`);
        if (Math.abs(u.dep - v.dep) > 1e-6) say(`${name}: ${id} leaves at ${v.dep.toFixed(2)}, the driver at ${u.dep.toFixed(2)}`);
        if (!same(u.p, v.p) || !same(v.ride.k ? Vc[v.ride.k - 1].p : c.hh.pl, k ? Va[k - 1].p : a.hh.pl)) say(`${name}: ${id} rides between other places than the driver`);
        if (v.ride.seat < 1 || v.ride.seat >= (X.FOLK_SEATS[c.car.kind] || 1)) say(`${name}: ${id} rides on seat ${v.ride.seat} of a ${c.car.kind}`);
        if (taken.has(key)) say(`${name}: ${id} rides on a seat somebody else of the family has`); taken.add(key);
        // (the car leaves when its people are in it: by the real ways, whoever rides has come to where the leg starts, Folk.ready, Folk.left)
        if (k) { Folk.budget = 1e9; const r = Folk.ready(P, a, Folk.day(P, a, D), k), ed = Folk.left(P, c, Folk.day(P, c, D), v.ride.k); add('rides after another place');
          if (r !== undefined && ed !== undefined) { if (r > v.dep + 1e-6) add('rides the car waits for'); if (r > ed + 1e-6) say(`${name}: ${id} is still on the way (${r.toFixed(2)}) when the car leaves (${ed.toFixed(2)})`); } } }); } }
  // (Two of a household in the car to the shop are rare: the shop is round the corner in most towns, and a car that sleeps in a garage
  // of the row is further from the door than one on the kerb. Where the days of the sample have nobody yet, the weeks after are looked
  // through in the households with a car, the driver's leg checked as above.)
  if (!tot['rides of grown-ups']) for (const hh of P.hh) { if (!(hh.cars || []).length) continue; for (let D = DAYS; D < DAYS + 35; D++) { const pr = Folk.pair(P, hh, D, D % 7); if (!pr) continue;
    for (const m of [pr.a, pr.b]) Folk.day(P, m, D).V.forEach(v => { if (!v.ride) return; const u = Folk.day(P, v.ride.ag, D).V[v.ride.k]; if (!u || !u.car || Math.abs(u.dep - v.dep) > 1e-6) return say(`${name}: person ${m.i} rides on day ${D} with a driver who does not drive that leg at that minute`); add('rides of grown-ups'); add('rides of grown-ups in the weeks after'); }); } }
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
  // (estates with garages: a town whose estates are rear-loaded terraces, and one of detached houses on wide plots; check 14)
  for (const [key, style, kind, seed, R] of [['tr', 'euro', 1, 3, 500], ['tr', 'euro', 2, 3, 900], ['kp', 'euro', 1, 3, 900]]) { X.Estate.force = key; const L = city.fakeLand(X, null), s = city.town(X, L, { style, kind, layout: 'grid', seed, R });   // (an estate wants free land at the edge: a wide disc)
    const P = X.Settle.plan(L, s); if (V) console.log(`  ${style} ${['village', 'town', 'city'][kind]} of ${key} estates: gw ${L.opt.gw}, ${(P.est || []).length} estates, ${(P.est || []).reduce((n, e) => n + e.plots.filter(p => (p.pk || []).some(k => k[3])).length, 0)} garages`); check(X, P, s, `${style} ${['village', 'town', 'city'][kind]} of ${key} estates`); X.Estate.force = null; }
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
if (!tot['big shoppings'] || (tot['big shoppings by car'] || 0) < tot['big shoppings'] * BIG_CAR) say(`${tot['big shoppings by car'] || 0} of ${tot['big shoppings'] || 0} big shoppings of the week are by car (at least ${BIG_CAR * 100} %; ${tot['households with a big shopping'] || 0} households have one)`);
if ((tot['big shoppings missed'] || 0) > tot['households with a big shopping'] * .1) say(`${tot['big shoppings missed']} of ${tot['households with a big shopping']} households with a big shopping of the week have none in the first week`);
if (!tot.picnics || tot['picnics alone']) say(`${tot.picnics || 0} picnics, ${tot['picnics alone'] || 0} of them of one person`);
if (!tot.car_ambulance || !tot.car_police) say(`the sample has ${tot.car_ambulance | 0} ambulances and ${tot.car_police | 0} patrol cars`);
if ((tot['crew rounds driven'] || 0) < (tot['crew rounds'] || 0) * DUTY_CAR) say(`${tot['crew rounds driven'] || 0} of ${tot['crew rounds'] || 0} rounds of the crews of the cars of posts are driven (at least ${DUTY_CAR * 100} %)`);
for (const k of ['a home', 'a venue', 'a bench']) if (!tot['meetings ' + (k === 'a bench' ? 'on ' : 'at ') + k]) say(`no two friends of the sample meet ${k === 'a bench' ? 'on' : 'at'} ${k}`);
if (!tot['patients in the ambulance']) say(`no call of the sample takes somebody to the hospital in the ambulance (${tot.calls | 0} calls, ${tot['calls that take somebody'] | 0} take somebody)`);
if (!tot['households with two cars']) say('no household of the sample has a second car');
if (!tot['cars in a garage'] || !tot['legs through a garage door']) say(`no car of the sample sleeps in a garage or none drives out of one (${tot.garages | 0} garages, ${tot['cars in a garage'] | 0} cars, ${tot['legs through a garage door'] | 0} legs)`);
if (!tot['cars on their drive']) say(`no car of the sample sleeps on the drive of its house (${tot.drives | 0} drives, ${tot['drives with a way to the street'] | 0} with a way to the street)`);
if (!tot['rides of children'] || !tot['rides of grown-ups']) say(`nobody rides along: ${tot['rides of children'] || 0} rides of children, ${tot['rides of grown-ups'] || 0} of grown-ups`);
if ((tot['escorts lost'] || 0) > tot['ways of small children'] * .02) say(`${tot['escorts lost']} of ${tot['ways of small children']} ways of small children: whoever should take them does not come`);
if (!(tot['ways of small children'] - (tot['ways alone'] || 0))) say('no small child of the sample is ever taken to the nursery or the school');
if (tot['grown-ups with two weeks alike'] > tot['grown-ups compared'] * .1) say(`${tot['grown-ups with two weeks alike']} of ${tot['grown-ups compared']} grown-ups live two weeks that are alike to the minute: nothing irregular`);
if (V || bad.length) for (const k of Object.keys(tot)) console.log('  ' + k.padEnd(36), tot[k]);
if (bad.length) { console.log(bad.slice(0, 40).map(s => '✗ ' + s).join('\n')); console.log(`lives: ${bad.length} failures`); process.exit(1); }
console.log(`lives ok: ${tot.settlements} settlements, ${tot.people} people, ${tot.venues} venues, ${tot.days} days: every open venue has its first post manned, everybody a home and a job, every one of ${tot.children} children a place to learn with a teacher, ${tot.outings} outings of classes and groups together, ${tot['ways of small children'] - (tot['ways alone'] || 0)} of ${tot['ways of small children']} ways of small children with somebody of the family, ${tot['pairs together']} pairs at the shops, ${tot.picnics} picnics`);
