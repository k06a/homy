// v209: language packs packed by a model made for translations (unpacked by WebAssembly), at the end of the page
// the start screen in languages that are unpacked as different chains: after Ukrainian (be), after Spanish (pt), on its own (ta)
const lang = l => [`lang:${l}`, `until:G.I18N.lang === '${l}' && !!G.I18N.pack`, 'wait:2500'];
export default {
  start: ['size:1180,820', 'wait:6000'],
  shots: [
    { name: 'start-belarusian', title: 'Belarusian, unpacked after Ukrainian', steps: lang('be') },
    { name: 'start-portuguese', title: 'Portuguese, unpacked after Spanish', steps: lang('pt') },
    { name: 'start-tamil', title: 'Tamil, unpacked on its own', steps: lang('ta') },
  ],
};
