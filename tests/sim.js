import { create, buy, start, cast, pick, tick } from "../game/engine.js";
export function run(m, d, h = 0, one = -1, level = 0, limit = 15, auto = true) {
  let s = create(m, h, d, limit > 15, Array(6).fill(level), level * 15);
  let order = [3, 2, 4, 6, 0, 1, 5, 7, 3, 4, 0, 2];
  let plan = [
    0, 1, 2, 0, 3, 2, 1, 4, 0, 5, 6, 2, 3, 1, 4, 7, 0, 2, 5, 6, 3, 4, 1, 7, 5,
    6, 4, 7, 3, 5, 6, 7, 8, 8, 8, 8,
  ];
  let frames = 0,
    peak = 0;
  for (let w = 1; w <= limit; w++) {
    while (plan.length) {
      let i = plan[0];
      if (!buy(s, i, one < 0 ? order[i] : one, s.slots[i]?.lv === 3 ? 1 : 0))
        break;
      plan.shift();
    }
    start(s);
    for (let n = 0; s.phase === "fight"; n++) {
      if (n > 4500) throw Error("stuck");
      let e = s.enemies.find((e) => e.k >= 8) || s.enemies[0];
      if (
        e &&
        auto &&
        e.x > 250 &&
        (s.enemies.length >= 5 || e.k >= 8 || e.left < 160)
      ) {
        if (h === 1 || h === 2 || e.left < 210) cast(s, 0, e);
        cast(s, 1, e);
      }
      tick(s);
      frames++;
      peak = Math.max(peak, s.enemies.length);
    }
    if (s.phase === "loss") break;
    if (s.phase === "pick") pick(s, s.choices[0]);
  }
  return { s, frames, peak };
}
if (process.argv[1]?.endsWith("sim.js")) {
  Math.random = () => 0.45;
  for (let m = 0; m < 3; m++)
    for (let d = 0; d < 4; d++) {
      console.log(
        m,
        d,
        [-1, 0, 1, 2, 3, 4, 5, 6, 7, -2, -3]
          .map((k) => {
            let { s } = run(
              m,
              d,
              k === -2 ? 2 : 0,
              k,
              k === -2 ? 3 : 0,
              15,
              k !== -3,
            );
            return s.hp ? "+" + s.hp : "-" + s.wave;
          })
          .join(" "),
      );
    }
}
