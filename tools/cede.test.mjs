// The one law of the seats (docs/ARCHITECTURE.md "Nobody is put out of a vehicle"): node tools/cede.test.mjs
// Anton (2026-12-03): nobody dies and nobody is thrown out. A driver or a passenger whose seat is asked for moves over to a free one, a
// vehicle with no free place cannot be got into, and on a scooter or a horse the former rider rides on as the second one.
// No browser: Drive.cede (src/game/78_drive.js) with the seat bookkeeping of Town (seat, stand, vacate, room of 74_town.js) on every
// vehicle of TOWN_VEH that has a seat, with every number of people aboard. Fails when:
//  1. a taken seat is asked for while a place is free, and whoever sat there is not on the nearest free seat (one of the same row counts
//     SEAT_ROW times nearer than one of another row: the driver of a car slides over to the seat beside; else on a standing place),
//     is no longer of the crew, or has no seat to come back to (o.back);
//  2. a vehicle with every place taken lets somebody in, or anybody aboard changes place or leaves the crew for it;
//  3. a seat a player holds is given up;
//  4. the rider of a scooter does not step back on its deck, or the rider of a horse, a bicycle, a motorcycle or a quad is not the
//     second one after the change;
//  5. a vehicle has one place only and is not in ONE below with the reason why it cannot carry two (and ONE names nothing that can);
//  6. the code knows a way out of a vehicle for somebody whose seat was asked for (u.out, o.wp: until build 558 the people of a full
//     vehicle got out and waited beside it);
//  7. the plan of the residents counts more places in a class of cars than its smallest look has (FOLK_SEATS of 77_folk_cars.js against
//     CAR.body: whoever rides along with a resident gets a seat by the class, the look is only drawn), or a class they drive has no row.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { VM_FAST } from './vmfast.mjs';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), SRC = path.join(ROOT, 'src/game');
const src = f => fs.readFileSync(path.join(SRC, f), 'utf8');
// the vehicles: the table of 74_town.js and what other files add to it as plain data
for (const f of fs.readdirSync(path.join(ROOT, 'build/items')).sort()) await import(pathToFileURL(path.join(ROOT, 'build/items', f)));
const { BUS, PLANE } = await import('../build/items/96_town.mjs'), { CAR, TOW } = await import('../build/items/71_cars.mjs'), { TRACTOR_TOOL, TRUCK } = await import('../build/items/96_work.mjs');
const town = src('74_town.js');
const VEH = new Function('CAR', 'BUS', 'PLANE', 'TOW', 'TRACTOR_TOOL', 'TRUCK', town.slice(town.indexOf('const TOWN_VEH'), town.indexOf('const TOWN_EMO')) + '; return TOWN_VEH;')(CAR, BUS, PLANE, TOW, TRACTOR_TOOL, TRUCK);
for (const f of fs.readdirSync(SRC).filter(f => f.endsWith('.js') && f !== '74_town.js')) for (const m of src(f).matchAll(/^TOWN_VEH\.(\w+) = (\{.*?\});/gm)) { try { VEH[m[1]] = new Function('return ' + m[2])(); } catch (e) {} }
// a vehicle one person has: why nobody can ride along (5)
const ONE = {
  skateboard: 'a board carries one', longboard: 'a board carries one', snowboard: 'a board carries one', roller_skates: 'a pair of skates', ski_pair: 'a pair of skis',
  kayak: 'a kayak with one cockpit', car_cargo3: 'a cargo trike with one saddle', train_loco: 'the cab of the engine driver, nobody gets in',
  unicorn: 'an animal only the player rides: nobody sits there before', camel: 'an animal only the player rides: nobody sits there before', dragon: 'an animal only the player rides: nobody sits there before',
};
const SECOND = { horse: 1, bicycle: 1, motorcycle: 1, scooter: 1, quad: 1 }, DECK = ['kick_scooter', 'escooter'];   // (4)

// Drive with the real seat bookkeeping of Town
const method = (t, name) => { const i = t.indexOf('\n  ' + name + '('); if (i < 0) throw new Error('no Town.' + name); let d = 0, j = t.indexOf('{', i); for (let k = j; ; k++) { if (t[k] === '{') d++; else if (t[k] === '}' && !--d) return t.slice(i + 3, k + 1); } };
const stub = new Proxy(function () {}, { get: (t, k) => k === Symbol.toPrimitive ? () => '' : stub, apply: () => stub, construct: () => stub });
const G = { Math, Object, Array, Number, JSON, Map, Set, console, clamp: (x, a, b) => x < a ? a : x > b ? b : x };
const ctx = vm.createContext(new Proxy(G, { has: () => true, get: (t, k) => k in t ? t[k] : k in globalThis ? globalThis[k] : stub }));
vm.runInContext(VM_FAST + 'this.TownSeats = {' + ['seat', 'stand', 'vacate', 'room'].map(n => method(town, n)).join(',\n') + '};\n' + src('78_drive.js') + '\n;this.Drive = Drive;', ctx);
G.Town = new Proxy(ctx.TownSeats, { get: (t, k) => k in t ? t[k] : stub });
const ROW = +/const SEAT_ROW = ([\d.]+)/.exec(src('78_drive.js'))[1];
const { Drive } = ctx, bad = [], say = s => bad.push(s);

