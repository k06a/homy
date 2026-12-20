// One lane, the middle (docs/ARCHITECTURE.md, "One side of the road"): a road without marked lanes is driven along its middle, and a
// driver moves aside only for one that comes the other way, then comes back. Here: the home street of the 'track' kind (a dirt track of
// two ruts with grass between them, Terr.trk), the traffic of the street on it.
//  - alone: a car of either direction, and a bus, keep to the middle of the track (they drove ±10 cells of it, as on two lanes, beside the ruts);
//  - a cyclist keeps to the worn strip too (the edge of an asphalt street is out in the grass here);
//  - meeting: two that come at each other move aside in time, pass without touching, and are back in the middle after it.
// The ways of the navigator over the tracks of the network (the taxi first): tools/navi.test.mjs, "one lane".
import './chrome.mjs';   // Chrome as shipped in cloud containers (see there)
import puppeteer from 'puppeteer-core';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { TOWN } from './shots/lib.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const LIB = `window.OL = {
  init() { const W = G.Walk, p = W.p, sp = W.w.meta.spawn; G.Crash.sync = 1; G.Fp.on = false; if (W.ride) { G.Drive.exit(true); G.Drive.end(); } this.RD = G.dbg.ROAD; this.X0 = Math.round(sp.x) + 60; this.Y = Math.floor(sp.y);
    if (!p.fly) W.act('fly'); Object.assign(p, { x: this.X0, y: this.Y + 30, z: this.RD.c, vy: 0 }); return [this.X0, this.RD.c, W.w.T.trk(this.X0 - 200) && W.w.T.trk(this.X0 + 200) ? 1 : 0]; },
  car(dir, x, kind, seed) { const T = G.Town, edge = kind === 'bike', c = T.build(kind, x, (edge ? G.dbg.ROAD.ed : this.RD.ln)[dir], dir * Math.PI / 2, { solo: 1, seed }); if (T.cars.indexOf(c) < 0) T.cars.push(c); c.y = this.Y; c.mode = 'lane'; c.dir = dir; c.edge = edge; c.v = 0; T.place(c, 0); return c; },
  /* the street lives with the cars given ([dir, x, kind]) and nobody else; of each: the farthest from the middle while alone (nobody coming
     within 400 cells ahead, after its first 90 cells), how far it got; of all: frames two bodies overlap, the least room between two sides as they pass */
  run(sec, list) { const T = G.Town, D = G.Drive, p = G.Walk.p, mid = this.RD.c; T.cars.splice(0); const C = list.map((q, i) => this.car(q[0], this.X0 + q[1], q[2], 31 + i)), R = C.map(c => ({ kind: c.kind, alone: 0, went: 0, x0: c.x, end: -1 })); let past = 0; let lap = 0, room = 1e9, n0 = T.cars.length;
    for (let t = 0; t < sec; t += 1 / 30) { T.update(1 / 30, p); for (let i = T.cars.length - 1; i >= 0; i--) if (!C.includes(T.cars[i])) T.cars.splice(i, 1);
      C.forEach((c, i) => { const r = R[i]; r.went = Math.abs(c.x - r.x0); if (C.length > 1 && (C[1].x - C[0].x) * C[0].dir < -300 && r.end < 0) { r.end = Math.abs(c.z - mid); past = 1; }   /* (each 150 cells on after they passed) */
        const met = C.some(k => k !== c && k.dir !== c.dir && (k.x - c.x) * c.dir > -k.len - c.len && (k.x - c.x) * c.dir < 400);
        if (r.went > 90 && !met && c.mode === 'lane' && c.x < this.X0 + 40) r.alone = Math.max(r.alone, Math.abs(c.z - mid));
        for (const k of C) if (k !== c) { for (const u of c.units) for (const v of k.units) if (D.rects(u, u.x, u.z, u.yaw, v)) lap++; if (Math.abs(k.x - c.x) < 3) room = Math.min(room, Math.abs(k.z - c.z) - (k.wid + c.wid) / 2); } });
    }
    return { R: R.map(r => ({ kind: r.kind, alone: +r.alone.toFixed(1), went: Math.round(r.went), end: +r.end.toFixed(1) })), lap, room: +room.toFixed(1), past }; },
}; 1`.replace(/\n/g, ' ');
const browser = await puppeteer.launch({ executablePath: process.env.CHROME || (process.platform === 'darwin' ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' : '/opt/pw-browsers/chromium'), headless: 'new', protocolTimeout: 0,
  args: ['--ignore-gpu-blocklist', '--enable-webgl', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--window-size=400,300'] });
const page = await browser.newPage(); page.on('pageerror', e => console.log('[pageerror]', e.message));
const until = async (js, what) => { for (let i = 0; i < 900; i++) { if (await page.evaluate(js).catch(() => false)) return; await sleep(500); } throw new Error('timeout: ' + what); };
await page.goto('file://' + (process.env.HTML || path.join(ROOT, 'index.html')), { timeout: 0 });
await until('typeof G !== "undefined" && G.Lib.done && G.Lib.loaded >= G.Lib.total', 'the library');
await page.evaluate((P, seed) => { localStorage.setItem('hsh.lang', '"en"'); Object.assign(G.P, P); G.UIStart.setSeed(seed); G.Game.play(); }, { ...TOWN, road: 'track' }, +(process.env.SEED || 20261139));
await until('!!G.Walk.w && G.Town.ready()', 'the world'); await sleep(3000); await page.evaluate(LIB);
const ev = js => page.evaluate(js);
let bad = 0; const want = (ok, what) => { console.log((ok ? '✓ ' : '✗ ') + what); if (!ok) bad++; };
const [X0, mid, trk] = await ev('OL.init()'); // (the land near the player is driven with the physics, the rest of the street along the lane as everything far: one line for both)
for (let i = 0; i < 30; i++) { const L = await ev(`[-200, -160, -120, -60, 0, 60, 120, 160, 200].map(d => G.Town.loaded(${X0} + d, ${mid}) ? 1 : 0).join('')`); if (process.env.DBG) console.log('loaded', L, await ev('[G.Walk.w.T.rdk, G.Walk.p.x|0, G.Walk.p.y|0, G.Walk.p.z|0, G.Walk.p.fly].join(" ")')); if (/1111/.test(L)) break; await sleep(1500); }
console.log(`the home street at x ${X0}, its middle z ${mid}`); want(trk === 1, 'the home street is a dirt track here');
const say = (name, Q) => console.log(`${name}: ${Q.R.map(r => `${r.kind} went ${r.went}, alone up to ${r.alone} from the middle, at the end ${r.end}`).join('; ')}; frames two bodies overlap ${Q.lap}, room between the sides as they pass ${Q.room}`);
for (const [dir, kind] of [[1, 'car'], [-1, 'car'], [1, 'car_bus'], [1, 'bike']]) {
  const Q = await ev(`OL.run(30, [[${dir}, ${-250 - 190 * dir}, '${kind}']])`), r = Q.R[0]; say(`alone, ${kind} ${dir > 0 ? '+x' : '-x'}`, Q);
  want(r.went > (kind === 'bike' ? 95 : 250), `${kind} ${dir > 0 ? '+x' : '-x'}: it drives`);
  if (kind === 'bike') want(r.alone <= 10, 'a cyclist keeps to the worn strip of the track (10 cells either side of the middle)');
  else want(r.alone <= 2.5, `${kind} ${dir > 0 ? '+x' : '-x'}: alone on a track it keeps to the middle (within 2.5 cells)`);
}
for (const [a, b] of [['car', 'car'], ['car_bus', 'car'], ['tractor', 'car_van']]) {
  const Q = await ev(`OL.run(50, [[1, -440, '${a}'], [-1, -60, '${b}']])`); say(`meeting, ${a} and ${b}`, Q);
  want(Q.past === 1, `${a} and ${b}: both get past each other`); want(Q.lap === 0 && Q.room > .5, 'they move aside in time and pass without touching');
  want(Q.R.every(r => r.end >= 0 && r.end <= 2.5), 'and both are back in the middle 150 cells on');
}
await browser.close();
if (bad) { console.log(`FAILED: ${bad}`); process.exit(1); }
console.log('ok: onelane');
