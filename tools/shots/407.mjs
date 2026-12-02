// v407: the stick at the wheel is a direction (Drive.input, src/game/73_aim.js): the car goes where the stick is pulled, the keys stay
// the pedals and the wheel. And from above on a phone the buttons of the seat sit in the bottom corner again (Walk.layoutHud counted the
// rows the map hides). A phone held upright, a car on the home street (lane z = −13.5, facing +x = right on the map).
import { game, TOWN } from './lib.mjs';
// a car on the street with the player at the wheel, standing; from above (🎮) when top
const CAR = top => `(()=>{ const W = G.Walk, p = W.p; if (p.fly) W.act('fly'); W.night = false; if (W.ride) { G.Drive.exit(true); G.Drive.end(); } G.Town.cars.splice(0);
  const c = G.Town.build('car', 0, -13.5, Math.PI / 2, { solo: 1, seed: 7 }); G.Town.cars.push(c); c.y = Math.floor(W.w.meta.spawn.y); c.mode = 'park'; c.v = 0; G.Town.place(c, 0);
  Object.assign(p, { x: c.x, y: c.y, z: c.z - 6, vy: 0, yaw: Math.PI / 2, pitch: -.1, ground: true }); window.HC = c; window.HV = 0; G.Drive.enter({ u: c, n: 0, now: 1 }); G.Drive.end(); p.yaw = Math.PI / 2;
  const B = G.BigMap; if (${top}) { if (!B.on) W.act('bmplay'); else if (!B.play) B.setPlay(true); B.pz = .55; } else { if (B.on) B.close(true); if (!W.tp) W.act('tp'); p.pitch = -.25; } return 1 })()`.replace(/\n/g, ' ');
// the stick pulled to (jx, jy) of its ring for s seconds of game time, frame by frame; the ring stays drawn where the thumb is, the car is
// then stopped so the picture shows where it went
// the stick pulled to (jx, jy) of its ring for s seconds of game time, frame by frame; the ring is drawn where the thumb is (on the ring
// the map shows from above). For the picture the car is held still, and the next pull lets it roll on at the speed it had
const PULL = (jx, jy, s) => `(()=>{ const W = G.Walk, jb = document.querySelector('#joyb'); jb.classList.remove('hidden'); jb.style.left = '86px'; jb.style.top = (innerHeight - 153) + 'px';
  if (window.HV) HC.v = HV; W.stick(${jx}, ${jy}); for (let i = 0; i < ${s} * 30; i++) W.update(1 / 30); window.HV = HC.v; HC.v = 0; const k = [W.joy[0], W.joy[1]]; W.joy[0] = W.joy[1] = 0; W.update(1 / 30); W.joy[0] = k[0]; W.joy[1] = k[1];
  setTimeout(() => { W.joy[0] = W.joy[1] = 0; }, 0); return 1 })()`.replace(/\n/g, ' ');
const S = [...game({ ...TOWN, site: ['town'] }, 20261129, true), `(()=>{ G.Quality.lock = 7; return 1 })()`, 'wait:8000'];
export default {
  scenes: [
    { id: 'top', w: 393, h: 760, dpr: 2, start: [...S, CAR(1), 'wait:15000'], shots: [
      { name: 'top-buttons', title: 'From above on a phone: 🚪 🔥 📯 📻 sit in the bottom corner again, not in the middle of the right edge', note: 2, steps: ['wait:3000'] },
      { name: 'top-pull-up', title: 'The stick pulled up: the car turns up the screen and drives there', note: 1, steps: [PULL(0, -1, 2.4), 'wait:9000'] },
      { name: 'top-pull-back', title: 'Standing, the stick pulled behind the car (left): it backs up along the road, rear first', note: 1, steps: [CAR(1), 'wait:5000', PULL(-1, 0, 1.6), 'wait:9000'] },
    ] },
    { id: 'chase', w: 393, h: 760, dpr: 2, start: [...S, CAR(0), 'wait:15000'], shots: [
      { name: 'chase-pull-left', title: 'Behind the car: the stick pulled left, the car turned left and drives that way (the camera turned with it)', note: 1, steps: [PULL(-1, 0, 1.6), 'wait:9000'] },
    ] },
  ],
};
