// The machines of the fields are driven by the farmers of the village (src/game/79_farm_folk.js), in headless Chrome.
//   node tools/farmfolk.test.mjs        (SEED=… for another world, HTML=… for another bundle)
// Who is at a wheel follows from the world alone, never from what a device happens to have planned:
//   1. the world alone: what a worker answers for a block of fields (its village, the farmers, the row of blocks) is what the page
//      works out itself, and asking makes no plan of a village on the page;
//   2. one person, one wheel: no farmer of a village has two blocks or two seats of one block, and the machines that share a farmer
//      (combine, plough, mower of one block) never have their windows of the clock open at once;
//   3. nothing rather than somebody else: while the answer is not there the machine is not made; with it, it is made with its driver;
//   4. the same person: the driver is the farmer of the row, built from numbers alone he has the name, the age and the look of the
//      resident the plan of the village gives (every farmer of every village asked), and a tap on him says who he is, what he does
//      and where he lives;
//   5. one person, one place: while the window is open he gets no body in the village, the card says what he drives, the camera
//      would go to the machine, a tap on the driver there opens the resident's card; one who was walking before the eyes walks on;
//      while it is not known who drives no farmer gets a body; after the window his day has him back;
//   6. cost: asking who is at a wheel takes microseconds (it is asked for every farmer of the village every frame);
//   7. back from the save: a machine the player had taken comes back after a reload with its farmer, not with a hired hand made
//      because the answer was not there yet at that moment.
import './chrome.mjs';   // Chrome as shipped in cloud containers (see there)
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';
import { TOWN } from './shots/lib.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const browser = await puppeteer.launch({ executablePath: process.env.CHROME || (process.platform === 'darwin' ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' : '/opt/pw-browsers/chromium'), headless: 'new', protocolTimeout: 0,
  args: ['--ignore-gpu-blocklist', '--enable-webgl', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--window-size=640,400'] });
const page = await browser.newPage(); await page.setViewport({ width: 640, height: 400 });
page.on('pageerror', e => console.log('[pageerror]', (e.stack || e.message).slice(0, 400)));
await page.goto('file://' + (process.env.HTML || path.join(ROOT, 'index.html')));
const until = async (js, what, n = 240) => { for (let i = 0; i < n; i++) { if (await page.evaluate(js).catch(() => false)) return true; await sleep(500); } console.log('timed out: ' + what); return false; };
await until('typeof G !== "undefined" && G.Lib.done && G.Lib.loaded >= G.Lib.total', 'the library');
await page.evaluate((P, seed) => { localStorage.setItem('hsh.lang', '"en"'); Object.assign(G.P, P, { site: ['town'] }); G.UIStart.setSeed(seed); G.Game.play(); }, TOWN, +(process.env.SEED || 20261129));
await until('!!G.Walk.w && G.Town.ready() && !G.Walk.arr', 'the world'); await sleep(4000);   // (!Walk.arr: the body has its ground, so the plan of the home town, which a frame of the start makes on the page, is made: Walk.arriving; the plans counted below are those the question makes)
const fails = [];

// the blocks with fields around, the villages of each from the workers, the same from the page
const found = await page.evaluate(async () => {
  const W = G.Walk, w = W.w, T = w.T, p = W.p, F = G.Farm, FF = G.FarmFolk, S = [], out = {};
  window.hourAt = t => { const L = G.Life, h = t % 24; L.T = t; L.h = h; F.T = t; W.dayT = h >= 7 && h < 21 ? (h - 7) / 14 * 1080 : 1080 + ((h - 21 + 24) % 24) / 10 * 360; G.Sky.t = null; };
  window.stay = (x, z) => { p.fly = true; p.x = x; p.z = z; p.y = T.at(Math.floor(x), Math.floor(z)) + 14; p.vy = 0; };
  window.nap = ms => new Promise(r => setTimeout(r, ms));
  G.Settle.over(T, p.x - 6000, p.z - 6000, p.x + 6000, p.z + 6000, S); const plans = () => S.filter(s => s.plan).length, p0 = plans();
  const L = []; for (let bz = Math.floor((p.z - 3000) / 336); bz <= Math.floor((p.z + 3000) / 336); bz++) for (let bx = Math.floor((p.x - 3000) / 256); bx <= Math.floor((p.x + 3000) / 256); bx++) { let any = false; for (let j = 0; j < 12 && !any; j++) any = !!F.fieldT(T, ...G.Field.plotOf(T, bx, bz, j)); if (any) L.push([bx, bz]); }
  out.workers = !!G.LodPool.ok; out.blocks = L.length;
  const t0 = performance.now(); let left = 1; while (left && performance.now() - t0 < 180000) { left = 0; for (const b of L) if (FF.of(b[0], b[1]) === undefined) left++; if (left) await nap(50); }
  out.left = left; out.ms = Math.round(performance.now() - t0); out.plansMade = plans() - p0;
  // 1. the page's own answer for every block
  let diff = 0; const sig = v => v ? JSON.stringify([v.k, v.x, v.z, v.f, v.bl]) : 'null';
  for (const b of L) if (sig(FF.of(b[0], b[1])) !== sig(FF.find(w, b[0], b[1]))) diff++;
  out.diff = diff; out.villages = [...FF.V.values()].map(v => ({ k: v.k, farmers: v.f.length, blocks: v.bl.length / 2 }));
  // 2. one person, one wheel
  let twice = 0, seats = 0, over = 0, named = 0;
  for (const V of FF.V.values()) {
    const who = new Map();
    for (let i = 0; i < V.bl.length; i += 2) for (let op = 0; op < 4; op++) { const f = FF.row(V, V.bl[i], V.bl[i + 1], op); if (!f) continue; const k = V.bl[i] + ':' + V.bl[i + 1] + ':' + (op === 2 ? 1 : 0), was = who.get(f[0]); if (was && was !== k) twice++; who.set(f[0], k); seats++; }
    for (let i = 0; i < V.bl.length; i += 2) {   // the windows of the machines that share a farmer, over the whole cycle
      const M = [0, 1, 3].map(op => F.plan(V.bl[i], V.bl[i + 1], op)).filter(Boolean); if (M.length < 2) continue;
      for (let d = 40; d < 40 + G.FARM.L; d += .002) { let n = 0; for (const m of M) if (F.sOf(m, d * 24)) n++; if (n > 1) over++; }
    }
  }
  for (const b of L) { const V = FF.of(b[0], b[1]); if (V && FF.row(V, b[0], b[1], 0)) named++; }
  out.twice = twice; out.seats = seats; out.over = over; out.named = named;
  // a machine with a farmer, at work in the morning of a working day
  const C = []; for (const b of L) { const V = FF.of(b[0], b[1]); if (!V) continue; for (let op = 0; op < 4; op++) { const M = F.plan(b[0], b[1], op), f = M && FF.row(V, b[0], b[1], op); if (f) C.push({ bx: b[0], bz: b[1], op, M, V, f, d: Math.hypot(b[0] * 256 + 128 - V.x, b[1] * 336 + 168 - V.z) }); } }
  C.sort((a, b) => a.d - b.d || a.op - b.op);
  for (const b of C) for (let d = 60; d < 60 + G.FARM.L; d += .004) {
    const h = d * 24 % 24; if (h < 9.5 || h > 11 || Math.floor(d) % 7 === 6) continue; const q = F.sOf(b.M, d * 24); if (!q || !q.on) continue;
    const a = b.M.W.at(q.s), s = FF.stl(b.V); window.FX = { s, b, V: b.V, f: b.f, T: d * 24, key: 'farm:' + b.bx + ':' + b.bz + ':' + b.op + ':' + q.n };
    out.pick = { village: s.name, planned: !!s.plan, block: [b.bx, b.bz, b.op], d: Math.round(b.d), day: +d.toFixed(2), key: FX.key, at: [a[0], a[1]].map(Math.round) }; return out;
  }
  return out;
});
console.log('found:', JSON.stringify(found));
if (found.left) fails.push(`1: ${found.left} of ${found.blocks} blocks got no answer in 3 minutes`);
if (found.diff) fails.push(`1: for ${found.diff} of ${found.blocks} blocks the worker's answer is not what the page works out`);
if (found.workers && found.plansMade) fails.push(`1: asking for the villages of the blocks made ${found.plansMade} plans of settlements on the page`);
if (found.twice) fails.push(`2: ${found.twice} times a farmer has two blocks or two seats`);
if (found.over) fails.push(`2: the machines that share a farmer have their windows open at once (${found.over} samples)`);
if (!found.seats) fails.push('2: no machine of this world has a farmer');
if (!found.pick) { for (const f of fails) console.log('FAIL', f); console.log('FAIL: no machine with a farmer at work on a morning in this world'); await browser.close(); process.exit(1); }

const LIB = `window.hold = () => { hourAt(FX.T); const q = G.Farm.sOf(FX.b.M, FX.T), a = FX.b.M.W.at(q.s); stay(a[0] + 30, a[1] + 30); };
window.mach = () => G.Farm.cars.get(FX.key);
window.drv = c => (c.crew || []).find(o => o && o.ag) || null;
window.frames = async (n, f) => { for (let i = 0; i < n; i++) { f(); G.Walk.update(1 / 30); if (i % 20 === 19) await nap(10); } };
// a wait is for the thing, by the clock on the wall (docs/ARCHITECTURE.md): a worker answers in its own time, and beside other tests 400 rounds of
// frames are over before it has (steps 3, 5 and 7 each failed that way)
window.waitFor = async (ok, ms, n, f) => { for (const t0 = performance.now(); !ok() && performance.now() - t0 < ms;) { await frames(n, f); await nap(40); } return ok(); }; 1`;
await page.evaluate(LIB);

// ----- 3. nothing rather than somebody else -----
const gate = await page.evaluate(async () => {
  const F = G.Farm, FF = G.FarmFolk, LP = G.LodPool, out = {}, ask = LP.farmFolk; let asked = 0;
  F.drop(); FF.reset(); LP.farmFolk = () => { asked++; return 1; };   // (the workers never answer)
  try { await waitFor(() => asked, 120000, 10, hold);   // (until the land under the machine is there and the machine is wanted)
    await frames(90, hold); out.asked = asked; out.early = !!mach(); out.unknown = FF.of(FX.b.bx, FX.b.bz) === undefined; } finally { LP.farmFolk = ask; }
  FF.reset(); const t0 = performance.now();
  await waitFor(mach, 120000, 10, hold);
  out.made = !!mach(); out.ms = Math.round(performance.now() - t0); const o = out.made && drv(mach()); out.driver = o ? o.name : null; out.crew = out.made ? mach().crew.length : 0;
  return out;
});
console.log('3. gate:', JSON.stringify(gate));
if (found.workers && !gate.asked) fails.push('3: the village of the block was not asked from a worker');
if (gate.early) fails.push('3: the machine was made before it was known who drives it');
if (!gate.made) fails.push('3: the machine was not made once its driver was known');
else if (!gate.driver) fails.push(`3: the machine has no farmer at its wheel (crew of ${gate.crew})`);

// ----- 4. the same person -----
const same = !gate.driver ? null : await page.evaluate(() => {
  const F = G.Farm, FF = G.FarmFolk, Fk = G.Folk, w = G.Walk.w, out = {}, c = mach(), o = drv(c), f = FX.f;
  out.seat = c.crew[0] === o; out.row = o.ag.i === f[0] && o.ag.hh.seed === f[1]; out.folk = !!o.folk; out.name = o.name;
  { const P = Fk.P; Fk.P = null; G.Town.tap(o); Fk.P = P; } const t = document.querySelector('#toast');   // (as far from his village: near it, with its plan here, his card opens instead, see 5; the fields lie by the villages since gw 144)
  out.toast = t ? G.loc(t.textContent) : ''; out.name = G.loc(out.name);   // (a label is the key of its words till G.loc reads it in the player's language)
  // every farmer of every village asked: from the numbers alone, then from the plan
  const look = b => JSON.stringify([b.name, b.inst.slots]); let n = 0, bad = 0, noTrade = 0; const ex = [];
  for (const V of FF.V.values()) {
    const s = FF.stl(V), stubs = V.f.map(r => { const a = FF.stub(V, r); return a && { a, b: Fk.body(a, 0, 0, 100) }; });
    const P = G.Settle.plan(w, s), A = Fk.pop(P, s);
    V.f.forEach((r, i) => { const a = A[r[0]], q = stubs[i]; n++; if (!a || a.job.k !== 'farm') { noTrade++; return; }
      const b = Fk.body(a, 0, 0, 100); if (!q || q.a.seed !== a.seed || q.a.full !== a.full || q.a.age !== a.age || q.a.sex !== a.sex || q.a.role !== a.role || look(q.b) !== look(b)) { bad++; if (ex.length < 3) ex.push([q && q.a.full, a.full]); } });
  }
  out.n = n; out.bad = bad; out.noTrade = noTrade; out.ex = ex;
  // the seated driver again, with and without the plan of his village on this device
  const s = FX.s, pl = s.plan, a = FF.driver(FX.key); s.plan = null; const b = FF.driver(FX.key); s.plan = pl;
  out.both = !!a && !!b && look(a) === look(b) && a.ag.seed === b.ag.seed; out.res = !!a && !a.ag.stub; out.stub = !!b && !!b.ag.stub; out.seated = !!a && look(a) === look(o);
  return out;
});
if (same) {
  console.log('4. same:', JSON.stringify(same));
  if (!same.seat || !same.row || !same.folk) fails.push(`4: the driver is not the farmer of the row (on the seat ${same.seat}, of the row ${same.row})`);
  if (same.bad || same.noTrade) fails.push(`4: ${same.bad} of ${same.n} farmers built from numbers are not the residents of the plan (${JSON.stringify(same.ex)}), ${same.noTrade} are no farmers there`);
  if (!same.res || !same.stub || !same.both) fails.push(`4: with the plan of the village and without it the driver is not the same person (resident ${same.res}, from numbers ${same.stub}, same ${same.both})`);
  if (!same.seated) fails.push('4: the driver on the seat is not that person');
  if (!same.toast.includes(same.name) || !/harvest|plough|sow|mow/.test(same.toast) || !same.toast.includes(found.pick.village)) fails.push(`4: a tap on the driver says "${same.toast}"`);
}

// ----- 5. one person, one place -----
const place = !same ? null : await page.evaluate(async () => {
  const F = G.Farm, FF = G.FarmFolk, Fk = G.Folk, W = G.Walk, s = FX.s, P = G.Settle.plan(W.w, s), ag = P.folk[FX.f[0]], c = mach(), mm = F.machines, out = {}; F.machines = () => {};   // (the machine kept as it is)
  try {
    const D = Math.floor(FX.T / 24), at = [ag.job.pl ? ag.job.pl.x : s.x, ag.job.pl ? ag.job.pl.z : s.z], here = () => { hourAt(FX.T); stay(at[0] + 6, at[1] + 6); };   // (by the field of his trade, where his day has him in the morning)
    // while it is not known who drives: no farmer gets a body
    const ask = G.LodPool.farmFolk; FF.reset(); P.ffv = undefined; G.LodPool.farmFolk = () => 1; Fk.reset();
    // (due: the residents who are no farmers and whose day has them near enough for a body just now. By a field at ten in the morning
    // there may be none: then nobody has a body there, and that says nothing about the farmers)
    const due = () => P.folk.filter(a => a.job && a.job.k !== 'farm').filter(a => { const st = Fk.state(P, a, D, FX.T % 24, W.p); return !!st && !Fk.far(st, W.p, 0); }).length;
    try { await waitFor(() => Fk.P === P && (Fk.act.size > 0 || !due()), 60000, 10, here); await frames(60, here); out.blind = { folk: Fk.P === P, bodies: Fk.act.size, due: due(), farmers: [...Fk.act.values()].filter(b => b.ag && b.ag.job && b.ag.job.k === 'farm').length, state: FF.busy(P, ag) === undefined }; } finally { G.LodPool.farmFolk = ask; }
    FF.reset(); P.ffv = undefined;
    await waitFor(() => FF.busy(P, ag) !== undefined, 90000, 5, here);
    await frames(240, here);
    out.busy = FF.busy(P, ag); out.key = FX.key; out.folk = Fk.P === P; out.bodies = Fk.act.size; out.body = Fk.act.has(ag.i);
    out.others = [...Fk.act.values()].filter(b => b.ag && b.ag.job && b.ag.job.k === 'farm').length;   // other farmers do have bodies there
    out.say = G.loc(Fk.say(P, ag)); const wh = Fk.where(P, ag); out.where = Math.round(Math.hypot(wh[0] - c.x, wh[1] - c.z));
    G.Town.tap(drv(c)); out.card = G.Who.ag === ag && G.Who.P === P; G.Who.close();
    out.cars = P.folk.filter(a => a.job && a.job.k === 'farm' && a.hh.car).length;   // (a farmer of a village with a family car would be a second way to be in two places)
    // one who was walking before the eyes when his window opened walks on
    const st = Fk.state(P, ag, D, FX.T % 24); out.day = st ? [Math.round(st.x - at[0]), Math.round(st.z - at[1])] : st === null ? 'null' : 'undef';
    if (st) { const b0 = FF.busy; FF.busy = () => null; try { await frames(90, here); } finally { FF.busy = b0; } out.walked = Fk.act.has(ag.i); await frames(90, here); out.stays = Fk.act.has(ag.i); }
    // after the window his day has him back
    const cr = F.crew(FX.key); let T1 = cr.t1 + .5; while (T1 % 24 < 9.5 || T1 % 24 > 11 || Math.floor(T1 / 24) % 7 === 6) T1 += .25;
    const there = () => { hourAt(T1); stay(at[0] + 6, at[1] + 6); }; Fk.reset(); await frames(240, there);
    out.after = { busy: FF.busy(P, ag), body: Fk.act.has(ag.i), say: Fk.say(P, ag), h: +(T1 % 24).toFixed(2) };
    // ----- 6. cost -----
    hourAt(FX.T); const fm = P.folk.filter(a => a.job && a.job.k === 'farm'), t0 = performance.now(); let n = 0; for (let k = 0; k < 2000; k++) for (const a of fm) { FF.busy(P, a); n++; }
    out.us = +((performance.now() - t0) / n * 1000).toFixed(2); out.farmers = fm.length; const t1 = performance.now(); for (let k = 0; k < 50; k++) FF.driver(FX.key); out.drvMs = +((performance.now() - t1) / 50).toFixed(2);
  } finally { F.machines = mm; }
  return out;
});
if (place) {
  console.log('5, 6. one place:', JSON.stringify(place));
  if (!place.folk || !place.bodies) fails.push(`5: the village has no people around the player (Folk on ${place.folk}, bodies ${place.bodies})`);
  if (found.workers && (!place.blind.state || place.blind.farmers)) fails.push(`5: while it is not known who drives, ${place.blind.farmers} farmers have bodies in the village (unknown ${place.blind.state})`);
  if (found.workers && !place.blind.bodies && place.blind.due) fails.push(`5: while it is not known who drives nobody of the village has a body at all (${place.blind.due} who are no farmers are near)`);
  if (place.busy !== place.key) fails.push(`5: the farmer is at the wheel of ${place.busy}, the machine is ${place.key}`);
  if (place.body) fails.push('5: the farmer has a body in the village while he is at the wheel of the machine');
  if (!place.others) fails.push('5: no other farmer has a body in the village');
  if (!/combine|plough|sow|mow/.test(place.say)) fails.push(`5: his card does not say what he drives: "${place.say}"`);
  if (place.where > 2) fails.push(`5: the place of the farmer is ${place.where} cells from the machine he drives`);
  if (!place.card) fails.push('5: a tap on the driver in his village does not open his card');
  if (place.cars) fails.push(`5: ${place.cars} farmers of the village have a family car (their trips are not kept off the hours at the wheel)`);
  if (typeof place.day !== 'string') { if (!place.walked) fails.push('5: (the test) his day gave him no body to try with'); else if (!place.stays) fails.push('5: a farmer walking before the eyes vanished when his window opened'); }
  if (place.after.busy !== null) fails.push(`5: after the window he is still at the wheel (${place.after.busy})`);
  if (/combine|plough|sow|mow the/.test(place.after.say)) fails.push(`5: after the window his card still says "${place.after.say}"`);
  if (typeof place.day !== 'string' && !place.after.body) fails.push(`5: after the window his day gives him no body at ${place.after.h}`);
  if (place.us > 5) fails.push(`6: asking who is at a wheel takes ${place.us} µs a farmer (${place.farmers} farmers every frame)`);
  if (place.drvMs > 3) fails.push(`6: building the driver of a machine takes ${place.drvMs} ms`);
}

// ----- 7. back from the save -----
const saved = !same ? null : await page.evaluate(async () => {
  const F = G.Farm, FF = G.FarmFolk, T = G.Town, out = {}, mm = F.machines;
  await waitFor(mach, 120000, 10, hold); const c0 = mach(); if (!c0) return { none: true };
  // (only the row of the save brings it back. A machine at its work is never saved, the clock makes it again; the row is of one the
  // player took and left: it stands as a parked car. As a car of the street's lane, which the row of a working machine would say, the town
  // takes it away in the same frame wherever the field lies beyond the ends of the street: it came back and was gone before anybody saw it)
  const row = T.row(c0); row.mode = 3; out.fk = row.fk; F.machines = () => {};
  try {
    F.drop(); FF.reset(); T.pend = [row]; const got = () => T.cars.find(c => c.fk === FX.key);
    for (const t0 = performance.now(); !got() && performance.now() - t0 < 90000;) { await frames(4, hold); await nap(40); }   // (who drives it comes from a worker in its own time: the wait is for the machine, by the clock on the wall; 300 rounds were 12 s beside two other tests)
    const c = got(), o = c && drv(c); out.back = !!c; out.crew = c ? c.crew.length : 0; out.farmer = !!o && o.ag.i === FX.f[0] && o.ag.hh.seed === FX.f[1]; out.name = o ? o.name : null;
    if (c) T.cars.splice(T.cars.indexOf(c), 1);
  } finally { F.machines = mm; }
  return out;
});
if (saved) {
  console.log('7. saved:', JSON.stringify(saved));
  if (saved.none) fails.push('7: (the test) no machine to save');
  else if (!saved.back) fails.push('7: the machine of the save did not come back');
  else if (!saved.farmer) fails.push(`7: the machine of the save came back with ${saved.name || 'a hired hand'} at the wheel, not with its farmer`);
}

await browser.close();
if (fails.length) { for (const f of fails) console.log('FAIL', f); process.exit(1); }
console.log('OK');
