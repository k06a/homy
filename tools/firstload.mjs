// First visit over a slow link: the page is served gzipped at RATE KB/s (default 250, about 2 Mbit/s) with the language
// set to Ukrainian; prints when the game script ran, when the language packs arrived and the page finished parsing (ms).
//   node tools/firstload.mjs index.html [other.html …]
import './chrome.mjs';   // Chrome as shipped in cloud containers (see there)
import http from 'node:http'; import zlib from 'node:zlib'; import fs from 'node:fs'; import puppeteer from 'puppeteer-core';
const RATE = +(process.env.RATE || 250) * 1024;
const run = async file => {
  const body = zlib.gzipSync(fs.readFileSync(file), { level: 9 });
  const srv = http.createServer((q, r) => {
    if (q.url !== '/') { r.writeHead(404); return r.end(); }
    r.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'content-encoding': 'gzip', 'cache-control': 'no-store' });
    let o = 0; const tick = () => { const n = Math.round(RATE / 20); r.write(body.subarray(o, o + n)); o += n; if (o < body.length) setTimeout(tick, 50); else r.end(); }; tick();
  }).listen(0);
  const b = await puppeteer.launch({ executablePath: '/opt/pw-browsers/chromium', headless: 'new', args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage();
  await p.evaluateOnNewDocument(() => {
    localStorage.setItem('hsh.lang', JSON.stringify('uk'));
    for (const k of ['G', 'HOMY_LANGZ']) Object.defineProperty(window, k, { configurable: true, set(v) { window['__t' + k] = performance.now(); Object.defineProperty(window, k, { value: v, writable: true, configurable: true }); } });
    document.addEventListener('DOMContentLoaded', () => { window.__tDCL = performance.now(); });
  });
  await p.goto(`http://127.0.0.1:${srv.address().port}/`, { waitUntil: 'load', timeout: 0 });
  await new Promise(r => setTimeout(r, 4000));
  const t = await p.evaluate(() => ({ game: Math.round(window.__tG), langz: Math.round(window.__tHOMY_LANGZ || NaN), dcl: Math.round(window.__tDCL), lang: G.I18N.lang, pack: !!G.I18N.pack }));
  console.log(file.split('/').pop(), (body.length / 1024).toFixed(0), 'KB gzip at', RATE / 1024, 'KB/s:', JSON.stringify(t));
  await b.close(); srv.close();
};
for (const f of process.argv.slice(2)) await run(f);
