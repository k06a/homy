// v215: no rain under a roof; the 🌦️ row fits the narrowest phone
import { game, TOWN, view } from './lib.mjs';
const inside = `(() => { const W = G.Walk, p = W.p, b = W.w.meta.box; G.Wx.setMode(3); p.fly = true; p.x = (b.x0 + b.x1) / 2; p.z = (b.z0 + b.z1) / 2; p.y = (W.w.meta.ly || 0) + 13; p.yaw = 3.14; p.pitch = 0; for (let i = 0; i < 120; i++) W.update(1 / 60); return 1; })()`;
const menu = "(() => { const W = G.Walk; W.mtab = 'w'; W.helpOn = false; W.menu(1); })(); 1";
export default {
  start: ['size:900,560', ...game(TOWN, 20261129), 'wait:2000'],
  shots: [
    { name: 'rain-indoors-dry', title: 'Rain outside, dry in the hallway: drops only in the window', steps: [inside, 'wait:12000'] },
    { name: 'weather-row-phone', title: 'The 🌦️ Weather row on a 320 px phone', steps: ['size:320,568', 'wait:3000', menu, 'wait:4000'] },
  ],
};
