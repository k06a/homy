// A plan knows its settlement from its first step (docs/ARCHITECTURE.md "A record is whole when its maker hands it over"):
// node tools/planown.test.mjs
// A report from a phone (build 674): the frame of the sports grounds stopped with "undefined is not an object (P.s.y)" on arriving
// in a town. The plan of a settlement had no field for its settlement: the census of the residents wrote it into the plan in
// passing (Folk.popG), and thirty readers in twenty files read it. While the census was made in the frame that first saw the town
// every reader came after it; since the census comes in steps (Folk.warm) a system of the frame can ask the plan first.
// No browser: the plans of hand-made towns (tools/city.mjs), the frame of the sports grounds itself.
//  1. A plan names its settlement before anybody has asked for the residents: the whole plan, and the half-made one the steps hide.
//  2. The frame of the sports grounds runs on a plan nobody has counted the residents of, and the grounds it finds are the grounds
//     found after the census (the order of the askers changes nothing).
//  3. Nobody but the maker of the plan writes the field: no file of src/game outside 34_settle_plan.js assigns `<plan>.s`.
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
process.env.GW = process.env.GW || String((await import('./genv.mjs')).GW);
const { load, fakeLand, town } = await import('./city.mjs');
const Life = { T: 3 * 24 + 12, h: 12, vis: [], dogs: [], person: () => null }, Anim = { t: 0 };
const stubs = () => ({ Life, Anim, LIFE_DOGS: ['Rex', 'Bim'], LIFE_FUR: [['#a0a0a0', '#808080']], TOWN_COL: { skin: ['#e8b89a'], car: ['#b8443c'] }, sexed: (s, t) => t, Sit: { on: null },
  Evt: { list: [] }, toast() {}, Sfx: { play() {} }, Mind: { like: () => 1, strings: [] }, Town: { cars: [], ready: () => true, it: () => null, hitU: () => false, make: () => ({}) }, _turn: (a, b) => b,
  lifeOn: () => true, Walk: { p: null, ride: null, runK: 0, cam: null, w: null }, clearTimeout: () => 0, PW: .8, PH: 8.6, PHC: 5.6 });
const X = load(['71_drop', '77_folk', '77_folk_cars', '77_folk_fam', '77_folk_ways', '78_ball', '79_circus', '79_fest', '79_icevan', '79_sport'], stubs(),
  'X.Folk = Folk; X.Sport = Sport; X.Ball = Ball; X.Walk = Walk; X.CULT = CULT;');
const { Settle, Sport, Folk, Ball, Walk } = X;
const fails = [], ok = (c, m) => { if (c) console.log('✓ ' + m); else { fails.push(m); console.log('✗ ' + m); } };
const land = () => fakeLand(X, null);
// a village, and a town and a city that have a ground on a lot of their own (a pitch, a court, a yard: P.gnd), as the town of the report had
const TOWNS = [];
for (const kind of [0, 1, 2]) for (let i = 0; i < X.CULT.length; i++) {
  const cu = X.CULT[(i * 5 + kind) % X.CULT.length]; if (!X.ST_STYLES[cu.f].kinds[kind]) continue;
  const o = { style: cu.f, cu: cu.id, kind, layout: X.ST_LAYOUTS[kind][i % X.ST_LAYOUTS[kind].length], seed: 17 + i * 31 }, L = land(), P = Settle.plan(L, town(X, L, o));
  if (!kind || (P.gnd || []).length) { TOWNS.push(o); break; }
}
assert(TOWNS.length === 3, 'a village, a town and a city of the sample');
const name = o => `${o.cu} ${['village', 'town', 'city'][o.kind]}`;
const gtext = L => L.map(G => [G.k, G.n, Math.round(G.x * 4), Math.round(G.z * 4), G.y].join(',')).join(' ');

// ---- 1. the plan names its settlement ----
for (const o of TOWNS) {
  const L = land(), s = town(X, L, o);
  let half = 0, named = 0;
  while (!Settle.step(L, s, 0)) { half++; if (s.pj && s.pj.P && s.pj.P.s === s) named++; }   // (0 ms: one stage a call)
  ok(half > 3 && named === half, `${name(o)}: the half-made plan names its settlement at every one of its ${half} stops (${named})`);
  ok(s.plan && s.plan.s === s && !s.plan.folk, `${name(o)}: the whole plan names its settlement before any census`);
}

// ---- 2. the frame of the sports grounds before the census ----
for (const o of TOWNS) {
  const L = land(), s = town(X, L, o), P = Settle.plan(L, s), p = { x: s.x, y: s.y, z: s.z };
  Settle.at = () => s; Settle.soon = () => s.plan; Settle.on = true; Walk.w = { inf: 1, T: L.T }; Walk.p = p; Folk.list = [];
  Ball.make = (k, x, y, z, o2) => ({ k, x, y, z, ...o2 }); Ball.drop = () => {};
  Sport.reset(); let err = null;
  try { Sport.tick(1 / 60, p); } catch (e) { err = e; }
  ok(!err, `${name(o)}: the frame of the grounds runs on a plan without a census` + (err ? ` (${err.message})` : ''));
  const g1 = err ? '' : gtext(Sport.grounds(P));
  const L2 = land(), s2 = town(X, L2, o), P2 = Settle.plan(L2, s2); Folk.pop(P2, s2);
  const g2 = gtext(Sport.grounds(P2));
  ok(g1 === g2 && Sport.grounds(P2).every(G => G.y === s2.y), `${name(o)}: the same ${Sport.grounds(P2).length} grounds whoever asks first`);
}

// ---- 3. one writer ----
{
  const dir = path.join(ROOT, 'src/game'), bad = [];
  // (but the maker, and the hand-over of a whole plan between threads: it takes the settlement off and puts the page's one back)
  for (const f of fs.readdirSync(dir).filter(f => f.endsWith('.js') && f !== '34_settle_plan.js' && f !== '34_settle_work.js'))
    fs.readFileSync(path.join(dir, f), 'utf8').split('\n').forEach((ln, i) => { if (/\b(P|plan|s\.plan|P2|pl)\.s = /.test(ln)) bad.push(`${f}:${i + 1}`); });
  ok(!bad.length, 'nobody but the maker of the plan writes the settlement of a plan' + (bad.length ? ': ' + bad.join(', ') : ''));
  ok(/\bP = s\.plan = \{\s*s, /.test(fs.readFileSync(path.join(dir, '34_settle_plan.js'), 'utf8')), 'the maker of the plan writes it');
}

if (fails.length) { console.log(`\n${fails.length} failed`); process.exit(1); }
console.log('\nplanown: all good');
