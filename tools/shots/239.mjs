// v239: the start screen fits narrow phones, nothing scrolls sideways
const EN = ['wait:7000', "localStorage.setItem('hsh.lang', JSON.stringify('en')); location.reload(); 1", 'wait:9000'];
// open a tab of the options and scroll the list so the given option row is at the top
const at = (t, k) => `(() => { document.querySelectorAll('#start .otabs button')[${t}].click(); const l = document.querySelector('#start .list'), o = document.querySelector('#start [data-k="${k}"], #start [data-rk="${k}"]').closest('.opt'); l.scrollTop += o.getBoundingClientRect().top - l.getBoundingClientRect().top - 6; return 1 })()`;
const wide = "(() => { const l = document.querySelector('#start .list'); l.scrollLeft = 999; return l.scrollWidth <= l.clientWidth })()";
export default {
  scenes: [
    { id: 'narrow', start: ['size:320,568', ...EN], shots: [
      { name: 'start-320-lot', title: 'iPhone SE (320 px): the lot size scale under its name, nothing past the right edge', steps: [at(1, 'lot'), wide, 'wait:1500'] },
      { name: 'start-320-house', title: '320 px: house options wrap instead of sliding sideways', steps: [at(0, 'floors'), wide, 'wait:1500'] },
      { name: 'start-375-area', title: '375 px: floor area', steps: ['size:375,667', 'wait:800', at(0, 'area'), wide, 'wait:1500'] },
      { name: 'start-430-world', title: '430 px: world options', steps: ['size:430,932', 'wait:800', at(2, 'site'), wide, 'wait:1500'] },
      { name: 'start-landscape', title: 'A small phone on its side (568 × 320): the places nearby wrap to a second line', steps: ['size:568,320', 'wait:800', at(2, 'site'), wide, 'wait:1500'] },
    ] },
  ],
};
