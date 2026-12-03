// Anton's words are not quoted in the repository (his rule, 2026-12-02): docs, code comments, tests and notes say what he asked for in
// their own words, with the date, never his message in quotation marks, in any language. Quoting him on GitHub needs his consent first.
// node tools/quotes.test.mjs. No browser. Fails when quoted text ("…", «…», “…”) of three words or more follows "Anton" within the same
// sentence or two (a log line or an error message he sent, `… is not an object (evaluating …)`, is not his words and is allowed).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const walk = d => fs.readdirSync(path.join(ROOT, d), { withFileTypes: true }).flatMap(e => e.isDirectory() ? (['gpu', 'node_modules'].includes(e.name) ? [] : walk(path.join(d, e.name))) : [path.join(d, e.name)]);
const files = ['docs', 'src', 'tools', '.github', 'build'].filter(d => fs.existsSync(path.join(ROOT, d))).flatMap(walk)
  .filter(f => /\.(md|js|mjs|yml)$/.test(f)).concat(fs.readdirSync(ROOT).filter(f => /\.md$/.test(f)));
const Q = /"([^"\n]*(?:\n[^"\n]*){0,2})"|«([^»]*)»|“([^”]*)”/g;
const ERR = /evaluating|is not (?:an object|a function|defined)|TypeError|ReferenceError|Error:|ResizeObserver|Cannot (?:read|set) propert|Failed to \w+ the '|^\[\w+\] /;   // what a browser or the game's own log says
const bad = [];
for (const f of files) {
  const s = fs.readFileSync(path.join(ROOT, f), 'utf8');
  for (const m of s.matchAll(/\bAnton\b(?!'s (?:v\d|guest|log))/g)) {
    const seg = s.slice(m.index, m.index + 260);
    Q.lastIndex = 0;
    for (let q; (q = Q.exec(seg));) {
      if (q.index > 160) break;
      const t = q[1] ?? q[2] ?? q[3], before = seg.slice(0, q.index);
      if (/[.;)]\s*$|\btr\($/.test(before.slice(-3)) && !/[:,(]\s*$/.test(before)) continue;   // a quote of something else after the sentence about him
      if (/\btr\(|toast\(/.test(before)) break;   // the game's own strings
      if (ERR.test(t) || t.trim().split(/\s+/).length < 3) continue;
      bad.push(`${f}:${s.slice(0, m.index + q.index).split('\n').length}: ${q[0].replace(/\s+/g, ' ').slice(0, 90)}`);
    }
  }
}
for (const b of bad) console.log('✗ ' + b);
if (bad.length) { console.log(`FAIL: ${bad.length} quotes of Anton. Say what he asked for in your own words (with the date), without quotation marks.`); process.exit(1); }
console.log(`ok: no quotes of Anton in ${files.length} files`);
