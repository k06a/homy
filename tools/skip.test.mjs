// The list of the tests that wait for a fix (tools/skip.json) stays honest and only gets shorter: node tools/skip.test.mjs
// Every entry names a test that exists, the day it was put there and the reason; a run of everything leaves out these and no others, a
// test asked for by name runs all the same.
import assert from 'node:assert'; import fs from 'node:fs'; import path from 'node:path'; import { spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const HERE = path.dirname(fileURLToPath(import.meta.url)), list = JSON.parse(fs.readFileSync(path.join(HERE, 'skip.json'), 'utf8'));
const MOST = 19;   // how many entries there may be: lower it with every test that comes back
const ids = (...a) => { const r = spawnSync(process.execPath, [path.join(HERE, 'test.mjs'), ...a, '--list', '--json'], { encoding: 'utf8' }); assert.equal(r.status, 0, r.stderr); return JSON.parse(r.stdout).map(j => j.id); };
const names = Object.keys(list), run = ids(), waiting = names.length ? ids('--skipped') : [];
for (const [k, e] of Object.entries(list)) { assert.match(e.since || '', /^\d{4}-\d\d-\d\d$/, `${k}: the day it was put here`); assert.ok((e.why || '').length >= 20, `${k}: the reason in a sentence`); }
if (names.length) assert.deepEqual(ids(...names).sort(), waiting.slice().sort(), 'every entry is a test, and runs when it is asked for by name');
assert.deepEqual(run.filter(i => waiting.includes(i)), [], 'none of them is in a run of everything');
assert.ok(names.length <= MOST, `${names.length} tests wait, ${MOST} may: fix the test, do not add to the list`);
if (names.length < MOST) console.log(`fewer tests wait than may (${names.length} < ${MOST}): lower MOST in tools/skip.test.mjs`);
console.log(`skip: ok (${names.length} entries, ${waiting.length} of ${run.length + waiting.length} jobs wait)`);
