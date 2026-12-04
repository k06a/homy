// In-browser flight benchmark measuring FPS, frame stalls, and memory under high-speed flight
import puppeteer from "puppeteer-core";
import path from "node:path";

const browser = await puppeteer.launch({
  executablePath: process.env.CHROME || (process.platform === "darwin" ? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" : "/opt/pw-browsers/chromium"),
  headless: "new",
  args: ["--ignore-gpu-blocklist", "--enable-webgl", process.platform === "darwin" ? "--use-angle=metal" : "--use-angle=swiftshader", "--no-sandbox"],
});

try {
  const page = await browser.newPage();
  await page.setViewport({ width: 1280, height: 720 });
  const fileUrl = "file://" + path.resolve("index.html");
  await page.goto(fileUrl);

  const sleep = ms => new Promise(r => setTimeout(r, ms));
  // Wait for game to initialize
  for (let i = 0; i < 40; i++) {
    const ready = await page.evaluate(() => typeof G !== "undefined" && G.Lib && G.Lib.done).catch(() => false);
    if (ready) break;
    await sleep(250);
  }

  // Start game and fly at high speed (100 m/s) across the world for 5 seconds
  const result = await page.evaluate(async () => {
    G.Game.play();
    while (!G.Walk.w || !G.Walk.w.inf) await new Promise(r => setTimeout(r, 100));

    // Engage fast flight mode
    const p = G.Walk.p;
    p.mode = "fly";
    p.y = 120; // high above ground

    const frameTimes = [];
    let lastTime = performance.now();
    let cancelledJobs = 0;
    const startCuts = G.LodPool ? G.LodPool.cuts || 0 : 0;

    const tEnd = performance.now() + 4000;
    while (performance.now() < tEnd) {
      // Simulate fast forward flight at maximum speed: ~100m/s (500 cells/s)
      p.x += 15.0; // move forward rapidly
      p.z += 5.0;
      G.Walk.cam.f = [1, 0, 0.33]; // looking forward

      await new Promise(r => requestAnimationFrame(r));
      const now = performance.now();
      const dt = now - lastTime;
      lastTime = now;
      frameTimes.push(dt);
    }

    const avgMs = frameTimes.reduce((a, b) => a + b, 0) / frameTimes.length;
    frameTimes.sort((a, b) => a - b);
    const p95Ms = frameTimes[Math.floor(frameTimes.length * 0.95)];
    const p99Ms = frameTimes[Math.floor(frameTimes.length * 0.99)];
    const maxMs = frameTimes[frameTimes.length - 1];

    const mem = performance.memory ? performance.memory.usedJSHeapSize / (1024 * 1024) : 0;
    const cuts = (G.LodPool ? G.LodPool.cuts || 0 : 0) - startCuts;

    return {
      frames: frameTimes.length,
      fps: 1000 / avgMs,
      avgMs,
      p95Ms,
      p99Ms,
      maxMs,
      memMb: mem,
      cuts
    };
  });

  console.log("=== FLIGHT PERFORMANCE BENCHMARK REPORT ===");
  console.log(`Rendered Frames:        ${result.frames}`);
  console.log(`Average FPS:            ${result.fps.toFixed(1)} FPS`);
  console.log(`Average Frame Time:     ${result.avgMs.toFixed(2)} ms`);
  console.log(`95th Percentile Frame:  ${result.p95Ms.toFixed(2)} ms`);
  console.log(`99th Percentile Frame:  ${result.p99Ms.toFixed(2)} ms`);
  console.log(`Peak Frame Time:        ${result.maxMs.toFixed(2)} ms`);
  if (result.memMb) console.log(`JS Heap Memory:         ${result.memMb.toFixed(1)} MB`);
  console.log("===========================================");

} finally {
  await browser.close();
}
