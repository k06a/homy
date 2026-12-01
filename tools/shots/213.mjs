// v213: gravity after a crash. What lost its support comes down: the masonry over a hole, a lamp post or a tree cut through falls over;
// the whole crash, with everything that fell after it, is one undo step
import S from './139.mjs';
const LIB = S.start.find(s => s.startsWith('window.car'));
// tick(n): n frames of the world without touching the controls (go() would fly the camera forward)
const tick = n => `(()=>{ for (let i = 0; i < ${n}; i++) G.Walk.update(1 / 60); return 1 })()`;
// aim(d, up, side): the player gets out and looks at where the blocks of the last crash come to rest, from the side (side = ±1) of their
// longer extent, d cells away and up cells above them
const aim = (d, up, side) => `(()=>{ const c = G.Hist.list[G.Hist.at - 1], P = c.rec.rows().filter(r => r[4]); let a = [1e9, 1e9, 1e9], b = [-1e9, -1e9, -1e9];
  for (const r of P) for (let k = 0; k < 3; k++) { a[k] = Math.min(a[k], r[k]); b[k] = Math.max(b[k], r[k]); }
  const cx = (a[0] + b[0]) / 2, cy = (a[1] + b[1]) / 2, cz = (a[2] + b[2]) / 2, alongX = b[0] - a[0] > b[2] - a[2], x = cx + (alongX ? 0 : ${side} * ${d}), z = cz + (alongX ? ${side} * ${d} : 0), y = cy + ${up};
  return look(x, y - 8, z, Math.atan2(cx - x, cz - z), -Math.atan2(${up}, ${d})); })()`.replace(/\n/g, ' ');
const hold = v => `(()=>{ G.Crash.hold = ${v}; return 1 })()`;
// a blow, then the moment the kernel answers (a worker thread may take a few frames) and n frames of the fall
const stop = '(()=>{ HC.v = 0; return 1 })()';
const crash = (car, v, n, fall) => [car, `ram(${v}, ${n})`, 'go(10)', stop, 'wait:2000', tick(fall)];
export default {
  start: [...S.start, '(()=>{ G.Fp.on = false; return 1 })()'],
  shots: [
    { name: 'house-collapse', title: 'A car through the front wall of a house: the brick over the hole and the window above it come down', steps: [...crash('car("car", 72.5, 22.5, 0)', 45, 14, 12), 'look(97, 74, 14, -.62, -.28)', hold(1), 'wait:8000'] },
    { name: 'house-after', title: 'A moment later the rubble lies under the hole as ordinary blocks', steps: [hold(0), tick(120), 'wait:8000'] },
    { name: 'lamp-falling', title: 'A lamp post knocked off its foot falls the way the car pushed it', steps: [...crash('car("car", 32.5, -18.5, Math.PI)', 40, 30, 45), 'look(40, 90, -20, Math.PI - .3, -.75)', hold(1), 'wait:8000'] },
    { name: 'lamp-down', title: 'It lies flat across the verge', steps: [hold(0), tick(120), 'wait:8000'] },
    { name: 'tree-falling', title: 'A big sakura cut at the trunk turns about its foot as one rigid piece', steps: [...crash('car("car", 30.5, 148.5, 0)', 45, 30, 70), 'cam(-2.3, -.15)', hold(1), 'wait:9000'] },
    { name: 'tree-down', title: 'The trunk lies on the lawn, the crown is a heap at its end', steps: [hold(0), tick(150), 'wait:9000'] },
    { name: 'tree-undo', title: 'One undo step stands the tree back up and takes its blocks off the lawn', steps: ['(()=>{ G.Build.undoLast(); return G.Hist.at })()', 'wait:9000'] },
  ],
};
