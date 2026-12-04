// The sizes of the world against build/scale.mjs: node tools/scale.test.mjs [--md]
// Measures people, vehicles, streets, roads, bridges, buildings, furniture and animals of the CURRENT generator (GENV in
// src/game/75_seed.js) without a browser, and fails when a size drifts out of its range. Checks marked todo in the table are printed as
// pending (their owner has not done them yet) and do not fail. --md prints the table as Markdown (docs/SCALE.md).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { itemDef } from '../build/dsl.mjs';
import { SCALE, CELL, VOXEL } from '../build/scale.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
for (const f of fs.readdirSync(path.join(ROOT, 'build/items')).sort()) await import(pathToFileURL(path.join(ROOT, 'build/items', f)));
const { PPL, BUS } = await import('../build/items/96_town.mjs'), { CAR } = await import('../build/items/71_cars.mjs');
const src = f => fs.readFileSync(path.join(ROOT, 'src/game', f + '.js'), 'utf8');
const grab = (f, re, what) => { const m = src(f).match(re); if (!m) throw new Error(`cannot find ${what} in src/game/${f}.js: update tools/scale.test.mjs`); return m; };
const GENV = new Function('return ' + grab('75_seed', /const GENV = (\{[^}]*\})/, 'GENV')[1])();
const M = {};   // id → measured value (metres, or degrees for stairs)
const V = n => n * VOXEL, Cl = n => n * CELL;

// ---- windmills and wind turbines ----
{ const mk = k => { const m = grab('35_mill', new RegExp('\\n  ' + k + ': \\{[^}]*R: (\\d+), hub: (\\d+)'), 'MILL_KIND.' + k); return [Cl(2 * +m[1]), Cl(+m[2])]; };
  [M['mill.turbine.rotor'], M['mill.turbine.hub']] = mk('turbine'); [M['mill.dutch.span'], M['mill.dutch.hub']] = mk('dutch'); M['mill.tower.span'] = mk('tower')[0]; M['mill.medit.span'] = mk('medit')[0]; M['mill.post.span'] = mk('post')[0]; [M['mill.pump.wheel'], M['mill.pump.hub']] = mk('pump'); }

// ---- people ----
const H = q => q.leg + q.body + q.head;
M['person.kid.h'] = V(H(PPL.build[0])); M['person.adult.h'] = V(H(PPL.build[2])); M['person.tall.h'] = V(H(PPL.build[3]));
M['person.w'] = V(Math.max(...PPL.build.map((q, b) => PPL.make({ b, h: 1, f: 0, g: 0, t: 0, s: 0, o: 0, x: 0 }).size[0])));
{ const m = grab('70_walk', /const PW = ([\d.]+), PH = ([\d.]+), EYE = ([\d.]+)/, 'PH / EYE'); M['player.h'] = Cl(+m[2]); M['player.eye'] = Cl(+m[3]); }

// ---- vehicles ----
const looks = c => Array.from({ length: 24 }, (_, n) => CAR.make(CAR.look(c, n)));
const rng = (arr, f) => [Math.min(...arr.map(f)), Math.max(...arr.map(f))];
M['car.w'] = rng(looks('car'), m => V(m.veh.bw || m.size[0] - 4));
for (const c of ['car', 'car_mini', 'car_van', 'car_pickup', 'car_xl', 'car_tri']) M[c + '.len'] = rng(looks(c), m => V(m.size[2]));
M['car_tri.w'] = rng(looks('car_tri'), m => V(m.size[0] - 4));
M['car_monster.w'] = rng(looks('car_monster'), m => V(m.size[0])); M['car_monster.tyre'] = rng(looks('car_monster'), m => V(2 * m.veh.wr)); M['car_monster.h'] = rng(looks('car_monster'), m => V(m.size[1]));
M['bus.len'] = V(BUS.D); M['bus.w'] = V(BUS.W); M['bus.h'] = V(BUS.H);
const size = id => { const d = itemDef(id); if (!d) throw new Error('no item ' + id); return d.meta.size; };
M['fire.len'] = V(size('car_fire')[2]); M['fire.w'] = V(size('car_fire')[0]); M['tractor.len'] = V(size('tractor')[2]);
{ const s = size('plane'); M['plane.len'] = V(s[2]); M['plane.span'] = V(s[0]); }
{ const s = size('plane_prop'); M['prop.len'] = V(s[2]); M['prop.span'] = V(s[0]); }
{ const s = size('plane_sea'); M['sea.len'] = V(s[2]); M['sea.span'] = V(s[0]); }   // the seaplane (AIRC.sea)   // the turboprop (AIRC, build/items/96_town_air.mjs)   // a big model (59_dsl.js): drawn in chunks, its voxels are 5 cm like any other's

