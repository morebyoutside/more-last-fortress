const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const { server, sub } = require("./server.cjs");
server.listen(0, "127.0.0.1", async () => {
  const url = "http://127.0.0.1:" + server.address().port + sub;
  let browser;
  try {
    const { maps } = await import("../game/maps.js");
    const { create } = await import("../game/engine.js");
    const { encode, fresh } = await import("../game/save.js");
    browser = await chromium.launch({
      executablePath: process.env.CHROME || "/usr/bin/chromium",
    });
    const ctx = await browser.newContext({
      viewport: { width: 740, height: 270 },
      isMobile: true,
      hasTouch: true,
    });
    const p = await ctx.newPage(),
      errors = [];
    p.setDefaultTimeout(6000);
    p.on("pageerror", (e) => errors.push(e.message));
    const key = "more-last-fortress:save";
    const game = () =>
      p.evaluate(
        (k) => JSON.parse(JSON.parse(localStorage.getItem(k)).data).run,
        key,
      );
    const button = (a) => p.locator('[data-a="' + a + '"]:visible').first();
    const act = (a) => button(a).tap();
    const cap = (label) =>
      p.screenshot({ path: "/tmp/control-" + label + ".png" });
    const isFull = () => p.evaluate(() => !!document.fullscreenElement);
    const rect = () => p.locator("canvas").boundingBox();
    await p.goto(url);
    await p.waitForSelector("#splash", { state: "hidden" });
    await act("fullscreen");
    await p.waitForFunction(() => !!document.fullscreenElement);
    await cap("full");
    await act("fullscreen");
    await p.waitForFunction(() => !document.fullscreenElement);
    console.log("Home fullscreen enter/exit OK");
    const dev = await ctx.newCDPSession(p);
    const touch = (type, x, y) =>
      dev.send("Input.dispatchTouchEvent", {
        type,
        touchPoints: x ? [{ x, y, radiusX: 6, radiusY: 6 }] : [],
      });
    for (const [m, width, height] of [
      [0, 740, 270],
      [1, 667, 320],
      [2, 844, 390],
      [3, 740, 270],
      [4, 667, 320],
      [5, 844, 390],
      [6, 740, 270],
      [7, 844, 390],
    ]) {
      if (m) {
        await act("pause");
        await act("leave");
      }
      await p.setViewportSize({ width, height });
      const profile = fresh();
      profile.help = false;
      profile.run = create(m);
      profile.run.gold = 5000;
      await p.evaluate(
        ([k, save]) => localStorage.setItem(k, save),
        [key, encode(profile)],
      );
      await p.reload();
      // Await texture decoding independently of the touch interaction timeout.
      await p.waitForSelector("#splash[hidden]", {
        state: "attached",
        timeout: 30000,
      });
      assert.deepEqual(errors, []);
      assert.equal((await game()).map, m);
      await act("continue");
      assert.equal((await game()).map, m);
      const b = await rect();
      const tap = (i, dy = 0) =>
        p.touchscreen.tap(
          b.x + (maps[m].pads[i][0] * b.width) / 1000,
          b.y + (maps[m].pads[i][1] * b.height) / 500 + dy,
        );
      if (!m) {
        const x = b.x + b.width * 0.085,
          y = b.y + b.height * 0.7;
        await touch("touchStart", x, y);
        await touch("touchMove", x + 8, y + 2);
        await touch("touchEnd");
        await act("info:4");
        await cap("small");
        await act("back");
        await act("zoom");
        await p.touchscreen.tap(
          b.x + b.width * (0.5 + (0.355 - 0.5) * 1.45),
          b.y + b.height * (0.5 + (0.43 - 0.5) * 1.45),
        );
        await act("back");
        await act("zoom");
      }
      for (let i = 0; i < 12; i++) {
        await tap(i);
        if (!(await button("info:4").isVisible())) {
          console.log(width, height, m, i, await p.locator("main").innerText());
          await cap("miss");
        }
        await act("info:4");
        const box = await button("build").boundingBox();
        assert.ok(
          box.y >= 0 && box.y + box.height <= height && box.height >= 44,
          "build button clipped " + JSON.stringify(box),
        );
        assert.ok(
          await button("build").evaluate((el) => {
            const r = el.getBoundingClientRect();
            return el.contains(
              document.elementFromPoint(r.x + r.width / 2, r.bottom - 3),
            );
          }),
        );
        if (i === 1) await cap("panel" + m);
        await act(i % 2 ? "build" : "info:4");
        const saved = await game();
        assert.equal(saved.slots[i]?.k, 4, "map " + m + ", slot " + i);
        assert.equal(saved.gold, 5000 - 125 * (i + 1));
      }
      await tap(0, -15);
      await act("upgrade:0");
      assert.equal((await game()).slots[0].lv, 2);
      await tap(0);
      await act("target");
      await act("sell");
      await act("yes");
      assert.equal((await game()).slots[0], null);
      await act("fullscreen");
      await p.waitForFunction(() => !!document.fullscreenElement);
      await act("fullscreen");
      await p.waitForFunction(() => !document.fullscreenElement);
      assert.equal((await game()).slots[1].k, 4);
      console.log(
        width,
        height,
        "Map",
        m + 1,
        "12 positions, upgrade, sell, fullscreen OK",
      );
    }
    await p.evaluate(() =>
      Object.defineProperty(document.documentElement, "requestFullscreen", {
        value: () => Promise.reject(Error("test denied")),
      }),
    );
    await act("fullscreen");
    await p.waitForSelector("#layer .panel");
    assert.match(await p.innerText("#layer"), /主屏幕/);
    await act("back");
    assert.deepEqual(errors, []);
  } catch (e) {
    if (browser?.contexts()[0]?.pages()[0]) {
      const page = browser.contexts()[0].pages()[0];
      console.log((await page.locator("body").innerText()).slice(0, 500));
      await page.screenshot({ path: "/tmp/touch-fail.png" });
    }
    console.error(e);
    process.exitCode = 1;
  } finally {
    await browser?.close();
    server.close();
  }
});
