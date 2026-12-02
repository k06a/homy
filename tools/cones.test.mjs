// The cone course as a test (CI): the driver of the game through every exercise of tools/cones.mjs (puppeteer-core, headless Chrome);
// fails over the thresholds. node tools/cones.test.mjs
process.argv[2] = 'test';
await import('./cones.mjs');
