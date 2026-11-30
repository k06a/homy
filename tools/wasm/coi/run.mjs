import http from 'node:http'; import fs from 'node:fs'; import puppeteer from 'puppeteer-core';
const srv = http.createServer((q, r) => { const f = q.url === '/sw.js' ? 'sw.js' : 'index.html'; r.writeHead(200, { 'content-type': f.endsWith('js') ? 'text/javascript' : 'text/html' }); r.end(fs.readFileSync(new URL(f, import.meta.url))); }).listen(8765);
const b = await puppeteer.launch({ executablePath: '/opt/pw-browsers/chromium', headless: 'new', args: ['--no-sandbox'] }); const p = await b.newPage();
await p.goto('http://localhost:8765/'); for (let i = 0; i < 40; i++) { const r = await p.evaluate('window.RES').catch(() => null); if (r) { console.log(JSON.stringify(r)); break; } await new Promise(r => setTimeout(r, 250)); }
await b.close(); srv.close();
