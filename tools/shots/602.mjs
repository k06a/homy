// Under the ground or under the sky (35_under.js Under.sky; the recipe is tools/shots/under-sky.mjs): a place inside a town 12 m lower
// than its streets, by day. Before it was the underground of the town: a black sky and no far land. Then a service tunnel of the same
// town, where the dark stays.
import { start, FIND, GO, DECK } from './under-sky.mjs';
export default {
  start: [...start, FIND],
  shots: [
    { name: 'under-sky', note: 0, title: 'Lower than the streets of a town and under the open sky: the day sky and the far land are drawn, the place has its name', steps: [GO(0), 'wait:45000'] },
    { name: 'tunnel', note: 0, title: 'A service tunnel of the same town: shut off from the sky, so the dark of the underground stays', steps: [DECK, 'wait:30000'] },
  ],
};
