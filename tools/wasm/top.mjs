// self time per function of a .cpuprofile:  node tools/wasm/top.mjs file.cpuprofile [n]
import fs from 'node:fs';
const p = JSON.parse(fs.readFileSync(process.argv[2], 'utf8')), N = +(process.argv[3] || 30);
const self = new Map(), byId = new Map(p.nodes.map(n => [n.id, n])); let total = 0;
const dt = p.timeDeltas; for (let i = 0; i < p.samples.length; i++) { const n = byId.get(p.samples[i]), d = dt[i] / 1000; n.self = (n.self || 0) + d; }
// inclusive time
const par = new Map(); for (const n of p.nodes) for (const c of n.children || []) par.set(c, n.id);
const incl = new Map();
for (const n of p.nodes) { if (!n.self) continue; const f = n.callFrame, k = (f.functionName || '(anon)') + ':' + (f.lineNumber + 1); self.set(k, (self.get(k) || 0) + n.self); if (!/^\((idle|program|garbage collector)\)/.test(f.functionName)) total += n.self;
  const seen = new Set(); for (let id = n.id; id != null; id = par.get(id)) { const g = byId.get(id).callFrame, kk = (g.functionName || '(anon)') + ':' + (g.lineNumber + 1); if (seen.has(kk)) continue; seen.add(kk); incl.set(kk, (incl.get(kk) || 0) + n.self); } }
console.log('total JS ms', total.toFixed(0));
console.log('--- self'); for (const [k, v] of [...self].sort((a, b) => b[1] - a[1]).slice(0, N)) console.log(v.toFixed(0).padStart(7), (v / total * 100).toFixed(1).padStart(5) + '%', k);
console.log('--- inclusive'); for (const [k, v] of [...incl].sort((a, b) => b[1] - a[1]).slice(0, N)) console.log(v.toFixed(0).padStart(7), (v / total * 100).toFixed(1).padStart(5) + '%', k);
