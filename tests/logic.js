import assert from "node:assert/strict";
import * as E from "../game/engine.js";
import * as S from "../game/save.js";
import { maps } from "../game/maps.js";
import { run } from "./sim.js";
const ok = assert.ok,
  eq = assert.equal;
Math.random = () => 0.45;
function arena() {
  let s = E.create();
  s.gold = 5000;
  E.start(s);
  s.queue = [];
  return s;
}
for (let k = 0; k < 8; k++)
  for (let evo of [1, 2]) {
    let s = arena();
    for (let j = 0; j < 4; j++) ok(E.buy(s, 0, k, j === 3 ? evo : 0));
    let t = s.slots[0];
    eq(t.lv, 4);
    ok(!E.buy(s, 0, k));
    eq(s.gold, 5000 - t.paid);
    let e = E.spawn(s, 0, 0, 0);
    e.x = 999;
    e.y = 450;
    E.fire(s, t);
    eq(e.hp, e.max);
    e.x = t.x;
    e.y = t.y;
    e.hp = e.max = 10000;
    E.fire(s, t);
    ok(e.hp < e.max);
    let hp = e.hp;
    E.fire(s, t);
    eq(hp, e.hp);
    ok(E.sell(s, 0));
    ok(!E.sell(s, 0));
    ok(s.gold < 5000);
    s.gold = 0;
    ok(!E.buy(s, 0, k));
    eq(s.gold, 0);
  }
for (let k of [0, 4, 7]) {
  let s = arena(),
    e = E.spawn(s, 3, 0, 160);
  E.buy(s, 0, k);
  E.fire(s, s.slots[0]);
  eq(e.hp === e.max, k !== 0);
}
for (let h = 0; h < 4; h++) {
  let s = arena();
  s.hero = h;
  s.hp = 10;
  let e = E.spawn(s, 8, 0, 200);
  ok(E.cast(s, 0, e));
  ok(!E.cast(s, 0, e));
  if (h === 0 || h === 3) ok(s.shield > 0);
  else ok(e.hp < e.max);
  if (h === 3) eq(s.hp, 16);
  if (h === 2) ok(e.frozen > 0);
  ok(E.cast(s, 1, e));
  ok(!E.cast(s, 1, e));
}
for (let [a, b] of [
  [2, 3],
  [5, 1],
  [1, 5],
  [2, 4],
  [6, 3],
]) {
  let s = arena(),
    e = E.spawn(s, 8, 0, 225);
  E.buy(s, 1, a);
  E.buy(s, 2, b);
  let [u, t] = s.slots.slice(1, 3);
  t.x = u.x = e.x;
  t.y = u.y = e.y;
  E.fire(s, u);
  if (b === 4) {
    u.ready = 0;
    E.fire(s, u);
    u.ready = 0;
    E.fire(s, u);
    ok(e.frozen > 0);
  }
  E.fire(s, t);
  if (a === 6) {
    ok(E.stat(s, t).aura > 0);
    ok(E.stat(s, t).cd < 0.7);
  } else {
    eq(s.combos, 1);
    t.ready = 0;
    E.fire(s, t);
    eq(s.combos, 1);
  }
}
for (let [m, map] of maps.entries())
  for (let [i, r] of map.routes.entries()) {
    let s = arena();
    s.map = m;
    E.spawn(s, 3, i, r.length - 0.02);
    E.tick(s);
    eq(s.hp, 25);
    eq(s.enemies.length, 0);
    eq(s.phase, "build");
    E.tick(s);
    eq(s.hp, 25);
  }
{
  let s = arena();
  s.wave = 15;
  s.hp = 1;
  s.unit.ready = 10;
  E.spawn(s, 8, 0, maps[0].routes[0].length - 0.1);
  E.tick(s);
  eq(s.phase, "loss");
  let p = S.fresh();
  p.run = s;
  ok(S.settle(p));
  ok(!S.settle(p));
  eq(p.history.length, 1);
  s = arena();
  let e = E.spawn(s, 10, 0, 100);
  e.hp = 0;
  e.cast = 0;
  E.tick(s);
  eq(s.enemies.length, 0);
  eq(s.bosses, 1);
  s = arena();
  E.spawn(s, 6, 0, 55).hp = 0;
  E.tick(s);
  eq(s.enemies.length, 2);
  E.offer(s);
  eq(new Set(s.choices).size, 3);
  let id = s.choices[0];
  ok(E.pick(s, id));
  ok(!E.pick(s, id));
}
{
  let p = S.fresh(),
    s = (p.run = E.create());
  E.buy(s, 0, 3);
  E.start(s);
  for (let i = 0; i < 130; i++) E.tick(s);
  let raw = S.encode(p),
    r = S.decode(raw).run;
  assert.deepEqual(s, r);
  assert.throws(() => S.decode(raw.replace("merit", "bad")));
  for (let i = 0; i < 800; i++) {
    E.tick(s);
    E.tick(r);
  }
  assert.deepEqual(s, r);
}
console.log("Combat, upgrades, reactions, save roundtrip, settlement OK");
for (let m = 0; m < 3; m++)
  for (let d = 0; d < 4; d++) {
    let { s } = run(m, d, d >= 2 ? 3 : 0, -1, d >= 2 ? 3 : 0);
    console.log("map", m, "difficulty", d, s.phase, s.wave, "HP", s.hp);
    eq(s.phase, "win");
    eq(s.wave, 15);
  }
