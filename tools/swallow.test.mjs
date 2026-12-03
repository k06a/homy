// No statement hides at the end of a comment: node tools/swallow.test.mjs
// A remark in brackets grows at the end of a line, the statement that stood after it is still there, and the whole tail is now a
// comment: the code reads right and does nothing. It happened twice: the push of a worker's job to its queue (the page waited for far
// tiles for ever), and the port of a home voyage (77_ship.js, build 457: "… is the basin's job now) A.P = P;", so a tap on such a ship
// threw and nobody could board a cruise round the bay; found on 2026-12-03 while moving the voyages to a worker).
// Every line comment of the game and of the build: none ends with a closing bracket followed by an assignment or a call and a semicolon.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert';
import * as acorn from 'acorn';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
// the tail of a comment that is code: ") name = …;", ") a.b[c] += …;", ") this.f(x);", ") const q = …;" (with closing braces after it)
export const SWALLOWED = /\)\s+(?:(?:const|let|var)\s+)?[A-Za-z_$][\w$.\[\]]*(?:\([^()]*\))?\s*(?:[-+*]?=(?!=)[^;]*)?;\s*}*\s*$/;
export function swallowed(src, opt) {
  const out = [];
  acorn.parse(src, Object.assign({ ecmaVersion: 'latest', locations: true, allowReturnOutsideFunction: true, onComment: (block, text, s, e, loc) => { if (!block && SWALLOWED.test(text)) out.push({ line: loc.line, text: text.trim().slice(-100) }); } }, opt));
  return out;
}
// the check catches what it is for, and leaves a remark alone
assert.equal(swallowed("const Pt = f(a);   // (the swing point, V's ends, is the basin's job now) A.P = P;").length, 1, 'an assignment at the end of a comment');
assert.equal(swallowed('let a = 1;   // (not counted in busy: they wait) this.q.push(m);').length, 1, 'a call at the end of a comment');
assert.equal(swallowed('let a = 1;   // (see there) const k = a + 1; }').length, 1, 'a declaration at the end of a comment');
assert.equal(swallowed('let a = 1;   // the old place (a + 1) is kept; so is b').length, 0, 'a remark with a semicolon');
assert.equal(swallowed('let a = 1;   // (u across, v out to sea)').length, 0, 'a remark in brackets');
const bad = []; let n = 0;
for (const [dir, type] of [['src/game', 'script'], ['build', 'module'], ['build/items', 'module']]) for (const f of fs.readdirSync(path.join(ROOT, dir)).filter(f => /\.m?js$/.test(f)).sort()) {
  n++; try { for (const b of swallowed(fs.readFileSync(path.join(ROOT, dir, f), 'utf8'), { sourceType: type })) bad.push(`${dir}/${f}:${b.line}: …${b.text}`); } catch (e) { bad.push(`${dir}/${f}: does not parse (${e.message})`); }
}
for (const b of bad) console.log('✗ ' + b);
assert.deepStrictEqual(bad, [], bad.length + ' comment(s) end with a statement');
console.log(`ok: no comment of ${n} files ends with a statement`);
