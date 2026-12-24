const { chromium } = require("playwright"),
  http = require("http"),
  fs = require("fs"),
  assert = require("node:assert/strict");
const sub = "/more-last-fortress/",
  types = {
    js: "text/javascript",
    css: "text/css",
    html: "text/html",
    webmanifest: "application/manifest+json",
    png: "image/png",
    webp: "image/webp",
    mp3: "audio/mpeg",
  };
let version = 0;
const server = http.createServer((req, res) => {
  const path = req.url.split("?")[0],
    file = path.slice(sub.length) || "index.html";
  if (
    !path.startsWith(sub) ||
    file.includes("..") ||
    !fs.existsSync("dist/" + file)
  ) {
    res.writeHead(404);
    res.end();
    return;
  }
  res.setHeader("Content-Type", types[file.split(".").pop()]);
  res.setHeader("Cache-Control", "no-store");
  const data = fs.readFileSync("dist/" + file);
  res.end(
    file === "sw.js" && version
      ? data.toString().replace(/version="[0-9a-f]+"/, 'version="testUpdate"')
      : data,
  );
});
server.listen(0, "127.0.0.1", async () => {
  let browser;
  try {
    browser = await chromium.launch({
      executablePath: process.env.CHROME || "/usr/bin/chromium",
      args: ["--no-sandbox"],
    });
    const url = "http://127.0.0.1:" + server.address().port + sub;
    const ctx = await browser.newContext({
      viewport: { width: 844, height: 390 },
      hasTouch: true,
      isMobile: true,
    });
    let errors = [];
    await ctx.addInitScript(() => {
      window.maxTracks = 0;
      let count = 0;
      const proto = AudioBufferSourceNode.prototype,
        start = proto.start,
        stop = proto.stop;
      proto.start = function (...args) {
        if (this.loop) window.maxTracks = Math.max(++count, window.maxTracks);
        return start.apply(this, args);
      };
      proto.stop = function (...args) {
        if (this.loop) count--;
        return stop.apply(this, args);
      };
    });
    async function open() {
      let p = await ctx.newPage();
      p.setDefaultTimeout(12000);
      p.on("pageerror", (e) => {
        console.log(e);
        errors.push(e.message);
      });
      p.on("console", (e) => {
        if (e.type() === "error") console.log(e.text().slice(0, 150));
      });
      await p.goto(url);
      await p.waitForSelector("#splash", { state: "hidden", timeout: 15000 });
      await p
        .waitForFunction(
          () =>
            document.querySelector("#status").innerText.includes("已准备完成"),
          null,
          { timeout: 15000 },
        )
        .catch(async (e) => {
          console.log(
            await p.innerText("#status"),
            await p.evaluate(async () => [
              await caches.keys(),
              navigator.serviceWorker.controller?.state,
            ]),
          );
          throw e;
        });
      return p;
    }
    let p = await open();
    await p.evaluate(async () => {
      await caches.open("foreign-app");
    });
    const act = async (a) => {
      await p.waitForTimeout(215);
      await p
        .locator('[data-a="' + a + '"]:visible')
        .first()
        .tap();
    };
    const shot = async (n) => p.screenshot({ path: "/tmp/fort-" + n + ".png" });
    await shot("home");
    await act("campaign");
    await act("map:0");
    await shot("prep");
    await act("enter");
    await act("back");
    await shot("map");
    await act("intel");
    await act("back");
    await p.touchscreen.tap(300, 168);
    await p.waitForTimeout(300);
    await shot("tower");
    await act("info:3");
    await act("build");
    await p.touchscreen.tap(375, 222);
    await act("info:2");
    await act("build");
    await p.touchscreen.tap(505, 170);
    await act("build");
    await act("speed");
    await act("start");
    await p.waitForTimeout(2600);
    await shot("fight");
    await act("pause");
    await act("leave");
    console.log("Battle active and saved");
    await act("settings");
    const download = p.waitForEvent("download");
    await act("export");
    let path = await (await download).path();
    await act("erase");
    await act("yes");
    await act("yes");
    await act("settings");
    await p
      .locator("input[type=file]")
      .setInputFiles({
        name: "save.json",
        mimeType: "application/json",
        buffer: fs.readFileSync(path),
      });
    await act("yes");
    await p.evaluate(() =>
      localStorage.setItem("more-last-fortress:save", "corrupt"),
    );
    await ctx.setOffline(true);
    await p.close();
    await new Promise((r) => setTimeout(r, 800));
    p = await open();
    await act("continue");
    await act("back");
    console.log("Offline reopen, import, backup OK");
    await p.setViewportSize({ width: 390, height: 844 });
    await p.waitForSelector("#rotate");
    await shot("portrait");
    await p.setViewportSize({ width: 667, height: 320 });
    await act("back");
    await p.waitForSelector("#go:visible", { timeout: 25000 });
    await shot("end");
    await act("pause");
    await act("leave");
    await p.reload();
    await act("continue");
    assert.match(await p.innerText("#wave"), /2\/15/);
    console.log("Offline wave and persistence OK");
    await act("pause");
    await act("leave");
    await p.evaluate(async () => {
      const store = await caches.open(
        (await caches.keys()).find((k) => k.includes("more-last-fortress:")),
      );
      const key = new URL("assets/up.mp3", location.href);
      await store.put(key, new Response("broken"));
    });
    await act("offline");
    await act("retry");
    await p.waitForFunction(() =>
      document.querySelector("#status").innerText.includes("失败"),
    );
    await ctx.setOffline(false);
    await act("retry");
    await p.waitForFunction(() =>
      document.querySelector("#status").innerText.includes("已准备完成"),
    );
    assert.ok(
      await p.evaluate(
        async () =>
          (
            await (
              await caches.match(new URL("assets/up.mp3", location.href))
            ).blob()
          ).size > 1000,
      ),
    );
    await act("back");
    console.log("Corrupt cache detected and repaired");
    await ctx.setOffline(false);
    version = 1;
    await p.evaluate(async () => {
      const r = await navigator.serviceWorker.ready;
      await r.update();
    });
    await p.waitForFunction(
      async () => !!(await navigator.serviceWorker.ready).waiting,
    );
    await p.close();
    await new Promise((r) => setTimeout(r, 800));
    p = await open();
    assert.match(
      await p.evaluate(async () => String(await caches.keys())),
      /testUpdate/,
    );
    await act("continue");
    assert.match(await p.innerText("#wave"), /2\/15/);
    await ctx.setOffline(true);
    await act("pause");
    await act("leave");
    const { run } = await import("./sim.js");
    const { fresh, encode } = await import("../game/save.js");
    let profile = fresh();
    profile.help = false;
    Math.random = () => 0.45;
    profile.run = run(0, 0, 0, -1, 0, 14).s;
    assert.equal(profile.run.phase, "build");
    await act("settings");
    await p
      .locator("input[type=file]")
      .setInputFiles({
        name: "wave14.json",
        mimeType: "application/json",
        buffer: Buffer.from(encode(profile)),
      });
    await act("yes");
    await act("continue");
    await act("speed");
    await act("start");
    await p.waitForSelector("#boss:visible", { timeout: 45000 });
    await shot("boss");
    await p.waitForSelector("[data-a=home]", { timeout: 60000 });
    assert.match(await p.innerText("#layer"), /守城胜利/);
    await shot("result");
    assert.equal(await p.evaluate(() => window.maxTracks), 1);
    await act("home");
    await p.reload();
    await act("cup");
    assert.match(await p.innerText("#layer"), /胜利 · 15 波/);
    console.log("Offline boss battle & victory history OK");
    assert.ok(await p.evaluate(() => caches.has("foreign-app")));
    assert.deepEqual(errors, []);
    console.log("New version activated, save retained", browser.version());
  } catch (e) {
    console.error(e);
    process.exitCode = 1;
  } finally {
    await browser?.close();
    server.close();
  }
});
