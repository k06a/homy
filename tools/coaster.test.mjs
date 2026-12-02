// The roller coaster of a funfair without a browser (src/game/79_coaster.js, 79_bldg.js fair): node tools/coaster.test.mjs
// Over towns of every style that have a funfair:
//  1) the run: the train never stalls on the way (it clears every hump), the top speed, the length of a lap and the side force in the
//     turns stay in bounds; the time table only moves forward and the place at a clock is the same every time (every device agrees);
//  2) the room: along the whole track the space the cars and their riders sweep (2 cells either side, 8 up) holds no block of
//     anything else of the town (the Ferris wheel, the carousel, the stalls, the fence, the gate, a tree);
//  3) the gate: people walk in under the span (nothing of the track lower than 11 cells over the path through the gate).
process.env.GW = process.env.GW || String((await import('./genv.mjs')).GW);
const { load, fakeLand, town } = await import('./city.mjs');
const X = load(), C = X.Coaster;
X.Settle.tree = () => {};
let fails = 0, n = 0, live = 0; const bad = (...m) => { fails++; console.log('✗', ...m); };
for (const style of Object.keys(X.ST_STYLES)) for (const kind of [1, 2]) {
  if (!X.ST_STYLES[style].kinds[kind]) continue;
  for (let seed = 1; seed <= 5; seed++) {
    const mk = () => { const L = fakeLand(X, null), s = town(X, L, { style, kind, layout: X.ST_LAYOUTS[kind][0], seed }); return { L, s, P: X.Settle.plan(L, s) }; };
    const { L, s, P } = mk(); if (!P.coast || !P.coast.length) continue;
    for (const r of P.coast) {
      n++; const name = `${style} ${kind} ${seed} (${r.len}×${r.dep})`, q = C.prep(r, s.y), t = q.t;
      // 1. the run
      let lat = 0, mono = true; for (let k = 1; k < q.n; k++) { const i = (q.i0 + k) % q.n; lat = Math.max(lat, q.V[k] * q.V[k] * Math.abs(q.K[i]) / 49); if (q.T[k] < q.T[k - 1]) mono = false; }
      if (!(q.vmin > 1)) bad(name, 'the train stalls on the way: the slowest', q.vmin.toFixed(2), 'cells/s');
      if (!(q.vmax > 30 && q.vmax < 70)) bad(name, 'top speed', q.vmax.toFixed(1), 'cells/s');
      if (!(q.run > 12 && q.run < 60)) bad(name, 'a lap takes', q.run.toFixed(1), 's');
      if (!(lat < 2.2)) bad(name, 'side force in a turn', lat.toFixed(2), 'g');
      if (!mono) bad(name, 'the time table goes back');
      for (const S of [0, 13.7, 1e5 + .3]) { const a = C.at(q, S), b = C.at(C.prep(r, s.y), S); if (Math.abs(a.s - b.s) > 1e-6 || a.open !== b.open) bad(name, 'the place at clock', S, 'differs:', a.s, b.s); }
      // the live run near the player (Coaster.drive): a rail body (RailPhys) the operator trims to the lap only where the track acts on it
      // (tyres, chain, brakes, station), free by gravity, friction and the air elsewhere; it must not drift off the lap all the others see
      { const c = { q }, S0 = 500.3; C.drive(c, 0, S0); let e = 0; for (let i = 1; i <= Math.ceil(q.P * 60); i++) { C.drive(c, 1 / 60, S0 + i / 60); e = Math.max(e, Math.abs(c.err)); }
        if (!(e < 1)) bad(name, 'the live train drifts', e.toFixed(2), 'cells off its lap'); live = Math.max(live, e); }
      // 2. the room: the blocks of everything else (the same town drawn with the track left out) against the space of the train
      const x0 = Math.min(r.a[0], r.a[0] + r.U[0] * r.len + r.O[0] * -r.dep) - 4, x1 = Math.max(r.a[0], r.a[0] + r.U[0] * r.len + r.O[0] * -r.dep) + 4;
      const z0 = Math.min(r.a[1], r.a[1] + r.U[1] * r.len + r.O[1] * -r.dep) - 4, z1 = Math.max(r.a[1], r.a[1] + r.U[1] * r.len + r.O[1] * -r.dep) + 4;
      const blocks = () => { const set = new Set(); for (let Z0 = Math.floor(z0 / 16) * 16; Z0 <= z1; Z0 += 16) for (let X0 = Math.floor(x0 / 16) * 16; X0 <= x1; X0 += 16) X.Settle.draw(L, X0, Z0, (x, y, z, id) => { if (id && y >= s.y) set.add(x + ',' + y + ',' + z); }); return set; };
      const draw = C.draw; C.draw = () => {}; X.Settle.lru = []; const o2 = mk(); C.draw = draw;
      const others = (() => { const set = new Set(); for (let Z0 = Math.floor(z0 / 16) * 16; Z0 <= z1; Z0 += 16) for (let X0 = Math.floor(x0 / 16) * 16; X0 <= x1; X0 += 16) X.Settle.draw(o2.L, X0, Z0, (x, y, z, id) => { if (id && y >= s.y) set.add(x + ',' + y + ',' + z); }); return set; })();
      X.Settle.lru = []; mk();
      let hit = 0, first = null;
      for (let k = 0; k < q.n; k += 2) {
        const i = k, x = q.X[i], z = q.Z[i], y = Math.round(q.Y[i]), j = (i + 1) % q.n, dx = q.X[j] - x, dz = q.Z[j] - z, d = Math.hypot(dx, dz) || 1;
        for (let l = -2; l <= 2; l++) for (let h = 0; h < 8; h++) { const cx = Math.floor(x - dz / d * l), cz = Math.floor(z + dx / d * l), key = cx + ',' + (y + h) + ',' + cz; if (others.has(key)) { hit++; if (!first) first = [Math.round(i * q.ds), cx, y + h - s.y, cz]; if (process.env.V) console.log('   hit u', (cx - r.a[0]) * r.U[0] + (cz - r.a[1]) * r.U[1], 'o', (cx - r.a[0]) * r.O[0] + (cz - r.a[1]) * r.O[1], 'y', y + h - s.y, 'track u', ((x - r.a[0]) * r.U[0] + (z - r.a[1]) * r.U[1]).toFixed(1), 'o', ((x - r.a[0]) * r.O[0] + (z - r.a[1]) * r.O[1]).toFixed(1)); } }
      }
      if (hit) bad(name, 'the train runs into', hit, 'blocks of the town, the first at s', first[0], 'cell', first.slice(1).join(','));
      // 3. the gate: the path in under the span
      const mine = blocks(); let low = 0; const mid = r.len >> 1;
      for (let u = mid - 3; u <= mid + 3; u++) for (let o = -1; o >= -9; o--) for (let y = 0; y < 11; y++) { const cx = r.a[0] + u * r.U[0] + o * r.O[0], cz = r.a[1] + u * r.U[1] + o * r.O[1], key = cx + ',' + (s.y + y) + ',' + cz; if (mine.has(key) && !others.has(key)) low++; }
      let own = 0; for (const k of mine) if (!others.has(k)) own++;
      if (others.size < 200 || own < t.L) bad(name, 'the check sees too little: town blocks', others.size, 'track blocks', own);
      if (low) bad(name, low, 'blocks of the track over the path through the gate, lower than 11 cells');
      console.log(`  ${name}: lap ${q.run.toFixed(1)} s + ${16} s at the station, top ${(q.vmax * .72).toFixed(0)} km/h, side force up to ${lat.toFixed(2)} g, track ${t.L.toFixed(0)} cells, crest ${t.H}`);
    }
  }
}
if (!n) bad('no funfair with a roller coaster in any town');
console.log(fails ? `✗ ${fails} failures over ${n} coasters` : `✓ ${n} coasters: they run, have room and let people in; live on the shared rail physics within ${live.toFixed(2)} cells of the lap`);
process.exit(fails ? 1 : 0);
