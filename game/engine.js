import {
  forecast,
  storm,
  blind,
  hidden,
  roster,
  pathFor,
  limit,
} from "./waves.js";
export { roster, limit } from "./waves.js";
import { baseFields, roll, has } from "./modes.js";
import { maps, locate, routesFor } from "./maps.js";
import { heroes, foes, towers, perks, boss, flying } from "./data.js";
export const dt = 1 / 30;
export const near = (a, b, r) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2 <= r * r;
export function create(
  map = 0,
  hero = 0,
  d = 1,
  endless = false,
  tech = [0, 0, 0, 0, 0, 0],
  xp = 0,
  options = {},
) {
  let max = [38, 28, 24, 20][d] + tech[0] * 3;
  const s = {
    ...baseFields(endless ? "endless" : "campaign"),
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
  Object.assign(s, options);
  if (s.challenge >= 0) s.mode = "trial";
  if (map >= 3) s.gold += 45;
  if (has(s, 2)) s.gold += 45;
  if (s.challenge === 1) s.gold = 650;
  if (s.challenge === 10) s.gold += 260;
  if (s.mode === "trip") s.gold += 100 + (options.reserve || 0);
  if (s.challenge === 9) s.max = 3;
  else
    s.max +=
      (has(s, 3) ? 4 : 0) + (has(s, 19) ? 5 : 0) - (s.risk === 3 ? 5 : 0);
  s.hp = s.max;
  if (map === 5 || s.challenge === 7)
    s.beacon = s.beaconMax =
      (s.challenge === 7 ? 12 : 20) + (has(s, 19) ? 8 : 0);
  return s;
}
export function cost(s, k, lv = 0) {
  return Math.round(
    towers[k].cost *
      (lv
        ? [0, 0.86, 1.25, 1.75][lv]
        : 1 -
          0.2 * s.p[10] -
          (s.hero === 5 ? 0.08 : 0) -
          (has(s, 16) ? 0.1 : 0)),
  );
}
export function allowed(s, k) {
  return (
    !!towers[k] &&
    (s.challenge !== 0 || k === 0) &&
    towers[k].unlock <= Math.max(s.map, s.access)
  );
}
export function buy(s, i, k, evo = 0) {
  if (
    !["build", "fight"].includes(s.phase) ||
    !allowed(s, k) ||
    !Number.isInteger(i) ||
    !(i in s.slots)
  )
    return false;
  let t = s.slots[i],
    lv = t?.lv || 0;
  if (
    (t && k !== t.k) ||
    lv >= 4 ||
    (lv === 3 ? ![1, 2].includes(evo) : evo !== 0)
  )
    return false;
  if (
    !t &&
    s.slots.filter(Boolean).length >=
      (s.challenge === 5 ? 2 : s.mode === "dark" ? 9 : Infinity)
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
    (1 +
      0.12 * s.p[9] +
      (has(s, 4) ? 0.07 : 0) +
      (maps[s.map].floating?.some((i) => maps[s.map].pads[i][0] === t.x)
        ? 0.22
        : 0)) *
    (blind(s) && t.k !== 9 ? 0.8 : 1)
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
  if (k === 3 && s.weather === 3 && storm(s)) haste += 0.35;
  if (has(s, 6)) haste += 0.1;
  let ward = 0;
  for (const u of s.slots)
    if (u?.k === 11 && u !== t && near(t, u, range(s, u)))
      ward = Math.max(ward, u.evo === 1 ? 0.32 : 0.15);
  haste += ward;
  let diversity =
    s.challenge === 0
      ? 1
      : Math.max(
          0.28,
          1 -
            0.24 *
              Math.max(
                0,
                s.slots.filter((u) => u?.k === k).length +
                  (t.preview ? 1 : 0) -
                  2,
              ),
        );
  let dmg =
    diversity *
    (s.challenge === 4 ? 0.5 : 1) *
    (1 + (has(s, 0) ? 0.08 : 0) + s.blessing * 0.04) *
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
export function start(s) {
  if (s.phase !== "build" || s.wave >= limit(s)) return false;
  s.queue = roster(s);
  Object.assign(s, forecast(s));
  s.started = s.time;
  if (has(s, 18)) s.barrier = s.time + 5;
  s.spawn = 0;
  s.sent = 0;
  s.phase = "fight";
  s.wave++;
  return true;
}
export function spawn(s, k, path, pos = 0, small = false) {
  if (s.enemies.length >= 90) return;
  let b = foes[k],
    w = Math.min(s.wave, 15);
  let max = Math.round(
    b.hp *
      (49 + 10 * w + 1.52 * w * w) *
      [0.71, 1, 1.12, 1.21][s.d] *
      (1 + 0.06 * Math.min(4, s.map)) *
      (s.mode === "trip"
        ? 1.55 + 0.3 * (s.leg || 0)
        : s.mode === "trial"
          ? [4, 6, 7].includes(s.challenge)
            ? 1.2
            : s.challenge === 10
              ? 1.5
              : 1.65
          : 1) *
      (small ? 0.44 : 1) *
      (1 + Math.min(80, Math.max(0, s.wave - 15) * 0.32)),
  );
  let elite =
    !small &&
    !boss(k) &&
    (((s.challenge === 8 || s.challenge === 11 || s.risk === 2) &&
      s.sent % 2 === 0) ||
      (s.omen === 1 && s.sent % 4 === 0) ||
      (s.mode === "dark" && s.sent % 3 === 1));
  if (elite) max *= 2;
  if (k === 14 && !small) pos = Math.max(pos, routesFor(s)[path].length * 0.42);
  let e = {
    k,
    elite,
    stage: 1,
    dive: k === 14 ? s.time + 2 : 0,
    reveal: 0,
    haste: 0,
    portal: (k === 17 || (s.weather === 4 && s.sent % 3 === 2)) && !boss(k),

    path,
    pos,
    max,
    hp: max,
    small,
    born: s.time,
    cast: s.time + 3,
    ward: [4, 15, 19, 23].includes(k)
      ? max * (k === 4 ? 0.6 : 0.22)
      : s.omen === 4
        ? max * 0.22
        : 0,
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
  locate(e, routesFor(s)[path]);
  s.enemies.push(e);
  return e;
}
function hit(e, n) {
  if (e.hp <= 0 || e.buried) return;
  let a = Math.min(e.ward, n);
  e.ward -= a;
  e.hp -= n - a;
}
function area(s, c, r, fn) {
  for (let e of s.enemies) if (e.hp > 0 && near(e, c, r)) fn(e);
}
function freeze(s, e, d) {
  e.frozen = Math.max(
    e.frozen,
    s.time + d * (has(s, 9) ? 1.25 : 1) * (boss(e.k) ? 0.35 : 1),
  );
  e.slow = Math.max(e.slow, e.frozen + 0.5);
}
export function cast(s, i, c, fx = () => {}) {
  if (s.phase !== "fight" || ![0, 1].includes(i) || s.cd[i] > s.time)
    return false;
  let h = s.hero,
    t = s.time;
  s.cd[i] =
    t +
    (i ? 26 : heroes[h].time - (h === 4 && s.rank >= 4 ? 2 : 0)) *
      (1 - 0.05 * s.tech[5] - 0.15 * s.p[6] - (has(s, 7) ? 0.1 : 0)) *
      (s.challenge === 5 ? 0.5 : 1);
  if (!i && h >= 4) {
    const scale = 1 + 0.05 * s.rank;
    if (h === 4) {
      const target = s.enemies
        .filter((e) => e.hp > 0 && !e.buried && near(e, c, 150))
        .sort((a, b) => b.max - a.max)[0];
      if (target) {
        target.ward = 0;
        hit(target, (780 + (s.rank >= 2 ? 120 : 0)) * scale);
      }
      fx("追魂", s.unit, target || c, "#ee87ff", 72);
    }
    if (h === 5) {
      s.bot = {
        x: c.x,
        y: c.y,
        until: t + 10 + (s.rank >= 2 ? 2 : 0),
        ready: t,
      };
      const repair = s.rank >= 4 ? 5 : 3;
      s.hp = Math.min(s.max, s.hp + repair);
      s.beacon = Math.min(s.beaconMax, s.beacon + repair);
      fx("工坊", s.unit, c, "#ffd369", 150);
    }
    if (h === 6) {
      const size = s.rank >= 2 ? 178 : 154;
      area(s, c, size, (e) => {
        hit(e, 320 * scale);
        e.fire = Math.max(e.fire, 44 * scale);
        e.burn = t + (s.rank >= 4 ? 7 : 5);
      });
      fx("rain", s.unit, c, "#ff7f42", size);
    }
    if (h === 7) {
      const size = s.rank >= 4 ? 194 : 158;
      for (const e of s.enemies) {
        e.slow = Math.max(e.slow, t + (s.rank >= 2 ? 9 : 7));
        if (near(e, c, size)) freeze(s, e, 4 * scale);
      }
      fx("时停", s.unit, c, "#8aeaff", size);
    }
    return true;
  }
  if (!i && (h === 0 || h === 3)) {
    s.shield = t + (h ? 6 : 9);
    if (h) s.hp = Math.min(s.max, s.hp + 6);
    fx("shield", s.unit, { x: 900, y: 270 }, "#ffe780", 100);
  } else {
    let n = i
      ? 300 * (1 + 0.6 * s.p[18] + (has(s, 17) ? 0.4 : 0))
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
    (e) =>
      e.hp > 0 &&
      !e.buried &&
      !hidden(s, e) &&
      near(e, t, r) &&
      !(flying(e) && (k === 4 || k === 7)),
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
    const damage =
      n *
      (1 + 0.4 * p[8] + 0.1 * s.tech[3] + (has(s, 12) ? 0.35 : 0)) *
      (s.challenge === 4 ? 4 : 1);
    if (radius) area(s, e, radius, (x) => hit(x, damage));
    else hit(e, damage);
    fx(label, t, e, "#fffcb7", radius || 48);
    return true;
  };
  function attack(x, mul = 1) {
    let phys = [0, 4, 7, 10].includes(k);
    let armor =
      phys &&
      (foes[x.k].armored || (x.k === 20 && x.stage >= 2)) &&
      !(k === 4 && x.frozen > now)
        ? 0.42
        : 1;
    if (!phys && x.k === 13) armor *= 0.5;
    if (k === 8 && (x.ward || foes[x.k].armored || x.k === 20)) armor *= 2;
    if (k === 3 || k === 8) x.ward = 0;
    if (has(s, 14) && roll(s) < 0.16) {
      mul *= 2;
      fx("暴击", t, x, "#ffce58");
    }
    if (has(s, 22) && x.burn > now) mul *= 1.35;
    hit(
      x,
      dmg *
        mul *
        armor *
        (x.poison > now ? 1.18 : 1) *
        (boss(x.k) ? 1 + 0.3 * p[19] + (has(s, 15) ? 0.25 : 0) : 1) *
        (flying(x)
          ? (k === 0 ? 2 : 1) * (1 + 0.55 * p[23] + (has(s, 10) ? 0.3 : 0))
          : 1),
    );
  }
  let radius = 0;
  if (k === 8) {
    if (t.evo === 2) {
      area(s, e, 88, (x) => attack(x, x === e ? 1 : 0.55));
      radius = 88;
    } else
      for (const x of targets.slice(0, t.evo === 1 ? 3 : 1)) {
        attack(x, x === e ? 1 : 0.6);
        fx(k, t, x, color, 26);
      }
    if (!radius) return;
  } else if (k === 9) {
    radius = t.evo === 2 ? 105 : 65;
    if (t.evo === 1) s.vision = now + 2;
    area(s, e, radius, (x) => {
      x.reveal = now + 3;
      x.slow = Math.max(x.slow, now + 2);
      attack(x);
    });
  } else if (k === 10) {
    t.guard = { x: e.x, y: e.y, until: now + 0.65 };
    for (let x of targets.slice(0, t.evo === 1 ? 4 : 2)) {
      attack(x, 0.86);
      if (!flying(x))
        x.stop = Math.max(
          x.stop,
          now + (t.evo === 2 ? 0.8 : 0.3) * (boss(x.k) ? 0.3 : 1),
        );
      fx(k, t, x, color, 18);
    }
    return;
  } else if (k === 11) {
    attack(e);
    radius = 45;
  }
  if (k >= 8) {
    fx(k, t, e, color, radius);
    return;
  }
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
      if (k === 4 && flying(x)) return;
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
        (x) =>
          x.hp > 0 &&
          !x.buried &&
          !hidden(s, x) &&
          !used.includes(x) &&
          near(from, x, 115),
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
      e.stop = Math.max(e.stop, now + (boss(e.k) ? 0.13 : 0.42));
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
      !x.buried &&
      !hidden(s, x) &&
      near(x, u, b.range) &&
      (!e || x.left < e.left) &&
      (h || !flying(x))
    )
      e = x;
  if (!e) return;
  u.ready = s.time + b.cd / (1 + 0.45 * s.p[22]);
  let n = b.dmg * (1 + s.tech[4] * 0.1 + 0.05 * s.rank + 0.6 * s.p[17]);
  n *=
    (s.challenge === 5 ? 4 : 1) *
    (s.risk === 2 ? 1.5 : 1) *
    (has(s, 13) ? 1.35 : 1);
  if (h === 4 && (boss(e.k) || e.elite)) n *= 2.5;
  if (h === 6 && flying(e)) n *= 2;
  if (h === 7) e.slow = Math.max(e.slow, s.time + 1.3);
  if (!h) e.stop = Math.max(e.stop, s.time + 0.27);
  if (h === 2) area(s, e, 67, (x) => hit(x, n));
  else hit(e, n);
  fx(
    [7, 0, 1, 6, 8, 10, 1, 9][h],
    u,
    e,
    [
      "#edfaff",
      "#bffa6d",
      "#d67cff",
      "#ffea7a",
      "#ee89ff",
      "#ffaf52",
      "#ff7733",
      "#84efff",
    ][h],
    h === 2 ? 67 : 0,
  );
}
function lostSpell(s, e, fx) {
  const t = s.time,
    k = e.k;
  if (k === 18 && e.cast <= t && e.frozen <= t) {
    e.cast = t + 5;
    area(s, e, 160, (x) => (x.haste = t + 2.5));
    fx("鼓舞", e, e, "#ff997b", 110);
  }
  if (!boss(k)) return;
  const summon = (id, i = 0, path = e.path) => {
    const r = routesFor(s)[path];
    const u = spawn(
      s,
      id,
      path,
      Math.max(0, Math.min(e.pos - 65 - i * 44, r.length * 0.6)),
      true,
    );
    if (u) fx("援军", u, u, "#ffa7cf", 28);
    return u;
  };
  if (k === 23 && !e.court) {
    e.court = true;
    summon(18);
    summon(15, 1);
    fx("王盾", e, e, "#ff8282", 110);
  }
  const phase = e.hp / e.max <= 0.33 ? 3 : e.hp / e.max <= 0.67 ? 2 : 1;
  if (phase > e.stage) {
    e.stage++;
    if (k === 19) {
      let n = Math.min(s.fallen || 0, 3);
      s.fallen = 0;
      for (let i = 0; i < n; i++) {
        let u = summon(12, i);
        if (u) u.returned = true;
      }
      e.ward = e.max * 0.08;
    }
    if (k === 20) {
      e.ward = e.max * 0.06;
      summon(14);
      summon(13, 1);
    }
    if (k === 21) {
      summon(15);
      summon(16, 1);
    }
    if (k === 22 && e.stage === 2) e.stop = t + 1.1;
    if (k === 23 && e.stage === 2) {
      for (let path = 0; path < maps[s.map].routes.length; path++) {
        let u = summon([17, 18, 13][path], 0, path);
        if (u) {
          u.portal = true;
          u.jump = t + 2;
          u.stop = t + 1;
        }
      }
    }
    fx(
      e.stage === 3
        ? "狂暴"
        : k === 22
          ? "降落"
          : k === 23
            ? "裂隙合击"
            : "变阵",
      e,
      e,
      "#ffcc6b",
      120,
    );
  }
  if (e.cast > t || e.frozen > t) return;
  e.cast = t + 6.5 - s.d * 0.55;
  if (k === 19) {
    summon(12);
    summon(12, 1);
    e.ward = e.max * 0.06;
  }
  if (k === 20) {
    e.dive = t + 1.5;
    e.buried = true;
  }
  if (k === 21) {
    if (s.beacon > 0 && s.barrier <= t) s.beacon = Math.max(1, s.beacon - 2);
    summon(15);
  }
  if (k === 21 || k === 22 || k === 23) {
    for (let u of s.slots
      .filter((x) => x && near(e, x, 240))
      .slice(0, 2 + s.d)) {
      u.jam = t + (k === 23 && e.stage === 3 ? 3.4 : 2);
      fx(2, e, u, "#a69bff");
    }
  }
  if (k === 23) summon(e.stage === 1 ? 13 : e.stage === 2 ? 17 : 16);
  if (s.mode === "dark") e.ward = Math.max(e.ward, e.max * 0.08);
  fx(foes[k].warning, e, e, "#ffae67", 110);
}

function special(s, e, fx) {
  if (e.k > 10) return lostSpell(s, e, fx);
  let k = e.k,
    t = s.time,
    d = s.d;
  if (![5, 7, 8, 9, 10].includes(k) || t < e.cast || e.frozen > t) return;
  if (boss(k) && s.mode === "dark") e.ward = Math.max(e.ward, e.max * 0.06);
  e.cast = t + (boss(k) ? 5 : 4) - d * 0.52;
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
export function offer(s, random = () => roll(s)) {
  let have = (k) => s.slots.some((t) => t?.k === k);
  let list = perks
    .slice(0, 24)
    .filter(
      ({ id, need }) =>
        !s.p[id] &&
        !(s.challenge === 1 && [7, 20, 21].includes(id)) &&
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
    if (s.max >= 150) s.gold += 80;
    s.max += Math.min(n, Math.max(0, 150 - s.max));
    s.hp = Math.min(s.max, s.hp + n);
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
    routes = routesFor(s);
  if (s.queue.length && t >= s.spawn && s.enemies.length < 84) {
    const k = s.queue.shift();
    spawn(s, k, pathFor(s, k, s.sent++));
    s.spawn = t + Math.max(0.31, 1.04 - 0.095 * s.d - 0.016 * s.wave);
  }
  for (let e of s.enemies) {
    e.buried = e.dive > t;
    if (e.k === 11 || e.k === 12) {
      if (
        (near(s.unit, e, 118 + (has(s, 5) ? 60 : 0)) && e.k === 11) ||
        s.slots.some(
          (u) => u?.k === 9 && near(e, u, range(s, u) + (has(s, 5) ? 60 : 0)),
        )
      )
        e.reveal = t + 0.6;
    }
    if (e.burn > t) hit(e, e.fire * dt);
    else e.fire = 0;
    if (e.poison > t) hit(e, e.venom * dt);
    else e.venom = 0;
  }
  for (let u of s.slots) if (u) fire(s, u, fx);
  hero(s, fx);
  const bot = s.bot;
  if (bot?.until > t && bot.ready <= t) {
    let x = s.enemies.find((e) => !e.buried && e.hp > 0 && near(bot, e, 150));
    if (x) {
      hit(x, 56 + 4 * s.rank);
      bot.ready = t + 0.3;
      fx(10, bot, x, "#ffd269", 25);
    }
  }
  const fields = s.slots.filter((u) => u?.k === 11);
  let alive = [],
    initial = s.enemies.length;
  for (let e of [...s.enemies]) {
    let b = foes[e.k];
    if (e.hp <= 0) {
      if (e.k === 12 && !e.returned && s.vision <= t && !(e.reveal > t)) {
        e.returned = true;
        e.hp = e.max * 0.5;
        e.stop = t + 0.85;
        alive.push(e);
        fx("复生", e, e, "#aeffed", 42);
        continue;
      }
      if (e.k === 12) s.fallen = Math.min(6, (s.fallen || 0) + 1);
      s.kills++;
      if (s.challenge !== 1)
        s.gold += (boss(e.k) ? 48 : e.small ? 1 : 4) + s.p[7];
      if (boss(e.k)) s.bosses++;
      if (e.k === 6)
        for (let i = 0; i < 2; i++)
          spawn(s, 0, e.path, Math.max(0, e.pos - i * 23), true);
      fx("poof", e, e, "#fff7b3", 26);
      continue;
    }
    if (e.buried) {
      alive.push(e);
      continue;
    }
    if (e.portal && e.pos >= routes[e.path].length * 0.28) {
      if (!e.jump) e.jump = t + 1.35;
      if (e.jump <= t && e.frozen <= t) {
        e.portal = false;
        if (s.weather === 4 && routes.length > 1) {
          let ratio = e.pos / routes[e.path].length;
          e.path = (e.path + 1) % routes.length;
          e.pos = ratio * routes[e.path].length;
        }
        if (e.k === 17) e.pos += 110;
        locate(e, routes[e.path]);
        fx("跃迁", e, e, "#cd88ff", 52);
      }
    }
    special(s, e, fx);
    // Repeated control cannot permanently lock a unit in place.
    let resolve = t - e.born > 12 && (t - e.born) % 5 < 1.5;
    if (resolve || Math.max(e.stop, e.frozen) <= t) {
      let speed =
        b.v *
        (e.slow > t && !resolve ? 0.6 * (has(s, 1) ? 0.88 : 1) : 1) *
        (s.challenge === 2 ? 1.45 : 1) *
        (s.omen === 2 || s.risk === 1 ? 1.12 : 1) *
        (has(s, 21) ? 0.9 : 1) *
        (e.haste > t ? 1.32 : 1) *
        (e.stage === 3 ? 1.34 : 1) *
        (fields.length && !resolve
          ? fields.reduce(
              (a, u) =>
                near(e, u, range(s, u))
                  ? Math.min(a, u.evo === 2 ? 0.68 : 0.85)
                  : a,
              1,
            )
          : 1) *
        (e.k === 10 && e.hp < e.max / 2 ? 1.42 : 1) *
        (1 + Math.min(s.wave - 1, 40) * 0.011);
      e.pos += dt * speed;
      locate(e, routes[e.path]);
    }
    if (e.left <= 0) {
      const harm =
        s.barrier > t
          ? 0
          : Math.ceil(b.hit * (s.shield > t ? (s.hero === 3 ? 0 : 0.2) : 1));
      if (s.beaconMax && e.path === 1) s.beacon = Math.max(0, s.beacon - harm);
      else s.hp = Math.max(0, s.hp - harm);
      fx("leak", e, e, "#ff563e", 55);
    } else alive.push(e);
  }
  s.enemies = alive.concat(s.enemies.slice(initial));
  if (!s.hp && has(s, 23) && !s.revived) {
    s.revived = true;
    s.hp = Math.min(5, s.max);
  }
  if (!s.hp || (s.beaconMax && !s.beacon)) {
    s.phase = "loss";
    return;
  }
  if (!s.enemies.length && !s.queue.length) {
    s.earned =
      s.challenge === 1
        ? 0
        : [90, 75, 68, 62][s.d] +
          27 * s.p[21] +
          (has(s, 8) ? 15 : 0) +
          (s.omen === 3 ? 35 : 0);
    if (s.endless && s.wave % 10 === 0) {
      s.earned += 80;
      s.blessing = Math.min(5, s.blessing + 1);
    }
    s.gold = Math.min(1000000, s.gold + s.earned);
    s.hp = Math.min(s.max, s.hp + 2 * s.p[11] + (has(s, 11) ? 1 : 0));
    if (s.wave === limit(s)) s.phase = "win";
    else if (!(s.wave % 2)) offer(s);
    else s.phase = "build";
  }
}
// Used by the client and by replay tests. Only permanent progress is copied.
export function deploy(p, mode, map, h, d, challenge = -1, seed = 42) {
  let j = mode === "trip" ? p.journey : null;
  if (j) {
    map = j.maps[j.stage];
    h = j.hero;
    d = j.d;
    seed = (j.seed + j.stage) >>> 0;
  }
  return (p.run = create(map, h, d, mode === "endless", p.tech, p.xp[h], {
    mode,
    seed,
    challenge,
    access: p.clear,
    relics: [...(j ? j.relics : p.gear)],
    reserve: j?.reserve ?? 0,
    risk: j?.risk ?? -1,
    leg: j?.stage ?? 0,
  }));
}
