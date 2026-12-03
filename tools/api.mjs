// The map of the code: read a contract or one function, not a file (docs/ARCHITECTURE.md "The cost of reading").
//   node tools/api.mjs                 every file of src/game in one line: size, what it declares
//   node tools/api.mjs Town            where Town is declared, what the head of its file says, its members with their lines and the
//                                      first line of the comment over each, and how many files use it
//   node tools/api.mjs Town.board      the text of that one member with line numbers (several declare it: all of them)
//   node tools/api.mjs --rules [word]  the sections of docs/ARCHITECTURE.md with their lines and sizes (a word: only those that name it),
//                                      so a rule is read by its lines and not with the whole document
//   node tools/api.mjs --cost [n]      the cost of reading over the last n merged pull requests (default 50): the bytes of the files they
//                                      touched against the bytes of the members they touched
// Nothing here is kept in git: the map is made from the sources each time it is asked, so it is never stale (the way of aider's
// repository map: names and signatures ranked by use, within a small budget; https://aider.chat/docs/repomap.html).
// tools/read.test.mjs runs this module over every file, so a file the map cannot read does not land.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), SRC = path.join(ROOT, 'src/game');
export const files = () => fs.readdirSync(SRC).filter(f => f.endsWith('.js')).sort();
const cut = (s, n) => s.length > n ? s.slice(0, n - 1) + '…' : s;

// ---- a file as the map sees it: its head, what it declares at the top and the members of each declaration, all with lines ----
// A declaration is a line that starts at column 0 with const / let / var / class / function; its members are the lines two spaces in
// that open a method, a getter or a named value (the layout every file of the game keeps). The end of a thing is the line before the
// next thing of the same depth closes it: the last line that is not empty and not a comment of the next one.
const TOP = /^(?:export\s+)?(?:async\s+)?(const|let|var|class|function\*?)\s+([A-Za-z_$][\w$]*)/;
const MEM = /^ {2}(?:static\s+)?(?:async\s+)?(?:get\s+|set\s+)?\*?(#?[A-Za-z_$][\w$]*)\s*(\(|:|=)/;
const WORD = new Set(['if', 'for', 'while', 'switch', 'return', 'else', 'do', 'try', 'catch', 'const', 'let', 'var', 'function', 'case', 'default', 'throw', 'new', 'typeof', 'await', 'yield']);

export function scan(text) {
  const L = text.split('\n');
  let h = 0; while (h < L.length && L[h].startsWith('//')) h++;
  const tops = [];
  for (let i = h; i < L.length; i++) {
    const m = TOP.exec(L[i]);
    if (m) tops.push({ kind: m[1], name: m[2], line: i + 1, mem: [] });
  }
  // the comment lines right over line i (1-based) belong to it: the thing before ends over them
  const over = i => { let j = i; while (j > 1 && /^\s*\/\//.test(L[j - 2])) j--; return j; };       // the first line of the comment over line i (i when none)
  const last = i => { let j = i; while (j > 1 && !L[j - 1].trim()) j--; return j; };                // back over empty lines
  for (let t = 0; t < tops.length; t++) {
    const T = tops[t], stop = t + 1 < tops.length ? tops[t + 1].line : L.length + 1;
    T.end = Math.max(T.line, last(over(stop) - 1));
    T.note = over(T.line) < T.line ? L[over(T.line) - 1].replace(/^\/\/\s*/, '') : '';
    for (let i = T.line + 1; i <= T.end; i++) {
      const m = MEM.exec(L[i - 1]);
      if (m && !WORD.has(m[1])) T.mem.push({ name: m[1], line: i, sig: L[i - 1].trim() });
    }
    for (let k = 0; k < T.mem.length; k++) {
      const M = T.mem[k], nx = k + 1 < T.mem.length ? T.mem[k + 1].line : T.end + 1;
      M.end = Math.max(M.line, last(over(nx) - 1));
      // the closing line of the declaration is not the last member's
      if (k === T.mem.length - 1 && M.end === T.end && M.end > M.line && /^[\])}]/.test(L[M.end - 1])) M.end--;
      M.top = over(M.line);
      M.note = over(M.line) < M.line ? L[over(M.line) - 1].trim().replace(/^\/\/\s*/, '') : '';
    }
  }
  return { L, head: L.slice(0, h), tops };
}

const cache = new Map();
export const file = f => { if (!cache.has(f)) cache.set(f, scan(fs.readFileSync(path.join(SRC, f), 'utf8'))); return cache.get(f); };
// every declaration of a name: [{ f, T }]
export const find = name => files().flatMap(f => file(f).tops.filter(T => T.name === name).map(T => ({ f, T })));
// the lines of a thing, numbered
export const text = (f, a, b) => file(f).L.slice(a - 1, b).map((s, i) => `${String(a + i).padStart(5)}  ${s}`).join('\n');
// how many files other than its own name it
export function users(name, own) {
  const re = new RegExp(`(?<![\\w$.])${name.replace(/\$/g, '\\$')}(?![\\w$])`), out = [];
  for (const f of files()) if (f !== own) { const n = file(f).L.reduce((s, l) => s + (re.test(l) ? 1 : 0), 0); if (n) out.push([f, n]); }
  return out.sort((a, b) => b[1] - a[1]);
}

