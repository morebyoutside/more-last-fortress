import { baseFields, challenges, relics, encounter, events } from "./modes.js";
import { perks, towers, foes, heroes } from "./data.js";
import { maps } from "./maps.js";
const key = "more-last-fortress:save";
export const fresh = () => ({
  version: 2,
  journey: null,
  dark: 0,
  victories: 0,
  vault: [],
  gear: [],
  records: maps.map(() => ({
    stars: 0,
    scores: [0, 0, 0, 0],
    best: 0,
    score: 0,
    dark: 0,
  })),
  trials: challenges.map(() => 0),
  merit: 0,
  tech: [0, 0, 0, 0, 0, 0],
  xp: heroes.map(() => 0),
  music: 0.43,
  sfx: 0.6,
  mute: false,
  help: true,
  run: null,
  history: [],
  clear: 0,
  difficulty: 1,
  total: 0,
  best: 0,
  score: 0,
  medals: [],
});
export const unlocked = (p, i) =>
  [
    true,
    p.total >= 3,
    p.total >= 8,
    p.clear > 0,
    p.clear >= 3,
    p.clear >= 4,
    p.clear >= 5,
    p.clear >= 6,
  ][i];
function record(p, r) {
  let row = p.records[r.map];
  if (r.endless) {
    row.best = Math.max(row.best, r.waves);
    row.score = Math.max(row.score, r.points);
  } else if (r.won && r.mode === "dark")
    row.dark = Math.max(row.dark, r.points);
  else if (r.won && (!r.mode || r.mode === "campaign")) {
    row.scores[r.d] = Math.max(row.scores[r.d], r.points);
    row.stars = Math.max(row.stars, r.stars || 1);
  }
}
export const badges = [
  "初战告捷",
  "元素大师",
  "屠龙者",
  "完美防线",
  "大陆重光",
  "无尽守望",
  "永夜破晓",
  "侵袭先锋",
  "逐暗之王",
  "远征归来",
  "十二试炼",
];
export function settle(p) {
  const s = p.run;
  if (!s || !["win", "loss"].includes(s.phase)) return;
  const won = s.phase === "win",
    waves = s.wave - (won ? 0 : 1);
  const points =
    (s.mode === "trial" ? (s.challenge + 1) * 50 : 0) +
    waves * 100 +
    s.kills * 5 +
    s.hp * 3 +
    s.bosses * 200;
  let merit = Math.min(
    150,
    Math.ceil(waves * (1 + s.d * 0.3) + s.bosses * 2 + (won ? 10 : 0)),
  );
  let prev = p.records[s.map].score;
  let reward = -1,
    first = false;
  if (s.endless) merit += Math.min(60, Math.floor(waves / 10) * 5);
  if (won) {
    if (s.mode === "trial") {
      first = !p.trials[s.challenge];
      if (first) merit += challenges[s.challenge].reward;
      p.trials[s.challenge] = Math.max(points, p.trials[s.challenge]);
    } else if (s.mode === "dark") {
      first = s.map >= p.dark;
      p.dark = Math.max(p.dark, s.map + 1);
      if (first) merit += 35;
    } else if (s.mode === "campaign") {
      first = s.map >= p.clear;
      if (first) merit += s.map >= 3 ? 15 : 0;
    }
    if (first)
      reward =
        s.mode === "campaign"
          ? [0, 2, 5, 9, 12, 19, 15, 18][s.map]
          : s.mode === "dark"
            ? [1, 3, 4, 7, 10, 11, 17, 23][s.map]
            : [6, 8, 13, 14, 16, 20, 21, 22, 7, 12, 15, 23][s.challenge];
  }
  if (s.mode === "trip" && p.journey) {
    const j = p.journey;
    j.score += points;
    if (won && ++j.stage < 3) encounter(j);
    else {
      if (won) {
        p.victories++;
        merit += 25;
        reward = j.relics.at(-1) ?? 6;
      }
      p.journey = null;
    }
  }
  if (reward >= 0 && !p.vault.includes(reward)) p.vault.push(reward);
  p.merit += merit;
  p.xp[s.hero] += waves;
  p.total += waves;
  if (won && s.mode === "campaign") {
    p.clear = Math.max(p.clear, s.map + 1);
    p.difficulty = Math.max(p.difficulty, Math.min(3, s.d + 1));
  }
  if (s.endless) {
    p.best = Math.max(p.best, waves);
    p.score = Math.max(p.score, points);
  }
  let medals = badges.filter(
    (name, i) =>
      [
        waves > 0,
        s.combos >= 15,
        s.bosses >= 2,
        won && s.hp === s.max,
        p.clear >= 3,
        p.best >= 20,
        p.clear >= 8,
        p.dark > 0,
        p.dark >= 8,
        p.victories > 0,
        p.trials.every(Boolean),
      ][i] && !p.medals.includes(name),
  );
  p.medals.push(...medals);
  let result = {
    reward,
    prev,
    mode: s.mode,
    challenge: s.challenge,
    first,
    stars: won ? (s.hp === s.max ? 3 : s.hp >= s.max * 0.6 ? 2 : 1) : 0,
    waves,
    points,
    merit,
    won,
    map: s.map,
    d: s.d,
    hero: s.hero,
    endless: s.endless,
    kills: s.kills,
    medals,
  };
  record(p, result);
  p.history = [result, ...p.history].slice(0, 30);
  p.run = null;
  return result;
}
function sum(data) {
  let n = 2166136261;
  for (let i = 0; i < data.length; i++)
    n = Math.imul(n ^ data.charCodeAt(i), 16777619);
  return n >>> 0;
}
export function encode(p) {
  const data = JSON.stringify(p);
  return JSON.stringify({ data, sum: sum(data) });
}
export function decode(raw) {
  if (!raw || raw.length > 2e6) throw Error("文件无效");
  let { data, sum: hash } = JSON.parse(raw);
  if (typeof data !== "string" || sum(data) !== hash) throw Error("校验失败");
  let p = JSON.parse(data);
  const check = (x) => {
    if (!x) throw Error("版本或内容不兼容");
  };
  const int = (n, max = 1e10) => Number.isSafeInteger(n) && n >= 0 && n <= max;
  const nums = (o, keys) => keys.split(" ").every((k) => Number.isFinite(o[k]));
  const list = (a, len, max) =>
    Array.isArray(a) && a.length === len && a.every((n) => int(n, max));
  if (p.version === 1) {
    check(
      list(p.xp, 4) &&
        int(p.clear, 3) &&
        Array.isArray(p.history) &&
        p.history.length <= 30,
    );
    const old = p;
    p = { ...old, ...fresh() };
    for (const k of [
      "merit",
      "tech",
      "music",
      "sfx",
      "mute",
      "help",
      "history",
      "clear",
      "difficulty",
      "total",
      "best",
      "score",
      "medals",
      "run",
    ])
      p[k] = old[k];
    p.xp.splice(0, 4, ...old.xp);
    for (let i = 0; i < p.clear; i++) {
      p.records[i].stars = 1;
      p.vault.push([0, 2, 5][i]);
    }
    for (const r of p.history) {
      check(int(r.map, 2) && int(r.hero, 3) && int(r.d, 3));
      record(p, r);
    }
    if (p.run) {
      check(int(p.run.map, 2) && int(p.run.hero, 3));
      p.run = {
        ...p.run,
        ...baseFields(p.run.endless ? "endless" : "campaign"),
        access: p.clear,
      };
    }
  }
  const unique = (a, n, max) =>
    Array.isArray(a) &&
    a.length <= n &&
    new Set(a).size === a.length &&
    a.every((i) => int(i, max));
  check(
    p.version === 2 &&
      int(p.dark, maps.length) &&
      int(p.victories) &&
      list(p.trials, challenges.length) &&
      unique(p.vault, relics.length, relics.length - 1) &&
      unique(p.gear, 3, relics.length - 1) &&
      p.gear.every((k) => p.vault.includes(k)) &&
      Array.isArray(p.records) &&
      p.records.length === maps.length &&
      p.records.every(
        (r) =>
          int(r.stars, 3) &&
          list(r.scores, 4) &&
          int(r.best) &&
          int(r.score) &&
          int(r.dark),
      ),
  );
  check(
    list(p.tech, 6, 3) &&
      list(p.xp, heroes.length) &&
      int(p.clear, maps.length) &&
      int(p.difficulty, 3) &&
      int(p.merit) &&
      int(p.total) &&
      int(p.best) &&
      int(p.score),
  );
  check(
    nums(p, "music sfx") &&
      [p.sfx, p.music].every((n) => n >= 0 && n <= 1) &&
      typeof p.mute === "boolean" &&
      typeof p.help === "boolean",
  );
  check(
    Array.isArray(p.medals) &&
      p.medals.every((v) => typeof v === "string" && /^[一-龥]+$/.test(v)) &&
      Array.isArray(p.history) &&
      p.history.length <= 30 &&
      p.history.every(
        (r) =>
          int(r.map, maps.length - 1) &&
          int(r.hero, heroes.length - 1) &&
          int(r.d, 3) &&
          int(r.points) &&
          int(r.waves),
      ),
  );
  let s = p.run;
  const j = p.journey;
  if (j !== null) {
    check(
      int(j.stage, 2) &&
        unique(j.maps, 3, maps.length - 1) &&
        j.maps.length === 3 &&
        int(j.hero, heroes.length - 1) &&
        int(j.d, 3) &&
        int(j.seed, 4294967295) &&
        int(j.score) &&
        unique(j.relics, j.stage, relics.length - 1) &&
        int(j.risk + 1, events.length) &&
        [-65, 0, 55, 125, 140].includes(j.reserve),
    );
    if (j.offer)
      check(
        !s &&
          j.stage > 0 &&
          int(j.offer.event, events.length - 1) &&
          unique(
            [j.offer.safe, j.offer.special, ...j.relics],
            4,
            relics.length - 1,
          ),
      );
    else
      check(
        s?.mode === "trip" &&
          s.map === j.maps[j.stage] &&
          s.hero === j.hero &&
          s.d === j.d,
      );
  }
  if (s !== null) {
    check(
      ["campaign", "endless", "trial", "trip", "dark"].includes(s.mode) &&
        s.endless === (s.mode === "endless") &&
        (s.mode !== "trip" || j) &&
        (s.mode === "trial"
          ? int(s.challenge, challenges.length - 1) &&
            s.map === challenges[s.challenge].map
          : s.challenge === -1) &&
        int(s.seed, 4294967295) &&
        int(s.access, maps.length) &&
        unique(s.relics, 3, relics.length - 1) &&
        int(s.risk + 1, events.length) &&
        nums(
          s,
          "beacon beaconMax device vision barrier started weather omen blessing",
        ) &&
        s.beacon >= 0 &&
        s.beacon <= s.beaconMax &&
        int(s.rank, 5) &&
        int(s.blessing, 5) &&
        int(s.weather, 4) &&
        int(s.omen, 4) &&
        (!s.bot || nums(s.bot, "x y until ready")) &&
        (s.leg === undefined || int(s.leg, 2)) &&
        int(s.gold, 100000000) &&
        s.p.every(
          (n, i) => [24, 25, 27].includes(i) || n <= (i === 26 ? 10 : 1),
        ) &&
        (s.phase === "build" || s.wave > 0) &&
        (s.endless ||
          s.wave <=
            (challenges[s.challenge]?.waves ??
              (s.mode === "trip" ? 5 : maps[s.map].waves))),
    );

    check(
      int(s.map, maps.length - 1) &&
        int(s.hero, heroes.length - 1) &&
        int(s.d, 3) &&
        list(s.tech, 6, 3) &&
        list(s.p, perks.length) &&
        int(s.wave) &&
        int(s.gold) &&
        s.hp > 0 &&
        s.hp <= s.max &&
        nums(s, "time hp max kills shield rank combos bosses earned") &&
        nums(s.unit, "x y ready") &&
        nums(s.cd, "0 1"),
    );
    check(
      ["build", "fight", "pick"].includes(s.phase) &&
        list(s.choices, s.phase === "pick" ? 3 : 0, perks.length - 1) &&
        Array.isArray(s.queue) &&
        s.queue.length <= 66 &&
        s.queue.every((k) => int(k, foes.length - 1)),
    );
    if (s.phase === "fight") check(nums(s, "spawn sent"));
    check(
      Array.isArray(s.slots) &&
        s.slots.length === maps[s.map].pads.length &&
        s.slots.every(
          (t, index) =>
            t === null ||
            (int(t.k, towers.length - 1) &&
              int(t.lv, 4) &&
              t.lv > 0 &&
              int(t.aim, 2) &&
              int(t.evo, 2) &&
              int(t.paid, Math.ceil(towers[t.k].cost * 5)) &&
              t.paid > 0 &&
              t.x === maps[s.map].pads[index][0] &&
              t.y === maps[s.map].pads[index][1] &&
              (t.lv === 4 ? t.evo > 0 : !t.evo) &&
              nums(t, "x y ready jam")),
        ),
    );
    check(
      Array.isArray(s.enemies) &&
        s.enemies.length <= 90 &&
        s.enemies.every(
          (e) =>
            int(e.k, foes.length - 1) &&
            (e.stage === undefined || int(e.stage, 3)) &&
            e.max > 0 &&
            int(e.path, maps[s.map].routes.length - 1) &&
            nums(
              e,
              "x y hp max pos left born cast ward ice slow frozen stop poison burn fire venom shock blast shatter",
            ),
        ),
    );
  }
  return p;
}
// The legacy snapshot is immutable until the owner confirms a full erase.
const legacy = key + ":V1.0.2",
  backup = key + ":backup",
  previous = key + ":previous";
