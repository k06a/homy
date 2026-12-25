// Build 740: fields of one crop round the settlements (19_field.js) and the waves of the wind that run over them (19_gust.js WAVE;
// tools/field.test.mjs, tools/wind.test.mjs). The home street of a new world with wheat, sunflowers and lavender across the road; the wind is held at
// a second when it is fresh, so the light bands of the waves stand still for the picture.
import { game, view, LOAD } from './lib.mjs';
const P = { type: 'cottage', site: [], biome: 'meadow', trees: 2, town: 1, lot: 5, area: 3 };
const HOLD = `(()=>{ G.Wx.take(1); let b = 0, B = 0; for (let t = 100; t < 900; t += 3) { const s = G.Wind.slow(t); if (s > B && s < 1.25) { B = s; b = t; } } window.WT = b; G.Wx.clock = () => window.WT; G.Fp.on = false; G.Quality.lock = 5; return B })()`;
const at = (x, z, up, yaw, pitch) => `G => [${x}, ${z}, G.Walk.w.T.at(${x}, ${z}) + ${up}, ${yaw}, ${pitch}]`;
export default {
  start: [...game(P, 323441721), HOLD],
  shots: [
    { name: 'fields-by-home', note: 1, title: '🌾 Fields of one crop lie across the road from the home', steps: [...view(at(330, 60, 110, 3.0, -.4)), LOAD] },
    { name: 'wind-in-the-wheat', note: 2, title: '🌬️ The wind runs over the wheat in waves', steps: [...view(at(270, -90, 30, 3.0, -.28)), LOAD] },
    { name: 'fields-from-afar', note: 3, title: '🚜 From afar one sees what each field is doing now', steps: [...view(at(400, 230, 260, 3.0, -.42)), LOAD] },
  ],
};
