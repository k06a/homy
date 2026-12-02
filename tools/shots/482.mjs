// v482: towns with estates are built again (the estates code read a gate the generator version floor had deleted). The scenes are the
// estates' own (tools/shots/481.mjs): an estate inside a town and a village that is one estate, as the merged code makes them
import E from './481.mjs';
const pick = (id, name, title) => { const s = E.scenes.find(s => s.id === id); return { ...s, id: 'fix-' + id, shots: [{ ...s.shots[0], name, title }] }; };
export default { scenes: [
  pick('town', 'estate-in-town-again', 'An estate inside a town is built again: the town generator no longer stops at it'),
  pick('snt', 'estate-village-again', 'A village that is one estate (a dacha partnership) is built again'),
] };
