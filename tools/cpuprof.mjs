// Where the time of a CPU profile goes: the functions by their own time and by the time under them, named with their source files.
//   node --cpu-prof --cpu-prof-dir=tmp/prof tools/genbench.mjs      (any tool that runs the game in Node: the world generator's bench)
//   node tools/cpuprof.mjs tmp/prof/CPU.*.cpuprofile [own 40] [under 60]
// A profile of the vm copy of the game (tools/gen/load.mjs: homy-game.js) gets the file of src/game each function is in. "under": the
// time of a function with everything it calls, counted once per stack however deep it calls itself, so the lines do not add up to 100%:
// it reads as "this much of the run happens inside". The same reading for a .cpuprofile saved from a browser (lines of the bundle).
import fs from 'node:fs';
export function read(file) {
  const P = JSON.parse(fs.readFileSync(file, 'utf8')), N = new Map(P.nodes.map(n => [n.id, n])), par = new Map();
  for (const n of P.nodes) for (const c of n.children || []) par.set(c, n.id);
  const key = n => (n.callFrame.functionName || '(anon)') + '\t' + (n.callFrame.url.split('/').pop() || '') + '\t' + n.callFrame.lineNumber;
  const own = new Map(), under = new Map(); let total = 0, idle = 0;
  for (let i = 0; i < P.samples.length; i++) {
    const ms = P.timeDeltas[i] / 1000, id = P.samples[i], k = key(N.get(id)); total += ms;
    if (/^\((idle|program)\)/.test(k)) { idle += ms; continue; }
    own.set(k, (own.get(k) || 0) + ms);
    const seen = new Set(); for (let x = id; x != null; x = par.get(x)) { const kk = key(N.get(x)); if (!seen.has(kk)) { seen.add(kk); under.set(kk, (under.get(kk) || 0) + ms); } }
  }
  return { own, under, work: total - idle, total };
}
// the file of src/game a line of the vm copy of the game is in
export async function files() {
  const { source } = await import('./gen/load.mjs'), L = (await source()).split('\n'), at = []; let f = '';
  for (let i = 0; i < L.length; i++) { const m = /^\/\/ ---- (\S+) ----/.exec(L[i]); if (m) f = m[1]; at.push(f); }
  return n => at[n] || '';
}
if (process.argv[1] && process.argv[1].endsWith('cpuprof.mjs')) {
  const file = process.argv[2]; if (!file) { console.log('node tools/cpuprof.mjs file.cpuprofile [own 40] [under 60]'); process.exit(1); }
  const R = read(file), of = await files();
  const name = k => { const [fn, url, line] = k.split('\t'); return fn + (url === 'homy-game.js' ? '  ' + of(+line) : url ? '  ' + url + ':' + line : ''); };
  const pr = (m, n) => [...m].filter(([k]) => !/^\(root\)/.test(k)).sort((a, b) => b[1] - a[1]).slice(0, n).forEach(([k, v]) => console.log(String(v.toFixed(0)).padStart(8) + ' ms ' + (v / R.work * 100).toFixed(1).padStart(5) + '%  ' + name(k)));
  console.log(`${R.work.toFixed(0)} ms of work (${R.total.toFixed(0)} ms profiled)\n--- own time`); pr(R.own, +process.argv[3] || 40);
  console.log('--- with what it calls'); pr(R.under, +process.argv[4] || 60);
}
