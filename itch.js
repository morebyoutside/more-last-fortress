// Embed target. No SW, manifest, or reference to the Pages site.
import fs from "node:fs";
import { execFileSync } from "node:child_process";
import path from "node:path";
const dir = "dist-itch";
fs.rmSync(dir, { force: true, recursive: true });
fs.cpSync("game", dir, { recursive: true });
fs.unlinkSync(dir + "/manifest.webmanifest");
function replace(name, fn) {
  const file = dir + "/" + name;
  const old = fs.readFileSync(file, "utf8");
  const data = fn(old);
  if (data === old) throw Error("Unexpected file format: " + name);
  fs.writeFileSync(file, data);
}
replace("index.html", (s) => s.replace(/<link rel="manifest"[^>]+>/, ""));
replace(
  "offline.js",
  () =>
    'export const offlineText="itch.io 网页版"; export function install(){}',
);
replace("app.js", (s) =>
  s
    .replace(
      /function offline\(\)[\s\S]*?function exportSave\(/,
      'function offline(){modal("offline","内嵌网页版","<p>请横屏游玩。浏览器可能限制嵌入页面的本地存储，建议从设置中导出存档。此版本需在线打开，离线安装请使用 GitHub Pages 版本。</p>",close,"narrow")}function exportSave(',
    )
    .replace('B("offline", "离线安装")', 'B("offline","网页版说明")'),
);
const out = path.resolve("Last-Fortress-1.1.0-itch.zip");
if (fs.existsSync(out)) fs.unlinkSync(out);
execFileSync("zip", ["-q", "-r", out, "."], { cwd: dir });
console.log(out);
