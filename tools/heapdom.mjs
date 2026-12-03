// Who holds the JS heap: retained sizes from a V8 heap snapshot (dominator tree), named by the paths from window.G.
//   import { retained } from './heapdom.mjs'; retained(snapshotJson, depth) → Map(path → { self, ret, n })
//   node tools/heapdom.mjs a.heapsnapshot [b.heapsnapshot]   prints the biggest holders (and with two files what grew between them)
// The retained size of an object is what the garbage collector would free if only that object went away: everything that is
// reachable only through it. Weak edges do not hold anything. Algorithm: Cooper, Harvey, Kennedy, "A Simple, Fast Dominance Algorithm".
import fs from 'node:fs';

export function retained(s, depth = 3) {
  const m = s.snapshot.meta, NF = m.node_fields.length, EF = m.edge_fields.length, N = s.nodes.length / NF;
  const nT = m.node_fields.indexOf('type'), nN = m.node_fields.indexOf('name'), nS = m.node_fields.indexOf('self_size'), nE = m.node_fields.indexOf('edge_count');
  const eT = m.edge_fields.indexOf('type'), eN = m.edge_fields.indexOf('name_or_index'), eTo = m.edge_fields.indexOf('to_node');
  const ntypes = m.node_types[0], etypes = m.edge_types[0], WEAK = etypes.indexOf('weak'), SHORT = etypes.indexOf('shortcut'), ELEM = etypes.indexOf('element'), HID = etypes.indexOf('hidden');
  const first = new Uint32Array(N + 1); for (let i = 0, e = 0; i < N; i++) { first[i] = e; e += s.nodes[i * NF + nE]; } first[N] = s.edges.length / EF;
  const to = i => s.edges[i * EF + eTo] / NF, et = i => s.edges[i * EF + eT];
  // postorder from the root (node 0) over strong edges
  const po = new Int32Array(N).fill(-1), order = new Uint32Array(N); let k = 0;
  { const st = new Uint32Array(N), it = new Uint32Array(N), seen = new Uint8Array(N); let sp = 0; st[sp++] = 0; seen[0] = 1; it[0] = first[0];
    while (sp) { const v = st[sp - 1]; if (it[v] < first[v + 1]) { const e = it[v]++, t = et(e); if (t === WEAK || t === SHORT) continue; const w = to(e); if (!seen[w]) { seen[w] = 1; it[w] = first[w]; st[sp++] = w; } } else { sp--; po[v] = k; order[k++] = v; } } }
  // predecessors (strong edges, reachable nodes only)
  const pc = new Uint32Array(N + 1);
  for (let v = 0; v < N; v++) if (po[v] >= 0) for (let e = first[v]; e < first[v + 1]; e++) { const t = et(e); if (t === WEAK || t === SHORT) continue; const w = to(e); if (po[w] >= 0) pc[w + 1]++; }
  for (let i = 0; i < N; i++) pc[i + 1] += pc[i];
  const pr = new Uint32Array(pc[N]), fill = pc.slice(0, N);
  for (let v = 0; v < N; v++) if (po[v] >= 0) for (let e = first[v]; e < first[v + 1]; e++) { const t = et(e); if (t === WEAK || t === SHORT) continue; const w = to(e); if (po[w] >= 0) pr[fill[w]++] = v; }
  const idom = new Int32Array(N).fill(-1); idom[0] = 0;
  const inter = (a, b) => { while (a !== b) { while (po[a] < po[b]) a = idom[a]; while (po[b] < po[a]) b = idom[b]; } return a; };
  for (let ch = true; ch;) { ch = false; for (let j = k - 2; j >= 0; j--) { const v = order[j]; let nd = -1; for (let p = pc[v]; p < pc[v + 1]; p++) { const u = pr[p]; if (idom[u] < 0) continue; nd = nd < 0 ? u : inter(u, nd); } if (nd >= 0 && idom[v] !== nd) { idom[v] = nd; ch = true; } } }
  const ret = new Float64Array(N); for (let v = 0; v < N; v++) ret[v] = s.nodes[v * NF + nS];
  for (let j = 0; j < k - 1; j++) { const v = order[j]; if (v !== 0 && idom[v] >= 0) ret[idom[v]] += ret[v]; }
  // names: window.G and the paths from it
  const name = v => s.strings[s.nodes[v * NF + nN]], type = v => ntypes[s.nodes[v * NF + nT]];
  const ename = e => { const t = et(e), x = s.edges[e * EF + eN]; return t === ELEM || t === HID ? '[' + x + ']' : s.strings[x]; };
  let g = -1;
  for (let v = 0; v < N && g < 0; v++) { if (type(v) !== 'object' || !/^(Window|DedicatedWorkerGlobalScope)/.test(name(v))) continue; for (let e = first[v]; e < first[v + 1]; e++) if (ename(e) === 'G' && type(to(e)) === 'object') { g = to(e); break; } }
  // the scope of the game's own script (its modules are the variables of one function): in a worker there is no G at all, and in the
  // page it names what G leaves out. The context with the most variables is the game's.
  let cx = -1, cn = 0; for (let v = 0; v < N; v++) { if (!name(v).startsWith('system / Context')) continue; const n = first[v + 1] - first[v]; if (n > cn) { cn = n; cx = v; } }
  const out = new Map(); if (g < 0 && cx < 0) return out;
  const own = new Set(), q = []; if (g >= 0) { q.push([g, 'G', 0]); own.add(g); }
  if (cx >= 0 && cn > 200) { own.add(cx); for (let e = first[cx]; e < first[cx + 1]; e++) { if (etypes[et(e)] !== 'context') continue; const w = to(e); if (own.has(w) || ret[w] < 65536 || w === g) continue; own.add(w); q.push([w, (g >= 0 ? '~' : '') + ename(e), 1]); } }
  while (q.length) {
    const [v, p, d] = q.shift(); out.set(p, { ret: ret[v], self: s.nodes[v * NF + nS], n: first[v + 1] - first[v], type: type(v) + ' ' + name(v).slice(0, 30) });
    if (d >= depth) continue;
    for (let e = first[v]; e < first[v + 1]; e++) { const t = etypes[et(e)]; if (t !== 'property' && !(t === 'internal' && /table/.test(ename(e)))) continue; const w = to(e); if (own.has(w) || ret[w] < 65536) continue; own.add(w); q.push([w, p === 'G' ? ename(e) : p + '.' + ename(e), d + 1]); }
  }
  out.set('(total)', { ret: ret[0], self: 0, n: 0, type: '' });
  return out;
}

if (import.meta.url === 'file://' + process.argv[1]) {
  const [a, b] = process.argv.slice(2).map(f => retained(JSON.parse(fs.readFileSync(f, 'utf8')), +(process.env.DEPTH || 3)));
  const KB = v => (v / 1024).toFixed(0).padStart(8) + ' KB';
  if (!b) { for (const [p, r] of [...a].sort((x, y) => y[1].ret - x[1].ret).slice(0, 60)) console.log(KB(r.ret), p, r.type); }
  else { const rows = [...b].map(([p, r]) => [p, r.ret - (a.get(p) ? a.get(p).ret : 0), r.ret]).sort((x, y) => y[1] - x[1]); for (const [p, d, r] of rows.slice(0, 50)) console.log(KB(d), KB(r), p); }
}
