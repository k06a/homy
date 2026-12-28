// Build 770: traffic that gets on (Town.giveWay, Town.rdFull, Town.tee), and the camera of the ride among other vehicles (Cine.over).
import { RIDE, ride } from './lib.mjs';
const NEAR = `(()=>{ const c = G.Taxi.car, s = Math.sin(c.yaw), o = Math.cos(c.yaw); return Math.abs(c.v) > 8 && G.Town.cars.some(k => k !== c && Math.abs(k.v) > 4 && Math.hypot(k.x - c.x, k.z - c.z) < 130 && (k.x - c.x) * s + (k.z - c.z) * o > 0); })()`;   // (somebody drives not far ahead)
const shot = (name, id, secs, note, title, at, when) => ({ name, note, title, steps: ride(id, secs, at, when) });
export default {
  start: RIDE,
  shots: [shot('among-high', 'high', 6, 1, '🚦 The morning peak keeps moving', 60, NEAR), shot('among-drift', 'drift', 5, 3, '🎥 The camera of the ride among other cars', 300, NEAR), shot('among-front', 'front', 5, 3, '🎥 From the front', 500)],
};
