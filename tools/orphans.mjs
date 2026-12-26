// The programs a test leaves behind. A browser started by a test is the head of a process group of its own, so killing the group of the test
// (at its time limit, or after it threw) leaves the browser running: it took a core from every test after it. Every test has a temporary
// folder of its own (tools/test.mjs) and its browser keeps its profile there: what names that folder in its command line is the test's own
import { execFileSync } from 'node:child_process';
export const orphans = dir => execFileSync('ps', ['-axww', '-o', 'pid=,command='], { encoding: 'utf8', maxBuffer: 1 << 26 }).split('\n')
  .filter(l => l.includes(dir)).map(l => parseInt(l)).filter(pid => pid > 1 && pid !== process.pid);
export function killOrphans(dir) {
  if (!dir || dir.length < 8) return 0; let n = 0;   // (never a folder that names everything)
  try { for (const pid of orphans(dir)) try { process.kill(pid, 'SIGKILL'); n++; } catch {} } catch {}
  return n;
}
