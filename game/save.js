import { perks } from "./data.js";
import { maps } from "./maps.js";
const key = "more-last-fortress:save";
export const fresh = () => ({
  version: 1,
  merit: 0,
  tech: [0, 0, 0, 0, 0, 0],
  xp: [0, 0, 0, 0],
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
  [true, p.total >= 3, p.total >= 8, p.clear > 0][i];
export function settle(p) {
  const s = p.run;
  if (!s || !["win", "loss"].includes(s.phase)) return;
  const won = s.phase === "win",
    waves = s.wave - (won ? 0 : 1);
  const points = waves * 100 + s.kills * 5 + s.hp * 3 + s.bosses * 200;
  const merit = Math.min(
    150,
    Math.ceil(waves * (1 + s.d * 0.3) + s.bosses * 2 + (won ? 10 : 0)),
  );
  p.merit += merit;
  p.xp[s.hero] += waves;
  p.total += waves;
  if (won) {
    p.clear = Math.max(p.clear, s.map + 1);
    p.difficulty = Math.max(p.difficulty, Math.min(3, s.d + 1));
  }
  if (s.endless) {
    p.best = Math.max(p.best, waves);
    p.score = Math.max(p.score, points);
  }
  const badges = [
    "初战告捷",
    "元素大师",
    "屠龙者",
    "完美防线",
    "大陆重光",
    "无尽守望",
  ];
  let medals = badges.filter(
    (name, i) =>
      [
        waves > 0,
        s.combos >= 15,
        s.bosses >= 2,
        won && s.hp === s.max,
        p.clear === 3,
        p.best >= 20,
      ][i] && !p.medals.includes(name),
  );
  p.medals.push(...medals);
  let result = {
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
  check(
    p.version === 1 &&
      list(p.tech, 6, 3) &&
      list(p.xp, 4) &&
      int(p.clear, 3) &&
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
          int(r.map, 2) &&
          int(r.hero, 3) &&
          int(r.d, 3) &&
          int(r.points) &&
          int(r.waves),
      ),
  );
  let s = p.run;
  if (s !== null) {
    check(
      int(s.map, 2) &&
        int(s.hero, 3) &&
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
        s.queue.every((k) => int(k, 10)),
    );
    if (s.phase === "fight") check(nums(s, "spawn sent"));
    check(
      Array.isArray(s.slots) &&
        s.slots.length === maps[s.map].pads.length &&
        s.slots.every(
          (t) =>
            t === null ||
            (int(t.k, 7) &&
              int(t.lv, 4) &&
              t.lv > 0 &&
              int(t.aim, 2) &&
              int(t.evo, 2) &&
              int(t.paid) &&
              nums(t, "x y ready jam")),
        ),
    );
    check(
      Array.isArray(s.enemies) &&
        s.enemies.length <= 90 &&
        s.enemies.every(
          (e) =>
            int(e.k, 10) &&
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
export function save(p) {
  let raw = encode(p);
  localStorage.setItem(key, raw);
  localStorage.setItem(key + ":backup", raw);
}
export function load(warn) {
  for (let k of [key, key + ":backup"]) {
    try {
      let raw = localStorage.getItem(k);
      if (raw) return decode(raw);
    } catch {
      warn("存档读取异常，正在尝试备用副本");
    }
  }
  return fresh();
}
