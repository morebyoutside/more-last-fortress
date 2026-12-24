import * as E from "../game/engine.js";
import assert from "node:assert/strict";
let s = E.create(2, 2, 3, true),
  peak = 0,
  steps = 0,
  peakBytes = 0;
s.gold = 100000;
for (let i = 0; i < 12; i++)
  for (let j = 0; j < 4; j++)
    E.buy(s, i, [3, 2, 4, 6, 1, 5, 7, 0, 2, 3, 1, 5][i], j === 3 ? 1 : 0);
// Isolate long-run allocation and wave completion from the player's health limit.
s.hp = s.max = 1e8;
for (let w = 1; w <= 250; w++) {
  assert.ok(E.start(s));
  let t = 0;
  while (s.phase === "fight") {
    E.tick(s);
    if (s.enemies.length > peak) {
      peak = s.enemies.length;
      peakBytes = Math.max(peakBytes, JSON.stringify(s).length);
    }
    assert.ok(++t < 6000);
  }
  steps += t;
  if (s.phase === "pick") {
    assert.equal(new Set(s.choices).size, 3);
    E.pick(s, s.choices[0]);
  }
  assert.equal(s.phase, "build");
  if (!(w % 50)) {
    global.gc?.();
    console.log(
      w,
      steps,
      peak,
      peakBytes,
      (process.memoryUsage().heapUsed / 1048576).toFixed(2) + " MiB",
    );
  }
}
assert.ok(peak <= 90);
