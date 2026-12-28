// Build 775: a city builds a second row of houses behind the one along the street (WV_DEEP_GW, tools/sizes.test.mjs). The same city as in 769.mjs, from the same place.
import { game, view, TOWN, LOAD } from './lib.mjs';
const CITY = `G => { const T = G.Walk.w.T; let b = null; for (let z = -2; z <= 2; z++) for (let x = -2; x <= 2; x++) { const s = G.Settle.cell(T, x, z).s; if (s && s.kind === 2 && Math.max(Math.abs(x), Math.abs(z)) < 2 && s.z < 0) b = s; }
  console.log('city', b.name, b.x, b.z, 'radius', b.R, 'buildings', G.Settle.plan(G.Walk.w, b).bld.length); return [b.x, b.z + 540, b.y + 860, Math.PI, -.98]; }`;
export default {
  start: [...game({ ...TOWN, site: ['town'] }, 1650085453), `(()=>{ G.Town.update = () => {}; G.Walk.w.fogR = 1400; G.Wx.setMode(1); G.Walk.dayT = 386; return 1 })()`],
  shots: [{ name: 'deep-city', note: 5, title: '🏙️ A city built up behind its streets', steps: [...view(CITY, 0, 3000), LOAD, 'wait:15000', LOAD, 'wait:8000'] }],
};
