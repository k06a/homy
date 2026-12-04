// A class has one member of a name: node tools/members.test.mjs
// In a class a second method of the same name silently replaces the first, and a field set in the constructor hides a method of its
// name on every object. Both happened while the land class (2700 lines) got a new method: a `look(cam)` took the place of the column
// lookup `look(cx, cz)`, and a `held()` could not be called because the land keeps a set `held`. Nothing fails at load, the game just
// reads the wrong thing. So every class of src/game is read here: no method twice (a getter with its setter is one member), and no
// method whose name the class also assigns as a field (this.name = ...).
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'src', 'game'), bad = []; let classes = 0, members = 0;
for (const f of fs.readdirSync(DIR).filter(f => f.endsWith('.js')).sort()) {
  const lines = fs.readFileSync(path.join(DIR, f), 'utf8').split('\n');
  for (let i = 0; i < lines.length; i++) {
    const m = /^class (\w+)/.exec(lines[i]); if (!m) continue; let j = i + 1; while (j < lines.length && !lines[j].startsWith('}')) j++;
    const seen = new Map(), fields = new Map(); classes++;
    for (let k = i + 1; k < j; k++) {
      const l = lines[k], q = /^  (static |async |get |set |\*)?\s*([A-Za-z_$][\w$]*)\((?:[^()]|\((?:[^()]|\([^()]*\))*\))*\)\s*\{/.exec(l);   // (a declaration: name(args) {)
      if (q && !/^(if|for|while|switch|return|catch)$/.test(q[2])) { const kind = q[1] === 'get ' || q[1] === 'set ' ? q[1] : '', key = (q[1] === 'static ' ? 'static ' : '') + q[2], had = seen.get(key); members++;
        if (had !== undefined && !(kind && had.kind && had.kind !== kind)) bad.push(`${f}:${k + 1} class ${m[1]}: member ${q[2]} is declared twice (first at line ${had.line})`); else seen.set(key, { kind, line: k + 1 }); }
      for (const a of l.matchAll(/\bthis\.([A-Za-z_$][\w$]*)\s*=(?!=)/g)) if (!fields.has(a[1])) fields.set(a[1], k + 1);
    }
    for (const [name, line] of fields) { const s = seen.get(name); if (s && !s.kind) bad.push(`${f}:${line} class ${m[1]}: the field this.${name} hides the method ${name} (line ${s.line})`); }
    i = j;
  }
}
assert.deepEqual(bad, [], 'a class has one member of a name');
console.log(`ok 1 ${classes} classes, ${members} methods: none declared twice, none hidden by a field of its name\n\n1 checks passed`);