// the railway (79_train.js): a vehicle is two half models of 96_train.mjs back to back, so a coach is twice the model long
{ const { TRAIN } = await import('../build/items/96_train.mjs'), m = grab('35_track', /RL_RAIL = ([\d.]+), RL_PW = \[[\d, ]+\], RL_PH = ([\d.]+)/, 'RL_RAIL, RL_PH');
  M['train.w'] = V(TRAIN.W); M['train.h'] = V(TRAIN.H); M['train.len'] = V(2 * TRAIN.D);
  M['rail.gauge'] = Cl(2 * +m[1]); M['rail.platform'] = Cl(+m[2] - 1); }   // the rails ±RL_RAIL off the middle; the rail top is one cell over the bed, the platform RL_PH

// ---- town streets, stalls, stops, lamps ----
const { load } = await import('./city.mjs');
process.env.GW = String(GENV.gw);
const X = load([], {}, 'X.Street = Street; X.LAMP = LAMP_H; X.STOP = STOP_R; X.PIT = PIT_W; X.GAR = { GAR_H, dims: Garage.dims.bind(Garage) }; X.townFh = townFh; X.ROOMY_GW = ROOMY_GW; X.DW_ST = DW_ST');
{
  const ps = [1, 2].flatMap(k => X.Street.set(k) || []), lane = p => Cl(p.lw);   // towns and cities; villages (kind 0) apart
  const main = ps.filter(p => p.c <= 1 && !p.ow), side = ps.filter(p => p.c >= 2 || p.ow), vil = [].concat(X.Street.set(0));
  M['street.lane.main'] = rng(main, lane); M['street.lane.side'] = rng(side, lane); M['street.lane.village'] = rng(vil, lane);
  M['street.parking'] = rng(ps.filter(p => p.pk), p => Cl(p.pk)); M['street.walk'] = rng(ps.filter(p => p.sw), p => Cl(p.sw)); M['street.walk.main'] = rng(main.filter(p => p.sw), p => Cl(p.sw));
}
M['street.stall'] = Cl(X.PIT);
M['street.stop'] = Cl(X.STOP);
{ const L = X.LAMP(); M['lamp.town'] = Cl(L.town); M['lamp.city'] = Cl(L.city); M['lamp.village'] = Cl(L.village); }
{ const g = X.GAR.dims(1, 4); M['carpark.stall'] = Cl(g.PIT || 12); M['carpark.level'] = Cl(X.GAR.GAR_H); }

// ---- roads between towns, bridges, interchanges ----
const RD = new Function('return ' + grab('35_roads', /const RD_CLS = (\[.*?\]);/, 'RD_CLS')[1])();
const laneOf = C => (C.w - 2.6 - C.md - 1.4) / C.ln;   // the lane of a class (35_roads: the edge lines at w − 2.6, the median md, 1.4 to the first line)
M['road.track'] = Cl(RD[1].w * 2); M['road.lane'] = rng([RD[2], RD[3], RD[4]], C => Cl(laneOf(C))); M['road.ramp'] = Cl(RD[6].w * 2);
M['span.level'] = Cl(+grab('35_span', /const XG_CLR = (\d+)/, 'XG_CLR')[1]);
M['span.rail'] = Cl(+grab('35_span', /SP_RAIL = (\d+)/, 'SP_RAIL')[1]); M['span.foot'] = Cl(2 * grab('35_span', /SP_FOOT = ([\d.]+)/, 'SP_FOOT')[1]);   // parapet over the deck; the footbridge deck, both halves
{ const m = grab('35_tunnel', /TN_HS = (\d+), TN_HC = (\d+), TN_HR = ([\d.]+), TN_WK = (\d+)/, 'TN_HS TN_HC TN_HR TN_WK'), hs = +m[1], hc = +m[2], hr = +m[3], wk = +m[4];
  // the clear height over the middle of a tube (Tunnel.crown), for the classes that have tunnels; the walkway from the edge of the road to the wall
  M['tunnel.h'] = rng([RD[2], RD[3], RD[4]], C => { const W = C.w + wk, wt = C.md ? (W - C.md - 1) / 2 : W; return Cl(hs + Math.round(Math.min(hc, wt * hr))); }); M['tunnel.walk'] = Cl(wk); }

