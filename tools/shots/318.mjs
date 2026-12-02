// v318: the car horn (📯 / H) and the car radio (📻 / R): seven stations composed on the fly, the same moment for every player
import { game, TOWN } from './lib.mjs';
// car(kind, x, z, yaw, seed): a vehicle on the street with the player at the wheel; go(n): n frames with the gas held; cam(yaw, pitch): third person
const LIB = `window.car = (kind, x, z, yaw, seed) => { const W = G.Walk, p = W.p, T = G.Town; if (p.fly) W.act('fly'); if (W.tp) W.act('tp'); W.night = false; if (W.ride) { G.Drive.exit(true); G.Drive.end(); } T.carT = 1e9; T.routeT = 1e9; T.cars.length = 0;
  const c = T.build(kind, x, z, yaw, { solo: 1, seed }); T.cars.push(c); const g = G.Ground.at(x, z, W.w.meta.spawn.y + 2); c.y = g == null ? Math.floor(W.w.meta.spawn.y) : g; c.mode = 'park'; c.v = 0; T.place(c, 0);
  Object.assign(p, { x: x + 3, y: c.y, z, vy: 0, yaw, pitch: -.1, ground: true }); window.HC = c; G.Drive.enter({ u: c, n: 0, now: 1 }); G.Drive.end(); p.yaw = yaw; return c.id; };
window.go = (n, thr, st) => { const W = G.Walk; W.joy = [st || 0, thr == null ? -1 : thr]; for (let i = 0; i < n; i++) W.update(1 / 60); W.joy = [0, 0]; return HC.v.toFixed(1); };
window.cam = (yaw, pitch) => { const W = G.Walk, p = W.p; if (!W.tp) W.act('tp'); p.yaw = yaw; p.pitch = pitch; return 1; }; 1`.replace(/\n/g, ' ');
// the stations from one fixed moment (2026-12-02 00:10 UTC): anybody who tunes in then hears exactly this
const T0 = Date.UTC(2026, 11, 2, 0, 10) / 1000;
const station = (i, n) => ({ name: 'radio-' + n, file: 'radio-' + n + '.mp3', title: '', steps: [`audio:{file}=G.Radio.render(${i}, 45, ${T0})`] });
const ST = ['carousel', 'clouds', 'pop-wave', 'jazz-cafe', 'rock-garage', 'classics', 'tropics'], TITLES = ['🎠 88.3 Carousel: the children\'s station', '☁️ 90.4 Clouds: chill with the dust of a record', '✨ 92.7 Pop Wave', '🎷 96.1 Jazz Café: swing, walking bass', '🎸 100.5 Rock Garage: power chords through a fuzz', '🎻 103.8 Classics: strings, harp, flute, waltzes too', '🌴 107.2 Tropics: reggae and calypso'];
const HORNS = `G.Horn.render([[{ id: 'car', seed: 1 }, .5], [{ id: 'car', seed: 2 }, .25], [{ id: 'car', seed: 3 }, 1.2], [{ id: 'car_mini', seed: 4 }, .4], [{ id: 'car_bus', seed: 5 }, 1], [{ id: 'car_fire', seed: 6 }, 1.2], [{ id: 'scooter', seed: 7 }, .3], [{ id: 'ferry', seed: 8 }, 1.8]])`;
export default {
  start: [...game({ ...TOWN, site: ['town'] }, 20261129, true), LIB, '(()=>{ G.Quality.lock = 7; return 1 })()', 'wait:8000'],
  shots: [
    { name: 'radio-at-the-wheel', title: 'At the wheel: 📯 the horn (hold it, or H) and 📻 the radio (or R) took the place of crouching; every car is tuned to a station of its own', steps: ['car("car", -40, -13.5, Math.PI / 2, 900)', 'go(40)', 'wait:3000', '(()=>{ G.Radio.next(1); return 1 })()', 'wait:300'] },
    { name: 'horn-held', title: 'The horn held down: the button lights up, the people around hear this car\'s own two notes from where it stands', steps: ['cam(Math.PI / 2 + 2.3, -.3)', '(()=>{ G.Walk.keys.horn = true; const b = document.querySelector("[data-hold=horn]"); if (b) b.classList.add("down"); return 1 })()', 'go(3)', 'wait:6000'] },
    ...ST.map((n, i) => Object.assign(station(i, n), { title: TITLES[i] + ' (45 s from 00:10 UTC on 2 December 2026, the same for everybody who listens then)' })),
    { name: 'horns', file: 'horns.mp3', title: 'Horns: three cars (each its own pair of notes), a city car, a bus, a fire engine with three notes, a moped and the ferry', steps: ['audio:{file}=' + HORNS] },
  ],
};
