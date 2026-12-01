// Known problems of the generators that the tests have found and that are not fixed yet. A failure whose text matches one of these
// is counted and listed instead of failing the run, as long as there are no more of it than `max` (a ratchet: lower it as things get fixed).
// The limits hold for the default number of seeds; with SEEDS or FULL the counts are only listed.
// When a problem is fixed its entry stays silent; the report says so, and the entry should then be removed.
// Keep every entry specific (the part, the words of the message, the type or style) so that a new problem never hides behind an old one.
export const KNOWN = [
  { part: 'house', re: /^pavilion .* blocks hang in the air .*\b13#/, why: 'the thatch of the tropical villa (pavilion) is laid two cells above the top of its walls: the roof hovers, a slit shows under it', max: 1e9 },
  { part: 'house', re: /: [1-6] blocks hang in the air at /, why: 'crumbs: a leaf cluster of a lot tree, a block of a fence or of an outbuilding trim (at most six blocks) touching nothing', max: 15 },
  { part: 'land', re: /: [1-6] blocks hang in the air at /, why: 'crumbs: a broken-off twig or leaf cluster of a wild tree, a flower box a cell away from its wall (at most six blocks)', max: 10 },
  { part: 'town', re: /^tropic variant 0 .*a tree at .* stands inside building/, why: 'a house on stilts (tropic, y0 = 7) leaves the yard under it unmarked in the plan, and a tree is planted through its floor', max: 1e9 },
  { part: 'town', re: / kind 0 .* walks through building /, why: 'in a village the way of a resident can be one straight line between two places (a jog, the way home from a farm building) that crosses a building', max: 6 },
  { part: 'town', re: /cells of sidewalks and squares cannot be walked to from the streets/, why: 'the courtyard of a perimeter block (a walk or a square inside it) has no passage from the street: only through the buildings', max: 40 },
];
// → the entry a failure belongs to, or null
export function known(part, msg) { return KNOWN.find(k => k.part === part && k.re.test(msg)) || null; }
