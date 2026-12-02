// v468: the HUD lays itself out in the next frame, never inside its ResizeObserver (no "ResizeObserver loop" error card after a turn
// of the phone); water that wakes while a repair crew puts blocks back no longer throws (Fix.frame, Flood.open)
import { game, TOWN, LOAD } from './lib.mjs';
export default {
  scenes: [
    { id: 'turn', w: 393, h: 852, start: [...game(TOWN, 20261129), LOAD, 'wait:4000'], shots: [
      { name: 'hud-portrait', note: 1, title: 'A phone held upright: the HUD laid out', steps: ['wait:600'] },
    ] },
    { id: 'turned', w: 852, h: 393, start: [...game(TOWN, 20261129), LOAD, 'wait:4000'], shots: [
      { name: 'hud-landscape', note: 1, title: 'Turned on its side: laid out again a frame later, no error card', steps: ['wait:600'] },
    ] },
  ],
};
