// The frame rate controller (Quality.tick, src/game/69_quality.js) on simulated displays, in a Node vm (no page, no GPU): every frame lasts
// what the display model says for the quality of that moment, and the controller sees only the rate, as in a browser.
//   node tools/fps.test.mjs
// Anton (2026-12-02): "почему 30фпс а не 60?" — Hold 60, a frame of 4.3 ms, the rate held at 30 by the browser (Safari Low Power Mode,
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
  let t = 1000; const qs = [];
  for (let f = 0; t < 1000 + sec * 1000; f++) { const d = ms(Q.cur(), t); t += d; Q.tick(t, d / 1000); if (f % 30 === 0) qs.push([+(t / 1000).toFixed(1), +Q.cur().toFixed(2), Q.fps | 0]); }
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
console.log(fail ? `${fail} failed` : 'all passed'); process.exit(fail ? 1 : 0);
