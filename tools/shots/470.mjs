// build 465: the cable of a chairlift on the one rail physics (77_lift.js Lift.cable, 09_rphys.js): riding a chair up, the drive keeping
// the cable on the clock with the rider as its load. The scene and the helpers are those of build 446 (tools/shots/446.mjs).
import S from './446.mjs';
const ride = S.shots.find(s => s.name === 'lift-ride');
export default {
  start: S.start,
  shots: [
    { name: 'lift-cable', note: 1, title: 'Riding a chair up: the cable is a rail body now, its drive keeps it on the clock with you as its load', steps: ride.steps },
  ],
};
