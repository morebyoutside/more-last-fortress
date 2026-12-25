const { chromium } = require("playwright");
const { server, sub } = require("./server.cjs");
const assert = require("node:assert/strict"),
  fs = require("fs");
const key = "more-last-fortress:save";
const live = process.argv.includes("--live");
server.listen(0, "127.0.0.1", async () => {
  let b, p;
  const { maps } = await import("../game/maps.js"),
    S = await import("../game/save.js"),
    E = await import("../game/engine.js"),
    M = await import("../game/modes.js");
  const url = live
    ? "https://morebyoutside.github.io/more-last-fortress/"
    : "http://127.0.0.1:" + server.address().port + sub;
  const dir = "shots/";
  fs.mkdirSync(dir, { recursive: true });
  try {
    b = await chromium.launch({
      executablePath: process.env.CHROME || "/usr/bin/chromium",
    });
    const ctx = await b.newContext({
      isMobile: true,
      hasTouch: true,
      viewport: { width: 904, height: 414 },
      deviceScaleFactor: 1.5,
    });
    p = await ctx.newPage();
    const errors = [];
    p.on("pageerror", (e) => {
      errors.push(e.message);
      console.log("ERROR", e.message);
    });
    p.setDefaultTimeout(12000);
    const btn = (a) => p.locator('[data-a="' + a + '"]:visible').first(),
      tap = async (a) => {
        await btn(a).tap();
      };
    const shot = async (n) => {
      await p.waitForTimeout(310);
      await p.screenshot({ path: dir + n + ".png" });
    };
    const saved = async () =>
      S.decode(await p.evaluate((k) => localStorage.getItem(k), key));
    const load = async (profile) => {
      if (await p.locator("canvas:visible").count()) {
        await tap("pause");
        await tap("leave");
      }
      await p.evaluate(
        ([k, save]) => localStorage.setItem(k, save),
        [key, S.encode(profile)],
      );
      await p.reload();
      await p.waitForSelector("#splash", { state: "hidden", timeout: 30000 });
    };
    const pad = async (m, i) => {
      const b = await p.locator("canvas").boundingBox(),
        [x, y] = maps[m].pads[i];
      await p.touchscreen.tap(
        b.x + (x * b.width) / 1000,
        b.y + (y * b.height) / 500,
      );
    };
    await p.goto(url, { timeout: 60000 });
    await p.waitForFunction(
      () => document.querySelector("#status")?.innerText.includes("已准备完成"),
      null,
      { timeout: 120000 },
    );
    await ctx.setOffline(true);
    await shot("01-title");
    let profile = S.fresh();
    Object.assign(profile, {
      clear: 8,
      difficulty: 3,
      tech: [2, 2, 2, 2, 2, 2],
      vault: [0, 1, 2, 3, 8, 12, 16, 21],
      help: false,
    });

    await load(profile);
    await tap("campaign");
    await shot("02-continent");
    await tap("dark");
    await tap("map:0");
    await tap("hero:7");
    await tap("enter");
    assert.equal((await saved()).run.mode, "dark");
    await tap("pause");
    await tap("leave");
    await load(profile);
    await tap("tech");
    await tap("vault");
    await tap("gear:12");
    assert.deepEqual((await saved()).gear, [12]);
    await tap("back");
    await tap("back");
    await tap("trials");
    await shot("03-trials");
    await tap("trial:0");
    await tap("enter");
    await pad(0, 0);
    assert.equal(await p.locator(".build-panel .card").count(), 1);
    await tap("build");
    await tap("pause");
    await tap("giveup");
    await tap("yes");
    await tap("again");
    assert.equal((await saved()).run.challenge, 0);
    console.log("Offline atlas, NG+, relic equipment, challenge and retry OK");

    await load(profile);
    await tap("trip");
    await tap("hero:5");
    await tap("enter");
    const journey = (await saved()).journey;
    assert.equal(journey.hero, 5);
    await tap("pause");
    await tap("leave");
    await p.reload();
    await tap("trip");
    assert.deepEqual((await saved()).journey, journey);
    const travel = S.fresh();
    travel.help = false;
    travel.journey = M.expedition(travel, 0, 0, 77);
    travel.journey.stage = 1;
    M.encounter(travel.journey);
    await load(travel);
    await tap("trip");
    await shot("04-expedition");
    await tap("claim:1");
    assert.equal((await saved()).run.relics[0], travel.journey.offer.safe);
    console.log("Expedition and event resume OK");
    for (let m = 3; m < 8; m++) {
      await p.setViewportSize({
        width: m % 2 ? 740 : 844,
        height: m % 2 ? 270 : 390,
      });

      await load(profile);
      await p.addStyleTag({ content: "main{inset:0 48px 18px!important}" });
      await tap("campaign");
      await tap("map:" + m);
      await tap("hero:6");
      await tap("level:0");
      await tap("enter");
      const k = 8 + ((m - 3) % 4);
      await pad(m, 0);
      await tap("info:" + k);
      if (m === 3) await shot("small-build");
      await tap("build");
      const state = (await saved()).run;
      assert.equal(state.slots[0]?.k, k);
      await tap("start");
      await tap("cast:0");
      await p.touchscreen.tap(325, 132);
      await tap("pause");
      await tap("leave");
      await p.reload();
      await tap("continue");
      await tap("back");
      assert.equal((await saved()).run.hero, 6);
      console.log(
        "New map",
        m + 1,
        "landscape build, skill and combat restore OK",
      );
    }
    await p.setViewportSize({ width: 1080, height: 540 });
    for (let m = 3; m < 8; m++) {
      const s = (profile.run = E.create(
        m,
        m === 7 ? 7 : 6,
        1,
        false,
        profile.tech,
        60,
        { access: 8, seed: 111 },
      ));
      s.gold = 4200;
      s.wave = 14;
      for (let i = 0; i < 10; i++) {
        const k = [3, 9, 8, 6, 4, 0, 10, 1, 11, 2][i];
        for (let lv = 1; lv <= (i < 5 ? 4 : 2); lv++)
          E.buy(s, i, k, lv === 4 ? 1 + (i % 2) : 0);
      }
      E.start(s);
      for (let i = 0; i < 495; i++) E.tick(s);
      assert.equal(s.phase, "fight");
      await load(profile);
      await tap("continue");
      await tap("back");
      await p.waitForSelector("#boss:visible");
      await shot("chapter-" + (m + 1));
    }
    await tap("speed");
    await p.waitForSelector("[data-a=home]", { timeout: 50000 });
    assert.match(await p.innerText("#layer"), /黎明重临/);
    await shot("ending");
    assert.deepEqual(errors, []);
    console.log("Five offline boss battle renders and final ceremony OK");
  } catch (e) {
    console.error(e);
    if (p) await p.screenshot({ path: dir + "issue.png" }).catch(() => {});
    process.exitCode = 1;
  } finally {
    await b?.close();
    server.close();
  }
});
