// The log the owner of a shared world keeps of what each guest changed (Net.logs, src/game/81_net_sync.js), no browser:
// node tools/netlog.test.mjs
// 1. what a guest does within a moment is one step, a cell changed twice in it is one change; the next moment is a step of its own;
// 2. taking steps back and giving them again writes the same world, whether a step is packed or not, and leaves alone a cell somebody
//    else has changed since;
// 3. a step that is over is packed: a guest's blast is under a byte a change (it was a Map of arrays under text keys, over 100 bytes);
// 4. the log is bounded by its bytes (NET_LOGB) and 200 steps, the newest stay;
// 5. it goes through a reload of the owner's page (logSave, logLoad).
import assert from 'node:assert/strict';
import { game } from './gen/load.mjs';
const W = await game(), { Net, Walk, Save } = W.G, key = (x, y, z) => x + ',' + y + ',' + z;
const M = new Map(), pal = [null], w = { pal, get: (x, y, z) => M.get(key(x, y, z)) || 0, set(x, y, z, id) { id ? M.set(key(x, y, z), id) : M.delete(key(x, y, z)); }, bid(m, c) { let i = pal.findIndex(e => e && e[0] === m && e[1] === c); if (i < 0) i = pal.push([m, c]) - 1; return i; } };
const full = () => [...M].sort().join(' '), A = w.bid(1, '#111111'), B = w.bid(1, '#222222');
Walk.w = w; Net.role = 'host'; Net.logs = new Map(); Net.logUi = () => {}; Save.touch = () => {};
// a message of blocks of the guest u, as Net.on ('b') takes it in; late: the moment before is over
const edit = (u, cells, late) => { const L = Net.logFor(u); if (late) for (const e of L.list) e.t1 = -1e9; const e = Net.logEnt(L, true); for (const [x, y, z, id] of cells) { const old = w.get(x, y, z); if (old === id) continue; e.rec.push(x, y, z, old, id); w.set(x, y, z, id); } Net.logTrim(L); return L; };
let ok = 0; const pass = t => console.log('ok ' + ++ok + ' ' + t);

const s0 = full(); let L = edit('u', [[1, 5, 1, A], [2, 5, 1, A]]); edit('u', [[2, 5, 1, B], [3, 5, 1, B]]); assert.equal(L.list.length, 1, 'one moment, one step');
assert.deepEqual(Net.logName(L.list[0])[0], '🧱'); { let n = 0; L.list[0].rec.net(() => n++); assert.equal(n, 3, 'a cell changed twice is one change'); }
const s1 = full(); edit('u', [[1, 5, 1, 0]], 1); const s2 = full(); assert.equal(L.list.length, 2); assert.equal(Net.logName(L.list[1])[0], '⛏️'); assert.ok(L.list[0].rec.zip, 'the step before is packed when the next begins');
pass('what is done in a moment is one step');
for (let k = 0; k < 2; k++) { Net.logGo('u', 1); assert.equal(full(), s1); Net.logGo('u', 0); assert.equal(full(), s0); Net.logGo('u', 2); assert.equal(full(), s2); for (const e of L.list) e.rec.seal(); }
w.set(3, 5, 1, A); Net.logGo('u', 0); assert.equal(w.get(3, 5, 1), A, 'a cell somebody else changed since is left as it is'); w.set(3, 5, 1, B); Net.logGo('u', 2); w.set(1, 5, 1, 0);
pass('steps are taken back and given again');

M.clear(); const ball = (X, r) => { const o = []; for (let y = -r; y <= r; y++) for (let z = -r; z <= r; z++) for (let x = -r; x <= r; x++) if (x * x + y * y + z * z <= r * r) o.push([X + x, 60 + y, z, y > 4 ? A : B]); return o; };
const earth = ball(0, 18); for (const [x, y, z, id] of earth) w.set(x, y, z, id); const e0 = full(); L = edit('v', earth.map(([x, y, z]) => [x, y, z, 0])); L.list[0].rec.seal();
const by = L.list[0].rec.bytes; assert.ok(by < earth.length, `${by} bytes`); assert.equal(M.size, 0); Net.logGo('v', 0); assert.equal(full(), e0); Net.logGo('v', 1);
pass(`a guest's blast of ${earth.length} changes is ${by} bytes`);

const cap = 1 << 20; let s = 3; const rnd = () => (s = Math.imul(s, 1103515245) + 12345 >>> 0) >>> 16;
for (let i = 0; i < 260; i++) edit('m', [[i, 200, 0, A]], 1); L = Net.logs.get('m'); assert.equal(L.list.length, 200); assert.equal(L.at, 200);
for (let i = 0; i < 12; i++) { const e = (edit('m', [[i, 201, 0, A]], 1), L.list.at(-1)); for (let k = 0; k < 40000; k++) e.rec.push(k % 200, k / 200 | 0, i, 0, rnd() | 1); } edit('m', [[1, 202, 0, A]], 1);
const bytes = L.list.reduce((n, e) => n + e.rec.bytes, 0); assert.ok(bytes <= cap, 'bounded: ' + bytes); assert.ok(L.list.length > 1); assert.equal(L.at, L.list.length); pass('the log is bounded by its bytes');

const ss = {}; Net.logSave.constructor('return globalThis')().sessionStorage = { getItem: k => ss[k] ?? null, setItem: (k, v) => { ss[k] = String(v); }, removeItem: k => { delete ss[k]; } };
Net.logs.delete('m'); const now = full(); Net.logSave(); assert.ok(ss['hsh.netlog'], 'saved'); Net.logs = new Map(); Net.logLoad(); assert.equal(Net.logs.get('v').list.length, 1); assert.equal(full(), now); Net.logGo('v', 0); for (const [x, y, z, id] of earth) assert.equal(w.get(x, y, z), id);
pass('the log goes through a reload of the page');
console.log(`\n✅ ${ok} checks passed`); process.exit(0);
