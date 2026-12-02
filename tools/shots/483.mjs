// v482: the 🚤 launch works again (Slip.spot asks the boat's own body, src/game/79_slip.js): the scene of build 464, the car backs the
// trailer down the slipway of a rental and the boat floats off astern.
import all from './464.mjs';
export default { scenes: all.scenes.map(s => ({ ...s, shots: s.shots.filter(q => /^slip-(ramp|launch)$/.test(q.name)).map(q => ({ ...q, note: 1 })) })).filter(s => s.shots.length) };
