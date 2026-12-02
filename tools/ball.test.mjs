// The law of balls without a browser (src/game/78_ball.js): node tools/ball.test.mjs
// Checked on a flat world of grass (and of concrete, and of sand): a dropped ball bounces lower each time and comes to rest (and sleeps); a
// football bounces higher on concrete than on grass and hardly at all on sand; Ball.aim lands every kind of ball near its mark; a shuttlecock
// falls slowly (drag); a body running into a resting ball sends it ahead faster than itself (dribbling) and never through itself; the
// player's jump press next to a ball kicks it the way the player faces (and takes the press: no jump), away from a ball it is a jump; the
// press is taken once (holding the button does not kick again); a ball does not go through a wall.
import fs from 'node:fs';
import vm from 'node:vm';
import { VM_FAST } from './vmfast.mjs';
const ROOT = new URL('..', import.meta.url).pathname;
const stub = new Proxy(function () {}, { get: (t, k) => k === Symbol.toPrimitive ? () => 0 : stub, apply: () => stub, construct: () => stub });
const ctx = vm.createContext({ console, Math, performance, document: stub, navigator: stub, window: stub, localStorage: stub, tr: (r, e) => e, sounds: [],
  BUILD: { n: 0 }, MutationObserver: stub, Image: stub, requestAnimationFrame: () => 0, sessionStorage: stub, setInterval: () => 0, clearInterval: () => 0, addEventListener: () => 0, location: stub, Anim: { t: 0 }, Walk: { ride: null, runK: 0, me: null, p: null }, Sit: { on: null }, Folk: { list: [], dogs: [] }, Life: { vis: [], dogs: [] }, PW: .8, PH: 8.6, PHC: 5.6 });
ctx.Sfx = { play: k => ctx.sounds.push(k) };
vm.runInContext(VM_FAST + ['00_util', '08_mats', '78_ball'].map(f => fs.readFileSync(ROOT + 'src/game/' + f + '.js', 'utf8')).join('\n') + '\n;globalThis.X = { Ball, BALL, BALL_G, MAT };', ctx);
const { Ball, BALL, MAT } = ctx.X;
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('✗ ' + m); } else console.log('✓ ' + m); };
// a world: ground of material mat up to y = 0 (cells y < 0 solid), and walls where wall(x, y, z)
const world = (mat, wall) => ({ solid: (x, y, z) => y < 0 || !!(wall && wall(x, y, z)), get: (x, y, z) => y < 0 ? 1 : 0, pm: [0, mat], transp: [0, 0] });
const run = (w, b, s, f) => { for (let t = 0; t < s; t += 1 / 60) { ctx.Anim.t += 1 / 60; if (f) f(t); Ball.step(w, b, 1 / 60); } };

// 1. bounces: lower each time, at rest at last; the floor of the material decides
const bounces = (mat, k = 'foot') => { Ball.reset(); const w = world(mat), b = Ball.make(k, 0, 20, 0); const tops = []; let up = false, top = 0;
  for (let i = 0; i < 60 * 12; i++) { ctx.Anim.t += 1 / 60; Ball.step(w, b, 1 / 60); if (b.vy > 0) { up = true; top = Math.max(top, b.y); } else if (up && b.vy < 0) { tops.push(top); up = false; top = 0; } }
  return { tops, b }; };
const g = bounces(MAT.grass), c = bounces(MAT.concrete), s = bounces(MAT.sand);
ok(g.tops.length >= 2 && g.tops.every((t, i) => i === 0 || t < g.tops[i - 1] + 1e-6), 'a football bounces lower each time on grass: ' + g.tops.map(t => t.toFixed(1)).join(' '));
ok(g.b.sl === 1 && Math.abs(g.b.y - BALL.foot.r) < .2, 'and comes to rest on the ground, asleep (y ' + g.b.y.toFixed(2) + ')');
ok(c.tops[0] > g.tops[0] + .5, `concrete gives the bounce back better than grass (${c.tops[0].toFixed(1)} > ${g.tops[0].toFixed(1)})`);
ok(!s.tops.length || s.tops[0] < g.tops[0] * .5, 'sand swallows the bounce (' + (s.tops[0] || 0).toFixed(1) + ')');
ok(ctx.sounds.includes('thud'), 'a bounce is heard');

