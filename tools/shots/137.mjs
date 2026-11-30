// the sun crosses the sky in 18 minutes and the moon in 6: the same hours of the day, three and two times slower
import { game, TOWN } from './lib.mjs';
const at = h => `(()=>{ const W=G.Walk,p=W.p; W.dayT = ${h} >= 7 && ${h} < 21 ? (${h} - 7) / 14 * 1080 : 1080 + ((${h} - 21 + 24) % 24) / 10 * 360; W._night = W.dayT > 1080; G.Sky.t = null; p.fly = true; p.x = 60; p.z = -3; p.y = 78; p.yaw = 0; p.pitch = .12; for (let i = 0; i < 30; i++) W.update(1/60); return [G.Life.hourOf(W.dayT).toFixed(2), W.dayT|0] })()`;
export default {
  start: game(TOWN, 20261129),
  shots: [
    { name: 'sun-morning', title: '9:00, the sun is still low: it now needs 18 minutes from sunrise to sunset', steps: [at(9), 'wait:30000'] },
    { name: 'sun-evening', title: '20:00, a long evening before the sunset', steps: [at(20), 'wait:30000'] },
    { name: 'moon-night', title: '1:00, the moon crosses the sky in 6 minutes', steps: [at(1), 'wait:30000'] },
  ],
};
