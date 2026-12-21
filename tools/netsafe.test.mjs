// What another device sent is not HTML: node tools/netsafe.test.mjs
// The animal of a player (one of NET_ZOO) was checked wherever a guest or a friend sent it, and taken as it came from the owner of the
// world: in the welcome (`zz`) and in the change of the guest's own animal. The menu prints it into the page, so a changed copy of the
// game that owns a world could put markup of its own, and with it code, into the page of every guest. Rule (docs/ARCHITECTURE.md,
// "Playing together"): a string of another device comes in by one door that knows what it may be (`Net.zIn`: an animal of the list or
// nothing; a name: 24 characters, escaped where it is printed), whoever sent it, the owner included.
//  door:   Net.zIn gives an animal of the list back and nothing for anything else
//  guest:  the owner's change of the guest's animal to something not in the list changes nothing; to another animal, it does
//  label:  a record with a bad animal and a name of markup prints neither as markup
//  source: no line of the game stores an animal of a message past the door
// @parts PART=door,guest,label,source
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert';
import { game, ROOT } from './gen/load.mjs';
const PART = (process.env.PART || 'door,guest,label,source').split(','), BAD = '<img src=x onerror=alert(1)>';
const W = await game(), Net = W.G.Net, ZOO = W.NET_ZOO;
assert.ok(Net && Array.isArray(ZOO) && ZOO.length > 8, 'the game gives Net and NET_ZOO to the test');
if (PART.includes('door')) {
  for (const z of ZOO) assert.strictEqual(Net.zIn(z), z);
  for (const z of [BAD, '', undefined, null, 7, {}, [ZOO[0]], ZOO[0] + ZOO[1], ZOO[0] + '<b>']) assert.strictEqual(Net.zIn(z), '', 'not an animal of the list: ' + String(z));
  console.log('✓ door: an animal of the list comes in, nothing else does');
}
if (PART.includes('guest')) {
  const keep = { ui: Net.ui, w: W.G.Walk.w, pid: Net.pid, z: Net.z, inWorld: Net.inWorld };
  Net.ui = () => {}; W.G.Walk.w = W.G.Walk.w || {}; Net.inWorld = true; Net.pid = 3; Net.z = ZOO[2];
  await Net.guestMsg({}, { t: 'zz', id: 3, z: BAD }); assert.strictEqual(Net.z, ZOO[2], 'a string that is no animal changes nothing');
  await Net.guestMsg({}, { t: 'zz', id: 3, z: ZOO[5] }); assert.strictEqual(Net.z, ZOO[5], 'an animal of the list is taken');
  Net.players.set(4, { id: 4, z: ZOO[1] }); await Net.guestMsg({}, { t: 'zz', id: 4, z: BAD }); assert.strictEqual(Net.players.get(4).z, ''); Net.players.delete(4);
  Net.ui = keep.ui; W.G.Walk.w = keep.w; Net.pid = keep.pid; Net.z = keep.z; Net.inWorld = keep.inWorld;
  console.log('✓ guest: the owner of the world changes a guest\'s animal to an animal only');
}
if (PART.includes('label')) {
  const s = Net.label({ z: BAD, n: BAD, me: {} });
  assert.ok(!s.includes('<'), 'no markup in a label: ' + s); assert.ok(ZOO.includes([...s][0]), 'the label begins with an animal of the list: ' + s);
  console.log('✓ label: a bad animal is replaced, a name of markup is escaped');
}
if (PART.includes('source')) {
  // a handler names the message it got `o`: an animal read from it (`o.z`, `o.zz`) and stored or sent on (`z: …`, `.z = …`) stands on
  // a line that passes it through Net.zIn or Net.zFree
  const flag = l => [...l.matchAll(/(?:\bz: |\.z = )([^,;}]*)/g)].some(m => /\bo\.zz?\b/.test(m[1])) && !/z(In|Free)\(o\.zz?\b/.test(l), bad = [];
  for (const f of fs.readdirSync(path.join(ROOT, 'src/game')).filter(f => /^8\d_/.test(f))) fs.readFileSync(path.join(ROOT, 'src/game', f), 'utf8').split('\n').forEach((l, i) => { if (flag(l)) bad.push(`${f}:${i + 1}: ${l.trim().slice(0, 120)}`); });
  assert.deepStrictEqual(bad, [], 'an animal of a message is stored past Net.zIn');
  assert.ok(flag('    this.pid = o.id; this.z = o.zz || this.myZ();') && flag("    if (o.id === this.pid) this.z = o.z; else pl.z = Net.zIn(q.z);") && !flag('    this.z = this.zIn(o.zz) || this.myZ();'), 'the check itself finds the two lines this test was written for');
  console.log('✓ source: no animal of a message is stored past the door');
}
console.log('OK netsafe');
