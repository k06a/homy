// v163: voice between players (src/game/82_voice.js). One browser cannot talk to itself, so the other players and who is talking
// are put up by hand; the real thing, an owner and two guests with fake microphones, is played by tools/voice.test.mjs
import { game, TOWN } from './lib.mjs';
const PEOPLE = `(()=>{ const N=G.Net,V=G.Voice,W=G.Walk,p=W.p; localStorage.setItem('hsh.nick', JSON.stringify('Anton')); [[1,'Mila','🐼',14,22],[2,'Tim','🦖',-16,30],[3,'Zoe','🦩',300,500]].forEach(([id,n,z,dx,dz])=>{ N.addPlayer({id,u:'U'+id,n,z,me:{h:id}}); N.roster.set('U'+id,{u:'U'+id,n,z,me:N.players.get(id).me,t:Date.now(),ro:false,id}); const a=new Float32Array(9); a[1]=p.x+dx*Math.cos(p.yaw)+dz*Math.sin(p.yaw); a[2]=p.y; a[3]=p.z-dx*Math.sin(p.yaw)+dz*Math.cos(p.yaw); a[4]=p.yaw+Math.PI; N.players.get(id).to=a; }); N.ui(); return 1 })()`;
// the talk marks are repainted by the voice timer: keep the wanted picture in place while the shot is taken
const HOLD = (mic, talk, muted, spk, sel) => `(()=>{ const N=G.Net,V=G.Voice; clearInterval(window.VH); V.mic=${mic ? '{stop(){}}' : 'null'}; V.spk=${spk}; V.muted=new Set(${JSON.stringify(muted)}); N.sel=${JSON.stringify(sel)}; N.ui(); window.VH=setInterval(()=>{ V.talk=new Set(${JSON.stringify(talk)}); V.paint(); },50); return 1 })()`;
export default {
  start: [...game(TOWN, 20261129, true), 'wait:4000', 'G.Walk.p.pitch=-.08; G.Net.open(); 1', 'until:G.Net.role === "host"', 'G.Net.close(); 1', PEOPLE, 'wait:6000'],
  shots: [
    { name: 'voice-switches', title: 'Two switches above the list of players: the microphone (whether the others hear you) and the sound (whether you hear them). The microphone is off until you switch it on', steps: [HOLD(false, [], [], true, ''), 'wait:3000'] },
    { name: 'voice-talking', title: 'Whoever talks is lit green in the list and above the head; your own microphone button lights up while you talk', steps: [HOLD(true, [0, 1], [], true, ''), 'wait:3000'] },
    { name: 'voice-mute-player', title: 'The menu of a player has a new row: do not hear this player. The muted one is marked in the list', steps: [HOLD(true, [2], ['U2'], true, 'p2'), 'wait:3000'] },
    { name: 'voice-sound-off', title: 'The sound switched off: nobody is heard, and nothing is sent to this device', steps: [HOLD(false, [1], [], false, ''), 'wait:3000'] },
  ],
};
