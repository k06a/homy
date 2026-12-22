// The brief of a thread (docs/BRIEF.md) stays a brief and stays true: node tools/brief.test.mjs
// (docs/ARCHITECTURE.md "The cost of reading": what every thread reads first is small and points at the rules instead of repeating them)
// 1. it is under 8 KB;
// 2. every section of docs/ARCHITECTURE.md it names in ("…") exists there;
// 3. every file and tool it names exists;
// 4. CLAUDE.md, which every session is given, sends the reader to it.
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { ROOT, rules } from './api.mjs';
const B = fs.readFileSync(path.join(ROOT, 'docs/BRIEF.md'), 'utf8');
assert.ok(Buffer.byteLength(B) < 8192, `docs/BRIEF.md is ${Buffer.byteLength(B)} bytes: a brief is under 8 KB, move the detail to its section`);
const titles = rules().map(s => s.title.replace(/^#+\s*/, '').replace(/^\d+\.\s*/, ''));
// (a rule is named as a section is: by the first words of its bold head)
for (const m of fs.readFileSync(path.join(ROOT, 'docs/ARCHITECTURE.md'), 'utf8').matchAll(/^- \*\*(.+)$/gm)) titles.push(m[1]);
const named = [...B.replace(/\n\s*/g, ' ').matchAll(/\("([^"]+)"(?:, "([^"]+)")*\)/g)].flatMap(m => [...m[0].matchAll(/"([^"]+)"/g)].map(x => x[1]));
assert.ok(named.length >= 5, 'the brief points at sections of the rules');
for (const n of named) assert.ok(titles.some(t => t.startsWith(n)), `docs/BRIEF.md names a section docs/ARCHITECTURE.md does not have: "${n}"`);
const paths = [...new Set([...B.matchAll(/`((?:docs|tools|src|build)\/[\w./-]+\.(?:md|mjs|js|json))`/g)].map(m => m[1]))];
for (const p of paths) assert.ok(fs.existsSync(path.join(ROOT, p)), `docs/BRIEF.md names a file that is not there: ${p}`);
for (const f of ['WORLDGEN', 'VOXTREE', 'PERF', 'SCALE', 'LANDFORMS', 'ESTATES']) assert.ok(fs.existsSync(path.join(ROOT, 'docs', f + '.md')), f);
assert.ok(/docs\/BRIEF\.md/.test(fs.readFileSync(path.join(ROOT, 'CLAUDE.md'), 'utf8')), 'CLAUDE.md sends the reader to docs/BRIEF.md');
console.log(`brief.test ok: ${Buffer.byteLength(B)} bytes, ${named.length} sections and ${paths.length} files named, all there`);
