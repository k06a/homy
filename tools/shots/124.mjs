// grooves: a long sound sample in which the rhythm changes twice (home first, then outdoors by day, flight, night)
const MOOD = (home, fly, night) => `{ home: ${home}, night: ${night}, fly: ${fly}, town: 0, bio: 'meadow' }`;
export default {
  start: ['wait:6000'],
  shots: [{ name: 'music-grooves', file: 'music-grooves.mp3', title: 'Six minutes of one world: the rhythm changes about every two and a half minutes, with a breath in between',
    steps: [`audio:{file}=(()=>{ const M = G.Music, v = M.vol; M.vol = 2.6; const r = M.render(360, n => n < 6 ? ${MOOD(1, 0, 0)} : n < 50 ? ${MOOD(0, 0, 0)} : n < 56 ? ${MOOD(0, 1, 0)} : ${MOOD(0, 0, 1)}, 20261129, 0); M.vol = v; return r })()`] }],
};
