// v123: the mouse on a computer: a click captures the pointer, the buttons act at the crosshair, the wheel changes the tool or the camera distance
import { game, TOWN } from './lib.mjs';
const face = (yaw, pitch) => `(()=>{const p=G.Walk.p; G.Walk.night=false; p.yaw=${yaw}; p.pitch=${pitch}; return 1})()`;
export default {
  start: [...game({ ...TOWN, site: ['town'] }, 20261129, true), 'G.Mouse.desk=true; G.Quality.lock=7; 1', 'wait:40000'],
  shots: [
    { name: 'mouse-captured', title: 'A click on the world captures the mouse: the head follows it, the crosshair marks the block the pickaxe will take, Esc gives the pointer back', steps: [
      face(.6, -.45), 'click:590,300', 'wait:1500', 'G.Walk.setMode("del"); 1', 'mmove:60,20', 'wait:1500', 'click:590,300', 'wait:400', 'click:590,300,right', 'wait:300', 'G.Mouse.told=false; G.Mouse.sync(); document.exitPointerLock(); 1', 'wait:800', 'click:590,300', 'wait:1200'] },
    { name: 'mouse-wheel-third-person', title: 'Third person: the wheel moves the camera closer or further away', steps: [
      'G.Walk.setMode("look"); if(!G.Walk.tp) G.Walk.act("tp"); 1', face(2.4, -.35), 'wheel:400', 'wheel:400', 'wait:6000'] },
    { name: 'mouse-help', title: 'The ☰ menu gives the pointer back; its help lists the mouse and the keys', steps: [
      'G.Walk.helpOn=true; G.Walk.act("menu"); 1', 'wait:1500', '(()=>{const m=document.querySelector("#menu"); m.scrollTop=m.scrollHeight; return String(!!document.pointerLockElement)})()', 'wait:500'] },
  ],
};
