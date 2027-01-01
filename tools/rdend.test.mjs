// A car at the end of its road always has somewhere to go on to (74_town.js: Town.stepRoute, roadIn, roam, rdTurn),
// @parts ONLY=123,5
// in headless Chrome:   node tools/rdend.test.mjs
// A road between towns ends at the edge of a settlement. A car of its stream that comes there before the eyes drove on to a stall left to
// strangers when one was free and the way to it clear; otherwise it pulled up in its lane and waited for good, and so did every car
// behind it: at the gate of a town with its stalls taken a dozen cars stood in a row in the lane within two minutes (measured on the road
// into Königsstadt, seed 20261129, at 8:00), and the same at every village, which has no stalls at all. The lane at the end of a road is
// nobody's parking place:
//   1. a town with streets and no stall for the car: it drives on along the streets, as one looking for a place does, leg after leg, and
//      takes a stall when one is free; nobody stands in the lane, nobody vanishes before the eyes;
//   2. nothing leads on (the ways on are shut in this part: a village has streets like a town): the driver turns round, forward and back as it takes, and drives back the other way;
//   3. a car a player rides or has touched travels over the net as what it is (on along the streets, leg k; turned back): another device
//      makes the same one of it;
//   4. what a leg costs.
import './chrome.mjs';   // Chrome as shipped in cloud containers (see there)
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';
import { TOWN } from './shots/lib.mjs';
import { COST_REF, PAGE_GAUGE } from './cost.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const browser = await puppeteer.launch({ executablePath: process.env.CHROME || (process.platform === 'darwin' ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' : '/opt/pw-browsers/chromium'), headless: 'new', protocolTimeout: 0,
  args: ['--ignore-gpu-blocklist', '--enable-webgl', process.platform === 'darwin' ? '--use-angle=metal' : '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--window-size=400,300'] });
const page = await browser.newPage(); await page.setViewport({ width: 400, height: 300 });
page.on('pageerror', e => console.log('[pageerror]', e.message));
await page.goto('file://' + (process.env.HTML || path.join(ROOT, 'index.html')));
const until = async (js, what) => { for (let i = 0; i < 600; i++) { if (await page.evaluate(js).catch(() => false)) return; await sleep(500); } throw new Error('timed out: ' + what); };
await until('typeof G !== "undefined" && G.Lib.done && G.Lib.loaded >= G.Lib.total', 'the library');
await page.evaluate((P, seed) => { localStorage.setItem('hsh.lang', '"en"'); Object.assign(G.P, P, { site: ['town'] }); G.UIStart.setSeed(seed); G.Game.play(); }, TOWN, +(process.env.SEED || 20261129));
await until('!!G.Walk.w && G.Town.ready()', 'the world'); await sleep(3000);
const fails = [];
// (the world of this test runs in one script, so no worker can answer in it: a model is drawn where it is asked for)
await page.evaluate(() => { G.Bake.soft = make => make(); });

// every road end within reach: a planned town with streets and a gate (1), a village (2)
await page.evaluate(PAGE_GAUGE);   // (the gauge of tools/cost.mjs in the page: gaugeMs)
const ends = await page.evaluate(() => {
  const W = G.Walk, p = W.p, T = G.Town, w = W.w, A = [], B = [];
  for (const r of G.Roads.list(w.T, p.x - 5000, p.z - 5000, p.x + 5000, p.z + 5000, 1)) if (!r.ring) for (const dir of [0, 1]) {
    const P = T.rdPath(r, dir, 0), n0 = P.n, e = n0 - 1; if (n0 < 500) continue; const x = P.x[e], z = P.z[e], s = G.Settle.at(w.T, x, z); if (!s) continue;
    const Q = G.Settle.plan(w, s), d = Math.hypot(x - p.x, z - p.z); if (!Q) continue;
    if (!Q.zones) { if (r.cls === 1 && !r.home) B.push({ d, r, dir, name: s.name }); continue; }
    const net = G.Urban.net(Q); if (!net || !net.E.length || r.cls < 2) continue; const hx = x - P.x[n0 - 8], hz = z - P.z[n0 - 8], hl = Math.hypot(hx, hz) || 1; if (G.Urban.gate(Q, net, x, z, hx / hl, hz / hl)) A.push({ d, r, dir, name: s.name });
  }
  A.sort((a, b) => a.d - b.d); B.sort((a, b) => a.d - b.d); window.EA = A; window.EB = B; return { town: A.length && A[0].name, vill: B.length && B[0].name };
});
const ONLY = process.env.ONLY || '';   // (some parts alone: ONLY=123 are the first three)
if (!ends.town || !ends.vill) { console.log('FAIL: no road into a town with streets, or no track into a village', JSON.stringify(ends)); process.exit(1); }

