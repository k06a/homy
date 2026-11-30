// every house type on the start screen (the menu on the left shows the tradition and the type picked), then a street built in one tradition
import { game, TOWN, view } from './lib.mjs';
const TYPES = [['cottage', 'Cottage', 2, 5], ['tudor', 'Half-timbered house: a dark frame with braces over a brick ground floor', 2, 5], ['french', 'Mansard house: a mansard roof with dormers, tall sash windows', 2, 5],
  ['dutch', 'Dutch gable house: stepped gables above the roof', 2, 5], ['castle', 'Castle', 2, 5], ['manor', 'Manor: a portico with a pediment', 2, 5],
  ['chalet', 'Chalet', 2, 5], ['nordic', 'Nordic house: painted boards, white corner boards, sometimes a grass roof', 2, 5], ['izba', 'Izba: log ends at the corners and carved window surrounds', 1, 9], ['terem', 'Terem: a tent roof with an onion dome', 2, 5],
  ['medit', 'Mediterranean house: an arcade along the front, arched windows, low tiled roof', 2, 5], ['greek', 'Cycladic house: whitewashed walls and a blue dome', 2, 5], ['riad', 'Riad: stepped merlons, a tile band, a tiled portal with lanterns', 2, 11], ['adobe', 'Adobe house: a clay parapet, roof beams sticking out, a veranda on posts', 2, 5],
  ['japan', 'Minka', 2, 5], ['china', 'Chinese house: red posts and lattices, upturned roof corners, lanterns', 2, 5], ['tropic', 'Bungalow: a thatched roof over a gallery on posts', 1, 9], ['gadang', 'Rumah gadang: a saddleback roof with horns', 1, 9],
  ['villa', 'Villa', 2, 5], ['barnhouse', 'Barnhouse: dark wood, no eaves, glazed gables', 2, 5], ['farm', 'Farmhouse: a gambrel roof and a veranda with a railing', 2, 5], ['victorian', 'Victorian house: a corner turret, a veranda, tall windows', 3, 11]];
const pick = (t, fl, seed) => [`(()=>{Object.assign(G.P,{type:'${t}',floors:${fl},roof:'any',style:'any',site:[],biome:'meadow',town:0,area:3,lot:1,yard:['flowers'],extras:[],outs:[],water:[],trees:1,fence:1}); G.UIStart.render(); G.UIStart.setSeed(${seed}); const d=G.UIStart.demo; d.auto=false; d.yaw=3.75; d.zoom=1.05; d.pitch=.35; return 1})()`, 'wait:9000'];
export default {
  scenes: [
    { id: 'types', start: ['wait:6000', `localStorage.setItem('hsh.lang', JSON.stringify('en')); 1`], shots: TYPES.map(([t, title, fl, seed]) => ({ name: 'type-' + t, title, steps: pick(t, fl, seed) })) },
    { id: 'street', start: game(Object.assign({}, TOWN, { type: 'north', site: ['town'], extras: ['garage', 'furnish'] }), 20261129),
      shots: [{ name: 'street-tradition', title: 'Most neighbours of a street build in one tradition, picked by the seed and the nature around', steps: ['G.Quality.lock = 7; 1', ...view('G => [G.Walk.p.x - 30, -130, 125, 0, -.35]', 0, 70000)] }] },
  ],
};
