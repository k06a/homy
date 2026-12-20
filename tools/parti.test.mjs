// Houses laid out by a parti (src/game/43_parti.js), without a page: node tools/parti.test.mjs
//  1. the dice: a type without the trait pl never gets a parti, a type with it gets each parti as often as its weights say, the same
//     seed the same one;
//  2. the spread of bedrooms and bathrooms over the storeys; a door through the wall two rooms share (along x, along z, a wide
//     opening, the foot of the stairs, no shared wall);
//  3. every plan of every parti, one to three storeys, many options: the rooms are a carpet (no overlap, no hole, inside W × D), no
//     finding of the critic is an error, the stairwell holds its stairs at the garden wall, a bathroom upstairs stands over a wet room;
//     the three bays are mirrored about the front door and so are the windows of the street face; the side hall runs along a side
//     wall and every room of the row opens off it; one storey of three bays has its night lobby, one storey of a side hall ends in a
//     living room across the house;
//  4. the built house: a walker who comes in by the front door (a step of one block up or down) stands in every room of every storey;
//  5. what a parti cannot hold (too many bedrooms for one storey, an area out of reach) is an ordinary house, and so is every house
//     of the version before (PARTI_GH - 1): old worlds keep their houses; the same options give the same plan.
import assert from 'node:assert';
import { loadPlans } from './plan.lib.mjs';
const T = loadPlans(), { genPlan, buildHouse, HTYPES, Grade, Parti, houseM, stairOf } = T, GH = 14;
let bad = 0; const say = t => { bad++; if (bad < 30) console.log('✗ ' + t); };
const P0 = (type, floors, beds, baths, area, gh = GH) => ({ type, floors, beds, baths, area, size: 1, garage: 0, wings: 1, gh, gl: 13, biome: 'meadow', garden: 1, lot: 0, furnish: 0 });

// 1
{ for (const [id, K] of Object.entries(HTYPES)) if (!K.pl) for (let s = 0; s < 50; s++) assert.strictEqual(Parti.pick(K, s, s & 3), null, id + ' has no parti');
  const K = { pl: { tri: 3, side: 1, strip: 4 } }, n = { tri: 0, side: 0, null: 0 }, N = 8000;
  for (let s = 0; s < N; s++) { const p = Parti.pick(K, s * 7 + 1, s & 3); assert.strictEqual(p, Parti.pick(K, s * 7 + 1, s & 3)); n[p]++; }
  for (const [k, w] of [['tri', 3], ['side', 1], ['null', 4]]) assert(Math.abs(n[k] / N - w / 8) < .03, `the dice give ${k} ${(n[k] / N).toFixed(3)} of the time, its weight says ${w / 8}`);
  assert.strictEqual(Parti.pick({ pl: { tri: 1, strip: 0 } }, 5, 1), 'tri');
  console.log(`the dice: tri ${n.tri}, side ${n.side}, strips ${n.null} of ${N} by the weights 3 : 1 : 4`); }

// 2
{ const eq = (a, b) => assert.deepStrictEqual(JSON.parse(JSON.stringify(a)), JSON.parse(JSON.stringify(b)));
  eq(Parti.spread(1, 3, 2, 4), { bedsOn: [3], bathsOn: [2] });
  eq(Parti.spread(2, 3, 2, 4), { bedsOn: [0, 3], bathsOn: [1, 1] });
  eq(Parti.spread(2, 5, 1, 4), { bedsOn: [1, 4], bathsOn: [0, 1] });
  eq(Parti.spread(3, 4, 1, 3), { bedsOn: [0, 2, 2], bathsOn: [0, 1, 1] });   // a storey with bedrooms has a bathroom of its own
  const M = houseM({}), oh = M.fh - 2, mk = (x0, z0, x1, z1) => ({ type: 'bed', x0, x1, z0, z1 }), door = (a, b, o = {}) => { const fl = { doors: [] }; return Parti.door(fl, a, b, o, M, oh) ? fl.doors[0] : null; };
  const A = mk(0, 0, 20, 20), B = mk(20, 4, 40, 30), C = mk(0, 20, 30, 40), E = mk(50, 50, 60, 60);
  eq(door(A, B), { ax: 'z', x: 20, z: 9, w: M.dw, h: M.dh }); eq(door(B, A), door(A, B));               // the wall along z at x = 20, shared over z 5..19
  eq(door(A, C), { ax: 'x', x: 7, z: 20, w: M.dw, h: M.dh });                                          // the wall along x at z = 20, shared over x 1..19
  eq(door(A, C, { wide: 1 }), { ax: 'x', x: 2, z: 20, w: 17, h: oh });
  eq(door(A, C, { full: 1 }), { ax: 'x', x: 1, z: 20, w: 19, h: oh });
  assert.strictEqual(door(A, E), null); assert.strictEqual(door(A, mk(20, 17, 40, 40)), null);        // no wall shared; a stretch too short for a door
  console.log('the spread over the storeys and the doors through shared walls are as written down'); }

