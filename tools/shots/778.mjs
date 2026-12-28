// Build 778: the pilot of a police helicopter keeps up with one that circles (Rotor.aim, tools/rotorchase.test.mjs): 40 s of a flight on a
// dragon in a wide circle, seen from the saddle turned towards the helicopter. (A driver sends an animal off the place where it turns round: tools/rdend.test.mjs.)
import { game, TOWN } from './lib.mjs';
const SCENE = `(()=>{ const W = G.Walk, L = G.Law, w = W.w, p = W.p; W.night = false; W.dayT = 400; G.Fp.on = false; L.reset(w); p.y += 60;
  const b = G.Fauna.make(G.Lib.byId.dragon, p.x + 2, p.y, p.z + 9, 2.4), u = G.Drive.mount(b); G.Drive.enter({ u, n: 0, now: 1 }); for (let i = 0; i < 30; i++) W.update(1 / 30);
  L.wanted(); L.next = 1; const at = () => G.Ground.road(p.x, p.z) + 170;
  for (let i = 0; i < 40 * 30; i++) { W.keys = { KeyW: true }; p.yaw += .006; p.pitch = p.y < at() ? .3 : -.05; W.update(1 / 30); }
  const h = L.air[0]; W.keys = {}; if (!h) { console.log('no helicopter'); return 0; } console.log('helicopter', Math.round(Math.hypot(h.x - p.x, h.z - p.z)), 'cells off');
  p.yaw = Math.atan2(h.x - p.x, h.z - p.z); p.pitch = 0; W.update = () => {}; return 1 })()`.replace(/\n\s*/g, ' ');
export default {
  start: [...game({ ...TOWN, site: ['town'] }, 20261129), 'wait:8000'],
  shots: [{ name: 'beside-the-dragon', note: 2, title: 'A police helicopter beside a dragon rider who flies in a circle', steps: [SCENE, 'wait:6000'] }],
};
