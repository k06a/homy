// The biggest single things of a V8 heap snapshot (buffers outside the heap are nodes with their bytes) and who holds each:
// the shortest chain of strong references from the roots.   node tools/heapbig.mjs a.heapsnapshot [count=30] [minKB=256]
// Also the sum by kind of node. Use with tools/heapdom.mjs: that one names what a module retains alone, this one names what is shared.
import fs from 'node:fs';
export function biggest(s, count = 30, minKB = 256, depth = 4) {
  const m = s.snapshot.meta, NF = m.node_fields.length, EF = m.edge_fields.length, N = s.nodes.length / NF;
  const nT = m.node_fields.indexOf('type'), nN = m.node_fields.indexOf('name'), nS = m.node_fields.indexOf('self_size'), nE = m.node_fields.indexOf('edge_count');
  const eT = m.edge_fields.indexOf('type'), eN = m.edge_fields.indexOf('name_or_index'), eTo = m.edge_fields.indexOf('to_node'), nt = m.node_types[0], etn = m.edge_types[0];
  const first = new Uint32Array(N + 1); for (let i = 0, e = 0; i < N; i++) { first[i] = e; e += s.nodes[i * NF + nE]; } first[N] = s.edges.length / EF;
  const par = new Int32Array(N).fill(-1), pe = new Int32Array(N).fill(-1), q = new Uint32Array(N); let h = 0, t = 0; q[t++] = 0; par[0] = 0;
  while (h < t) { const v = q[h++]; for (let e = first[v]; e < first[v + 1]; e++) { const ty = etn[s.edges[e * EF + eT]]; if (ty === 'weak' || ty === 'shortcut') continue; const w = s.edges[e * EF + eTo] / NF; if (par[w] < 0) { par[w] = v; pe[w] = e; q[t++] = w; } } }
  const name = v => s.strings[s.nodes[v * NF + nN]], size = v => s.nodes[v * NF + nS];
  const en = e => { const ty = etn[s.edges[e * EF + eT]], x = s.edges[e * EF + eN]; return ty === 'element' || ty === 'hidden' ? '[' + x + ']' : s.strings[x]; };
  const chain = v => { const p = []; for (let u = v, k = 0; u !== 0 && par[u] >= 0 && k < 40; u = par[u], k++) p.push(en(pe[u])); return p.reverse().filter(x => !/^\[\d+\]$/.test(x) || true).slice(-9).join('.'); };
  const kinds = new Map(); let total = 0;
  for (let v = 0; v < N; v++) { const k = nt[s.nodes[v * NF + nT]] + (/ArrayBufferData|WasmMemory|backing/i.test(name(v)) ? ' ' + name(v) : ''); kinds.set(k, (kinds.get(k) || 0) + size(v)); total += size(v); }
  const idx = [...Array(N).keys()].filter(v => size(v) >= minKB * 1024).sort((a, b) => size(b) - size(a)).slice(0, count);
  // all the buffers by who holds them: the chain from the game's own scope (G in a page, the script's scope in a worker), numbers of
  // elements and keys of maps left out, cut to a few steps
  const groups = new Map(), full0 = v => { const p = []; for (let u = v, k = 0; u !== 0 && par[u] >= 0 && k < 60; u = par[u], k++) p.push(en(pe[u])); return p.reverse(); };
  const memo = new Map(), full = v => { const st = []; let u = v; while (u !== 0 && par[u] >= 0 && !memo.has(u)) { st.push(u); u = par[u]; } let p = u === 0 || par[u] < 0 ? [] : memo.get(u); while (st.length) { const w = st.pop(); p = p.length < 14 ? p.concat(en(pe[w])) : p; memo.set(w, p); } return p; };
  for (let v = 0; v < N; v++) { if (process.env.ALL ? size(v) < 1 : (!/ArrayBufferData/.test(name(v)) || size(v) < 1024)) continue; let p = full(v); const g = p.lastIndexOf('G'), c = p.lastIndexOf('previous'); p = p.slice(Math.max(g, c) + 1).filter(x => !/^(\[\d+\]|\d+|table|buffer|backing_store|context|elements)$/.test(x)).slice(0, depth); const k = p.join('.') || '(roots)', o = groups.get(k) || [0, 0]; o[0] += size(v); o[1]++; groups.set(k, o); }
  return { groups: [...groups].sort((a, b) => b[1][0] - a[1][0]), total, kinds: [...kinds].sort((a, b) => b[1] - a[1]), big: idx.map(v => ({ kb: Math.round(size(v) / 1024), name: name(v).slice(0, 40), path: chain(v) })) };
}
if (import.meta.url === 'file://' + process.argv[1]) {
  const [f, c = 30, k = 256] = process.argv.slice(2), r = biggest(JSON.parse(fs.readFileSync(f, 'utf8')), +c, +k, +(process.env.DEPTH || 4));
  console.log('total', (r.total / 1048576).toFixed(1), 'MB;', r.kinds.slice(0, 8).map(([k, v]) => k + ' ' + (v / 1048576).toFixed(1)).join(', '));
  console.log('buffers by holder:'); for (const [k, [n, c]] of r.groups.slice(0, +(process.env.GROUPS || 40))) console.log(String(Math.round(n / 1024)).padStart(8), 'KB', String(c).padStart(6), k);
  console.log('the biggest single things:');
  for (const b of r.big) console.log(String(b.kb).padStart(8), 'KB', b.name.padEnd(28), b.path);
}
