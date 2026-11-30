// v164: the microphone has three states (off, heard nearby, heard everywhere) and voices are louder than the game
// (src/game/82_voice.js). The other players and who is talking are put up by hand, as in 163.mjs
import { game, TOWN } from './lib.mjs';
const PEOPLE = `(()=>{ const N=G.Net,V=G.Voice,W=G.Walk,p=W.p; localStorage.setItem('hsh.nick', JSON.stringify('Anton')); [[1,'Mila','🐼',14,22],[2,'Tim','🦖',-16,30],[3,'Zoe','🦩',300,500]].forEach(([id,n,z,dx,dz])=>{ N.addPlayer({id,u:'U'+id,n,z,me:{h:id}}); N.roster.set('U'+id,{u:'U'+id,n,z,me:N.players.get(id).me,t:Date.now(),ro:false,id}); const a=new Float32Array(9); a[1]=p.x+dx*Math.cos(p.yaw)+dz*Math.sin(p.yaw); a[2]=p.y; a[3]=p.z-dx*Math.sin(p.yaw)+dz*Math.cos(p.yaw); a[4]=p.yaw+Math.PI; N.players.get(id).to=a; }); N.ui(); return 1 })()`;
// the talk marks are repainted by the voice timer: keep the wanted picture in place while the shot is taken
const HOLD = (mode, talk) => `(()=>{ const N=G.Net,V=G.Voice; clearInterval(window.VH); V.mic=${mode ? '{stop(){}}' : 'null'}; V.mode=${mode}; N.ui(); window.VH=setInterval(()=>{ V.talk=new Set(${JSON.stringify(talk)}); V.paint(); },50); return 1 })()`;
export default {
  start: [...game(TOWN, 20261129, true), 'wait:4000', 'G.Walk.p.pitch=-.08; G.Net.open(); 1', 'until:G.Net.role === "host"', 'G.Net.close(); 1', PEOPLE, 'wait:6000'],
  shots: [
    { name: 'mic-off', title: 'The microphone is off: nobody hears you. A tap on the button goes through off, near, everywhere', steps: [HOLD(0, [1]), 'wait:3000'] },
    { name: 'mic-near', title: 'Heard nearby: only those within 30 m hear you, and your voice is not sent to anybody farther', steps: [HOLD(1, [0, 1]), 'wait:3000'] },
    { name: 'mic-everywhere', title: 'Heard everywhere: far away your voice turns into a quiet radio voice and reaches the whole world', steps: [HOLD(2, [0]), 'wait:3000'] },
  ],
};
