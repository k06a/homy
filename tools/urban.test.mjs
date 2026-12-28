// Planned towns without a browser: districts, the car net and the days of residents with cars (src/game/37_urban.js, 77_folk_cars.js).
//   node tools/urban.test.mjs            — the checks (used before a release that touches towns or townsfolk)
//   node tools/urban.test.mjs map <dir>  — pictures of a few towns: districts, car parks, the net, one day of drives (PPM)
// Checked over towns of every style and layout: the plan and the census come out the same twice; every residential quarter has its
// grocery and every town its offices; stalls have gates on one connected net; and through a whole week every resident is walked
// through the day in small steps: nobody jumps, a driver and the car are in the same place, no stall holds two cars, every car
// is back in its own stall for the night.
import fs from 'node:fs';
import path from 'node:path';
process.env.GW = process.env.GW || String((await import('./genv.mjs')).GW);
const { load, fakeLand, town } = await import('./city.mjs');
const Life = { T: 12, h: 12 };
const X = load(['77_folk', '77_folk_cars', '77_folk_fam', '77_folk_ways', '79_mind'], { Life, LIFE_DOGS: ['Rex', 'Bim'], LIFE_FUR: [['#a0a0a0', '#808080']], TOWN_COL: { skin: ['#e8b89a'], car: ['#b8443c'] }, sexed: (s, t) => t, Sit: {}, Evt: { list: [], on: {} }, toast() {}, Sfx: { play() {} },
  Town: { cars: [], ready: () => true }, _turn: (a, b) => b, lifeOn: () => true }, 'X.Folk = Folk; X.HOUR_S = HOUR_S; X.FOLK_DO = FOLK_DO');
const { Folk, Urban, Settle, HOUR_S } = X;
Settle.tree = () => {};
const mk = o => { const L = fakeLand(X, o.link || null), s = town(X, L, o), P = Settle.plan(L, s); return { L, s, P }; };
const setH = (D, h) => { Life.h = h; Life.T = D * 24 + h; };
const sigPlan = P => { let h = 2166136261; const add = v => { h = Math.imul(h ^ (v | 0), 16777619); }; for (let i = 0; i < P.m.length; i += 3) add(P.m[i]); for (const z of P.zones) { add(z.x); add(z.z); add(z.role.length); add(z.homes); add(z.shops); } for (const sh of P.shops) { add(sh.x * 31 + sh.z); add(sh.kind.length * 7 + sh.zn); } for (const l of P.parking) { add(l.x * 13 + l.z); add(l.stalls.length); } return h >>> 0; };
const sigPop = (P, A) => { let h = 2166136261; const add = v => { h = Math.imul(h ^ (v | 0), 16777619); }; for (const a of A) { add(a.seed); add(a.job.sh ? a.job.sh.x * 7 + a.job.sh.z : -1); add(a.job.st ? a.job.st.id : -1); add(a.hh.car ? a.hh.car.st.id * 3 + (a.hh.car.drv === a ? 1 : 0) : -2); } return h >>> 0; };

const TOWNS = [];
for (const style of Object.keys(X.ST_STYLES)) for (const kind of [1, 2]) if (X.ST_STYLES[style].kinds[kind]) X.ST_LAYOUTS[kind].forEach((layout, i) => TOWNS.push({ style, kind, layout, seed: 5 + i * 7 + style.length, link: (i + kind) % 3 === 0 }));

