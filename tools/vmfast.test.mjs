// Every script the tools give to a Node vm binds the builtins first (tools/vmfast.mjs): without it the game code runs 10–25 times slower
// in the tests than in a browser, and profiles taken there are wrong. node tools/vmfast.test.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const DIR = path.dirname(fileURLToPath(import.meta.url)), bad = [];
const walk = d => { for (const f of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, f.name); if (f.isDirectory()) { if (f.name !== 'node_modules') walk(p); } else if (f.name.endsWith('.mjs') && f.name !== 'vmfast.test.mjs') { const s = fs.readFileSync(p, 'utf8'), n = (s.match(/vm\.runInContext\(/g) || []).length, k = (s.match(/vm\.runInContext\((VM_FAST \+|src,)/g) || []).length; if (n > k || (n && !s.includes('VM_FAST'))) bad.push(path.relative(DIR, p)); } } };
walk(DIR);
if (bad.length) { console.log('✗ scripts run in a vm without VM_FAST: ' + bad.join(', ')); process.exit(1); }
console.log('✓ every vm script binds the builtins');
