// The Rust mesher against the JS one inside the real game: every chunk meshed while flying is built by both and compared byte by byte.
// node tools/wasm/verify.mjs <html> seed...     env: BIOMES=1 also changes the surroundings per seed
import '../chrome.mjs';   // Chrome as shipped in cloud containers (see there)
import puppeteer from 'puppeteer-core';
const html = process.argv[2], seeds = process.argv.slice(3).map(Number);
const browser = await puppeteer.launch({ executablePath: process.env.CHROME || '/opt/pw-browsers/chromium', headless: 'new', protocolTimeout: 0,
  args: ['--ignore-gpu-blocklist', '--enable-webgl', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--window-size=600,400'] });
const sleep = ms => new Promise(r => setTimeout(r, ms));
const SITES = ['town', 'forest', 'sea', 'cliff', 'river', 'lake'], BIO = ['meadow', 'snow', 'desert', 'tropic', 'autumn', 'sakura'];
let bad = 0, total = 0;
for (const [i, seed] of seeds.entries()) {
  const page = await browser.newPage(); await page.setViewport({ width: 600, height: 400 });
  page.on('pageerror', e => console.log('[pageerror]', e.message));
  await page.evaluateOnNewDocument(() => { localStorage.setItem('hsh.nowork', '1'); localStorage.setItem('hsh.core', '1'); });
  await page.goto('file://' + html); await sleep(3000);
  const until = async js => { for (let k = 0; k < 1200; k++) { if (await page.evaluate(js).catch(() => false)) return; await sleep(250); } throw new Error('gave up: ' + js); };
  await until('!!(G.UIStart && G.UIStart.demo)');
  await page.evaluate((s, site, biome) => { G.P.site = site; G.P.biome = biome; G.UIStart.setSeed(s); }, seed, SITES[i % SITES.length], BIO[i % BIO.length]);
  await sleep(3000); await until('G.Lib.done && G.Lib.loaded >= G.Lib.total');
  await page.evaluate(() => { if (!G.Core.x) throw new Error('no core'); G.Core.on = true; G.Core.verify = true; G.Game.play(); }); await until('!!G.Walk.w');
  const r = await page.evaluate(() => { const W = G.Walk, w = W.w, p = W.p; G.Quality.lock = 1; p.fly = true; p.y += 40; const a = Math.random() * 6.283, dx = Math.cos(a) * 2, dz = Math.sin(a) * 2;
    for (let i = 0; i < 400; i++) { p.x += dx; p.z += dz; for (let k = 0; k < 6 && !w.update(p.x, p.y, p.z, 30, dx, dz); k++); } return { n: G.Core.n, bad: G.Core.bad, on: G.Core.on }; });
  console.log('seed', seed, SITES[i % SITES.length], BIO[i % BIO.length], JSON.stringify(r)); bad += r.bad; total += r.n; await page.close();
}
console.log(bad ? `MISMATCH: ${bad} of ${total} chunks differ` : `OK: ${total} chunks, all bytes equal`);
await browser.close(); process.exit(bad ? 1 : 0);