// the player stands by the end of lane o, the frames run for `sec` seconds of the game; what the cars of the stream do meanwhile:
// stand — the longest any of them stood in its lane within 400 cells of the end (seconds), row — the most that stood or crept
// there at once (slower than 3 cells a second), last — how many at the end of the watch,
// gone — those that were taken away within sight (250 cells: well inside what counts as seen), on — those that drove on along the
// streets, back — those that turned back, park — those that took a stall
const watch = (which, sec, o) => page.evaluate(async (which, sec, o, REF) => {
  const W = G.Walk, T = G.Town, p = W.p, E = (which ? EB : EA)[0], P = window.RP = T.rdPath(E.r, E.dir, 0), Q = T.rdQ(P, E.r, E.dir, 0);
  const e = P.n - 60, x = P.x[e] + 14, z = P.z[e] + 14, y = T.hAt(P.x[e], P.z[e], P) + 22, here = () => { p.fly = true; p.x = x; p.z = z; p.y = y; p.vy = 0; };
  W.night = false; W.dayT = 1 / 14 * 1080; here();   // 8:00, the morning peak
  for (let i = 0; i < 200; i++) { W.update(1 / 30); here(); if (i % 20 === 19) await new Promise(r => setTimeout(r, 30)); }   // the land and the plan of the town come
  if (o.full) { T.held0 = T.held0 || T.held; T.held = () => true; } else if (T.held0) T.held = T.held0;   // every stall taken
  if (o.fresh) { for (let i = T.cars.length - 1; i >= 0; i--) if (T.cars[i].rj != null) T.cars.splice(i, 1); for (const k of [0, 1]) { const L = T.rdPath(E.r, k, 0); if (L.made) L.made.clear(); } }
  // (make: cars of the stream of a few minutes ago, which rdFind knows, put on the lane so many cells before its end; rig: one with something in tow)
  window.RC = [];
  if (o.make) { const t = G.Wx.clock(), M = P.made || (P.made = new Set()); let j = Math.floor(t / Q.D) - 1;
    for (const m of o.make) { let c = null; for (let k = 0; k < (m.kind ? 600 : 60) && !c; k++, j--) { if (M.has(j)) continue; c = T.rdMake(P, Q, j, P.n - m.at); if (c && (!!m.rig !== c.units.length > 1 || m.kind && c.kind !== m.kind)) { T.cars.splice(T.cars.indexOf(c), 1); c = null; } else if (c) M.add(j); } if (!c) return { err: 'no car made' }; RC.push(c); } }
  const sc0 = q => { const u = {}; for (const k in q) { const v = q[k]; if (typeof v === 'number') u[k] = +v.toFixed(1); else if (typeof v === 'string' || typeof v === 'boolean') u[k] = v; else if (v && typeof v === 'object' && !Array.isArray(v) && !ArrayBuffer.isView(v)) u[k] = '{' + Object.keys(v).slice(0, 8).join(' ') + '}'; } return u; };
  const st = new Map(), th = new Map(), out = { stand: 0, think: 0, row: 0, gone: 0, jump: 0, dh: 0, on: new Set(), back: new Set(), park: new Set(), n: new Set(), ms: 0, legs: 0, why: [], kinds: [] }, was = new Map(), ws = new Map();
  if (!T._wall0) { T._wall0 = T.wallAhead; T.wallAhead = function (c, dt, pt) { c._pt = pt; return T._wall0.apply(this, arguments); }; }
  if (!T._round0) { T._round0 = T.round; T.round = function (c, B, s, dt, off) { const g = c.gb, k = g && g.k; c._gb = g ? { d: +g.d.toFixed(1), wall: g.wall | 0, off: !!off, k: k ? [k.kind, k.mode, Math.round(k.x - c.x), Math.round(k.z - c.z), +(k.v || 0).toFixed(1), k.route ? (k.route.visit ? 'stall' : k.route.rm != null ? 'leg' : 'way') : '-', Math.round(k.rest || 0), k.route && k.route.at ? 'at' : '', !!T.stood(k)] : null } : off ? { off: true } : null; return T._round0.apply(this, arguments); }; }   // (what held a driver up at its last look: told with the one that stood)
  const GA = [gaugeMs()], MS = [], roam0 = T.roam, fld0 = T.rmField, lane0 = G.Urban.lane; let nf = 0, nl = 0; out.work = [0, 0]; out.sharp = 0;
  if (roam0) { T.rmField = function (...a) { nf++; return fld0.apply(this, a); }; G.Urban.lane = function (...a) { nl++; return lane0.apply(this, a); };
    // (what a leg costs: the same call five times, the least of the five is the work, the rest is the machine's: a neighbour on the
    // core, a collection. For each lane looked at, for up to four are, and whether a long car that finds none comes by in these minutes is chance: by the
    // leg nine in ten were within 4.7 to 9 ms on one page and on the next, with the same ways and the same cost of each. Told below in ms of the reference machine, by the gauge of tools/cost.mjs taken in this page round the legs)
    T.roam = function (...a) { const g0 = gaugeMs(12); nf = nl = 0; let t0 = performance.now(); const r = roam0.apply(this, a); let ms = performance.now() - t0; const wf = nf, wl = nl, no = T.roadNo;
      for (let i = 0; i < 4; i++) { t0 = performance.now(); roam0.apply(this, a); ms = Math.min(ms, performance.now() - t0); } T.roadNo = no; nf = wf; nl = wl; const g1 = gaugeMs(12); MS.push(ms / Math.max(1, wl) / ((g0 + g1) / 2)); GA.push(g1); out.legs++; if (!r) out.noleg = (out.noleg | 0) + 1; else if (T.rmSharp(r.path, a[0])) out.sharp++; out.work[0] = Math.max(out.work[0], nf); out.work[1] = Math.max(out.work[1], nl); return r; }; }
  // (cat: an animal that sits behind the first car once it stands at the end, so many cells off and beside, and stays there until a driver sends it off)
  let cat = null, sent = 0; const F = G.Fauna, shoo0 = F.shoo, cit = o.cat && G.Lib.items.find(i => i.id === 'pet_cat' && i.state === 2); if (o.cat) { if (!cit) return { err: 'no cat in the library' }; F.shoo = function (a) { if (a === cat) sent++; return shoo0.apply(this, arguments); }; }
  for (let f = 0; f < 30 * sec; f++) {
    if (o.cat && !sent) { const c = RC[0], R = c.route; if (!cat && R && R.dead && R.path === P && Math.abs(c.v) < .3 && R.s > P.n - 60) { const [b, a] = o.cat, s = Math.sin(c.yaw), k = Math.cos(c.yaw), x = c.x - s * b + k * a, z = c.z - k * b - s * a, g = G.Ground.at(x, z, c.y + 6); cat = F.make(cit, x, g == null ? c.y : g, z, 0, null, false); cat.at = [cat.x, cat.y, cat.z]; }
      if (cat) { [cat.x, cat.y, cat.z] = cat.at; cat.wait = 1e9; cat.go = false; cat.gone = 0; cat.in = false; if (!F.list.includes(cat)) F.list.push(cat); } }
    here(); W.update(1 / 30); if (f % 20 === 19) await new Promise(r => setTimeout(r, 4));
    let row = 0; const now = new Set(T.cars);
    for (const [c, q] of was) if (!now.has(c) && q.d < 250 && q.y > -1e8) { out.gone++; out.why.push(['gone', c.kind, Math.round(q.d), q.s, q.what]); }
    // (a car moves as fast as it drives: a frame that puts it further than that is a jump)
    for (const [c, q] of was) if (now.has(c) && c.mode === 'route' && c.route && q.d < 400) { const e = Math.hypot(c.x - q.x, c.z - q.z) - Math.max(Math.abs(c.v), Math.abs(q.v)) / 30; if (e > out.jump) { out.jump = e; out.jumpAt = [c.kind, q.what, c.route.rm != null ? 'on' : c.route.back ? 'back' : c.route.visit ? 'park' : 'lane', Math.round(q.s), Math.round(c.route.s)]; } }
    was.clear();
    for (const c of T.cars) {
      if (c.rj == null || !c.route || c.mode !== 'route') continue; const R = c.route, d = Math.hypot(c.x - p.x, c.z - p.z);
      was.set(c, { d, y: c.y, x: c.x, z: c.z, v: c.v, s: Math.round(R.s), what: R.rm != null ? 'on' : R.back ? 'back' : R.visit ? 'park' : 'lane' });
      // (a street of the town has no walls across it: a car that stands before one saw the wrong ground. Found on build 523: the way of a
      // street was looked at from the level of the home town, and where the road comes in over a bridge the abutment was a wall)
      // (and a way is at the height of the ground it runs on: where a car drives, its way says the height the car has)
      if (R.path.rd && R.path.rd.town && d < 300) { const dh = Math.abs(T.hAt(c.x, c.z, R.path) - c.y); if (dh > out.dh) { out.dh = dh; out.dhAt = [c.kind, Math.round(c.x), Math.round(c.z), +c.y.toFixed(1), T.hAt(c.x, c.z, R.path)]; } }
      if (R.path.rd && R.path.rd.town && d < 300 && c._gb && c._gb.wall && Math.abs(c.v) < .5) { const t = (ws.get(c) || 0) + 1 / 30; ws.set(c, t); if (t > 3 && !out.wall) { out.wall = [c.kind, Math.round(c.x), Math.round(c.z), +c.y.toFixed(1), Math.round(R.s), c._gb.d];
        // (what the look ahead saw, step by step: the point of the way, the ground it took, the cell that was in the way)
        const ww = W.w, hw = c.wid / 2 - .5, tr = []; let y = null; if (c._pt) for (let k = 0; k < 14; k++) { const [x, z, sx, sz, yw] = c._pt(k), X0 = Math.floor(x), Z0 = Math.floor(z); let how = 'given';
          if (yw != null) y = Math.round(yw); else { const y1 = y == null ? G.Pilot.foot(c, x, z, 1) : y, t2 = G.Ground.cell(ww, X0, Z0, y1 + 2, y1 - 7); how = (y == null ? 'foot ' + y1 : 'from ' + y1) + ' cell ' + t2; y = t2 >= 0 ? t2 : y1; }
          const hits = [-hw, 0, hw].map(b => { const X = Math.floor(x + sx * b), Z = Math.floor(z + sz * b), h = G.Ground.hit(ww, X, Z, y + 2, y + 7); return h < 0 ? '-' : `${X},${h},${Z}:${ww.get(X, h, Z)}`; }); tr.push([k, +x.toFixed(1), +z.toFixed(1), y, how, hits.join(' ')].join(' ')); }
        out.wallTrace = tr; out.wallCar = { c: sc0(c), R: sc0(R), stop: R.stops && R.stops[R.i] ? sc0(R.stops[R.i]) : null, n: R.path.n, one: !!R.path.one, near: T.cars.filter(d => d !== c && Math.hypot(d.x - c.x, d.z - c.z) < 60).map(d => [d.kind, d.mode, Math.round(d.x - c.x), Math.round(d.z - c.z), +(d.v || 0).toFixed(1), d.route ? (d.route.rm != null ? 'leg' : d.route.visit ? 'stall' : d.route.back ? 'back' : d.route.path === P ? 'lane' : 'other') : '-']) }; }
      } else ws.delete(c);
      if (c.rk !== P) continue; out.n.add(c.seed);
      if (R.rm != null) out.on.add(c.seed); if (R.back) out.back.add(c.seed); if (R.visit) out.park.add(c.seed);
      if (R.path === P && R.s > P.n - 400 && !(R.tb && R.tb.m)) { const t = Math.abs(c.v) < .5 ? (st.get(c) || 0) + 1 / 30 : 0, k = t ? (th.get(c) || 0) + (R.tb && R.tb.j ? 1 / 30 : 0) : 0; st.set(c, t); th.set(c, k); if (t > out.stand) { out.stand = t; out.think = k; if (t > 10) { const sc = q => { const u = {}; for (const k in q) { const v = q[k]; if (typeof v === 'number') u[k] = +v.toFixed(1); else if (typeof v === 'string' || typeof v === 'boolean') u[k] = v; } return u; }; out.who = { left: Math.round(P.n - R.s), row: T.cars.filter(d => d.route && d.route.path === P && d.route.s >= R.s - 1 && d.mode === 'route').sort((a, b) => b.route.s - a.route.s).map(d => ({ kind: d.kind, left: Math.round(P.n - d.route.s), v: +d.v.toFixed(1), rest: +(d.rest || 0).toFixed(0), route: sc(d.route), next: d.route.next ? (d.route.next.rm != null ? 'leg ' + d.route.next.rm : d.route.next.visit ? 'stall' : 'way') : null, stops: d.route.stops.map(q => sc(q)), tb: d.route.tb ? sc(d.route.tb) : null, car: d === c ? null : sc(d) })),
                head: (() => { const h = T.cars.filter(d => d.route && d.route.path === P && d.mode === 'route').sort((a, b) => b.route.s - a.route.s)[0]; return h && T.cars.filter(d => d !== h && Math.hypot(d.x - h.x, d.z - h.z) < 130).map(d => { const Q = d.route, W = Q && Q.path, i = Q ? Math.floor(Q.s) : 0; return [d.kind, d.mode, Math.round(d.x - h.x), Math.round(d.z - h.z), +(d.v || 0).toFixed(1), Q ? (Q.rm != null ? 'leg' : Q.visit ? 'stall' : Q.back ? 'back' : W === P ? 'lane' : 'other') : '-', Math.abs(d.v || 0) < .3 && Q ? { car: sc(d), route: sc(Q), n: W.n, stops: Q.stops.map(q => sc(q)), at: [+d.x.toFixed(1), +d.z.toFixed(1)], way: Array.from({ length: 12 }, (_, k) => { const j = Math.min(W.n - 1, i + k * 4); return [Math.round(W.x[j] - d.x), Math.round(W.z[j] - d.z)].join(','); }).join(' '), gb: d._gb || null, prof: Array.from({ length: 26 }, (_, k) => { const ww = G.Walk.w, j = Math.max(0, Math.min(W.n - 1, i - 12 + k * 2)), X = Math.floor(W.x[j]), Z = Math.floor(W.z[j]); return [j - i, G.Ground.cell(ww, X, Z, Math.round(d.y) + 14, Math.round(d.y) - 14), Math.round(T.hAt(W.x[j], W.z[j], W) * 10) / 10, ww.T.at(X, Z)].join('/'); }).join(' ') } : null]; }); })(), bodies: (() => { const h = T.cars.filter(d => d.route && d.route.path === P && d.mode === 'route').sort((a, b) => b.route.s - a.route.s)[0], L = []; if (h) for (const o of [...G.Folk.list, ...G.Life.vis, ...G.Fauna.list]) if (Math.hypot(o.x - h.x, o.z - h.z) < 30) L.push([o.name ? 'person' : (o.it && o.it.id) || 'body', Math.round(o.x - h.x), Math.round(o.z - h.z)]); return L.slice(0, 8); })() }; } }   /* (who stood the longest, and what it was at: told when the limit is passed) */ if (Math.abs(c.v) < 3) row++; } else st.set(c, 0);
    }
    if (row > out.row) out.row = row; out.last = row;
    for (const c of RC) { const R = c.route; if (R && R.then) c.how = 'round a loop'; else if (R && R.tb && R.tb.m) c.how = 'forward and back'; if (c.tBack == null && R && R.back && !R.then && R.s > 60) c.tBack = f / 30; }
    if (o.make && RC.every(c => c.tBack != null)) break;
  }
  if (roam0) T.roam = roam0;
  if (o.cat) { F.shoo = shoo0; out.cat = cat ? sent : -1; const i = F.list.indexOf(cat); if (i >= 0) F.list.splice(i, 1); }
  out.cars = RC.map(c => ({ kind: c.kind + (c.units.length > 1 ? ' with a ' + (c.units[1].id || c.units[1].kind) : ''), t: c.tBack, how: c.how, s: c.route && Math.round(c.route.s), v: +(+c.v).toFixed(1), dead: !!(c.route && c.route.dead), tb: c.route && c.route.tb ? { f: c.route.tb.f | 0, m: !!c.route.tb.m } : null }));
  GA.push(gaugeMs()); GA.sort((a, b) => a - b); out.gauge = GA[GA.length >> 1]; const ref = v => +(v * REF).toFixed(2);   // (each leg by the pace of the machine right before and after it: by the pace of the whole run the same 18 legs cost 0.45 to 1.02 ms as other work came and went)
  if (roam0) { T.rmField = fld0; G.Urban.lane = lane0; } MS.shift(); MS.sort((a, b) => a - b); out.ms = MS.length ? ref(MS[MS.length - 1]) : 0; out.p90 = MS.length ? ref(MS[Math.floor(MS.length * .9)]) : 0; out.med = MS.length ? ref(MS[MS.length >> 1]) : 0; out.slow = +(out.gauge / REF).toFixed(2);   // (the first one makes what the plan keeps: the map of what stands on it)
  out.dead = T.cars.filter(c => c.rk === P && c.route && c.route.dead).map(c => ({ kind: c.kind, s: Math.round(c.route.s), tb: c.route.tb ? { f: c.route.tb.f | 0, j: !!c.route.tb.j, m: !!c.route.tb.m, why: c.route.tb.why } : null }));
  // still on their way down the lane when the time is up: they came, and have neither driven on nor turned back yet
  out.way = T.cars.filter(c => c.rk === P && c.route && c.route.path === P && c.route.rm == null && !c.route.back && !out.on.has(c.seed) && !out.back.has(c.seed)).length;
  for (const k of ['on', 'back', 'park', 'n']) out[k] = out[k].size; out.stand = +out.stand.toFixed(1); out.name = E.name; out.no = T.roadNo; return out;
}, which, sec, o, COST_REF);