// ---- docs/ARCHITECTURE.md by sections ----
export function rules(word) {
  const L = fs.readFileSync(path.join(ROOT, 'docs/ARCHITECTURE.md'), 'utf8').split('\n'), S = [];
  for (let i = 0; i < L.length; i++) if (/^#{2,3} /.test(L[i])) S.push({ title: L[i], line: i + 1 });
  for (let k = 0; k < S.length; k++) {
    S[k].end = k + 1 < S.length ? S[k + 1].line - 1 : L.length;
    S[k].body = L.slice(S[k].line - 1, S[k].end).join('\n');
  }
  const w = word && word.toLowerCase();
  return S.filter(s => !w || s.body.toLowerCase().includes(w));
}

// ---- the cost of reading, from the history ----
// For each of the last n merges into main that touched src/game: the bytes of the files it changed (what reading whole files costs)
// and the bytes of the members its changed lines fall in (what reading by the map costs). The medians of both.
export function cost(n = 50) {
  const git = (...a) => execFileSync('git', a, { cwd: ROOT, encoding: 'utf8', maxBuffer: 1 << 28 });
  const merges = git('log', '--first-parent', '--merges', '--format=%H', '-n', String(n * 3), 'HEAD', '--', 'src/game').trim().split('\n').filter(Boolean);
  const rows = [];
  for (const m of merges) {
    if (rows.length >= n) break;
    let diff; try { diff = git('diff', '--unified=0', `${m}^1`, m, '--', 'src/game'); } catch { continue; }
    let f = null, whole = 0, part = 0, changed = 0; const seen = new Map();
    for (const l of diff.split('\n')) {
      if (l.startsWith('+++ ')) { f = l.startsWith('+++ b/') ? l.slice(6) : null; continue; }
      if (l.startsWith('+') || l.startsWith('-')) { if (!l.startsWith('---')) changed++; continue; }
      const h = /^@@ -\d+(?:,\d+)? \+(\d+)(?:,(\d+))? @@/.exec(l);
      if (!h || !f) continue;
      if (!seen.has(f)) {
        let t = ''; try { t = git('show', `${m}:${f}`); } catch { }
        const S = scan(t); seen.set(f, { S, got: new Set() }); whole += Buffer.byteLength(t);
      }
      const { S, got } = seen.get(f), a = +h[1], b = a + Math.max(0, (h[2] == null ? 1 : +h[2]) - 1);
      const add = (key, x, y) => { if (!got.has(key)) { got.add(key); part += Buffer.byteLength(S.L.slice(x - 1, y).join('\n')); } };
      for (const T of S.tops) {
        if (T.end < a || T.line > b) continue;
        const ms = T.mem.filter(M => M.end >= a && M.line <= b);
        if (ms.length) for (const M of ms) add(`${T.line}.${M.line}`, M.line, M.end);
        else if (!T.mem.length) add(`${T.line}`, T.line, T.end);
        else add(`${T.line}@${a}`, Math.max(T.line, a - 5), Math.min(T.end, b + 5));   // between members: the lines round the change
      }
    }
    if (seen.size) rows.push({ m: m.slice(0, 8), files: seen.size, changed, whole, part });
  }
  const med = k => { const v = rows.map(r => r[k]).sort((a, b) => a - b); return v.length ? v[v.length >> 1] : 0; };
  return { n: rows.length, files: med('files'), changed: med('changed'), whole: med('whole'), part: med('part'), rows };
}

// ---- the command line ----
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [a, b] = process.argv.slice(2), kb = n => (n / 1024).toFixed(n < 10240 ? 1 : 0) + ' KB';
  if (!a) {
    for (const f of files()) console.log(`${f.padEnd(22)} ${kb(fs.statSync(path.join(SRC, f)).size).padStart(7)}  ${cut(file(f).tops.filter(T => /^[A-Z]/.test(T.name)).map(T => T.name).join(' '), 150)}`);
  } else if (a === '--rules') {
    for (const s of rules(b)) console.log(`${String(s.line).padStart(5)}-${String(s.end).padEnd(5)} ${kb(Buffer.byteLength(s.body)).padStart(7)}  ${s.title}`);
  } else if (a === '--cost') {
    const c = cost(+b || 50);
    console.log(`${c.n} merged pull requests that touched src/game. Medians: ${c.files} files, ${c.changed} changed lines, whole files ${kb(c.whole)}, the members touched ${kb(c.part)} (${(c.whole / Math.max(1, c.part)).toFixed(1)} times less)`);
  } else {
    const [name, mem] = a.split('.'), hits = find(name);
    if (!hits.length) { console.log(`nothing at the top of a file of src/game is called ${name}`); process.exit(1); }
    for (const { f, T } of hits) {
      if (mem) {
        const ms = T.mem.filter(M => M.name === mem);
        if (!ms.length) console.log(`${f}: ${name} has no member ${mem} (it has: ${cut(T.mem.map(M => M.name).join(' '), 300)})`);
        for (const M of ms) console.log(`src/game/${f}:${M.line}-${M.end}\n${text(f, M.top, M.end)}`);
        continue;
      }
      const F = file(f), u = users(name, f);
      console.log(`src/game/${f}:${T.line}-${T.end}  ${T.kind} ${name}  (${kb(Buffer.byteLength(F.L.slice(T.line - 1, T.end).join('\n')))} of ${kb(Buffer.byteLength(F.L.join('\n')))})`);
      for (const l of F.head.slice(0, 6)) console.log(cut(l, 240));
      if (F.head.length > 6) console.log(`// … ${F.head.length - 6} more lines of the head`);
      if (T.note) console.log(`// ${cut(T.note, 240)}`);
      if (!T.mem.length) console.log(text(f, T.line, Math.min(T.end, T.line + 30)));
      for (const M of T.mem) console.log(`${String(M.line).padStart(5)}-${String(M.end).padEnd(5)} ${cut(M.sig, 110)}${M.note ? `   // ${cut(M.note, 120)}` : ''}`);
      console.log(`used by ${u.length} other files${u.length ? ': ' + cut(u.slice(0, 12).map(([g, n]) => `${g.replace(/\.js$/, '')} ${n}`).join(', '), 300) : ''}`);
    }
  }
}
