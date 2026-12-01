// v287: no player id in the corner: the buttons of the players were taken for keys of the keyboard on a computer
import { game, TOWN, LOAD } from './lib.mjs';
// two players who were here before and one who is here (made up: only the list beside the minimap is shown), on a computer
const PLAYERS = `(()=>{const N=G.Net,p=G.Walk.p; N.role='host'; for(const [i,u] of [[1,'SX5PG7CAC9R7DDRP'],[2,'AB3CD4EF5GH6JK7LM']]) N.roster.set(u,{u,id:0,t:Date.now()-i*1000,z:'🦖',n:''}); const a=new Float32Array(9); a[0]=3; a[1]=p.x+20; a[2]=p.y; a[3]=p.z; N.players.set(3,{id:3,n:'',z:'🐰',to:a,me:null}); N.ui(); document.getElementById('hud').classList.add('desk'); return 1})()`;
const START = [...game(TOWN, 20261139), LOAD];
export default {
  scenes: [
    { id: 'desk', start: START, shots: [
      { name: 'players-no-id', title: 'Players beside the minimap on a computer: the corner is clean, the key letters stay on the tool buttons', steps: [PLAYERS, 'wait:3000'] },
    ] },
  ],
};
