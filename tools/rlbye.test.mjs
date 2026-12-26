// A device that is written to over a link of the relay it does not have (any more) says so, and the other side closes its end at once
// (Net.rlIn → rlOut kind 3, src/game/81_net_sync.js). The answer was built without the list of the best brokers and threw before a byte
// went out: the other side kept sending into nothing until its own patience ended.
// Run: node tools/rlbye.test.mjs
import assert from 'node:assert/strict';
import { game } from './gen/load.mjs';
const W = await game(), Net = W.G.Net, sent = [];
Object.assign(Net, { role: 'guest', gid: 'g1', room: 'r', key: null, mqs: [{ ok: true, pub: (t, m) => sent.push([t, m]) }] }); Net.peers.clear();
// a message of the reliable channel (kind 0) of the link 77 of this guest, as rlOut packs it with no key
const g = new TextEncoder().encode('g1'), m = new Uint8Array(1 + 10 + g.length + 4), dv = new DataView(m.buffer); m[0] = 3; m[1] = 0; m[2] = g.length; m.set(g, 3); dv.setUint32(3 + g.length, 77); dv.setUint32(7 + g.length, 5);
await Net.rlIn(m, 0); await new Promise(r => setTimeout(r, 20));
assert.equal(sent.length, 1, 'an answer went out'); assert.equal(sent[0][0], 'r/h', 'to the host');
const b = sent[0][1], o = b[0] === 3 ? 1 : 13; assert.equal(b[0], 3); assert.equal(b[o], 3, 'it says the link is gone'); assert.equal(new DataView(b.buffer, b.byteOffset).getUint32(o + 2 + g.length), 77, 'this very link');
console.log('✓ rlbye: a message over a link that is gone is answered');
