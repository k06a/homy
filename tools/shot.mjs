// Test run in headless Chrome: node tools/shot.mjs <step>...
// steps: wait:ms (times SLOW, default 1) | until:JS condition | shot:/path.png | lang:id | size:w,h | tap:x,y | drag:x1,y1,x2,y2[,ms] | key:KeyW,ms | url:... | any JS (runs in the page)
import puppeteer from 'puppeteer-core';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const steps = process.argv.slice(2);
const W = +(process.env.W || 1180), H = +(process.env.H || 820), DPR = +(process.env.DPR || 1);
const browser = await puppeteer.launch({
  executablePath: process.env.CHROME || (process.platform === 'darwin' ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' : '/opt/pw-browsers/chromium'), headless: 'new',
  args: ['--ignore-gpu-blocklist', '--enable-webgl', process.platform === 'darwin' ? '--use-angle=metal' : '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', `--window-size=${W},${H}`],
});
const page = await browser.newPage();
await page.setViewport({ width: W, height: H, deviceScaleFactor: DPR, hasTouch: !process.env.MOUSE, isMobile: false });
page.on('console', m => { const t = m.text(); if (!/Automatic fallback to software WebGL|GroupMarkerNotSet|GPU stall/.test(t)) console.log('[' + m.type() + ']', t.slice(0, 2000)); });
page.on('pageerror', e => console.log('[pageerror]', e.stack || e.message));
const sleep = ms => new Promise(r => setTimeout(r, ms));
const SLOW = +(process.env.SLOW || 1); // slower machines (CI) stretch the wait: steps
await page.goto(process.env.URL || 'file://' + path.join(ROOT, 'index.html'));
await sleep(300);
const cdp = await page.createCDPSession();
const touch = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map((p, i) => ({ x: p[0], y: p[1], id: p[2] ?? i })) });
for (const s of steps) {
  let m;
  if ((m = /^wait:(\d+)$/.exec(s))) await sleep(+m[1] * SLOW);
  else if ((m = /^shot:(.+)$/.exec(s))) await page.screenshot({ path: m[1] });
  else if ((m = /^until:(.+)$/.exec(s))) { let ok = false; for (let i = 0; i < 1800 && !ok; i++) { ok = await page.evaluate(m[1]).catch(() => false); if (!ok) await sleep(500); } if (!ok) console.log('[until] gave up:', m[1]); }   // wait for a condition (up to 15 min): loading takes as long as the machine needs
  else if ((m = /^size:(\d+),(\d+)$/.exec(s))) { await page.setViewport({ width: +m[1], height: +m[2], deviceScaleFactor: DPR, hasTouch: !process.env.MOUSE, isMobile: false }); await sleep(400); }   // another screen in the same session (a phone turned on its side)
  else if ((m = /^tap:([\d.]+),([\d.]+)$/.exec(s))) { await touch('touchStart', [[+m[1], +m[2]]]); await sleep(40); await touch('touchEnd', []); await sleep(60); }
  else if ((m = /^drag:([\d.]+),([\d.]+),([\d.]+),([\d.]+)(?:,(\d+))?$/.exec(s))) {
    const [x1, y1, x2, y2] = m.slice(1, 5).map(Number), ms = +(m[5] || 300), n = Math.max(4, Math.round(ms / 16));
    await touch('touchStart', [[x1, y1]]);
    for (let i = 1; i <= n; i++) { await touch('touchMove', [[x1 + (x2 - x1) * i / n, y1 + (y2 - y1) * i / n]]); await sleep(ms / n); }
    await touch('touchEnd', []); await sleep(60);
  }
  else if ((m = /^hold:([\d.]+),([\d.]+),([\d.]+),([\d.]+),(\d+)$/.exec(s))) { // joystick: press at x1,y1, move to x2,y2 and hold for ms
    const [x1, y1, x2, y2, ms] = m.slice(1).map(Number);
    await touch('touchStart', [[x1, y1]]); await sleep(30);
    for (let i = 1; i <= 5; i++) { await touch('touchMove', [[x1 + (x2 - x1) * i / 5, y1 + (y2 - y1) * i / 5]]); await sleep(16); }
    await sleep(ms); await touch('touchEnd', []); await sleep(60);
  }
  else if ((m = /^pinch:([\d.]+),([\d.]+),([\d.]+),([\d.]+),([\d.]+)$/.exec(s))) { // two fingers: from (x1,y1),(x2,y2) spread/pinch by a factor of scale
    const [x1, y1, x2, y2, sc] = m.slice(1).map(Number), cx = (x1 + x2) / 2, cy = (y1 + y2) / 2;
    await touch('touchStart', [[x1, y1, 0]]); await sleep(30); await touch('touchStart', [[x1, y1, 0], [x2, y2, 1]]); await sleep(30);
    for (let i = 1; i <= 10; i++) { const k = 1 + (sc - 1) * i / 10; await touch('touchMove', [[cx + (x1 - cx) * k, cy + (y1 - cy) * k, 0], [cx + (x2 - cx) * k, cy + (y2 - cy) * k, 1]]); await sleep(20); }
    await touch('touchEnd', []); await sleep(60);
  }
  else if ((m = /^duo:([\d.]+),([\d.]+),([\d.]+),([\d.]+),([\d.]+),([\d.]+),(\d+)$/.exec(s))) { // finger 1 holds the joystick (x1,y1 → x1b,y1b), finger 2 taps briefly (x2,y2), all of it lasts ms
    const [x1, y1, xb, yb, x2, y2, ms] = m.slice(1).map(Number);
    await touch('touchStart', [[x1, y1, 0]]); await sleep(30); await touch('touchMove', [[xb, yb, 0]]); await sleep(ms / 2);
    await touch('touchStart', [[xb, yb, 0], [x2, y2, 1]]); await sleep(60); await touch('touchEnd', [[xb, yb, 0]]); await sleep(ms / 2);
    await touch('touchEnd', []); await sleep(60);
  }
  else if ((m = /^lang:([a-z]+)$/.exec(s))) { // a language without the network: the pack is read from i18n/ here (a file:// page cannot fetch it)
    const l = m[1], d = l === 'en' || l === 'ru' ? null : JSON.parse((await import('node:fs')).readFileSync(path.join(ROOT, 'i18n', l + '.json'), 'utf8'));
    await page.evaluate((l, d) => { G.I18N.lang = l; G.I18N.pack = d; G.I18N.apply(); }, l, d); await sleep(300);
  }
  else if ((m = /^key:(\w+),(\d+)$/.exec(s))) { await page.keyboard.down(m[1]); await sleep(+m[2]); await page.keyboard.up(m[1]); }
  else { try { const r = await page.evaluate(s); if (r !== undefined) console.log('=>', typeof r === 'string' ? r : JSON.stringify(r)); } catch (e) { console.log('[eval error]', e.message); } }
}
await browser.close();
