// What a finger may scroll (scrollsAt, src/game/00_util.js): node tools/scroll.test.mjs
// The page stops the browser's own touch gestures so that the game has them; the one exception is an element that really scrolls.
// Checked here without a browser, on the game's own code, with elements that are plain records:
//   · an element whose overflow lets it scroll and that holds more than it shows is the browser's, along either axis, and so is
//     everything inside it; one that fits, or that only hides what does not fit, is the game's;
//   · a field of text is the browser's; the view of the world is the game's;
//   · the guard of the page asks this one question and keeps no list of panels or classes, and it asks when the finger comes down,
//     never on a move;
//   · the book of finds, the panel the defect was seen in, has the overflow that makes it pass.
// In the real page, under a real finger: tools/findspage.test.mjs.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
// the function as the game has it, taken out of its file by its name (it uses nothing of the game but its arguments)
const util = fs.readFileSync(path.join(ROOT, 'src/game/00_util.js'), 'utf8'), at = util.indexOf('function scrollsAt('), end = util.indexOf('\n}\n', at);
if (at < 0 || end < 0) { console.log('scroll: scrollsAt is not in 00_util.js'); process.exit(1); }
const scrollsAt = new Function('getComputedStyle', util.slice(at, end + 3) + 'return scrollsAt;')(() => { throw new Error('a test passes its own styles'); });
let bad = 0, n = 0; const ok = (c, ...m) => { n++; if (!c) { bad++; console.log('✗', ...m); } return c; };
const E = (o, parent) => ({ nodeType: 1, tagName: 'DIV', scrollHeight: 100, clientHeight: 100, scrollWidth: 100, clientWidth: 100, oy: 'visible', ox: 'visible', parentElement: parent || null, ...o });
const cs = e => ({ overflowY: e.oy, overflowX: e.ox });
const body = E({ oy: 'hidden', scrollHeight: 5000 }), hud = E({}, body);
ok(!scrollsAt(E({}, hud), cs), 'a plain element is the game\'s');
ok(!scrollsAt(body, cs), 'a page that only hides what does not fit does not scroll');
for (const v of ['auto', 'scroll']) {
  const tall = E({ oy: v, scrollHeight: 400 }, hud), wide = E({ ox: v, scrollWidth: 400 }, hud), fits = E({ oy: v, ox: v }, hud);
  ok(scrollsAt(tall, cs) && scrollsAt(wide, cs), v, 'an element that holds more than it shows scrolls, down or sideways');
  ok(scrollsAt(E({}, E({}, tall)), cs), v, 'and so does a touch on anything inside it');
  ok(!scrollsAt(fits, cs) && !scrollsAt(E({}, fits), cs), v, 'an element that fits has nothing to scroll');
  ok(!scrollsAt(E({ oy: v, scrollHeight: 101 }, hud), cs), v, 'a rounding pixel is not content');
}
ok(!scrollsAt(E({ oy: 'hidden', scrollHeight: 400 }, hud), cs) && !scrollsAt(E({ oy: 'clip', scrollHeight: 400 }, hud), cs), 'hidden and clipped content is not scrolled by a finger');
for (const t of ['INPUT', 'TEXTAREA', 'SELECT']) ok(scrollsAt(E({ tagName: t }, hud), cs), t, 'a field is the browser\'s');
ok(!scrollsAt(null, cs) && !scrollsAt({ nodeType: 9 }, cs), 'no element, no scroll');

// the guard and the panel
const main = fs.readFileSync(path.join(ROOT, 'src/game/99_main.js'), 'utf8'), css = fs.readFileSync(path.join(ROOT, 'src/style.css'), 'utf8');
const tm = main.split('\n').filter(l => /addEventListener\('touchmove'/.test(l));
ok(tm.length === 1 && /scrollsAt\(e\.target\)/.test(tm[0]) && /preventDefault/.test(tm[0]) && !/closest\(/.test(tm[0]), 'the page has one touch guard and it asks scrollsAt, with no list of classes');
ok(/addEventListener\('touchstart', e => \{ touchScroll\.set\(e\.target, scrollsAt\(e\.target\)\)/.test(main), 'the answer is taken when the finger comes down');
const fr = (css.match(/^#finds\{[^}]*\}/m) || [''])[0];
ok(/overflow:auto/.test(fr) && /max-height:/.test(fr) && /touch-action:pan-y/.test(fr), 'the book of finds is a panel that scrolls', fr);
console.log(bad ? `scroll: ${bad} of ${n} failed` : `scroll: ok, ${n} checks`); process.exit(bad ? 1 : 0);
