// The escape course as a test (CI): the driver of the game (algo new) through every scenario of tools/escape.mjs (puppeteer-core, headless
// Chrome); fails when it does not get out in time, scrapes a wall, a post or a parked car, or breaks a block. node tools/escape.test.mjs
process.argv[2] = 'test';
await import('./escape.mjs');
