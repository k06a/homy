// Build 747: the leaves of the trees planted in the land of mushrooms are foliage (tools/treesoft.test.mjs). The village of world 777 where
// a resident stood with the head in the hard block of a crown; the picture is taken from the yard, beside the low tree they stood under.
import { game, TOWN, LOAD } from './lib.mjs';
const AT = [1155, -326], EYE = [1177, -305, 11];   // the place they stood at; the eye: x, z and the height over the ground there
const PUT = `(()=>{ const W = G.Walk, p = W.p, y = W.w.T.at(${EYE[0]}, ${EYE[1]}) + ${EYE[2]}; G.Fp.on = false; W.night = false; G.Wx && G.Wx.setMode && G.Wx.setMode(1); p.fly = true; for (let i = 0; i < 20; i++) { p.x = ${EYE[0]}; p.z = ${EYE[1]}; p.y = y; p.vy = 0; W.update(1 / 30); }
  p.x = ${EYE[0]}; p.z = ${EYE[1]}; p.y = y; p.yaw = Math.atan2(${AT[0]} - p.x, ${AT[1]} - p.z); p.pitch = -.16; return 1 })()`.replace(/\n\s*/g, ' ');
export default {
  start: game({ ...TOWN, site: ['island'] }, 777),
  shots: [{ name: 'village-mushroom-land', note: 1, title: '🍄 A village of the mushroom land: the crowns of its trees are leaves, and a low one is walked through', steps: [PUT, 'wait:1500', LOAD, PUT, 'wait:6000'] }],
};
