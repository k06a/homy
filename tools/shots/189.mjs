// v189: the Neighbours row of the start screen is one scale of seclusion
export default {
  start: ['size:393,852', 'wait:7000', "localStorage.setItem('hsh.lang', JSON.stringify('en')); location.reload(); 1", 'wait:9000'],
  shots: [{ name: 'neighbours-scale', title: 'Neighbours: the seed decides, nobody, a hamlet, next door, a block', steps: ["document.querySelector('[data-k=nb][data-v=hamlet]').click(); 1", 'wait:6000', "document.querySelector('[data-k=nb]').scrollIntoView({ block: 'center' }); 1", 'wait:800'] }],
};
