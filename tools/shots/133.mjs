// Roads stay clear: reeds no longer grow through the deck of a bridge, roots and low limbs of giant trees stop at the road to town
import { game, view, TOWN } from './lib.mjs';
// from the home end of the bridge along the deck, towards the far bank
const RIV = `G=>{const T=G.Walk.w.T,r=T.rx(-20); return [r-T.rv*52, -20, 78, T.rv*Math.PI/2, -.28]}`;
// on the road to town, looking at the town
const LINK = `G=>{const k=G.Walk.w.T.link; return [k.x, -100, 82, Math.PI, -.25]}`;
const sc = (id, P, seed, title, cam) => ({ id, w: 1280, h: 720, dpr: 1, start: game({ ...TOWN, ...P }, seed), shots: [{ name: id, title, steps: view(cam, 0, 30000, true) }] });
export default { scenes: [
  sc('bridge-river', { site: ['river'] }, 2, 'The bridge over the river: the reeds stay in the water under the deck', RIV),
  sc('bridge-swamp', { site: ['river'], biome: 'swamp' }, 3, 'The same in a swamp, where the reeds are the thickest', RIV),
  sc('town-road-roots', {}, 8, 'The road to town beside a giant tree: its roots stop at the edge of the asphalt', LINK),
] };
