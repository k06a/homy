// The frame rate controller (Quality.tick, src/game/69_quality.js) on simulated displays, in a Node vm (no page, no GPU): every frame lasts
// what the display model says for the quality of that moment, and the controller sees only the rate, as in a browser.
//   node tools/fps.test.mjs
// Anton (2026-12-02): why 30 fps and not 60 — Hold 60, a frame of 4.3 ms, the rate held at 30 by the browser (Safari Low Power Mode,
// Chrome Energy Saver), and the controller had lowered the picture from Q5 to Q2 for nothing. The rule: the quality is spent only where it buys
// frames. A ceiling the quality does not move is found within seconds and the picture goes back; a frame that really is too heavy still
// lowers the quality until it fits.
import { game } from './gen/load.mjs';
let fail = 0; const ok = (c, m) => { console.log((c ? '✓ ' : '✗ ') + m); if (!c) fail++; };
// sec seconds of frames; ms(q) — how long a frame lasts at quality q (display, browser and GPU together)
async function run(name, ms, sec, o = {}) {
  const W = await game(), Q = W.Quality;
  W.ctx.document = { hidden: false };
  W.Game.state = 'walk'; W.Walk.w = { inf: true, _idle: true, fogR: 600, mem: () => 0 }; W.Walk.cam = { eye: [0, 0, 0], f: [0, 0, 1] };
  Q.lock = null; Q.ms = o.work != null ? o.work : 4.3; Q.min = o.hold || 60; Q.q = o.q0 != null ? o.q0 : 5; Q.keep = Q.q; Q.vr = false;
  Q.rb = o.rb0 || 1; if (o.mcap != null) Q.mcap = o.mcap; if (o.pre) o.pre(Q, W);
  let t = 1000; const qs = [];
  for (let f = 0; t < 1000 + sec * 1000; f++) { const d = ms(Q.cur(), t, Q); t += d; if (o.move) W.Walk.cam.eye[0] += .2; if (o.each) o.each(Q, t); Q.tick(t, d / 1000); if (f % 30 === 0) qs.push([+(t / 1000).toFixed(1), +Q.cur().toFixed(2), Q.fps | 0]); }
  return { Q, qs, end: Q.cur(), name };
}
// the browser holds the frames at 30 whatever they cost (here 4.3 ms of work)
{
  const r = await run('cap30', () => 1000 / 30, 120);
  ok(r.end >= 5, `a browser that holds 30 fps keeps the quality (Q ${r.end.toFixed(2)}, started at 5; minimum on the way ${Math.min(...r.qs.map(x => x[1])).toFixed(2)})`);
  ok(Math.abs(r.Q.lim - 30) < 1.5, `the ceiling is found: ${r.Q.lim.toFixed(1)} fps, target ${r.Q.target().toFixed(1)}`);
  ok(Math.min(...r.qs.map(x => x[1])) >= 3.8, 'at most two steps down on the way to finding it');
}
// the same, after the old controller had already left the quality at 2 (Anton's screenshot): the light frame climbs back up under the ceiling,
// a heavy one (12 ms of work, over 60% of a 60 fps frame) stays where it was
{
  const a = await run('cap30low', () => 1000 / 30, 120, { q0: 2 }), b = await run('cap30heavy', () => 1000 / 30, 120, { q0: 2, work: 12 });
  ok(a.end >= 5 && Math.abs(a.Q.lim - 30) < 1.5, `from Q2 with 4.3 ms of work the quality climbs back (Q ${a.end.toFixed(2)})`);
  ok(Math.abs(b.end - 2) < .01, `with 12 ms of work it stays at Q2 (Q ${b.end.toFixed(2)}): the ceiling may go any moment`);
}
// the same browser at a vsync of 60 with plenty of room: no ceiling, the quality stays and grows
{
  const r = await run('free60', () => 1000 / 60, 60);
  ok(!r.Q.lim && r.end >= 5, `a 60 Hz display with room to spare: no ceiling, Q ${r.end.toFixed(2)}`);
}
// the GPU really is too slow: the frame lasts as long as its pixels take (pixels double every 3 steps of q, squared for the area)
{
  const gpu = q => Math.max(1000 / 60, 9 * Math.pow(2, 2 * (q - 3) / 3));
  const r = await run('gpu', gpu, 120);
  ok(!r.Q.lim && r.end < 5 && gpu(r.end) <= 1000 / (60 * .85), `a GPU that cannot draw Q5 at 60 still lowers the quality until it fits (Q ${r.end.toFixed(2)}, frame ${gpu(r.end).toFixed(1)} ms)`);
}
// a ceiling that goes away (the charger is plugged in after a minute): the target goes back to 60
{
  const r = await run('unplug', (q, t) => t < 61000 ? 1000 / 30 : 1000 / 60, 120);
  ok(!r.Q.lim && r.Q.target() === 60 && r.end >= 5, `the ceiling ends when the rate rises past it (target ${r.Q.target()}, Q ${r.end.toFixed(2)})`);
}
// ----- the reach: the distance is a second thing the frame buys (Quality.rb) -----
// a device whose memory holds the quality at 2, with frames to spare, the player on the move: the view grows as far as the world is ever shown
{
  const r = await run('reach', () => 1000 / 60, 150, { q0: 2, mcap: 2, move: 1 });
  ok(Math.abs(r.end - 2) < .01 && r.Q.far() >= r.Q.VMAX * .99, `the memory holds Q${r.end.toFixed(1)} (a view of ${Math.round(r.Q.view())}); the frames to spare carry the view to ${Math.round(r.Q.far())} while the player moves`);
}
// the distance has a price in frames on this device (past a reach of 8 a frame lasts 22 ms): the reach settles under it, the quality is not touched
{
  const r = await run('reachcost', (q, t, Q) => Q.rb > 8 ? 22 : 1000 / 60, 150, { q0: 2, mcap: 2, move: 1 });
  ok(r.Q.rb > 4 && r.Q.rb <= 8.01 && Math.abs(r.end - 2) < .01 && r.Q.downs === 0, `a reach that costs frames past ×8 settles at ×${r.Q.rb.toFixed(2)}, and the quality was never lowered for it (Q ${r.end.toFixed(2)}, ${r.Q.downs} steps down)`);
}
// from a low start with all the room: the distance first (to RB0), then the quality
{
  let at = null; const r = await run('reachfirst', () => 1000 / 60, 60, { q0: 1, each: Q => { if (at == null && Q.q > 1) at = Q.rb; } });
  ok(at != null && at >= r.Q.RB0 * .99 && r.end > 1, `the frames to spare go into the distance first: the quality took its first step at a reach of ×${at == null ? '?' : at.toFixed(2)} (RB0 ${r.Q.RB0}), and is at Q${r.end.toFixed(1)} now`);
}
// the memory is over: the reach gives back before the quality does
{
  const r = await run('reachmem', () => 1000 / 60, 2.5, { q0: 3, rb0: 8, pre: (Q, W) => { W.Mem.over = () => 1.1; } });
  ok(r.Q.rb <= 4.01 && Math.abs(r.end - 3) < .01, `over the memory the reach is halved first (×${r.Q.rb.toFixed(2)}), the quality stays (Q ${r.end.toFixed(2)})`);
}
// a GPU too slow for the quality: the reach is gone before the quality goes down, and the quality still finds its level
{
  const gpu = q => Math.max(1000 / 60, 9 * Math.pow(2, 2 * (q - 3) / 3));
  const r = await run('reachgpu', gpu, 120, { rb0: 4 });
  ok(r.Q.rb < 1.5 && r.end < 5 && gpu(r.end) <= 1000 / (60 * .85), `a frame too heavy at Q5: the reach went first (×${r.Q.rb.toFixed(2)}), then the quality found its level (Q ${r.end.toFixed(2)})`);
}
// THE PIXELS ARE THE PLAYER'S, THE DISTANCE IS THE CONTROLLER'S (the slider Resolution ↔ FPS). A phone of 440×796 page pixels, three
// screen pixels to each (1320×2388): the report of 2026-12-21 had it at 264×478 with 60 frames a second of 2 ms of work each.
{
  const W = await game(), Q = W.Quality, R = W.Render, M = W.Mem, C = W.ctx, was = { w: C.innerWidth, h: C.innerHeight, d: C.devicePixelRatio, over: M.over, cost: R.cost, pk: Q.pk, lock: Q.lock, vr: Q.vr };
  const win = C.window || C; C.innerWidth = 440; C.innerHeight = 796; win.devicePixelRatio = C.devicePixelRatio = 3; Q.lock = null; Q.vr = false; Q.pk = 0; M.over = () => .3; W.Store && 0;
  const S = R.scr();
  ok(S[0] === 1320 && S[1] === 2388, `(test) the screen of the phone: ${S[0]}×${S[1]}`);
  ok(Q.kd() === 2 && Q.size().join('×') === '660×1194', `untouched, the slider stands at two screen pixels a game pixel on this phone: ${Q.size().join('×')} (a game pixel about ${Q.RES_CSS} pixels of the page)`);
  win.devicePixelRatio = C.devicePixelRatio = 1; C.innerWidth = 1920; C.innerHeight = 1080; ok(Q.kd() === 1 && Q.size().join('×') === '1920×1080' && Q.kmax() === 6, `on a monitor of 1920×1080 it stands at the screen's own pixels, and the slider has ${Q.kmax()} steps`);
  win.devicePixelRatio = C.devicePixelRatio = 3; C.innerWidth = 440; C.innerHeight = 796;
  ok(Q.kmax() === 7, `the slider of the phone has ${Q.kmax()} steps, the coarsest ${Q.size(Q.kmax()).join('×')}`);
  const sizes = []; for (let k = 1; k <= Q.kmax(); k++) sizes.push(Q.size(k)[0] * Q.size(k)[1]);
  ok(sizes.every((v, i) => !i || v < sizes[i - 1]), `every step towards FPS draws fewer pixels: ${sizes.map(v => Math.round(v / 1000) + 'k').join(' > ')}`);
  const p0 = Q.px(0), p8 = Q.px(8), v0 = (Q.q = 0, Q.view()), v8 = (Q.q = 8, Q.view());
  ok(p0 === p8 && v8 > v0 * 10, `the quality the controller moves is the distance alone: the same pixels at Q0 and Q8 (${Math.round(p0)} across), the view ${Math.round(v0)} and ${Math.round(v8)} cells`);
  R.cost = px => 3e6 * Math.pow(1320 / px, -2) * 10;   // (a picture of the screen's own pixels: 30 MB)
  ok(Q.pick(4) === 4 && Q.k() === 4 && Q.size().join('×') === '330×597', `the player's choice is taken: ${Q.size().join('×')}`);
  ok(R.plan(S[0], S[1], Q.px())[0] === 4, 'and it is the picture the renderer plans');
  M.over = () => 1.3; ok(Q.pick(1) === 1 && Q.k() === 1 && Q.size().join('×') === '1320×2388', `the choice is taken as it is, no weighing of the memory refuses it: ${Q.size().join('×')} with the budget at ×1.3`);
  Object.assign(C, { innerWidth: was.w, innerHeight: was.h }); win.devicePixelRatio = C.devicePixelRatio = was.d; M.over = was.over; R.cost = was.cost; Q.pk = was.pk; Q.lock = was.lock; Q.vr = was.vr;
}
// one control over the trade: the row of the slider shows the size on its left and the measured rate on its right, and no slider of a rate to hold stands beside it
{
  const fs = await import('node:fs'), src = fs.readFileSync(new URL('../src/game/70_walk_build.js', import.meta.url), 'utf8'), q = fs.readFileSync(new URL('../src/game/69_quality.js', import.meta.url), 'utf8');
  const row = src;
  const a = row.indexOf('data-rv="res"'), b = row.indexOf('data-rng="res"'), c = row.indexOf('data-rv="resf"');
  ok(a > 0 && a < b && b < c, 'the row of the slider: the size of the picture, the slider, the frames a second');
  ok(!/data-rng="fps"|'fps', 0, Quality\.stops/.test(src) && !/Hold FPS/.test(src), 'the menu has no slider of a rate to hold');
  ok(!/store\.get\('fps'/.test(q), 'a rate stored by an older build no longer acts');
  const W = await game(); ok(W.Quality.HOLD === 30 && typeof W.Quality.seen === 'number', `the controller's floor is ${W.Quality.HOLD} frames a second, the measured rate is kept for the row (Quality.seen)`);
}
// the memory is over with the distance already given back: the pixels stay the player's all the same
{
  const r = await run('resmem', () => 1000 / 60, 8, { q0: 0, rb0: 1, pre: (Q, W) => { W.Mem.over = () => 1.1; Q.pk = 1; W.ctx.innerWidth = 440; W.ctx.innerHeight = 796; (W.ctx.window || W.ctx).devicePixelRatio = W.ctx.devicePixelRatio = 3; } });
  ok(r.Q.pk === 1 && r.Q.k() === 1 && r.Q.size().join('×') === '1320×2388', `over the budget at Q0 for 8 s the picture is still the one chosen (${r.Q.size().join('×')})`);
  r.Q.pk = 0;
}
// a frame too heavy for the rate: the controller gives the distance back and leaves the player's pixels alone
{
  const heavy = (q, t, Q) => Math.max(1000 / 60, 12 * Math.pow(2, q / 4));
  const r = await run('resfps', heavy, 90, { q0: 5, pre: (Q, W) => { W.Mem.over = () => .3; Q.pk = 2; W.ctx.innerWidth = 440; W.ctx.innerHeight = 796; (W.ctx.window || W.ctx).devicePixelRatio = W.ctx.devicePixelRatio = 3; } });
  ok(r.end < 5 && r.Q.k() === 2, `a frame too heavy at Q5: the distance went down (Q ${r.end.toFixed(2)}), the pixels stayed the player's (1/${r.Q.k()})`);
  r.Q.pk = 0;
}
console.log(fail ? `${fail} failed` : 'all passed'); process.exit(fail ? 1 : 0);
