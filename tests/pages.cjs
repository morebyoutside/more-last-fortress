// Anonymous smoke test against the deployed site. Uses an isolated browser profile.
const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const url = "https://morebyoutside.github.io/more-last-fortress/";
(async () => {
  const b = await chromium.launch({
    executablePath: process.env.CHROME || "/usr/bin/chromium",
  });
  try {
    const ctx = await b.newContext({
      viewport: { width: 844, height: 390 },
      isMobile: true,
      hasTouch: true,
    });
    const errors = [];
    ctx.on("page", (p) => p.on("pageerror", (e) => errors.push(e.message)));
    let p = await ctx.newPage();
    async function open() {
      const r = await p.goto(url, { timeout: 60000 });
      console.log(r.status(), p.url(), await p.title());
      assert.equal(r.status(), 200);
      assert.equal(p.url(), url);
      await p
        .waitForFunction(
          () =>
            document.querySelector("#status")?.innerText.includes("已准备完成"),
          null,
          { timeout: 90000 },
        )
        .catch(async (e) => {
          console.error(await p.locator("body").innerText(), errors);
          throw e;
        });
      const cache = await p.evaluate(async () => {
        const reg = await navigator.serviceWorker.ready;
        const name = (await caches.keys()).find((k) =>
          k.startsWith("more-last-fortress:"),
        );
        return [
          reg.scope,
          name,
          (await (await caches.open(name)).keys()).length,
        ];
      });
      console.log(cache);
      assert.equal(cache[0], url);
      assert.ok(
        cache[1].endsWith(
          fs.readFileSync("dist/sw.js", "utf8").match(/version="([^"]+)"/)[1],
        ),
      );
      assert.equal(
        cache[2],
        fs
          .readdirSync("dist", { recursive: true })
          .filter((f) => fs.statSync("dist/" + f).isFile()).length - 1,
      );
    }
    const act = async (a) => {
      await p.waitForTimeout(240);
      await p
        .locator('[data-a="' + a + '"]:visible')
        .first()
        .tap({ timeout: 10000 });
    };
    await open();
    await act("campaign");
    await act("map:0");
    await act("enter");
    await act("back");
    await p.touchscreen.tap(300, 168);
    await act("info:3");
    await act("build");
    await act("speed");
    await act("start");
    await p.waitForTimeout(1100);
    await act("pause");
    await act("leave");
    await ctx.setOffline(true);
    await p.close();
    p = await ctx.newPage();
    await open();
    await act("continue");
    await act("back");
    await p.waitForSelector("#go:visible", { timeout: 50000 });
    assert.match(await p.innerText("#wave"), /2\/15/);
    await act("pause");
    await act("leave");
    await p.reload();
    await act("continue");
    assert.match(await p.innerText("#wave"), /2\/15/);
    assert.deepEqual(errors, []);
    console.log("Production offline battle and save passed");
  } finally {
    await b.close();
  }
})();
