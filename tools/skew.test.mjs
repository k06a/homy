// A guest knows the owner's clock whatever the way did to single messages: node tools/skew.test.mjs
// The owner sends its clock every two seconds, and a guest keeps the difference to its own (Radio.skew): the radio of a car plays the
// same bar on both devices and a horn lasts as long as it was held. A message that was late (a long frame on either side, a relay,
// a phone that slept for a second) took the clock with it: the difference jumped by the whole delay, and the next one jumped back.
// Rule (docs/ARCHITECTURE.md, "Playing together"): a message can only be late, never early, so the least delayed of the last
// messages tells the clock (the clock filter of NTP, the least of a window), and one late message changes nothing.
import assert from 'node:assert';
import { game } from './gen/load.mjs';
const W = await game(), Net = W.G.Net, Radio = W.G.Radio;
assert.ok(Net && Radio && typeof Net.skewIn === 'function', 'the game gives Net.skewIn and Radio to the test');
const role = Net.role, peers = Net.peers; Net.role = 'guest'; Net.peers = new Map();
const OFF = 5000;   // the owner's clock is 5 s ahead of the guest's
const send = late => Net.skewIn(Date.now() + OFF - late);
let worst = 0, n = 0;
const look = t => { const e = Math.abs(Radio.skew - OFF); if (e > worst) worst = e; assert.ok(e < 120, t + ': the clock is off by ' + Math.round(e) + ' ms'); n++; };
Net.skewIn(Date.now() + OFF - 20, 1); look('the first message, 20 ms on the way');
for (let i = 0; i < 40; i++) { send(i % 7 === 3 ? 2600 : i % 5 === 1 ? 400 : 20 + (i * 37) % 60); look('message ' + i + (i % 7 === 3 ? ' (2.6 s late)' : '')); }
/* a clock that was really set anew (the owner's device corrected its time) is followed within a window of messages */
for (let i = 0; i < 20; i++) Net.skewIn(Date.now() + OFF - 3000 - 20);
assert.ok(Math.abs(Radio.skew - (OFF - 3000)) < 120, 'a clock set 3 s back is followed: ' + Math.round(Radio.skew));
/* and a join (hard) takes the clock at once */
Net.skewIn(Date.now() + 100 - 20, 1); assert.ok(Math.abs(Radio.skew - 100) < 120, 'a join takes the clock at once');
Net.role = role; Net.peers = peers; Radio.skew = 0;
console.log('skew: ok, ' + n + ' messages with late ones among them, the clock never off by more than ' + Math.round(worst) + ' ms');
