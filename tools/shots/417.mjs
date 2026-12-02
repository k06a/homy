// v417: Shift crouches on foot (and stops at an edge), Ctrl or W twice runs; the help card names the keys
import { game, TOWN } from './lib.mjs';
// stage(): a platform high in the air with a wall that has a 6-cell opening (a standing body takes 9). key(code, down): a real key event
// through the game's listeners. walk(n): n frames with the keys as they are held. side(a, pt): the third-person camera turned around the player.
const LIB = `window.stage = () => { const W = G.Walk, w = W.w, p = W.p, s = w.meta.spawn, X = Math.floor(s.x), Z = Math.floor(s.z), Y = Math.floor(s.y) + 60; if (p.fly) W.act('fly'); if (W.tp) W.act('tp'); W.night = false; W.duck = false; p.duck = 0;
  const id = w.get(X, Math.floor(s.y) - 1, Z) || 1; window.SX = X;
  for (let x = -6; x < 40; x++) for (let z = -8; z <= 8; z++) { w.set(X + x, Y - 1, Z + z, id); for (let y = 0; y < 14; y++) w.set(X + x, Y + y, Z + z, x >= 14 && x < 17 && (y >= 6 || Math.abs(z) > 2) ? id : 0); }
  Object.assign(p, { x: X + 6.5, y: Y, z: Z + .5, vy: 0, yaw: Math.PI / 2, pitch: -.12, ground: true }); W.eyeY = p.y + 8; return 1; };
window.key = (code, down) => { dispatchEvent(new KeyboardEvent(down ? 'keydown' : 'keyup', { code, shiftKey: /Shift/.test(code) && down, ctrlKey: /Control/.test(code) && down, bubbles: true })); return 1; };
window.walk = n => { const W = G.Walk; for (let i = 0; i < n; i++) W.update(1 / 60); return 1; };
window.side = (a, pt) => { const W = G.Walk, p = W.p; if (!W.tp) W.act('tp'); p.yaw = Math.PI / 2 + a; p.pitch = pt == null ? -.2 : pt; return 1; }; 1`.replace(/\n/g, ' ');
const Q = `(()=>{ G.Quality.lock = 7; return 1 })()`;
const start = [...game(TOWN, 20261129), LIB, Q, 'wait:20000', 'stage()', 'wait:3000'];
export default {
  scenes: [
    { id: 'desk', w: 1280, h: 800, dpr: 1, start, shots: [
      { name: 'shift-crouch-under', title: 'Shift held: crouched, the body passes under the low opening of the wall', note: 1, steps: ['G.Walk.toggleMode("del"); 1', "key('ShiftLeft', true); key('KeyW', true); walk(95); key('KeyW', false); walk(20)", 'side(2.2, -.15)', 'wait:6000'] },
      { name: 'shift-crouch-edge', title: 'Shift held at the edge of the platform: the step stops, no fall', note: 1, steps: ["key('ShiftLeft', true); G.Walk.p.yaw = Math.PI / 2; key('KeyW', true); walk(900); key('KeyW', false); walk(20)", 'side(2.4, -.35)', 'wait:6000'] },
    ] },
    { id: 'help', w: 1280, h: 800, dpr: 1, start, shots: [
      { name: 'keys-help', title: 'The help card: Shift / C crouch, run with Ctrl or W twice', note: 2, steps: ['(()=>{ try { G.Mouse.desk = true } catch (e) {} G.Walk.act("menu"); G.Walk.act("m-help"); return 1 })()', 'wait:4000'] },
    ] },
  ],
};
