// light switches by rooms: the living room at night lit and dark, the switch itself, a single lamp switched off
import { game, TOWN } from './lib.mjs';
const at = (x, y, z, yaw, pitch) => `(()=>{ const p = G.Walk.p; p.fly = true; p.x = ${x}; p.y = ${y}; p.z = ${z}; p.vy = 0; p.yaw = ${yaw}; p.pitch = ${pitch}; return 1 })()`;
// tap the nearest thing with the given id, as a finger in the 👆 mode does
const TAP = `window.tapId = id => { const W = G.Walk, w = W.w, p = W.p; let b = null, bd = 1e9; for (const i of w.insts) if (i && i.id === id) { const d = Math.hypot(i.x - p.x, i.z - p.z) + 4 * Math.abs(i.y - p.y - 6); if (d < bd) { bd = d; b = i; } } G.Build.mode = 'look'; G.Build.tap({ inst: w.insts.indexOf(b) + 1 }); G.Build.select(null); return b ? 1 : 0; }; 1`;
const ROOM = at(31, 65, 44, -Math.PI / 2 + .3, 0), SW = at(29.5, 65, 47.5, Math.PI / 2, 0);
export default {
  start: [...game(TOWN, 20261129), TAP, 'G.Walk.setNight(true); 1', ROOM],
  shots: [
    { name: 'switch-room-on', title: 'The living room at night with its lights on', steps: ['wait:12000'] },
    { name: 'switch-on', title: 'The light switch by the opening to the hall', steps: [SW, 'wait:8000'] },
    { name: 'switch-off', title: 'A tap on the switch: the rocker flips and the room goes dark, the hall behind the opening stays lit', steps: [`tapId('light_switch')`, 'wait:10000'] },
    { name: 'switch-room-off', title: 'The same living room with the lights off: the chandelier, the floor lamp and the table lamp are out', steps: [ROOM, 'wait:10000'] },
    { name: 'switch-one-lamp', title: 'A tap on a single lamp switches only that lamp: the table lamp is back on', steps: [`tapId('table_lamp')`, 'wait:10000'] },
  ],
};
