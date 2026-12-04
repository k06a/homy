// A CPU profile read from the bottom up: each function by its own time, with the callers that time came through.
//   node tools/profup.mjs file.cpuprofile [top 25] [callers 3]       node tools/profup.mjs file.heap.json [top 25]  (allocations)
// The first lines: the length, the idle share, and the share of the garbage collector and of the engine's own work in the busy time.
import fs from 'node:fs';
const file = process.argv[2], TOP = +(process.argv[3] || 25), CAL = +(process.argv[4] || 3);
const P = JSON.parse(fs.readFileSync(file, 'utf8'));
const nm = cf => `${cf.functionName || '(anon)'}:${cf.lineNumber + 1}`;
if (P.head) {   // sampled allocations: bytes by the function that allocated, and by the nearest named game function above it
  const own = new Map(), chain = new Map(); let all = 0;
  const walk = (n, path) => { const k = nm(n.callFrame), b = (n.selfSize || 0); const p2 = path.concat(k);
    if (b) { all += b; own.set(k, (own.get(k) || 0) + b); const c = p2.slice(-4).join(' < '.length ? ' > ' : ''); chain.set(c, (chain.get(c) || 0) + b); }
    for (const c of n.children || []) walk(c, p2); };
  walk(P.head, []);
  console.log(`${file}: ${(all / 1048576).toFixed(1)} MB allocated (sampled)`);
  for (const [k, v] of [...own].sort((a, b) => b[1] - a[1]).slice(0, TOP)) console.log(`${(v / 1048576).toFixed(2).padStart(8)} MB ${(v / all * 100).toFixed(1).padStart(5)}%  ${k}`);
  console.log('by stack (last 4 frames):');
  for (const [k, v] of [...chain].sort((a, b) => b[1] - a[1]).slice(0, TOP)) console.log(`${(v / 1048576).toFixed(2).padStart(8)} MB  ${k}`);
} else {
  const N = new Map(P.nodes.map(n => [n.id, n])), par = new Map(); for (const n of P.nodes) for (const c of n.children || []) par.set(c, n.id);
  const own = new Map(), cal = new Map(), dt = P.timeDeltas; let total = 0, idle = 0, gc = 0, prog = 0;
  for (let i = 0; i < P.samples.length; i++) { const n = N.get(P.samples[i]), t = (dt[i + 1] ?? 0) / 1000, f = n.callFrame.functionName; total += t;
    if (f === '(idle)') { idle += t; continue; } if (f === '(garbage collector)') gc += t; if (f === '(program)') prog += t;
    const k = nm(n.callFrame); own.set(k, (own.get(k) || 0) + t);
    let c = [], p = par.get(n.id); while (p != null && c.length < CAL) { const q = N.get(p); if (q.callFrame.functionName !== '(root)') c.push(nm(q.callFrame)); p = par.get(p); }
    let m = cal.get(k); if (!m) cal.set(k, m = new Map()); const ck = c.join(' < '); m.set(ck, (m.get(ck) || 0) + t); }
  const busy = total - idle;
  console.log(`${file}: ${(total / 1000).toFixed(1)} s, busy ${(busy / 1000).toFixed(2)} s (${(busy / total * 100).toFixed(0)}%), GC ${gc.toFixed(0)} ms = ${(gc / busy * 100).toFixed(1)}% of busy, (program) ${(prog / busy * 100).toFixed(1)}%`);
  for (const [k, v] of [...own].sort((a, b) => b[1] - a[1]).slice(0, TOP)) { console.log(`${v.toFixed(0).padStart(7)} ms ${(v / busy * 100).toFixed(1).padStart(5)}%  ${k}`);
    for (const [c, t] of [...cal.get(k)].sort((a, b) => b[1] - a[1]).slice(0, 2)) if (c && t > v * .15) console.log(`${' '.repeat(18)}${(t / v * 100).toFixed(0).padStart(3)}% < ${c}`); }
}
