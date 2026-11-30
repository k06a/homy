// the flowing score: the same sound samples as in build 115, rendered anew
import music from './115.mjs';
export default { start: ['wait:6000'], shots: music.shots.filter(s => s.file).map(s => ({ ...s, steps: s.steps.slice(-1) })) };
