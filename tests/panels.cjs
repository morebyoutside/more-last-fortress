const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const { server, sub } = require("./server.cjs");

// Simulate iOS landscape insets inside an isolated test page. No account data.
server.listen(0, "127.0.0.1", async () => {
  let b, p;
  const live = process.argv.includes("--live");
  const url = live
    ? "https://morebyoutside.github.io/more-last-fortress/"
    : "http://127.0.0.1:" + server.address().port + sub;
  try {
    const { fresh, encode } = await import("../game/save.js");
    const profile = fresh();
    profile.merit = 120;
    profile.total = 15;
    profile.medals = ["初战告捷", "屠龙者", "完美防线"];
    profile.history = [
      { map: 0, d: 1, hero: 0, waves: 15, points: 3734, won: true },
    ];
    b = await chromium.launch({
      executablePath: process.env.CHROME || "/usr/bin/chromium",
    });
    const ctx = await b.newContext({
      hasTouch: true,
      isMobile: true,
      viewport: { width: 852, height: 392 },
    });
    p = await ctx.newPage();
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    p.setDefaultTimeout(10000);
    await p.addInitScript((save) => {
      if (!localStorage.getItem("more-last-fortress:save"))
        localStorage.setItem("more-last-fortress:save", save);
    }, encode(profile));
    await p.goto(url, { timeout: 60000 });
    await p.waitForSelector("#splash", { state: "hidden", timeout: 30000 });
    assert.ok(
      (await p.innerText("#status")).includes(
        "V" + require("../package.json").version,
      ),
    );
    const tap = (a) =>
      p
        .locator('[data-a="' + a + '"]:visible')
        .first()
        .tap();
    const capture = async (n) =>
      p.screenshot({ path: "/tmp/fort-" + (live ? "live-" : "") + n + ".png" });
    const verify = async () => {
      await p
        .locator(".dialog")
        .evaluate((panel) =>
          Promise.all(
            panel.getAnimations().map((animation) => animation.finished),
          ),
        );
      const data = await p.evaluate(() => {
        const rect = (q) => document.querySelector(q).getBoundingClientRect();
        const main = rect("main"),
          panel = rect(".panel"),
          body = document.querySelector(".dialog-body");
        const hit = [...document.querySelectorAll(".dialog header button")].map(
          (btn) => {
            const r = btn.getBoundingClientRect();
            return (
              r.width >= 44 &&
              r.height >= 44 &&
              r.left >= main.left &&
              r.right <= main.right &&
              r.top >= main.top &&
              r.bottom <= main.bottom &&
              btn.contains(
                document.elementFromPoint(
                  r.x + r.width / 2,
                  r.y + r.height / 2,
                ),
              )
            );
          },
        );
        return {
          gap: Math.min(
            panel.left - main.left,
            main.right - panel.right,
            main.bottom - panel.bottom,
            panel.top - main.top,
          ),
          overflow: body.scrollWidth - body.clientWidth,
          centerOffset: (panel.left + panel.right - main.left - main.right) / 2,
          hit,
        };
      });
      assert.ok(
        data.gap >= 4 &&
          Math.abs(data.centerOffset) < 1 &&
          data.overflow === 0 &&
          data.hit.length === 2 &&
          data.hit.every(Boolean),
        JSON.stringify(data),
      );
    };
    await p.addStyleTag({
      content:
        "main{inset:0 61px 20px !important} .spark{left:95%!important;animation:none;transform:translateX(40px)}",
    });
    await tap("cup");
    // An overflowing spark or a focus adjustment must not shift the viewport.
    await p.locator("main").evaluate((el) => el.scrollTo(100, 100));
    await verify();
    await capture("records");
    assert.match(await p.innerText("#layer"), /3734 分/);
    await tap("dismiss");
    await tap("tech");
    await verify();
    await capture("tech");
    await tap("learn:5");
    assert.match(await p.innerText("#dialog-title"), /114 战功/);
    await tap("back");
    await tap("book");
    await tap("tab:1");
    await verify();
    await capture("book");
    await tap("detail:10");
    await verify();
    await tap("back");
    assert.match(await p.innerText("#layer"), /暗影领主/);
    await tap("tab:3");
    await tap("dismiss");
    console.log(
      "852x392, 61px insets: history, research, entries, reactions, both exits OK",
    );
    profile.history = Array.from({ length: 30 }, (_, i) => ({
      ...profile.history[0],
      points: 3734 - i,
    }));
    await p.evaluate(
      (save) => localStorage.setItem("more-last-fortress:save", save),
      encode(profile),
    );
    await p.reload();
    await p.waitForSelector("#splash", { state: "hidden" });
    for (const [width, height, left, right, bottom] of [
      [740, 270, 48, 48, 18],
      [568, 320, 48, 48, 21],
      [667, 320, 48, 0, 21],
      [932, 430, 0, 63, 21],
      [1280, 588, 91, 91, 30],
    ]) {
      await p.setViewportSize({ width, height });
      const style = await p.addStyleTag({
        content:
          "main{inset:0 " +
          right +
          "px " +
          bottom +
          "px " +
          left +
          "px!important}",
      });
      for (const a of ["tech", "book", "cup"]) {
        await tap(a);
        if (a === "book") await tap("tab:1");
        await verify();
        if (a === "book" && width === 568) {
          const scroll = () =>
            p.locator(".dialog-body").evaluate((el) => el.scrollTop);
          await p
            .locator(".dialog-body")
            .evaluate((el) => (el.scrollTop = el.scrollHeight));
          const offset = await scroll();
          assert.ok(offset > 0);
          await tap("detail:10");
          await verify();
          await tap("back");
          await verify();
          assert.equal(await scroll(), offset);
        }
        if (a === "cup") {
          assert.equal(await p.locator(".history .match").count(), 30);
          await p
            .locator(".dialog-body")
            .evaluate((el) => (el.scrollTop = el.scrollHeight));
          assert.ok(
            await p.locator(".dialog-body").evaluate((el) => el.scrollTop > 0),
          );
          await verify();
          if (width === 740) {
            await capture("scroll");
            await p.setViewportSize({ width: height, height: width });
            await p.waitForSelector("#rotate:visible");
            await p.setViewportSize({ width, height });
            await p.waitForSelector("#rotate", { state: "hidden" });
            await verify();
          }
        }
        await tap(a === "tech" ? "back" : "dismiss");
        assert.ok(await p.locator("#layer").isHidden());
      }
      await style.evaluate((el) => el.remove());
      console.log(
        width,
        height,
        "insets",
        left,
        right,
        bottom,
        "all panels OK",
      );
    }
    await tap("cup");
    await p.touchscreen.tap(3, 100);
    assert.ok(await p.locator("#layer").isHidden());
    assert.deepEqual(errors, []);
    console.log("Backdrop exit OK");
  } catch (e) {
    console.error(e);
    if (p)
      await p.screenshot({ path: "/tmp/fort-panel-error.png" }).catch(() => {});
    process.exitCode = 1;
  } finally {
    await b?.close();
    server.close();
  }
});
