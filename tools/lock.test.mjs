// Lock (src/game/71_lock.js) without a browser: the same states on every device, whatever the engine and whenever the events come.
//   node tools/lock.test.mjs                 — V8 (as Chrome)
//   bun tools/lock.test.mjs                  — JavaScriptCore (as Safari): the digests printed must be the same as node's
//   node tools/lock.test.mjs --cross <bun>   — runs both and compares (bun: the path of a bun binary)
// Checks: Dm against Math (accuracy); three "devices" with one owner of the world, events delivered late and out of order (rollback),
// a guest's state broken on purpose and put right by the hash check; and a chaotic rule stepped with Dm (same digest in both engines) next
// to the same rule stepped with Math.sin/cos (its digest differs between the engines: the reason Dm exists).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC = fs.readFileSync(path.join(ROOT, 'src/game/71_lock.js'), 'utf8');
const cross = process.argv.indexOf('--cross');
if (cross > 0) {
  const me = fileURLToPath(import.meta.url), a = execFileSync(process.execPath, [me], { encoding: 'utf8' }), b = execFileSync(process.argv[cross + 1], [me], { encoding: 'utf8' });
  const dig = s => s.split('\n').filter(l => l.startsWith('digest')).join('\n');
  console.log('V8:\n' + dig(a) + '\nJavaScriptCore:\n' + dig(b));
  const da = dig(a).split('\n'), db = dig(b).split('\n'); let bad = 0;
  for (let i = 0; i < da.length; i++) { const same = da[i] === db[i], math = da[i].includes('Math'); if (!same && !math) bad++; console.log(`${same ? 'same' : 'DIFF'} ${da[i].split(' ')[1]}${math ? ' (expected to differ)' : ''}`); }
  if (!a.includes('ALL OK') || !b.includes('ALL OK')) bad++;
  console.log(bad ? 'FAIL' : 'CROSS OK'); process.exit(bad ? 1 : 0);
}
let clockMs = 0;
// one device: its own copy of the module, a fake Net (role, pid, what it sends goes to `out`)
function device(role, pid) {
  const out = [], Net = { role, pid, inWorld: true, peers: new Map([['host', { open: true }], ['x', {}]]), players: new Map(), tx: (P, o) => out.push(o), cast: o => out.push(o) };
  const hash2 = (x, z, s) => { let h = Math.imul(x | 0, 374761393) ^ Math.imul(z | 0, 668265263) ^ Math.imul(s | 0, 1274126177); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  const f = new Function('Net', 'hash2', 'now', 'clamp', SRC + '\nreturn { Lock, Dm, LOCK };');
  const M = f(Net, hash2, () => clockMs, (v, a, b) => v < a ? a : v > b ? b : v);
  M.Net = Net; M.out = out; M.Lock.reset(); return M;
}
let bad = 0; const check = (name, ok, info = '') => { if (!ok) bad++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name.padEnd(34)} ${info}`); };
const hex = h => (h >>> 0).toString(16).padStart(8, '0');

// ---- Dm against Math ----
{
  const { Dm } = device('', 0); let es = 0, ec = 0, ea = 0;
  for (let i = 0; i < 200000; i++) { const x = (i * 0.0137) % 4000 - 2000, y = Math.sin(i) * 50; es = Math.max(es, Math.abs(Dm.sin(x) - Math.sin(x))); ec = Math.max(ec, Math.abs(Dm.cos(x) - Math.cos(x))); ea = Math.max(ea, Math.abs(Dm.atan2(y, x) - Math.atan2(y, x))); }
  check('Dm.sin/cos/atan2 match Math', es < 1e-12 && ec < 1e-12 && ea < 1e-14, `max error sin ${es.toExponential(1)} cos ${ec.toExponential(1)} atan2 ${ea.toExponential(1)}`);
  let h = 0; for (let i = 0; i < 100000; i++) { const x = i * 0.01 - 500; for (const v of [Dm.sin(x), Dm.cos(x), Dm.atan2(x, 1.37), Dm.hyp(x, 3.1)]) { const b = new DataView(new Float64Array([v]).buffer); h = Math.imul(h ^ b.getInt32(0), 16777619) ^ b.getInt32(4); } }
  console.log('digest dm-functions ' + hex(h));
  let m = 0; for (let i = 0; i < 100000; i++) { const x = i * 0.01 - 500; for (const v of [Math.sin(x), Math.cos(x), Math.atan2(x, 1.37), Math.hypot(x, 3.1)]) { const b = new DataView(new Float64Array([v]).buffer); m = Math.imul(m ^ b.getInt32(0), 16777619) ^ b.getInt32(4); } }
  console.log('digest Math-functions ' + hex(m));
}

// ---- kinds for the tests: a rider on a way, and a chaotic wanderer (its heading turns by the sine of where it is) ----
function kinds(M, useMath) {
  const { Lock, Dm } = M, S = useMath ? Math.sin : x => Dm.sin(x), C = useMath ? Math.cos : x => Dm.cos(x);
  Lock.reg('car', { make: d => ({ r: d.r, s: 0, v: 0, V: d.V, ac: 14, br: 30, h: 0 }), step: (s, a) => Lock.ride(s, Lock.DT), on: (s, e) => { if (!Lock.onAt(s, e)) { if (e.k === 'halt') s.h = e.d ? 1 : 0; else if (e.k === 'way') { s.r = e.d.r; s.s = 0; } } } });
  Lock.reg('wan', { make: d => ({ x: d.x, z: d.z, a: d.a, k: d.k }), step: (s, a, t) => { s.a += S(s.x * .13 + s.z * .07) * s.k + .01 * Dm.h(t, 7, 3); s.x += C(s.a) * 2 * Lock.DT; s.z += S(s.a) * 2 * Lock.DT; }, on: (s, e) => { if (e.k === 'kick') s.k += e.d; } });
}
const WAY = [[0, 0], [40, 0], [60, 20], [60, 80], [20, 120], [-30, 120], [-30, 30]];

// ---- three devices, events late and out of order ----
function run(useMath, breakIt, slow = 1, hostPace = 1) {
  clockMs = 0; const H = device('host', 0), G1 = device('guest', 1), G2 = device('guest', 2), D = [H, G1, G2];
  for (const M of D) kinds(M, useMath);
  const wire = [];   // [deliver at ms, to device, message]
  const flush = () => {
    for (const [i, M] of D.entries()) { while (M.out.length) { const o = M.out.shift(); if (i === 0) { for (const j of [1, 2]) wire.push([clockMs + 30 + Math.floor(Dm0.h(wire.length, j, 5) * 370 * slow), j, o, 0]); } else wire.push([clockMs + 30 + Math.floor(Dm0.h(wire.length, i, 9) * 370 * slow), 0, o, i]); } }
  };
  const Dm0 = H.Dm, P = { open: true, pid: 0 };
  let made = 0;
  for (let ms = 0; ms <= 60000; ms += 16) {
    const hit = T => ms <= T && T < ms + 16;
    clockMs = ms;
    // decisions: the host and the guests make some
    if (hit(400)) H.Lock.add('car', { r: H.Lock.way(WAY), V: 40 }, 'taxi.0');
    if (hit(900)) G1.Lock.add('wan', { x: 3, z: 4, a: .3, k: .8 }, 'wan.1');
    if (hit(1200)) G2.Lock.add('wan', { x: -5, z: 1, a: 2, k: .6 }, 'wan.2');
    if (hit(9000)) H.Lock.ev('taxi.0', 'halt', 1);
    if (hit(12000)) H.Lock.ev('taxi.0', 'halt', 0);
    if (hit(15000)) G1.Lock.ev('wan.1', 'kick', .3, G1.Lock.n - 4);   // stamped in the past on purpose: everybody steps back
    if (hit(20000)) H.Lock.reckon(H.Lock.A.get('taxi.0'), H.Lock.A.get('taxi.0').s.s - 5, 3);
    if (hit(30000)) { H.Lock.ev('taxi.0', 'way', { r: H.Lock.way(WAY.slice().reverse()) }); made++; }
    if (hit(41000) && breakIt) { const a = G2.Lock.A.get('wan.1'); a.s.x += 3; }   // a guest's copy goes wrong: the check must put it right
    if (hit(50000)) G2.Lock.end('wan.2');
    for (const M of D) M.Lock.tick(M === H ? .016 * hostPace : .016);
    flush();
    for (let i = wire.length - 1; i >= 0; i--) if (wire[i][0] <= ms) { const [, j, o, from] = wire[i]; wire.splice(i, 1); const M = D[j];
      if (o.t === 'Lq') { /* the clock answer is immediate */ M.out.push(M.Lock.ans(o)); }
      else if (o.t === 'Lr') M.Lock.sync(o);
      else M.Lock.rx(j === 0 ? { open: true, pid: from } : P, o, from);
    }
  }
  // let the last messages arrive and the clocks agree on one tick
  for (let ms = 60016; ms <= 64000; ms += 16) { clockMs = ms; for (const M of D) M.Lock.tick(.016); flush(); for (let i = wire.length - 1; i >= 0; i--) if (wire[i][0] <= ms) { const [, j, o, from] = wire[i]; wire.splice(i, 1); const M = D[j]; if (o.t === 'Lq') M.out.push(M.Lock.ans(o)); else if (o.t === 'Lr') M.Lock.sync(o); else M.Lock.rx(j === 0 ? { open: true, pid: from } : P, o, from); } }
  const at = M => { const out = {}; for (const [id, a] of M.Lock.A) out[id] = a.s ? Object.fromEntries(Object.entries(a.s).filter(([k, v]) => typeof v === 'number').map(([k, v]) => [k, v])) : null; return out; };
  // the hashes at one tick: the devices behind step up to the one ahead
  const sig = M => { const h = []; for (const [id, a] of [...M.Lock.A].sort()) h.push(id + ':' + M.Lock.hashOf(a)); return h.join(' '); };
  for (const M of D) while (M.Lock.n < Math.max(...D.map(x => x.Lock.n))) M.Lock.step(M.Lock.n + 1);
  if (process.env.DBG) for (const M of D) console.log(M.Net.role, M.Net.pid, [...M.Lock.A.keys()], M.Lock.fixes, M.Lock.got);
  return { D, sig: D.map(sig), st: D.map(at), fixes: H.Lock.fixes, back: D.map(M => M.Lock.got), n: D.map(M => M.Lock.n) };
}
{
  const r = run(false, false);
  check('three devices agree (Dm)', r.sig[0] === r.sig[1] && r.sig[1] === r.sig[2], `tick ${r.n.join('/')}; host ${r.sig[0]}`);
  check('no corrections were needed', r.fixes === 0, `owner sent ${r.fixes} fixes`);
  check('taxi drove its new way back', r.st[0]['taxi.0'] && r.st[0]['taxi.0'].s > 50, `s ${r.st[0]['taxi.0'] && r.st[0]['taxi.0'].s.toFixed(2)}`);
  check('ended agent is gone everywhere', r.st.every(x => x['wan.2'] === null || x['wan.2'] === undefined));
  console.log('digest lock-sim ' + r.sig[0].split(' ').map(x => x.split(':')[1]).join('-'));
  const w = r.st[0]['wan.1']; console.log('digest wanderer-Dm ' + w.x.toFixed(17) + ',' + w.z.toFixed(17));
}
{
  const r = run(false, false, 4);
  check('agree with slow links (up to 3 s)', r.sig[0] === r.sig[1] && r.sig[1] === r.sig[2], `owner sent ${r.fixes} fixes`);
}
{
  const r = run(false, false, 1, .4);
  check('agree when the owner runs slow', r.sig[0] === r.sig[1] && r.sig[1] === r.sig[2], `ticks ${r.n.join('/')}, owner sent ${r.fixes} fixes`);
}
{
  const r = run(false, true);
  check('a broken guest is put right', r.sig[0] === r.sig[2] && r.fixes > 0, `owner sent ${r.fixes} fixes`);
}
{
  const r = run(true, false); const w = r.st[0]['wan.1'];
  console.log('digest wanderer-Math ' + w.x.toFixed(17) + ',' + w.z.toFixed(17));
}
// ---- a way thinned to its corners (Lock.way(pts, e)): every left-out point within e of the kept line, ends and corners kept ----
{
  const { Lock } = device('', 0), P = [];
  for (let i = 0; i <= 300; i++) P.push([i, 0]); for (let i = 1; i <= 200; i++) P.push([300, i]); for (let a = 1; a <= 90; a++) P.push([300 - 40 + 40 * Math.cos(a / 90 * Math.PI / 2), 200 + 40 * Math.sin(a / 90 * Math.PI / 2)]);
  const T = Lock.thin(P, .25), seg = (p, a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], L2 = dx * dx + dz * dz, t = L2 ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / L2)) : 0; return Math.hypot(p[0] - a[0] - dx * t, p[1] - a[1] - dz * t); };
  let worst = 0; for (const p of P) { let d = 1e9; for (let i = 0; i + 1 < T.length; i++) d = Math.min(d, seg(p, T[i], T[i + 1])); worst = Math.max(worst, d); }
  const w = Lock.way(P, .25);
  check('a way keeps only its corners', T.length < 30 && T[0] === P[0] && T[T.length - 1] === P[P.length - 1] && T.some(p => p[0] === 300 && p[1] === 0) && worst <= .25 && w.length === T.length * 2, `${P.length} points → ${T.length}, farthest left-out point ${worst.toFixed(3)} cells; ${JSON.stringify(P).length} → ${JSON.stringify(w).length} bytes`);
}
console.log(bad ? `${bad} FAILED` : 'ALL OK'); process.exit(bad ? 1 : 0);
