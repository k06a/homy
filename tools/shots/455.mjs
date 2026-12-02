// build 455: light brighter than white (19_glow.js, 20_hdr.js): lamps, head lights, glowing plants shine over white; on an ordinary
// screen the excess spills into a pixel halo, on an HDR screen it is shown as it is. "before" = the same frame with the glow off
import S372 from './372.mjs';
import S102 from './102.mjs';
const OFF = '(()=>{ G.Glow.ok = false; return 1 })()', ON = '(()=>{ G.Glow.ok = true; return 1 })()';
const street = { id: 'glow-street', w: 1180, h: 820, start: S372.start, shots: [
  { name: 'glow-street-night', title: 'Night street: head lights and lamps are brighter than white and spill into a soft pixel halo; nothing else in the picture changed', steps: ['car("car", -60, -13.5, Math.PI / 2, 901)', 'night(23)', 'go(40, -.6)', 'cam(Math.PI / 2 + .35, -.15, .35)', ON, 'wait:15000'] },
  { name: 'glow-street-before', title: 'The same frame as before this build: the lamps stop at white', steps: [OFF, 'wait:6000'] },
  { name: 'glow-street-traffic', title: 'Traffic after dark: every lamp of every car through the same glow', steps: [ON, '(()=>{ const T = G.Town; T.carT = 0; T.routeT = 0; T.rdN = 0; return 1 })()', 'cam(-Math.PI / 2 - .35, -.3, .7)', 'wait:25000'] },
] };
const m = S102.scenes[1];
const forest = { id: 'glow-mushroom', w: 1180, h: 820, start: m.start, shots: [
  { name: 'glow-mushroom-night', title: 'The mushroom forest at night: the glowing plants shine over white', steps: ['go(0)', 'G.Walk.night=true; 1', ON, 'wait:40000'] },
  { name: 'glow-mushroom-before', title: 'The same glade as before this build', steps: [OFF, 'wait:8000'] },
] };
export default { scenes: [street, forest] };