// ---- buildings ----
{
  const s = src('40_house'), lines = s.split('\n').filter(l => /^const (HM|HM_\w+|houseM|stairOf)\b/.test(l)).join('\n');
  const { hm, st } = new Function(lines + '; return { hm: houseM({ gh: ' + GENV.gh + ' }), st: stairOf };')();
  M['house.storey'] = Cl(hm.fh); M['house.room'] = hm.k; M['house.corridor'] = Cl(hm.cw); M['house.door.w'] = Cl(hm.dw); M['house.door.h'] = Cl(hm.dh);   // the clear opening (gw 22: 5 × 11 cells = 1.0 × 2.2 m)
  const t = hm.st || 1; M['house.stair'] = Math.atan2(1, t) * 180 / Math.PI;   // one cell of rise on t cells of tread
  // the garage of 40_house.js: ga of the metrics (GA0 before gh 7), its door from g0 + di to g1 - di and di cells tall
  const ga = hm.ga || new Function(s.split('\n').filter(l => /^const GA0\b/.test(l)).join('\n') + '; return GA0;')();
  M['house.garage.door.w'] = Cl(ga.w - 2 * ga.di + 1); M['house.garage.door.h'] = Cl(ga.dh);
}
if (GENV.gw >= X.ROOMY_GW) { M['town.stair'] = Math.atan2(1, X.DW_ST.T) * 180 / Math.PI; M['town.stair.w'] = Cl(X.DW_ST.W); M['town.room'] = Cl(X.DW_ST.RM); }
M['town.storey'] = Cl(Math.min(...Object.values(X.ST_STYLES).map(st => X.townFh(st.fh))));   // 34_settle.js townFh: the storey of a style in the worlds of this build

// ---- sports grounds and halls (79_bldg.js: SPR, BLDG_RL; the sizes drawn and given to the games come from them) ----
{
  const b = src('79_bldg'), SPR = new Function('return ' + grab('79_bldg', /const SPR = (\{.*?\});/, 'SPR')[1])(), RL = new Function('return ' + grab('79_bldg', /const BLDG_RL = (\{.*?\});/, 'BLDG_RL')[1])();
  const RG = +grab('79_bldg', /const REAL_GW = (\d+)/, 'REAL_GW')[1];
  if (GENV.gw >= RG) {
    M['sport.goal.h'] = Cl(SPR.goal[1]); M['sport.goal.w'] = Cl(SPR.goal[0]);   // the posts at ±(w+1)/2, the bar at h: w × h clear
    { const m = grab('79_sport', /const bw = Bldg\.real\(H\.L\) \? (\d+) : \d+, bh = Bldg\.real\(H\.L\) \? (\d+) : \d+/, 'the yard box goal'); M['sport.box.goal.h'] = Cl(+m[2]); }
    // the lot of an open-air ground: BLDG_RL when it has a real one, else its row in BLDG
    const lot = k => RL[k] || new Function('return ' + grab('79_bldg', new RegExp('\\n  ' + k + ': \\{ n: [^\\n]*?(\\{|, )w: (\\[\\d+, \\d+\\]), d: (\\[\\d+, \\d+\\])'), k)[0].replace(/^[^w]*w: (\[\d+, \d+\]), d: (\[\d+, \d+\]).*$/s, '({ w: $1, d: $2 })'))();
    const P = lot('pitch'), Co = lot('courts');
    M['sport.pitch.len'] = rng(P.w, w => Cl(w - 9)); M['sport.pitch.wid'] = rng(P.d, d => Cl(d - 9));   // the field: lines 4 in from the fence (pitch(): u0 4 … len − 5)
    // courts(): the real lines where the lot holds them (fits: the court + 12 / 8 cells along, + 12 / 4 across, inside u0 3 … len − 4), else the lines of the lot
    const court = (cl, cw, ml, mw) => { const ok = Co.w[0] - 7 >= cl + ml && Co.d[0] - 7 >= cw + mw; return ok ? [Cl(cl), Cl(cw)] : [rng(Co.w, w => Cl(w - 11)), rng(Co.d, d => Cl(d - 11))]; };
    [M['sport.basket.len'], M['sport.basket.wid']] = court(SPR.basket[0], SPR.basket[1], 8, 4); M['sport.rim'] = Cl(SPR.rim);
    [M['sport.tennis.len'], M['sport.tennis.wid']] = court(SPR.tennis[0], SPR.tennis[1], 12, 12); M['sport.tennis.net'] = Cl(SPR.tnet + 1);
    M['sport.volley.net'] = Cl(SPR.vnet + 1); M['sport.volley.len'] = Cl(SPR.vcourt[0]); M['sport.lane'] = Cl(+grab('79_bldg', /rl = Bldg\.real\(H\.L\), ln = (\d+), T =/, 'the stadium lanes')[1]);
    M['hall.row'] = Cl(SPR.row); M['hall.seat'] = Cl(SPR.seat);
    M['pool.lane'] = Cl(+grab('79_bldg', /u \+= Bldg\.real\(K\.L\) \? (\d+) : 7/, 'the pool lanes')[1]); M['pool.len'] = rng(RL.pool.d, d => Cl(d - 16)); M['bowling.len'] = rng(RL.bowling.d, d => Cl(d - 18));
    void b;
  }
}

