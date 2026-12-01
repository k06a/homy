// running: Shift, the joystick past the edge of its ring, a click of the left stick; a quicker, leaning body with wider swings
import { game, TOWN } from './lib.mjs';
// go(run, yaw): from the gate, a second of walking or running along yaw (relative to the gate), then the world holds still (Walk.update and
// the body's own tick are paused) so the picture shows the pose of that pace. side(a, pitch): the third-person camera turned by a around the body.
// free(): everything runs again
const LIB = `window.free = () => { const W = G.Walk; if (W._u) { W.update = W._u; W.meTick = W._m; W._u = null; } W.joy = [0, 0]; W.keys = {}; W.jr = false; return 1; };
window.go = (run, yaw) => { free(); const W = G.Walk, p = W.p, s = W.w.meta.spawn; if (p.fly) W.act('fly'); W.night = false; Object.assign(p, { x: s.x, y: s.y, z: s.z, yaw: s.yaw + yaw, pitch: -.12, vy: 0 }); W.eyeY = p.y + 8; W.runK = 0;
  W.keys.ShiftLeft = !!run; W.joy = [0, -1]; const x0 = p.x, z0 = p.z; for (let i = 0; i < 60; i++) { W.update(1 / 60); W.meTick(1 / 60); }
  const v = Math.hypot(p.x - x0, p.z - z0); W._u = W.update; W._m = W.meTick; W.update = () => {}; W.meTick = () => {}; return (v / 5).toFixed(1) + ' m/s, gait ' + W.me.gait.toFixed(2); };
window.side = (a, pt) => { const W = G.Walk, p = W.p; W.tp = 1; W.setZoom(.35); p.yaw = W.me.yaw + a; p.pitch = pt == null ? -.15 : pt; return 1; };
window.fp = pt => { const W = G.Walk, p = W.p; W.setZoom(0); p.yaw = W.me.yaw; p.pitch = pt; return 1; }; 1`.replace(/\n/g, ' ');
const Q = `(()=>{ G.Quality.lock = 7; return 1 })()`;
const start = [...game(TOWN, 20261129), LIB, Q, 'wait:20000'];
const JOY = `(()=>{ const W = G.Walk, jb = document.querySelector('#joyb'); jb.classList.remove('hidden'); jb.style.left = (innerWidth * .2) + 'px'; jb.style.top = (innerHeight * .78) + 'px'; W.stick(.25, -1.6); return 1 })()`;
export default {
  scenes: [
    { id: 'land', w: 1180, h: 820, dpr: 1, start, shots: [
      { name: 'run-side', title: 'Running, seen from the side: quicker steps, wide swings of the arms and legs, the body leaning into the run (about 1.8 times the walking pace)', steps: ['go(1, Math.PI / 2)', 'side(2.3)', 'wait:9000'] },
      { name: 'walk-side', title: 'Walking, the same place, for comparison', steps: ['go(0, Math.PI / 2)', 'side(2.3)', 'wait:9000'] },
      { name: 'run-first-person', title: 'Running in first person: the fists pump in front of the chest, the head dips a little with every step', steps: ['go(1, Math.PI / 2)', 'fp(-.3)', 'wait:9000'] },
    ] },
    { id: 'phone', w: 393, h: 852, dpr: 2, start, shots: [
      { name: 'run-joystick', title: 'Phone: the joystick pushed past the edge of its ring runs; the ring and the knob light up', steps: ['go(1, Math.PI)', 'fp(-.1)', JOY, 'wait:9000'] },
    ] },
  ],
};
