// The keys on foot, in the air and in a vehicle (Walk.keyMap, Walk.fwdTap in src/game/70_walk.js): node tools/keys.test.mjs
// Anton, 2026-12-02: "Почему шифт не делает присед?", "В машине присед не нужен", then "Сделай Ctrl присесть а Shift бежать". The rule
// (docs/ARCHITECTURE.md, Input): on foot Ctrl crouches (C too) and Shift (or W twice) runs; flying, Shift goes down; in a vehicle or on a
// seat neither crouching nor running exists, so Shift is the vehicle's; a tool in the hands may take Shift (Walk.shiftOwn).
// 1) the table itself in a Node copy of the game (no browser); 2) the real page: key events through the game's own listeners, a crouch at
// the edge of a platform high in the air (Ctrl held, W held: the body stops at the edge), a run (Shift + W, and W tapped twice), Shift
// flying (down, no crouch).
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { game } from './gen/load.mjs';
import { game as start, TOWN } from './shots/lib.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
let bad = 0, n = 0; const ok = (c, m) => { n++; if (!c) { bad++; console.log('✗ ' + m); } return c; };

// ---- 1) the table ----
const W = await game(), Wk = W.Walk;
const km = (keys, s = {}) => Wk.keyMap(Object.fromEntries(keys.map(k => [k, true])), s);
const same = (a, b) => a.duck === b.duck && a.run === b.run && a.down === b.down;
const T = [
  // keys, context, expected
  [['ControlLeft'], {}, { duck: true, run: false, down: false }, 'Ctrl on foot crouches'],
  [['ControlRight'], {}, { duck: true, run: false, down: false }, 'right Ctrl on foot crouches'],
  [['KeyC'], {}, { duck: true, run: false, down: false }, 'C on foot still crouches'],
  [['ShiftLeft'], {}, { duck: false, run: true, down: false }, 'Shift on foot runs'],
  [['ShiftRight'], {}, { duck: false, run: true, down: false }, 'right Shift on foot runs'],
  [['KeyW'], { ww: true }, { duck: false, run: true, down: false }, 'W tapped twice runs'],
  [['KeyW'], {}, { duck: false, run: false, down: false }, 'W alone walks'],
  [[], { jr: true }, { duck: false, run: true, down: false }, 'the joystick past its ring runs'],
  [[], { runL: true }, { duck: false, run: true, down: false }, 'a click of the left stick runs'],
  [['ShiftLeft'], { fly: true }, { duck: false, run: false, down: true }, 'Shift flying goes down, no crouch'],
  [['ControlLeft'], { fly: true }, { duck: false, run: false, down: false }, 'Ctrl flying does not crouch'],
  [['ShiftLeft'], { ride: true }, { duck: false, run: false, down: false }, 'Shift in a vehicle: no crouch (the vehicle owns it)'],
  [['KeyC'], { ride: true }, { duck: false, run: false, down: false }, 'C in a vehicle: no crouch'],
  [['ControlLeft'], { ride: true }, { duck: false, run: false, down: false }, 'Ctrl in a vehicle: no crouch'],
  [['ShiftLeft'], { sit: true }, { duck: false, run: false, down: false }, 'Shift on a seat: no crouch'],
  [['ShiftLeft'], { own: true }, { duck: false, run: false, down: false }, 'a tool that owns Shift (the hose) takes it from the run'],
  [['ControlLeft'], { own: true }, { duck: true, run: false, down: false }, 'with such a tool Ctrl still crouches'],
  [['KeyW'], { own: true, ww: true }, { duck: false, run: true, down: false }, 'with such a tool W twice still runs'],
  [['ShiftLeft', 'ControlLeft'], {}, { duck: true, run: true, down: false }, 'Shift + Ctrl: both asked (the walk lets the crouch win)'],
];
for (const [keys, s, want, what] of T) { const got = km(keys, s); ok(same(got, want), `${what}: got ${JSON.stringify(got)}`); }
// W twice: the second press within TAP2 (0.3 s) runs, a slow second press does not, letting go stops, a key repeat is no press
{
  const t = Wk.fwdTap.bind(Wk); Wk.wT = null; Wk.ww = false;
  ok(!t('KeyW', true, false, 10), 'first W press does not run');
  t('KeyW', false); ok(t('KeyW', true, false, 10.2) && Wk.ww, 'second W press 0.2 s later runs');
  ok(!t('KeyW', true, true, 10.3) && Wk.ww, 'a key repeat keeps the run');
  t('KeyW', false); ok(!Wk.ww, 'letting W go stops the run');
  Wk.wT = null; t('KeyW', true, false, 20); t('KeyW', false); ok(!t('KeyW', true, false, 20.5), 'a second press 0.5 s later only walks');
  Wk.wT = null; t('ArrowUp', true, false, 30); t('ArrowUp', false); ok(t('ArrowUp', true, false, 30.25), '↑ tapped twice runs too');
  ok(!t('KeyS', true, false, 30.3), 'other keys do not count');
}

