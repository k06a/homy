// A road that ends at the side of another road leads on to it (74_town_tee.js: Town.teeArc, teeAt, tee): node tools/tee.test.mjs
//  1. arc    the turn is drawn from one lane into the other at any angle, for a road that crosses the lane before its end, ends on it or short
//            of it, straight or bending: it begins on the old lane and ends on the new one along their headings, and no bend of it is sharper than a car turns;
//  2. none   two lanes side by side, two that do not meet, a new lane that ends at once: no turn;
//  3. side   both ways of a plain road, only the near one where a median lies between; a car with something in tow has none;
//  4. row    the number of the lane names the same turn on another device, and a full lane is taken only when the other one is full too.
import vm from 'node:vm';
import fs from 'node:fs';
import { VM_FAST } from './vmfast.mjs';
const src = f => fs.readFileSync(new URL('../src/game/' + f, import.meta.url), 'utf8'), fails = [], ok = (c, t) => { console.log((c ? 'ok   ' : 'FAIL ') + t); if (!c) fails.push(t); };
const spawn = src('74_town_spawn.js'), po = spawn.slice(spawn.indexOf('  pathOf('), spawn.indexOf('  pathAt(')) + ['  rdBy(', '  rdPeak('].map(a => { const i = spawn.indexOf(a); return spawn.slice(i, spawn.indexOf('\n', i)); }).join('\n');
const ctx = vm.createContext({ console, Math }); vm.runInContext(VM_FAST + `const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t, _wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), RD_STUB = 160, RM_OUT = 1e5, TOWN_VL = 30;
  const hash2 = (a, b, c) => { const x = Math.sin(a * 12.9898 + b * 78.233 + c) * 43758.5453; return x - Math.floor(x); }, RD_CLS = [null, { w: 15, ln: 0, md: 0 }, { w: 24, ln: 1, md: 0 }, { w: 48, ln: 2, md: 4 }];
  let RS = []; const Roads = { listAvail: () => RS }, Pilot = { arr: P => P, proj: () => 7 };
  const Town = { full: new Set(), rdFull(L) { return this.full.has(L); }, ${po}
    rdPath(r, dir, lane) { const k = dir * 4 + lane; return r.tp[k] || (r.tp[k] = (() => { const C = RD_CLS[r.cls], off = C.md ? C.md + 1.4 + (C.w - 4 - C.md) / C.ln * (lane + .5) : C.ln ? C.w * .5 : 0, V = [], sg = dir ? -1 : 1; for (let j = 0; j < r.n; j++) { const i = dir ? r.n - 1 - j : j, a = Math.max(0, i - 1), b = Math.min(r.n - 1, i + 1), dx = (r.px[b] - r.px[a]) * sg, dz = (r.pz[b] - r.pz[a]) * sg, l = Math.hypot(dx, dz); V.push(r.px[i] - dz / l * off, r.pz[i] + dx / l * off); } const P = this.pathOf(V); P.rd = r; P.vl = 46; return P; })()); } };
  const road = (cls, pts, key) => ({ cls, key, tp: [], n: pts.length, px: pts.map(p => p[0]), pz: pts.map(p => p[1]) });
` + src('74_town_tee.js').replace('const TEE', 'var TEE') + '\nglobalThis.G = { Town, road, told: TEE.told - TEE.lead, set: r => { RS = r; } };', ctx);
const { Town, road, set, told } = ctx.G, line = (x0, z0, x1, z1, bend = 0) => { const n = Math.round(Math.hypot(x1 - x0, z1 - z0) / 16); return Array.from({ length: n + 1 }, (_, i) => { const t = i / n, b = Math.sin(t * Math.PI) * bend; return [x0 + (x1 - x0) * t - (z1 - z0) / (n * 16) * b, z0 + (z1 - z0) * t + (x1 - x0) / (n * 16) * b]; }); };
const bend = W => { let k = 0; for (let j = 6; j + 6 < W.n; j++) { const a = Math.atan2(W.x[j] - W.x[j - 6], W.z[j] - W.z[j - 6]), b = Math.atan2(W.x[j + 6] - W.x[j], W.z[j + 6] - W.z[j]); k = Math.max(k, Math.abs(Math.atan2(Math.sin(b - a), Math.cos(b - a))) / 6); } return 1 / k; };
const miss = []; let n = 0, none = 0, tight = 1e9, gap = 0, kink = 0; for (const cls of [2, 3]) for (const deg of [40, 60, 90, 120, 140]) for (const end of [-20, 0, 16, 24]) for (const b of [0, 40]) {
  const g = deg / 180 * Math.PI, M = road(cls, line(-900, 0, 900, 0, b), 'm'), z0 = b, S = road(2, line(Math.cos(g) * 700, z0 + Math.sin(g) * 700, Math.cos(g) * end, z0 + Math.sin(g) * end, b / 2), 's'); set([M, S]);
  const P = Town.rdPath(S, 0, 0), X = Town.teeAt(P); if (!X.length) { none++; miss.push([cls, deg, end, b].join('/')); }
  for (const q of X) { const W = Town.pathOf(q.A.V), L = q.L; n++; tight = Math.min(tight, bend(W)); gap = Math.max(gap, Math.hypot(W.x[W.n - 1] - L.x[q.A.to], W.z[W.n - 1] - L.z[q.A.to]), Math.hypot(W.x[0] - P.x[q.A.from], W.z[0] - P.z[q.A.from]));
    const h = (Q, i) => Math.atan2(Q.x[i + 4] - Q.x[i], Q.z[i + 4] - Q.z[i]), d = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b))); kink = Math.max(kink, d(h(W, 0), h(P, q.A.from)), d(h(W, W.n - 5), h(L, q.A.to))); } }
