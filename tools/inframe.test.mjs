// What a frame of the traffic and of the map may ask the world for: node tools/inframe.test.mjs   (plain node, no build)
//  1. one purse for the thinking of all drivers (Pilot.spend): in a frame the first who ask have it, who comes after finds it empty and is told to
//     come again; outside of a frame nobody is held; a manoeuvre worked out through the purse is the same manoeuvre;
//  2. where the roads and the footpaths enter a settlement (Edge.ends) is told without the height of one line, and it is where the gates are;
//  3. a map that looks at land nobody has made yet makes nothing: no road, no field; what it says once the land is there is right;
//  4. the level of a way under the wheels is worked out once for a stretch of the path, whoever drives on it, and is the level of the way;
//  5. the lanes of the roads that have come within reach are laid one at a time (Town.rdReady), and then the traffic lays nothing more.
import { game } from './gen/load.mjs';
import { land } from './gen/lib.mjs';
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('✗ ' + m); } };
const W = await game(), { Pilot, Town, Ground, Minimap } = W.G, { Edge, Roads, Settle, Field } = W;

// 1
{ const busy = ms => { const t = performance.now(); while (performance.now() - t < ms); return 'thought'; };
  ok(Pilot.purse === Infinity && Pilot.spend(() => busy(3)) === 'thought' && Pilot.purse === Infinity, 'outside of a frame a driver is held');
  Pilot.purse = 2; ok(Pilot.spend(l => l) === 2, 'the first is not told what is in the purse'); ok(Pilot.spend(() => busy(3)) === 'thought' && Pilot.purse < 0, 'a thought is not paid for');
  let asked = 0; for (let i = 0; i < 9; i++) if (Pilot.spend(() => { asked++; return 1; }) !== undefined) asked += 100; ok(!asked, 'an empty purse still pays');
  Pilot.purse = 2; let threw = 0; try { Pilot.spend(() => { busy(1); throw new Error('x'); }); } catch (e) { threw = 1; } ok(threw && Pilot.purse < 1.1, 'a thought that fails is free'); Pilot.purse = Infinity;
  const G0 = Pilot.planG; Pilot.planG = function* () { for (let i = 0; i < 40; i++) { busy(.2); yield; } return 'way'; };
  const J = [0, 1, 2, 3].map(() => Pilot.job({}, 0, 0, 0)), out = [0, 0, 0, 0]; let f = 0, top = 0; Pilot.planG = G0;
  for (; f < 400 && out.some(o => !o); f++) { Pilot.purse = 2; const t = performance.now(); J.forEach((j, i) => { if (!out[i]) { const r = j.step(2); if (r !== undefined) out[i] = r; } }); if (f) top += performance.now() - t; } Pilot.purse = Infinity;
  ok(out.every(o => o === 'way'), 'not all four are through: ' + out); ok(top / f < 4, `four drivers thinking at once take ${(top / f).toFixed(1)} ms a frame`);
}
const { L } = land(W, { seed: 323441721, site: [], biome: 'meadow', trees: 1 }), T = L.T;
// 2
{ let towns = 0, lines = 0; const f0 = W.Span.fprof, p0 = W.Span.prof; let made = 0;
  for (let gz = -2; gz <= 2 && towns < 3; gz++) for (let gx = -2; gx <= 2 && towns < 3; gx++) {
    const s = Settle.cell(T, gx, gz).s; if (!s || !s.kind) continue; towns++; Roads.into(T, s); Roads.feetInto(T, s);   // (the lines themselves)
    W.Span.fprof = function (...a) { made++; return f0.apply(this, a); }; W.Span.prof = function (...a) { made++; return p0.apply(this, a); };
    const E = Edge.ends(T, s); W.Span.fprof = f0; W.Span.prof = p0; const g = Edge.gates(T, s); lines += g.length;
    ok(E.length === g.length && E.every((e, i) => e.x === g[i].x && e.z === g[i].z && e.k === g[i].k && String(e.r.key) === g[i].id), `${s.name}: the ends of the lines are not its gates`);
  }
  ok(!made, `${made} lines were given their heights to say where they end`); ok(towns === 3 && lines > 5, `only ${lines} lines in ${towns} towns`);
}
// 3
{ const x0 = 40000, z0 = -52000, B = L.B, was = L.readyAt, M = Object.create(Minimap); let told = false, asked = 0; L.readyAt = () => told;
  const c0 = Roads.cell, at0 = T.at; Roads.cell = function (...a) { if (!told) asked++; return c0.apply(this, a); };
  for (let i = 0; i < 400; i++) M.sampleCoarse(L, x0 + i * 37, z0 + (i * 101) % 3000, 8);
  ok(!asked, `a look at land that is not there made its roads ${asked} times`); ok(!T.blind, 'the land stays blind after the look'); ok(!T._fpl || ![...T._fpl.values()].some(v => v), 'the look worked out fields');
  told = true; let F = 0; for (let i = 0; i < 40; i++) { const x = x0 + i * 64, z = z0 + i * 50; ok(Field.told(L, x, z), 'land that is there is not told'); T.at(x, z); if (T.crop(x, z, 0, 0, 0) === Field.kindAt(T, x, z)) F++; } ok(F === 40, 'the crop of land that is there is not the crop of its field');
  told = false; const q = [...T._fpl.keys()].length; ok(q > 0 && Field.told(L, x0, z0), 'a plot that was worked out is not told'); Roads.cell = c0; T.at = at0; L.readyAt = was;
}
// 4
{ const w0 = W.Walk.w, l0 = Town.loaded; W.Walk.w = L; Town.loaded = () => false; const N = T._rn; let paths = 0, asks = 0, n = 0, far = 0; const lv = Ground.level;
  for (const r of Roads.list(T, -4000, -4000, 4000, 4000, 1)) { if (r.n < 20 || r.stub || r.ring || paths >= 4) continue; paths++; Roads.prof(T, N, r);
    const len = (r.n - 1) * 16, P = { n: len, x: new Float32Array(len), z: new Float32Array(len), rd: r }; for (let i = 0; i < len; i++) { const k = i >> 4, t = (i & 15) / 16; P.x[i] = r.px[k] + (r.px[k + 1] - r.px[k]) * t; P.z[i] = r.pz[k] + (r.pz[k + 1] - r.pz[k]) * t; }
    Ground.level = function (...a) { asks++; return lv.apply(this, a); };
    for (let car = 0; car < 3; car++) { let y = lv.call(Ground, P.x[0], P.z[0], r.hy[0], { r }); for (let i = 0; i < len; i++) { const h = Town.hAt(P.x[i], P.z[i], P, y, i), e = Ground.road(P.x[i], P.z[i], y, 0, { r }); asks--; n++; if (Math.abs(h - e) > 1.01) { far++; if (process.env.V) console.log(r.key, car, i, h, e, y); } y = h; } }
    Ground.level = lv;
  }
  W.Walk.w = w0; Town.loaded = l0; ok(paths === 4, `only ${paths} roads`); ok(asks <= n / 9, `the land was asked ${asks} times for ${n} wheels`); ok(far <= n * .002, `${far} of ${n} heights are more than a cell off the way`); console.log(`  ${n} wheels on ${paths} roads, the land asked ${asks} times, ${far} heights off`);
}
// 5
{ const keep = [W.Walk.w, W.Walk.p, Town.w, Town.cars, Town.addRoute], r0 = Roads.list(T, -4000, -4000, 4000, 4000, 1).find(r => !r.ring && r.n > 60), p = { x: r0.px[30], y: 90, z: r0.pz[30] };
  W.Walk.w = L; W.Walk.p = p; Town.w = L; Town.cars = []; let asked = [], laid = 0; Town.addRoute = (kind, P, s, st, o) => { asked.push([kind, o.seed, Math.round(s)].join(':')); return null; };
  const made = {}, cnt = k => { const f = Town[k]; made[k] = 0; Town[k] = function (...a) { const r = a[0], had = k === 'rdPath' ? r.tp && r.tp[a[1] * 4 + a[2]] : 0, n0 = k === 'rdTab' && r.tt ? r.tt.size : 0, v = f.apply(this, a); if (k === 'rdPath' ? !had : r.tt.size > n0) made[k]++; return v; }; return () => { Town[k] = f; }; }, off = [cnt('rdPath'), cnt('rdTab')];
  const cold = () => { for (const r of Roads.list(T, p.x - 9000, p.z - 9000, p.x + 9000, p.z + 9000, 1)) r.tp = null; asked = []; made.rdPath = made.rdTab = 0; };
  cold(); Town.rdTraffic(p); const want = asked.join(' '), lanes = made.rdPath, nc = asked.length; cold();
  let n = 0, top = 0; for (; n < 500; n++) { const a = made.rdPath, r = Town.rdReady(p, 0); top = Math.max(top, made.rdPath - a); if (r) break; } laid = made.rdPath; made.rdPath = made.rdTab = 0; Town.rdTraffic(p);
  ok(lanes > 4 && nc > 3, `(test) only ${lanes} lanes and ${nc} cars`); ok(top === 1 && laid === lanes, `${laid} of ${lanes} lanes, ${top} in one call`); ok(!made.rdPath && !made.rdTab, `the traffic still lays ${made.rdPath} lanes and ${made.rdTab} times`); ok(asked.join(' ') === want, 'other cars than when all was laid at once');
  ok(Town.rdReady(p, 0) === 1, 'lanes that are there are laid again'); off.forEach(f => f()); [W.Walk.w, W.Walk.p, Town.w, Town.cars, Town.addRoute] = keep;
  console.log(`  ${lanes} lanes laid in ${n + 1} calls, ${nc} cars`);
}
console.log(fails ? `inframe.test: ${fails} failed` : 'inframe.test ok'); process.exit(fails ? 1 : 0);
