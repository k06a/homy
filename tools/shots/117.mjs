// the start-screen preview: real furniture on the cut floors (no emoji), and the neighbours' houses in exact voxels
const V = (o, ms = 9000) => [`(()=>{const d=G.UIStart.demo; Object.assign(d, ${JSON.stringify(o)}, {auto:false}); G.UIStart.cutUI(); return 1})()`, 'wait:' + ms];
export default {
  start: ['wait:6000', `localStorage.setItem('hsh.lang', JSON.stringify('en')); Object.assign(G.P, {type:'castle',floors:2,site:['town'],town:2,extras:['furnish'],biome:'meadow'}); G.UIStart.render(); G.UIStart.setSeed(20261129); 1`, 'wait:3000', ...V({ zoom: 2.2, yaw: 3.75, pitch: .55, cut: 0 }, 1000), 'until:G.UIStart.demo.land._idle', 'wait:3000'],
  shots: [
    { name: 'preview-neighbours', title: 'The neighbours next door stand in the preview as real houses, in the same exact voxels as your own', steps: V({ zoom: 2.2, yaw: 3.75, pitch: .55, cut: 0 }) },
    { name: 'preview-neighbours-side', title: 'A neighbour between the camera and the lot is no longer sliced away: only what really hides the lot is cut', steps: V({ zoom: 1.3, yaw: 1.2, pitch: .55, cut: 0 }) },
    { name: 'preview-floor-1', title: 'The ground floor cut open: real furniture, no emoji lying on the rooms', steps: V({ zoom: .7, yaw: 3.75, pitch: 1, cut: 2 }) },
    { name: 'preview-floor-2', title: 'The upper floor cut open', steps: V({ zoom: .7, yaw: 3.75, pitch: 1, cut: 1 }) },
    { name: 'preview-floors-street', title: 'The cut goes through the neighbours too: their rooms and furniture are there as well', steps: V({ zoom: 1.5, yaw: 4.6, pitch: .8, cut: 1 }) },
  ],
};
