// v371: the ice-cream van tours every town now, also those whose streets have no sidewalk (yards and car parks right by the road):
// its stops find the ground past the asphalt, and where there is no sidewalk the kids wait at the edge of the road (79_icevan.js)
import base from './365.mjs';
export default { start: base.start, shots: base.shots.filter(s => s.name === 'van') };
