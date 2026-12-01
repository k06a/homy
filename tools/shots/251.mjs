// The fixes the generator tests found (v251, GENV gh 4 · gl 3 · gw 13). The start screen: the tropical villa with its thatch on the walls
// (before, the steep roof hovered above them), the old rules of gh 3 beside it for comparison; the trees of the lot hang together
const base = { type: 'any', floors: 2, beds: 3, baths: 2, area: 4, lot: 5, water: ['pool'], yard: ['terrace', 'flowers'], outs: [], trees: 2, fence: 2, site: ['forest'], biome: 'any', town: 0, roof: 'any', style: 'any', extras: ['furnish'], life: [] };
const seed = (s, P = {}) => [`(()=>{ Object.assign(G.P, ${JSON.stringify(P)}); G.UIStart.setSeed(${s}); Object.assign(G.P, ${JSON.stringify(P)}); G.UIStart.render(); return 1 })()`, 'wait:35000'];
export default {
  scenes: [{
    id: 'start',
    start: ['wait:6000', `localStorage.setItem('hsh.lang', JSON.stringify('en')); Object.assign(G.P, ${JSON.stringify(base)}); G.UIStart.render(); 1`, 'wait:20000'],
    shots: [
      { name: 'pavilion-roof-fixed', title: 'Seed 134, a tropical villa: the thatch rests on the walls and its eaves hang below their top (GENV gh 4)', steps: seed(134, { gh: 4, gl: 3, gw: 13 }) },
      { name: 'pavilion-roof-before', title: 'The same villa by the rules of gh 3 (worlds made before v251 keep them): the roof floats above the walls with a slit under it', steps: seed(134, { gh: 3, gl: 2, gw: 10 }) },
    ],
  }],
};
