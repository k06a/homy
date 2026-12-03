// build 488: whoever is invited to a game of the town comes (Sport.inv asks Folk.free), no game goes on after its players have to be
// home, and the line-up of a tug of war fits its ground (79_sport.js). The helpers and the towns are those of the sports of build 445.
import { LOAD } from './lib.mjs';
import sports from './445.mjs';
const close = '(()=>{ G.Who.close(); G.Mind.bubs.length=0; return 1 })()';
// how many of the invited are at the game (Sport.here: those whose day has it)
const HERE = `(()=>{ const se=window.GG; return se&&se.who ? se.sp.id+': '+G.Sport.here(se).length+' of '+se.who.length+' invited are here, the game needs '+se.sp.N[0] : 'no game' })()`;
const shot = (name, title, ids, d, h, da, note) => ({ name, title, note, steps: [close, `GAME('${ids}')`, LOAD, 'wait:3000', `FRAME(${d},${h},${da || 0})`, HERE, LOAD, 'wait:4000'] });
export default {
  start: sports.start,
  shots: [
    shot('baseball', 'Bat and ball in the meadow: the pitcher, the batter and the fielders are all here, everybody who was invited came', 'baseball,lapta,cricket', 40, 28, .3, 1),
    shot('evening-game', 'A game of the yard with everybody it was set up for', 'foot_yard,dodgeball,handball,hockey', 34, 26, 0, 2),
    shot('tug', 'A tug of war with full teams stays on its lawn', 'tug', 30, 20, .3, 3),
  ],
};