// ---- furniture and animals ----
const IT = { 'item.door': ['door', 1], 'item.bed_single': ['bed_single', 2], 'item.bed_double': ['bed_double', 0], 'item.chair': ['chair', 1], 'item.desk': ['desk', 1], 'item.fridge': ['fridge', 1],
  'item.wardrobe': ['wardrobe', 1], 'item.bathtub': ['bathtub', 0], 'item.sofa3': ['sofa3', 0], 'item.bench_seat': ['bench_seat', 1], 'item.street_lamp': ['street_lamp', 1],
  'animal.horse': ['horse', 1], 'animal.cow': ['cow', 1], 'animal.dog': ['dog', 1], 'animal.cat': ['cat', 1] };
for (const id in IT) M[id] = V(size(IT[id][0])[IT[id][1]]);

// ---- every catalog item against its real size (build/scale_items.mjs): a new item without a line there fails ----
const CAT = { ok: 0, ex: 0, bad: [], miss: [] }, f2 = v => (Math.round(v * 100) / 100).toString();
{
  const { allDefs, dslSize } = await import('../build/dsl.mjs'), { REAL, CLASS, band } = await import('../build/scale_items.mjs');
  for (const d of allDefs()) {
    const s = dslSize(d.meta).map(V), mx = Math.max(...s); let r = REAL[d.id], lo, hi;
    if (r && r.x) { CAT.ex++; continue; }
    if (r) [lo, hi] = band(r); else { const c = CLASS.find(c => c.test(d)); if (!c) { CAT.miss.push(d.id); continue; } [lo, hi] = [c.lo, c.hi]; }
    if (mx < lo - 1e-6 || mx > hi + 1e-6) CAT.bad.push(`${d.id} ${f2(mx)} m, real ${r ? r.lo + '…' + r.hi : 'class'} (allowed ${f2(lo)}…${f2(hi)})`); else CAT.ok++;
  }
}

// ---- a machine in the air keeps the blocks out of the body of its model (78_rotor.js): the points of its body are those of the model
// that flies (Rotor.body from H.rad / H.ht, which 79_law.js takes from the model), never the numbers of the machine they were written for ----
const FLY = [];
{
  const { allDefs, dslSize } = await import('../build/dsl.mjs'), R = src('78_rotor');
  const ROTOR = new Function('return ' + grab('78_rotor', /const ROTOR = (\{[\s\S]*?\n\});/, 'ROTOR')[1])();
  const body = new Function('ROTOR', 'return { ' + grab('78_rotor', /\n  (body\(H\) \{.*\}),\n/, 'Rotor.body')[1] + ' }.body')(ROTOR);
  if (!/P = this\.P; let m = 0/.test(R) || (R.match(/this\.P = this\.body\(H\)/g) || []).length < 2) FLY.push('Rotor.pose does not test the points of the body that flies (Rotor.body)');
  if (!/rad: this\.dim\(it\)\.rad, ht: this\.dim\(it\)\.ht/.test(src('79_law'))) FLY.push('the police helicopter does not take its size from its model (Law.dim)');
  for (const d of allDefs()) {
    if (!/^heli/.test(d.id)) continue;
    const z = dslSize(d.meta).map(v => v * .25), rad = Math.max(z[0], z[2]) / 2, ht = z[1], P = body({ rad, ht });   // cells, as Law.dim
    const tail = Math.max(...P.map(p => Math.abs(p[0]))), tip = Math.max(...P.map(p => Math.abs(p[1]))), top = Math.max(...P.map(p => p[2]));
    if (Math.abs(tail - rad) > rad * .1 || tip < rad * .7 || tip > rad || top < ht * .85 || top > ht) FLY.push(`${d.id}: the body tested in flight (tail ${f2(Cl(tail))} m, rotor ${f2(Cl(tip))} m, top ${f2(Cl(top))} m) is not its model (${f2(Cl(rad))} m to the tail, ${f2(Cl(ht))} m high)`);
  }
}

