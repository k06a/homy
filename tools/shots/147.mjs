// crouching: the ⤵️ button under the jump, a lower eye and body, a slow walk and no stepping off an edge
import { game, TOWN } from './lib.mjs';
// stage(): a platform high in the air crossed by a wall with an opening 6 cells high (a standing body takes 9, a crouched one 6).
// go(n): n frames of walking forward. duck(v): crouch / stand up. side(a, pitch): third-person camera turned by a around the player.
const LIB = `window.stage = () => { const W = G.Walk, w = W.w, p = W.p, s = w.meta.spawn, X = Math.floor(s.x), Z = Math.floor(s.z), Y = Math.floor(s.y) + 60; if (p.fly) W.act('fly'); if (W.tp) W.act('tp'); W.night = false; W.duck = false; p.duck = 0;
  const id = w.get(X, Math.floor(s.y) - 1, Z) || 1; window.SX = X;
  for (let x = -6; x < 40; x++) for (let z = -8; z <= 8; z++) { w.set(X + x, Y - 1, Z + z, id); for (let y = 0; y < 14; y++) w.set(X + x, Y + y, Z + z, x >= 14 && x < 17 && (y >= 6 || Math.abs(z) > 2) ? id : 0); }
  Object.assign(p, { x: X + 6.5, y: Y, z: Z + .5, vy: 0, yaw: Math.PI / 2, pitch: -.12, ground: true }); W.eyeY = p.y + 8; return 1; };
window.go = n => { const W = G.Walk, p = W.p; W.joy = [0, -1]; for (let i = 0; i < n; i++) W.update(1 / 60); W.joy = [0, 0]; for (let i = 0; i < 30; i++) W.update(1 / 60); return [(p.x - SX).toFixed(2), p.duck, p.ground, (W.eyeY - p.y).toFixed(2)].join(' '); };
window.duck = v => { const W = G.Walk; W.duck = !!v; for (let i = 0; i < 40; i++) W.update(1 / 60); return W.p.duck; };
window.side = (a, pt) => { const W = G.Walk, p = W.p; if (!W.tp) W.act('tp'); p.yaw = Math.PI / 2 + a; p.pitch = pt == null ? -.2 : pt; return 1; }; 1`.replace(/\n/g, ' ');
const Q = `(()=>{ G.Quality.lock = 7; return 1 })()`;
const start = [...game(TOWN, 20261129), LIB, Q, 'wait:20000', 'stage()', 'wait:3000'];
export default {
  scenes: [
    { id: 'portrait', w: 393, h: 852, dpr: 2, start, shots: [
      { name: 'crouch-button-portrait', title: 'Phone, portrait: the crouch button under the jump; standing, the opening is too low', steps: ['go(10)', 'wait:5000'] },
      { name: 'crouch-on-portrait', title: 'Crouched: the button is lit, the eye is 60 cm lower and the opening is passable', steps: ['duck(1)', 'wait:5000'] },
    ] },
    { id: 'landscape', w: 852, h: 393, dpr: 2, start, shots: [
      { name: 'crouch-button-landscape', title: 'Phone, landscape: the crouch button under the jump', steps: ['G.Walk.toggleMode("del"); 1', 'go(10)', 'wait:5000'] },
      { name: 'crouch-under', title: 'Crouched under the wall, seen from the side', steps: ['G.Walk.toggleMode("del"); 1', 'duck(1)', 'go(95)', 'side(2.2, -.15)', 'wait:6000'] },
      { name: 'crouch-edge', title: 'Crouched at the edge of the platform: the step stops, no fall', steps: ['G.Walk.p.yaw = Math.PI / 2; go(900)', 'side(2.4, -.35)', 'wait:6000'] },
    ] },
  ],
};
