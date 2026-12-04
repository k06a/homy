// One seed, one world. Every world is made three times: (A) in a fresh copy of the game, (B) in another fresh copy after a different world
// was made there first and with every question asked in the opposite order (far tiles before near columns, the town before the land under
// it, the residents' hours backwards), (C) in copy A again after B's world. Each layer is compared by a hash of materials and colours (the
// palette of a land grows in the order blocks are asked for, so ids are not compared):
//   the house and its furniture · the land columns at home, in the nearest town and in the wild · far tiles of several levels ·
//   the plan of the nearest town · where its residents are through a day.
import { game, house, land, seeds, many, fnv, hashArr, colHash, worldHash, instHash } from './lib.mjs';
const SITES = [['town', 'forest'], ['sea', 'cliff'], ['river', 'mount'], ['lake', 'island'], 'any'];
// everything a world is checked by, asked in one order or the other; → [[name, hash]]
function take(W, spec, rev, light) {
  const out = [], put = (k, v) => out.push([k, v]), h = house(W, spec);
  put('house voxels', worldHash(h.lot).hex()); put('furniture', instHash(h.lot).hex());
  const w = land(W, spec, h), L = w.L, T = L.T;
  if (light) { colHash(L, 0, 0); colHash(L, 40, -30); return; }
  const town = W.Settle.over(T, -3000, -3000, 3000, 3000, []).sort((a, b) => Math.hypot(a.x, a.z) - Math.hypot(b.x, b.z))[0];
  const cols = []; for (let z = -1; z <= 2; z++) for (let x = -1; x <= 2; x++) cols.push([x, z]);
  if (town) for (let z = 0; z < 2; z++) for (let x = 0; x < 2; x++) cols.push([Math.floor(town.x / 16) + x, Math.floor(town.z / 16) + z]);
  for (let z = 0; z < 2; z++) for (let x = 0; x < 2; x++) cols.push([170 + x, -120 + z]);
  const tiles = [[2, 1, 3], [3, -2, 2], [4, 2, -3], [1, 2, 6]];   // (levels 5 and up take seconds each: the golden part hashes one)
  const tile = ([k, tx, tz]) => { const st = 2 << k, d = L.lodData(tx, tz, 32 * st, st, Math.max(1, st >> 1), 0), f = fnv(); for (const b of [d.buf, d.sbuf, d.gbuf]) if (b) hashArr(new Uint8Array(b.buffer || b), f); f(d.nq | 0); f(d.ns | 0); f(d.no | 0); f(d.nt | 0); return f.hex(); };
  const plan = () => { if (!town) return; const P = W.Settle.plan(L, town), f = hashArr(P.m); for (const b of P.bld) for (const v of b.vols) { f(v.x0); f(v.z0); f(v.x1); f(v.z1); f(v.y0); f(v.h); f(v.door); } for (const s of P.shops) { f(s.x); f(s.z); for (const c of s.kind) f(c.charCodeAt(0)); } for (const t of P.trees) { f(t.x); f(t.z); f(t.H); } put('town plan', f.hex());
    const G = W.G, F = G.Folk, A = F.pop(P, town).slice(0, 12), hrs = []; for (let h = 7; h < 21; h += .5) hrs.push(h); F.rc = new Map();
    const pos = new Map(); for (const ag of rev ? A.slice().reverse() : A) for (const hh of rev ? hrs.slice().reverse() : hrs) { F.budget = 1e9; G.Life.h = hh; G.Life.T = 48 + hh; const o = F.state(P, ag, 2, hh); pos.set(ag.seed + ':' + hh, o ? Math.round(o.x * 4) + ',' + Math.round(o.z * 4) + (o.drv ? 'd' : '') : '-'); }
    const g = fnv(); for (const ag of A) for (const hh of hrs) for (const c of pos.get(ag.seed + ':' + hh)) g(c.charCodeAt(0)); put('residents through a day', g.hex()); };
  if (rev) { for (const t of tiles.slice().reverse()) put('far tile ' + t, tile(t)); plan(); for (const c of cols.slice().reverse()) put('column ' + c, colHash(L, c[0], c[1]).hex()); }
  else { for (const c of cols) put('column ' + c, colHash(L, c[0], c[1]).hex()); for (const t of tiles) put('far tile ' + t, tile(t)); plan(); }
  return new Map(out);
}
export async function run(R, W) {
  // a day's plan reads no live clock: 7:00 of day D is D's own (Train.c7), not the clock minus the time of day. It was a hidden input: the
  // residents' hours asked backwards, with Life.T set and Walk.dayT not, gave one resident of seed 3216481613 another day (no train trip)
  { const G = W.G, Tr = G.Train, Lf = W.Life, Wk = W.Walk, t0 = Lf.T, d0 = Wk.dayT, v = [];
    for (const [T, d] of [[55, 0], [68.5, 0], [55, 700], [31.25, 1300]]) { Lf.T = T; Wk.dayT = d; v.push(Tr.c7(2)); }
    Lf.T = t0; Wk.dayT = d0; R.ok(v.every(x => x === v[0]), () => `Train.c7(2) depends on the live clock: ${v.join(', ')}`); }
  // a point answers the same whoever asked the world before it, and whatever its own lookups ask. Terr.at looks up the things that may lie
  // over a point (the road network, an airport, a sea port, a waterfall, the outlets of the top) before it works the point out, and finding
  // one of them for the first time asks the world at other points. The flags of the point were cleared before those lookups: the first
  // ask of a point near a sea port nobody had looked for came back with the road flags of the last point the search for the port sampled
  // (a railway, class 7, where no way runs: tools/gen/town.mjs found a street lamp of a town "on a road of the world", builds 502-509).
  { const FL = ['rd', 'rdb', 'rdg', 'rrl', 'rtn', 'tn', 'pool', 'rk', 'flat', 'wl', 'sand', 'lf'], read = (T, x, z) => [T.at(x, z), ...FL.map(k => +T[k] || 0)];
    const same = (a, b) => { const d = a.findIndex((v, i) => v !== b[i]); return d < 0 ? null : `${d ? 'T.' + FL[d - 1] : 'the height'} ${a[d]}, then ${b[d]}`; };
    // the place it was found at, in the world it was found in (the world version before the rank lattice moved the towns)
    { const T = land(W, { seed: 7, site: ['town'], biome: 'meadow', gw: 86 }).L.T, d = same(read(T, 42011.5, 20011.5), read(T, 42011.5, 20011.5));
      R.ok(!d, () => `seed 7 town meadow (gw 86), 42011.5,20011.5: the first ask of the point and the second differ: ${d}`); }
    // by construction, in the world of now: each lookup of Terr.at in turn asks the world on a road before it answers; the point off every way stays as it was
    { const T = land(W, { seed: 7, site: ['town'], biome: 'meadow' }).L.T; let on = null, off = null;
      for (let z = -6000; z <= 6000 && !(on && off); z += 37) for (let x = -6000; x <= 6000 && !(on && off); x += 37) { T.at(x + .5, z + .5); if (T.rd && T.rd !== 5 && T.rdg) on = on || [x + .5, z + .5]; else if (!off && !T.rd && !T.flat && !W.Roads.near(T, x + .5, z + .5)) off = [x + .5, z + .5]; }
      R.ok(on && off, () => 'no point on a road and no point off every way within 6000 cells of the home of seed 7');
      if (on && off) { const want = read(T, off[0], off[1]);
        for (const [o, name, what] of [[W.Port, 'at', 'Port.at'], [W.Air, 'at', 'Air.at'], [T, 'fallAt', 'Terr.fallAt'], [T, 'outsAt', 'Terr.outsAt']]) {
          if (!o || !o[name]) { R.fail(`${what} is not there to be tested (renamed? Terr.at looks it up before it works a point out)`); continue; }
          const f = o[name], own = Object.prototype.hasOwnProperty.call(o, name); let deep = 0;
          o[name] = function (...a) { if (!deep) { deep = 1; T.at(on[0], on[1]); deep = 0; } return f.apply(this, a); };
          let got; try { got = read(T, off[0], off[1]); } finally { if (own) o[name] = f; else delete o[name]; }
          const d = same(want, got); R.ok(!d, () => `seed 7 town meadow, ${off}: ${what} asked the world on a road at ${on} and the point came back changed: ${d}`);
        } } } }
  // what the world remembers is worked out at full detail, whoever asks first. A far tile of a coarse level asks the land at its own scale
  // (T.q: octaves finer than two of its cells are left out), and a lookup that keeps its answer may be asked for the first time from
  // there. Terr.tillable keeps one answer for a plot of the fields and sampled the land at the asker's scale: plot 6,7 of this world was a
  // field when a far tile of 1.6 m asked first and a meadow when one of 0.8 m did, so the two tiles over it depended on their order (found
  // when a terminus moved off a road and no generator had asked the plot at full detail before them)
  { const spec = { seed: 3483653474, site: ['town', 'forest'], relief: [] }, Ta = land(W, spec).L.T, Tb = land(W, spec).L.T, bad = []; let n = 0, left = 1;
    for (let gz = -24; gz <= 24; gz++) for (let gx = -24; gx <= 24; gx++) { Ta.q = 8; const a = Ta.tillable(gx, gz); if (Ta.q !== 8) left = 0; Ta.q = 0; Tb.q = 0; const b = Tb.tillable(gx, gz); n++; if (a !== b) bad.push(`${gx},${gz}`); }
    R.ok(!bad.length, () => `Terr.tillable: ${bad.length} of ${n} plots answer otherwise when a coarse far tile asks first (T.q 8): ${bad.slice(0, 6).join(' · ')}`);
    R.ok(left, () => 'Terr.tillable leaves the scale of its asker (T.q) changed'); }
  const list = seeds(many(3), 21).map((seed, i) => ({ seed, site: SITES[i % SITES.length], relief: i % 2 ? ['volcano', 'canyon'] : [] }));
  const B = await game();
  for (const [i, spec] of list.entries()) {
    const a = take(W, spec, false);
    take(B, { seed: spec.seed ^ 0x5bd1e995, site: 'any' }, false, true);   // another world first: nothing may leak from it
    const b = take(B, spec, true), c = take(W, spec, false);
    for (const [k, v] of a) {
      R.ok(b.get(k) === v, () => `${JSON.stringify(spec)}: ${k} differs in another copy of the game, asked in the opposite order (${v} vs ${b.get(k)})`);
      R.ok(c.get(k) === v, () => `${JSON.stringify(spec)}: ${k} differs when the same copy makes the world again after another one (${v} vs ${c.get(k)})`);
    }
  }
  R.log(`${list.length} worlds, each made three times`);
}
