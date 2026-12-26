// The check that the committed page is the build of the sources (build/same.mjs): node tools/bundlesame.test.mjs      (no build, no browser)
// One text packed by two settings of zlib is one build; one changed letter, a note or a hash of another page is not.
import assert from 'node:assert'; import fs from 'node:fs'; import zlib from 'node:zlib'; import crypto from 'node:crypto';
import { b91enc } from '../build/pack.mjs'; import { open, differ } from '../build/same.mjs';
const text = Array.from({ length: 4000 }, (_, i) => `const v${i} = ${i * i % 97}; /* поле ${i % 13} */`).join('\n');
const page = (js, level, css = 'a{}') => `<style>${css}</style><script id="dz-langz">{}</script>\n<script id="homy_blob" type="application/octet-stream">${b91enc(zlib.deflateRawSync(Buffer.from(js), { level }))}</script>`;
const pair = (html, o) => ({ html, ver: JSON.stringify({ n: 1, t: 2, h: crypto.createHash('sha256').update(html).digest('hex'), len: Buffer.byteLength(html), items: 3, notes: [[1, ['a']]], ...o }) });
const a = page(text, 9), b = page(text, 1); assert.notEqual(a, b, 'the two are packed into other bytes'); assert.equal(open(a), open(b));
assert.deepEqual(differ(pair(a), pair(b)), [], 'the same text packed otherwise is the same build');
assert.equal(differ(pair(a), pair(page(text.replace('v77 =', 'v78 ='), 9))).length, 1, 'a changed letter of the game is seen');
assert.equal(differ(pair(a), pair(page(text, 9, 'b{}'))).length, 1, 'a change outside the game block is seen');
assert.equal(differ(pair(a), pair(a, { notes: [] })).length, 1, 'changed notes are seen');
assert.equal(differ(pair(a, { h: 'f' }), pair(a)).length, 1, 'a version.json of another page is seen');
// the committed page has its icon: a picture, not the pointer of Git LFS that stands in a clone without the pictures
const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8'), png = [...html.slice(0, 20000).matchAll(/data:image\/png;base64,([\w+/=]+)/g)].map(m => Buffer.from(m[1], 'base64'));
assert(png.length > 0, 'the page has an icon'); for (const b of png) assert.equal(b.readUInt32BE(0), 0x89504e47, 'the icon of the page is a picture');
// and every job that builds the page has the pictures (perf.yml had none: its build stopped, and each pull request was red)
const dir = new URL('../.github/workflows/', import.meta.url); let jobs = 0;
for (const f of fs.readdirSync(dir)) for (const job of fs.readFileSync(new URL(f, dir), 'utf8').split(/\n(?=  [\w-]+:\n)/)) if (/^[^#\n]*node build\/build\.mjs/m.test(job)) { jobs++; assert(/^\s+lfs: true|git lfs pull/m.test(job), `${f}: the job ${job.slice(0, 20).trim().split(':')[0]} builds the page without the pictures of Git LFS`); }
assert(jobs > 1, `jobs that build the page: ${jobs}`);
console.log('bundlesame: ok');
