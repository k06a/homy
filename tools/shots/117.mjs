// saved worlds on the start screen, a new world, and a world carried as a seed string or as a file
import { READY } from './lib.mjs';
const HIDE = `(()=>{const s=document.createElement('style'); s.textContent='#ver,#upd,#news{display:none!important}'; document.head.appendChild(s); return 1})()`;
// a world from start-screen options and a number seed: create it, let it save with its thumbnail, leave to the start screen
const world = (P, seed) => [`Object.assign(G.P, ${JSON.stringify(P)}); G.UIStart.mode(false); G.UIStart.render(); G.UIStart.setSeed(${seed}); 1`, 'wait:3000', 'G.Game.play(); 1', 'until:!!G.Walk.w', 'wait:15000', 'G.Save.touch(); G.Save.now(); 1', 'wait:4000'];
const CASTLE = { type: 'castle', floors: 3, site: ['sea', 'cliff'], biome: 'tropic', outs: ['shed', 'gazebo'] }, MINKA = { type: 'japan', floors: 1, site: ['lake', 'forest'], biome: 'sakura', outs: ['bath'] };
// the saved world as a file, the way Export writes it (a download cannot be watched in a headless browser), read back through Import
const FILE = `(async()=>{const e=G.Save.list()[0], d=await G.DB.get(e.id); const b=await new Response(new Blob([G.Save.enc({hsh:2,name:'Castle on the cliff',data:d})]).stream().pipeThrough(new CompressionStream('gzip'))).blob(); await G.Save.import(new File([b],'homy-castle.homy')); G.UIStart.mode(true); return b.size})()`;
export default {
  start: ['wait:6000', `localStorage.setItem('hsh.lang', JSON.stringify('en')); 1`, HIDE, READY, ...world(MINKA, 2024), 'G.Walk.exit(); 1', 'wait:2000', ...world(CASTLE, 777)],
  shots: [
    { name: 'game-menu-seed', title: 'In the game: the ☰ menu shows the seed string of the world (📋 copies it) and exports the world to a file', steps: ['G.Walk.menu(); 1', 'wait:1500'] },
    { name: 'worlds-home', title: 'The start screen opens with the saved worlds: ▶️ on the picture continues, ✏️ renames, 🌱 copies the seed, 📤 exports a file, 🗑️ deletes; “New world” leads to the options', steps: ['window.SEED = G.Save.list()[0].code; G.Walk.exit(); 1', 'wait:6000'] },
    { name: 'new-world', title: '“New world”: the seed field holds one hex string with the random part and every option; it follows each change, 📋 copies it, 💾 goes back to the list', steps: ['G.UIStart.mode(false); G.UIStart.shuffle(); 1', 'wait:6000'] },
    { name: 'seed-pasted', title: 'A pasted seed (here the castle world, typed in capitals with spaces) sets every option and shows that same world before “Create”', steps: [`G.UIStart.mode(true); G.UIStart.typed(SEED.toUpperCase().replace(/(.{4})/g, '$1 ')); 1`, 'wait:6000'] },
    { name: 'seed-typo', title: 'One wrong character is caught by the checksum and nothing changes', steps: [`G.UIStart.typed(SEED.slice(0, 12) + (SEED[12] === '0' ? '1' : '0') + SEED.slice(13)); 1`, 'wait:500'] },
    { name: 'file-imported', title: 'A world file imported back: it joins the list with its edits, people and clock', steps: ['wait:6000', FILE, 'wait:800'] },
    { name: 'worlds-phone', title: 'The same list on a phone', steps: ['wait:6000', 'size:393,852', 'wait:2500'] },
  ],
};
