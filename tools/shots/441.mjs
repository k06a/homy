// parts of a model drawn in groups, each on its own bone (src/game/62_items.js partGroups): the picture is the same as before, in fewer draw calls
import S from './432.mjs';
const row = S.shots.find(s => s.name === 'legs-riders-row'), bike = S.shots.find(s => s.name === 'legs-bike-pedals-1');
export default {
  start: S.start,
  shots: [
    { ...bike, name: 'groups-bike', title: 'A cyclist and the bicycle: body, arms, thighs, shins, wheels and cranks in two draw calls', note: 1 },
    { ...row, name: 'groups-riders', title: 'Riders at rest: every person and every animal is one draw call, every joint on its own matrix', note: 1 },
  ],
};
