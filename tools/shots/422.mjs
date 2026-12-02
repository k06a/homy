// v422: the scene that froze before the fix (a street act's set picked with a negative day number): the old well and the fairy ring of build 383
import d from './383.mjs';
export default { scenes: d.scenes.filter(s => s.id === 'snow-c') };
