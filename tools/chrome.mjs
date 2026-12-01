// Imported by every tool that starts headless Chrome (puppeteer), before the launch.
// In Claude's cloud containers /opt/pw-browsers/chromium is a wrapper script that moves Chrome's shared memory off /dev/shm.
// With the game's software WebGL every page.evaluate then waits for the frame in flight: 1.5 s a call, and the HUD test took
// over 30 minutes there instead of about 2 (its layout part: 15 min → 23 s). CHROMIUM_FULL_AS_SHIPPED=1 makes that wrapper
// start Chromium as shipped; anywhere else the variable means nothing. Only when /dev/shm is writable (Chromium needs it then).
import fs from 'node:fs';
try { fs.accessSync('/dev/shm', fs.constants.W_OK); process.env.CHROMIUM_FULL_AS_SHIPPED ??= '1'; } catch {}
