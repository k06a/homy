// The animals of the household are the same on every device of a shared world (Net.faOut, Net.faIn, src/game/81_net_sync.js), no browser:
// node tools/netpet.test.mjs
// 1. a pet that came to be after the guest had joined (the pets of a new home settle when the ground of the lot has come; an animal put
//    from the catalog during the game) stands at the guest's too, as an animal of the household, in its own colours;
// 2. it is the same animal in the next rows, never a second one;
// 3. an animal of the household that left the list of this device (its player rides it) does not come back by the rows of another device
//    that still has it; a new world begins with a clean memory;
// 4. what is not a list of colours and materials is not taken for one.
// Why: rows with an unknown animal of the household were left out, since such animals come with the world as the guest joins. On a slow
// device the guest joined first, and never saw the cat and the dog (tools/net.test.mjs red on three runs of three).
import assert from 'node:assert/strict';
import { game } from './gen/load.mjs';
let ok = 0; const pass = t => console.log('ok ' + ++ok + ' ' + t);
const device = async pid => {
  const W = await game(), { Net, Walk, Fauna, Lib, Leash } = W.G, w = {};
  const cat = { id: 'pet_cat', state: 2, meta: { animal: { move: 'walk' }, slots: [['fur', '#111111', 1], ['eyes', '#22aa22', 0]] } }; Lib.byId.pet_cat = cat;
  Walk.w = w; Walk.p = { x: 0, y: 0, z: 0 }; Fauna.w = w; Fauna.list = []; Fauna.pending = null; Fauna.on = () => true; Fauna.loaded = () => true; Leash.c = null; Leash.netIn = () => {}; Leash.netFl = () => 0;
  Fauna.make = (it, x, y, z, yaw, slots, own) => { const c = { it, x, y, z, yaw, own: own ? 1 : 0, nid: 0, tx: x, ty: y, tz: z, inst: { slots: slots || it.meta.slots.map(s => [s[1], s[2]]) } }; Fauna.list.push(c); return c; };
  Net.pid = pid; Net.role = pid ? 'guest' : 'host'; const far = { to: [0, 0, 0, 0] }; Net.players = new Map([[1 - pid, far]]); const out = [];
  Net.castRows = (r, a, b, d, o) => out.push(o); Net.peers = new Map([['host', { open: 1 }]]); Net.tx = (P, o) => out.push(o);
  let t = 1e6; const rows = () => { out.length = 0; Net.faT = 0; for (const c of Fauna.list) c.faO = 0; Net.faOut(t += 1000); const r = JSON.parse(JSON.stringify(out)).flatMap(o => o.r); assert.equal(r.length, Fauna.list.length, 'every animal has its row'); return r; };
  return { Net, Walk, Fauna, cat, rows };
};
const H = await device(0), G = await device(1);
const put = (D, nid, x, slots) => { const c = D.Fauna.make(D.cat, x, 5, 3, 0, slots, true); c.nid = nid; return c; };
put(H, 77, 4); const red = [['#ff0000', 1], ['#22aa22', 0]]; put(H, 78, 9, red);
G.Net.faIn(H.rows(), 0);
assert.deepEqual(G.Fauna.list.map(c => [c.nid, c.own, c.x]), [[77, 1, 4], [78, 1, 9]], 'the pets of the household came to the guest');
assert.deepEqual(JSON.parse(JSON.stringify(G.Fauna.list.map(c => c.inst.slots))), [[['#111111', 1], ['#22aa22', 0]], red], 'in their own colours'); pass('pets that settle after the guest joined stand at the guest\'s too');
G.Net.faIn(H.rows(), 0); assert.equal(G.Fauna.list.length, 2); pass('the next rows are of the same animals');
{ const c = put(G, 90, 12); H.Net.faIn(G.rows(), 1); assert.deepEqual(H.Fauna.list.map(c => c.nid), [77, 78, 90], 'an animal the guest put stands at the owner\'s'); pass('and the other way round');
  G.Net.faOut(9e6); G.Fauna.list.splice(G.Fauna.list.indexOf(c), 1); G.Net.faIn(H.rows(), 0); assert.ok(!G.Fauna.list.some(c => c.nid === 90), 'the animal its player rides came back beside the rider'); pass('an animal that left this device does not come back by the rows of another');
  const w = {}; G.Walk.w = w; G.Fauna.w = w; G.Fauna.list = []; G.Net.faIn(H.rows(), 0); assert.equal(G.Fauna.list.length, 3); pass('a new world begins with a clean memory'); }
let tried = 0; for (const bad of ['x', [['red', 1], ['#22aa22', 0]], [['#ff0000', 1]], [['#ff0000', 'a'], ['#22aa22', 0]], [['#ff0000"><b>', 1], ['#22aa22', 0]], [null, null]]) {
  const r = H.rows().slice(0, 1); r[0][0] = 1000 + tried++; r[0][12] = bad; const n = G.Fauna.list.length; assert.equal(G.Net.faIn(r, 0).length, 0, 'a row with ' + JSON.stringify(bad) + ' is not taken'); assert.equal(G.Fauna.list.length, n); }
pass('what is no list of colours is not taken'); console.log('netpet: ok'); process.exit(0);
