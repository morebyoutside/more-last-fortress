import * as E from "../game/engine.js";
import { challenges } from "../game/modes.js";
import { useDevice } from "../game/waves.js";
import { boss } from "../game/data.js";
import { maps } from "../game/maps.js";
import * as S from "../game/save.js";
import assert from "node:assert/strict";
export function defend(s) {
  let plan = [
    0, 1, 2, 0, 3, 2, 1, 4, 0, 5, 6, 2, 3, 1, 4, 7, 0, 2, 5, 6, 3, 4, 1, 7, 5,
    6, 4, 7, 3, 5, 6, 7, 8, 8, 8, 8,
  ];
  let order = [3, 2, 4, 6, 0, 1, 5, 7, 3, 4, 0, 2];
  if (s.map >= 3)
    order = [
      3,
      9,
      s.map === 3 ? 4 : 8,
      s.map === 6 ? 0 : 6,
      0,
      1,
      2,
      5,
      3,
      4,
      7,
      2,
    ];
  if (s.map === 5 || s.map === 7) order = [3, 9, 8, 10, 0, 1, 6, 2, 3, 4, 7, 5];
  if (s.challenge === 0) order.fill(0);
  if (s.challenge === 3) order[1] = 0;
  if (s.challenge === 5) plan = [0, 1, 0, 1, 0, 1, 0, 1];
  while (s.phase === "build") {
    while (plan.length) {
      let i = plan[0];
      if (!E.buy(s, i, order[i], s.slots[i]?.lv === 3 ? 1 : 0)) break;
      plan.shift();
    }
    assert.ok(E.start(s));
    for (let n = 0; s.phase === "fight"; n++) {
      assert.ok(n < 5800 && s.gold >= 0 && s.enemies.length <= 90);
      const target =
        s.enemies.find((e) => boss(e.k) && !e.buried) || s.enemies[0];
      if (
        target &&
        target.x > 270 &&
        (s.enemies.length >= 5 || boss(target.k) || target.left < 190)
      ) {
        if (![0, 3].includes(s.hero) || target.left < 250) E.cast(s, 0, target);
        E.cast(s, 1, target);
      }
      if (n % 90 === 30 && s.enemies.length > 3) useDevice(s);
      E.tick(s);
    }
    if (s.phase === "pick")
      E.pick(
        s,
        [15, 16, 0, 3, 10, 11, 9, 19, 8, 1, 6].find((i) =>
          s.choices.includes(i),
        ) ?? s.choices[0],
      );
  }
  return s;
}
if (process.argv[1]?.endsWith("/balance.js")) {
  let failed = 0;
  const check = (s, name) => {
    defend(s);
    if (s.phase !== "win") failed++;
    console.log(name, s.map, s.d, s.phase, s.wave, s.hp, s.beacon);
  };
  for (let m of maps)
    for (let d = 0; d < 4; d++) {
      const level = d > 1 ? 3 : 0;
      check(
        E.create(
          m.id,
          d > 1 ? 3 : 2,
          d,
          false,
          Array(6).fill(level),
          level * 15,
          { seed: 123 },
        ),
        "campaign",
      );
    }
  for (const c of challenges)
    check(
      E.create(c.map, 2, 1, false, Array(6).fill(2), 45, {
        challenge: c.id,
        seed: 123,
        access: 8,
      }),
      c.name,
    );
  for (const m of maps)
    check(
      E.create(m.id, 6, 1, false, Array(6).fill(3), 75, {
        seed: 123,
        mode: "dark",
        access: 8,
        relics: [0, 4, 18],
      }),
      "dark",
    );
  assert.equal(failed, 0);
}
