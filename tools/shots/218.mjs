// v218: buses are 20 times rarer than cars; the line and its stops still work
import { game, TOWN } from './lib.mjs';
// the camera over the bus stop by the house; secs of traffic first (bus: make the next bus due right away)
const street = (secs, bus) => `(() => { const W = G.Walk, T = G.Town, p = W.p, N = T.net(); W.night = false; p.fly = true;
  const st = N.bus, i = N.busStops[0].s | 0, hx = st.x[i], hz = st.z[i], put = () => { p.x = hx + 30; p.z = hz - 45; p.y = 64 + 30; p.vy = 0; p.yaw = Math.atan2(-30, 45); p.pitch = -.5; };
  ${bus ? 'T.met = T.busAt;' : ''} for (let i = 0; i < 30 * ${secs}; i++) { put(); W.update(1 / 30);
    ${bus ? "const b = T.cars.find(c => c.kind === 'car_bus' && c.route && c.route.at && (c.route.stops[c.route.i] || {}).name === 'home'); if (b) { return 'bus'; }" : ''} }
  return T.cars.length; })()`;
export default {
  start: ['size:1000,620', ...game(TOWN, 20261139), 'wait:2000'],
  shots: [
    { name: 'street-traffic', title: 'Traffic on the home street: cars come and go, a bus only about once per 20 cars', steps: [street(150, false), 'wait:30000'] },
    { name: 'bus-at-the-stop', title: 'The bus line still runs: when its turn comes, the bus pulls in at the stop by the house', steps: [street(240, true), 'wait:30000'] },
  ],
};
