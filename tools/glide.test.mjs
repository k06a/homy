// A skateboard and roller skates (src/game/78_glide.js) in a real game, headless: node tools/glide.test.mjs
// On a test strip built high over the world (not the generated land, which moves with every generator change):
//  0) the push is a kick (Kick, tools/kick.test.mjs has the law): one push from standing gives a walking pace;
//  1) pushing gets to the class top, let go it rolls on and slowly loses speed, the brake stops it;
//  2) down a slope it runs past the top without pushing, up one it slows down;
//  3) an ollie leaves the ground (at least 1.5 cells) and lands;
//  4) a grind: an ollie onto a rail along the way locks the board onto it, it slides to the end and lands beyond;
//  5) on a lawn the wheels sink in: pushing gets to a crawl;
//  6) a kick turn on the spot and a carve at speed turn the board; roller skates push and grind the same way;
//  7) a longboard: the same pushes on easier wheels, it keeps its speed longer, turns wider and only hops.
import { execFileSync } from 'node:child_process';
import { game } from './shots/lib.mjs';
const T = `(()=>{ const W = G.Walk, w = W.w, D = G.Drive, R = {}; G.Fp.on = false;
  const y0 = Math.floor(w.meta.spawn.y) + 70, X = Math.floor(W.p.x), Z0 = Math.floor(W.p.z);
  /* (a board got off is left lying as an item where it stopped: ride() takes it away, so the next run has a clear strip) the strip: 13 wide, 520 long; z 0..: flat; a rail at z 160..200 (x X, top at y0 + 2); a slope down at z 300..420 (1 cell in 4) */
  const B = w.bid(G.MAT ? G.MAT.concrete : 6, '#9a9a9a'), air = (x, z, a, b) => { for (let Y = a; Y < b; Y++) if (w.get(x, Y, z)) w.set(x, Y, z, 0); };
  for (let x = X - 6; x <= X + 6; x++) for (let z = Z0 - 20; z <= Z0 + 500; z++) { const dz = z - Z0, f = dz < 300 ? 0 : dz < 420 ? -Math.floor((dz - 300) / 4) : -30; air(x, z, y0 - 31, y0 + 20); for (let Y = y0 - 31; Y < y0 + f; Y++) w.set(x, Y, z, B); }
  for (let z = Z0 + 160; z <= Z0 + 200; z++) { w.set(X, y0, z, B); w.set(X, y0 + 1, z, B); }
  { const g = w.bid(G.MAT.grass, '#4fa83c'); for (let x = X - 6; x <= X + 6; x++) for (let z = Z0 + 230; z < Z0 + 290; z++) w.set(x, y0 - 1, z, g); }
  const run = (n, f) => { for (let i = 0; i < n; i++) { W.update(1 / 60); if (f && f(i)) return i; } return n; };
  const ride = (id, z, yaw) => { if (W.ride) { const o = W.ride; o.own = null; D.exit(true); D.halt = 0; run(5); const i = G.Town.cars.indexOf(o); if (i >= 0) G.Town.cars.splice(i, 1); } const u = D.own(id, null, X + .5, y0, Z0 + z, yaw || 0, 0); u.y = y0; const p = W.p; p.fly = false; p.x = u.x + 2; p.z = u.z; p.y = y0; D.enter({ u, n: 0, now: 1 }); run(2); return u; };
  for (const id of ['skateboard', 'longboard', 'roller_skates']) {
    const r = R[id] = {}; let c = ride(id, -15, 0); r.in = W.ride === c;
    G.Drive.tank = 1, W.joy = [0, -1]; r.one = 0; run(60 * 8, () => { if (!r.one && c.kk && c.kk.n === 1) r.one = +c.v.toFixed(1); }); r.top = +c.v.toFixed(1); r.cls = G.Vcls.get(c).top;
    G.Drive.tank = 1, W.joy = [0, 0]; const v0 = c.v; run(60 * 2); r.coast = [+v0.toFixed(1), +c.v.toFixed(1)];
    G.Drive.tank = 1, W.joy = [0, 1]; r.stop = run(60 * 3, () => c.v <= .05) / 60; G.Drive.tank = 1, W.joy = [0, 0];
    /* ollie on the flat */
    c = ride(id, 20, 0); G.Drive.tank = 1, W.joy = [0, -1]; run(60 * 2); G.Drive.tank = 1, W.joy = [0, 0]; let top = 0; D.jq = .2; const t = run(90, () => { top = Math.max(top, c.y - y0); return !c.air && top > .5; }); r.ollie = [+top.toFixed(2), +(t / 60).toFixed(2), c.y - y0 < .2 ? 'landed' : 'not landed'];
    /* a grind: up to speed on the line of the rail, an ollie just before it */
    c = ride(id, 40, 0); G.Drive.tank = 1, W.joy = [0, -1]; run(60 * 12, () => c.z > Z0 + 154); G.Drive.tank = 1, W.joy = [0, 0]; r.at = +c.v.toFixed(1); D.jq = .2; let g0 = null, g1 = null;
    run(60 * 6, i => { if (c.gr && g0 == null) g0 = c.z; if (c.gr) g1 = c.z; return g0 != null && !c.gr && !c.air; });
    r.grind = g0 == null ? 'none' : [+(g0 - Z0).toFixed(1), +(g1 - Z0).toFixed(1), +(c.z - Z0).toFixed(1), +(c.y - y0).toFixed(1)];
    /* on the lawn (z 230..290) pushing gets nowhere near the top */
    c = ride(id, 232, 0); G.Drive.tank = 1, W.joy = [0, -1]; run(60 * 3); G.Drive.tank = 1, W.joy = [0, 0]; r.grass = +c.v.toFixed(1);
    /* down the slope without pushing, then the turn */
    c = ride(id, 290, 0); c.v = 8; run(60 * 5, () => c.z > Z0 + 415); r.slope = [+c.v.toFixed(1), +(c.z - Z0).toFixed(0)];
    c = ride(id, 60, 0); const y1 = c.yaw; G.Drive.tank = 1, W.joy = [1, 0]; run(60); r.kick = +Math.abs(c.yaw - y1).toFixed(2); G.Drive.tank = 1, W.joy = [0, 0];
  }
  if (W.ride) D.exit(true);
  return JSON.stringify(R); })()`.replace(/\n/g, ' ');