// 3 and 4
const ROW = { living: 1, kitchen: 1, dining: 1, bed: 1, office: 1, play: 1, gym: 1 }, TYPES = Object.keys(HTYPES).filter(t => HTYPES[t].pl), sd2 = stairOf(houseM({}).fh, houseM({}).st).sd + 2, seen = {};
const walk = (w, plan) => {   // the cells of the built house a walker reaches from inside the front door
  const m = w.meta, fh = houseM({}).fh, free = (x, y, z) => { for (let k = 0; k < 8; k++) if (w.get(x, y + k, z)) return false; return true; }, stand = (x, y, z) => w.get(x, y - 1, z) && free(x, y, z);
  const x0 = m.ox + plan.door.x + 2, z0 = m.oz + 3, y0 = 11, key = (x, y, z) => (y * 512 + z) * 512 + x, got = new Set([key(x0, y0, z0)]), q = [[x0, y0, z0]];
  while (q.length) { const [x, y, z] = q.pop(); for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) for (const dy of [0, 1, -1]) { const X = x + dx, Y = y + dy, Z = z + dz; if (X < m.ox || X > m.ox + plan.W || Z < m.oz || Z > m.oz + plan.D || got.has(key(X, Y, Z)) || !stand(X, Y, Z)) continue; got.add(key(X, Y, Z)); q.push([X, Y, Z]); break; } }
  plan.floors.forEach((fl, f) => fl.rooms.forEach(r => { if (r.type === 'stairs') return; const x = m.ox + ((r.x0 + r.x1) >> 1), z = m.oz + ((r.z0 + r.z1) >> 1), y = 11 + f * fh; if (!got.has(key(x, y, z))) say(`${plan.type} ${plan.parti} F${plan.F} seed ${plan.seed}: the walker never stands in the ${r.type} of storey ${f}`); }));
};
let nPlans = 0, nBuilt = 0, sum = 0;
for (const type of TYPES) for (let F = 1; F <= 3; F++) for (let i = 0; i < 36; i++) {
  const P = P0(type, F, 1 + i % 4, 1 + i % 3, [0, 0, 120, 200, 280][i % 5]), seed = 3000 + i * 53 + F * 17, plan = genPlan(P, seed, i & 3), id = `${type} F${F} seed ${seed}`;
  if (!plan.parti) continue;
  const { W, D, parti } = plan, g = Grade.plan(plan); nPlans++; sum += g.score; seen[parti + F] = (seen[parti + F] || 0) + 1;
  for (const q of g.list) if (q.e) say(`${id} ${parti}: ${Grade.TEXT[q.k]} (storey ${q.f}, ${q.t})`);
  assert.strictEqual(JSON.stringify(genPlan(P, seed, i & 3)), JSON.stringify(plan), id + ': two plans of the same options differ');
  plan.floors.forEach((fl, f) => {
    const rs = fl.rooms; let cells = 0;
    for (const r of rs) { cells += (r.x1 - r.x0) * (r.z1 - r.z0); if (r.x0 < 0 || r.z0 < 0 || r.x1 > W || r.z1 > D || r.x1 - r.x0 < 6 || r.z1 - r.z0 < 6) say(`${id}: a room out of the house or thinner than a body (${r.type}, storey ${f})`); }
    for (let a = 0; a < rs.length; a++) for (let b = a + 1; b < rs.length; b++) if (rs[a].x0 < rs[b].x1 && rs[b].x0 < rs[a].x1 && rs[a].z0 < rs[b].z1 && rs[b].z0 < rs[a].z1) say(`${id}: ${rs[a].type} and ${rs[b].type} overlap on storey ${f}`);
    if (cells !== W * D) say(`${id}: the rooms of storey ${f} cover ${cells} cells of ${W * D}`);
    const st = rs.find(r => r.type === 'stairs'), hub = rs.find(r => r.type === (f ? 'corr' : 'hall') && (!st || r.x0 === st.x0));
    if (F > 1) { if (!st || st.z1 !== D || st.x1 - st.x0 !== 12 || st.z1 - st.z0 < sd2 || st.x0 !== plan.stairs.x0) say(`${id}: the stairwell of storey ${f} does not hold the stairs at the garden wall`); }
    else if (st) say(`${id}: a stairwell in a house of one storey`);
    if (f) for (const r of rs) if ((r.type === 'bath' || r.type === 'wc') && !plan.floors[f - 1].rooms.some(q => ({ bath: 1, wc: 1, kitchen: 1, laundry: 1 })[q.type] && q.x0 < r.x1 - 1 && r.x0 < q.x1 - 1 && q.z0 < r.z1 - 1 && r.z0 < q.z1 - 1)) seen.stack = (seen.stack || 0) + 1;
    if (parti === 'tri') {
      // the bays mirror about the axis of the door: every wall line across the house has its mate, the door stands on the axis, the street face is mirrored
      if (Math.abs(2 * plan.door.x + plan.door.w - 1 - W) > 1) say(`${id}: the front door is off the axis`);
      for (const r of rs) if (r.z0 === 0 && !rs.some(q => q.z0 === 0 && q.x0 === W - r.x1 && q.x1 === W - r.x0)) say(`${id}: the ${r.type} at the street has no mate across the axis (storey ${f})`);
      const face = fl.wins.filter(n => n.ax === 'x' && n.z === 0); for (const n of face) if (!face.some(q => q.x === W - n.x - n.w + 1 && q.w === n.w && q.sill === n.sill && q.h === n.h)) say(`${id}: a window of the street face has no mirror image (storey ${f}, x ${n.x})`);
      if (F === 1 && !(rs.some(r => r.type === 'corr') && rs.some(r => r.type === 'living' && r.z1 === D && r.x0 > 0 && r.x1 < W))) say(`${id}: no sala through to the garden with a night lobby beside it`);
    } else {
      // the hall lies along a side wall from the street; every room of the row shares its wall and has a door in it
      if (!hub || hub.z0 !== 0 || (hub.x0 !== 0 && hub.x1 !== W)) say(`${id}: the hall of storey ${f} does not run along a side wall from the street`);
      else for (const r of rs) if (ROW[r.type] && !(F === 1 && r.type === 'living')) { const line = hub.x0 === 0 ? hub.x1 : hub.x0; if (r.x0 !== line && r.x1 !== line) say(`${id}: the ${r.type} of storey ${f} is not in the row beside the hall`); else if (!fl.doors.some(d => d.ax === 'z' && d.x === line && d.z > r.z0 && d.z + d.w - 1 < r.z1)) say(`${id}: the ${r.type} of storey ${f} has no door to the hall`); }
      if (F === 1 && !rs.some(r => r.type === 'living' && r.x0 === 0 && r.x1 === W && r.z1 === D)) say(`${id}: the hall does not end in a living room across the house`);
    }
  });
  if (i % 6 === 0) { const w = buildHouse(plan, P); walk(w, plan); nBuilt++; }
}
console.log(`${nPlans} plans by a parti, mean score ${(sum / nPlans).toFixed(1)}, ${nBuilt} built and walked: ${JSON.stringify(seen)}`);
for (const k of ['tri1', 'tri2', 'tri3', 'side1', 'side2', 'side3']) if (!(seen[k] >= 5)) say(`the seed hardly ever lays out ${k.slice(0, -1)} of ${k.slice(-1)} storeys (${seen[k] | 0})`);
if (sum / nPlans < 98) say(`mean score ${(sum / nPlans).toFixed(1)} (at least 98)`);
if ((seen.stack | 0) > nPlans * .03) say(`${seen.stack} bathrooms do not stand over a wet room (at most 3 in 100 plans)`);

// 5
{ let old = 0, big = 0;
  for (const type of TYPES) for (let i = 0; i < 30; i++) {
    if (genPlan(P0(type, 1 + i % 3, 3, 2, 160, GH - 1), 500 + i, i & 3).parti) old++;
    for (const P of [P0(type, 1, 5, 2, 0), P0(type, 2, 3, 2, 600), P0(type, 2, 2, 1, 40)]) { const p = genPlan(P, 900 + i, i & 3); if (p.parti && (P.beds === 5 || Math.abs(Math.log(p.area / P.area)) > .35)) big++; }
  }
  if (old) say(`${old} houses of the version before are laid out by a parti: old worlds would be rebuilt`);
  if (big) say(`${big} houses keep a parti that cannot hold what was asked for`);
  console.log('what a parti cannot hold, and every house of the version before, is an ordinary house'); }
console.log(`${bad} problems`);
assert(bad === 0, 'the houses laid out by a parti break their rules');
