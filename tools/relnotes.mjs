// The text of a GitHub release: every note of the build (English, then Russian) with its screenshots right under it.
// A shot says which note it shows with `note: <n>` (1-based, the order of NOTES[build].en; 0 = after all the notes);
// without it the note is picked by the words the shot's title and name share with the note (rare words weigh more); a title that
// goes on from the shot before ("The same…", "Its…", "Now:…") stays with that shot's note, and a near tie goes to it too.
// Each picture has a caption with the emoji of its note. Shots that match no note go to the end.
//   body(build, notes, shots, url)   → markdown; notes = NOTES[build] or undefined, url(shot) → the asset address
//   place(notes, shots)              → [[shots of note 1], [shots of note 2], …, [the rest]]
export const MARK = '<!-- shots:inline -->';
export const fileOf = s => s.file || s.name + '.png';
const STOP = new Set('the and with from that this they their them then than into onto over under when what which while where there here have has had been being were will would could should does doing done just only also more most less some every each other another same about after before again still very much many such your yours its it\'s not no now new one two three four five six seven eight nine ten first last next near along across around between through behind front side back left right little small big large long short high low good well way ways can cannot any all both either neither who whom whose for you our out off per lot lots make made makes look looks seen shows show shown view views'.split(' '));
const words = t => (String(t || '').toLowerCase().match(/[a-z]+/g) || []).filter(w => w.length > 2 && !STOP.has(w)).map(w => w.replace(/([^s])s$/, '$1').slice(0, 4));   // a crude stem: cars = car, parked = park
const ON = /^(the same|same|its|here|then|now|done)\b/i;
const lead = t => (String(t || '').match(/^(?:\p{Extended_Pictographic}|\p{Regional_Indicator}|[\u200d\ufe0f\u20e3])+/u) || [''])[0];

export function place(notes, shots) {
  const en = (notes && (notes.en && notes.en.length ? notes.en : notes.ru)) || [], out = Array.from({ length: en.length + 1 }, () => []);
  const bags = en.map(t => new Set(words(t))), df = new Map();
  for (const b of bags) for (const w of b) df.set(w, (df.get(w) || 0) + 1);
  let prev = -1;
  for (const s of shots) {
    let k = -1;
    if (s.note != null) k = s.note >= 1 && s.note <= en.length ? s.note - 1 : -1;
    else if (prev >= 0 && ON.test(s.title || '')) k = prev;
    else {
      let best = 0; const ws = new Set([...words(s.title), ...words(String(s.name || '').replace(/[-_]/g, ' '))]);
      bags.forEach((b, i) => { let sc = i === prev ? .3 : 0; for (const w of ws) if (b.has(w)) sc += Math.log(1 + en.length / df.get(w)); if (sc > best + 1e-9 && sc > .7) { best = sc; k = i; } });
    }
    out[k < 0 ? en.length : k].push(s); prev = k;
  }
  return out;
}

const pic = (s, em, url) => `**${em || '📸'} ${s.title}**\n\n` + (s.file ? `🎧 [${s.file}](${url(s)})` : `![${s.title}](${url(s)})`) + '\n';

export function body(build, notes, shots, url) {
  const en = (notes && notes.en) || [], ru = (notes && notes.ru) || [], n = Math.max(en.length, ru.length), by = place(notes, shots), parts = [];
  for (let i = 0; i < n; i++) {
    const em = lead(en[i] || ru[i]), txt = [en[i], ru[i]].filter(Boolean).map(t => t + '\n').join('\n');
    parts.push(txt + by[i].map(s => '\n' + pic(s, em, url)).join(''));
  }
  const rest = by[by.length - 1] || [];
  if (rest.length) parts.push((n ? '## 📸 More screenshots\n\n' : '') + rest.map(s => pic(s, '', url)).join('\n'));
  return (parts.length ? parts.join('\n---\n\n') : 'v' + build + '\n') + '\n' + MARK + '\n';
}

// the gallery of a pull request comment: the same captions, in the order of the notes
export function gallery(notes, shots, url) {
  const by = place(notes, shots), en = (notes && (notes.en || notes.ru)) || [];
  return by.flatMap((g, i) => g.map(s => pic(s, lead(en[i]), url))).join('\n');
}