function day(P, A, D, T) {
  // every resident through the day in steps of 1/500 h (0.15 s): continuity; cars: where they are, who is in them
  const own = P.own, dt = 1 / 500, last = new Map(), lastC = new Map(), o = {}, home = new Map();
  for (let h = 6.9; h < 21.6; h += dt) {
    setH(D, h); Folk.budget = 1e9;
    for (const ag of A) {
      const st = Folk.state(P, ag, D, h); if (st === undefined) throw new Error('a way was not found in time');
      const pr = last.get(ag.i);
      if (st && pr) { const d = Math.hypot(st.x - pr.x, st.z - pr.z), lim = st.drv || pr.drv ? 14 : 9; if (d > lim) { T.jump++; if (d > T.worst) { T.worst = d; T.at = `${T.id} · ${ag.name} D${D} ${h.toFixed(3)} ${pr.drv}->${st.drv} ${pr.tx} -> ${st.v.tx}`; } } }
      last.set(ag.i, st ? { x: st.x, z: st.z, drv: st.drv, ps: st.ps, tx: st.v.tx } : null);
      if (st && st.drv) T.drvSteps++;
    }
    const used = new Map();
    for (const ag of own) {
      const c = Folk.carAt(P, ag, D, h, null, o); if (!c) throw new Error('a car is nowhere');
      const pc = lastC.get(ag.i); if (pc) { const d = Math.hypot(c.x - pc.x, c.z - pc.z); if (d > 6) { T.cjump++; T.cworst = Math.max(T.cworst, d); } }
      lastC.set(ag.i, { x: c.x, z: c.z });
      const st = last.get(ag.i);
      if (c.mv) { T.mvSteps++; if (!st || !st.drv || st.ps || Math.hypot(st.x - c.x, st.z - c.z) > .01) T.ghost++; }   // a car drives: its driver is in it, at the wheel
      else { const k = Math.round(c.x * 2) * 100003 + Math.round(c.z * 2); if (used.has(k)) { T.share++; T.shareAt = `${ag.name} + ${used.get(k)} D${D} ${h.toFixed(2)}`; } used.set(k, ag.name); if (st && st.drv && !st.ps) T.ghost++; }   // (a car stands: its driver is not at a wheel; in another car of the household as a passenger, the big shopping of the week, is fine)
      if (h < 6.9 + dt) home.set(ag.i, [c.x, c.z]);
    }
  }
  for (const ag of own) { const c = Folk.carAt(P, ag, D, 23.9, null, o), q = ag.car.st; if (c.mv || Math.abs(c.x - q.x - .5) > .01 || Math.abs(c.z - q.z - .5) > .01) { T.away++; T.awayAt = `${ag.name} D${D} ${P.s ? '' : ''}`; if (process.env.DBG) console.log('AWAY', ag.name, D, Folk.day(P, ag, D).V.map(v => `${v.tx.slice(0, 30)} dep ${v.dep.toFixed(2)} ed ${v.ed == null ? '-' : v.ed.toFixed(2)} ${v.car ? 'CAR' + (v.car.b === q ? 'H' : '') + (v.tp ? `[walk ${v.tp.r1.len | 0} drive ${v.tp.r2.len | 0} in ${(v.tp.t2 * 60).toFixed(0)} min walk ${v.tp.r3.len | 0}; ${(v.tp.dur * 60).toFixed(0)} min]` : '') : ''}${v.w ? ' w' : ''}${v.hm ? ' HM' : ''}`).join(' | ')); } }
  // what the day held
  for (const ag of own) { const V = Folk.day(P, ag, D).V; let n = 0; for (let k = 0; k < V.length; k++) { const v = V[k]; if (v.car) { n++; T.legs++; if (v.tp) { if (v.car.a) T.least = Math.min(T.least || 1e9, Math.hypot(v.tp.a.x - v.tp.b.x, v.tp.a.z - v.tp.b.z)); T.drive += v.tp.r2.len; T.dn++; const A = k ? V[k - 1].p : ag.hh.pl, sl = Math.hypot(A.x - v.tp.a.x, A.z - v.tp.a.z) + Math.hypot(v.p.x - v.tp.b.x, v.p.z - v.tp.b.z); T.wk = (T.wk || 0) + v.tp.r1.len + v.tp.r3.len; T.sl = (T.sl || 0) + sl; T.late = Math.max(T.late || 0, (v.ed != null ? v.ed : v.dep) - v.dep);
        // (the leg as it really is against the hours the plan gave it: a visit begins at its hour, or when the walk of the plan would have
        // got there; from the hour the plan leaves at, so a walk before it that ran late is not counted against the drive)
        const dy = Folk.day(P, ag, D), ed = v.ed != null ? v.ed : v.dep, came = v.hm ? 0 : v.car.d1 + v.tp.dur - Math.max(v.s, v.car.d0 + Math.hypot(A.x - v.p.x, A.z - v.p.z) * 1.4 / dy.sp + .04) - (v.car.b === ag.job.st ? 1.2 : .25);
        // (and by the plan's own count, the estimate of the leg, it fits them exactly: the rule itself. The way as it really is may add to
        // that: the walks of a leg are counted by the straight line, and a bench behind a row of houses is three times that away)
        if (!v.hm) { const by = v.car.d1 + v.car.est - Math.max(v.s, v.car.d0 + Math.hypot(A.x - v.p.x, A.z - v.p.z) * 1.4 / dy.sp + .04) - (v.car.b === ag.job.st ? 1.2 : .25); if (by > T.rule) { T.rule = by; T.ruleAt = `${T.id} · ${ag.name} D${D} ${v.tx}`; } }
        if (came > T.came) { T.came = came; T.cameAt = `${T.id} · ${ag.name} D${D} ${v.tx} [walk ${v.tp.r1.len | 0} (straight ${Math.hypot(A.x - v.tp.a.x, A.z - v.tp.a.z) | 0}), drive ${v.tp.r2.len | 0} in ${(v.tp.t2 * 60).toFixed(0)} min, walk ${v.tp.r3.len | 0} (straight ${Math.hypot(v.p.x - v.tp.b.x, v.p.z - v.tp.b.z) | 0}); ${(v.tp.dur * 60).toFixed(0)} min in all, on foot ${((Math.hypot(A.x - v.p.x, A.z - v.p.z) * 1.4 / dy.sp + .04) * 60).toFixed(0)}]`; } if (ed - v.dep > T.slip) { T.slip = ed - v.dep; T.slipAt = `${T.id} · ${ag.name} D${D} ${v.tx}`; }
        if (v.car.pool) T.reach = Math.max(T.reach, Math.hypot(v.p.x - v.tp.b.x, v.p.z - v.tp.b.z)); if (v.hm && v.t > 90) T.night = Math.max(T.night, ed + v.tp.dur); } } } if (n) T.out++; T.own++; }
  T.over += P.over | 0;
}

