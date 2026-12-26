// The living world (cars, people, animals: Ent.pack) is saved by the last word: a save asked for while the slow store still writes the one
// before is not lost, it goes in after it (75_save.js Save.ent; ARCHITECTURE "The last save wins"). Before, it returned at once: a car that a
// tow truck had just lifted stood on the road again after a reload.
// Run: node tools/entsave.test.mjs
import assert from 'node:assert/strict';
import { game } from './gen/load.mjs';
const W = await game({ patch: s => s.replace('\n;globalThis.__W = {', '\n;globalThis.__T = { DB, Ent, store, Save, Walk, Game };globalThis.__W = {') }), { DB, Ent, store, Save, Walk, Game } = W.ctx.__T;
const fast = new Map(), slow = new Map(), open = []; let n = 0;
store.get = (k, d) => fast.has(k) ? fast.get(k) : d; store.set = (k, v) => { fast.set(k, v); }; store.del = k => { fast.delete(k); };
DB.put = (id, d) => new Promise(r => open.push(() => { slow.set(id, d); r(); }));   // a store that answers when it is told to
Ent.pack = () => ({ n: ++n });
Walk.w = { inf: true }; Game.state = 'walk'; Save.id = 'a';
const turn = async () => { open.shift()(); await new Promise(r => setImmediate(r)); };

Save.ent(); assert.equal(open.length, 1, 'the first save is on its way');
Save.ent(); Save.ent();
assert.equal(open.length, 1, 'one write at a time');
assert.equal(fast.get('ent.a').n, 3, 'the quick store has the last word at once');
await turn(); assert.equal(slow.get('a.e').n, 1); assert.equal(open.length, 1, 'the last word follows, the one between is left out');
await turn(); assert.equal(slow.get('a.e').n, 3, 'and the slow store has it too'); assert.equal(open.length, 0); assert.equal(Save.entBusy, false);
Save.ent(); assert.equal(open.length, 1, 'then as before'); await turn(); assert.equal(slow.get('a.e').n, 4);

// two worlds: each has its own last word; a world that was deleted meanwhile does not come back
Save.ent(); Save.id = 'b'; Save.ent(); await turn(); await turn(); assert.equal(slow.get('a.e').n, 5); assert.equal(slow.get('b.e').n, 6);
Save.ent(); Save.ent(); Save.forget('b'); await turn(); assert.equal(open.length, 0, 'nothing is written for a world that is gone');
console.log('✓ entsave: the last save of the living world is never lost');
process.exit(0);