// ---- 2) the real page ----
const LIB = `window.stage = () => { const W = G.Walk, w = W.w, p = W.p, s = w.meta.spawn, X = Math.floor(s.x), Z = Math.floor(s.z), Y = Math.floor(s.y) + 60; if (p.fly) W.act('fly'); if (W.tp) W.act('tp'); W.duck = false; p.duck = 0; W.wT = null; W.ww = false;
  const id = w.get(X, Math.floor(s.y) - 1, Z) || 1; window.SX = X; window.SY = Y;
  for (let x = -6; x < 40; x++) for (let z = -8; z <= 8; z++) { w.set(X + x, Y - 1, Z + z, id); for (let y = 0; y < 14; y++) w.set(X + x, Y + y, Z + z, 0); }
  Object.assign(p, { x: X + 6.5, y: Y, z: Z + .5, vy: 0, yaw: Math.PI / 2, pitch: -.12, ground: true }); W.eyeY = p.y + 8; return 1; };
window.key = (code, down) => { dispatchEvent(new KeyboardEvent(down ? 'keydown' : 'keyup', { code, shiftKey: /Shift/.test(code) && down, ctrlKey: /Control/.test(code) && down, bubbles: true, cancelable: true })); return 1; };
window.run = n => { const W = G.Walk; for (let i = 0; i < n; i++) W.update(1 / 60); return 1; };
window.speed = n => { const p = G.Walk.p, x0 = p.x, z0 = p.z; run(n); return Math.hypot(p.x - x0, p.z - z0) / (n / 60); };
window.allUp = () => { for (const c of ['ShiftLeft', 'ControlLeft', 'KeyW', 'KeyC', 'KeyS']) key(c, false); run(40); return 1; }; 1`.replace(/\n/g, ' ');
const R = `(()=>{ const W = G.Walk, p = W.p, R = {};
  stage(); run(30);
  key('ControlLeft', true); run(20); R.ctrlDuck0 = p.duck; R.ph = W.ph();
  key('KeyW', true); R.duckSp = speed(60); run(900); R.edge = [+(p.x - SX).toFixed(2), +(p.y - SY).toFixed(2), p.ground]; allUp();
  const ev = new KeyboardEvent('keydown', { code: 'KeyS', ctrlKey: true, cancelable: true }); dispatchEvent(ev); R.ctrlS = ev.defaultPrevented; key('KeyS', false); allUp();
  stage(); run(30); key('ShiftLeft', true); key('KeyW', true); run(60); R.shSp = speed(30); R.shRunK = W.runK; R.shDuck = p.duck; allUp();
  stage(); run(30); R.walkSp = (key('KeyW', true), run(30), speed(30)); allUp();
  stage(); run(30); key('KeyW', true); key('KeyW', false); key('KeyW', true); run(60); R.wwRunK = W.runK; R.wwSp = speed(30); allUp();
  stage(); run(30); W.act('fly'); p.y = SY + 30; run(10); const y0 = p.y; key('ShiftLeft', true); run(60); R.flyDown = +(y0 - p.y).toFixed(1); R.flyDuck = p.duck; allUp(); W.act('fly');
  R.keyC = (stage(), run(30), key('KeyC', true), run(20), p.duck); allUp();
  return R; })()`.replace(/\n/g, ' ');
const out = execFileSync('node', [path.join(ROOT, 'tools/shot.mjs'), ...start(TOWN, 20261129), LIB, 'wait:15000', R], { encoding: 'utf8', maxBuffer: 1 << 26 });
const line = out.split('\n').filter(l => l.startsWith('=> {')).pop(); if (!ok(line, 'the page answered')) { console.log(out.slice(-3000)); process.exit(1); }
const P = JSON.parse(line.slice(3)); console.log(JSON.stringify(P));
ok(P.ctrlDuck0 === 1, 'Ctrl held on foot crouches in the game');
ok(P.ph < 6, `crouched with Ctrl the body is low (height ${P.ph})`);
ok(P.duckSp > 3 && P.duckSp < 10, `crouched it walks slowly (${P.duckSp.toFixed(1)} cells/s, walking 17)`);
ok(P.edge[1] > -.5 && P.edge[2], `with Ctrl held at the edge of the platform the body does not fall (${P.edge})`);
ok(P.edge[0] > 38 && P.edge[0] < 41.5, `it walked up to the edge (x ${P.edge[0]})`);
ok(P.shRunK > .9 && P.shSp > 26, `Shift + W runs (${P.shSp.toFixed(1)} cells/s, runK ${P.shRunK.toFixed(2)})`);
ok(!P.shDuck, 'Shift does not crouch');
ok(P.ctrlS, 'Ctrl + S (save page) is held back while crouching');
ok(P.walkSp > 14 && P.walkSp < 19, `W alone walks (${P.walkSp.toFixed(1)} cells/s)`);
ok(P.wwRunK > .9 && P.wwSp > 26, `W tapped twice runs (${P.wwSp.toFixed(1)} cells/s)`);
ok(P.flyDown > 5 && !P.flyDuck, `flying, Shift goes down (${P.flyDown} cells in 1 s) and does not crouch`);
ok(P.keyC === 1, 'C still crouches');
console.log(bad ? `✗ keys: ${bad} of ${n} checks failed` : `✓ keys: ${n} checks`);
process.exit(bad ? 1 : 0);
