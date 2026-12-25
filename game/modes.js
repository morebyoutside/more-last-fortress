import { maps } from "./maps.js";
// Persistent numeric IDs are append-only, independent of menu order.
export const challenges = [
  ["弓箭军团", "只准建弓箭塔，同类不衰减", 0, 6],
  ["金币危机", "仅有初始 650 金，击杀与过波不发金", 1, 5],
  ["极速防御", "全体移动速度 +45%", 0, 7],
  ["天空入侵", "敌军主力为飞行单位，备好弓箭", 6, 6],
  ["元素大师", "普通塔伤减半，元素反应伤害四倍", 2, 7],
  ["英雄孤军", "限两座塔，英雄普攻四倍，技能冷却减半", 0, 6],
  ["黑夜守城", "黑雾压缩射程，寒月塔侦察潜行者", 3, 6],
  ["双城危机", "守住双城，南路守卫塔耐久 12", 1, 7],
  ["精英军团", "每两名敌人有一名精英，生命翻倍", 4, 6],
  ["极限生存", "初始仅有 3 点耐久", 0, 8],
  ["首领连战", "五场首领战，开局额外 260 金", 2, 5],
  ["最后的希望", "守住灯塔，应对风暴、飞行与精英", 5, 10],
].map(([name, info, map, waves], id) => ({
  id,
  name,
  info,
  map,
  waves,
  reward: 10 + id * 2,
}));
export const relics = [
  ["赤铁砥石", "塔伤 +8%"],
  ["北风铃", "减速期间再降 12%"],
  ["黄铜钱匣", "开战 +45 金"],
  ["橡木徽记", "耐久 +4"],
  ["长镜", "塔射程 +7%"],
  ["夜巡哨", "侦察半径 +60"],
  ["银隼羽", "塔攻速 +10%"],
  ["星沙漏", "主动冷却 −10%"],
  ["旅人契约", "波末 +15 金"],
  ["霜晶", "冻结延长 25%"],
  ["龙骨弦", "对空塔伤 +30%"],
  ["修补锤", "波末回复 1"],
  ["余烬核", "反应伤害 +35%"],
  ["破晓之刃", "英雄普攻 +35%"],
  ["红玉骰", "塔击 16% 概率双倍暴击"],
  ["回声角", "对首领塔伤 +25%"],
  ["暗金齿轮", "新塔造价 −10%"],
  ["流星眼", "陨星伤害 +40%"],
  ["永夜王冠", "每波前 5 秒无敌"],
  ["潮汐之心", "设施耐久 +8，城防 +5"],
  ["月神灯", "全场揭隐，免疫风沙和雾减距"],
  ["时之钥", "全体敌人移速 −10%"],
  ["古龙血", "攻击灼烧目标 +35%"],
  ["黎明圣杯", "每场首次致命伤保留 5 点耐久"],
].map(([name, info], id) => ({ id, name, info, quality: Math.floor(id / 6) }));
export const quality = ["普通", "稀有", "史诗", "传说"];
export const events = [
  ["神秘商人", "下场少 65 金，换取史诗珍藏"],
  ["废弃宝箱", "拿走遗物，下场敌人疾行 +12%"],
  ["英雄试炼", "下场增援精英，英雄普攻 +50%"],
  ["远古祭坛", "下场耐久上限 −5，换传说遗物"],
  ["精英首领", "下场外加一名首领，起始 +140 金"],
  ["边境粮仓", "带走一件稀有遗物和 55 金"],
];
export function roll(s) {
  s.seed = (Math.imul(s.seed, 1664525) + 1013904223) >>> 0;
  return s.seed / 4294967296;
}
export function draw(list, s) {
  return list.splice(Math.floor(roll(s) * list.length), 1)[0];
}
export function expedition(p, hero, d, seed) {
  const pool = Array.from(
    { length: Math.min(maps.length, Math.max(3, p.clear + 1)) },
    (_, i) => i,
  );
  const j = {
    seed,
    hero,
    d,
    stage: 0,
    score: 0,
    relics: [],
    reserve: 0,
    risk: -1,
    offer: null,
  };
  j.maps = Array.from({ length: 3 }, () => draw(pool, j));
  return j;
}
export function encounter(j) {
  const event = Math.floor(roll(j) * events.length);
  let ids = relics.filter((r) => !j.relics.includes(r.id));
  const special = draw(
    ids.filter((r) => r.quality === [2, 2, 2, 3, 2, 1][event]),
    j,
  ).id;
  const safe = draw(
    ids.filter((r) => r.quality < 2 && r.id !== special),
    j,
  ).id;
  j.offer = { event, safe, special };
}
export function claim(p, choice) {
  const j = p.journey;
  if (!j?.offer || p.run || ![0, 1, 2].includes(choice)) return false;
  const { event, safe, special } = j.offer;
  j.risk = choice === 0 ? event : -1;
  j.reserve =
    choice === 2 ? 125 : choice === 0 ? [-65, 0, 0, 0, 140, 55][event] : 0;
  if (choice !== 2) j.relics.push(choice === 0 ? special : safe);
  j.offer = null;
  return true;
}
export const baseFields = (mode, seed = 42) => ({
  mode,
  seed,
  challenge: -1,
  access: 0,
  relics: [],
  risk: -1,
  weather: 0,
  started: 0,
  beacon: 0,
  beaconMax: 0,
  device: 0,
  vision: 0,
  barrier: 0,
  revived: false,
  omen: 0,
  blessing: 0,
});
export const has = (s, id) => s.relics.includes(id);