// 2. aim: every kind of ball lands near its mark, a few distances and arcs
{
  let worst = 0, at = '';
  for (const k in BALL) for (const d of [6, 15, 30]) for (const ap of [1, 4, 9]) {
    if (k === 'shuttle' && d > 20 || k === 'pong' && d > 15 || k === 'disc' && ap > 4) continue;
    Ball.reset(); const w = world(MAT.concrete), K = BALL[k], b = Ball.make(k, 0, 4, 0), v = Ball.aim(K, 0, 4, 0, d, K.r, 0, ap); b.vx = v[0]; b.vy = v[1]; b.vz = v[2];
    let land = null; for (let i = 0; i < 600 && !land; i++) { Ball.step(w, b, 1 / 60); if (b.vy <= 0 && b.y < K.r + .05 + 1e-2) land = b.x; if (b.gr) land = b.x; }
    const e = Math.abs((land == null ? b.x : land) - d) / d; if (e > worst) { worst = e; at = `${k} ${d} cells, arc ${ap}`; }
  }
  ok(worst < .12, `Ball.aim lands every kind within 12% of the distance (worst ${(worst * 100).toFixed(0)}%: ${at})`);
}
// 3. a shuttlecock is slow: its fall levels off far below free fall
{ Ball.reset(); const b = Ball.make('shuttle', 0, 200, 0); run(world(MAT.grass), b, 2); ok(-b.vy < 36, 'a shuttlecock falls slowly (6.8 m/s for real): ' + (-b.vy).toFixed(1) + ' cells/s after 2 s'); }
// 4. running into a ball: ahead of the runner and faster than the runner; never inside the body
{
  Ball.reset(); const w = world(MAT.grass), b = Ball.make('foot', 10, BALL.foot.r + .01, 0), p = { x: 0, y: 0, z: 0, yaw: Math.PI / 2 }; ctx.Walk.p = p; let inside = 0, vmax = 0;
  run(w, b, 1.2, () => { p.x += 17 / 60; const B = Ball.bodies(p, Ball._B); Ball.push(b, B); if (Math.hypot(b.x - p.x, b.z - p.z) < PWr() - .05) inside++; vmax = Math.max(vmax, b.vx); });
  ok(b.x > p.x && vmax > 17, `a ball the player runs into goes ahead faster than the run (${vmax.toFixed(1)} > 17 cells/s)`);
  ok(!inside, 'the ball never ends up inside the body');
}
function PWr() { return .8 + .1 + BALL.foot.r; }
// 5. the kick: the jump press near a ball kicks it the way the player faces; the press is taken (no jump); holding it does not kick again
{
  Ball.reset(); ctx.sounds.length = 0; const b = Ball.make('foot', 1.8, BALL.foot.r + .01, 0), p = { x: 0, y: 0, z: 0, yaw: Math.PI / 2, pitch: 0 };
  const took = Ball.kickIn(p, true, 1 / 60);
  ok(took && b.vx > 20 && Math.abs(b.vz) < 3, `the jump press next to the ball kicks it ahead (vx ${b.vx.toFixed(1)}) and is not a jump`);
  ok(ctx.sounds.includes('kick'), 'the kick is heard');
  const v0 = b.vx; b.vx = 0; const again = Ball.kickIn(p, true, 1 / 60); ok(again && b.vx === 0, 'holding the button does not kick again (and does not jump either)'); b.vx = v0;
  Ball.kickIn(p, false, 1 / 60); b.x = 30; ok(!Ball.kickIn(p, true, 1 / 60), 'away from any ball the press is a jump');
  Ball.kickIn(p, false, 1 / 60); b.x = -1.8; b.vx = 0; ok(!Ball.kickIn(p, true, 1 / 60), 'a ball behind the back is not kicked');
  Ball.kickIn(p, false, 1 / 60); b.x = 1.6; b.vx = 0; b.vy = 0; p.pitch = .8; ctx.Walk.runK = 1; Ball.kickIn(p, true, 1 / 60);
  ok(b.vy > 15 && Math.hypot(b.vx, b.vy) > 50, `looking up and running lofts it harder (vy ${b.vy.toFixed(1)}, speed ${Math.hypot(b.vx, b.vy).toFixed(1)})`); ctx.Walk.runK = 0;
}
// 6. walls stop it
{ Ball.reset(); const w = world(MAT.grass, (x, y) => x >= 10 && y < 6), b = Ball.make('foot', 0, 1, 0); b.vx = 40; run(w, b, 2); ok(b.x < 10 && b.vx <= 0, 'a wall sends the ball back (x ' + b.x.toFixed(1) + ')'); }
// 7. water: a football floats
{ Ball.reset(); const w = { solid: (x, y) => y < -10, get: (x, y) => y < 0 && y >= -10 ? 2 : y < -10 ? 1 : 0, pm: [0, MAT.grass, MAT.water], transp: [0, 0, 2] }, b = Ball.make('foot', 0, 5, 0); run(w, b, 6); ok(b.y > -1.2 && b.y < .8, 'a football floats on water (y ' + b.y.toFixed(2) + ')'); }
if (fails) { console.log(`\n${fails} check(s) failed`); process.exit(1); }
console.log('\nall ball checks passed');
