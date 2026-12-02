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
