// v142: search in the catalog: by name, in every language at once, with the found letters marked
import { game } from './lib.mjs';
const P = { type: 'cottage', floors: 1, beds: 2, baths: 1, biome: 'meadow', town: 1, roof: 'any', style: 'any', site: [] };
// type a query the way a player does: focus the field, set the text, fire the input event; then wait until every language pack is in
const find = q => `(()=>{ const C=G.Catalog; C.open(); C.qi.focus(); C.qi.value=${JSON.stringify(q)}; C.qi.dispatchEvent(new Event('input',{bubbles:true})); return 1 })()`;
const ALL = 'until:Object.keys(G.Catalog.qn||{}).length >= 27';
const sc = (id, w, h, shots) => ({ id, w, h, dpr: 2, start: [...game(P, 7), 'G.Quality.lock = 3; 1'], shots: shots.map(([name, title, q]) => ({ name: id + '-' + name, title, steps: [find(q), ALL, 'console.log("langs", Object.keys(G.Catalog.qn).length, "hits", G.Catalog.qlab.size); 1', 'wait:25000'] })) });
export default { scenes: [
  sc('phone', 393, 852, [
    ['search', 'Phone: the search row is the first line of the catalog; the found letters are marked in the names', 'sofa'],
    ['russian', 'The game is in English, the query is in Russian: the name in the language of the match shows under the usual one', 'стол'],
    ['japanese', 'The same with Japanese', '椅子'],
    ['two-words', 'Several words: each of them must be in the name', 'tab ro'],
  ]),
  sc('tablet', 1024, 768, [
    ['search', 'Tablet: search in Spanish', 'lámpara'],
  ]),
] };
