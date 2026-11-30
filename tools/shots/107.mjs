// a lighter bundle: the catalog models are drawn from their descriptions on start, and every language is inside the file
import { TOWN, READY } from './lib.mjs';
export default {
  start: ['wait:6000', `localStorage.setItem('hsh.lang', JSON.stringify('en')); Object.assign(G.P, ${JSON.stringify(TOWN)}); G.UIStart.setSeed(20261129); 1`, 'wait:25000', READY],
  shots: [
    { name: 'start-japanese-offline', title: 'The creation screen in Japanese: the language pack is unpacked from the bundle itself, nothing is fetched', steps: ['lang:ja', 'wait:1500'] },
    { name: 'catalog-generated-models', title: 'The catalog in Japanese: every model here was drawn from its description when the game started', steps: ['G.Game.play(); 1', 'until:!!G.Walk.w', 'wait:15000', 'G.Catalog.open(); 1', 'wait:3000'] },
    { name: 'street-generated-models', title: 'The street in English: cars, people and furniture are the same models as before, voxel for voxel', steps: ['G.Catalog.close(); 1', 'lang:en', `(()=>{const W=G.Walk,p=W.p; W.night=false; p.fly=true; p.x=-40; p.z=-30; p.y=W.w.T.at(-40,-30)+14; p.yaw=2.2; p.pitch=-.35; return 1})()`, 'wait:25000'] },
  ],
};
