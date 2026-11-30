// first person on a swing: the view pitches with the seat
import { game, TOWN } from './lib.mjs';
import sit from './100.mjs';
// the look is set level; the picture is taken when the swing is near the wanted end of its arc (lean of the seat, radians)
const AT = sign => [`G.Walk.p.pitch = 0; 1`, 'wait:800', `until:G.Sit.O.tilt*${sign}>.4`];
export default {
  start: [...game(TOWN, 20261129), sit.start.at(-2), `(()=>{G.Walk.night=false; return put('swing_set', 16, 64, 96, 0)})()`, 'wait:1500', `go('swing_set')`, 'wait:9000'],
  shots: [
    { name: 'swing-one-end', title: 'First person on the swing with the look held level: at one end of the arc the view tips to the sky', steps: AT(1) },
    { name: 'swing-other-end', title: 'Half a swing later the same look points at the ground', steps: AT(-1) },
  ],
};
