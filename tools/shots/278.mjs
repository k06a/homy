// v278: the way round through the meeting point (src/game/81_net.js, rlLink). One page cannot show two devices: the card of a guest and the
// list of the owner are filled by hand here; two browsers that really go round are tools/net.test.mjs (it forces the direct way to fail)
import { game, TOWN, READY } from './lib.mjs';
export default {
  start: ['wait:6000', `localStorage.setItem('hsh.lang', JSON.stringify('en')); 1`, READY, 'wait:3000'],
  shots: [
    { name: 'relay-connecting', title: 'No direct way between the devices: the game says why and goes round through the invitation service', steps: [
      `(()=>{ const N=G.Net; N.knock=()=>{}; N.role='guest'; N.code='K7MPQ4'; N.mqs=[{ok:true,close(){}}]; N.why='net'; N.st='relay'; N.stT=performance.now()-5000; N.inWorld=false; N.ui(); return 1 })()`, 'wait:1500'] },
    { name: 'relay-loading', title: 'The world comes in through the way round', steps: [
      `(()=>{ const N=G.Net; N.peers.set('host',{k:'host',bi:184000,link:{dead:true},pc:{close(){}}}); N.st='load'; N.ui(); return 1 })()`, 'wait:1500'] },
  ],
};
