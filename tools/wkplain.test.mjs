// The part of the game the workers get loads as it is written, before any minifier: node tools/wkplain.test.mjs
// The build checks that the worker's part loads without a page, but it checked the minified code only. A minifier folds a constant
// into the places that read it, so a name declared in a file of the page and read while a file of the workers loads (the fade at the
// end of the view, declared beside the shaders of the page and read by the shader text of the far ray) passed that check and threw
// "is not defined" in every build made with MINIFY=0: the profiling builds had no workers at all, and the shipped game worked only by
// what the minifier happened to do. Rule (docs/ARCHITECTURE.md, "The worker's part stands on its own"): what a file of the workers
// reads while it loads is declared in a file of the workers.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { source, ROOT } from './gen/load.mjs';
const { stripWorkerSrc } = await import(pathToFileURL(path.join(ROOT, 'build/worker.mjs')));
let src = await source(); const cut = src.lastIndexOf('\n;globalThis.__W = {'); if (cut < 0) throw new Error('the loader no longer ends with the list of exposed names (tools/gen/load.mjs)');
// (the kernels the build carries and the loader leaves out are read behind typeof: nothing to declare here)
const wk = stripWorkerSrc(src.slice(0, cut) + '\n})();');
// the check itself: the stripper took the page's part away, and a name of the page read at load is caught
if (wk.length > src.length * .8) { console.log('✗ the worker\'s part is as long as the whole game: the marks of the page\'s files are gone'); process.exit(1); }
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'wkplain-'));
const run = (name, code) => { const f = path.join(dir, name); fs.writeFileSync(f, code);
  try { execFileSync(process.execPath, ['-e', 'globalThis.self=globalThis; require(process.argv[1]); process.exit(0)', f], { stdio: ['ignore', 'ignore', 'pipe'], timeout: 120000 }); return ''; }
  catch (e) { const m = /^\w*Error: .*$/m.exec(String(e.stderr || e)); return m ? m[0] : String(e.stderr || e).slice(-300); } };
const self = run('self.js', '(()=>{ const a = `${NOT_OF_THE_WORKER}`; })();');
if (!/NOT_OF_THE_WORKER is not defined/.test(self)) { console.log('✗ the check itself: a name nobody declared was not caught (' + self + ')'); process.exit(1); }
const err = run('wk.js', wk);
fs.rmSync(dir, { recursive: true, force: true });
if (err) { console.log('✗ the worker\'s part does not load as written: ' + err); process.exit(1); }
console.log(`OK the worker's part loads as written, without a page and without a minifier (${(wk.length / 1024).toFixed(0)} KB of ${(src.length / 1024).toFixed(0)} KB)`);