function test() {
  let n = 0, worstPlan = 0, worstNet = 0, worstPop = 0; const T = { jump: 0, worst: 0, at: '', cjump: 0, cworst: 0, share: 0, shareAt: '', ghost: 0, away: 0, legs: 0, out: 0, own: 0, over: 0, drive: 0, dn: 0, mvSteps: 0, drvSteps: 0, came: 0, cameAt: '', rule: -9, ruleAt: '', slip: 0, slipAt: '', reach: 0, night: 0 };
  let groc = 0, resZ = 0, noOffice = 0, stalls = 0, gated = 0, lots = 0, dead = 0, cars = 0, people = 0, commute = 0;
  const pick = (process.env.FULL ? TOWNS : TOWNS.filter((t, i) => i % 3 === 0)).filter(o => !process.env.ONLY || [o.style, o.kind, o.layout, o.seed].join(' ').includes(process.env.ONLY));   // ONLY='adobe 2 mixed': one town
  for (const o of pick) {
    const id = [o.style, o.kind, o.layout, o.seed, o.link ? 'linked' : ''].join(' ');
    let t = performance.now(); const a = mk(o); worstPlan = Math.max(worstPlan, performance.now() - t);
    t = performance.now(); const net = Urban.net(a.P); worstNet = Math.max(worstNet, performance.now() - t);
    t = performance.now(); const A = Folk.pop(a.P, a.s); worstPop = Math.max(worstPop, performance.now() - t);
    const b = mk(o); if (sigPlan(a.P) !== sigPlan(b.P)) throw new Error('the plan is not deterministic: ' + id);
    const B = Folk.pop(b.P, b.s); if (sigPop(a.P, A) !== sigPop(b.P, B)) throw new Error('the census is not deterministic: ' + id);
    const P = b.P, own = P.own;
    // districts
    if (!P.zones.some(z => z.role === 'work')) throw new Error('no business quarter: ' + id);
    if (!P.shops.some(sh => sh.kind === 'office')) noOffice++;
    for (const z of P.zones) if (z.role === 'res' && z.homes >= 8) { resZ++; if (P.shops.some(sh => sh.zn === z.i && (sh.kind === 'grocery' || sh.kind === 'general' || sh.kind === 'market'))) groc++; }
    // the net
    for (const l of P.parking) { lots++; let g = 0; for (const q of l.stalls) { stalls++; if (q.g) { g++; gated++; if (net.N[net.E[q.g.e].a].g !== net.main) throw new Error('a gate off the main net: ' + id); } } if (!g) dead++; }
    if (!own.length) throw new Error('nobody has a car: ' + id);
    for (const ag of own) { const c = ag.car; if (c.st.own !== (c.duty || ag.hh) || !c.st.g) throw new Error('a bad home stall: ' + id); if (ag.job.st) commute++; }   // (the car of a post sleeps in the stall of its venue: Folk.duty)
    cars += own.length; people += B.length;
    // the two towns must live the same day
    Folk.reset(); setH(2, 12); const s1 = [], s2 = [];
    for (const [pp, AA, out] of [[a.P, A, s1], [b.P, B, s2]]) { Folk.rc = new Map(); for (const ag of AA.slice(0, 40)) { Folk.budget = 1e9; const st = Folk.state(pp, ag, 2, 12); out.push(st ? Math.round(st.x * 8) + ',' + Math.round(st.z * 8) : '-'); } for (const ag of pp.own) { const c = Folk.carAt(pp, ag, 2, 12, null, {}); out.push(Math.round(c.x * 8) + ';' + Math.round(c.z * 8)); } }
    if (s1.join() !== s2.join()) throw new Error('two copies of the town live differently: ' + id);
    Folk.rc = new Map();
    { const o0 = T.over, s0 = T.share; T.id = id; for (const D of process.env.FULL ? [0, 1, 2, 3, 4, 5, 6] : [1, 5]) day(P, B, D, T);
      if (process.env.V) console.log(`  ${id}: ${P.zones.length} quarters, ${P.parking.length} car parks, ${(P.pools || []).reduce((n, l) => n + l.pool.length, 0)} pool stalls in ${(P.pools || []).length} pools, ${own.length} cars, ${B.length} people, ${P.shops.length} venues; overflows ${T.over - o0}, shared ${T.share - s0}; walks to and from the car ${(T.wk / Math.max(1, T.sl)).toFixed(2)} times the straight line, the latest leg ${(T.late || 0).toFixed(1)} h late`); T.wk = T.sl = T.late = 0; }
    n++;
  }
  const pct = (a, b) => (100 * a / Math.max(1, b)).toFixed(0) + '%';
  console.log(`towns ${n}: plan ≤ ${worstPlan | 0} ms, net ≤ ${worstNet | 0} ms, census ≤ ${worstPop | 0} ms`);
  console.log(`quarters: grocery in ${groc}/${resZ} residential quarters, towns without an office ${noOffice}; stalls with a gate ${(100 * gated / Math.max(1, stalls)).toFixed(1)} %, car parks nobody can drive to ${dead} of ${lots}`);
  console.log(`people ${people}, cars ${cars} (${pct(cars, people)}), with a stall at work ${pct(commute, cars)}; car days ${pct(T.out, T.own)}, driven legs a car day ${(T.legs / Math.max(1, T.out)).toFixed(1)}, mean drive ${(T.drive / Math.max(1, T.dn)) | 0} cells`);
  console.log(`continuity: jumps ${T.jump} (worst ${T.worst.toFixed(1)} ${T.at}), car jumps ${T.cjump} (worst ${T.cworst.toFixed(1)}), driverless ${T.ghost}/${T.mvSteps}, shared stalls ${T.share} ${T.shareAt}, rounds given up for want of a stall ${T.over}, not home at night ${T.away}`);
  if (T.jump || T.cjump || T.ghost || T.share || T.away) throw new Error('the days of the residents are not consistent');
  // A driven leg fits the hours the plan gave it (docs/ARCHITECTURE.md "The car only makes a day quicker"). Found on build 523 in the
  // largest town of this list: the way home and the way to work were driven whatever they took, the car was left 750 cells behind and
  // fetched on foot, a car park that was full sent the car to any other of the town: legs came in up to 3 hours late, 143 of 348 more
  // than 6 minutes, a stall was held past its hours and the next car stood in it too.
  console.log(`the hours of a driven leg: the worst took ${(T.came * 60).toFixed(0)} min more than it was given ${T.cameAt}; the latest left ${(T.slip * 60).toFixed(0)} min after the plan ${T.slipAt}; a pool stall at most ${T.reach | 0} cells from its place; the nearest stall a car was taken out to ${T.least | 0} cells away; the last car home at ${T.night.toFixed(2)}`);
  if (T.rule > .001) throw new Error(`a driven leg is ${(T.rule * 60).toFixed(1)} min over its hours by the plan's own estimate: ${T.ruleAt}`);
  if (T.came > .25) throw new Error(`a driven leg took ${(T.came * 60).toFixed(0)} min more than the plan gave it (the estimate may be a quarter of an hour out, as much as a leg may be late by it): ${T.cameAt}`);
  // nobody takes the car out for a car park round the corner: between two stalls across one street there is no way to drive, and the car turned about on the spot (Folk.carDay, CAR_LEAST from the middle of a car park; its stalls lie up to 40 cells from that)
  if (T.least < 50) throw new Error(`a car was taken out to a stall ${T.least | 0} cells away`);
  if (T.reach > 190) throw new Error(`a car was left ${T.reach | 0} cells from the place it was driven to (a car park within 150)`);
  if (T.over > T.legs * .1 + 2) throw new Error(`${T.over} rounds were given up for want of a stall (of ${T.legs} driven legs, at most a tenth)`);
  // (and the cars are still used: a floor, 32 % of the days and 2.2 legs a day when the rule came in; 30 % and 2.3 before, with the late ones)
  if (T.out < T.own * .2 || T.legs < T.out * 1.8) throw new Error(`the cars stand: ${T.out} car days of ${T.own}, ${T.legs} driven legs`);
  if (groc < resZ * .9) throw new Error('residential quarters without a grocery');
  if (noOffice) throw new Error('a town without offices');
  // A stall has a point of the street net in front of it, or no car ever stands there (found by tools/rdstream.test.mjs on build 499: a town
  // whose only car parks hung on a lane the land had cut). Lots are upright boxes beside streets that run at any angle since WEAVE_GW, so a
  // few still turn their front to a wall or a footway: a ceiling until lots are cut from the street's own frontage (measured 4.3 % and 6.0 %)
  if (gated < stalls * .95) throw new Error(`stalls without a point of the street net: ${stalls - gated} of ${stalls} (at most 5 %)`);
  if (dead > lots * .065) throw new Error(`car parks nobody can drive to: ${dead} of ${lots} (at most 6.5 %)`);
  console.log('ok');
}

