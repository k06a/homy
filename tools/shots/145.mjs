// playing instruments: the Play button, the keys on the screen, songs to follow, bars and drum pads, sound samples
import { game, TOWN } from './lib.mjs';
// a piano with its stool, a guitar and a drum kit on the path in front of the house; at(inst, dz): stand in front of one
const SET = `(()=>{ const W = G.Walk, p = W.p, put = (id, x, y, z, r) => { const i = G.dbg.makeInst(G.Lib.byId[id], x, y, z, r || 0); W.w.addInst(i); return i; }; W.night = false;
const x = Math.round(p.x), y = Math.round(p.y), z = Math.round(p.z); window.PI = put('piano', x - 4, y, z + 6, 2); put('piano_stool', x - 2, y, z + 3, 0); window.GU = put('guitar', x + 8, y, z + 6, 2); window.DK = put('drum_kit', x - 18, y, z + 8, 2);
window.at = (i, dz) => { G.Jam.end(); G.Sit.end(); if (W.tp) W.act('tp'); p.x = i.x + i.d[0] / 2; p.z = i.z - dz; p.y = i.y; p.yaw = 0; p.pitch = -.3; G.Jam.nearT = 0; return 1; }; G.Sfx.init(); return at(PI, 5); })()`.replace(/\n/g, ' ');
const song = (id, s, name, title) => ({ name, file: name + '.mp3', title, steps: [`audio:{file}=G.Jam.render('${id}', ${s})`] });
export default {
  start: [...game(TOWN, 20261129), SET],
  shots: [
    { name: 'play-button', title: 'Next to an instrument the “Play music” button appears', steps: ['wait:4000'] },
    { name: 'piano-keys', title: 'At the piano: seated on the stool, the keyboard on the screen, a chord held', steps: [`G.Walk.act('jam'); 1`, 'wait:6000', `G.Jam.down(60, 1); G.Jam.down(64, 1); G.Jam.down(67, 1); 1`, 'wait:500'] },
    { name: 'piano-song', title: 'A song to follow: the game plays it once, then the next key is lit', steps: [`G.Jam.hush(); G.Jam.act('jam-s0'); 1`, 'wait:2500'] },
    { name: 'piano-third-person', title: 'Seen from outside: the player sits at the piano with busy hands', steps: [`G.Jam.song(-1); G.Walk.act('tp'); G.Walk.p.yaw += 2.4; G.Walk.p.pitch = -.3; 1`, 'wait:5000'] },
    { name: 'guitar-bars', title: 'Any other instrument: eight coloured bars of one scale', steps: [`at(GU, 3)`, 'wait:2500', `G.Walk.act('jam'); 1`, 'wait:4000', `G.Jam.down(64, 1); 1`, 'wait:400'] },
    { name: 'drum-pads', title: 'The drum kit: eight different hits', steps: [`at(DK, 3)`, 'wait:2500', `G.Walk.act('jam'); 1`, 'wait:4000', `G.Jam.down(62, 1); 1`, 'wait:400'] },
    song('piano', 0, 'sound-piano', 'Sound: the piano'), song('grand_piano', 4, 'sound-grand-piano', 'Sound: the grand piano'), song('synth', 1, 'sound-keyboard', 'Sound: the keyboard'),
    song('guitar', 3, 'sound-guitar', 'Sound: the guitar'), song('violin', 4, 'sound-violin', 'Sound: the violin'), song('harp', 0, 'sound-harp', 'Sound: the harp'),
    song('pan_flute', 1, 'sound-pan-flute', 'Sound: the pan flute'), song('accordion', 3, 'sound-accordion', 'Sound: the accordion'), song('drum_kit', 2, 'sound-drum-kit', 'Sound: the drum kit'),
  ],
};