// 1. a town with every stall taken, three minutes of the morning peak at its gate
if (!ONLY || ONLY.includes('1')) {
  const r = await watch(0, 180, { full: 1, fresh: 1 });
  console.log(`1. ${r.name}, every stall taken, 3 min at 8:00: ${r.n} cars came, ${r.on} drove on along the streets, ${r.back} turned back, ${r.way} still in the lane when the time was up; the longest anybody stood in the lane ${r.stand} s, at most ${r.row} standing or creeping there at once, ${r.last} at the end; taken away in sight: ${r.gone}`);
  if (r.n < 6) fails.push(`1: only ${r.n} cars came down the lane in three minutes of the peak (the sample is too small)`);
  if (r.stand > 25) fails.push(`1: a car stood in the lane at the end of the road for ${r.stand} s (${r.no}) ${JSON.stringify(r.who)}`);
  if (r.dh > 3) fails.push(`1: the way of a car along the streets is ${r.dh.toFixed(1)} cells off the ground the car drives on ${JSON.stringify(r.dhAt)}`);
  if (r.wall) fails.push(`1: a car stood before a wall across a street of the town ${JSON.stringify(r.wall)}`);
  if (r.wallCar && process.env.DBG) console.log('   the car that stood: ' + JSON.stringify(r.wallCar) + '\n   who stood: ' + JSON.stringify(r.who));
  if (r.row > 4) fails.push(`1: ${r.row} cars stood in a row in the lane at the end of the road`);
  if (r.gone) fails.push(`1: ${r.gone} cars were taken away within sight: ${JSON.stringify(r.why.slice(0, 4))}`);
  // (the bar was "all but three": with 16 cars in three minutes the last four are still in the lane, and the test stood on its own threshold)
  if (r.on + r.back + r.way < r.n - 1) fails.push(`1: of ${r.n} cars only ${r.on} drove on, ${r.back} turned back and ${r.way} are still in the lane`);
  // 4. the cost of a leg
  // (the work of a leg has a ceiling by construction, and that is what is held to: a single time in a headless browser is the collector's as often as the game's)
  console.log(`   the longest jump of a car in a frame, over what it drives: ${r.jump.toFixed(2)} cells ${JSON.stringify(r.jumpAt || null)}`);
  console.log(`4. ${r.legs} legs worked out (${r.noleg | 0} with no way on, ${r.sharp} with a turn on the spot), for each lane looked at the usual one ${r.med} ms, nine in ten within ${r.p90} ms, the dearest ${r.ms} ms (of the reference machine: this one is ${r.slow} times slower now); at most ${r.work[0]} searches over the net and ${r.work[1]} lanes for one; nowhere to go on: ${JSON.stringify(r.dead)}`);
  // (the limits: 1 and 2 ms of the reference machine. They were 3 and 6 on the wall clock of the page, which a loaded runner and the towns
  // grown since passed with the same work: 1.9 and 9.9 ms on main at build 523 for 0.15 and 0.26 ms of work. 2 and 4 since build 783: a leg
  // is laid with the bends its car can turn now (Town.legOf), .3 to .8 ms more for a car once in its trip; the work of that has a ceiling of
  // its own, counted, in tools/legway.test.mjs. By the lane since build 785; how many of them is held to below)
  if (r.med > 2 || r.p90 > 4) fails.push(`4: a lane of a leg along the streets took ${r.med} ms to work out, nine in ten within ${r.p90} ms`);
  if (r.work[0] > 2 || r.work[1] > 4) fails.push(`4: a leg took ${r.work[0]} searches over the net and ${r.work[1]} lanes (the ceiling is 2 and 4)`);
  if (r.sharp * 5 > r.legs) fails.push(`4: ${r.sharp} of ${r.legs} legs turn round on the spot`);
  // …and with the stalls as they are a car still parks
  const q = await watch(0, 100, { fresh: 1 });
  console.log(`   the longest jump of a car in a frame, over what it drives: ${q.jump.toFixed(2)} cells ${JSON.stringify(q.jumpAt || null)}`);
  console.log(`   the stalls as they are, 100 s: ${q.n} cars came, ${q.park} took a stall, ${q.on} drove on; the longest in the lane ${q.stand} s`);
  if (q.stand > 10 && process.env.DBG) console.log('   who stood: ' + JSON.stringify(q.who));
  if (q.dh > 3) fails.push(`1: the way of a car along the streets is ${q.dh.toFixed(1)} cells off the ground the car drives on ${JSON.stringify(q.dhAt)}`);
  if (q.wall) fails.push(`1: a car stood before a wall across a street of the town ${JSON.stringify(q.wall)}`);
  if (q.wallTrace && process.env.DBG) console.log('   the look ahead: ' + JSON.stringify(q.wallTrace, null, 1));
  if (q.stand > 25) fails.push(`1: with the stalls as they are a car stood in the lane for ${q.stand} s (${q.no}) ${JSON.stringify(q.who)}`);
}