// pictures: the districts tinted, buildings by what they are, the car net, stalls (own / staff / pool / strangers) and the drives of one day
function maps(dir) {
  fs.mkdirSync(dir, { recursive: true }); const SM = X.SM;
  const TINT = { core: [235, 200, 120], fun: [225, 150, 205], work: [140, 170, 230], res: [150, 205, 140] };
  for (const o of [{ style: 'euro', kind: 1, layout: 'grid', seed: 3, link: true }, { style: 'modern', kind: 2, layout: 'grid', seed: 11 }, { style: 'brick', kind: 2, layout: 'radial', seed: 5, link: true }, { style: 'medit', kind: 1, layout: 'organic', seed: 7 }, { style: 'asian', kind: 2, layout: 'mixed', seed: 9 }]) {
    const { P, s } = mk(o), S = P.S, img = Buffer.alloc(S * S * 3), A = Folk.pop(P, s), net = Urban.net(P);
    const px = (x, z, c) => { x = Math.round(x - P.ox); z = Math.round(z - P.oz); if (x >= 0 && z >= 0 && x < S && z < S) { const q = (z * S + x) * 3; img[q] = c[0]; img[q + 1] = c[1]; img[q + 2] = c[2]; } };
    const dot = (x, z, c, r) => { for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) px(x + a, z + b, c); };
    for (let z = 0; z < S; z++) for (let x = 0; x < S; x++) {
      const v = P.m[z * S + x], q = (z * S + x) * 3; let c;
      if (Math.hypot(x - s.R, z - s.R) > s.R) c = [40, 44, 48];
      else { const t = TINT[P.zoneAt(x, z).role]; c = v === SM.ROAD || v === SM.LINE ? [70, 72, 78] : v === SM.LOT ? [105, 108, 118] : v === SM.WALK || v === SM.PLAZA ? [200, 196, 186] : v === SM.BLD ? t.map(k => k * .55) : v === SM.PARK ? [70, 150, 70] : v === SM.WATER ? [63, 143, 208] : t.map(k => k * .9 + 20); }
      img[q] = c[0]; img[q + 1] = c[1]; img[q + 2] = c[2];
    }
    const KC = { office: [40, 80, 200], works: [90, 70, 50], bar: [200, 40, 200], cafe: [230, 120, 20], pizza: [230, 120, 20], ice: [230, 120, 20], tavern: [200, 40, 200], grocery: [220, 30, 30], general: [220, 30, 30], market: [220, 30, 30], bakery: [220, 30, 30] };
    for (const sh of P.shops) dot(sh.x, sh.z, KC[sh.kind] || [255, 255, 255], 2);
    for (const l of P.parking) for (const q of l.stalls) dot(q.x + .5, q.z + .5, q.own ? [40, 200, 60] : q.job ? [60, 120, 255] : q.vis ? [150, 150, 150] : [255, 220, 0], 2);
    setH(1, 12); Folk.rc = new Map(); let legs = 0;
    for (const ag of P.own) { const day = Folk.day(P, ag, 1); for (let k = 0; k < day.V.length; k++) if (day.V[k].car) { Folk.budget = 1e9; const tp = Folk.trip(P, ag, day, k); if (!tp) continue; legs++; const r = tp.r2, c = [255, 90 + (ag.i * 53) % 120, 0]; for (let d = 0; d < r.len; d += .7) { const q = Urban.at2(r, 0, {}); let lo = 1; while (lo < r.L.length - 1 && r.L[lo] < d) lo++; const f = (d - r.L[lo - 1]) / Math.max(1e-6, r.L[lo] - r.L[lo - 1]); px(r.p[lo * 2 - 2] + (r.p[lo * 2] - r.p[lo * 2 - 2]) * f, r.p[lo * 2 - 1] + (r.p[lo * 2 + 1] - r.p[lo * 2 - 1]) * f, c); } } }
    const file = path.join(dir, `urban-${o.style}-${o.kind}-${o.layout}-${o.seed}.ppm`); fs.writeFileSync(file, Buffer.concat([Buffer.from(`P6 ${S} ${S} 255\n`), img]));
    console.log(file, 'zones', P.zones.map(z => z.role[0]).join(''), 'homes', P.homes.length, 'people', A.length, 'cars', P.own.length, 'driven legs', legs, 'net', net.N.length + '/' + net.E.length);
  }
}
if (process.argv[2] === 'map') maps(process.argv[3] || 'tmp/urban'); else test();
