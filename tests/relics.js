import { strict as assert } from "node:assert";
import * as E from "../game/engine.js";
import { maps } from "../game/maps.js";
import { hidden, blind } from "../game/waves.js";
import { relics } from "../game/modes.js";
// Isolate each relic against a control replay with the same initial state.
const check = (id, measure) => {
  const values = [[], [id]].map((group) => {
    const s = E.create(5, 2, 1, false, undefined, 0, {
      seed: 1972,
      relics: group,
    });
    E.buy(s, 0, 0);
    E.start(s);
    s.queue = [];
    return measure(s, s.slots[0]);
  });
  assert.ok(
    values[1] > values[0],
    relics[id].name + " " + JSON.stringify(values),
  );
};
const target = (s, t, k = 0) => {
  const e = E.spawn(s, k, 0, 50);
  Object.assign(e, { x: t.x, y: t.y, hp: 100000, max: 100000, cast: 9999 });
  return e;
};
function strike(k, setup = () => {}) {
  return (s, t) => {
    const e = target(s, t, k);
    setup(e, s, t);
    E.fire(s, t);
    return e.max - e.hp;
  };
}
check(0, (s, t) => E.stat(s, t).dmg);
function movement(s, slow = false) {
  s.slots.fill(null);
  const e = E.spawn(s, 0, 0, 10);
  if (slow) e.slow = 2;
  E.tick(s);
  return -e.pos;
}
check(1, (s) => movement(s, true));
check(2, (s) => s.gold);
check(3, (s) => s.max);
check(4, (s, t) => E.stat(s, t).range);
check(5, (s) => {
  const e = target(s, { x: s.unit.x - 152, y: s.unit.y }, 11);
  E.tick(s);
  return Number(!hidden(s, e));
});
check(6, (s, t) => -E.stat(s, t).cd);
check(7, (s) => {
  E.cast(s, 0, s.unit);
  return -s.cd[0];
});
check(8, (s) => {
  E.tick(s);
  return s.gold;
});
check(9, (s, t) => {
  const e = target(s, t);
  E.cast(s, 0, e);
  return e.frozen;
});
check(10, strike(3));
check(11, (s) => {
  s.hp -= 5;
  E.tick(s);
  return s.hp;
});
check(
  12,
  strike(0, (e, s, t) => {
    t.k = 3;
    e.slow = 2;
  }),
);
check(13, (s) => {
  s.slots.fill(null);
  const e = target(s, s.unit);
  E.tick(s);
  return e.max - e.hp;
});
check(14, (s, t) => {
  const e = target(s, t);
  for (let i = 0; i < 100; i++) {
    t.ready = 0;
    E.fire(s, t);
  }
  return e.max - e.hp;
});
check(15, strike(8));
check(16, (s) => -E.cost(s, 1));
check(17, (s, t) => {
  const e = target(s, t);
  E.cast(s, 1, e);
  return e.max - e.hp;
});
function breach(s) {
  E.spawn(s, 0, 0, maps[s.map].routes[0].length - 0.01);
  s.unit.ready = 999;
  E.tick(s);
  return s.hp;
}
check(18, breach);
check(19, (s) => s.max + s.beaconMax);
check(20, (s) => {
  s.weather = 1;
  s.time = 9;
  return Number(!blind(s)) + Number(!hidden(s, { k: 11 }));
});
check(21, (s) => movement(s));
check(
  22,
  strike(0, (e) => (e.burn = 3)),
);
check(23, (s) => {
  s.hp = 1;
  return breach(s);
});
console.log("24 relic/control replay pairs OK");