ok(!none && n > 100 && tight > 12 && gap < 2 && kink < .2, `arc: ${n} turns, none for ${none} of 80 ${miss}; the sharpest has a radius of ${tight.toFixed(1)}, the ends are off by ${gap.toFixed(1)} and ${kink.toFixed(2)}`);
const M = road(2, line(-900, 0, 900, 0), 'm'), none1 = (S, w, Q = [M]) => { set([...Q, S]); const X = Town.teeAt(Town.rdPath(S, 0, 0)); ok(!X.length, 'none: ' + w); };
none1(road(2, line(-700, 20, 0, 20), 's'), 'side by side'); none1(road(2, line(0, 900, 0, 200), 's'), 'does not meet it'); { const E = road(2, line(-900, 0, 60, 0), 'e'), S = road(2, line(0, 700, 0, 0), 's'); set([E, S]); const X = Town.teeAt(Town.rdPath(S, 0, 0)); ok(X.every(q => q.L.n - q.A.to >= 160), 'none: into a lane that ends at once'); }
// two tracks that cross in a village, one of them ends a little further on beside the other, which bends after it: the crossing is not its end
{ const T1 = road(2, [...line(-600, 0, 40, 0), ...line(56, 12, 60, 60), ...line(52, 76, 27, 135), ...line(26, 150, 26, 700)], 't'), S = road(1, line(0, -500, 0, 140), 's'); set([T1, S]); const P = Town.rdPath(S, 0, 0), X = Town.teeAt(P); ok(X.every(q => P.n - q.A.from < 120), 'none: at a crossing well before the end ' + X.map(q => P.n - q.A.from)); }
none1(road(2, line(0, 700, 0, 0), 's'), 'into a track of one lane', [road(1, line(-900, 0, 900, 0), 't')]);
ok(/P\.n - TEE\.told/.test(src('74_town_draw.js')) && told >= 20, 'told: the driver knows of the turn before it begins');
const S = road(2, line(0, 700, 0, 0), 's'); set([M, S]); const P = Town.rdPath(S, 0, 0), X = Town.teeAt(P); ok(X.length === 2 && X.filter(q => q.x).length === 1, 'side: both ways of a plain road');
{ const H = road(3, line(-900, 0, 900, 0), 'h'), S = road(2, line(0, 700, 0, 0), 's'); set([H, S]); const X = Town.teeAt(Town.rdPath(S, 0, 0)); ok(X.length === 1 && !X[0].x && X[0].L === Town.rdPath(H, X[0].L === H.tp[1] ? 0 : 1, 1), 'side: only the near one over a median, into its outer lane'); set([M, S]); }
const car = (seed, u = 1) => ({ seed, units: Array(u).fill({}), route: { path: P, s: 0 } });
ok(Town.tee(car(1, 2)) === null, 'side: nobody with a trailer');
const a = Town.tee(car(5)), c = Town.tee(car(99), a.rm, { x: 0, z: 0 }); ok(c.out === a.out && c.s === 7 && a.s === 0 && a.lead === P.n - X.find(q => q.L === a.out).A.from, 'row: the number names the turn');
const L = X.map(q => q.L), go = () => new Set(Array.from({ length: 40 }, (_, i) => Town.tee(car(i * 7 + 1)).out)); const both = go(); Town.full.add(L[0]); const one = go(); Town.full.add(L[1]); const all = go();
ok(both.size === 2 && one.size === 1 && one.has(L[1]) && all.size === 2, 'row: a full lane comes last');
console.log(fails.length ? fails.length + ' FAILED' : 'ok'); process.exit(fails.length ? 1 : 0);
