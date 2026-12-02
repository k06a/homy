// Screenshots of the pages tools/grow.mjs writes: one sheet per terrain (all epochs side by side).
//   node tools/grow.sheet.mjs <dir> [terrain...]
import { createRequire } from 'node:module';
import path from 'node:path';
import fs from 'node:fs';
const { chromium } = createRequire(import.meta.url)('playwright');
const dir = path.resolve(process.argv[2] || 'tmp/grow');
const names = process.argv.length > 3 ? process.argv.slice(3) : fs.readdirSync(dir).filter(f => f.endsWith('.html') && f !== 'index.html').map(f => f.slice(0, -5));
const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 2620, height: 1200 }, deviceScaleFactor: 1 });
for (const n of names) { await p.goto('file://' + dir + '/' + n + '.html'); await p.waitForLoadState('networkidle'); await p.screenshot({ path: path.join(dir, 'sheet-' + n + '.png'), fullPage: true }); }
await b.close();
