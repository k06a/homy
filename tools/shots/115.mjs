// music: the two switches in the menu and sound samples of the score (rendered by the game itself, off line)
import { game, TOWN } from './lib.mjs';
const MOOD = { home: { home: 1, night: 0, fly: 0, town: 0, bio: 'meadow' }, out: { home: 0, night: 0, fly: 0, town: 0, bio: 'meadow' }, fly: { home: 0, night: 0, fly: 1, town: 0, bio: 'meadow' }, night: { home: 0, night: 1, fly: 0, town: 0, bio: 'meadow' } };
// louder than in the game, where the music stays under the sound effects
const sample = (sec, mood, seed, from = 0) => `audio:{file}=(()=>{ const M = G.Music, v = M.vol, MOOD = ${JSON.stringify(MOOD)}; M.vol = 2.6; const r = M.render(${sec}, ${mood}, ${seed}, ${from}); M.vol = v; return r })()`;
const click = act => [`document.querySelector('[data-act=${act}]').click(); 1`, 'wait:800'];
export default {
  start: [...game(TOWN, 20261129), 'G.Walk.act("menu"); 1', 'wait:800'],
  shots: [
    { name: 'menu-music-and-sounds', title: 'The ☰ menu: music and sounds have a switch each', steps: [] },
    { name: 'menu-music-off', title: 'Music off, sounds stay on (both choices are remembered)', steps: click('m-mus') },
    { name: 'music-journey', file: 'music-journey.mp3', title: 'A sample of the score, 100 seconds of one world: at home, then out in the garden, then in flight, then the night', steps: [...click('m-mus'), sample(100, `n => MOOD[n < 5 ? 'home' : n < 10 ? 'out' : n < 14 ? 'fly' : 'night']`, 20261129)] },
    { name: 'music-another-world', file: 'music-another-world.mp3', title: 'Another world sings another piece (seed 7, outdoors by day, in the snow)', steps: [sample(60, `Object.assign({}, MOOD.out, { bio: 'snow' })`, 7, 8)] },
  ],
};