let blocked = false;
export function save(p) {
  if (blocked) throw Error("原存档已保护，请先导出或导入有效存档");
  const raw = encode(p);
  decode(raw);
  const old = localStorage.getItem(key);
  if (old !== raw) {
    if (old)
      try {
        decode(old);
        localStorage.setItem(previous, old);
      } catch {}
    localStorage.setItem(key, raw);
  }
  if (localStorage.getItem(backup) !== raw) localStorage.setItem(backup, raw);
}
export function load(warn = () => {}) {
  blocked = false;
  let invalid = false;
  for (const k of [key, backup, previous, legacy]) {
    try {
      const raw = localStorage.getItem(k);
      if (!raw) continue;
      const p = decode(raw);
      if (
        invalid &&
        localStorage.getItem(key) &&
        !localStorage.getItem(key + ":damaged")
      )
        localStorage.setItem(key + ":damaged", localStorage.getItem(key));
      if (
        JSON.parse(JSON.parse(raw).data).version === 1 &&
        !localStorage.getItem(legacy)
      )
        localStorage.setItem(legacy, raw);
      if (invalid) warn("已读取备用存档，请导出备份");
      return p;
    } catch {
      invalid = true;
    }
  }
  blocked = invalid;
  if (blocked) warn("未覆盖损坏存档，请在设置导出原件或导入备份");
  return fresh();
}
export function original() {
  try {
    return (
      localStorage.getItem(legacy) || (blocked && localStorage.getItem(key))
    );
  } catch {
    return null;
  }
}
export function replace(p, erase = false) {
  decode(encode(p));
  if (erase)
    for (let k of [key, backup, previous, legacy, key + ":damaged"])
      localStorage.removeItem(k);
  else if (blocked && localStorage.getItem(key))
    localStorage.setItem(key + ":damaged", localStorage.getItem(key));
  blocked = false;
  save(p);
}