// ---- judge ----
const fmt = v => v == null ? '—' : Array.isArray(v) ? (v[0] === v[1] ? fmt(v[0]) : fmt(v[0]) + '…' + fmt(v[1])) : (Math.round(v * 100) / 100).toString();
let fail = 0, pend = 0, ok = 0; const rows = [];
for (const c of SCALE) {
  const v = M[c.id], lo = Array.isArray(v) ? v[0] : v, hi = Array.isArray(v) ? v[1] : v, e = 1e-6;
  const good = v != null && (c.lo == null || lo >= c.lo - e) && (c.hi == null || hi <= c.hi + e);
  const st = v == null ? (c.todo ? 'pending' : 'unmeasured') : good ? 'ok' : c.todo ? 'pending' : 'FAIL';
  if (st === 'ok') ok++; else if (st === 'pending') pend++; else fail++;
  rows.push({ c, v, st, hint: c.todo && good ? ' (in range now: drop todo)' : '' });
}
if (process.argv.includes('--md')) {
  console.log(`# Scale of the world\n\nGenerated by \`node tools/scale.test.mjs --md\` from \`build/scale.mjs\` (GENV gh ${GENV.gh} · gl ${GENV.gl} · gw ${GENV.gw}). 1 cell = 20 cm, 1 voxel = 5 cm.\nThe person is 1.75 m tall (eyes 1.6 m), 0.6 m wide; the car is 2.1 m wide. Widths a person or a car passes through are real × 1.15, heights are real. Trees are not scaled.\n`);
  console.log('| What | Game, m | Range, m | Real, m | Owner | State |\n|---|---|---|---|---|---|');
  for (const r of rows) console.log(`| ${r.c.what} | ${fmt(r.v)} | ${fmt(r.c.lo)}…${fmt(r.c.hi)} | ${r.c.real} | ${r.c.own} | ${r.st === 'ok' ? '✓' : r.st === 'pending' ? 'to do' : '✗'} |`);
  console.log(`\nCatalog: ${CAT.ok} items within their real sizes (\`build/scale_items.mjs\`), ${CAT.ex} exempt (miniatures, legends), ${CAT.bad.length} out of scale, ${CAT.miss.length} without a real size.`);
} else {
  for (const r of rows) console.log(`${r.st === 'ok' ? '✓' : r.st === 'pending' ? '◌' : '✗'} ${r.c.id.padEnd(22)} ${fmt(r.v).padStart(11)}  [${fmt(r.c.lo)} … ${fmt(r.c.hi)}]  ${r.c.what}${r.st === 'pending' ? '  — to do: ' + r.c.own : ''}${r.hint}`);
  console.log(`\n${ok} in scale, ${pend} pending (owners named), ${fail} out of scale (GENV gh ${GENV.gh} · gl ${GENV.gl} · gw ${GENV.gw})`);
  console.log(`catalog: ${CAT.ok} items in scale, ${CAT.ex} exempt (miniatures, legends), ${CAT.bad.length} out of scale, ${CAT.miss.length} without a real size`);
  for (const l of CAT.bad) console.log('✗ item ' + l); if (CAT.miss.length) console.log('✗ no line in build/scale_items.mjs: ' + CAT.miss.join(', '));
  for (const l of FLY) console.log('✗ ' + l);
  if (fail || CAT.bad.length || CAT.miss.length || FLY.length) { console.error('FAIL: sizes drifted from build/scale.mjs / build/scale_items.mjs'); process.exitCode = 1; }
}
