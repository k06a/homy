// v65: the road to town, the bus route, the traffic light and trips to parking places
import { game, TOWN, view } from './lib.mjs';
export default {
  start: game(TOWN, 20261129),
  shots: [
    { name: 'home-stop', title: 'Bus stop by the house', steps: view('G=>{const N=G.Town.net(); return [N.hs+26,-9,71,-2.62,-.22]}', 17) },
    { name: 'traffic-light', title: 'Traffic light at the junction with the road to town', steps: view('G=>{const N=G.Town.net(); return [N.kx+40,-22,84,-Math.PI/2,-.35]}', 22) },
    { name: 'road-to-town', title: 'The road from the home street to the town', steps: view('G=>{const N=G.Town.net(); return [N.kx-3,-70,98,Math.PI,-.33]}', 30, 45000) },
    { name: 'avenue', title: 'The avenue: bus bays and cars parked at the kerb', steps: view('G=>{const N=G.Town.net(); return [N.kx-3,N.a.z1+30,N.y+55,Math.PI,-.5]}', 70, 45000) },
    { name: 'roundabout', title: 'The roundabout around the central square', steps: view('G=>{const N=G.Town.net(); return [N.kx+2,N.a.z0+95,N.y+60,Math.PI,-.62]}', 40, 45000) },
  ],
};
