// v383: ten odds and ends of the land (33_odds.js, GENV.gw 43), each in a world where it stands near the house:
// fairy ring, anthill, cairn, stone circle, old well, ruined cottage, old campfire, hot spring, shipwreck, moon gate.
import { game, view } from './lib.mjs';
const SET = '(()=>{ G.Quality.lock = 3; G.Fp.on = false; G.Law.harm = () => false; G.Walk.dayT = 600; G.Wx.hold = 0; G.Wx.bolts.length = 0; G.Wx.setMode(1); return 1 })()';
// the camera dist cells from the thing of that kind nearest to (X, Z) (and ok(o), JS text), hgt cells over the ground there, at angle ang from the thing's own turn
const look = (kind, X, Z, dist, hgt, ang = .6, ok = 'null') => view(`G=>{ const T = G.Walk.w.T, o = G.Odds.near(T, '${kind}', ${X}, ${Z}, 400, ${ok}) || G.Odds.near(T, '${kind}', 0, 0, 2400, ${ok});
  const a = ${ang} + o.d * Math.PI / 2, x = o.x + Math.sin(a) * ${dist}, z = o.z + Math.cos(a) * ${dist}, y = Math.max(o.y, T.at(x, z)) + ${hgt};
  return [x, z, y, Math.atan2(o.x - x, o.z - z), -Math.atan2(y - o.y - 3, ${dist})] }`, 0, 20000, true);
const P = (site, biome) => ({ type: 'any', site, biome, town: 1 });
const SNOW = [...game(P(['mount', 'lake'], 'snow'), 11077), SET];
export default {
  scenes: [
    // two shots a browser: after four far jumps in one page the land stopped loading on the release runner and the next shots froze
    { id: 'snow', start: SNOW, shots: [
      { name: 'cairn', note: 1, title: '🪨 A cairn: flat stones piled up on a mountain pass', steps: look('cairn', 211, -224, 13, 5) },
      { name: 'hot-spring', note: 1, title: '♨️ A hot spring in the snow: turquoise water in a rim of mineral crust', steps: look('spring', -302, -337, 26, 12) },
    ] },
    { id: 'snow-b', start: SNOW, shots: [
      { name: 'ruined-cottage', note: 1, title: '🏚️ A ruined cottage: broken stone walls, the gable end and the chimney stack still standing, moss on top', steps: look('ruin', 503, -294, 34, 14) },
      { name: 'stone-circle', note: 1, title: '🗿 A stone circle with lintels and a fallen stone, an altar stone in the middle', steps: look('henge', -187, -578, 44, 16) },
    ] },
    { id: 'snow-c', start: SNOW, shots: [
      { name: 'old-well', note: 1, title: '🪣 An old well with a windlass, a bucket and a little roof', steps: look('well', 754, -526, 20, 8) },
      { name: 'fairy-ring', note: 1, title: '🍄 A fairy ring: mushrooms in a circle of darker grass', steps: look('fairy', -349, -770, 16, 8, .6, 'o => o.b !== 8') },
    ] },
    { id: 'snow-d', start: SNOW, shots: [
      { name: 'anthill', note: 1, title: '🐜 An anthill in the forest', steps: look('ants', -523, 272, 11, 10) },
      { name: 'old-campfire', note: 1, title: '🔥 An old campfire: embers in a ring of stones, logs to sit on', steps: look('camp', -933, -119, 12, 9) },
    ] },
    { id: 'sakura', start: [...game(P(['sea'], 'sakura'), 22066), SET], shots: [
      { name: 'moongate', note: 1, title: '🌕 A moon gate in the sakura land, a stone path and two stone lanterns', steps: look('moongate', 39, -200, 26, 6, 0) },
    ] },
    { id: 'beach', start: [...game(P(['sea'], 'tropic'), 7777), SET], shots: [
      { name: 'shipwreck', note: 1, title: '⚓ A shipwreck half sunk in the sand of a sea beach, its mast lying beside it', steps: look('wreck', -682, 217, 30, 14, 1.2) },
    ] },
  ],
};
