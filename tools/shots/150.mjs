// the character editor: the player's own character put together from parts
import { game, TOWN } from './lib.mjs';
const look = (q, yaw) => `(()=>{const M=G.Me,W=G.Walk; M.q=M.fix(Object.assign({b:2,h:1,f:0,g:0,t:0,s:0,o:0,x:0,c:['#f2c9a0','#5a3a22','#e8604c','#3a5fa8','#3a2a22','#1b1b1f','#3e8948','#1b1b1f','#feae34']},${JSON.stringify(q)})); M.apply(true); M.render(); W.me.yaw=W.p.yaw+Math.PI+${yaw}; return 1})()`;
export default {
  start: [...game({ ...TOWN, site: ['town'] }, 20261129), `(()=>{const p=G.Walk.p; G.Walk.night=false; p.fly=false; p.x=20; p.z=-20; p.y=66; p.yaw=.6; return 1})()`, 'wait:3000', 'G.Me.open(); 1', 'wait:6000'],
  shots: [
    { name: 'character-editor', title: 'The character editor (☰ → 🧍 ✏️): the camera turns to the character, the sheet steps through build, hair, face, glasses, hat, top, bottom and extra, and picks the colours', steps: [look({ h: 8, g: 1, t: 1, x: 2, s: 1, o: 1, c: ['#e0ac7e', '#8a5a36', '#feae34', '#3a5fa8', '#f4f4f0', '#1b1b1f', '#e43b44', '#1b1b1f', '#3e8948'] }, .45), 'wait:9000'] },
    { name: 'character-crown-and-cape', title: 'Another look made in a few taps: curls, a beard, a crown and a cape', steps: [look({ b: 3, h: 9, f: 3, t: 7, x: 4, c: ['#9a6440', '#1b1b1f', '#68386c', '#2a2a30', '#3a2a22', '#1b1b1f', '#fee761', '#1b1b1f', '#b8443c'] }, -.5), 'wait:9000'] },
    { name: 'character-kid-with-bows', title: 'A small build with pigtails, bows, a skirt and a scarf, seen from behind', steps: [look({ b: 0, h: 4, t: 5, o: 2, x: 1, c: ['#f6d5b4', '#d8a85a', '#f77bba', '#e8604c', '#f4f4f0', '#1b1b1f', '#feae34', '#1b1b1f', '#2ce8f5'] }, 2.5), 'wait:9000'] },
    { name: 'character-in-the-world', title: 'Back in the game the character walks around in the third person view', steps: ['G.Me.close(); G.Walk.tp=1; G.Walk.p.yaw=1.75; G.Walk.p.pitch=-.12; G.Walk.keys.KeyW=true; 1', 'wait:5000'] },
  ],
};