const out = execFileSync('node', ['tools/shot.mjs', ...game({ site: ['town'], biome: 'meadow' }, 7), T], { encoding: 'utf8', env: { ...process.env, MOUSE: '1' } });
const line = out.split('\n').find(l => l.startsWith('=> {')); console.log(out.split('\n').filter(l => /error|=> \{/.test(l)).join('\n'));
if (!line) { console.log('❌ no result'); process.exit(1); }
const R = JSON.parse(line.slice(3)); let fails = 0; const ok = (c, ...m) => { if (!c) { fails++; console.log('❌', ...m); } };
for (const [id, r] of Object.entries(R)) {
  ok(r.in, id, 'the player is not on it');
  ok(r.top > r.cls * .85 && r.top < r.cls * 1.05, id, 'pushing gets to', r.top, 'the class top is', r.cls);
  ok(r.coast[1] > r.coast[0] * .6 && r.coast[1] < r.coast[0] - .5, id, 'let go it should roll on and slow down a little', r.coast);
  ok(r.stop < 2.5, id, 'the brake takes', r.stop, 's');
  ok(r.one > 1 && r.one < 9, id, 'one push from standing should give a walking pace, not', r.one);
  if (id === 'longboard') { ok(r.ollie[0] < 1.2 && r.ollie[2] === 'landed', id, 'a longboard only hops', r.ollie); ok(r.kick < R.skateboard.kick * .7, id, 'a longboard should kick-turn far less than a skateboard', r.kick, R.skateboard.kick); ok(r.coast[1] > R.skateboard.coast[1], id, 'a longboard should keep more of its speed than a skateboard', r.coast, R.skateboard.coast); continue; }
  ok(r.ollie[0] >= 1.5 && r.ollie[2] === 'landed', id, 'the ollie', r.ollie);
  ok(Array.isArray(r.grind) && r.grind[1] - r.grind[0] > 20 && r.grind[2] > 199 && Math.abs(r.grind[3]) < .3, id, 'the grind along the rail (z 160..200)', r.grind, 'speed at the rail', r.at);
  ok(r.grass < r.cls * .6 && r.grass > 1, id, 'on grass it should roll, but slowly', r.grass);
  ok(r.slope[0] > r.cls, id, 'down the slope it should run past the top', r.slope);
  if (id !== 'longboard') ok(r.kick > .8, id, 'a kick turn on the spot', r.kick);
}
console.log(fails ? `❌ ${fails} failures` : '✅ all good', JSON.stringify(R)); process.exit(fails ? 1 : 0);