// 2. a dead end: whoever comes down the track turns round and drives back: one alone, two in a row. A village is one no longer, the roads go on
// through it (villthru.test.mjs), so the ways on are shut here; dead ends are left, where nothing leads on or every road is full
const shut = on => page.evaluate(on => { const T = G.Town; window.WAYS ||= Object.fromEntries(['roadIn', 'leave', 'roam', 'tee'].map(k => [k, T[k]])); for (const k in WAYS) T[k] = on ? () => null : WAYS[k]; }, on);
await shut(true);
if (!ONLY || ONLY.includes('2')) for (const [what, make, sec, cat] of [['one alone', [{ at: 300 }], 120], ['another alone', [{ at: 300 }], 120], ['two in a row', [{ at: 300 }, { at: 420 }], 200], ['a small one and a large one behind it', [{ at: 300, kind: 'quad' }, { at: 420, kind: 'car_pickup' }], 200],
  // (a cat behind it on the place where it turns: 135 s in one run of many, for the plan found no way past it and nobody sent it off)
  ['a pickup with a cat behind it', [{ at: 300, kind: 'car_pickup' }], 150, [15, 3]], ['a pickup with a cat behind it, to the other side', [{ at: 300, kind: 'car_pickup' }], 150, [16, -4]]]) {
  const r = await watch(1, sec, { make, fresh: 1, cat });
  if (r.err) { fails.push(`2 (${what}): ${r.err}`); continue; }
  console.log(`2. ${r.name}, ${what}: ` + r.cars.map(c => c.kind + (c.t != null ? ` ${c.how || 'turned'}, on its way back after ${c.t.toFixed(0)} s` : ' did not turn back ' + JSON.stringify(c))).join('; ') + `; the longest anybody stood in the lane ${r.stand} s; taken away in sight: ${r.gone}`);
  for (const c of r.cars) if (c.t == null) fails.push(`2 (${what}): the ${c.kind} at the end of the track into ${r.name} did not turn back in ${sec} s: ${JSON.stringify(c)}`);
  // (whoever comes behind waits for the turn of the one ahead: a wait with an end, as long as that turn takes)
  // (thinking is a few milliseconds of every frame, so a slow machine thinks for more frames: that part of the wait is told by the pace of the machine. The
  // same turn with a cat behind it stood 21 to 24 s on a free core and 26 to 32 s beside another test, on one page)
  const lim = make.length > 1 ? 45 : 25, stood = r.stand - r.think * (1 - 1 / Math.max(1, r.slow)); if (stood > lim) fails.push(`2 (${what}): a vehicle stood in the track for ${r.stand} s, ${r.think.toFixed(1)} s of it thinking, ${stood.toFixed(1)} s by the pace of this machine (${lim} s at most)`);
  if (cat && r.cat < 0) fails.push(`2 (${what}): the car never stood at the end, and the cat was not put there`);
  if (r.gone) fails.push(`2 (${what}): ${r.gone} were taken away within sight: ${JSON.stringify(r.why.slice(0, 4))}`);
}

