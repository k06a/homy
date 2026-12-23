// A shadow map answers only for the box it was drawn for (21_sun.js Shadow, shadow() of FS_MAIN in 20_gl.js, docs/ARCHITECTURE.md
// "A shadow map answers for its box"):  node tools/shade.test.mjs
// The report: flying over a valley, a dark band lay across the land ahead and below, as wide as the nearest shadow maps and with
// the outline of the relief. Measured: a map is a box around the eye, a square across the light and a range along it (91 to 392 m).
// Land under the square but further down the light than the range was compared with the cleared depth of the map and came out as
// shaded, whatever stood over it: from 60 m up at noon, from 15 m up with a low sun.
// Rule: outside the box of a map, in any of the three directions, the map says nothing and the next, larger one is asked; past the
// last one the light is the open sky of the light volume, as it is with the shadows off. What moves casts into a map of its own whose
// box reaches 336 m down the light, and its shadow keeps the size of the caster at any height (the rays of the sun are parallel)
// while it pales as the caster covers less of the sun's disc (0.53° across).
// Checked in the frames the game draws, over open sea with no land between it and the sun, looking down the light from the eye, so
// the middle of the picture is the middle of every map. Each frame is drawn with all the maps, with the maps of the still world
// only, and with those maps reaching eight times as far along the light (Shadow.zk: every map holds all the land under its square,
// so what casts on the sea bed is the same in both and only the range differs):
//   · the mirror of the GLSL: Shadow.disc, the radius of the sun's disc at a distance from the caster;
//   · 12 and 60 m up at noon, 30 m up with a low sun, 300 m up: the picture is the one of the long ranges, but for the edges of
//     real shadows (before the rule: 80% of the texels were darker from 60 m up at noon, a third from 30 m with a low sun);
//   · the player's own shadow is whole from 12 m up, paler from 60 m, and gone from 300 m.
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { game, TOWN, LOAD } from './shots/lib.mjs';
import { LIB } from './shots/shade.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
// [name, time of day, cells over the sea]
const CASES = [['12 m, noon', 300, 60], ['60 m, noon', 300, 300], ['30 m, low sun', 40, 150], ['300 m, noon', 300, 1500]];
const steps = [...game(TOWN, 21), LIB];
for (const [name, t, up] of CASES) steps.push(`until:over(${t}, ${up})`, 'wait:6000', LOAD, 'wait:9000', `look(${JSON.stringify(name)})`);
steps.push(`JSON.stringify({ name: 'disc', d: [0, 100, 1000].map(D => G.Shadow.disc ? +G.Shadow.disc(D).toFixed(3) : -1) })`);
const out = execFileSync('node', [path.join(ROOT, 'tools/shot.mjs'), ...steps], { encoding: 'utf8', maxBuffer: 1 << 26, env: { ...process.env, W: '1280', H: '960' } });
const err = out.split('\n').filter(l => /\[pageerror\]|\[eval error\]|\[until\] gave up/.test(l)); if (err.length) console.log(err.join('\n'));
const R = {}; for (const l of out.split('\n')) if (l.startsWith('=> {')) { const r = JSON.parse(l.slice(3)); R[r.name] = r; }
let bad = err.length; const ok = (c, why) => { if (!c) { bad++; console.log('FAIL', why); } else console.log('ok  ', why); };
const d = R.disc && R.disc.d;
ok(d && d[0] === 0 && Math.abs(d[1] - .463) < .002 && Math.abs(d[2] - 4.625) < .01, 'the sun\'s disc is 0.53° across: its radius 100 and 1000 cells from the caster is 0.46 and 4.6 cells: ' + JSON.stringify(d));
for (const [name] of CASES) {
  const r = R[name]; if (!r) { ok(false, name + ': no picture'); continue; }
  ok(r.ok && r.n > 400 && r.dark / r.n < .02, name + ' (sun ' + r.Ly + '): no map shades what is past its range (' + r.dark + ' of ' + r.n + ' texels darker than with maps that reach everything, the darkest ' + r.min + ')');
}
{ const a = R[CASES[0][0]] || {}, b = R[CASES[1][0]] || {}, e = R[CASES[3][0]] || {};
  ok(a.own < .62, 'the player\'s own shadow from 12 m up is whole (the sea in it ' + a.own + ' of its brightness without it)');
  ok(b.own > a.own + .04 && b.own < .92, 'from 60 m it is there and paler, as the body covers less of the sun: ' + b.own);
  ok(e.own > .97, 'from 300 m (past the reach of the map) there is none: ' + e.own); }
console.log(bad ? bad + ' FAILED' : 'shade: all passed'); process.exit(bad ? 1 : 0);
