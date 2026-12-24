import { createHash } from "node:crypto";
import fs from "node:fs";
const hash = (b) => createHash("sha256").update(b).digest("hex");
const files = {};
for (const name of fs.readdirSync("game", { recursive: true }).sort()) {
  let path = "game/" + name;
  if (fs.statSync(path).isFile()) files[name] = hash(fs.readFileSync(path));
}
let code = fs.readFileSync("worker.js", "utf8"),
  manifest = JSON.stringify(files);
let version = hash(manifest + code).slice(0, 16);
fs.rmSync("dist", { recursive: true, force: true });
fs.cpSync("game", "dist", { recursive: true });
fs.writeFileSync(
  "dist/sw.js",
  "const files=" + manifest + ',version="' + version + '";\n' + code,
);
console.log(version, Object.keys(files).length, "resources");
