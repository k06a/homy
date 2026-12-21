// The systems of the moment wait for the people of a town: node tools/folkwhole.test.mjs
// A report from a phone (build 688, a drive): one frame of 203 ms with Fest.tick 65 ms, Sport.tick 50 ms and Circus.tick 17 ms in
// it. Measured on the page (the cloud machine, a new game by a village): the first Fest.tick took 214 ms, 192 of them the walkers'
// net of the village (Fest.site → Folk.nav). The first build of a town's people is made in steps of a few ms a frame (Folk.warm);
// who asks for the census, the ways or the stalls before its end makes the rest at once, and the feast and the games asked in the
// frame the plan came.
// RULE (docs/ARCHITECTURE.md, "A job longer than a frame is made in steps"): a system of the frame that needs the people of a
// town asks Folk.whole(P, s) and does nothing until it says yes.
//   1. Folk.whole is true once the first build of today is whole, and makes nothing then;
//   2. before that it gives the build one share of the frame and says no; a second asker of the same frame gives no second share;
//      after a frame's time the next asker gives the next share; the build ends by these shares alone;
//   3. Fest.tick and Sport.tick ask it before they read the sites, the day or the grounds of the town.
import fs from 'node:fs';
import { game } from './gen/load.mjs';
let fail = 0; const ok = (c, m) => { console.log((c ? '✓ ' : '✗ ') + m); if (!c) fail++; };
const W0 = await game(), W = W0.G, F = W.Folk;
ok(typeof F.whole === 'function' && W0.FOLK_ONCE > 0, 'the people say whether they are whole (Folk.whole)');
if (!fail) {
  const kp = { warmG: F.warmG, dayN: F.dayN }; let steps = 0, built = 0;
  F.dayN = () => 7; F.warmG = function* () { built++; for (let i = 0; i < 5; i++) { steps++; const t0 = performance.now(); while (performance.now() - t0 < W0.FOLK_WARM + 1); yield 'step ' + i; } };
  const wait = ms => { const t0 = performance.now(); while (performance.now() - t0 < ms); };
  try {
    const P = {}, s = {};
    const a = F.whole(P, s), n1 = steps, b = F.whole(P, s), c = F.whole(P, s), n2 = steps;
    ok(a === false && n1 === 1 && b === false && c === false && n2 === 1, `the first asker of a frame gives the build one share (${n1} step), the next askers of the frame none (${n2} in all)`);
    wait(W0.FOLK_ONCE + 2); const d = F.whole(P, s);
    ok(d === false && steps === 2, 'a frame later the next asker gives the next share');
    let frames = 2; while (!F.whole(P, s) && frames < 50) { wait(W0.FOLK_ONCE + 2); frames++; }
    ok(steps === 5 && built === 1 && frames < 50, `the build ends by these shares alone (${frames} frames for 5 steps, one build)`);
    const n3 = steps; ok(F.whole(P, s) === true && F.whole(P, s) === true && steps === n3, 'whole: yes, and nothing is made');
    F.dayN = () => 8; ok(F.whole(P, s) === false && built === 2, 'a new day is a new build (the stalls of the day)');
  } finally { F.warmG = kp.warmG; F.dayN = kp.dayN; }
}
const src = f => fs.readFileSync(new URL('../src/game/' + f, import.meta.url), 'utf8');
const part = (s, a, b) => s.slice(s.indexOf(a), s.indexOf(b, s.indexOf(a))), ft = part(src('79_fest.js'), '  tick(dt, p) {', '\n  },'), sp = part(src('79_sport.js'), '  tick(dt, p) {', '\n  },');
ok(ft.indexOf('Folk.whole(P, s)') > 0 && ft.indexOf('Folk.whole(P, s)') < ft.indexOf('this.site(P)'), 'Fest.tick asks before it reads the sites of the feast');
ok(sp.indexOf('Folk.whole(P, s)') > 0 && sp.indexOf('Folk.whole(P, s)') < sp.indexOf('this.day(P, D)') && sp.indexOf('Folk.whole(P, s)') < sp.indexOf('this.idle('), 'Sport.tick asks before it reads the day and the grounds');
console.log(fail ? `${fail} failed` : 'all passed'); process.exit(fail ? 1 : 0);
