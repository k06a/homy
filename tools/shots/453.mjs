// v453: a stair down the cliff behind the lot (35_stair.js, GENV.gw 65): beside the lookout deck of a house on a cliff, and one in every
// street slot along the rim. Three worlds: a sakura cliff over a lake by a mountain (timber, red lacquer), a desert cliff over a valley
// (masonry), a rocky island (timber down to a landing stage on the water).
// sv(i, d, up, du): the camera d cells out from the i-th stair (the home's first), up cells over its middle, du along the face;
// top1(i): over the top landing, looking down the stair
import { game, TOWN, view } from './lib.mjs';
const LIB = `window.stairs = () => G.Walk.w.T.stairs(-700, -700, 900, 900, []).sort((a, b) => Math.abs(a.k) - Math.abs(b.k));
window.sv = (i, d, up, du = 0) => { const s = stairs()[i], cx = s.x + s.e * (17 + du), cz = s.z + 5, cy = (s.y0 + s.yb) / 2, x = cx + s.e * du * .3, z = cz + d, y = Math.max(cy + up, G.Walk.w.T.at(x, z) + 6); return [x, z, y, Math.atan2(cx - x, cz - z), Math.atan2(cy - y, d)]; };
window.top1 = i => { const s = stairs()[i], x = s.x + s.e * 2, z = s.zt - 2, y = s.y0 + 14, tx = s.x + s.e * 18, tz = s.z + 8, ty = s.yb; return [x, z, y, Math.atan2(tx - x, tz - z), Math.atan2(ty - y, Math.hypot(tx - x, tz - z))]; };
window.dayLight = () => { G.Wx.take(1); G.Walk.dayT = 600; G.Fp.on = false; G.Quality.lock = 7; return 1; }; 1`.replace(/\n/g, ' ');
const P = (site, biome) => ({ ...TOWN, site, biome, town: site.includes('town') ? 2 : 0, outs: [] });
export default {
  scenes: [
    { id: 'sakura', start: [...game(P(['cliff', 'lake', 'mount'], 'sakura'), 20261202), LIB, 'dayLight()', 'wait:4000'], shots: [
      { name: 'stair-sakura', note: 1, title: 'A house on a sakura cliff over a lake: a stair now runs down the face beside the lookout deck, flights in turns with landings, red lacquered rails', steps: view('G => sv(0, 78, 10)', 0, 20000, true) },
      { name: 'stair-sakura-top', note: 1, title: 'From the top landing at the edge of the garden: the first flight goes down along the face', steps: view('G => top1(0)', 0, 15000, true) },
      { name: 'stair-sakura-foot', note: 1, title: 'From the shore at its foot: the way back up to the house', steps: view('G => sv(0, 34, -10)', 0, 15000, true) },
    ] },
    { id: 'desert', start: [...game(P(['cliff', 'town'], 'desert'), 20261203), LIB, 'dayLight()', 'wait:4000'], shots: [
      { name: 'stair-desert', note: 2, title: 'A desert cliff over a valley: masonry stairs with parapets and piers, cut into the rock where the face stands out', steps: view('G => sv(0, 70, 8)', 0, 20000, true) },
      { name: 'stair-desert-street', note: 2, title: 'Along a street on the cliff every slot has its own way down, so no lot is more than half a slot from one', steps: view('G => sv(1, 150, 40)', 0, 20000, true) },
    ] },
    { id: 'island', start: [...game(P(['cliff', 'island'], 'meadow'), 20261204), LIB, 'dayLight()', 'wait:4000'], shots: [
      { name: 'stair-island', note: 3, title: 'A rocky island: the stair ends on a landing stage on the water, so a swimmer or a boat can come up to the house', steps: view('G => sv(0, 72, 6)', 0, 20000, true) },
    ] },
  ],
};
