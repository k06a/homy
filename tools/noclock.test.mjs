// No heavy workflow runs by the clock: the whole run of main (tests.yml), the perf history of main (perf.yml) and the critics over
// random worlds (critics.yml) start by hand only, when somebody will read the result. A nightly run of a red main spent nine
// machine-hours a night to repeat a known answer (docs/ARCHITECTURE.md §5). The tests and the critics do not start by a push or a
// pull request either: they run locally before a landing, and a red run after it only sends a mail. node tools/noclock.test.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
let fail = 0; const ok = (c, m) => { console.log((c ? '✓ ' : '✗ ') + m); if (!c) fail++; };
// the triggers of a workflow: the keys two spaces deep under the top-level `on:`
const triggers = src => { const m = /^on:\n((?:[ #].*\n|\n)*)/m.exec(src); return m ? (m[1].match(/^  [\w_]+(?=:)/gm) || []).map(s => s.trim()) : []; };
ok(triggers('on:\n  push:\n    branches: [main]\n  schedule:\n    - cron: x\njobs:\n').join() === 'push,schedule', 'the reader finds a schedule among the triggers');
for (const f of ['tests.yml', 'perf.yml', 'critics.yml']) {
  const t = triggers(fs.readFileSync(path.join(ROOT, '.github/workflows', f), 'utf8'));
  ok(t.length > 0 && !t.includes('schedule') && t.includes('workflow_dispatch'), `${f} starts by hand and has no schedule (${t.join(', ') || 'no triggers read'})`);
}
for (const f of ['tests.yml', 'critics.yml']) {
  const t = triggers(fs.readFileSync(path.join(ROOT, '.github/workflows', f), 'utf8'));
  ok(t.join() === 'workflow_dispatch', `${f} starts by hand alone: no push and no pull request starts it (${t.join(', ')})`);
}
console.log(fail ? `noclock: ${fail} failed` : 'noclock: ok'); process.exit(fail ? 1 : 0);
