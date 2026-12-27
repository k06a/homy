// Nobody walks through walls, gets stuck in them or appears inside them (Nav.keep, src/game/71_nav.js), in headless Chrome.
//   node tools/walls.test.mjs                       — the checks (run it after touching anything that moves people or animals)
//   SEEDS=1,2 SEC=20 FULL=1 node tools/walls.test.mjs
// @parts SEEDS=20261129,20261133,4242
// For every world: the home street and the nearest town, each at several hours of the day (morning, noon, evening), stepped frame by
// frame. Every frame every body that stands on its feet is checked against the voxels with rules of its own (not with Nav's code):
//   inside — a solid cell in its column above the feet and below the head (a body in a wall, in a floor, in furniture);
//   through — between two frames it moved over a column that has no floor within its reach or no room for it (it went through a wall; one in the air is judged by the columns at its own height);
//   spawn — the first frame a body is seen it is already inside.
// While the clock runs the world is edited under them: walls are built right across the way of walkers, blocks appear inside people
// standing still, a charge of dynamite goes off in the street. The test fails on any of the three. It also measures what keeping
// the bodies out of the walls costs per frame.
import './chrome.mjs';   // Chrome as shipped in cloud containers (see there)
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';
import { TOWN } from './shots/lib.mjs';
import { undrawn } from './undrawn.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SEEDS = (process.env.SEEDS || (process.env.FULL ? '20261129,20261133,20261139,20261146,777,4242' : '20261129,20261133,4242')).split(',').map(Number);
const SEC = +(process.env.SEC || 20), HOURS = (process.env.HOURS || '8.2,12.5,17.6').split(',').map(Number);
const sleep = ms => new Promise(r => setTimeout(r, ms));
const browser = await puppeteer.launch({ executablePath: process.env.CHROME || (process.platform === 'darwin' ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' : '/opt/pw-browsers/chromium'), headless: 'new', protocolTimeout: 0,
  args: ['--ignore-gpu-blocklist', '--enable-webgl', process.platform === 'darwin' ? '--use-angle=metal' : '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--window-size=400,300'] });

// the page side: the bodies on their feet, the rules, one scene
const PAGE = () => {
  const W = G.Walk, w = W.w, MAN = { up: 3, hh: 6 }, DOG = { up: 2, hh: 3 };
  // (the police climb no more than anybody else: LAW_COP and LAW_SW in 79_law.js jump 3 cells and stand 8 high; with a reach of 14 the
  // rules below took a ledge 10 cells over a cop's head for the floor under the cop, and a step beside it for a fall through a wall)
  const prof = o => o.no ? { up: (o.no.ju || o.no.up + 1), hh: o.no.hh > 4 ? o.no.hh - 2 : Math.max(2, o.no.hh) } : o.cop || o.swat ? { up: 3, hh: 6 } : o.dog ? DOG : MAN;
  // who stands on their feet now (the same choice as the game makes, by what a body shows: not sitting, riding, hidden or climbing)
  const bodies = () => {
    const out = [];
    for (const a of G.Life.vis) { const s = a.steps[0]; if (!a.hide && !a.seat && (!s || s.t !== 'do' && s.t !== 'hide') && !a.inst.legs) out.push(['neighbour', a]); }
    for (const d of G.Life.dogs) if (!d.hide) out.push(['dog', d]);
    for (const c of G.Folk.list) if (c.ag) { if (c.inst.legs !== 1 && !c.on && !c.hide) out.push(['townsfolk', c]); } else if (c.dog) out.push(['dog', c]);
    for (const c of G.Fauna.list) if (!c.in && !c.surfer && !c.frozen && (c.mv === 'walk' || c.mv === 'hop')) out.push(['animal', c]);
    for (const c of G.Law.cops) if (!c.cl) out.push(['police', c]);
    return out;
  };
  const loaded = (x, z) => G.Town.loaded(x, z);
  const stand = (X, Z, y, P) => { for (let Y = y + P.up; Y >= y - 8; Y--) if (w.solid(X, Y - 1, Z) && !w.solid(X, Y, Z)) { for (let k = 1; k < P.hh; k++) if (w.solid(X, Y + k, Z)) return -1; return Y; } return -1; };
  const inside = (o, P) => { const X = Math.floor(o.x), Z = Math.floor(o.z), Y = Math.floor(o.y + .01); for (let k = 1; k < P.hh; k++) if (w.solid(X, Y + k, Z)) return true; return false; };
  // (a body that falls between two frames is pushed from the height it has come to, not from the one it had: a cat at 74.8 was judged from
  // 75, a cell above the place it was pushed from, where another ledge is within reach. It went through a wall when neither height has a way)
  // (one in the air needs no floor within reach: over a hole eight cells deep, beside a column whose top is five under the feet and has a
  // block nine over it, a goat went by in the open and was judged by the floors below. It passes where the columns are open at its own height)
  const glides = (a, o, P) => {
    const Y = Math.floor(Math.min(a[1], o.y) + .01), open = (X, Z) => { for (let k = 1; k < P.hh; k++) if (w.solid(X, Y + k, Z)) return false; return true; };
    let pX = Math.floor(a[0]), pZ = Math.floor(a[2]); if (w.solid(pX, Y, pZ) || w.solid(pX, Y - 1, pZ)) return false;
    const n = Math.ceil(Math.hypot(o.x - a[0], o.z - a[2]) * 3);
    for (let i = 1; i <= n; i++) {
      const t = i / n, X = Math.floor(a[0] + (o.x - a[0]) * t), Z = Math.floor(a[2] + (o.z - a[2]) * t); if (X === pX && Z === pZ) continue;
      if (!open(X, Z) || X !== pX && Z !== pZ && !open(X, pZ) && !open(pX, Z)) return false; pX = X; pZ = Z;
    }
    return true;
  };
  const through = (a, o, P) => { const y0 = Math.round(a[1]); return !glides(a, o, P) && through1(a, o, P, y0) && through1(a, o, P, y0 - 1); };
  const through1 = (a, o, P, y0) => {
    let pX = Math.floor(a[0]), pZ = Math.floor(a[2]), y = stand(pX, pZ, y0, P); if (y < 0) return false;   // (it was inside: counted as such)
    const n = Math.ceil(Math.hypot(o.x - a[0], o.z - a[2]) * 3);
    for (let i = 1; i <= n; i++) {
      const t = i / n, X = Math.floor(a[0] + (o.x - a[0]) * t), Z = Math.floor(a[2] + (o.z - a[2]) * t); if (X === pX && Z === pZ) continue;
      if (X !== pX && Z !== pZ && stand(X, pZ, y, P) < 0 && stand(pX, Z, y, P) < 0) return true;
      const f = stand(X, Z, y, P); if (f < 0) return true; y = f; pX = X; pZ = Z;
    }
    return false;
  };
  const SETH = t => { const L = G.Life, h0 = L.hourOf(W.dayT || 0); let d = 0; while (L.hourOf(d + 1) < t && d < 1e5) d++; W.dayT = d; L.T += t - h0; L.h = t; };
  window.T = {
    home: { x: W.p.x, z: W.p.z, y: W.p.y },
    // the towns around, the nearest first
    towns() { const L = []; for (let gz = -6; gz <= 6; gz++) for (let gx = -6; gx <= 6; gx++) { const q = G.Settle.cell(w.T, gx, gz).s; if (q && q.kind >= 1) L.push(q); } const d = q => Math.hypot(q.x - this.home.x, q.z - this.home.z); return L.sort((a, b) => d(a) - d(b)).map(s => ({ x: s.x, z: s.z, y: s.y, name: s.name })); },
    n(k) { return bodies().filter(([q, o]) => (!k || q === k) && loaded(o.x, o.z)).length; },
    at(x, z, y, h) { const p = W.p; p.fly = true; p.x = x; p.z = z; p.y = y + 30; W.night = false; SETH(h); this.last = new Map(); return 1; },
    // n frames of 1/30 s; edits — build walls across walkers and put blocks inside standing people now and then
    run(n, edits) {
      const R = { frames: 0, seen: 0, inside: 0, through: 0, spawn: 0, walls: 0, drops: 0, ms: 0, keepMs: 0, max: 0, ex: [] }, last = this.last, put = new Set(), B = w.B || {};
      const block = B.stone || B.brick || B.wood || 1, K = G.Nav && G.Nav.keep;
      const N1 = window.WHY && G.Nav && G.Nav.one;   // (but with WHY=0: what Nav.keep was given and what it made of it, kept on the body)
      if (N1) G.Nav.one = function (o, pf, fol, dt, fr) { const k = o._k, b = [k && k.f === fr - 1 ? [k.x, k.y, k.z] : null, [o.x, o.y, o.z], o._d | 0, this.bad, this.fix]; N1.call(this, o, pf, fol, dt, fr); b.push([o.x, o.y, o.z], o._d | 0, this.bad - b[3], this.fix - b[4]); o._w = b; };
      let km = 0; if (K) G.Nav.keep = function (dt) { const t = performance.now(); K.call(this, dt); km += performance.now() - t; };
      try {
        for (let f = 0; f < n; f++) {
          if (edits && f % 30 === 10) {   // a wall right across the way of somebody who walks, two cells ahead of them
            const L = bodies().filter(([k, o]) => { const a = last.get(o); return a && a[3] > .02 && loaded(o.x, o.z); });
            if (L.length) {
              const o = L[(f / 30 | 0) % L.length][1], yaw = o.yaw || 0, fx = Math.sin(yaw), fz = Math.cos(yaw), cx = o.x + fx * 2.5, cz = o.z + fz * 2.5, y = Math.round(o.y);
              for (let s = -5; s <= 5; s++) { const X = Math.floor(cx + fz * s), Z = Math.floor(cz - fx * s); if (Math.floor(o.x) === X && Math.floor(o.z) === Z) continue; for (let k = 0; k < 9; k++) if (!w.get(X, y + k, Z)) { w.set(X, y + k, Z, block); put.add(X + ',' + (y + k) + ',' + Z); } }
              R.walls++;
            }
          }
          if (edits && f % 30 === 25) {   // a block appears inside somebody who stands
            const L = bodies().filter(([k, o]) => { const a = last.get(o); return loaded(o.x, o.z) && a && a[3] < .01; });
            if (L.length) { const o = L[(f / 30 | 0) % L.length][1], X = Math.floor(o.x), Z = Math.floor(o.z), y = Math.floor(o.y + .01); for (let k = 0; k < 3; k++) if (!w.get(X, y + k, Z)) { w.set(X, y + k, Z, block); put.add(X + ',' + (y + k) + ',' + Z); } R.drops++; }
          }
          const t0 = performance.now(); W.update(1 / 30); R.ms += performance.now() - t0; R.frames++;
          const seen = new Set();
          for (const [kind, o] of bodies()) {
            if (!loaded(o.x, o.z)) { last.delete(o); continue; }
            const P = prof(o), a = last.get(o); seen.add(o); R.seen++;
            const bad = inside(o, P) ? (a ? 'inside' : 'spawn') : a && Math.hypot(o.x - a[0], o.z - a[2]) < 8 && through(a, o, P) ? 'through' : null;
            if (bad) { R[bad]++; if (R.ex.length < 12) R.ex.push(`${bad} ${kind} ${o.name || (o.it && o.it.id) || ''} at ${o.x.toFixed(1)},${o.y.toFixed(1)},${o.z.toFixed(1)}${a ? ' from ' + a.slice(0, 3).map(v => v.toFixed(1)).join(',') : ''} h ${G.Life.h.toFixed(2)}`); }
            // (but with WHY=0: what the columns of the step look like, 's' solid from 9 under the feet to 9 over them, and what the body was doing)
            if (bad && window.WHY && R.ex.length <= 30) { const col = (x, z, y) => { let t = ''; for (let k = -9; k <= 9; k++) t += w.solid(Math.floor(x), Math.round(y) + k, Math.floor(z)) ? 's' : k === 0 ? '_' : '.'; return Math.floor(x) + ',' + Math.floor(z) + ' ' + t; };
              const st = {}; for (const k in o) { const v = o[k]; if (typeof v === 'number' || typeof v === 'string' || typeof v === 'boolean') st[k] = typeof v === 'number' ? +v.toFixed(2) : v; }
              if (a) { const y0 = Math.round(a[1]), X0 = Math.floor(o.x), Z0 = Math.floor(o.z), rows = [];   // (the floors around from above: the level one can stand at against the feet, '#' none; 'a' from, 'b' to)
                for (let dz = -5; dz <= 5; dz++) { let t = ''; for (let dx = -7; dx <= 7; dx++) { const X = X0 + dx, Z = Z0 + dz, f = stand(X, Z, y0, P); t += X === Math.floor(a[0]) && Z === Math.floor(a[2]) ? 'a' : !dx && !dz ? 'b' : f < 0 ? '#' : f === y0 ? '.' : f > y0 ? String(Math.min(9, f - y0)) : 'v'; } rows.push(t); }
                if (o._w) R.ex.push('   keep ' + JSON.stringify(o._w, (k, v) => typeof v === 'number' ? +v.toFixed(2) : v)); R.ex.push('   map (x ' + (X0 - 7) + '.., z ' + (Z0 - 5) + '..): ' + rows.join(' | ')); const ag = o.ag; if (ag && typeof ag === 'object') { const q = {}; for (const k in ag) { const v = ag[k]; if (v == null || typeof v === 'function') continue; q[k] = typeof v === 'number' ? +v.toFixed(2) : typeof v === 'object' ? (Array.isArray(v) ? 'arr' + v.length : 'obj') : v; } R.ex.push('   ag ' + JSON.stringify(q).slice(0, 900)); } }
              R.ex.push('   ' + (a ? col(a[0], a[2], a[1]) + ' -> ' : '') + col(o.x, o.z, o.y) + ' ' + JSON.stringify(st).slice(0, 700) + (o.path ? ' path ' + JSON.stringify(o.path).slice(0, 300) : '') + (o.steps ? ' steps ' + JSON.stringify(o.steps.slice(0, 2)).slice(0, 300) : '')); }
            last.set(o, [o.x, o.y, o.z, a ? Math.hypot(o.x - a[0], o.z - a[2]) : 0]);
          }
          for (const o of last.keys()) if (!seen.has(o)) last.delete(o);   // not on its feet (sat down, got into a car, went home): seen anew later
        }
      } finally { if (K) G.Nav.keep = K; if (N1) G.Nav.one = N1; for (const k of put) { const [x, y, z] = k.split(',').map(Number); w.set(x, y, z, 0); } }
      R.keepMs = km; return R;
    },
    blast() {   // a charge of dynamite where the walkers are
      const L = bodies().filter(([k, o]) => k !== 'animal' && loaded(o.x, o.z)); if (!L.length || !G.Boom) return 0;
      const o = L[0][1], x = Math.floor(o.x) + 4, z = Math.floor(o.z) + 4; let y = Math.floor(o.y) + 3; while (y > 0 && !w.solid(x, y - 1, z)) y--;
      W.setMode('boom'); G.Boom.setPow(3); G.Boom.last = 0; G.Build.tap({ x, y: y - 1, z, nx: 0, ny: 1, nz: 0, id: w.get(x, y - 1, z) }); W.setMode('walk');
      const c = G.Boom.list[G.Boom.list.length - 1]; if (c) c.t = Math.min(c.t || 0, .2); return G.Boom.list.length;
    },
  };
  return 1;
};

const fails = [];
const tot = { frames: 0, seen: 0, inside: 0, through: 0, spawn: 0, walls: 0, drops: 0, ms: 0, keepMs: 0 }, ex = [];
for (const seed of SEEDS) {
  const ctx = await browser.createBrowserContext(), page = await ctx.newPage(); await undrawn(page); await page.setViewport({ width: 400, height: 300 });
  page.on('pageerror', e => console.log('[pageerror]', e.message));
  await page.goto('file://' + (process.env.HTML || path.join(ROOT, 'index.html')));
  const until = async (js, what) => { for (let i = 0; i < 600; i++) { if (await page.evaluate(js).catch(() => false)) return; await sleep(500); } throw new Error('timed out: ' + what); };
  await until('typeof G !== "undefined" && G.Lib.done && G.Lib.loaded >= G.Lib.total', 'the library');
  await page.evaluate((P, seed) => { localStorage.setItem('hsh.lang', JSON.stringify('en')); Object.assign(G.P, P, { site: ['town'] }); G.UIStart.setSeed(seed); G.Game.play(); }, TOWN, seed);
  await until('!!G.Walk.w && G.Town.ready()', 'the world'); await sleep(6000);
  await page.evaluate(PAGE); if (process.env.WHY !== '0') await page.evaluate(() => { window.WHY = 1; });
  const scene = async (name, q) => { const feet = []; for (const h of HOURS) {
    await page.evaluate((q, h) => q ? T.at(q.x + 12, q.z + 12, q.y, h) : T.at(T.home.x, T.home.z, T.home.y, h), q, h);
    // the columns around load and the residents get their bodies: wait for them (a fixed 5 s left the first hour of every town far from
    // home with nobody in it, so it tested nothing; on a slower machine bodies were there and one went through a wall, build 452)
    let nb = 0, ti = 0; for (; ti < 90 && (nb = await page.evaluate(k => T.n(k), q ? 'townsfolk' : null)) < 4; ti++) { await sleep(1000); await page.evaluate(() => T.run(30)); }
    if (process.env.DBG) console.log("bodies", nb, "after", ti, "s,", await page.evaluate(() => [G.Folk.list.length, G.Folk.list.filter(c => c.ag).length, G.Life.vis.length, Math.round(G.Walk.p.x), Math.round(G.Walk.p.z), G.Life.h.toFixed(2)]));
    feet.push(nb);
    await page.evaluate(() => T.run(30));   // settle (not counted)
    const r0 = await page.evaluate(n => T.run(n, false), Math.round(SEC * 30));   // the world as it is
    const r = await page.evaluate(n => T.run(n, true), Math.round(SEC * 30));     // and edited under their feet
    for (const k of ['frames', 'seen', 'ms', 'keepMs']) r[k] += r0[k]; r.ex.unshift(...r0.ex.map(e => 'as is: ' + e));
    r.nat = r0.inside + r0.through + r0.spawn; for (const k of ['inside', 'through', 'spawn']) r[k] += r0[k];
    if (h === HOURS[1]) { await page.evaluate(() => T.blast()); const b = await page.evaluate(() => T.run(150)); for (const k of ['frames', 'seen', 'inside', 'through', 'spawn', 'ms', 'keepMs']) r[k] += b[k]; r.ex.push(...b.ex); }
    for (const k in tot) tot[k] += r[k] || 0; ex.push(...r.ex.map(e => `${seed} ${name}: ${e}`));
    console.log(`${seed} ${name.padEnd(22)} ${String(h).padStart(5)} h  bodies·frames ${String(r.seen).padStart(6)}  inside ${r.inside}  through ${r.through}  spawn ${r.spawn} (as is ${r.nat})  walls ${r.walls} drops ${r.drops}  keep ${(r.keepMs / r.frames).toFixed(3)} ms/frame (frame ${(r.ms / r.frames).toFixed(1)} ms)`);
  }
    // (a town of fifteen homes has four people in the street at one hour and one at another: some hour of the day must have them)
    if (q && Math.max(...feet) < 4) fails.push(`${seed} ${name}: at no hour 4 townsfolk on their feet in the town (${feet.join(', ')} at ${HOURS.join(', ')} h)`);
  };
  await scene('home street', null);   // (first: the neighbours of the home street do not all come back at once after a trip to the towns)
  // The town of the test is the nearest one with people in its streets at noon. (The nearest town of all may be a street town of four
  // houses: Königsstadt of world 20261129 has 4 residents, and the test waited 90 s at each hour for a crowd that does not live there.)
  let s = null; const small = [];
  for (const q of (await page.evaluate(() => T.towns())).slice(0, 3)) {
    await page.evaluate((q, h) => T.at(q.x + 12, q.z + 12, q.y, h), q, 12.5); let nb = 0;
    for (let ti = 0; ti < 60 && (nb = await page.evaluate(() => T.n('townsfolk'))) < 4; ti++) { await sleep(1000); await page.evaluate(() => T.run(30)); }
    if (nb >= 4) { s = q; break; } small.push(`${q.name} (${nb})`);
  }
  if (small.length) console.log(`${seed}: ${s ? 'the town of the test is ' + s.name + '; ' : ''}too few people on their feet at noon in ${small.join(', ')}`);
  if (!s) fails.push(`${seed}: none of the three nearest towns has 4 townsfolk on their feet at noon (${small.join(', ')})`);
  if (s) await scene('town ' + s.name, s);
  await ctx.close();
}
await browser.close();
console.log(`\nall: ${tot.seen} body-frames over ${tot.frames} frames, ${tot.walls} walls built across walkers, ${tot.drops} blocks put inside people; inside ${tot.inside}, through ${tot.through}, spawn ${tot.spawn}; keeping them out costs ${(tot.keepMs / Math.max(1, tot.frames)).toFixed(3)} ms per frame`);
for (const e of ex.slice(0, 30)) console.log('  ' + e);
for (const f of fails) console.log('FAIL ' + f);
if (tot.inside || tot.through || tot.spawn || fails.length) { console.log('FAIL'); process.exit(1); }
if (tot.seen < 2000) { console.log('FAIL: too few bodies were seen to tell'); process.exit(1); }
console.log('OK');
