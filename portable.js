// Optional desktop build for users who cannot reach an HTTPS host.
// Inline all assets and ES modules; no service worker is needed on file: URLs.
import fs from "node:fs";
const read = (n) => fs.readFileSync("game/" + n, "utf8");
const url = (type, b) =>
  "data:" + type + ";base64," + Buffer.from(b).toString("base64");
const imports = {},
  assets = {};
for (let name of fs.readdirSync("game/assets")) {
  const type = name.endsWith(".mp3")
    ? "audio/mpeg"
    : "image/" + name.split(".").pop();
  assets[name] = url(type, fs.readFileSync("game/assets/" + name));
}
for (let name of fs.readdirSync("game").filter((n) => n.endsWith(".js"))) {
  let script = read(name)
    .replaceAll('from "./', 'from "fortress-')
    .replace('"./assets/" + n + ".webp"', 'gameFiles[n+".webp"]')
    .replace('"./assets/" + n + ".mp3"', 'gameFiles[n+".mp3"]')
    .replace("./assets/map${i}.webp", '${gameFiles["map"+i+".webp"]}');
  if (name === "offline.js")
    script =
      'export const offlineText="单文件版 · 内置资源";export function install(){}';
  if (name === "app.js") {
    const from = script.indexOf("function offline()"),
      to = script.indexOf("function exportSave()");
    if (from < 0 || to < 0) throw Error("Portable format mismatch");
    script =
      script.slice(0, from) +
      'function offline(){modal("offline","桌面单文件版","<p>图片、音乐与战斗数据都已内置。请用同一浏览器在原路径打开，定期导出存档。手机安装请使用 HTTPS 部署的 PWA 版本。</p>",close,"narrow")}\n' +
      script.slice(to);
  }
  imports["fortress-" + name] = url("text/javascript", script);
}
const html = read("index.html")
  .replace(/<link .*?>/g, "")
  .replace("</head>", "<style>" + read("style.css") + "</style></head>")
  .replace(/\.\/assets\/([\w.]+)/g, (_, name) => assets[name])
  .replace(
    '<script type="module" src="./app.js"></script>',
    () =>
      "<script>window.gameFiles=" +
      JSON.stringify(assets) +
      '</script><script type="importmap">' +
      JSON.stringify({ imports }) +
      '</script><script type="module">import "fortress-app.js"</script>',
  );
fs.writeFileSync("Last-Fortress.html", html);
