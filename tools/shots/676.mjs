// Build 676: a run asked for in the address (?perf=idle) on a page that takes the player back into the saved world of the last visit.
// The world is made and saved, then the same page is opened again with the run in its address: the lines at the top are the run's own.
import { game, TOWN } from './lib.mjs';
export default {
  scenes: [
    { id: 'perf-start', w: 440, h: 796, dpr: 2, start: [...game(TOWN, 20261129), 'wait:8000', '(async()=>{ G.Save.pos(); G.Save.ent(); await G.Save.now(); return 1 })()', 'wait:3000'], shots: [
      { name: 'perf-run-in-saved-world', note: 1, title: 'The page opened again with ?perf=idle while a saved world is there: the run waits for the game to start, says which world it is in and ends with its numbers, where it used to end with an error',
        steps: ["setTimeout(() => { location.search = '?perf=idle'; }, 100); 1", 'wait:8000', "until:!!(window.G && G.Game.up && /done|error/.test(G.Perf.log.join(' ')))", 'wait:1500'] },
    ] },
  ],
};
