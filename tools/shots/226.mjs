// v226: nitro in the fast vehicles (sports car, coupe, convertible, motorcycle): 🔥 instead of the jump button, flames from the exhaust,
// a charge that burns down in a few seconds and comes back on its own
import S from './139.mjs';
// the player in a sports car on the home street with the throttle and 🔥 held, the camera behind; the flames are frozen for the picture
const BURN = `(()=>{ const W = G.Walk, sp = W.w.meta.spawn; car('car_sport', Math.round(sp.x) - 60, -13.5, Math.PI / 2); W.keys.nitro = true; W.joy = [0, -1];
  for (let i = 0; i < 80; i++) W.update(1 / 60); cam(Math.PI / 2 - .5, -.2); for (let i = 0; i < 12; i++) W.update(1 / 60);
  G.Crash.hold = 1; W.joy = [0, 0]; HC.v = 0; return HC.v.toFixed(0) + ' charge ' + HC.nq.toFixed(2); })()`.replace(/\n/g, ' ');
// a race of two equal sports cars from one line on a strip: the player's with 🔥 held, the other without; 3 s of full throttle
const RACE = `(()=>{ const W = G.Walk, w = W.w, y0 = Math.floor(w.meta.spawn.y) + 40; G.Crash.hold = 0; W.keys.nitro = false;
  for (let x = -20; x <= 20; x++) for (let z = -30; z <= 260; z++) { w.set(x, y0 - 1, z, z === 0 || z === 1 ? 2 : 1); for (let Y = y0; Y < y0 + 16; Y++) if (w.get(x, Y, z)) w.set(x, Y, z, 0); }
  car('car_sport', -8, 0, 0); HC.y = y0; HC.z = 2 - HC.len / 2; G.Town.place(HC, 0); const me = HC;
  const o = G.Town.build('car_sport', 8, 0, 0, { solo: 1, seed: 7 }); G.Town.cars.push(o); o.mode = 'park'; o.y = y0; o.v = 0; o.z = 2 - o.len / 2; G.Town.place(o, 0);
  W.keys.nitro = true; W.joy = [0, -1]; for (let i = 0; i < 180; i++) { W.update(1 / 60); G.Drive.pedal(o, G.Vcls.get(o), 1, 1 / 60); G.Town.place(o, 1 / 60); }
  W.keys.nitro = false; W.joy = [0, 0]; const r = 'nitro ' + (me.z + me.len / 2 - 2).toFixed(0) + ' (' + me.v.toFixed(0) + '), plain ' + (o.z + o.len / 2 - 2).toFixed(0) + ' (' + o.v.toFixed(0) + ')';
  G.Crash.hold = 1; me.v = 0; o.v = 0; look(-30, y0 + 60, 20, .32, -.42); return r; })()`.replace(/\n/g, ' ');
export default {
  start: [...S.start, '(()=>{ G.Fp.on = false; return 1 })()'],
  shots: [
    { name: 'nitro-flames', title: 'A sports car with 🔥 held: flames from both exhaust pipes, the button shows the charge left', steps: [BURN, 'wait:8000'] },
    { name: 'nitro-race', title: 'Two equal sports cars, 3 s of full throttle from one line: with nitro (left) and without', steps: [RACE, 'wait:9000'] },
  ],
};
