const { chromium } = require("playwright"),
  fs = require("node:fs"),
  http = require("node:http"),
  assert = require("node:assert/strict");
const base = "/more-last-fortress/",
  legacy = process.env.LEGACY_DIR || "../scratch/base102/dist";
const key = "more-last-fortress:save";
let root = legacy;
const server = http.createServer((req, res) => {
  const r = req.url.split("?")[0];
  const embed = r.startsWith("/embed/");
  if (r === "/frame") {
    res.setHeader("Content-Type", "text/html");
    return res.end(
      '<iframe width="790" height="360" src="/embed/" allowfullscreen></iframe>',
    );
  }
  const file = r.slice(embed ? 7 : base.length) || "index.html";
  const path = (embed ? "dist-itch" : root) + "/" + file;
  if (
    r.includes("..") ||
    (!embed && !r.startsWith(base)) ||
    !fs.existsSync(path)
  ) {
    res.writeHead(404);
    res.end();
    return;
  }
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader(
    "Content-Type",
    {
      js: "text/javascript",
      css: "text/css",
      webmanifest: "application/manifest+json",
      html: "text/html",
      png: "image/png",
      webp: "image/webp",
      mp3: "audio/mpeg",
    }[file.split(".").pop()] || "application/octet-stream",
  );
  res.end(fs.readFileSync(path));
});
server.listen(0, "127.0.0.1", async () => {
  let b;
  try {
    b = await chromium.launch({
      executablePath: process.env.CHROME || "/usr/bin/chromium",
    });
    const ctx = await b.newContext({
      viewport: { width: 840, height: 390 },
      hasTouch: true,
      isMobile: true,
    });
    const origin = "http://127.0.0.1:" + server.address().port;
    let p = await ctx.newPage();
    async function open() {
      await p.goto(origin + base);
      await p.waitForFunction(
        () =>
          document.querySelector("#status")?.textContent.includes("准备完成"),
        null,
        { timeout: 60000 },
      );
      await p.waitForSelector("#splash", { state: "hidden" });
      console.log(await p.innerText("#status"));
    }
    const tap = async (a) =>
      p
        .locator('[data-a="' + a + '"]:visible')
        .first()
        .tap({ timeout: 9000 });
    await open();
    const raw = fs.readFileSync("tests/fixtures/legacy.json", "utf8");
    await p.evaluate(
      ([key, raw]) => localStorage.setItem(key, raw),
      [key, raw],
    );
    await open();
    await tap("continue");
    assert.match(await p.innerText("#wave"), /10\/15/);
    root = "dist";
    await p.evaluate(async () =>
      (await navigator.serviceWorker.ready).update(),
    );
    await p.waitForFunction(
      () =>
        document.querySelector("#status").textContent.includes("新版本已下载"),
      null,
      { timeout: 60000 },
    );
    const ready = await p.evaluate(async () => {
      const r = await navigator.serviceWorker.ready;
      for (let i = 0; i < 150; i++) {
        if (r.waiting?.state === "installed") return true;
        await new Promise((resolve) => setTimeout(resolve, 50));
      }
      return false;
    });
    assert.equal(ready, true);
    assert.match(await p.innerText("#wave"), /10\/15/);
    await p.close();
    await new Promise((r) => setTimeout(r, 1000));
    await ctx.setOffline(true);
    p = await ctx.newPage();
    await open();
    assert.match(await p.innerText("#status"), /V1\.1\.0/);
    await tap("campaign");
    assert.ok(await p.locator('[data-a="map:3"]').isEnabled());
    assert.ok(await p.locator('[data-a="map:4"]').isDisabled());
    await tap("back");
    await tap("continue");
    assert.match(await p.innerText("#wave"), /10\/15/);
    const [copy, upgraded] = await p.evaluate(
      (key) => [
        localStorage.getItem(key + ":V1.0.2"),
        localStorage.getItem(key),
      ],
      [key],
    );
    assert.deepEqual(
      JSON.parse(JSON.parse(copy).data),
      JSON.parse(JSON.parse(raw).data),
    );
    const old = JSON.parse(JSON.parse(raw).data);
    const now = JSON.parse(JSON.parse(upgraded).data);
    assert.equal(now.version, 2);
    for (const k of Object.keys(old.run))
      assert.deepEqual(now.run[k], old.run[k]);
    await tap("back");
    await p.waitForTimeout(600);
    await tap("pause");
    await tap("leave");
    console.log(
      "V1.0.2 real worker update holds active fight, offline migration preserves every old battle field and unlocks chapter four",
    );
    const embed = await b.newContext({ viewport: { width: 900, height: 450 } });
    p = await embed.newPage();
    await p.goto(origin + "/frame");
    const frame = p.frameLocator("iframe");
    const click = async (a) =>
      frame
        .locator('[data-a="' + a + '"]:visible')
        .first()
        .click({ timeout: 12000 });
    await click("campaign");
    await click("map:0");
    await click("enter");
    await click("back");
    await click("start");
    await click("pause");
    await click("leave");
    await p.reload();
    await click("continue");
    assert.equal(embed.serviceWorkers().length, 0);
    console.log("itch iframe, combat, reload and no workers OK");
  } catch (e) {
    console.error(e);
    process.exitCode = 1;
  } finally {
    await b?.close();
    server.close();
  }
});
