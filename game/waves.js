import { maps } from "./maps.js";
import { boss, bossIds, foes } from "./data.js";
import { challenges, has } from "./modes.js";

export const limit = (s) =>
  s.endless
    ? Infinity
    : s.mode === "trip"
      ? 5
      : (challenges[s.challenge]?.waves ?? maps[s.map].waves);
export const waveNo = (s) => s.wave + (s.phase === "fight" ? 0 : 1);
const cycle = (w) => ((w - 1) % 15) + 1;
const fronts = [
  [11, 12, 7, 5],
  [14, 13, 2, 1],
  [15, 16, 4, 7],
  [16, 17, 3, 13],
  [18, 17, 12, 16],
];
// A-D correspond to each chapter's formation. The opening changes every wave.
const formations = [
  "0A01",
  "BA0A",
  "12AB",
  "C4BA",
  "B0D4",
  "A1CA",
  "5BB2",
  "DA3C",
  "CBAA5",
  "4DD5B",
  "2C3B7",
  "CCAB6",
  "BD7A4",
  "D2BA5C",
  "DCAB74",
];
export function forecast(s, w = waveNo(s)) {
  let weather =
    s.map === 3
      ? 1
      : s.map === 4
        ? 2
        : s.map === 5
          ? 3
          : s.map === 6
            ? 4
            : s.map === 7
              ? [1, 2, 4][Math.floor((cycle(w) - 1) / 5)]
              : 0;
  const key = (Math.imul(s.seed ^ w, 1103515245) >>> 9) % 7;
  if (s.challenge === 6) weather = 1;
  if (s.challenge === 11) weather = 3;
  let omen = 0;
  if (s.endless || s.mode === "dark" || s.mode === "trip") {
    if (key < 3) weather = key + 1;
    else omen = key - 2;
  }
  return { weather, omen };
}
export function briefing(s) {
  const { weather, omen } = s.phase === "fight" ? s : forecast(s);
  const w = waveNo(s);
  return [
    [
      "晴朗",
      "幽雾 · 每 12 秒减距，寒月揭隐",
      "沙暴 · 黄圈破土，留守后排",
      "风雨 · 每 12 秒雷塔加速",
      "星门 · 紫环处换线",
    ][weather],
    s.map === 5 ? (w % 2 ? "退潮 · 北岸主攻" : "涨潮 · 南岸灯塔告急") : "",
    [
      "",
      "精英增援",
      "顺风 · 敌速 +12%",
      "补给 · 波末 +35 金",
      "魔潮 · 敌人带盾",
    ][omen],
    s.mode === "dark" ? "变异 · 限建九塔，首领周期护盾" : "",
    s.endless && w % 10 === 0
      ? "十波祝福 · 塔伤 +4%（上限 20%），额外 80 金"
      : "",
  ]
    .filter(Boolean)
    .join("　");
}
export function roster(s) {
  const w = s.wave + 1,
    d = s.d,
    m = s.map,
    c = s.challenge;
  let n = Math.min(64, 6 + w + Math.floor(w / 3) + Math.min(m, 4) + d);
  const pool = [0, 0, 1, 2, 3, 4, 1, 5, 6, 7].slice(
    0,
    Math.min(10, w + 1 + m + Math.max(0, d - 1)),
  );
  const formation = formations[cycle(w) - 1];
  const theme = fronts[m - 3];
  const omen = forecast(s, w).omen;
  const q = Array.from({ length: c === 10 ? 4 : n }, (_, i) => {
    let id = pool[(i + w * 3 + Math.floor(i / 4) * d) % pool.length];
    if (theme) {
      const token = formation[(i + Math.floor(i / 5)) % formation.length];
      id = theme["ABCD".indexOf(token)] ?? Number(token);
      if (m === 5 && i % 3 === 1) id = w % 2 ? 2 : 15;
      if (m === 6 && i % 3 !== 2) id = i % 2 ? 16 : 3;
      if (m === 7 && w > 5 && i % 6 === 0) id = w <= 10 ? 14 : 17;
    }
    if (s.mode === "dark" && i % 4 === 0)
      id = [18, 13, 16, 17][(w + i / 4) % 4];
    if (s.endless && w > 5 && i % 4 === 2)
      id = [12, 13, 15, 16, 17, 18][(w + i) % 6];
    if (s.mode === "trip" && i % 3 === 2)
      id = [2, 4, 5, 6, 7, 13, 16, 18][(s.seed + w + i) % 8];
    if ((c === 3 || c === 11) && i % 4 !== 0) id = i % 2 ? 16 : 3;
    if (c === 4 && id === 3) id = 2;
    if (c === 6 && i % 3 === 0) id = 11;
    if (c === 0 && [2, 4].includes(id)) id = 0;
    if (c === 8 && i % 3 === 0) id = 18;
    return id;
  });
  if (c === 10) q.push([8, 9, 10, 19, 23][w - 1]);
  else if (w % 5 === 0 || w === limit(s)) {
    let b = s.endless
      ? bossIds[(Math.floor(w / 5) - 1 + m) % bossIds.length]
      : w === limit(s) && m >= 3
        ? maps[m].boss
        : w === 5
          ? 8
          : w === 10
            ? 9
            : 10;
    if (s.mode === "trip") b = bossIds[(s.seed + m) % bossIds.length];
    q.splice(Math.floor(n * 0.42), 0, b);
  }
  if (s.risk === 4 && w === 3) q.push(8);
  if (omen === 1) q.push(18);
  return q;
}
export function pathFor(s, k, i) {
  if (s.map === 5)
    return boss(k) ? 0 : s.wave % 2 ? Number(i % 4 === 3) : Number(i % 4 !== 3);
  return i % maps[s.map].routes.length;
}
export const storm = (s) =>
  s.phase === "fight" &&
  (s.time - s.started) % 12 >= 6 &&
  (s.time - s.started) % 12 < 11;
