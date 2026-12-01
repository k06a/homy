// Known problems of the generators that the tests have found and that are not fixed yet. A failure whose text matches one of these
// is counted and listed instead of failing the run, as long as there are no more of it than `max` (a ratchet: lower it as things get fixed).
// The limits hold for the default number of seeds; with SEEDS or FULL the counts are only listed.
// When a problem is fixed its entry stays silent; the report says so, and the entry should then be removed.
// Keep every entry specific (the part, the words of the message, the type or style) so that a new problem never hides behind an old one.
export const KNOWN = [
  // (empty since build 251: everything the tests found is fixed; see git history for the old entries)
];
// → the entry a failure belongs to, or null (NOKNOWN=1 lists every failure as a failure, to work on them)
export function known(part, msg) { return process.env.NOKNOWN ? null : KNOWN.find(k => k.part === part && k.re.test(msg)) || null; }
