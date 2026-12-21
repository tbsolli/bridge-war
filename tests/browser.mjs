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
  const epoch = new Date("2025-01-01T00:00:00Z");
  await page.clock.install({ time: epoch });
  await page.clock.pauseAt(new Date(epoch.getTime() + 1000));
  async function advance(ms) {
    while (ms > 0) {
      const chunk = Math.min(200, ms);
      await page.clock.fastForward(chunk);
      ms -= chunk;
    }
  }
  await page.goto(process.env.GAME_URL ?? "http://localhost:5173/");
  for (
    let frame = 0;
    frame < 20 && !(await page.locator(".gate").isVisible());
    frame++
  )
    await advance(20);
  await advance(100);
  await advance(50);
  assert.ok(await page.locator(".gate").isVisible());
  await page.screenshot({ path: "/tmp/entry.png" });
  const session = await page.context().newCDPSession(page);
  async function drag(end, left = false) {
    await page.evaluate(() => {
      window.moved = new Promise((resolve) =>
        document.addEventListener("pointermove", () => resolve(true), {
          once: true,
        }),
      );
    });
    for (const [type, x] of [
      ["touchStart", left ? 310 : 60],
      ["touchMove", left ? 60 : 310],
      [end, 0],
    ]) {
      if (type === "touchCancel") {
        await page.evaluate(() => window.moved);
        await advance(50);
      }
      await session.send("Input.dispatchTouchEvent", {
        type,
        touchPoints: x ? [{ x, y: 480 }] : [],
      });
    }
  }

  await drag("touchCancel");
  await advance(2400);

  assert.equal(await page.locator(".gate b").textContent(), "+3");
  await page.setViewportSize({ width: 360, height: 600 });
  const b = await page.locator("canvas").boundingBox();
  assert.ok(Math.abs(b.width / b.height - 9 / 16) < 0.001);
  await advance(1300);
  assert.equal(await page.locator("#bonus").textContent(), "+3 SOLDIERS");
  assert.equal(await page.locator("#count").textContent(), "11");
  await advance(1500);
  assert.ok(await page.locator("#overlay").isVisible());
  await advance(1100);
  assert.equal(await page.locator("#count").textContent(), "8");
  assert.ok(
    await page
      .locator(".gate")
      .evaluate((node) => parseFloat(node.style.left) < 50),
  );
  await page.locator("#pause").tap();
  await page.locator("#sound").tap();
  assert.equal(
    await page.locator("#sound").getAttribute("aria-pressed"),
    "false",
  );
  await page.locator("#vibration").tap();
  assert.equal(
    await page.locator("#vibration").getAttribute("aria-pressed"),
    "false",
  );
  await page.screenshot({ path: "/tmp/paused.png" });
  const update = page.locator("#update");
  await update.tap();
  await page.getByText("UP TO DATE", { exact: true }).waitFor();
  const failedCheck = (route) =>
    route.fulfill({ status: 503, body: "Unavailable" });
  await page.route("**/*?update=*", failedCheck);
  await update.tap();
  await page.getByText("RETRY UPDATE", { exact: true }).waitFor();
  await page.unroute("**/*?update=*", failedCheck);
  const time = await page.locator("#clock").textContent();
  await advance(1100);
  assert.equal(await page.locator("#clock").textContent(), time);
  const additive = await page
    .locator(".gate")
    .first()
    .evaluate((node) => getComputedStyle(node).borderColor);
  await page.locator("#resume").tap();
  await advance(1000);
  assert.ok(await page.locator("#streak").isVisible());
  assert.equal(await page.locator("#cascade").textContent(), "CHAIN ×2");
  assert.match(await page.locator("#boost").textContent(), /25%/);
  await page.screenshot({ path: "/tmp/streak.png" });
  async function untilClock(sec) {
    for (let i = 0; i < 80; i++) {
      if (
        (await page.locator("#clock").textContent()) ===
        "0:" + String(sec).padStart(2, "0")
      )
        return;
      await advance(100);
    }
    assert.fail("Missed countdown " + sec);
  }
  await untilClock(28);
  await advance(350);
  await drag("touchCancel", true);
  await untilClock(26);
  await drag("touchCancel");
  await untilClock(24);
  await page.screenshot({ path: "/tmp/weapon.png" });
  assert.match(await page.locator(".gate.weapon b").textContent(), /PULSE/);
  await advance(750);
  await drag("touchCancel", true);
  await untilClock(22);
  await drag("touchCancel");
  assert.match(await page.locator("#equipped").textContent(), /PULSE/);
  await advance(950);
  await drag("touchCancel", true);
  const large = page.locator(".gate").first();
  assert.ok(await large.evaluate((node) => parseFloat(node.style.left) > 50));
  await page.screenshot({ path: "/tmp/mixed.png" });
  await untilClock(20);
  await advance(700);
  await drag("touchCancel");
  await untilClock(18);
  await drag("touchCancel", true);
  await untilClock(16);
  await advance(300);
  await drag("touchCancel");
  await untilClock(14);
  await advance(650);
  await drag("touchCancel", true);
  const multi = page.locator(".gate.multiplier");
  await untilClock(12);
  await drag("touchCancel");
  await untilClock(11);
  assert.equal(await page.locator("#boss b").textContent(), "321");
  await untilClock(10);
  await advance(350);
  await drag("touchCancel", true);
  await untilClock(8);

  assert.notEqual(
    await multi.evaluate((node) => getComputedStyle(node).borderColor),
    additive,
  );
  assert.match(
    await multi.evaluate((node) => getComputedStyle(node, "::before").content),
    /THIS WAVE/,
  );
  assert.equal(await multi.locator("b").textContent(), "×2");
  await page.screenshot({ path: "/tmp/brute.png" });
  for (let i = 0; i < 22 && (await multi.count()); i++) await advance(100);
  assert.match(await page.locator("#bonus").textContent(), /THIS WAVE/);
  await drag("touchCancel");
  for (
    let i = 0;
    i < 27 && !(await page.locator("#victory").textContent());
    i++
  )
    await advance(200);
  assert.match(
    await page.locator("#victory").textContent(),
    /BRUTE DOWN.*40 COINS/,
  );
  await page.screenshot({ path: "/tmp/victory.png" });
  await untilClock(2);
  assert.equal(await page.locator("#next-lanes").count(), 0);
  await page.screenshot({ path: "/tmp/next-lanes.png" });
  await page.locator("#pause").tap();
  await page.locator("#shop").tap();
  await page.screenshot({ path: "/tmp/shop.png" });
  const squadBefore = await page.locator("#count").textContent();
  const before = Number(await page.locator("#coins").textContent());
  assert.ok(before >= 80);
  await page.locator("#buy-squad").tap();
  assert.equal(Number(await page.locator("#coins").textContent()), before - 80);
  assert.equal(await page.locator("#count").textContent(), squadBefore);
  await page.locator("#back").tap();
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
    const crowd = scene.stats();
    g.enemies.length = 0;
    g.spawn(false, 0.5, true);
    g.spawn(false, 0.446, true);
    scene.draw(0.02);
    const tanks = scene.stats().tanks;
    g.weapon = "pulse";
    g.volleyIndex = 4;
    g.effect = scene.effect;
    g.volley();
    scene.draw(0.12);
    const effects = scene.stats();
    c.remove();
    return { ...crowd, tanks, bursts: effects.bursts, arcs: effects.arcs };
  });
  console.log(stats);
  assert.equal(stats.tanks, 2);
  assert.equal(stats.bursts, 2);
  assert.ok(stats.arcs > 0);
  assert.equal(stats.units, 340);
  assert.ok(stats.bullets >= 40);
  assert.ok(stats.calls < 15);
  // Simulate a stale tab and confirm the actual navigation preserves settings.
  await page.evaluate(() => {
    document.documentElement.dataset.release = "old";
  });
  await Promise.all([page.waitForURL(/update=/), update.tap()]);
  assert.equal(
    await page.evaluate(() => localStorage.getItem("bridge.sound")),
    "off",
  );
  assert.equal(await page.getAttribute("html", "data-release"), "dev");
  await advance(100);
  assert.equal(await page.locator("#count").textContent(), "9");
  await page.locator("#wallet").tap();
  assert.ok(await page.locator("#armory").isVisible());
  assert.match(await page.locator("#buy-squad b").textContent(), /1\/3/);
  console.log("Passed shop purchase and persistent starting squad");
  console.log("Passed update, retry, reload and local preferences");
  console.log("Passed portrait, pause, touch cancellation and gate charge");
} finally {
  await browser.close();
}
