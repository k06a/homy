// Villas come up often when the seed picks the house type (GENV.gh 3, 40_house.js pickType). The start screen with the 🎲 type, one seed after another
const base = { type: 'any', floors: 2, beds: 3, baths: 2, area: 4, lot: 5, water: ['pool'], yard: ['terrace', 'flowers'], outs: [], trees: 1, fence: 2, site: ['forest'], biome: 'any', town: 0, roof: 'any', style: 'any', extras: ['furnish'], life: [] };
const seed = (s, P = {}) => [`(()=>{ Object.assign(G.P, ${JSON.stringify(P)}); G.UIStart.setSeed(${s}); G.UIStart.render(); return 1 })()`, 'wait:35000'];
const shot = (s, title, P) => ({ name: 'villa-seed-' + s, title, steps: seed(s, P) });
export default {
  scenes: [{
    id: 'start',
    start: ['wait:6000', `localStorage.setItem('hsh.lang', JSON.stringify('en')); Object.assign(G.P, ${JSON.stringify(base)}); G.UIStart.render(); 1`, 'wait:20000'],
    shots: [
      shot(160, 'The start screen, house type 🎲: seed 160 made a villa with a double-height room, a frame, fins, a roof deck and a sunken court'),
      shot(100, 'Seed 100: a box turned across the house flies over the pool'),
      shot(141, 'Seed 141: a crossing box with a frame and a sunken court'),
      shot(122, 'Seed 122 in the snow: a double-height living room, a framed top box'),
      shot(112, 'Seed 112: an L around the pool, a frame, fins and a roof deck'),
      shot(109, 'Seed 109: a patio villa around a court'),
      shot(134, 'Seed 134: a tropical villa under steep thatched roofs'),
    ],
  }],
};
