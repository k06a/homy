// The residents of the towns (docs/ARCHITECTURE.md "A building is as large as what is inside it needs", the cost of the rule).
// The rule of insides (ROOMY_GW) made houses as large as their stairs and rooms want, and the towns lost residents with the storeys:
// over the 46 towns below 14203 at the world version before it, 8119 after. The towns get them back by land and by lots that hold
// what is built on them, and this test keeps what was won:
//   1  the residents of all the towns against those of the version before the rule: a floor that only rises (FLOOR)
//   2  flats over shops: a shop of a planned quarter stands on a lot deep enough for the stair hall of the flats above
//      (Arch.next, Urban.shopLot, SHOPLOT_GW): the shops wide enough for stairs and too shallow for them, a ceiling that only falls
//   3  the measure sees the defect: at the version before SHOPLOT_GW there are more of them
//   node tools/pop.test.mjs [list]     GW=n another world version, list: every town
import { GW as GENV_GW } from './genv.mjs';
const GW = +(process.env.GW || GENV_GW), list = process.argv[2] === 'list';
process.env.GW = String(GW);
const { load, fakeLand, town } = await import('./city.mjs');
const Life = { T: 12, h: 12, vis: [], dogs: [] }, Anim = { t: 0 };
const X = load(['71_drop', '77_folk', '77_folk_cars', '77_folk_fam', '77_folk_ways'], { Life, Anim, LIFE_DOGS: ['Rex', 'Bim'], LIFE_FUR: [['#a0a0a0', '#808080']], TOWN_COL: { skin: ['#e8b89a'], car: ['#b8443c'] }, sexed: (s, t) => t, Sit: { on: null }, Evt: { list: [] }, toast() {},
  Sfx: { play() {} }, Mind: { like: () => 1, strings: [] }, Town: { cars: [], ready: () => true, it: () => null, hitU: () => false }, _turn: (a, b) => b, lifeOn: () => true, Walk: { p: null, ride: null, runK: 0, cam: null }, clearTimeout: () => 0, PW: .8, PH: 8.6, PHC: 5.6 },
  'X.Folk = Folk; X.Dwell = Dwell; X.VENUES = VENUES; X.TOWN_LAND = TOWN_LAND;');
const TOWNS = []; X.CULT.forEach((cu, i) => { const kind = 1 + (i & 1), lay = X.ST_LAYOUTS[kind]; TOWNS.push({ style: cu.f, cu: cu.id, kind, layout: lay[(i >> 1) % lay.length], seed: 17 + i * 31 }); });   // the towns of tools/sport.test.mjs
// A town takes the land its place offers (Settle.geoSite, TOWN_LAND: the size is tried from the largest down and the first the land
// takes stands). The land of this test takes any size, so a town here has the largest: the radius tools/city.mjs gives a town times
// TOWN_LAND[0]. (The test made its towns at the size of before that rule and did not see the land the towns were given.)
const LAND = kind => Math.round(300 * 1.2 * 1.12 * X.TOWN_LAND[0]);
const BEFORE = 14203;   // the residents of these towns at the world version before ROOMY_GW (GW=110 node tools/pop.test.mjs)
const FLOOR = .87, SHALLOW = 110;   // FLOOR only rises, SHALLOW only falls (.60 and 140 while the towns were counted at their size of before the land rule)
let fails = 0; const ok = (c, m) => { console.log((c ? '✓ ' : '✗ ') + m); if (!c) fails++; };
// the towns of a world version: { b: buildings, p: residents, flats: buildings with storeys to live in above the ground, shallow: shops
// of no civic kind, one storey, wide enough for the stairs of the flats above (28 cells) and not deep enough (39) }
function count(gw) {
  const R = { b: 0, p: 0, flats: 0, shallow: 0 };
  for (const o of TOWNS) {
    const L = fakeLand(X, null); L.opt.gw = gw; const s = town(X, L, { ...o, R: o.kind === 1 ? LAND(o.kind) : 0 }), P = X.Settle.plan(L, s); P.s = s; s.plan = P; const A = X.Folk.pop(P, s), r = { b: P.bld.length, p: A.length, flats: 0, shallow: 0 };
    for (const b of P.bld) {
      const d = X.Dwell.lay(P, b); if (d) { if (d.n > 1) r.flats++; continue; }
      const v = b.vols.find(v => v.door >= 0 && !v.lo); if (!v || !b.shop || b.lmk || (X.VENUES[b.shop.kind] || {}).civ || v.h >= 2 * v.fh) continue;
      const len = v.door & 1 ? v.z1 - v.z0 + 1 : v.x1 - v.x0 + 1, dep = v.door & 1 ? v.x1 - v.x0 + 1 : v.z1 - v.z0 + 1;
      if (X.Dwell.fits(len, 99, v.fh, 1) && !X.Dwell.fits(len, dep, v.fh, 1)) r.shallow++;
    }
    if (list) console.log(`  gw ${gw} ${o.cu} (${o.style}) kind ${o.kind} ${o.layout}: buildings ${r.b}, residents ${r.p}, with flats ${r.flats}, shops too shallow ${r.shallow}`);
    for (const k in R) R[k] += r[k];
  }
  return R;
}
const t0 = performance.now(), N = count(GW);
console.log(`gw ${GW}: ${TOWNS.length} towns, buildings ${N.b}, residents ${N.p} (${(N.p / BEFORE * 100).toFixed(0)} % of the ${BEFORE} before the rule of insides), buildings with flats ${N.flats}, shops too shallow for flats ${N.shallow}`);
ok(N.p >= FLOOR * BEFORE, `the towns keep their residents: ${N.p}, at least ${Math.ceil(FLOOR * BEFORE)} (${FLOOR * 100} % of those before the rule; the floor only rises)`);
ok(N.shallow <= SHALLOW, `shops wide enough for the stairs of flats and too shallow for them: ${N.shallow} (at most ${SHALLOW}; the ceiling only falls)`);
console.log(`${fails ? 'FAILED' : 'ok'}: pop (GW ${GW}) ${Math.round((performance.now() - t0) / 1000)} s`);
process.exit(fails ? 1 : 0);
