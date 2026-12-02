// How fast the sea fills a crater blown on the beach: node tools/flood.bench.mjs [power=11]   (PAGE=: another index.html, SEED=, MAX= game seconds)
// The built game in headless Chrome, a charge on the beach by the sea (as tools/flood.test.mjs). Measured after the blast and its gravity:
// the game seconds until the water stops (W.update(1/60) steps), the wall time spent in Flood.update (sum and worst frame), the water
// cells that ran in, and the cells still dry that should be wet: empty, below the surface of the sea, joined to the water (a BFS of this
// file, the truth the engine is checked against). Prints one JSON line at the end (for A/B tables).
import './chrome.mjs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const POW = +(process.argv[2] || 11), MAX = +(process.env.MAX || 150);
const P = { type: 'cottage', floors: 1, beds: 2, baths: 1, size: 1, garage: 0, garden: 1, pool: 0, trees: 1, flowers: 0, terrace: 0, fence: 0, furnish: 0, roof: 'any', style: 'any', site: ['sea'], biome: 'meadow', town: 0, pets: 0 };
const browser = await puppeteer.launch({
  executablePath: process.env.CHROME || '/opt/pw-browsers/chromium', headless: 'new', protocolTimeout: 0,
  args: ['--ignore-gpu-blocklist', '--enable-webgl', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'],
});
const sleep = ms => new Promise(r => setTimeout(r, ms));
try {
  const page = await browser.newPage(), errs = [];
  page.on('pageerror', e => errs.push(e.message)); page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await page.setViewport({ width: 852, height: 393, deviceScaleFactor: 1, hasTouch: true, isMobile: false });
  await page.goto('file://' + (process.env.PAGE || path.join(ROOT, 'index.html')));
  const ev = js => page.evaluate(js);
  const until = async (js, what, n = 600) => { for (let i = 0; i < n; i++) { if (await ev(js).catch(() => false)) return; await sleep(500); } throw new Error('timed out: ' + what); };
  await until('typeof G !== "undefined" && G.Lib.done && G.Lib.loaded >= G.Lib.total', 'the library');
  await ev(`localStorage.setItem('hsh.lang', JSON.stringify('en')); Object.assign(G.P, ${JSON.stringify(P)}); G.UIStart.setSeed(${+(process.env.SEED || 3)}); G.Game.play(); 1`); await until('!!G.Walk.w && !!G.Walk.hud', 'the world'); await sleep(8000);
  await ev(`(() => { window.requestAnimationFrame = () => 0; const W = G.Walk, w = W.w, water = id => id && w.pm[id] === G.MAT.water;
    window.run = s => { for (let i = 0; i < s * 60; i++) W.update(1 / 60); return 1; };
    window.ytop = (x, z) => { for (let y = 300; y > 0; y--) { const id = w.get(x, y, z); if (id) return [y, id]; } return [0, 0]; };
    // the cells that should be wet: empty, at or below the surface (y <= wl), joined to a water cell through such cells, inside the box
    window.dry = (x0, z0, r, wl) => { const S = 2 * r + 1, H = wl + 1, k = (x, y, z) => ((y * S) + (z - z0 + r)) * S + (x - x0 + r), seen = new Uint8Array(S * S * H), q = [];
      for (let z = z0 - r; z <= z0 + r; z++) for (let x = x0 - r; x <= x0 + r; x++) for (let y = 1; y <= wl; y++) if (water(w.get(x, y, z))) { seen[k(x, y, z)] = 1; q.push(x, y, z); }
      let n = 0; for (let i = 0; i < q.length; i += 3) { const x = q[i], y = q[i + 1], z = q[i + 2];
        for (const [dx, dy, dz] of [[1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1], [0, 1, 0], [0, -1, 0]]) { const X = x + dx, Y = y + dy, Z = z + dz; if (Y < 1 || Y > wl || Math.abs(X - x0) > r || Math.abs(Z - z0) > r) continue; const j = k(X, Y, Z); if (seen[j]) continue; seen[j] = 1; const id = w.get(X, Y, Z);
          if (id === 0 && !w.occAt(X, Y, Z)) { n++; q.push(X, Y, Z); } else if (water(id)) q.push(X, Y, Z); } }
      return n; };
    return 1 })()`);
  const shore = await ev(`(() => { const W = G.Walk, w = W.w, p = W.p, water = id => id && w.pm[id] === G.MAT.water, px = Math.floor(p.x), pz = Math.floor(p.z);
    for (let r = 4; r < 200; r += 2) for (let a = 0; a < 64; a++) {
      const x = px + Math.round(Math.cos(a / 64 * 6.283) * r), z = pz + Math.round(Math.sin(a / 64 * 6.283) * r), t = ytop(x, z); if (!t[1] || water(t[1])) continue;
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const u = ytop(x + dx * 3, z + dz * 3); if (water(u[1]) && t[0] - u[0] >= 0 && t[0] - u[0] <= 2) return [x, t[0], z, u[0]]; }
    }
    return null; })()`);
  if (!shore) throw new Error('no beach');
  const [x, y, z, wl] = shore, R = await ev(`G.BOOM.R(${POW})`), box = R + 12; console.log('beach', shore, 'reach', R);
  await ev(`(() => { const W = G.Walk, w = W.w; W.setMode('boom'); G.Boom.setPow(${POW}); G.Boom.last = 0; G.Build.tap({ x: ${x}, y: ${y}, z: ${z}, nx: 0, ny: 1, nz: 0, id: w.get(${x}, ${y}, ${z}) }); return G.Boom.list.length })()`);
  // the blast; its water is held until the gravity settles (the frames of the flood are measured on their own)
  await ev(`(() => { const F = G.Flood; window._fu = F.update; F.update = () => 0; run(10.4); return 1 })()`);
  await until('!G.Crash.jobs.size && !G.Crash.bat', 'gravity'); await ev('run(3)');
  await until('(G.Walk.update(1 / 60), !G.Crash.jobs.size && !G.Crash.bat)', 'gravity again');
  const res = await ev(`(async () => { const F = G.Flood, W = G.Walk, f = window._fu.bind(F); let sum = 0, worst = 0, t = 0, frames = 0; F.update = dt => { const a = performance.now(); const r = f(dt); const d = performance.now() - a; sum += d; if (d > worst) worst = d; return r; };
    const busy = () => F.busy ? F.busy() : F.n > 0; const t0 = performance.now();
    while (busy() && t < ${MAX}) { W.update(1 / 60); t += 1 / 60; frames++; if (frames % 120 === 0) await new Promise(r => setTimeout(r, 0)); }
    const c = G.Hist.list[G.Hist.at - 1];
    return { game_s: +t.toFixed(2), done: !busy(), flood_ms: +sum.toFixed(1), worst_ms: +worst.toFixed(2), wall_s: +((performance.now() - t0) / 1000).toFixed(1), wet: c && c.wet ? c.wet.length : 0 }; })()`);
  res.dry = await ev(`dry(${x}, ${z}, ${box}, ${wl})`); res.pow = POW; res.R = R;
  console.log(JSON.stringify(res));
  if (errs.length) console.log('errors', errs.slice(0, 5));
} finally { await browser.close(); }
