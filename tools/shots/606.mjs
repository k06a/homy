// build 606: the light of a lamp stops at the first body in its way (src/game/19_shade.js, tools/lampshade.test.mjs). A street of the
// town at night: the player's car stands with its head lights on, another car stands in its beam; then an animal in the beam.
// The picture "before" is the same frame drawn with the bodies not asked (Shade.on = false).
import S from './372.mjs';
const AHEAD = `(()=>{ window.OC = other("car", -24, -13.5, Math.PI / 2, 12); return OC.id })()`;
const DEER = `(()=>{ const T = G.Town; T.cars.splice(T.cars.indexOf(OC), 1); const it = G.Lib.byId.deer || G.Lib.byId.horse || G.Lib.byId.cow, c = G.Fauna.make(it, HC.x + 30, HC.y, HC.z - 1, 0); window.AN = c; const x = c.x, y = c.y, z = c.z; setInterval(() => { c.x = x; c.y = y; c.z = z; c.yaw = 0; c.go = false; c.wait = 9; }, 16); return it.id })()`;
export default {
  start: [...S.start, 'car("car", -60, -13.5, Math.PI / 2, 901)', 'night(23)', AHEAD, 'go(30, -.4)', 'go(60, 0)', '(()=>{ G.Fp.on = false; return 1 })()'],
  shots: [
    { name: 'headlights-stop-at-car', title: 'Night: head lights no longer shine through cars. The car ahead stands in the beam: its back is lit, the road beyond it lies in its shadow, and the light goes on past it on both sides', steps: ['cam(Math.PI / 2 + .85, -.55, 1)', 'wait:20000'] },
    { name: 'headlights-through-car-before', title: 'Before: the same frame with the bodies not asked. The road beyond the car ahead is lit as if the car were not there', steps: ['(()=>{ G.Shade.on = false; return 1 })()', 'wait:6000'] },
    { name: 'headlights-from-ahead', title: 'Seen from ahead: the front of the car in the beam is dark, for the lamps are behind it', steps: ['(()=>{ G.Shade.on = true; return 1 })()', 'cam(-Math.PI / 2 - .5, -.3, .9)', 'wait:12000'] },
    { name: 'animal-in-beam', title: 'One law for everything that moves: an animal standing in the beam has a shadow behind it too', steps: [DEER, 'cam(Math.PI / 2 + .85, -.55, .8)', 'wait:15000'] },
  ],
};
