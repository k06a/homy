// build 523: the car net of a town draws no spokes from the ring of lanes round a square to the ends of the pieces of an avenue
// (Urban.graph, src/game/37_urban.js). The change is in the ways, not in what a camera sees at one moment, so the picture is a plan
// drawn without the page (tools/shots/netjoints.mjs): the drives of the residents over the centre of one town, with the net of before
// (left) and the net of now (right); red marks the pieces driven left of the middle of a two-way street.
export default {
  start: [],
  shots: [
    { name: 'net-joints', file: 'net-joints.png', note: 1, title: 'The drives of the residents through a town centre, before (left) and now (right): red is driven left of the middle of a two-way street, across the square; now the cars go round the ring', steps: ['node:tools/shots/netjoints.mjs={file}'] },
  ],
};
