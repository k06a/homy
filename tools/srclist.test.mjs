// A test that loads game sources by a list of its own must list what those sources need to load (docs/ARCHITECTURE.md, "Tests").
// The game is one scope: a file may use at load time any name a lower file declares, and nothing says so. A node test that puts a
// handful of files into a vm (['00_util', '08_mats', '10_vox', …]) keeps its own copy of that knowledge, and the copy rots without a
// word: build 485 made 10_vox.js read PADB of 09_core.js on its first lines, and four tests that listed 10_vox without 09_core (hut,
// roomy, villa and the plan tools) threw before their first check, on main, with nobody looking. Behind that first throw three more
// missing names had piled up in one of them.
// This reads every list of game files in tools/ and fails when a listed file needs, on a top-level line that runs at load time, a name
// that none of the listed files declares and the test itself does not stand in for. No browser, under a second.
//   node tools/srclist.test.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), SRC = path.join(ROOT, 'src/game');
const files = fs.readdirSync(SRC).filter(f => f.endsWith('.js')).sort(), stem = f => f.replace(/\.js$/, '');
const strip = s => s.replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/(^|[^:\\])\/\/[^\n]*/g, '$1').replace(/'(?:[^'\\\n]|\\.)*'/g, "''").replace(/"(?:[^"\\\n]|\\.)*"/g, '""').replace(/`(?:[^`\\]|\\.)*`/g, '``');
// the names each file declares at the top level, and the names each file needs while it loads: what stands on a top-level line of the
// form `const A = …;` outside any function body (an arrow or a `function` on the line is code that runs later; an object literal that
// goes on over the next lines holds methods, which run later too)
const decl = {}, owner = {}, need = {};
for (const f of files) {
  const s = strip(fs.readFileSync(path.join(SRC, f), 'utf8')); decl[f] = new Set(); need[f] = new Map();
  for (const m of s.matchAll(/^(?:const|let|var|function\*?|class|async function)\s+([A-Za-z_$][\w$]*)/gm)) { decl[f].add(m[1]); if (!owner[m[1]]) owner[m[1]] = f; }
  for (const m of s.matchAll(/^(?:const|let|var)\s+([^\n]*);[ \t]*$/gm)) {
    const line = m[1]; if (/=>|\bfunction\b|\bclass\b/.test(line)) continue;
    for (const part of line.split(/,\s*(?=[A-Za-z_$][\w$]*\s*=)/)) { const q = /^([A-Za-z_$][\w$]*)\s*=(.*)$/s.exec(part.trim()); if (!q) continue; decl[f].add(q[1]); if (!owner[q[1]]) owner[q[1]] = f; need[f].set(q[1], q[2]); }
  }
}
const names = Object.keys(owner), isName = new Set(names);
const tools = [];
for (const d of ['tools', 'tools/gen']) for (const f of fs.readdirSync(path.join(ROOT, d))) if (f.endsWith('.mjs')) tools.push(path.join(d, f));
// what a file asks of a lower one for every place it is asked about: such a list loads and throws at the first column (build 740 gave
// Terr.crop the fields of 19_field.js, and every tool that builds a town by a list of its own died at it)
const WITH = { '31_terrain.js': ['19_field.js'] };
const bad = []; let lists = 0;
for (const t of tools) {
  if (t === 'tools/srclist.test.mjs') continue;
  const text = fs.readFileSync(path.join(ROOT, t), 'utf8');
  for (const m of text.matchAll(/\[\s*((?:'\d\d_\w+'\s*,\s*){2,}'\d\d_\w+'\s*,?)\s*\]/g)) {
    const list = [...m[1].matchAll(/'(\d\d_\w+)'/g)].map(q => q[1] + '.js').filter(f => files.includes(f)); if (list.length < 3 || list[0] !== '00_util.js') continue;   // (a list that does not begin at the bottom adds files to a loader of its own: tools/gen/load.mjs and the like)
    lists++;
    for (const f of list) for (const g of WITH[f] || []) if (!list.includes(g)) bad.push(`${t}: ${stem(f)} asks ${stem(g)} while it runs: add '${stem(g)}' to the list`);
    const have = new Set(); for (const f of list) for (const n of decl[f]) have.add(n);
    for (const f of list) for (const [name, expr] of need[f]) for (const q of expr.matchAll(/(?<![\w$.])([A-Za-z_$][\w$]*)(?![\w$]|\s*:)/g)) {
      const n = q[1]; if (!isName.has(n) || have.has(n) || owner[n] >= f) continue;   // (a name of a later file is not there yet when this line runs: not a load-time need)
      if (new RegExp('(?<![\\w$.])' + n.replace(/\$/g, '\\$') + '\\s*(?:=(?!=)|:)').test(text)) continue;   // the test stands in for it
      bad.push(`${t}: ${stem(f)} needs ${n} while it loads (const ${name} = …), which ${stem(owner[n])} declares: add '${stem(owner[n])}' to the list or stand in for ${n}`);
    }
  }
}
if (bad.length) { for (const b of [...new Set(bad)]) console.log('✗ ' + b); process.exit(1); }
console.log(`ok: ${lists} lists of game files in tools/ hold what their files need to load`);
