const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const pageUrl = "http://localhost/Last-Fortress.html";
(async () => {
  const b = await chromium.launch({
    executablePath: process.env.CHROME || "/usr/bin/chromium",
    args: ["--no-sandbox"],
  });
  try {
    const ctx = await b.newContext({
      viewport: { width: 1280, height: 720 },
      offline: true,
    });
    const p = await ctx.newPage();
    let errors = [];
    p.on("pageerror", (e) => {
      console.log(e.message);
      errors.push(e.message);
    });
    p.on("request", (req) => {
      if (/^http/.test(req.url()) && req.url() !== pageUrl)
        errors.push(req.url());
    });
    p.setDefaultTimeout(10000);
    await p.route(pageUrl, (r) =>
      r.fulfill({ path: "Last-Fortress.html", contentType: "text/html" }),
    );
    await p.goto(pageUrl);
    await p.waitForSelector("#splash", { state: "hidden" });
    const act = async (a) => {
      await p.waitForTimeout(190);
      await p
        .locator('[data-a="' + a + '"]:visible')
        .first()
        .click();
    };
    await act("campaign");
    await act("map:0");
    await act("enter");
    await act("back");
    await p.mouse.click(455, 309);
    await act("build");
    await act("start");
    await p.waitForTimeout(600);
    await act("pause");
    await act("leave");
    await p.reload();
    await act("continue");
    await p.waitForSelector("[data-a=restart]");
    assert.deepEqual(errors, []);
    console.log("Embedded HTML offline launch, combat and restore OK");
  } finally {
    await b.close();
  }
})();
