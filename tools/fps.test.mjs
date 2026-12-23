// The frame rate controller (Quality.tick, src/game/69_quality.js) on simulated displays, in a Node vm (no page, no GPU): every frame lasts
// what the display model says for the quality of that moment, and the controller sees only the rate, as in a browser.
//   node tools/fps.test.mjs
// The law (2026-12-21): on a flat screen the distance is not a lever of the frame rate. The world is shown as far as it is ever shown, only
// the memory holds it lower, and what a frame costs is the player's to choose with the pixels. A headset keeps the old law: its rate
// is held by the quality (a frame that is too heavy lowers it until it fits).
import { game } from './gen/load.mjs';
let fail = 0; const ok = (c, m) => { console.log((c ? '✓ ' : '✗ ') + m); if (!c) fail++; };
// sec seconds of frames; ms(q) — how long a frame lasts at quality q (display, browser and GPU together)
async function run(name, ms, sec, o = {}) {
  const W = await game(), Q = W.Quality;
  W.ctx.document = { hidden: false };
  W.Game.state = 'walk'; W.Walk.w = { inf: true, _idle: o.busy ? false : true, fogR: 600, mem: () => 0 }; W.Walk.cam = { eye: [0, 0, 0], f: [0, 0, 1] };
  Q.lock = null; Q.ms = o.work != null ? o.work : 4.3; Q.min = o.hold || 60; Q.q = o.q0 != null ? o.q0 : 5; Q.keep = Q.q; Q.vr = !!o.vr; W.VR.mode = o.vr ? 'xr' : ''; Q.mcap = 99; Q.rcap = 1e9; Q.mS = null; Q.mDeaf = 0; Q.mdw = 120000; Q.mP = 0; Q.cap = 99; Q.downs = 0; Q.lim = 0; Q.best = 0;
  Q.rb = o.rb0 || 1; if (o.mcap != null) Q.mcap = o.mcap; if (o.pre) o.pre(Q, W);
  let t = 1000; const qs = [];
  for (let f = 0; t < 1000 + sec * 1000; f++) { const d = ms(Q.cur(), t, Q); t += d; if (o.move) W.Walk.cam.eye[0] += .2; if (o.each) o.each(Q, t); Q.tick(t, d / 1000); if (f % 30 === 0) qs.push([+(t / 1000).toFixed(1), +Q.cur().toFixed(2), Q.fps | 0]); }
  return { Q, qs, end: Q.cur(), name };
}
// a flat screen whose frames are heavy (10 a second whatever the distance): the distance goes to its end all the same
{
  const r = await run('flatheavy', () => 100, 60);
  ok(r.end === r.Q.QMAX && r.Q.far() >= r.Q.VMAX * .99 && r.Q.downs === 0, `at 10 frames a second the view still goes to its end (Q ${r.end.toFixed(1)}, ${Math.round(r.Q.far())} cells), no step down`);
  ok(Math.min(...r.qs.map(x => x[1])) >= 5, 'and never went under where it started');
}
// a browser that holds 30 frames, a display of 60 with room: the same end
{
  const a = await run('cap30', () => 1000 / 30, 40, { q0: 2 }), b = await run('free60', () => 1000 / 60, 40, { q0: 0 });
  ok(a.end === a.Q.QMAX && b.end === b.Q.QMAX, `from Q2 at 30 frames and from Q0 at 60 the distance is whole within 40 s (Q ${a.end.toFixed(1)}, Q ${b.end.toFixed(1)})`);
}
// the GPU really is too slow: the frame lasts as long as its pixels take (pixels double every 3 steps of q, squared for the area)
{
  const gpu = q => Math.max(1000 / 60, 9 * Math.pow(2, 2 * (q - 3) / 3));
  const r = await run('gpu', gpu, 120, { vr: 1 });
  ok(r.end < 5 && gpu(r.end) <= 1000 / (60 * .85), `in a headset a GPU that cannot draw Q5 at 60 still lowers the quality until it fits (Q ${r.end.toFixed(2)}, frame ${gpu(r.end).toFixed(1)} ms)`);
}
// ----- the reach: the distance is a second thing the frame buys (Quality.rb) -----
// a device whose memory holds the quality at 2, with frames to spare, the player on the move: the view grows as far as the world is ever shown
{
  const r = await run('reach', () => 1000 / 60, 150, { q0: 2, mcap: 2, move: 1 });
  ok(Math.abs(r.end - 2) < .01 && r.Q.far() >= r.Q.VMAX * .99, `the memory holds Q${r.end.toFixed(1)} (a view of ${Math.round(r.Q.view())}); the reach carries the view to ${Math.round(r.Q.far())} while the player moves`);
}
// the memory is over: the reach gives back before the quality does
{
  const r = await run('reachmem', () => 1000 / 60, 2.5, { q0: 3, rb0: 8, pre: (Q, W) => { W.Mem.over = () => 1.1; } });
  ok(r.Q.rb <= 4.01 && Math.abs(r.end - 3) < .01, `over the memory the reach is halved first (×${r.Q.rb.toFixed(2)}), the quality stays (Q ${r.end.toFixed(2)})`);
}
// a phone at the bottom of its ladder with the count at 92% of the budget: the distance still goes to its end (it is cheap in memory); at 97% it waits
{
  const a = await run('rise92', () => 1000 / 60, 90, { q0: 0, pre: (Q, W) => { W.Mem.over = () => .92; } }), b = await run('rise97', () => 1000 / 60, 30, { q0: 3, pre: (Q, W) => { W.Mem.over = () => .97; } });
  ok(a.Q.far() >= a.Q.VMAX * .99, `with the count at 92% the view grows to its end from Q0 (${Math.round(a.Q.far())} cells)`);
  ok(Math.abs(b.end - 3) < .01 && b.Q.rb === 1, `at 97% nothing more is asked for (Q ${b.end.toFixed(1)}, reach ×${b.Q.rb.toFixed(2)})`);
}
// an overrun of a few per cent that one step down cures, on a world that gives the memory back only once the view has come in:
// one step is taken, not four
{
  let W0; const r = await run('lag', () => 1000 / 60, 60, { q0: 4, mcap: 4, rb0: 25, pre: (Q, W) => { W0 = W; W.Walk.w.fogR = 60000; W.Mem.over = () => W.Walk.w.fogR > 35000 ? 1.01 : .9; } });
  ok(Math.abs(r.Q.rb - 12.5) < .01, `the reach is halved once and the count is read again when the view has come in (×${r.Q.rb.toFixed(2)} of 25, view ${Math.round(W0.Walk.w.fogR)})`);
}
// a count that is over whatever the distance (what the phone holds anyway fills its bound): the step that gave nothing back is undone
{
  const r = await run('deaf', () => 1000 / 60, 100, { q0: 4, mcap: 4, rb0: 25, pre: (Q, W) => { W.Walk.w.fogR = 60000; W.Mem.over = () => 1.02 - (60000 - W.Walk.w.fogR) * 1e-7; } });
  ok(r.Q.far() >= r.Q.VMAX * .99 && Math.abs(r.end - 4) < .01, `an overrun the distance does not cure leaves the distance whole (${Math.round(r.Q.far())} cells, Q ${r.end.toFixed(1)}) and the guard waits (${Math.round(r.Q.mdw / 1000)} s next)`);
}
// nothing farther is asked for while the land is being made; at rest it is, on a small device as on any other (the worker's queue
// keeps the near work first: tools/shares.test.mjs)
{
  const small = (Q, W) => { W.Mem.small = () => true; }, big = (Q, W) => { W.Mem.small = () => false; };
  const a = await run('one', () => 1000 / 60, 60, { q0: 4, pre: small }), b = await run('busy', () => 1000 / 60, 30, { q0: 5, busy: 1, pre: big }), c = await run('rest', () => 1000 / 60, 30, { q0: 5, pre: big });
  ok(a.end <= 4 && a.Q.far() >= a.Q.VMAX * .99, `a small device at rest: the quality stays within 4 (Q ${a.end.toFixed(1)}) and the reach carries the view to its end (${Math.round(a.Q.far())} cells)`);
  ok(b.end === 5 && b.Q.rb === 1, `while the land is being made nothing farther is asked for (Q ${b.end.toFixed(1)}, ×${b.Q.rb})`);
  ok(c.end > 5, `at rest it is (Q ${c.end.toFixed(1)})`);
}
// a flight over a town whose count climbs far past the budget (the phone of 2026-12-23: 116 MB to 412 of 260 at the default
// picture): the near world is drawn in step by step to its floor within 20 s; an overrun of 5% leaves it whole; a new world starts whole
{
  let o = 1.02; const r = await run('ring', () => 1000 / 60, 40, { q0: 4, mcap: 4, rb0: 25, busy: 1, pre: (Q, W) => { Q.mc = 1; Q.mcT = 0; W.Walk.w.fogR = 60000; W.Mem.over = () => o; }, each: () => { o += .0004; } });
  ok(r.Q.mc === r.Q.MC_MIN && r.Q.near() === r.Q.MC_MIN, `with the count climbing to ×${o.toFixed(2)} the near world is at its floor (×${r.Q.mc.toFixed(2)})`);
  let W0 = null, w0 = null; const n = await run('ring0', () => 1000 / 60, 8, { q0: 4, mcap: 4, pre: (Q, W) => { Q.mc = .5; W0 = W; w0 = W.Walk.w; }, each: (Q, t) => { if (t > 4000) W0.Walk.w = null; } }); W0.Walk.w = w0;
  ok(n.Q.mc === 1, 'with no world the ring is whole again: the next world starts with all of it');
  const s2 = await run('ring5', () => 1000 / 60, 40, { q0: 4, mcap: 4, rb0: 25, pre: (Q, W) => { Q.mc = 1; Q.mcT = 0; W.Walk.w.fogR = 60000; W.Mem.over = () => 1.05; } });
  ok(s2.Q.mc === 1, 'an overrun of 5% is not the near world\'s: it stays whole');
}
// the count far past the budget with the picture at the screen's own pixels: one step coarser while the visit lives, never past the
// default; a small overrun and a default picture are left alone
{
  const scr = (W, Q) => { const C = W.ctx, win = C.window || C; C.innerWidth = 440; C.innerHeight = 796; win.devicePixelRatio = C.devicePixelRatio = 3; Q.lock = null; Q.pkT = 0; };
  const go = (pk, o) => run('pk' + pk + o, () => 1000 / 60, 40, { q0: 4, mcap: 4, pre: (Q, W) => { scr(W, Q); Q.pk = pk; W.Mem.over = () => o; } });
  const a = await go(1, 1.4), kd = a.Q.kd(), b = await go(1, 1.1), c = await go(0, 1.4);
  ok(kd === 2 && a.Q.pk === 2 && b.Q.pk === 1 && c.Q.pk === 0, `at ×1.4 of the budget the screen's own pixels go one step back and stop at the default (step ${a.Q.pk} of default ${kd}); at ×1.1 the picture stays (${b.Q.pk}); the default is not touched (${c.Q.pk})`);
  a.Q.pk = 0; a.Q.lock = 3;
}
// after a death the picture the player had made sharper than the default comes back one step coarser, once; the default is left alone
{
  const W = await game(), Q = W.Quality, M = W.Mem, C = W.ctx, win = C.window || C, was = { d: M.died, pk: Q.pk, w: C.innerWidth, h: C.innerHeight, r: C.devicePixelRatio };
  C.innerWidth = 440; C.innerHeight = 796; win.devicePixelRatio = C.devicePixelRatio = 3;
  M.died = true; Q.pk = 1; const a = Q.after(), k1 = Q.pk; Q.pk = 0; const b = Q.after(); Q.pk = 3; const c = Q.after(); M.died = false; Q.pk = 1; const d = Q.after();
  ok(a === true && k1 === 2 && b === false && c === false && d === false, 'the screen\'s own pixels ended the page: the next start draws 660×1194 and says so; the default, a coarser choice and a start without a death are left as they are');
  M.died = was.d; Q.pk = was.pk; C.innerWidth = was.w; C.innerHeight = was.h; win.devicePixelRatio = C.devicePixelRatio = was.r; W.store && W.store.del && W.store.del('qk');
}
// the reach the memory took is not asked for again: the view does not breathe between "over" and "room"
{
  const r = await run('reachkeep', () => 1000 / 60, 40, { q0: 3, mcap: 3, rb0: 8, pre: (Q, W) => { W.Mem.over = () => Q.rb > 4 ? 1.1 : .5; } });
  ok(r.Q.rb < 8 && r.Q.rb <= r.Q.rcap * 1.01, `with room again the reach stays under what the memory refused (×${r.Q.rb.toFixed(2)}, refused above ×${r.Q.rcap.toFixed(2)})`);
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
// a frame too heavy for any rate: neither the distance nor the pixels move for it
{
  const heavy = (q, t, Q) => Math.max(1000 / 60, 12 * Math.pow(2, q / 4));
  const r = await run('resfps', heavy, 90, { q0: 5, pre: (Q, W) => { W.Mem.over = () => .3; Q.pk = 2; W.ctx.innerWidth = 440; W.ctx.innerHeight = 796; (W.ctx.window || W.ctx).devicePixelRatio = W.ctx.devicePixelRatio = 3; } });
  ok(r.end === r.Q.QMAX && r.Q.k() === 2, `a frame that grows with the distance: the distance is whole (Q ${r.end.toFixed(1)}), the pixels are the player's (1/${r.Q.k()})`);
  r.Q.pk = 0;
}
console.log(fail ? `${fail} failed` : 'all passed'); process.exit(fail ? 1 : 0);
