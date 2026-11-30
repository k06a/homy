// the piano as a struck string: sound samples only (the opening of Für Elise on the upright and on the grand, a song of the game)
const ELISE = '[[76,0,0.21],[75,0.2,0.21],[76,0.4,0.21],[75,0.6,0.21],[76,0.8,0.21],[71,1,0.21],[74,1.2,0.21],[72,1.4,0.21],[69,1.6,0.63],[60,2.2,0.21],[64,2.4,0.21],[69,2.6,0.21],[71,2.8,0.63],[64,3.4,0.21],[68,3.6,0.21],[71,3.8,0.21],[72,4,0.63],[64,4.6,0.21],[76,4.8,0.21],[75,5,0.21],[76,5.2,0.21],[75,5.4,0.21],[76,5.6,0.21],[71,5.8,0.21],[74,6,0.21],[72,6.2,0.21],[69,6.4,0.63],[60,7,0.21],[64,7.2,0.21],[69,7.4,0.21],[71,7.6,0.63],[64,8.2,0.21],[72,8.4,0.21],[71,8.6,0.21],[69,8.8,1.68],[45,1.6,0.6],[52,1.8,0.6],[57,2,0.6],[40,2.8,0.6],[52,3,0.6],[56,3.2,0.6],[45,4,0.6],[52,4.2,0.6],[57,4.4,0.6],[45,6.4,0.6],[52,6.6,0.6],[57,6.8,0.6],[40,7.6,0.6],[52,7.8,0.6],[56,8,0.6],[45,8.8,0.6],[52,9,0.6],[57,9.2,1.2]]';
const snd = (name, title, js) => ({ name, file: name + '.mp3', title, steps: [`audio:{file}=${js}`] });
export default {
  start: ['wait:5000'],
  shots: [
    snd('piano-elise', 'Sound: the upright piano, the opening of Für Elise', `G.Jam.render('piano', ${ELISE})`),
    snd('grand-piano-elise', 'Sound: the grand piano, the same piece', `G.Jam.render('grand_piano', ${ELISE})`),
    snd('piano-twinkle', 'Sound: the upright piano, the first song of the game', `G.Jam.render('piano', 0)`),
    snd('piano-low-high', 'Sound: single keys from the bass to the top', `G.Jam.render('piano', [[33, 0, 1.6], [45, 1.8, 1.4], [57, 3.4, 1.2], [69, 4.8, 1.2], [81, 6.2, 1], [93, 7.4, 1], [48, 8.8, 3], [55, 8.8, 3], [64, 8.8, 3], [72, 8.8, 3]])`),
  ],
};
