// build 495: the ground under the post of a block signal is asked of the shared finder (Ground.at): Train asked Town.ground, which build
// 493 took away, and threw in every frame near a signal. The signal of build 494's pictures stands and shows its aspect.
import S from './494.mjs';
const line = S.scenes.find(c => c.shots.some(s => s.name === 'signal'));
export default { scenes: [{ ...line, id: 'signal', shots: line.shots.filter(s => s.name === 'signal').map(s => ({ ...s, name: 'signal-post', title: 'A block signal beside the track stands on its ground and shows its aspect: near one the game threw an error in every frame (build 494)' })) }] };
