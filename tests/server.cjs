const http = require("node:http"),
  fs = require("node:fs");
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
module.exports = { server, sub, update: () => version++ };
