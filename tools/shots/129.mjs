// undo and redo in the bottom row of world tools, the history panel on a hold of ↩️
import { game, TOWN } from './lib.mjs';
// a few edits in the yard (the player turns away from the house), done through the same commands as the tools
const EDITS = `(()=>{ const W=G.Walk,B=G.Build,w=W.w,p=W.p; W.night=false; p.yaw+=Math.PI; p.pitch=-.2; const s=Math.sin(p.yaw),c=Math.cos(p.yaw), at=(f,r)=>[Math.round(p.x+s*f+c*r),Math.round(p.z+c*f-s*r)], y=Math.round(p.y);
  const col=(f,r,h,hex)=>{ const [x,z]=at(f,r), id=w.bid(0,hex); return Array.from({length:h},(_,i)=>[x,y+i,z,id]); };
  W.setMode('add'); B.setBlocks([...col(9,-2,4,'#e43b44'),...col(9,-1,4,'#e43b44'),...col(9,0,4,'#e43b44')]); B.setBlocks(col(9,2,3,'#63c74d'));
  W.setMode('paint'); B.setBlocks(col(9,-1,4,'#feae34')); W.setMode('del'); B.setBlocks(col(9,0,4,'#000').slice(2).map(c=>[c[0],c[1],c[2],0])); W.setMode('add'); B.setBlocks(col(9,4,2,'#0099db')); W.setMode('look'); return 1 })()`.replace(/\n/g, ' ');
const scene = (id, w, h) => ({
  id, w, h, dpr: 2, start: [...game(TOWN, 20261129), EDITS, 'wait:8000'],
  shots: [
    { name: id + '-bottom-row', title: 'Undo and redo sit in the bottom row, next to the tools that change the world', steps: ['G.Walk.act("undo"); 1', 'wait:8000'] },
    { name: id + '-history', title: 'Holding ↩️ opens the history: every step with its icon, the undone one is dim', steps: ['G.Walk.act("hist"); 1', 'wait:3000'] },
    { name: id + '-step', title: 'A tap on a step shows the world right after it and frames the place of the change; "Keep this" or "As it was" decides', steps: ['G.Walk.act("h-go", { dataset: { k: 2 } }); 1', 'wait:10000'] },
  ],
});
export default { scenes: [scene('phone', 393, 852), scene('side', 852, 393)] };
