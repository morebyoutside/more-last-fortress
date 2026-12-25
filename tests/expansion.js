import { strict as a } from "node:assert";
import * as E from "../game/engine.js";
import * as S from "../game/save.js";
import { maps } from "../game/maps.js";
import { towers, heroes, foes, boss, flying } from "../game/data.js";
import {
  expedition,
  encounter,
  claim,
  events,
  challenges,
  relics,
} from "../game/modes.js";
import { useDevice, forecast } from "../game/waves.js";
import { defend } from "./balance.js";
const round = (p) => S.decode(S.encode(p));
a.deepEqual(
  [
    maps.length,
    towers.length,
    heroes.length,
    foes.length,
    foes.filter((u) => u.boss).length,
    relics.length,
    challenges.length,
  ],
  [8, 12, 8, 24, 8, 24, 12],
);
function arena(m = 7, h = 0, opts = {}) {
  let s = E.create(m, h, 1, false, undefined, 30, { access: 8, ...opts });
  s.gold = 5000;
  E.start(s);
  s.queue = [];
  return s;
}
for (let k = 0; k < towers.length; k++)
  for (let evo of [1, 2]) {
    const s = arena();
    for (let i = 1; i <= 4; i++) a.ok(E.buy(s, 0, k, i === 4 ? evo : 0));
    const t = s.slots[0],
      e = E.spawn(s, 2, 0);
    Object.assign(e, { x: t.x, y: t.y, hp: 10000 });
    E.fire(s, t);
    a.ok(e.hp < 10000);
    let hp = e.hp;
    E.fire(s, t);
    a.equal(hp, e.hp);
    const refund = Math.floor(t.paid * 0.7),
      cash = s.gold;
    a.ok(E.sell(s, 0));
    a.ok(!E.sell(s, 0));
    a.equal(s.gold, cash + refund);
  }
for (const h of heroes) {
  const s = arena(7, h.id);
  s.hp -= 4;
  const e = E.spawn(s, 2, 0, 150);
  a.ok(E.cast(s, 0, e));
  a.ok(!E.cast(s, 0, e));
  a.ok(
    [
      s.shield > 0,
      e.hp < e.max,
      e.frozen > 0,
      s.shield > 0,
      e.hp < e.max,
      s.bot?.until > 0,
      e.burn > 0,
      e.frozen > 0,
    ][h.id],
  );
}
for (let m = 3; m < 8; m++) {
  let s = arena(m);
  s.wave = 14;
  a.ok(E.roster(s).includes(maps[m].boss));
  const e = E.spawn(s, maps[m].boss, 0, 200);
  e.cast = 0;
  E.tick(s);
  a.ok(e.cast > 0);
  if (m === 6) a.ok(flying(e));
  for (let stage of [2, 3]) {
    e.hp = e.max * (stage === 2 ? 0.5 : 0.25);
    e.dive = 0;
    E.tick(s);
    a.equal(e.stage, stage);
    if (m === 6) a.ok(!flying(e));
  }
  if (m === 7) a.ok(new Set(s.enemies.map((u) => u.path)).size === 3);
  e.hp = 0;
  E.tick(s);
  a.equal(s.bosses, 1);
}
{
  const s = arena(3),
    e = E.spawn(s, 12, 0, 120);
  e.hp = 0;
  E.tick(s);
  a.ok(e.returned);
  a.equal(s.kills, 0);
  e.hp = 0;
  E.tick(s);
  a.equal(s.kills, 1);
  const f = arena(3);
  E.buy(f, 0, 0);
  const n = E.spawn(f, 11, 0, 340);
  Object.assign(n, { x: f.slots[0].x, y: f.slots[0].y });
  E.fire(f, f.slots[0]);
  a.equal(n.hp, n.max);
  a.ok(useDevice(f));
  a.ok(!useDevice(f));
  E.fire(f, f.slots[0]);
  a.ok(n.hp < n.max);
  const sea = arena(5);
  sea.beacon = 1;
  sea.unit.ready = 10;
  E.spawn(sea, 0, 1, maps[5].routes[1].length - 0.01);
  E.tick(sea);
  a.equal(sea.phase, "loss");
  const night = arena(6),
    v = E.spawn(night, 17, 0, 405);
  for (let i = 0; i < 75; i++) E.tick(night);
  a.equal(v.path, 1);
}
{
  let p = S.fresh();
  p.clear = 7;
  let s = E.deploy(p, "campaign", 7, 0, 1);
  s.phase = "win";
  s.wave = 15;
  a.ok(S.settle(p));
  const merit = p.merit;
  a.ok(!S.settle(p));
  a.equal(p.merit, merit);
  a.equal(p.clear, 8);
  a.ok(p.vault.includes(18));
  a.ok(p.medals.includes("永夜破晓"));
  let v = E.deploy(p, "endless", 3, 0, 1);
  v.wave = 21;
  v.phase = "loss";
  S.settle(p);
  a.equal(p.records[3].best, 20);
  a.equal(p.records[0].best, 0);
  p.gear = [18, 18];
  a.throws(() => round(p));
}
for (let seed of [9, 62, 712, 4002, 20404]) {
  let p = S.fresh();
  p.clear = 8;
  p.tech.fill(2);
  p.journey = expedition(p, 6, 1, seed);
  a.equal(new Set(p.journey.maps).size, 3);
  for (let i = 0; i < 3; i++) {
    let s = E.deploy(p, "trip");
    a.equal(s.map, p.journey.maps[i]);
    a.deepEqual(s.relics, p.journey.relics);
    p = round(p);
    const outcome = defend(p.run);
    a.equal(outcome.phase, "win", seed + ":" + i + " map " + outcome.map);
    S.settle(p);
    p = round(p);
    if (i < 2) {
      a.ok(claim(p, seed % 3));
      a.ok(!claim(p, 1));
    }
  }
  a.equal(p.victories, 1);
  a.equal(p.journey, null);
}
{
  const types = new Set();
  for (let i = 0; i < 100; i++) {
    let j = expedition(S.fresh(), 0, 0, i);
    encounter(j);
    types.add(j.offer.event);
  }
  a.equal(types.size, events.length);
  const c = arena(0, 0, { challenge: 0 });
  a.ok(!E.buy(c, 0, 2));
  const lim = arena(0, 0, { challenge: 5 });
  a.ok(E.buy(lim, 0, 3) && E.buy(lim, 1, 4) && !E.buy(lim, 2, 0));
  const p = S.fresh();
  p.journey = expedition(p, 0, 1, 3);
  let s = E.deploy(p, "trip");
  s.phase = "loss";
  s.wave = 3;
  S.settle(p);
  a.ok(!p.journey && p.merit > 0);
}
const sim = () =>
  defend(
    E.create(6, 6, 1, false, undefined, 0, { seed: 1879, relics: [14, 5, 13] }),
  );
a.deepEqual(sim(), sim());
console.log(
  "24 branches, skills, five bosses, artifacts, trial restrictions, 6 events, 5 journeys, NG+ and seed replay OK",
);
