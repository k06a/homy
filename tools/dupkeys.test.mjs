// No object literal of the game names a member twice: node tools/dupkeys.test.mjs
// JavaScript keeps the last one without a word, so a new helper that happens to share a name with an old one silently replaces it
// (2026-12-02, repair crews: Fix.make for the truck's bodies replaced the maker of sites, Fix.pack for a copy of the work list replaced
// the save's pack, and each broke the builders far from where the new code was).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert';
import * as acorn from 'acorn';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), DIR = path.join(ROOT, 'src/game');
const bad = [];
for (const f of fs.readdirSync(DIR).filter(f => f.endsWith('.js')).sort()) {
  const src = fs.readFileSync(path.join(DIR, f), 'utf8'); let ast;
  try { ast = acorn.parse(src, { ecmaVersion: 'latest', sourceType: 'script', locations: true, allowReturnOutsideFunction: true }); } catch (e) { bad.push(`${f}: does not parse (${e.message})`); continue; }
  const visit = n => { if (!n || typeof n.type !== 'string') return; if (n.type === 'ObjectExpression') objs(n); for (const k in n) { const v = n[k]; if (Array.isArray(v)) v.forEach(visit); else if (v && typeof v === 'object' && typeof v.type === 'string') visit(v); } };
  const objs = o => {
    const seen = new Map();
    for (const p of o.properties) {
      if (p.type !== 'Property' || p.computed) continue;
      const k = p.key.type === 'Identifier' ? p.key.name : String(p.key.value), kind = p.kind === 'init' ? 'v' : p.kind;   // (a getter and a setter of one name are a pair)
      const was = seen.get(k);
      if (was && (was.kind === 'v' || kind === 'v' || was.kind === kind)) bad.push(`${f}:${p.loc.start.line}: "${k}" again (first at line ${was.line})`);
      seen.set(k, { kind, line: p.loc.start.line });
    }
  };
  visit(ast);
}
for (const b of bad) console.log('✗ ' + b);
assert.deepStrictEqual(bad, [], bad.length + ' member(s) named twice in one object');
console.log('ok: no object literal in src/game names a member twice');
