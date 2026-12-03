// Everything on wheels keeps to the right-hand side of a two-way road, in headless Chrome:   node tools/keepright.test.mjs
//   SEEDS=1,2 SEC=60 WHY=1 node tools/keepright.test.mjs
// @parts SEEDS=20261139,20261140,777
// The rule (docs/ARCHITECTURE.md, "One side of the road"): the world drives on the right. Whoever drives (the stream of the home
// street, the buses and the trips of the road to town, the traffic of the roads between towns, the residents' cars in the streets of a
// town, the taxi) keeps its body right of the middle line of a two-way carriageway, and leaves that side only to go round something.
// The check does not ask the drivers where they think they are: it measures every moving vehicle against the land. Its middle is
// projected onto the middle line of the carriageway it is on (the home street, a road of the network, a street of a town) and must lie
// to the right of it, seen along its own heading. Not counted: one-way streets and tracks without lanes (the middle is theirs), the
// mouths of junctions and the ends of a piece, a vehicle that turns (its heading is off the line), one that goes round something or
// passes (c.rnd, c.enc, a side shift c.lo), one that parks, backs up or manoeuvres, and the player's own.
import './chrome.mjs';   // Chrome as shipped in cloud containers (see there)
import puppeteer from 'puppeteer-core';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { TOWN } from './shots/lib.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SEEDS = (process.env.SEEDS || '20261139,20261140,777').split(',').map(Number);
const SEC = +(process.env.SEC || 90), WHY = !!process.env.WHY, ONLY = process.env.ONLY || '';
const sleep = ms => new Promise(r => setTimeout(r, ms));
const browser = await puppeteer.launch({ executablePath: process.env.CHROME || (process.platform === 'darwin' ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' : '/opt/pw-browsers/chromium'), headless: 'new', protocolTimeout: 0,
  args: ['--ignore-gpu-blocklist', '--enable-webgl', process.platform === 'darwin' ? '--use-angle=metal' : '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--window-size=400,300'] });

// in the page: where a vehicle is against the carriageway under it
const LIB = `window.KR = {
  // the middle line under (x, z): { tx, tz — along it, lat — cells to the right of it (seen along tx, tz), w — half the asphalt, k — what it is } or null
  line(x, z) {
    const W = G.Walk.w, T = W.T, D = G.dbg, R = D.ROAD;
    /* a roundabout and the mouths of the roads and streets that join it: one way round the island, and the end of a street reaches under the ring (seed 777 at 1960,2904) */
    for (const r of G.Roads.list(T, x - 150, z - 150, x + 150, z + 150, 1)) for (const s of G.Xing.isls(T, T._rn || G.Roads.init(T), r)) if (Math.hypot(x - s.x, z - s.z) < s.ri + 45) return null;
    // a street of a town: the nearest piece of its plan, away from its ends and from every other piece
    const s = G.Settle.on && G.Settle.at(T, x, z), P = s && Math.hypot(x - s.x, z - s.z) < s.R + 40 ? G.Settle.plan(W, s) : null;
    if (P && P.sg) { let b = null, any = 0; const L = [];   // (a street is a chain of short pieces: the nearest one, with no piece of another direction within 24 cells)
      for (const g of P.sg) { const p = g[7]; if (!p) continue; const gx = g[0] + P.ox, gz = g[1] + P.oz, dx = g[2] - g[0], dz = g[3] - g[1], l = Math.hypot(dx, dz) || 1, tx = dx / l, tz = dz / l, a = (x - gx) * tx + (z - gz) * tz, lat = (x - gx) * -tz + (z - gz) * tx;
        if (a < -24 || a > l + 24 || Math.abs(lat) > p.w + 24) continue; L.push([tx, tz]); if (a < -1 || a > l + 1 || Math.abs(lat) > p.w) continue; any = 1;
        if (!b || Math.abs(lat) < Math.abs(b.lat)) b = { tx, tz, lat, w: p.w, k: 'street', one: p.ow, cl: p.cl }; }
      /* (only where the plan built the piece as it is drawn: asphalt on both sides of its middle line out to its lanes. Where a road of the network comes into a town the built street can be narrower than the piece and lie beside its line, and the middle of the drawing is not the middle of the asphalt: seed 20261140 at -1940,-360) */
      const built = q => { const S = P.S, m = P.m, vil = s.kind === 0, cx = x + q.tz * q.lat, cz = z - q.tx * q.lat; for (const k of [-1, 1]) { const i = Math.round(cx - q.tz * k * (q.w - 3) - P.ox), j = Math.round(cz + q.tx * k * (q.w - 3) - P.oz); if (i < 0 || j < 0 || i >= S || j >= S || !G.Navi.drv(m[j * S + i], vil)) return false; } return true; };
      if (any) return b && !b.one && L.every(q => Math.abs(q[0] * b.tx + q[1] * b.tz) > .9) && built(b) ? b : null; }
    // a road of the network: its nearest stretch, away from its ends and from every other road
    { let b = null, n = 0;
      for (const r of G.Roads.list(T, x - 50, z - 50, x + 50, z + 50, 1)) { const C = G.RD_CLS[r.cls]; if (!C) continue; let bd = 1e9, bi = -1, bl = 0, btx = 0, btz = 0;
        for (let i = 0; i + 1 < r.n; i++) { const ax = r.px[i], az = r.pz[i], dx = r.px[i + 1] - ax, dz = r.pz[i + 1] - az, l = Math.hypot(dx, dz) || 1, tx = dx / l, tz = dz / l, a = Math.max(0, Math.min(l, (x - ax) * tx + (z - az) * tz)), d = Math.hypot(x - ax - tx * a, z - az - tz * a); if (d < bd) { bd = d; bi = i; btx = tx; btz = tz; bl = (x - ax) * -tz + (z - az) * tx; } }
        if (bd > C.w + 8) continue; n++; if (!r.ring && C.ln && bi > 12 && bi < r.n - 14 && bd <= C.w) b = { tx: btx, tz: btz, lat: bl, w: C.w, k: 'road' + r.cls, cl: C.md || 0 }; }
      if (n) return n === 1 ? b : null; }
    // the road to town and the avenue: along z through the junction (Town.net), the avenue's middle strip between its halves
    { const N = G.Town.net(); if (N && Math.abs(x - N.kx) < N.a.w && z < R.side0 - 40 && z > N.cz + N.a.rr + 30) return Math.abs(x - N.kx) <= N.a.w - 1 ? { tx: 0, tz: 1, lat: -(x - N.kx), w: N.a.w, k: 'avenue', cl: 0 } : null; }
    // the home street: along x, its middle at ROAD.c; not at the junction with the road to town, not where it is a track
    if (!T.noRoad && z > R.z0 && z < R.z1 && x > T.rdx0 + 40 && x < T.rdx1 - 40 && !(T.link && Math.abs(x - T.link.x) < 60) && T.road(Math.floor(x), Math.floor(z)) === 1) return { tx: 1, tz: 0, lat: z - R.c, w: (R.z1 - R.z0) / 2, k: 'home', cl: 0 };
    return null;
  },
  // one look at every vehicle: counts by carriageway kind, and the ones on the wrong side
  look(S) {
    const T = G.Town, me = G.Walk.ride && G.Walk.ride.car;
    for (const c of T.cars) {
      if (c === me && c.mode !== 'taxi' || !(Math.abs(c.v) > 3) || c.v < 0) continue;
      if (c.mode === 'you' || c.mode === 'park' || c.mode === 'back' || c.mode === 'ferry' || c.mode === 'rail' || c.mode === 'air' || c.mode === 'sea' || c.mode === 'coast' || c.mode === 'lift') continue;
      if (c.rnd || c.enc || c.avo || c.loS != null || Math.abs(c.lo || 0) > .3 || c.tj || c.tm || c.job || c.ram || c.own) continue;   // going round something, passing, manoeuvring
      const r = c.route; if (r && r.path && r.path.rv && r.s > r.path.rv[0] - 40 && r.s < r.path.rv[1] + 40) continue;   // into and out of a parking place
      const L = this.line(c.x, c.z); if (!L) continue;
      const fx = Math.sin(c.yaw), fz = Math.cos(c.yaw), dot = fx * L.tx + fz * L.tz; if (Math.abs(dot) < .96) continue;   // turning
      const lat = L.lat * Math.sign(dot), key = L.k + ' ' + (c.mode || '?') + ' ' + c.kind, q = S.n[key] || (S.n[key] = [0, 0]);
      q[0]++; if (lat < -.75) { q[1]++; const id = key + ' #' + (c.seed >>> 0); const w = S.bad[id] || (S.bad[id] = { n: 0, lat: 0, x: Math.round(c.x), z: Math.round(c.z), yaw: +c.yaw.toFixed(2), w: L.w }); w.n++; w.lat = Math.min(w.lat, +lat.toFixed(1)); }
    }
  },
  run(sec, hold) { const S = { n: {}, bad: {} }, W = G.Walk; for (let f = 0; f < sec * 20; f++) { W.update(1 / 20); if (hold) hold(); if (f % 4 === 0) this.look(S); } return S; },
}; 1`;

const fails = [], tot = {};
for (const seed of SEEDS) {
  const ctx = await browser.createBrowserContext(), page = await ctx.newPage(); await page.setViewport({ width: 400, height: 300 });
  page.on('pageerror', e => console.log('[pageerror]', e.message));
  await page.goto('file://' + (process.env.HTML || path.join(ROOT, 'index.html')));
  const until = async (js, what) => { for (let i = 0; i < 900; i++) { if (await page.evaluate(js).catch(() => false)) return; await sleep(500); } throw new Error('timed out: ' + what); };
  await until('typeof G !== "undefined" && G.Lib.done && G.Lib.loaded >= G.Lib.total', 'the library');
  await page.evaluate((P, seed) => { localStorage.setItem('hsh.lang', '"en"'); Object.assign(G.P, P); G.UIStart.setSeed(seed); G.Game.play(); }, TOWN, seed);
  await until('!!G.Walk.w && G.Town.ready()', 'the world'); await sleep(3000); await page.evaluate(LIB);
  // the places to watch: the home street, the junction and the road to town, the avenue, a street of the nearest planned town, a road into it
  const pts = await page.evaluate(() => {
    const W = G.Walk, p = W.p, T = G.Town, w = W.w, N = T.net(), out = [['house', p.x, p.z]];
    if (N) { const P = N.bus, at = f => { const i = Math.floor(P.n * f); return [P.x[i], P.z[i]]; }; out.push(['junction', N.kx, (N.zo + N.zi) / 2], ['link', ...at(.2)], ['avenue', N.kx, N.cz + N.a.rr + 60]); }
    const L = [];
    for (const r of G.Roads.list(w.T, p.x - 5000, p.z - 5000, p.x + 5000, p.z + 5000, 1)) if (!r.ring && G.RD_CLS[r.cls].ln) for (const dir of [0, 1]) {
      const Q = T.rdPath(r, dir, 0), e = Q.n - 1; if (Q.n < 500) continue; const s = G.Settle.at(w.T, Q.x[e], Q.z[e]); if (!s) continue; const pl = G.Settle.plan(w, s); if (!pl || !pl.zones) continue;
      L.push({ d: Math.hypot(Q.x[e] - p.x, Q.z[e] - p.z), Q, s, cls: r.cls });
    }
    L.sort((a, b) => a.d - b.d);
    if (L.length) { const o = L[0], Q = o.Q, i = Math.max(0, Q.n - 600), j = Q.n >> 1; out.push(['road' + o.cls, Q.x[i], Q.z[i]], ['road' + o.cls + ' mid', Q.x[j], Q.z[j]], ['town ' + o.s.name, o.s.x, o.s.z]);
      const big = L.find(q => q.cls >= 3); if (big && big !== o) { const B = big.Q, k = B.n >> 1; out.push(['road' + big.cls, B.x[k], B.z[k]]); } }
    return out;
  });
  for (const [name, x, z] of pts) {
    if (ONLY && !name.startsWith(ONLY)) continue;
    await page.evaluate((x, z) => { const W = G.Walk, p = W.p; p.fly = true; p.x = x; p.z = z; p.y = G.Walk.w.T.at(Math.floor(x), Math.floor(z)) + 40; W.night = false; }, x, z);
    await sleep(name === 'house' ? 500 : 5000);
    const S = await page.evaluate(sec => { const p = G.Walk.p, x = p.x, y = p.y, z = p.z; return KR.run(sec, () => { p.x = x; p.y = y; p.z = z; p.vy = 0; }); }, SEC).catch(e => ({ err: e.message }));
    if (S.err) { console.log(seed, name, 'ERROR', S.err); fails.push(`${seed} ${name}: ${S.err}`); continue; }
    let n = 0, b = 0; for (const k in S.n) { n += S.n[k][0]; b += S.n[k][1]; const t = tot[k] || (tot[k] = [0, 0]); t[0] += S.n[k][0]; t[1] += S.n[k][1]; }
    console.log(`${seed} ${name.padEnd(22)} looks ${String(n).padStart(5)}  on the left ${b}`);
    for (const id in S.bad) { const w = S.bad[id]; if (WHY || w.n >= 5) console.log(`     ${id}: ${w.n} looks, ${-w.lat} cells left of the middle (half width ${w.w}) at ${w.x},${w.z} yaw ${w.yaw}`); if (w.n >= 5) fails.push(`${seed} ${name}: ${id} drove on the left (${w.n} looks, ${-w.lat} cells over the middle) at ${w.x},${w.z}`); }
  }
  // the ways the navigator gives a car (the taxi, the police, the fire brigade drive them: Navi.way): every stretch of them along a two-way
  // carriageway lies on its right-hand side, there and back
  if (!ONLY || ONLY === 'ways') {
    await page.evaluate(() => { G.Navi.full = 1; });   // every town on the way gets its streets, as in navi.test (in the game a town far ahead is crossed through its middle until the player comes near, and the way is found again: that provisional line is not driven)
    const home = pts[0], ends = [...pts.slice(1), ...[[1, 0], [-1, 0], [0, 1], [0, -1]].map(([a, b], i) => ['far ' + 'ESWN'[i], home[1] + a * 3000, home[2] + b * 3000])];
    for (const [name, x, z] of ends) for (const back of [0, 1]) {
      const r = await page.evaluate(async (ax, az, bx, bz) => {
        const W = G.Walk, w = W.w, got = await new Promise(res => { let n = 0; G.Navi.way(w, [ax, az], [bx, bz], (l, raw) => res({ l, raw })); const tick = () => { G.Navi.work(w); if (++n < 4000) setTimeout(tick, 2); else res(null); }; tick(); });
        if (!got || !got.l) return { err: 'no way' };
        const l = got.l, out = { L: Math.round(l.L), n: {}, bad: [], few: [] }; let run = 0, at = null, worst = 0;
        const end = () => { if (run && run < 8) out.few.push([...at, run, +worst.toFixed(1)]); run = 0; worst = 0; };
        for (let s = 4; s < l.L - 4; s += 2) { const a = G.Navi.at(l, s), q = KR.line(a.x, a.z); if (!q) { end(); continue; }
          const dot = Math.sin(a.yaw) * q.tx + Math.cos(a.yaw) * q.tz; if (Math.abs(dot) < .96) { end(); continue; }
          const lat = q.lat * Math.sign(dot), c = out.n[q.k] || (out.n[q.k] = [0, 0]); c[0]++;
          if (lat < -.75) { c[1]++; if (!run) at = [Math.round(a.x), Math.round(a.z), q.k]; run++; worst = Math.min(worst, lat); if (run === 8) out.bad.push([...at, +worst.toFixed(1)]); } else end(); }
        return out;
      }, ...(back ? [x, z, home[1], home[2]] : [home[1], home[2], x, z])).catch(e => ({ err: e.message }));
      if (r.err) { console.log(seed, 'way', name, back ? 'back' : 'there', r.err); continue; }
      let n = 0, b = 0; for (const k in r.n) { n += r.n[k][0]; b += r.n[k][1]; const key = k + ' way', t = tot[key] || (tot[key] = [0, 0]); t[0] += r.n[k][0]; t[1] += r.n[k][1]; }
      console.log(`${seed} way ${(name + (back ? ' back' : ' there')).padEnd(26)} ${String(r.L).padStart(6)} cells, on roads ${String(n * 2).padStart(6)}, on the left ${b * 2}` + (r.bad.length ? "  " + JSON.stringify(r.bad.slice(0, 4)) : "") + (WHY && r.few.length ? "  short: " + JSON.stringify(r.few) : ""));
      for (const q of r.bad.slice(0, 3)) fails.push(`${seed} way ${name} ${back ? 'back' : 'there'}: on the left of a ${q[2]} at ${q[0]},${q[1]} (${-q[3]} cells over the middle)`);
    }
  }
  await ctx.close();
}
await browser.close();
console.log('\nby carriageway, way of driving and kind: looks / on the left');
for (const k of Object.keys(tot).sort()) console.log(`  ${k.padEnd(34)} ${String(tot[k][0]).padStart(6)} ${tot[k][1] || ''}`);
const kinds = new Set(Object.keys(tot).map(k => k.split(' ')[0]));
if (!ONLY && !kinds.has('home')) fails.push('nothing was seen driving on the home street');
if (!kinds.has('street')) console.log('(no vehicle was seen moving on a street of a town in this run: the ways of the navigator cover the streets)');
if (!ONLY && ![...kinds].some(k => k.startsWith('road'))) fails.push('nothing was seen driving on a road of the network');
if (fails.length) { console.log('\nFAIL'); for (const f of fails) console.log('  ' + f); process.exit(1); }
console.log('\nOK: everybody keeps to the right');