// a car that stopped anywhere on the last cells of the track finds its way back from there: the track lies on a bank as wide as a pickup is long,
// and only where it comes out on the ground of the village is there room to turn (Pilot.goal on a slope, Plan.toTurn; 5 of 24 poses before)
if (!ONLY || ONLY.includes('2')) {
  const r = await page.evaluate(async () => {
    const W = G.Walk, T = G.Town, p = W.p, E = EB[0], P = T.rdPath(E.r, E.dir, 0), Q = T.rdQ(P, E.r, E.dir, 0), P2 = T.rdBack(P), A1 = G.Pilot.arr(P), A2 = G.Pilot.arr(P2), e = P.n - 60, x = P.x[e] + 14, z = P.z[e] + 14, y = T.hAt(P.x[e], P.z[e], P) + 22;
    const here = () => { p.fly = true; p.x = x; p.z = z; p.y = y; p.vy = 0; }; here(); for (let i = 0; i < 60; i++) { W.update(1 / 30); here(); if (i % 10 === 9) await new Promise(r => setTimeout(r, 30)); }
    const away = []; for (let i = T.cars.length - 1; i >= 0; i--) if (T.cars[i].rj != null) away.push(...T.cars.splice(i, 1));   // (put back at the end: part 3 sends one that has turned back)
    const M = P.made || (P.made = new Set()); let c = null, j = Math.floor(G.Wx.clock() / Q.D) - 1;
    for (let k = 0; k < 900 && !c; k++, j--) { if (M.has(j)) continue; c = T.rdMake(P, Q, j, P.n - 300); if (c && (c.units.length > 1 || c.kind !== 'car_pickup')) { T.cars.splice(T.cars.indexOf(c), 1); c = null; } } if (!c) return { err: 'no pickup' };
    const out = [], v0 = W.w.veh; W.w.veh = 1;
    for (const [ds, lat, dy] of [[0, 0, 0], [-4, 1, .05], [-8, -1, -.05], [-12, 0, .1], [-16, .5, 0], [-20, -.5, -.1], [-24, 0, 0], [-28, 1, .05]]) {
      const s = P.n - 32 + ds, q = A1.at(s); c.x = q[0] + Math.cos(q[2]) * lat; c.z = q[1] - Math.sin(q[2]) * lat; c.yaw = q[2] + dy; c.v = 0; c.mno = null; c.tilt = c.bank = 0; c.y = T.hAt(c.x, c.z, P); G.Kin.sync(c, false); T.place(c, 0);
      const g = G.Pilot.goal(c, A2, Math.max(0, P2.n - 1 - s)), t = performance.now(), m = g && G.Pilot.plan(c, g[0], g[1], g[2], { R: 30 }); out.push([ds, g ? m ? m.how : 'no way' : 'no goal', Math.round(performance.now() - t)]); await new Promise(r => setTimeout(r, 0));
    }
    W.w.veh = v0; T.cars.splice(T.cars.indexOf(c), 1); T.cars.push(...away); return { out, name: E.name };
  });
  if (r.err) fails.push('2 (poses): ' + r.err); else { console.log(`2. ${r.name}, a pickup stopped on the last cells of the track: ` + r.out.map(q => q.join(' ')).join(', ')); const n = r.out.filter(q => /^no/.test(q[1])).length; if (n) fails.push(`2: from ${n} of ${r.out.length} places on the last cells of the track a pickup finds no way to turn back`); }
}

