import { chromium } from "playwright-core";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  executablePath: "/usr/bin/chromium",
  args: ["--no-sandbox", "--enable-unsafe-swiftshader"],
});
try {
  const page = await browser.newPage({
    viewport: { width: 396, height: 880 },
    hasTouch: true,
    isMobile: true,
  });
  page.on("pageerror", console.error);
  page.on("console", (m) => {
    if (m.type() === "error") console.error(m.text());
  });
  await page.goto("http://localhost:5173/");
  await page.waitForSelector(".gate", { timeout: 8000 });
  const session = await page.context().newCDPSession(page);
  async function drag(end) {
    for (const [type, x] of [
      ["touchStart", 60],
      ["touchMove", 310],
      [end, 0],
    ])
      await session.send("Input.dispatchTouchEvent", {
        type,
        touchPoints: x ? [{ x, y: 480 }] : [],
      });
  }
  await drag("touchCancel");
  await page.waitForFunction(
    () => document.querySelector(".gate b")?.textContent === "+3",
    null,
    { timeout: 15000 },
  );

  await page.setViewportSize({ width: 360, height: 600 });
  const b = await page.locator("canvas").boundingBox();
  assert.ok(Math.abs(b.width / b.height - 9 / 16) < 0.001);
  await page.waitForFunction(
    () => document.querySelector("#count").textContent === "11",
  );
  await page.waitForSelector("#overlay:not([hidden])");
  await page.waitForFunction(
    () => document.querySelector("#count").textContent === "8",
  );
  await page.locator("button").tap();
  const time = await page.locator("#clock").textContent();
  await page.waitForTimeout(1100);
  assert.equal(await page.locator("#clock").textContent(), time);
  const additive = await page
    .locator(".gate")
    .first()
    .evaluate((node) => getComputedStyle(node).borderColor);
  // Jump to the multiplier spawn in this isolated page without waiting through a wave.
  await page.evaluate(async () => {
    const { Game } = await import("/src/game.ts");
    const step = Game.prototype.step;
    Game.prototype.step = function () {
      Game.prototype.step = step;
      this.tick = 17 * 60;
      this.gates.length = 0;
      this.x = this.target = 0.75;
      step.call(this);
    };
  });
  await page.locator("button").tap();
  const multi = page.locator(".gate.multiplier");
  await multi.waitFor();
  assert.notEqual(
    await multi.evaluate((node) => getComputedStyle(node).borderColor),
    additive,
  );
  assert.match(
    await multi.evaluate((node) => getComputedStyle(node, "::before").content),
    /THIS WAVE/,
  );
  await page.waitForFunction(
    () => document.querySelector(".gate.multiplier b")?.textContent === "×2",
  );
  await page.locator("button").tap();
  const stats = await page.evaluate(async () => {
    const { Game } = await import("/src/game.ts"),
      { view } = await import("/src/view.ts");
    const g = new Game(),
      c = document.createElement("canvas");
    document.querySelector("main").append(c);
    const scene = view(c, g);
    g.count = 1000n;
    for (let i = 0; i < 60; i++) g.spawn(false, i / 60);
    scene.effect("fire", 0.25, 0, 40);
    scene.draw(0.1);
    return scene.stats();
  });
  console.log(stats);
  assert.equal(stats.units, 340);
  assert.ok(stats.bullets >= 40);
  assert.ok(stats.calls < 15);
  console.log("Passed portrait, pause, touch cancellation and gate charge");
} finally {
  await browser.close();
}
