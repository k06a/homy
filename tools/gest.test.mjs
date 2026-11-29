// Gesture recognizers (src/game/76_gest.js) on a scripted clock: node tools/gest.test.mjs
import fs from 'node:fs';
import assert from 'node:assert';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
let T = 0; const now = () => T;
const src = fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), '../src/game/76_gest.js'), 'utf8');
const { GTap, GPan, GZoom, GHold, Gestures } = new Function('now', src + '; return { GTap, GPan, GZoom, GHold, Gestures };')(now);
const make = () => {
  const log = [], tap = new GTap({ taps: 2 }), walk = new GPan({ hand: 'left' }), turn = new GPan({ hand: 'right' }), zoom = new GZoom();
  const G = new Gestures().add(tap, zoom, walk, turn);
  for (const g of [walk, turn]) G.requireToFail(g, tap).requireToFail(g, zoom);
  G.requireToFail(zoom, tap);
  tap.onEnded = () => log.push('tap2');
  walk.onBegan = () => log.push('walk+'); walk.onEnded = () => log.push('walk-'); walk.onCancelled = () => log.push('walk x');
  turn.onBegan = () => log.push('turn+'); turn.onEnded = () => log.push('turn-'); turn.onCancelled = () => log.push('turn x');
  zoom.onBegan = () => log.push('zoom+'); zoom.onChanged = k => { zoom.k = k; }; zoom.onEnded = () => log.push('zoom-');
  const L = { hand: 'left' }, R = { hand: 'right' };
  const step = ms => { T += ms; G.tick(ms / 1000, T); };
  const quick = p => { G.down(p, T); G.move(p, [0, 0, 0]); step(50); G.up(p, T); step(100); };
  return { G, log, L, R, step, quick, zoom };
};
{ // two quick pinches, also by different hands; one alone or two far apart in time do nothing
  const { log, L, R, quick, step } = make();
  quick(R); assert.deepEqual(log, []); quick(R); assert.deepEqual(log, ['tap2']);
  quick(L); quick(R); assert.deepEqual(log, ['tap2', 'tap2']);
  quick(R); step(700); quick(R); assert.deepEqual(log, ['tap2', 'tap2']);
}
{ // a drag begins once the hand leaves the tap's range; a pinch held still is neither a tap nor a drag
  const { G, log, L, step } = make();
  G.down(L, T); G.move(L, [0, 0, 0]); step(16); G.move(L, [0, 0, -.01]); step(16); assert.deepEqual(log, []);
  G.move(L, [0, 0, -.05]); step(16); assert.deepEqual(log, ['walk+']); G.up(L, T); assert.deepEqual(log, ['walk+', 'walk-']);
  G.down(L, T); G.move(L, [0, 0, 0]); step(600); G.up(L, T); assert.deepEqual(log, ['walk+', 'walk-']);
}
{ // a double tap of the other hand while walking is still a double tap: no zoom, the walk goes on
  const { G, log, L, R, step, quick } = make();
  G.down(L, T); G.move(L, [0, 0, 0]); step(16); G.move(L, [0, 0, -.05]); step(16);
  quick(R); quick(R); assert.deepEqual(log, ['walk+', 'tap2']);
}
{ // the second hand pinches and stays: the zoom begins, the walk is cancelled and stays out until that hand lifts
  const { G, log, L, R, step, zoom } = make();
  G.down(L, T); G.move(L, [0, 0, 0]); step(16); G.move(L, [0, 0, -.05]); step(16);
  G.down(R, T); G.move(R, [.3, 0, 0]); step(16); assert.deepEqual(log, ['walk+']);
  step(400); assert.deepEqual(log, ['walk+', 'zoom+', 'walk x']);
  G.move(R, [.6, 0, 0]); step(16); assert.ok(Math.abs(zoom.k - .6021 / .3041) < .01);
  G.up(R, T); G.move(L, [0, 0, -.07]); step(16); G.up(L, T); assert.deepEqual(log, ['walk+', 'zoom+', 'walk x', 'zoom-']);
  G.down(L, T); G.move(L, [0, 0, 0]); step(16); G.move(L, [0, 0, -.05]); step(16); assert.equal(log.at(-1), 'walk+');
}
{ // a pointer that vanished is not a tap; a hold begins after its time and fails when the hand wanders off
  const { G, log, R, step, quick } = make();
  quick(R); G.down(R, T); G.move(R, [0, 0, 0]); step(50); G.drop(R); assert.deepEqual(log, []);
  const H = new Gestures(), hold = new GHold(), hl = []; H.add(hold); hold.onBegan = () => hl.push('hold+'); hold.onEnded = () => hl.push('hold-');
  const p = { hand: 'left' }; H.down(p, T); H.move(p, [0, 0, 0]); T += 300; H.tick(.3, T); assert.deepEqual(hl, []); T += 300; H.tick(.3, T); H.up(p, T); assert.deepEqual(hl, ['hold+', 'hold-']);
  H.down(p, T); H.move(p, [0, 0, 0]); H.move(p, [.1, 0, 0]); T += 600; H.tick(.6, T); H.up(p, T); assert.deepEqual(hl, ['hold+', 'hold-']);
}
console.log('gestures: ok');