await shut(false);
// 3. over the net: the row of a car that drives on along the streets, and of one that has turned back, makes the same one on a device that has none
if (!ONLY || ONLY.includes('3')) {
  const r = await page.evaluate(async () => {
    const W = G.Walk, T = G.Town, N = G.Net, p = W.p, out = {};
    const again = (c, what) => {
      const a = N.trRow(c, 0), R = c.route, o = { rt: a[9], leg: R.rm, x: c.x, z: c.z }; T.cars.splice(T.cars.indexOf(c), 1); c.rk.made.delete(c.rj);
      const d = T.rdRevive(c.seed >>> 0, a); if (!d || !d.route) return Object.assign(o, { err: 'not made again' });
      T.placeRoute(d, 0); return Object.assign(o, { kind: c.kind, s: +R.s.toFixed(1), s2: +d.route.s.toFixed(1), n: R.path.n, n2: d.route.path.n, v: +(+c.v).toFixed(1), tb: R.tb ? { f: R.tb.f | 0, m: !!R.tb.m, t: +(R.tb.t || 0).toFixed(1) } : null, yaw: +c.yaw.toFixed(2), yaw2: +d.yaw.toFixed(2), same: d.seed === c.seed && d.kind === c.kind, leg2: d.route.rm, back2: !!d.route.back, off: +Math.hypot(d.x - c.x, d.z - c.z).toFixed(1), rt2: T.rtOf(d) });
    };
    const b = T.cars.find(c => c.rj != null && c.route && c.route.back); if (b) {   // (at the other end of its road it turned round once more: on its own lane again, and made there)
      const man = G.Pilot.man, R = b.route, keep = R.s, P1 = R.path; G.Pilot.man = () => true; R.tb = { m: {}, P: T.rdBack(P1), s: P1.n - 1 - R.s }; T.rdTurn(b, 1 / 30); G.Pilot.man = man;
      const d = { own: b.route.path === b.rk, rt: T.rtOf(b), back: !!b.route.back }; out.twice = d; b.route = R; R.path = P1; R.s = keep; R.tb = null; b.ps = keep; b.kt = null; T.placeRoute(b, 0);
    }
    out.back = b ? again(b) : null;
    return out;
  });
  const on = await watch(0, 60, { full: 1, fresh: 1 }).then(() => page.evaluate(() => {
    const T = G.Town, N = G.Net, c = T.cars.find(c => c.rj != null && c.route && c.route.rm != null && c.route.s > 30); if (!c) return null;
    const a = N.trRow(c, 0), o = { rt: a[9], leg: c.route.rm, x: c.x, z: c.z }; T.cars.splice(T.cars.indexOf(c), 1); c.rk.made.delete(c.rj);
    const d = T.rdRevive(c.seed >>> 0, a); if (!d || !d.route) return Object.assign(o, { err: 'not made again' });
    T.placeRoute(d, 0); const fx = Math.sin(c.yaw), fz = Math.cos(c.yaw), W = d.route.path, s2 = d.route.s;
    // (fwd, side: how far ahead of and beside the place it had, by its own heading; s2: where on its new way it starts; turn: how far the way turns there from the heading)
    return Object.assign(o, { kind: c.kind, len: c.len, v: +(+c.v).toFixed(1), was: c.route.rev || (c.route.path.rv ? 'rv' : ''), fwd: +((d.x - c.x) * fx + (d.z - c.z) * fz).toFixed(1), side: +((d.x - c.x) * fz - (d.z - c.z) * fx).toFixed(1), s2, turn: +(Math.atan2(W.x[Math.min(W.n - 1, s2 + 6)] - W.x[s2], W.z[Math.min(W.n - 1, s2 + 6)] - W.z[s2]) - c.yaw).toFixed(2), same: d.seed === c.seed && d.kind === c.kind, leg2: d.route.rm, off: +Math.hypot(d.x - c.x, d.z - c.z).toFixed(1), rt2: T.rtOf(d), keep: T.rdSame(d, a[9]) });
  }));
  // …and all along the end of its way out of the town: on the street the road begins at and on the first cells of the road itself. There is no way
  // over the net of the streets from a street to that same street: for its last 45 cells in a town a car was not made again, and the one
  // above failed when it happened to be there
  const exit = await page.evaluate(() => {
    const W = G.Walk, T = G.Town, N = G.Net, o = { cars: 0, n: 0, off: 0, bad: [] }, seen = new Set();
    for (let f = 0; f < 30 * 40 && o.cars < 4; f++) {
      W.update(1 / 30); const c = T.cars.find(c => c.rj != null && c.route && c.route.out && !c.route.os && c.rk && !seen.has(c.route.rm)); if (!c) continue;
      seen.add(c.route.rm); o.cars++; const P = c.route.path, a0 = N.trRow(c, 0); T.cars.splice(T.cars.indexOf(c), 1);
      for (let b = 4; b <= 76; b += 6) {
        const i = P.n - 1 - b, a = a0.slice(), yaw = Math.atan2(P.x[i + 3] - P.x[i - 3], P.z[i + 3] - P.z[i - 3]); a[2] = P.x[i]; a[4] = P.z[i]; a[5] = yaw; a[8] = i + 1; c.rk.made.delete(c.rj);
        const d = T.rdRevive(c.seed >>> 0, a); o.n++; if (!d || !d.route) { o.bad.push([c.kind, b, 'not made again']); if (d) T.cars.splice(T.cars.indexOf(d), 1); continue; }
        T.placeRoute(d, 0); const off = Math.hypot(d.x - a[2], d.z - a[4]), R = d.route, L = R.out, e = R.path.n - 1, j = R.os || 34, gap = L ? Math.hypot(R.path.x[e] - L.x[j], R.path.z[e] - L.z[j]) : 1e9; o.off = Math.max(o.off, +off.toFixed(1));
        if (T.rtOf(d) !== a0[9] || off > 6 || gap > 3 || Math.cos(d.yaw - yaw) < .8) o.bad.push([c.kind, b, `as ${T.rtOf(d)} for ${a0[9]}, ${off.toFixed(1)} cells off, its way ends ${gap.toFixed(1)} from the road`]);
        T.cars.splice(T.cars.indexOf(d), 1);
      }
      T.cars.push(c); c.rk.made.add(c.rj);
    }
    return o; });
  console.log(`3. on the last cells of the way out of a town: ${exit.cars} cars made again from ${exit.n} places, at most ${exit.off} cells off`);
  if (!exit.cars) fails.push('3: no car on its way out of a town'); if (exit.bad.length) fails.push(`3: on the last cells of the way out of a town ${exit.bad.length} of ${exit.n}: ${exit.bad.slice(0, 6).map(q => q.join(' ')).join('; ')}`);
  console.log('3. over the net: on along the streets ' + JSON.stringify(on) + ', turned back ' + JSON.stringify(r.back));
  if (r.twice && r.twice.rt !== (r.twice.own ? -1 : -1e6)) fails.push('3: a car that turned back twice is told as one that turned back once ' + JSON.stringify(r.twice));
  if (!on) fails.push('3: no car on its way along the streets to send');
  else { if (on.err) fails.push('3: the car that drives on along the streets: ' + on.err); else { if (!(on.rt <= -2e6) || on.rt2 !== on.rt || on.leg2 !== on.leg) fails.push(`3: it was sent as ${on.rt} (leg ${on.leg}) and made as ${on.rt2} (leg ${on.leg2})`); if (!on.same || on.off > 6) fails.push(`3: made again ${on.off} cells from where it was`); if (!on.keep) fails.push('3: the two devices do not agree about it (rdSame)'); } }
  if (!r.back) fails.push('3: no car that has turned back to send');
  else if (r.back.err) fails.push('3: the car that turned back: ' + r.back.err);
  else { if (r.back.rt !== -1e6 || r.back.rt2 !== -1e6 || !r.back.back2) fails.push(`3: the car that turned back was sent as ${r.back.rt} and made as ${r.back.rt2}`); if (r.back.off > 6) fails.push(`3: the car that turned back was made again ${r.back.off} cells from where it was`); }
}