export const blind = (s) =>
  (((s.weather === 1 || s.weather === 2) && storm(s)) || s.challenge === 6) &&
  !has(s, 20) &&
  s.vision <= s.time;
export const hidden = (s, e) =>
  e.k === 11 && !(e.reveal > s.time) && s.vision <= s.time && !has(s, 20);
export function deviceInfo(s) {
  if (s.map === 5 || s.challenge === 7)
    return ["维修", 35, "恢复设施 6 点耐久"];
  if (s.map === 4) return ["日轮", 25, "全场伤害 180，定身 2 秒"];
  if (s.map === 3 || s.map === 7)
    return ["净化", 0, "揭隐、清除迷雾与阻止复生 8 秒"];
  if (s.tech[5] >= 3) return ["圣佑", 35, "圣殿护盾 4 秒"];
}
export const devicePoint = (s) =>
  s.challenge === 7 ? [849, 365] : maps[s.map].device;
export function useDevice(s, fx = () => {}) {
  const data = deviceInfo(s);
  if (!data || s.phase !== "fight" || s.device > s.time || s.gold < data[1])
    return false;
  const [name, price] = data;
  if (name === "维修" && s.beacon === s.beaconMax) return false;
  s.device = s.time + (s.map === 4 ? 25 : 16);
  s.gold -= price;
  if (name === "维修") s.beacon = Math.min(s.beaconMax, s.beacon + 6);
  if (name === "净化") s.vision = s.time + 8;
  if (name === "圣佑") s.barrier = s.time + 4;
  if (name === "日轮")
    for (const e of s.enemies) {
      e.hp -= 180;
      e.stop = Math.max(e.stop, s.time + 2);
    }
  const [x, y] = devicePoint(s) || [910, 270];
  fx(name, { x, y }, { x, y }, "#ffeb7d", 145);
  return true;
}
