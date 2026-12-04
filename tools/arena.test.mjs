// The driving arena as a test (CI): node tools/arena.test.mjs. Rules of docs/ARCHITECTURE.md "No driver comes to a wall faster than a crawl" and
// "Drivers are raced before they are trusted": Pilot.drive alone (driver `bare`, what every caller gets) breaks nothing on any stand,
// the house among them; the driver of the game (`pilot`) finishes every stand no worse than tools/arena.limits.json.
process.argv[2] = 'test';
await import('./arena.mjs');
