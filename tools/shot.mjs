// Test run in headless Chrome: node tools/shot.mjs <step>...
// steps: wait:ms (times SLOW, default 1) | until:JS condition | shot:/path.png | audio:/path.mp3=JS giving an AudioBuffer | lang:id | size:w,h | tap:x,y | drag:x1,y1,x2,y2[,ms] | key:KeyW,ms | click:x,y[,right] | mmove:dx,dy | wheel:dy | url:... | any JS (runs in the page)
import './chrome.mjs';   // Chrome as shipped in cloud containers (see there)
import puppeteer from 'puppeteer-core';
import path from 'node:path';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const steps = process.argv.slice(2);
const W = +(process.env.W || 1180), H = +(process.env.H || 820), DPR = +(process.env.DPR || 1);
const browser = await puppeteer.launch({
  executablePath: process.env.CHROME || (process.platform === 'darwin' ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' : '/opt/pw-browsers/chromium'), headless: 'new', protocolTimeout: 0,
  args: ['--ignore-gpu-blocklist', '--enable-webgl', process.platform === 'darwin' ? '--use-angle=metal' : '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--enable-unsafe-webgpu', '--no-sandbox', ...(process.env.GPU && process.platform !== 'darwin' ? ['--enable-features=Vulkan', '--use-vulkan=swiftshader', '--use-webgpu-adapter=swiftshader'] : []),   // (GPU=1: WebGPU without a graphics card, as in tools/wgpu.test.mjs)
    `--window-size=${W},${H}`],
});
const page = await browser.newPage();
await page.setViewport({ width: W, height: H, deviceScaleFactor: DPR, hasTouch: !process.env.MOUSE, isMobile: false });
// another device: its user agent (UA) and what stands before the page's own scripts (PRE, JS: what the last visits left in the store, what the browser tells of itself)
if (process.env.UA) await page.setUserAgent(process.env.UA);
if (process.env.PRE) await page.evaluateOnNewDocument(process.env.PRE);
page.on('console', m => { const t = m.text(); if (!/Automatic fallback to software WebGL|GroupMarkerNotSet|GPU stall/.test(t)) console.log('[' + m.type() + ']', t.slice(0, 2000)); });
page.on('pageerror', e => console.log('[pageerror]', e.stack || e.message));
const sleep = ms => new Promise(r => setTimeout(r, ms));
const SLOW = +(process.env.SLOW || 1); // slower machines (CI) stretch the wait: steps
await page.goto(process.env.URL || 'file://' + path.join(ROOT, 'index.html'));
await sleep(300);
const cdp = await page.createCDPSession();
let mouse = [0, 0];
const touch = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map((p, i) => ({ x: p[0], y: p[1], id: p[2] ?? i })) });
for (const s of steps) {
  let m;
  if ((m = /^wait:(\d+)$/.exec(s))) await sleep(+m[1] * SLOW);
  else if ((m = /^shot:(.+)$/.exec(s))) await page.screenshot({ path: m[1] });
  else if ((m = /^node:([^=]+)=(.+)$/.exec(s))) {   // a picture made without the page (a plan drawn by a tool of tools/shots/): node <script> <file>
    try { execFileSync('node', [path.join(ROOT, m[1]), m[2]], { cwd: ROOT, stdio: 'inherit' }); } catch (e) { console.log('[node error]', m[1], e.message); }
  }
  else if ((m = /^audio:([^=]+)=(.+)$/.exec(s))) {   // sound rendered in the page (a promise of an AudioBuffer) → a 16-bit WAV, turned into the format of the file name by ffmpeg
    const b64 = await page.evaluate(async js => {
      const b = await (0, eval)(js), n = b.length, C = b.numberOfChannels, d = new DataView(new ArrayBuffer(44 + n * C * 2)), ch = [...Array(C)].map((_, i) => b.getChannelData(i));
      const str = (o, t) => [...t].forEach((c, i) => d.setUint8(o + i, c.charCodeAt(0)));
      str(0, 'RIFF'); d.setUint32(4, 36 + n * C * 2, true); str(8, 'WAVEfmt '); d.setUint32(16, 16, true); d.setUint16(20, 1, true); d.setUint16(22, C, true);
      d.setUint32(24, b.sampleRate, true); d.setUint32(28, b.sampleRate * C * 2, true); d.setUint16(32, C * 2, true); d.setUint16(34, 16, true); str(36, 'data'); d.setUint32(40, n * C * 2, true);
      let peak = 0, sq = 0;
      for (let i = 0; i < n; i++) for (let c = 0; c < C; c++) { const v = ch[c][i]; peak = Math.max(peak, Math.abs(v)); sq += v * v; d.setInt16(44 + (i * C + c) * 2, Math.max(-1, Math.min(1, v)) * 32767, true); }
      console.log('audio: ' + (n / b.sampleRate).toFixed(1) + ' s, peak ' + peak.toFixed(3) + ', rms ' + Math.sqrt(sq / n / C).toFixed(4));
      const u = new Uint8Array(d.buffer); let t = ''; for (let i = 0; i < u.length; i += 32768) t += String.fromCharCode.apply(null, u.subarray(i, i + 32768)); return btoa(t);
    }, m[2]).catch(e => console.log('[audio error]', e.message));
    if (b64) {
      const wav = /\.wav$/.test(m[1]) ? m[1] : m[1] + '.wav'; fs.writeFileSync(wav, Buffer.from(b64, 'base64'));
      if (wav !== m[1]) { execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', wav, '-b:a', '128k', m[1]]); fs.unlinkSync(wav); }
    }
  }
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
  else if ((m = /^lang:([a-z]+)$/.exec(s))) { // a language: its pack is unpacked from the bundle, as in the game (the choice is not saved)
    await page.evaluate(l => G.I18N.set(l, true), m[1]); await sleep(300);
  }
  else if ((m = /^click:([\d.]+),([\d.]+)(?:,(left|right|middle))?$/.exec(s))) { mouse = [+m[1], +m[2]]; await page.mouse.click(mouse[0], mouse[1], { button: m[3] || 'left', delay: 40 }); await sleep(120); }   // a real mouse (pointer lock, buttons)
  else if ((m = /^mmove:(-?[\d.]+),(-?[\d.]+)$/.exec(s))) { const n = 8, x = mouse[0], y = mouse[1]; for (let i = 1; i <= n; i++) { mouse = [x + m[1] * i / n, y + m[2] * i / n]; await page.mouse.move(mouse[0], mouse[1]); await sleep(16); } }   // moves the mouse by dx,dy
  else if ((m = /^wheel:(-?[\d.]+)$/.exec(s))) { await page.mouse.wheel({ deltaY: +m[1] }); await sleep(200); }
  else if ((m = /^key:(\w+),(\d+)$/.exec(s))) { await page.keyboard.down(m[1]); await sleep(+m[2]); await page.keyboard.up(m[1]); }
  else { try { const r = await page.evaluate(s); if (r !== undefined) console.log('=>', typeof r === 'string' ? r : JSON.stringify(r)); } catch (e) { console.log('[eval error]', e.message, process.env.STACK ? e.stack : ''); } }
}
await browser.close();
