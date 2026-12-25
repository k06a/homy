// Is the committed page the build of the sources? node build/same.mjs [git ref, default HEAD]
// Compares index.html and version.json of the ref with the ones in the working tree (just built with the same BUILD_N and BUILD_T).
// The game block is compared unpacked: zlib picks its string matcher by the instructions of the processor, so one node version packs the
// same text into other bytes on another machine (build 740: 2629.4 KB here, 2631.6 KB on a runner), and the bytes said nothing.
import zlib from 'node:zlib'; import crypto from 'node:crypto'; import { execFileSync } from 'node:child_process'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { b91dec } from './pack.mjs';
const BLOB = /(<script id="homy_blob"[^>]*>)([\s\S]*?)(<\/script>)/;
// the page with its game block unpacked
export const open = html => html.replace(BLOB, (_, a, s, z) => a + zlib.inflateRawSync(b91dec(s)).toString('utf8') + z);
// what differs between the committed pair (page, version) and the built one: [] when it is the same build
export function differ(a, b) {
  const bad = [], va = JSON.parse(a.ver), vb = JSON.parse(b.ver), x = open(a.html), y = open(b.html);
  if (x !== y) { let i = 0; while (x[i] === y[i]) i++; bad.push(`index.html differs at ${i} of the unpacked page: …${JSON.stringify(x.slice(Math.max(0, i - 40), i + 60))}… is …${JSON.stringify(y.slice(Math.max(0, i - 40), i + 60))}…`); }
  for (const k of ['n', 't', 'items', 'notes']) if (JSON.stringify(va[k]) !== JSON.stringify(vb[k])) bad.push(`version.json: ${k} differs`);
  if (va.h !== crypto.createHash('sha256').update(a.html).digest('hex') || va.len !== Buffer.byteLength(a.html)) bad.push('version.json is not of this index.html (h, len)');
  return bad;
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const ref = process.argv[2] || 'HEAD', ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  const git = f => execFileSync('git', ['show', ref + ':' + f], { cwd: ROOT, maxBuffer: 1 << 28, encoding: 'utf8' }), now = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
  const bad = differ({ html: git('index.html'), ver: git('version.json') }, { html: now('index.html'), ver: now('version.json') });
  for (const m of bad) console.log('✗ ' + m.slice(0, 600));
  console.log(bad.length ? 'the committed page is not the build of the sources' : 'the committed page is the build of the sources'); process.exit(bad.length ? 1 : 0);
}
