import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import * as S from "../game/save.js";
import * as E from "../game/engine.js";
const raw = readFileSync("tests/fixtures/legacy.json", "utf8"),
  key = "more-last-fortress:save",
  old = JSON.parse(JSON.parse(raw).data);
const store = new Map([[key, raw]]);
globalThis.localStorage = {
  getItem: (k) => store.get(k),
  setItem: (k, v) => store.set(k, v),
  removeItem: (k) => store.delete(k),
};
let p = S.load();
for (let k of [
  "clear",
  "merit",
  "history",
  "total",
  "tech",
  "medals",
  "best",
  "score",
  "mute",
  "music",
  "help",
  "sfx",
  "difficulty",
])
  assert.deepEqual(p[k], old[k]);
assert.deepEqual(p.xp.slice(0, 4), old.xp);
for (let k in old.run) assert.deepEqual(p.run[k], old.run[k]);
assert.equal(p.version, 2);
assert.equal(p.clear, 3);
S.save(p);
assert.equal(store.get(key + ":V1.0.2"), raw);
store.set(key, "broken");
assert.deepEqual(S.load(), p);
const r = S.decode(S.encode(p));
for (let i = 0; i < 300; i++) {
  E.tick(p.run);
  E.tick(r.run);
}
assert.deepEqual(p, r);
store.clear();
store.set(key, "broken");
p = S.load();
assert.throws(() => S.save(p));
assert.equal(store.get(key), "broken");
S.replace(S.decode(raw));
assert.equal(S.load().run.wave, 10);
console.log(
  "V1.0.2 full migration, immutable legacy copy, corrupt-save guards and resume OK",
);