for (let k = 0; k < 8; k++) eq(run(0, 1, 0, k).s.phase, "loss");
console.log("Single tower strategies failed on normal as expected");
// Verify each perk against the same unmodified situation.
function checkPerk(id, probe) {
  let a = arena(),
    b = arena();
  b.phase = "pick";
  b.choices = [id];
  ok(E.pick(b, id));
  b.phase = "fight";
  let va = probe(a),
    vb = probe(b);
  ok(vb > va, "No improvement from perk " + id + " (" + va + ", " + vb + ")");
}
function shot(s, k, target = 0, setup = () => {}) {
  E.buy(s, 0, k);
  const t = s.slots[0],
    e = E.spawn(s, target, 0, 170);
  e.hp = e.max = 1e4;
  setup(e);
  E.fire(s, t);
  return e;
}
for (let [id, k, n] of [
  [0, 0, 2],
  [1, 3, 4],
]) {
  checkPerk(id, (s) => {
    for (let j = 1; j < n; j++) E.spawn(s, 0, 0, 170 + j);
    shot(s, k);
    return s.enemies.filter((x) => x.hp < x.max).length;
  });
}
checkPerk(2, (s) => shot(s, 2, 0, (e) => (e.ice = 2)).frozen);
checkPerk(3, (s) => s.hp);
for (let [id, k, gap] of [
  [4, 1, 70],
  [5, 4, 87],
])
  checkPerk(id, (s) => {
    let x = E.spawn(s, 0, 0, 170 - gap);
    shot(s, k);
    return x.max - x.hp;
  });
checkPerk(6, (s) => {
  E.cast(s, 0, s.unit);
  return -s.cd[0];
});
checkPerk(7, (s) => {
  E.spawn(s, 0, 0).hp = 0;
  E.tick(s);
  return s.gold;
});
checkPerk(8, (s) => 1e4 - shot(s, 3, 0, (e) => (e.slow = 3)).hp);
checkPerk(9, (s) => {
  E.buy(s, 0, 1);
  return E.stat(s, s.slots[0]).range;
});
checkPerk(10, (s) => -E.cost(s, 2));
checkPerk(11, (s) => {
  s.hp = 10;
  E.tick(s);
  return s.hp;
});
checkPerk(12, (s) => shot(s, 5).venom);
checkPerk(13, (s) => 1e4 - shot(s, 7).hp);
checkPerk(14, (s) => {
  E.buy(s, 5, 6);
  return 1e4 - shot(s, 0).hp;
});
checkPerk(15, (s) => 1e4 - shot(s, 1).hp);
checkPerk(16, (s) => {
  shot(s, 1);
  return -s.slots[0].ready;
});
for (let id of [17, 22])
  checkPerk(id, (s) => {
    let e = E.spawn(s, 8, 0, maps[0].routes[0].length - 120);
    E.tick(s);
    return id === 17 ? e.max - e.hp : -s.unit.ready;
  });
checkPerk(18, (s) => {
  let e = E.spawn(s, 8, 0);
  E.cast(s, 1, e);
  return e.max - e.hp;
});
checkPerk(19, (s) => 1e4 - shot(s, 0, 8).hp);
checkPerk(20, (s) => s.gold);
checkPerk(21, (s) => {
  E.tick(s);
  return s.gold;
});
checkPerk(23, (s) => 1e4 - shot(s, 0, 3).hp);
for (let k of [5, 7, 8, 9, 10]) {
  let s = arena();
  let e = E.spawn(s, k, 0, 170);
  e.cast = 0;
  let other = E.spawn(s, 0, 0, 166);
  other.hp = 1;
  E.buy(s, 0, 3);
  s.slots[0].ready = 10;
  E.tick(s);
  if (k === 5) ok(other.hp > 1);
  if (k === 7 || k === 9) ok(s.slots[0].jam > 0);
  if (k === 8) {
    ok(e.ward > 0);
    s.slots[0].ready = 0;
    E.fire(s, s.slots[0]);
    eq(e.ward, 0);
  }
  if (k === 10) ok(s.enemies.length > 2);
}
console.log("24 perks and five enemy spell types OK");
