import {baseFields} from "./modes.js";
import { maps, locate } from "./maps.js";
import { heroes, foes, towers, perks } from "./data.js";
export const dt = 1 / 30;
export const near = (a, b, r) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2 <= r * r;
export function create(
  map = 0,
  hero = 0,
  d = 1,
  endless = false,
  tech = [0, 0, 0, 0, 0, 0],
  xp = 0,
) {
  let max = [38, 28, 24, 20][d] + tech[0] * 3;
  return {
    ...baseFields(endless?"endless":"campaign"),
    map,
    hero,
    d,
    endless,
    tech: [...tech],
    rank: Math.min(5, Math.floor(xp / 15)),
    max,
    hp: max,
    gold: [380, 300, 270, 245][d] + tech[1] * 15,
    wave: 0,
    kills: 0,
    time: 0,
    phase: "build",
    slots: maps[map].pads.map(() => null),
    enemies: [],
    queue: [],
    choices: [],
    p: perks.map(() => 0),
    unit: { x: 811, y: 275, ready: 0 },
    shield: 0,
    cd: [0, 0],
    combos: 0,
    bosses: 0,
    earned: 0,
  };
}
export function cost(s, k, lv = 0) {
  return Math.round(
    towers[k].cost * (lv ? [0, 0.86, 1.25, 1.75][lv] : 1 - 0.2 * s.p[10]),
  );
}
export function buy(s, i, k, evo = 0) {
  if (!["build", "fight"].includes(s.phase) || !towers[k] || !(i in s.slots))
    return false;
  let t = s.slots[i],
    lv = t?.lv || 0;
  if (
    (t && k !== t.k) ||
    lv >= 4 ||
    (lv === 3 ? ![1, 2].includes(evo) : evo !== 0)
  )
    return false;
  let price = cost(s, k, lv);
  if (s.gold < price) return false;
  let [x, y] = maps[s.map].pads[i];
  s.gold -= price;
  s.slots[i] = {
    x,
    y,
    k,
    aim: 0,
    ready: 0,
    jam: 0,
    ...t,
    lv: lv + 1,
    evo,
    paid: (t?.paid || 0) + price,
  };
  return true;
}
export function sell(s, i) {
  if (!s.slots[i] || !["build", "fight"].includes(s.phase)) return false;
  s.gold += Math.floor(s.slots[i].paid * 0.7);
  s.slots[i] = null;
  return true;
}
function range(s, t) {
  return (
    (towers[t.k].range + (t.lv - 1) * 9 + (t.evo === 2 ? 30 : 0)) *
    (1 + 0.12 * s.p[9])
  );
}
export function stat(s, t) {
  let { k, lv, evo } = t,
    b = towers[k],
    p = s.p,
    l = lv - 1,
    aura = 0;
  for (let u of s.slots)
    if (u && u.k === 6 && u !== t && near(t, u, range(s, u)))
      aura = Math.max(
        aura,
        0.22 + 0.055 * (u.lv - 1) + 0.12 * p[14] + (u.evo === 1 ? 0.13 : 0),
      );
  let haste = 1 + 0.14 * p[16] + (aura && k === 3 ? 0.3 : 0);
  let diversity = Math.max(
    0.28,
    1 -
      0.24 *
        Math.max(
          0,
          s.slots.filter((u) => u?.k === k).length + (t.preview ? 1 : 0) - 2,
        ),
  );
  let dmg =
    diversity *
    b.dmg *
    (1 + 0.62 * l) *
    (evo === 1 ? 1.55 : 1) *
    (1 + 0.04 * s.tech[2] + 0.15 * p[15] + 0.03 * p[26]) *
    (1 + aura + (s.hero === 3 ? 0.1 : 0)) *
    (k === 7 ? 1 + 0.65 * p[13] : 1);
  return {
    dmg,
    diversity,
    cd:
      (b.cd * (t.jam > s.time ? 2 : 1)) /
      (haste * (1 + 0.08 * l) * (evo === 2 ? 1.34 : 1)),
    range: range(s, t),
    aura,
  };
}
export function roster(s) {
  const w = s.wave + 1,
    d = s.d;
  let n = Math.min(65, 6 + w + Math.floor(w / 3) + s.map + d);
  let pool = [0, 0, 1, 2, 3, 4, 1, 5, 6, 7].slice(
    0,
    Math.min(10, w + 1 + s.map + Math.max(0, d - 1)),
  );
  let q = Array.from(
    { length: n },
    (_, i) => pool[(i + w * 3 + Math.floor(i / 4) * d) % pool.length],
  );
  if (!(w % 5)) q.splice(Math.floor(n * 0.42), 0, 8 + ((w / 5 - 1) % 3));
  return q;
}
export function start(s) {
  if (s.phase !== "build") return false;
  s.queue = roster(s);
  s.spawn = 0;
  s.sent = 0;
  s.phase = "fight";
  s.wave++;
  return true;
}
export function spawn(s, k, path, pos = 0, small = false) {
  if (s.enemies.length >= 90) return;
  let b = foes[k],
    w = s.wave;
  let max = Math.round(
    b.hp *
      (49 + 10 * w + 1.52 * w * w) *
      [0.71, 1, 1.12, 1.21][s.d] *
      (1 + 0.06 * s.map) *
      (small ? 0.44 : 1) *
      Math.pow(1.075, Math.min(120, Math.max(0, w - 15))),
  );
  let e = {
    k,
    path,
    pos,
    max,
    hp: max,
    small,
    born: s.time,
    cast: s.time + 3,
    ward: k === 4 ? max * 0.6 : 0,
    ice: 0,
    slow: 0,
    frozen: 0,
    stop: 0,
    poison: 0,
    burn: 0,
    fire: 0,
    venom: 0,
    shock: 0,
    blast: 0,
    shatter: 0,
  };
  locate(e, maps[s.map].routes[path]);
  s.enemies.push(e);
  return e;
}
function hit(e, n) {
  if (e.hp <= 0) return;
  let a = Math.min(e.ward, n);
  e.ward -= a;
  e.hp -= n - a;
}
function area(s, c, r, fn) {
  for (let e of s.enemies) if (e.hp > 0 && near(e, c, r)) fn(e);
}
function freeze(s, e, d) {
  e.frozen = Math.max(e.frozen, s.time + d * (e.k >= 8 ? 0.35 : 1));
  e.slow = Math.max(e.slow, e.frozen + 0.5);
}
export function cast(s, i, c, fx = () => {}) {
  if (s.phase !== "fight" || ![0, 1].includes(i) || s.cd[i] > s.time)
    return false;
  let h = s.hero,
    t = s.time;
  s.cd[i] =
    t + (i ? 26 : heroes[h].time) * (1 - 0.05 * s.tech[5] - 0.15 * s.p[6]);
  if (!i && (h === 0 || h === 3)) {
    s.shield = t + (h ? 6 : 9);
    if (h) s.hp = Math.min(s.max, s.hp + 6);
    fx("shield", s.unit, { x: 900, y: 270 }, "#ffe780", 100);
  } else {
    let n = i
      ? 300 * (1 + 0.6 * s.p[18])
      : (h === 1 ? 350 : 245) * (1 + 0.05 * s.rank);
    area(s, c, i ? 115 : 140, (e) => {
      hit(e, n);
      if (!i && h === 2) freeze(s, e, 3);
    });
    fx(
      i ? "meteor" : h === 1 ? "rain" : "storm",
      { x: c.x - 60, y: -10 },
      c,
      i ? "#ff9a38" : h === 1 ? "#d6ff8b" : "#73edff",
      i ? 115 : 140,
    );
  }
  return true;
}
export function fire(s, t, fx = () => {}) {
  if (t.ready > s.time) return;
  let { k, aim } = t,
    { dmg, cd, range: r, aura } = stat(s, t),
    p = s.p,
    now = s.time;
  let targets = s.enemies.filter(
    (e) => e.hp > 0 && near(e, t, r) && !(e.k === 3 && (k === 4 || k === 7)),
  );
  if (!targets.length) return;
  targets.sort((a, b) =>
    aim === 1 ? b.hp - a.hp : aim === 2 ? a.hp - b.hp : a.left - b.left,
  );
  t.ready = now + cd;
  let e = targets[0],
    color = towers[k].color;
  const reaction = (key, label, n, radius) => {
    if (e[key] > now) return false;
    e[key] = now + 2;
    s.combos++;
    const damage = n * (1 + 0.4 * p[8] + 0.1 * s.tech[3]);
    if (radius) area(s, e, radius, (x) => hit(x, damage));
    else hit(e, damage);
    fx(label, t, e, "#fffcb7", radius || 48);
    return true;
  };
  function attack(x, mul = 1) {
    let phys = [0, 4, 7].includes(k);
    let armor =
      phys && [2, 8].includes(x.k) && !(k === 4 && x.frozen > now) ? 0.42 : 1;
    if (k === 3) x.ward = 0;
    hit(
      x,
      dmg *
        mul *
        armor *
        (x.poison > now ? 1.18 : 1) *
        (x.k >= 8
          ? 1 + 0.3 * p[19]
          : x.k === 3
            ? (k === 0 ? 2 : 1) * (1 + 0.55 * p[23])
            : 1),
    );
  }
  let radius = 0;
  if (k === 0) {
    for (let x of targets.slice(0, 1 + p[0])) {
      attack(x);
      fx(k, t, x, color);
    }
    return;
  }
  if (k === 1 || k === 4) {
    radius = k === 1 ? 61 + 22 * p[4] : 77 + 20 * p[5];
    if (k === 4 && e.frozen > now) reaction("shatter", "碎冰", 95);
    if (k === 1 && e.poison > now) reaction("blast", "爆燃", 65, 85);
    area(s, e, radius, (x) => {
      if (k === 4 && x.k === 3) return;
      attack(x, x === e ? 1 : 0.76);
      if (k === 1) {
        x.burn = now + 3;
        x.fire = Math.max(x.fire, dmg * 0.28);
      }
    });
  } else if (k === 3) {
    let combo = e.slow > now && reaction("shock", "冰雷", 40);
    if (combo) e.stop = Math.max(e.stop, now + 0.6);
    let used = [],
      from = t;
    for (let j = 0; j < 3 + p[1] + (combo ? 2 : 0) && e; j++) {
      attack(e, 0.88 ** j);
      fx(
        k,
        from,
        e,
        aura ? "#fff691" : color,
        0,
        aura && j === 0 ? "光雷" : "",
      );
      used.push(e);
      from = e;
      e = s.enemies.find(
        (x) => x.hp > 0 && !used.includes(x) && near(from, x, 115),
      );
    }
    return;
  } else {
    if (k === 2) {
      e.slow = now + 2;
      if (++e.ice >= 3) {
        freeze(s, e, 1 + p[2] * 0.5);
        e.ice = 0;
      }
    }
    if (k === 5) {
      e.poison = now + 4;
      e.venom = Math.max(e.venom, dmg * 0.73 * (1 + p[12]));
      if (e.burn > now) reaction("blast", "爆燃", 65, 85);
    }
    if (k === 7) {
      e.stop = Math.max(e.stop, now + (e.k >= 8 ? 0.13 : 0.42));
      t.guard = { x: e.x, y: e.y, until: now + 0.68 };
    }
    attack(e);
  }
  fx(k, t, e, color, radius);
}
function hero(s, fx) {
  const u = s.unit,
    h = s.hero,
    b = heroes[h];
  if (u.ready > s.time) return;
  let e;
  for (let x of s.enemies)
    if (
      x.hp > 0 &&
      near(x, u, b.range) &&
      (!e || x.left < e.left) &&
      (h || x.k !== 3)
    )
      e = x;
  if (!e) return;
  u.ready = s.time + b.cd / (1 + 0.45 * s.p[22]);
  let n = b.dmg * (1 + s.tech[4] * 0.1 + 0.05 * s.rank + 0.6 * s.p[17]);
  if (!h) e.stop = Math.max(e.stop, s.time + 0.27);
  if (h === 2) area(s, e, 67, (x) => hit(x, n));
  else hit(e, n);
  fx(
    [7, 0, 1, 6][h],
    u,
    e,
    ["#edfaff", "#bffa6d", "#d67cff", "#ffea7a"][h],
    h === 2 ? 67 : 0,
  );
}
function special(s, e, fx) {
  let k = e.k,
    t = s.time,
    d = s.d;
  if (![5, 7, 8, 9, 10].includes(k) || t < e.cast || e.frozen > t) return;
  e.cast = t + (k >= 8 ? 5 : 4) - d * 0.52;
  if (k === 5)
    area(s, e, 125, (x) => {
      if (x !== e) x.hp = Math.min(x.max, x.hp + x.max * 0.09);
    });
  if (k === 8) e.ward = e.max * (0.05 + d * 0.015);
  if (k === 7 || k === 9) {
    let list = s.slots
      .filter((x) => x && near(x, e, k === 9 ? 260 : 185))
      .sort((a, b) => a.jam - b.jam);
    for (let u of list.slice(0, k === 7 ? 1 : 2 + d)) {
      u.jam = t + 2 + d * 0.45;
      fx(2, e, u, "#a8acff");
    }
  }
  if (k === 10)
    for (let i = 0; i < 1 + d + (e.hp < e.max / 2 ? 1 : 0); i++)
      spawn(s, i % 2, e.path, Math.max(0, e.pos - i * 31), true);
  fx(
    ["", "", "", "", "", "治愈", "", "咒术", "石盾", "霜降", "召唤"][k],
    e,
    e,
    k === 5 ? "#79ff88" : "#e6b9ff",
    97,
  );
}
export function offer(s, random = Math.random) {
  let have = (k) => s.slots.some((t) => t?.k === k);
  let list = perks
    .slice(0, 24)
    .filter(
      ({ id, need }) =>
        !s.p[id] &&
        (need === undefined ||
          have(need) ||
          (need === "rx" &&
            ((have(2) && (have(3) || have(4))) || (have(1) && have(5))))) &&
        (id !== 10 || s.slots.includes(null)),
    );
  let out = [];
  while (list.length && out.length < 3) {
    let weight = (o) => [6, 4, 2][o.rare],
      roll = random() * list.reduce((n, o) => n + weight(o), 0);
    let i = list.findIndex((o) => (roll -= weight(o)) < 0);
    out.push(list.splice(i, 1)[0].id);
  }
  if (out.length < 3) out.push(24, 25, s.p[26] < 10 ? 26 : 27);
  s.choices = out.slice(0, 3);
  s.phase = "pick";
}
export function pick(s, id) {
  if (s.phase !== "pick" || !s.choices.includes(id)) return false;
  s.p[id]++;
  if (id === 3 || id === 25) {
    let n = id === 3 ? 5 : 4;
    s.max += n;
    s.hp += n;
  }
  if (id === 20 || id === 24) s.gold += id === 20 ? 130 : 80;
  if (id === 27) {
    s.cd[1] = 0;
    s.gold += 40;
  }
  s.choices = [];
  s.phase = "build";
  return true;
}
export function tick(s, fx = () => {}) {
  if (s.phase !== "fight") return;
  s.time += dt;
  const t = s.time,
    routes = maps[s.map].routes;
  if (s.queue.length && t >= s.spawn && s.enemies.length < 84) {
    spawn(s, s.queue.shift(), s.sent++ % routes.length);
    s.spawn = t + Math.max(0.31, 1.04 - 0.095 * s.d - 0.016 * s.wave);
  }
  for (let e of s.enemies) {
    if (e.burn > t) hit(e, e.fire * dt);
    else e.fire = 0;
    if (e.poison > t) hit(e, e.venom * dt);
    else e.venom = 0;
  }
  for (let u of s.slots) if (u) fire(s, u, fx);
  hero(s, fx);
  let alive = [],
    initial = s.enemies.length;
  for (let e of [...s.enemies]) {
    let b = foes[e.k];
    if (e.hp <= 0) {
      s.kills++;
      s.gold += (e.k >= 8 ? 48 : e.small ? 1 : 4) + s.p[7];
      if (e.k >= 8) s.bosses++;
      if (e.k === 6)
        for (let i = 0; i < 2; i++)
          spawn(s, 0, e.path, Math.max(0, e.pos - i * 23), true);
      fx("poof", e, e, "#fff7b3", 26);
      continue;
    }
    special(s, e, fx);
    // Repeated control cannot permanently lock a unit in place.
    let resolve = t - e.born > 12 && (t - e.born) % 5 < 1.5;
    if (resolve || Math.max(e.stop, e.frozen) <= t) {
      let speed =
        b.v *
        (e.slow > t && !resolve ? 0.6 : 1) *
        (e.k === 10 && e.hp < e.max / 2 ? 1.42 : 1) *
        (1 + Math.min(s.wave - 1, 40) * 0.011);
      e.pos += dt * speed;
      locate(e, routes[e.path]);
    }
    if (e.left <= 0) {
      s.hp = Math.max(
        0,
        s.hp - Math.ceil(b.hit * (s.shield > t ? (s.hero === 3 ? 0 : 0.2) : 1)),
      );
      fx("leak", e, e, "#ff563e", 55);
    } else alive.push(e);
  }
  s.enemies = alive.concat(s.enemies.slice(initial));
  if (!s.hp) {
    s.phase = "loss";
    return;
  }
  if (!s.enemies.length && !s.queue.length) {
    s.earned = [90, 75, 68, 62][s.d] + 27 * s.p[21];
    s.gold += s.earned;
    s.hp = Math.min(s.max, s.hp + 2 * s.p[11]);
    if (!s.endless && s.wave === 15) s.phase = "win";
    else if (!(s.wave % 2)) offer(s);
    else s.phase = "build";
  }
}