// 5. an animal that stands by the lane. A driver leaves people and animals more room than the body of the car takes (Pilot.life: half a
// width and 1.3 cells), and the look ahead that names what holds a car up counted only what stands in the body's own way: an animal in
// the strip between the two stopped the car with no reason told, so nobody sent it off the road, the car stood for as long as the
// animal did (57 s with seven cars behind it in a run of part 1), and a car that stands with its way free was told it stood at a wall
// (the honk at a wall, later the ram). side: cells from the middle of the lane, + to one side, − to the other; 0: in the lane
if (!ONLY || ONLY.includes('5')) {
  const r = await page.evaluate(async () => {
    const W = G.Walk, T = G.Town, F = G.Fauna, p = W.p, E = EA[0], P = T.rdPath(E.r, E.dir, 0), Q = T.rdQ(P, E.r, E.dir, 0), out = [];
    const sA = P.n - 190, e = sA - 20, px = P.x[e] + 16, pz = P.z[e] + 16, py = T.hAt(P.x[e], P.z[e], P) + 24, here = () => { p.fly = true; p.x = px; p.z = pz; p.y = py; p.vy = 0; };
    const walks = i => i.meta && i.meta.animal && i.meta.animal.move === 'walk' && i.meta.animal.speed > 0 && i.model && i.state === 2, it = G.Lib.items.find(i => i.id === 'sheep' && walks(i)) || G.Lib.items.find(walks);   // (one that can walk off: a thing with no speed is a figure)
    if (!it) return { err: 'no animal that walks in the library' };
    const dx = P.x[sA + 1] - P.x[sA], dz = P.z[sA + 1] - P.z[sA], l = Math.hypot(dx, dz) || 1, nx = -dz / l, nz = dx / l;
    here(); for (let i = 0; i < 900 && (i < 60 || !F.loaded(P.x[sA], P.z[sA])); i++) { W.update(1 / 30); here(); if (i % 20 === 19) await new Promise(r => setTimeout(r, 30)); }   // (the land by the lane: an animal on land not loaded is put away)
    for (const side of [-5, 0, 5, 6, 6.5, 7, 7.5, 8]) {   // (cells from the middle of the road. The lane lies to one side of it: the last five places step across the edge of what a car's own body takes there)
      for (let i = T.cars.length - 1; i >= 0; i--) if (T.cars[i].rj != null) T.cars.splice(i, 1); for (const k of [0, 1]) { const L = T.rdPath(E.r, k, 0); if (L.made) L.made.clear(); }
      const t0 = G.Wx.clock(), M = P.made || (P.made = new Set()); let c = null, j = Math.floor(t0 / Q.D) - 1;
      for (let k = 0; k < 80 && !c; k++, j--) { if (M.has(j)) continue; c = T.rdMake(P, Q, j, sA - 130); if (c && (c.units.length > 1 || c.wid < 11 || c.wid > 12.5)) { T.cars.splice(T.cars.indexOf(c), 1); c = null; } else if (c) M.add(j); }
      if (!c) return { err: 'no car made' };
      const off = side, x = P.x[sA] + nx * off, z = P.z[sA] + nz * off, g = G.Ground.at(x, z, T.hAt(P.x[sA], P.z[sA], P) + 12), y = g == null ? T.hAt(P.x[sA], P.z[sA], P) : g;
      const a = F.make(it, x, y, z, 0, null, false); a.wait = 1e9; let sent = 0, wall = 0, stood = 0, st = 0, past = null, held = 0;
      // (the animal stays where it is until a driver sends it off: Fauna.shoo. Not taken away with land that is not loaded, not led off by its own mind)
      const shoo0 = F.shoo; F.shoo = function (c) { if (c === a && !sent) sent = -1; return shoo0.apply(this, arguments); };
      for (let f = 0; f < 45 * 30 && past == null; f++) {
        if (sent < 0) sent = f / 30;
        if (!sent) { a.x = x; a.z = z; a.y = y; a.wait = 1e9; a.go = false; a.gone = 0; a.in = false; if (!F.list.includes(a)) F.list.push(a); }
        W.update(1 / 30); here(); if (f % 20 === 19) await new Promise(r => setTimeout(r, 15));
        if (!T.cars.includes(c)) { past = -1; break; }
        const R = c.route; if (!R || R.path !== P) { past = f / 30; break; }
        if (c.wallT > wall) wall = c.wallT; if (c.wq === a) held = 1;
        st = Math.abs(c.v) < .5 ? st + 1 / 30 : 0; if (st > stood) stood = st;
        if (R.s - c.len / 2 > sA + 6) past = f / 30;
      }
      out.push({ side, kind: c.kind, wid: c.wid, off: +off.toFixed(1), past, stood: +stood.toFixed(1), wall: +wall.toFixed(1), sent: +(+sent).toFixed(1), held, s: c.route ? Math.round(c.route.s - sA) : null, animal: it.id });
      F.shoo = shoo0; const k = F.list.indexOf(a); if (k >= 0) F.list.splice(k, 1); if (T.cars.includes(c)) T.cars.splice(T.cars.indexOf(c), 1);
    }
    return { out };
  });
  if (r.err) fails.push('5: ' + r.err);
  else {
    console.log('5. an animal that stands by the lane, cells from the middle of the road: ' + r.out.map(o => `${o.off} (${o.kind}): ${o.past == null ? 'not past in 45 s' : o.past < 0 ? 'taken away' : 'past after ' + o.past.toFixed(1) + ' s'}${o.stood > .5 ? ', stood ' + o.stood + ' s' : ''}${o.sent ? ', the animal sent off after ' + o.sent + ' s' : ''}${o.held && !o.sent ? ', the driver slowed for it' : ''}${o.wall ? ', told it stood at a wall for ' + o.wall + ' s' : ''}`).join('; '));
    if (!r.out.some(o => o.sent)) fails.push('5: no driver had to send the animal off the road: the test put it nowhere in a way');
    for (const o of r.out) {
      if (o.past == null || o.past < 0) fails.push(`5: a ${o.kind} did not get past a ${o.animal} that stood ${o.off} cells aside of the middle of its lane in 45 s ${JSON.stringify(o)}`);
      if (o.stood > 8) fails.push(`5: a ${o.kind} stood ${o.stood} s behind a ${o.animal} ${o.off} cells aside of the middle of its lane (it is sent off the road after a moment)`);
      if (o.wall > 0) fails.push(`5: a ${o.kind} with no wall ahead was told it stood at a wall for ${o.wall} s (a ${o.animal} stood ${o.off} cells aside)`);
    }
  }
}

await browser.close();
if (fails.length) { for (const f of fails) console.log('FAIL ' + f); process.exit(1); }
console.log('ok: a car at the end of its road drives on along the streets or turns back; nobody stands in the lane');
