// What is red on main, and what of a failed run is worth a second try (tools/test.mjs, tools/queue.mjs). The merge queue keeps the list in
// state.json on the branch queue-data (`red`, see tools/queue.mjs). RED="a b": this list instead (the tests of the queue)
import { spawnSync } from 'node:child_process';
export const redOnMain = root => {
  if (process.env.RED != null) return process.env.RED.split(' ').filter(Boolean);
  const git = (...a) => spawnSync('git', a, { cwd: root, encoding: 'utf8', timeout: 60e3 });
  try { return git('fetch', '-q', 'origin', 'queue-data').status ? [] : JSON.parse(git('show', 'FETCH_HEAD:state.json').stdout).red || []; } catch { return []; }   // (not known: everything is tried again, as before)
};
// of the tests that failed those that are tried once more: a failure main has too has its answer already
export const again = (failed, red) => failed.filter(t => !red.includes(t));