const unit = (id, v) => { const D = Math.max(40, ...v.seats.map(s => s[1] + 20), ...(v.stand || []).map(s => s[1] + 20)); return { id, veh: v, x: 0, y: 0, z: 0, yaw: 0, occ: [], sto: [], crew: [], it: { model: { size: [40, 40, D] } }, inst: {} }; };
const person = k => ({ k, inst: { legs: 1, arms: 0, hip: 9 } });
const where = (u, o) => o.seat != null ? 's' + o.seat : o.st != null ? 'd' + o.st : 'out';
let n = 0, cases = 0;
for (const [id, v] of Object.entries(VEH)) {
  if (!v.seats || !v.seats.length) continue; n++;
  const S = v.seats.length, T = (v.stand || []).length, places = S + T;
  if (places === 1 && !ONE[id]) say(`${id}: one place only and no reason in ONE why it cannot carry two: whoever rides it cannot move over`);
  if (places > 1 && ONE[id]) say(`${id}: has ${places} places, and ONE says "${ONE[id]}"`);
  // people on the first k seats, then on every seat and the first t standing places; then seat `ask` is asked for
  for (let k = 1; k <= S; k++) for (let t = 0; t <= (k === S ? T : 0); t++) for (const ask of S > 6 ? [0, 1, k - 1] : [...Array(k).keys()]) {
    if (ask >= k) continue; cases++;
    const u = unit(id, v), P = [];
    for (let j = 0; j < k; j++) { const o = person(j); G.Town.seat(u, o, j); u.crew.push(o); P.push(o); }
    for (let j = 0; j < t; j++) { const o = person(S + j); G.Town.stand(u, o, j); u.crew.push(o); P.push(o); }
    const was = P.map(o => where(u, o)), o = P[ask], full = k === S && t === T, tag = `${id} with ${k} of ${S} seats${T ? ` and ${t} of ${T} standing places` : ''} taken, seat ${ask} asked for`;
    // the nearest free seat as the law promises it, measured here
    let near = -1, nd = 1e9; const [a, b] = Drive.seatAB(u, ask); for (let j = 0; j < S; j++) if (!u.occ[j]) { const q = Drive.seatAB(u, j), d = Math.hypot((q[0] - a) * ROW, q[1] - b); if (d < nd) { nd = d; near = j; } }
    const ok = Drive.cede(u, ask, 0), now = P.map(o => where(u, o));
    if (u.crew.length !== P.length || P.some(o => !u.crew.includes(o)) || now.includes('out') || u.out) say(`${tag}: somebody is out of the vehicle (${now.join(' ')})`);
    if (full) { if (ok) say(`${tag}: a full vehicle let somebody in`); if (now.join() !== was.join()) say(`${tag}: a full vehicle, and its people moved: ${was.join(' ')} → ${now.join(' ')}`); continue; }
    if (!ok) { say(`${tag}: refused though a place is free`); continue; }
    if (u.occ[ask]) say(`${tag}: the seat is still taken`);
    if (now.filter((w, i) => w !== was[i]).length !== 1) say(`${tag}: ${was.join(' ')} → ${now.join(' ')}: more than the one who sat there moved`);
    if (near >= 0 ? o.seat !== near : o.st == null) say(`${tag}: whoever sat there is now at ${where(u, o)}, not on ${near >= 0 ? 'the nearest free seat ' + near : 'a standing place'}`);
    if (o.back !== ask) say(`${tag}: no seat to come back to (back ${o.back})`);
    if (k === 1 && ask === 0 && SECOND[id] != null && o.seat !== SECOND[id]) say(`${id}: its rider is at ${where(u, o)} after the change, not the second one`);
    if (k === 1 && ask === 0 && S >= 4 && v.seats[1][1] === v.seats[0][1] && o.seat !== 1) say(`${id}: its driver is at ${where(u, o)} after the change, not on the seat beside`);
    if (k === 1 && ask === 0 && DECK.includes(id) && o.st !== 0) say(`${id}: its rider is at ${where(u, o)} after the change, not on the deck behind`);
  }
  // 3. a seat a player holds
  { const u = unit(id, v); u.occ[0] = 'you'; if (Drive.cede(u, 0, 0) || u.occ[0] !== 'you') say(`${id}: the seat of a player was given up`); }
}
for (const id of [...Object.keys(SECOND), ...DECK]) if (!VEH[id]) say(`${id} is not a vehicle any more: the list of the test is old`);
// 6. no way out of a vehicle for a seat
{ const d = src('78_drive.js'), i = d.indexOf('\n  cede('), body = d.slice(i, d.indexOf('\n  // ---- getting out', i));
  if (/crew\.splice|\.wp\b|\.out\b/.test(body)) say('Drive.cede takes somebody out of the crew or puts them beside the vehicle');
  for (const f of ['78_drive.js', '74_town.js']) if (/\b[uc]\.out\b/.test(src(f))) say(`${f} still keeps people who wait outside a vehicle (u.out)`); }
{ const f = src('77_folk_cars.js'), FS = new Function('return ' + /const FOLK_SEATS = (\{[^}]*\})/.exec(f)[1])(), kinds = new Function('return ' + /const FOLK_CARS = (\[[^\]]*\])/.exec(f)[1])();
  for (const k of new Set([...kinds, ...Object.keys(FS)])) { const L = CAR.body[k] || (CAR.cat[k] ? [{ seats: CAR.make(CAR.cat[k]).veh.seats }] : null) /* (a car of the catalog, the car of a post: its one look) */, least = L ? Math.min(...L.map(b => b.seats ? b.seats.length : b.rows * 2)) : 0;
    if (!L) say(`${k}: a car of the residents with no bodies in CAR.body`); else if (FS[k] == null) say(`${k}: a car of the residents with no row in FOLK_SEATS`); else if (FS[k] > least) say(`${k}: FOLK_SEATS counts ${FS[k]} places, the smallest look of the class has ${least}`); } }
if (bad.length) { console.log(bad.slice(0, 40).map(s => '✗ ' + s).join('\n')); console.log(`cede: ${bad.length} failures`); process.exit(1); }
console.log(`cede ok: ${n} vehicles, ${cases} cases: whoever sat on an asked seat moved to the nearest free place and stayed aboard, a full vehicle let nobody in`);
