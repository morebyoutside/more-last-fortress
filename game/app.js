import {
  challenges,
  claim,
  expedition,
  relics,
  quality,
  events,
} from "./modes.js";
import {
  briefing,
  deviceInfo,
  devicePoint,
  useDevice,
  storm,
} from "./waves.js";
import { talents, boss as isBoss } from "./data.js";
let mode = "campaign",
  challenge = -1;
import * as E from "./engine.js";
import * as V from "./render.js";
import * as A from "./audio.js";
import * as S from "./save.js";
import { maps } from "./maps.js";
import {
  levels,
  heroes,
  foes,
  towers,
  tech,
  perks,
  reactions,
} from "./data.js";
import { icon, tile } from "./icons.js";
import { install, offlineText } from "./offline.js";
const $ = (q) => document.querySelector(q),
  home = $("#home"),
  layer = $("#layer"),
  hud = $("#hud"),
  canvas = $("canvas"),
  out = $("output");
let toastTimer;
function toast(msg) {
  clearTimeout(toastTimer);
  out.textContent = msg;
  out.hidden = false;
  toastTimer = setTimeout(() => (out.hidden = true), 2350);
}
let loadError = "";
let p = S.load((msg) => (loadError = msg)),
  s = null,
  map = 0,
  d = 1,
  h = 0,
  endless = false,
  speed = 1,
  selected = -1,
  aim = null,
  screen = "",
  back,
  info = 0,
  confirmFn,
  book = 0;
const store = () => {
  try {
    S.save(p);
  } catch (e) {
    toast(e.message.includes("保护") ? e.message : "保存失败，请导出存档");
  }
};
const B = (a, name, cls = "", off = false) =>
  `<button data-a="${a}" class="${cls}" ${off ? "disabled" : ""}>${name}</button>`;
const grid = (parts, n = 3) =>
  `<div class="grid" style="--n:${n}">${parts.join("")}</div>`;
const row = (str) => `<div class="row">${str}</div>`;
const hot = (a, name, off) => B(a, name, "hot", off);
const gold = (n) => `<span>◉ ${n}</span>`;
const homePanels = new Set([
  "tech",
  "cup",
  "book",
  "detail",
  "vault",
  "map",
  "trials",
]);
const close = () => {
  home.inert = false;
  document.body.classList.remove("menu-dialog");
  layer.hidden = true;
  layer.innerHTML = "";
  screen = "";
  selected = -1;
  aim = null;
  out.hidden = true;
};
function modal(key, title, html, fn = close, cls = "") {
  screen = key;
  back = fn;
  layer.className = "";
  layer.hidden = false;
  out.hidden = true;
  home.inert = true;
  document.body.classList.toggle("menu-dialog", !home.hidden);
  if (key === "tower") {
    layer.innerHTML = `<div class="panel ${cls}"><h2>${title}</h2>${B("back", "×", "icon")}${html}</div>`;
    return;
  }
  const hub = homePanels.has(key);
  const previous = hub
    ? B(
        "back",
        icon("arrowBack") +
          (key === "detail" ? "图鉴" : key === "vault" ? "科技" : "主城"),
        "previous",
      )
    : "";
  const dismiss = fn
    ? `<button class="icon dismiss" data-a="${hub ? "dismiss" : "back"}" aria-label="关闭">${icon("cross")}</button>`
    : "";
  layer.innerHTML = `<section class="panel dialog ${cls}" data-screen="${key}" role="dialog" aria-modal="true" aria-labelledby="dialog-title">
    <header>${previous}<h2 id="dialog-title">${title}</h2>${dismiss}</header>
    <div class="dialog-body">${html}</div>
  </section>`;
}
function ask(str, fn, cancel) {
  confirmFn = fn;
  modal(
    "confirm",
    "请确认",
    `<p>${str}</p>${row(B("back", "取消") + B("yes", "确认", "danger"))}`,
    cancel,
    "narrow",
  );
}
function fullscreenElement() {
  return document.fullscreenElement || document.webkitFullscreenElement;
}
function fullButton() {
  const active = !!fullscreenElement(),
    name = active ? "退出全屏" : "全屏";
  return (
    '<button class="full" data-a="fullscreen" title="' +
    name +
    '" aria-label="' +
    name +
    '" aria-pressed="' +
    active +
    '">' +
    icon(active ? "shrink" : "expand") +
    "<span>" +
    name +
    "</span></button>"
  );
}
function syncFullscreen() {
  for (const btn of document.querySelectorAll(".full"))
    btn.outerHTML = fullButton();
  clearGesture();
}
async function fullscreen() {
  const root = document.documentElement;
  const request = root.requestFullscreen || root.webkitRequestFullscreen;
  const exit = document.exitFullscreen || document.webkitExitFullscreen;
  try {
    if (fullscreenElement()) await exit.call(document);
    else if (request) await request.call(root);
    else throw Error();
    syncFullscreen();
  } catch {
    const standalone =
      navigator.standalone || matchMedia("(display-mode: standalone)").matches;
    const ios =
      /iPhone|iPad|iPod/.test(navigator.userAgent) ||
      (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
    modal(
      "fullscreen",
      "全屏游玩",
      "<p>" +
        (standalone
          ? "已在独立窗口运行。此设备不支持进一步隐藏系统栏。"
          : ios
            ? "当前窗口无法直接全屏。请在 Safari 中点「分享」→「添加到主屏幕」，再从主屏幕打开游戏。"
            : "当前窗口未允许全屏。请在系统浏览器打开游戏，或通过浏览器菜单将游戏安装到主屏幕。") +
        "</p>" +
        hot("back", "返回游戏"),
      close,
      "narrow",
    );
  }
}
document.addEventListener("fullscreenchange", syncFullscreen);
document.addEventListener("webkitfullscreenchange", syncFullscreen);
function menu() {
  s = null;
  canvas.hidden = hud.hidden = true;
  home.hidden = false;
  close();
  A.scene("menu");
  home.innerHTML = `<div class="bar"><div class="brand">${icon("crest")}More Game Studio</div><div class="row">${fullButton() + B("mute", icon(p.mute ? "off" : "on"), "icon") + B("settings", icon("settings"), "icon")}</div></div>
 <div class="menu"><div class="logo"><h1>孤城</h1><div class="crest"><h2>最后防线</h2></div><small>LAST FORTRESS</small><div class="edition">✦　失落大陆　✦</div></div>
 <div class="actions">${hot("campaign", icon("swords") + "战役模式") + B("infinite", icon("loop") + "无尽模式")}</div>
 <div class="actions more">${B("trip", icon("crest") + (p.journey ? "继续远征" : "遗迹远征")) + B("trials", icon("meteor") + "极限挑战")}</div>
 ${p.run ? B("continue", "▶  继续守城 · " + maps[p.run.map].name + "  第 " + Math.max(1, p.run.wave) + " 波") : ""}</div>
 <div class="deck">${[
   ["tech", "城堡科技"],
   ["book", "图鉴"],
   ["cup", "战绩"],
 ]
   .map(([k, t]) => B(k, icon(k) + t))
   .join("")}</div>
 ${B("offline", '<i></i><span class="offline">' + offlineText + "</span>　V1.1.0")}</div>`;
  home.lastElementChild.id = "status";
  for (let j = 0; j < 14; j++)
    home.insertAdjacentHTML(
      "beforeend",
      `<span class="spark" style="left:${Math.random() * 95}%;bottom:${Math.random() * 65}%;animation-delay:-${Math.random() * 6}s">✦</span>`,
    );
  for (let [key, name] of [
    ["mute", "切换静音"],
    ["settings", "设置"],
  ])
    $("[data-a=" + key + "]").ariaLabel = name;
}
const titles = {
  campaign: "失落大陆",
  endless: "无尽守望",
  dark: "黑暗侵袭",
  trial: "极限挑战",
  trip: "遗迹远征",
};
const stars = (n) => "★".repeat(n) + "☆".repeat(3 - n);
const medal = () =>
  p.dark === maps.length
    ? "逐暗之王"
    : p.clear === maps.length
      ? "黎明领主"
      : p.victories
        ? "远征先驱"
        : "孤城守护者";
const seed = () => Math.floor(Math.random() * 4294967296);
function select() {
  const dark = mode === "dark",
    cleared = dark ? p.dark : p.clear;
  const coords = [
    [13, 72],
    [13, 26],
    [37, 18],
    [37, 65],
    [61, 76],
    [85, 76],
    [61, 30],
    [86, 20],
  ];
  const route = coords.map((pair) => pair.join(",")).join(" ");
  const next = maps[cleared];
  modal(
    "map",
    titles[mode] + " · " + Math.min(cleared, maps.length) + " / " + maps.length,
    '<div class="atlas"><svg viewBox="0 0 100 100" preserveAspectRatio="none"><polyline points="' +
      route +
      '" /></svg>' +
      maps
        .map((m, i) => {
          const [x, y] = coords[i],
            rec = p.records[i],
            locked = i > cleared;
          let note = locked
            ? "未解锁"
            : endless
              ? rec.best + " 波"
              : dark
                ? rec.dark
                  ? rec.dark + " 分"
                  : "侵袭"
                : stars(rec.stars);
          return (
            '<button style="left:' +
            x +
            "%;top:" +
            y +
            '%" data-a="map:' +
            i +
            '" ' +
            (locked ? "disabled" : "") +
            ' class="region ' +
            (i === cleared ? "hot" : "") +
            '"><b>' +
            (i + 1) +
            " " +
            m.name +
            "</b><small>" +
            note +
            "</small></button>"
          );
        })
        .join("") +
      "</div>" +
      '<div class="objective"><span>' +
      (endless
        ? "每 10 波祝福 · 各地独立纪录"
        : next
          ? "下个目标 · " +
            next.name +
            "　" +
            (dark ? "侵袭首胜 +35 战功" : next.reward)
          : "全境收复 · " + medal()) +
      "</span>" +
      (endless
        ? ""
        : B(
            dark ? "campaign" : "dark",
            dark
              ? "一周目"
              : p.clear === maps.length
                ? "黑暗侵袭"
                : "通关解锁二周目",
            "",
            p.clear < maps.length,
          )) +
      "</div>",
  );
}
function trials() {
  modal(
    "trials",
    "极限挑战 · " + p.trials.filter(Boolean).length + " / " + challenges.length,
    grid(
      challenges.map((c) =>
        B(
          "trial:" + c.id,
          "<strong>" +
            (c.id + 1) +
            " · " +
            c.name +
            "</strong><small>" +
            c.info +
            '</small><span class="gold">' +
            c.waves +
            " 波 · " +
            (p.trials[c.id]
              ? p.trials[c.id] + " 分"
              : "首胜 +" + c.reward + " 战功") +
            "</span>",
          "card",
        ),
      ),
      3,
    ),
  );
}
function relicLabel(id) {
  const r = relics[id];
  return (
    '<span class="rarity q' +
    r.quality +
    '">' +
    quality[r.quality] +
    " · " +
    r.name +
    "</span><small>" +
    r.info +
    "</small>"
  );
}
function vault(offset = 0) {
  modal(
    "vault",
    "城堡遗物 · 已装备 " + p.gear.length + " / 3",
    "<p>点选遗物装备或卸下，下场生效。远征使用独立背包。通关章节、挑战及远征可收集遗物。</p>" +
      grid(
        relics.map((r) =>
          B(
            "gear:" + r.id,
            icon(["crest", "swords", "meteor", "cup"][r.quality]) +
              relicLabel(r.id) +
              "<small>" +
              (p.gear.includes(r.id)
                ? "已装备"
                : p.vault.includes(r.id)
                  ? "可装备"
                  : "尚未获得") +
              "</small>",
            "card " + (p.gear.includes(r.id) ? "active" : ""),
            !p.vault.includes(r.id),
          ),
        ),
        3,
      ),
    research,
  );
  layer.querySelector(".dialog-body").scrollTop = offset;
}
function waypoint() {
  const j = p.journey;
  if (!j?.offer) return;
  const { event, special, safe } = j.offer;
  modal(
    "waypoint",
    "远征 " + j.stage + " / 3 · " + events[event][0],
    "<p>下一站 · " +
      maps[j.maps[j.stage]].name +
      "　总分 " +
      j.score +
      "　背包 · " +
      (j.relics.map((i) => relics[i].name).join("、") || "空") +
      "</p>" +
      grid([
        B(
          "claim:0",
          tile(43) +
            relicLabel(special) +
            "<small>" +
            events[event][1] +
            "</small>",
          "card",
        ),
        B(
          "claim:1",
          icon("crest") + relicLabel(safe) + "<small>稳妥带走</small>",
          "card",
        ),
        B(
          "claim:2",
          icon("cup") + "<strong>补给车</strong><small>下场 +125 金</small>",
          "card",
        ),
      ]) +
      B("home", "保存并返回"),
    menu,
  );
}
function prepare() {
  let m = maps[map],
    record = p.records[map],
    trial = challenges[challenge];
  let note =
    mode === "trip"
      ? "三场各 5 波，随机战场与事件。英雄固定，遗物随行。完成后可将最后一件遗物带回城堡。"
      : trial
        ? trial.info +
          " · 守住 " +
          trial.waves +
          " 波 · 首胜 +" +
          trial.reward +
          " 战功"
        : endless
          ? "最佳 " +
            record.best +
            " 波 · " +
            record.score +
            " 分 · 第十波起获得祝福"
          : mode === "dark"
            ? "变异部队 · 限九塔 · 随机天象 · 首领强化 · 最高 " +
              record.dark +
              " 分"
            : stars(record.stars) +
              "　最佳 " +
              Math.max(...record.scores) +
              " 分　首胜 · " +
              m.reward;
  modal(
    "prep",
    mode === "trip" ? "远征 · 选择领队" : trial ? trial.name : m.name,
    '<div class="chapter-note">' +
      note +
      "</div>" +
      (mode === "trip" || trial ? "" : "<p>" + m.story + "</p>") +
      grid(
        heroes.map((u, i) =>
          B(
            "hero:" + i,
            tile(u.sprite) +
              "<span><strong>" +
              u.name +
              "</strong><small>" +
              (S.unlocked(p, i)
                ? u.skill +
                  " · " +
                  (1 + Math.min(5, Math.floor(p.xp[i] / 15))) +
                  "级"
                : u.unlock) +
              "</small></span>",
            "card " + (i === h ? "active" : ""),
            !S.unlocked(p, i),
          ),
        ),
        4,
      ) +
      "<p>" +
      heroes[h].info +
      '</p><div class="row launch">' +
      levels
        .map((l, i) =>
          B(
            "level:" + i,
            l +
              (i > p.difficulty
                ? " · 锁"
                : mode === "campaign" && record.scores[i]
                  ? " ✓ " + record.scores[i]
                  : ""),
            d === i ? "active" : "",
            i > p.difficulty,
          ),
        )
        .join("") +
      hot("enter", mode === "trip" ? "出发　›" : "进入战场　›") +
      "</div>",
    mode === "trip" ? close : trial ? trials : select,
  );
}
function research() {
  const offset =
    screen === "tech" ? layer.querySelector(".dialog-body").scrollTop : 0;
  modal(
    "tech",
    "城堡成长 · " + p.merit + " 战功",
    grid(
      tech.map((label, i) => {
        let lv = p.tech[i],
          price = 6 + lv * 6;
        return B(
          "learn:" + i,
          icon(["crest", "cup", "swords", "meteor", "book", "tech"][i]) +
            "<strong>" +
            ["城墙", "金库", "军械库", "魔法研究所", "英雄训练营", "圣殿"][i] +
            " · " +
            label.split(" · ")[1] +
            "</strong>" +
            '<span class="ranks">' +
            "◆".repeat(lv) +
            "◇".repeat(3 - lv) +
            "</span>" +
            "<small>" +
            (lv === 3 ? "已精通" : "研究 · " + price + " 战功") +
            "</small>",
          "card",
          lv >= 3 || p.merit < price,
        );
      }),
    ) +
      hot("vault", icon("cup") + " 遗物库 · " + p.gear.length + " / 3") +
      "<p>每项最高三级，下一局生效。圣殿满级可在没有机关的地图启动圣佑。</p>",
  );
  layer.querySelector(".dialog-body").scrollTop = offset;
}
function library(offset = 0) {
  let arrays = [heroes, foes, towers],
    items = arrays[book];
  modal(
    "book",
    "守城图鉴",
    row(
      ["英雄", "敌人", "防御塔", "元素共鸣"]
        .map((name, i) => B("tab:" + i, name, book === i ? "active" : ""))
        .join(""),
    ) +
      (items
        ? grid(
            items.map((o, i) =>
              B("detail:" + i, tile(o.sprite) + o.name, "card"),
            ),
            4,
          )
        : reactions.map((r) => '<p class="tips">' + r + "</p>").join("")),
  );
  const body = layer.querySelector(".dialog-body");
  body.scrollTop = offset;
}
function detail(i) {
  const offset = layer.querySelector(".dialog-body").scrollTop;
  let obj = [heroes, foes, towers][book][i];
  let desc =
    book === 0
      ? obj.skill +
        " · " +
        obj.time +
        " 秒<br>" +
        obj.unlock +
        " · 成长 " +
        Math.min(75, p.xp[i]) +
        " / 75 波，每 15 波普攻 +5%" +
        (talents[i - 4]
          ? "<br>三级 · " +
            talents[i - 4][0] +
            "<br>五级 · " +
            talents[i - 4][1]
          : "")
      : book === 1
        ? "基础生命倍率 " + obj.hp + "　移速 " + obj.v + "　破城 " + obj.hit
        : gold(obj.cost) +
          "　" +
          (obj.unlock ? "通关第 " + obj.unlock + " 章解锁" : "初始解锁") +
          "<br>" +
          obj.a +
          " · " +
          obj.b;
  if (book !== 1)
    desc +=
      "<br>攻击 " + obj.dmg + "　间隔 " + obj.cd + " 秒　射程 " + obj.range;
  modal(
    "detail",
    obj.name,
    tile(obj.sprite) + `<p>${obj.info}</p><div class="tips">${desc}</div>`,
    () => library(offset),
    "narrow",
  );
}
function records() {
  modal(
    "cup",
    "守城战绩",
    `<div class="score-summary">
    <div>累计守住<strong>${p.total} 波</strong></div>
    <div>无尽纪录<strong>${p.best} 波</strong></div>
    <div>无尽最高分<strong>${p.score} 分</strong></div>
    <div>成就<strong>${p.medals.length} / ${S.badges.length}</strong></div>
    </div>
    <div class="medals"><b>${medal()}</b>${p.medals.map((name) => "<span>" + icon("cup") + name + "</span>").join("") || "完成首次防守，点亮成就"}</div>
    <div class="history">${p.history.map((r) => `<div class="match">${tile(heroes[r.hero].sprite)}<span>${maps[r.map].name} · ${levels[r.d]}<small>${heroes[r.hero].name} · ${r.mode === "trial" ? challenges[r.challenge]?.name : titles[r.mode] || "守城"}</small></span><b>${r.endless ? "无尽" : r.won ? "胜利" : "失守"} · ${r.waves} 波</b><strong>${r.points} 分</strong></div>`).join("") || "尚无战斗记录"}</div>`,
  );
}
function help() {
  modal(
    "help",
    "守城指南",
    `<p>点道路旁的 <b class="gold">＋</b>，选塔后点金色「建造」，也可再点一次选中的塔。再点塔可升级、切换目标或出售。第三座起同类塔会减伤。</p>
 <p>点击「迎战」出兵。点英雄技能或陨星，再点地图施放。骑士与祭司直接保护城堡。双指缩放，放大后拖动地图。点放大镜可放大或恢复全景。</p>
 <p>每两波三选一，每五波有首领。弓箭克飞行，魔法破重甲。冰雷定身、焰毒爆燃、光雷加速、重炮碎冰。</p>
 <p>机关在迎战后开启。寒月揭隐，弓炮克魔抗，灯塔失守也会失败。通关后到城堡科技装备遗物。满耐久三星，六成耐久两星。</p>
 ${row(B("back", "跳过") + hot("back", "知道了"))}`,
    s ? close : settings,
    "narrow",
  );
}
function settings() {
  modal(
    "settings",
    "设置与存档",
    `${["music", "sfx"].map((k, i) => `<label>${i ? "音效" : "音乐"}<input type="range" data-vol="${k}" min="0" max="100" value="${Math.round(p[k] * 100)}"></label>`).join("")}
 ${row(B("mute", p.mute ? "开启声音" : "一键静音") + B("help", "新手教学") + B("offline", "离线安装"))}<hr>
 ${row(B("export", "导出存档") + (S.original() ? B("legacy", "导出旧版原件") : "") + B("import", "导入存档") + B("erase", "删除存档", "danger"))}
 <p>数据仅保存在此设备，请定期导出备份。<br>More Game Studio · V1.1.0</p>`,
    close,
    "narrow",
  );
}
function offline() {
  modal(
    "offline",
    "离线安装",
    `<h3 class="offline">${$("#status span").textContent}</h3><p>${matchMedia("(display-mode: standalone)").matches || matchMedia("(display-mode: fullscreen)").matches || navigator.standalone ? "正在独立运行" : "当前在浏览器中运行"}</p>
 <p>iPhone 使用 Safari 分享 → 添加到主屏幕。Android 使用 Chrome 菜单 → 安装应用。桌面端可用浏览器的安装功能。</p><p>请从主屏幕联网启动，等待校验完成再断网。系统清理网站数据后可能需要重新下载，请先导出存档。</p>${hot("retry", "重新校验 / 重试")}`,
    close,
    "narrow",
  );
}
function exportSave(legacy = false) {
  let a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([legacy ? S.original() : S.encode(p)], {
      type: "application/json",
    }),
  );
  a.download = legacy ? "Last-Fortress-legacy.json" : "Last-Fortress.json";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}
const file = $("input[type=file]");
file.onchange = async () => {
  try {
    let data = S.decode(await file.files[0].text());
    ask(
      "用导入的存档替换当前进度？",
      () => {
        try {
          S.replace(data);
        } catch {
          toast("无法写入存档，请检查存储空间");
          return;
        }
        p = data;
        h = 0;
        d = 1;
        store();
        A.volume(p);
        menu();
      },
      settings,
    );
  } catch {
    toast("存档损坏或版本不兼容，已保留原进度");
  }
  file.value = "";
};
document.oninput = (e) => {
  let k = e.target.dataset.vol;
  if (k) {
    p[k] = Number(e.target.value) / 100;
    A.volume(p);
    store();
  }
};

function zoomButton() {
  const zoomed = V.isZoomed();
  return (
    '<button data-a="zoom" aria-label="' +
    (zoomed ? "恢复全景" : "放大地图") +
    '">' +
    icon(zoomed ? "zoomOut" : "zoomIn") +
    "</button>"
  );
}
function updateZoom() {
  const btn = $("[data-a=zoom]");
  if (btn && btn.ariaLabel !== (V.isZoomed() ? "恢复全景" : "放大地图"))
    btn.outerHTML = zoomButton();
}
function begin(resume = false) {
  acc = 0;
  clearGesture();
  if (!resume) E.deploy(p, mode, map, h, d, challenge, seed());
  s = p.run;
  mode = s.mode;
  challenge = s.challenge;
  map = s.map;
  h = s.hero;
  d = s.d;
  endless = s.endless;
  close();
  home.hidden = true;
  canvas.hidden = hud.hidden = false;
  speed = 1;
  V.reset();
  hud.innerHTML = `<div class="hudline"><div class="stats"><span id="hp" style="color:#ff9982"></span><span id="cash" class="gold"></span><span id="wave"></span></div>
 <div class="tab">${zoomButton() + B("speed", "1×") + fullButton() + '<button aria-label="暂停" data-a="pause">' + icon("pause") + "</button>"}</div></div>
 <button id="intel" data-a="intel"></button><div id="boss" hidden></div><div class="hudline bottom"><div class="tab">
 ${B("cast:0", tile(heroes[h].sprite) + "<small></small>", "skill") + B("cast:1", icon("meteor") + "<small></small>", "skill")}</div>
 <button id="device" data-a="device" hidden></button><span id="forecast"></span><button id="go" class="hot" data-a="start"></button></div>`;
  update();
  A.scene(track());
  if (s.phase === "pick") choices();
  else if (p.help) {
    help();
    p.help = false;
  } else if (s.phase === "fight") pause();
  store();
}
function track() {
  if (
    s.phase === "fight" &&
    (s.queue.some(isBoss) || s.enemies.some((e) => isBoss(e.k)))
  )
    return s.map === 7 || mode === "dark" ? "invasion" : "boss";
  return s.map >= 3 || mode === "trip" ? "voyage" : "battle";
}
function update() {
  $("#hp").textContent = "♥ " + s.hp + "/" + s.max;
  $("#cash").textContent = "◉ " + s.gold;
  $("#wave").textContent =
    "第 " +
    (s.wave + (s.phase === "build" ? 1 : 0)) +
    (s.endless ? "" : "/" + E.limit(s)) +
    " 波";
  let b = s.enemies.find((e) => isBoss(e.k)),
    boss = $("#boss");
  boss.hidden = !b;
  const intel = $("#intel");
  intel.hidden = s.phase !== "build";
  if (!intel.hidden) {
    const q = E.roster(s),
      type = q.find(isBoss) ?? Math.max(...q);
    intel.innerHTML =
      tile(foes[type].sprite) + " 敌情 · " + q.length + " 只　›";
  }
  if (b) {
    boss.innerHTML =
      foes[b.k].name +
      (b.k >= 19 ? " · " + ["Ⅰ", "Ⅱ", "Ⅲ"][b.stage - 1] : "") +
      "　" +
      Math.ceil(b.hp) +
      "<i></i>";
    boss.style.setProperty("--hp", (100 * b.hp) / b.max + "%");
  }
  const device = $("#device"),
    data = deviceInfo(s),
    forecast = $("#forecast");
  device.hidden = !data || s.phase !== "fight" || aim !== null;
  if (!device.hidden) {
    let cd = Math.ceil(s.device - s.time);
    device.disabled =
      cd > 0 ||
      s.gold < data[1] ||
      (data[0] === "维修" && s.beacon >= s.beaconMax);
    device.textContent =
      data[0] +
      (cd > 0 ? " " + cd + "秒" : data[1] ? " · " + data[1] + "金" : "");
  }
  const label = briefing(s);
  forecast.textContent = label === "晴朗" ? "" : label.slice(0, 28);
  forecast.hidden =
    aim !== null || (s.phase === "fight" && !storm(s)) || label === "晴朗";
  let go = $("#go");
  go.hidden = s.phase !== "build" && aim === null;
  go.textContent =
    aim !== null
      ? "取消瞄准"
      : s.phase === "build" && E.roster(s).some(isBoss)
        ? "首领战　▶"
        : "迎战　▶";
  document.querySelectorAll(".skill").forEach((btn, i) => {
    let cd = Math.ceil(s.cd[i] - s.time);
    btn.disabled = cd > 0 || s.phase !== "fight";
    btn.classList.toggle("active", aim === i);
    btn.querySelector("small").textContent =
      cd > 0 ? cd + " 秒" : i ? "陨星" : heroes[h].skill;
  });
}
function pause() {
  if (!s || s.phase === "pick") return;
  selected = -1;
  aim = null;
  update();
  store();
  modal(
    "pause",
    "已暂停 · " + maps[s.map].name,
    `<p>${titles[s.mode]} · ${levels[s.d]}　击败 ${s.kills}　共鸣 ${s.combos} 次</p><p>${briefing(s)} · ${s.relics.map((i) => relics[i].name).join("、") || "无遗物"}</p>
 <p>${
   s.p
     .map((n, i) => (n ? perks[i].name + (n > 1 ? " ×" + n : "") : ""))
     .filter(Boolean)
     .join(" · ") || "每守住两波可获得强化"
 }</p>
 ${row(hot("back", "继续战斗") + B("mute", p.mute ? "开启声音" : "静音") + B("help", "指南"))}<hr>
 ${row(B("leave", "保存并返回") + B("restart", "重新开始") + B("giveup", "结束结算", "danger"))}`,
    close,
    "narrow",
  );
}
let pickedType = false;
function towerPanel(i, k = 0, picked = false) {
  pickedType = picked;
  selected = i;
  info = k;
  aim = null;
  let t = s.slots[i],
    name = t
      ? towers[t.k].name + "　Lv." + t.lv
      : E.allowed(s, 9) && innerHeight < 380
        ? "选塔 · 上滑查看更多"
        : "选择防御塔",
    html = "";
  function values(o) {
    let v = E.stat(s, o);
    return `攻击 ${Math.round(v.dmg)} · ${v.cd.toFixed(2)} 秒 · 射程 ${Math.round(v.range)}`;
  }
  if (!t) {
    let data = towers[k],
      price = E.cost(s, k),
      count = s.slots.filter((u) => u?.k === k).length;
    let [x, y] = maps[s.map].pads[i];
    html =
      grid(
        towers
          .filter((o) => E.allowed(s, o.id))
          .map((o) => {
            const j = o.id;
            return B(
              "info:" + j,
              tile(o.sprite) +
                "<strong>" +
                o.name +
                "</strong>" +
                gold(E.cost(s, j)),
              "card " +
                (k === j ? "active" : "") +
                (s.gold < E.cost(s, j) ? " poor" : ""),
            );
          }),
        4,
      ) +
      `<div class="spec"><strong>${data.info}</strong><div>${values({ x, y, k, lv: 1, preview: true })}</div>
 ${count >= 2 && s.challenge !== 0 ? "<small>同类塔伤害降至 " + Math.round(100 * Math.max(0.28, 1 - 0.24 * (count - 1))) + "%</small>" : ""}</div>
 ${hot("build", s.gold < price ? "还差 " + (price - s.gold) + " 金币" : icon("hammer") + " 建造" + data.name + "　" + gold(price), s.gold < price)}`;
  } else {
    let def = towers[t.k],
      price = E.cost(s, t.k, t.lv);
    html = `<p>${def.info}<br>${values(t)}</p>
 ${row(B("target", "目标 · " + ["最近城堡", "生命最高", "生命最低"][t.aim]) + B("sell", "出售 " + gold(Math.floor(t.paid * 0.7)), "danger"))}`;
    if (t.lv < 4) {
      html +=
        '<div class="tips">升级至 Lv.' +
        (t.lv + 1) +
        "　" +
        gold(price) +
        "</div>";
      for (let evo of t.lv === 3 ? [1, 2] : [0])
        html += `<p>${hot("upgrade:" + evo, (evo ? [def.a + " · " + (def.paths?.[0] || "强攻"), def.b + " · " + (def.paths?.[1] || "远射")][evo - 1] : "升级") + "<br><small>" + values({ ...t, lv: t.lv + 1, evo }) + "</small>", s.gold < price)}</p>`;
    } else html += "<h3>终阶 · " + (t.evo === 1 ? def.a : def.b) + "</h3>";
    let st = E.stat(s, t);
    if (st.diversity < 1)
      html +=
        "<small>同类减伤 " + Math.round(100 * (1 - st.diversity)) + "%</small>";
    if (st.aura)
      html += "<small>　圣光增伤 " + Math.round(100 * st.aura) + "%</small>";
  }
  modal(
    "tower",
    name + "　" + gold(s.gold),
    html,
    close,
    t ? "upgrade-panel" : "build-panel",
  );
  const panel = layer.querySelector(".panel");
  panel.querySelector("button[data-a=back]").ariaLabel = "关闭";
  for (let card of panel.querySelectorAll(".card"))
    card.setAttribute("aria-pressed", card.classList.contains("active"));
  positionPanel();
  if (!t && k >= 8)
    panel.querySelector(".active")?.scrollIntoView({ block: "nearest" });
}
function positionPanel() {
  if (screen !== "tower") return;
  const i = selected;
  layer.className =
    "side" +
    (V.padPosition(s, i).x > canvas.getBoundingClientRect().width / 2
      ? " left"
      : "");
}
function choices() {
  modal(
    "pick",
    s.endless && s.wave % 10 === 0
      ? "十波祝福 · 塔伤 +" + 4 * s.blessing + "% · 三选一"
      : "迷雾馈赠 · 三选一",
    `<p>第 ${s.wave} 波守住了　·　获得 ${gold(s.earned)}</p>` +
      grid(
        s.choices.map((i) => {
          let a = perks[i];
          return B(
            "pick:" + i,
            `<div class="gold">${["普通", "稀有", "史诗"][a.rare]}</div>
 ${typeof a.need === "number" ? tile(a.need) : '<div style="font-size:2.2em;color:' + ["#affde5", "#9bcaff", "#f6b0ff"][a.rare] + '">' + icon(["cup", "meteor", "crest", "swords", "book"][i % 5]) + "</div>"}
 <strong>${a.name}</strong><small>${a.info}</small>`,
            "card",
          );
        }),
      ),
    null,
  );
}
function result() {
  const r = S.settle(p);
  if (!r) return;
  s = null;
  store();
  hud.hidden = true;
  A.scene("");
  A.sound(r.won ? "win" : "loss");
  const ending =
    r.won && ["campaign", "dark"].includes(r.mode) && map === maps.length - 1;
  const title = ending
    ? "黎明重临 · " + medal()
    : r.won
      ? "守城胜利"
      : r.endless
        ? "无尽守望结束"
        : "防线失守";
  const next =
    r.won && map < maps.length - 1 && ["campaign", "dark"].includes(r.mode);
  const bonus =
    r.reward >= 0
      ? '<div class="treasure">' + tile(43) + relicLabel(r.reward) + "</div>"
      : "";
  const summary = r.endless
    ? "历史最佳 " +
      r.prev +
      " 分　" +
      (r.points > r.prev ? "新纪录！" : "相差 " + (r.prev - r.points) + " 分")
    : r.won
      ? stars(r.stars)
      : "";
  modal(
    "result",
    title,
    (ending
      ? '<div class="dawn">' +
        tile(12) +
        "<strong>" +
        (mode === "campaign"
          ? "八境重燃烽火 · 黑暗侵袭已解锁"
          : "侵袭平息 · 逐暗之王") +
        "</strong></div>"
      : tile(heroes[h].sprite)) +
      "<h3>" +
      maps[map].name +
      " · " +
      levels[d] +
      "　" +
      summary +
      "</h3><p>守住 " +
      r.waves +
      " 波　·　击败 " +
      r.kills +
      "　·　评分 " +
      r.points +
      "</p><h3>战功 +" +
      r.merit +
      "</h3>" +
      bonus +
      "<p>" +
      r.medals.join("　") +
      "</p>" +
      row(
        B("home", "返回主城") +
          (p.journey
            ? hot("event", "查看远征事件")
            : hot("again", next ? "下一章" : "再次挑战")),
      ),
    null,
    "narrow",
  );
}
function launch() {
  p.journey = mode === "trip" ? expedition(p, h, d, seed()) : null;
  begin();
}
function action(key) {
  const [a, v] = key.split(":"),
    i = Number(v);
  A.sound("tap");
  switch (a) {
    case "home":
    case "leave":
      store();
      menu();
      break;
    case "again":
      if (mode === "trial") {
        launch();
        break;
      }
      if (
        ["dark", "campaign"].includes(mode) &&
        map < maps.length - 1 &&
        p.history[0].won
      )
        map++;
      menu();
      prepare();
      break;
    case "campaign":
    case "dark":
    case "infinite":
      endless = a === "infinite";
      mode = endless ? "endless" : a;
      challenge = -1;
      select();
      break;
    case "trials":
      mode = "trial";
      endless = false;
      trials();
      break;
    case "trial":
      challenge = i;
      map = challenges[i].map;
      prepare();
      break;
    case "trip":
      if (p.journey) {
        if (p.run) begin(true);
        else waypoint();
        break;
      }
      challenge = -1;
      mode = "trip";
      endless = false;
      prepare();
      break;
    case "event":
      waypoint();
      break;
    case "claim":
      if (claim(p, i)) {
        mode = "trip";
        challenge = -1;
        A.sound("relic");
        begin();
        toast("远征 · 第 " + (p.journey.stage + 1) + " 站　" + maps[map].name);
      }
      break;
    case "vault":
      vault();
      break;
    case "gear": {
      if (!p.vault.includes(i)) break;
      if (p.gear.includes(i)) p.gear = p.gear.filter((k) => k !== i);
      else if (p.gear.length < 3) {
        p.gear.push(i);
        A.sound("relic");
      } else {
        toast("已装备三件，请先卸下一件");
        break;
      }
      store();
      vault(layer.querySelector(".dialog-body").scrollTop);
      break;
    }
    case "device":
      if (useDevice(s, V.effect)) {
        A.sound("relic");
        store();
        update();
      } else toast("检查金币、冷却或设施耐久");
      break;
    case "map":
      map = i;
      prepare();
      break;
    case "hero":
      h = i;
      prepare();
      break;
    case "level":
      d = i;
      prepare();
      break;
    case "enter":
      if (p.run || p.journey)
        ask("新战局会替换当前战斗及远征进度，继续吗？", launch, prepare);
      else launch();
      break;
    case "continue":
      begin(true);
      break;
    case "dismiss":
      close();
      break;
    case "back":
      back?.();
      break;
    case "yes":
      confirmFn();
      break;
    case "tech":
      research();
      break;
    case "learn": {
      let price = 6 + p.tech[i] * 6;
      if (p.tech[i] < 3 && p.merit >= price) {
        p.tech[i]++;
        p.merit -= price;
        A.sound("up");
        store();
        research();
      }
      break;
    }
    case "cup":
      records();
      break;
    case "book":
      library();
      break;
    case "tab":
      book = i;
      library();
      break;
    case "detail":
      detail(i);
      break;
    case "mute":
      p.mute = !p.mute;
      A.volume(p);
      store();
      if (s) pause();
      else if (screen === "settings") settings();
      else menu();
      break;
    case "settings":
      settings();
      break;
    case "offline":
      offline();
      break;
    case "retry":
      install();
      break;
    case "help":
      help();
      break;
    case "erase":
      ask(
        "确定要删除全部本地进度？",
        () =>
          ask(
            "删除后无法恢复。确认清空？",
            () => {
              const clean = S.fresh();
              try {
                S.replace(clean, true);
              } catch {
                toast("无法重置，请检查存储权限");
                return;
              }
              p = clean;
              h = 0;
              d = 1;
              store();
              A.volume(p);
              menu();
            },
            settings,
          ),
        settings,
      );
      break;
    case "legacy":
      exportSave(true);
      break;
    case "export":
      exportSave();
      break;
    case "import":
      file.click();
      break;
    case "pause":
      pause();
      break;
    case "restart":
      ask("放弃本局进度并重新开始？", () => begin(), pause);
      break;
    case "giveup":
      ask(
        "按当前成绩结束守城？",
        () => {
          if (s.phase === "build") s.wave++;
          s.phase = "loss";
          result();
        },
        pause,
      );
      break;
    case "speed":
      speed = 3 - speed;
      $("[data-a=speed]").textContent = speed + "×";
      break;
    case "intel": {
      let q = E.roster(s);
      modal(
        "intel",
        "第 " + (s.wave + 1) + " 波 · 敌情",
        "<p>" +
          briefing(s) +
          "</p>" +
          (deviceInfo(s)
            ? "<p>" + deviceInfo(s)[0] + " · " + deviceInfo(s)[2] + "</p>"
            : "") +
          Array.from(new Set(q))
            .map(
              (k) =>
                '<div class="report">' +
                tile(foes[k].sprite) +
                '<div><b class="gold">' +
                foes[k].name +
                " × " +
                q.filter((x) => x === k).length +
                "</b><br>" +
                foes[k].info +
                "</div></div>",
            )
            .join("") +
          "<p>敌人入场满 12 秒后，每 5 秒获得 1.5 秒抗控。</p>",
        close,
        "narrow",
      );
      break;
    }
    case "fullscreen":
      fullscreen();
      break;
    case "zoom":
      if (V.isZoomed()) V.resetView();
      else V.pan(0, 0, 1.45);
      updateZoom();
      break;
    case "info":
      if (pickedType && info === i && s.gold >= E.cost(s, i)) action("build");
      else towerPanel(selected, i, true);
      break;
    case "build":
    case "upgrade": {
      if (screen !== "tower" || selected < 0) return;
      const u = s.slots[selected];
      if ((a === "build") === !!u) return;
      if (E.buy(s, selected, u ? u.k : info, i || 0)) {
        let built = s.slots[selected];
        V.effect("build", built, built, "#ffdf71", 62);
        A.sound(u ? "up" : "build");
        close();
        update();
        store();
      }
      break;
    }
    case "target": {
      let t = s.slots[selected];
      t.aim = (t.aim + 1) % 3;
      towerPanel(selected);
      store();
      break;
    }
    case "sell":
      ask(
        "出售该塔，返还 " +
          Math.floor(s.slots[selected].paid * 0.7) +
          " 金币？",
        () => {
          E.sell(s, selected);
          close();
          update();
          store();
        },
        () => towerPanel(selected),
      );
      break;
    case "pick":
      if (E.pick(s, i)) {
        close();
        store();
        update();
        A.sound("up");
      }
      break;
    case "start":
      if (aim !== null) {
        aim = null;
        out.hidden = true;
      } else if (E.start(s)) {
        A.scene(track());
        if (s.queue.some(isBoss)) {
          toast("首领来袭 · " + foes[s.queue.find(isBoss)].name);
        }
        store();
      }
      update();
      break;
    case "cast":
      if (!i && (h === 0 || h === 3)) {
        E.cast(s, i, s.unit, V.effect);
        A.sound("magic");
        aim = null;
        store();
      } else {
        aim = aim === i ? null : i;
        if (aim !== null) toast("点选目标区域");
      }
      update();
      break;
  }
}
document.addEventListener("pointerdown", () => A.unlock(p), { passive: true });
document.onclick = (e) => {
  if (e.target === layer && homePanels.has(screen)) {
    back();
    return;
  }
  const btn = e.target.closest("button");
  if (!btn || btn.disabled || !btn.isConnected) return;
  action(btn.dataset.a);
};
document.onkeydown = (e) => {
  if (e.key === "Escape" && !fullscreenElement()) {
    if (screen) back?.();
    else if (s) pause();
  }
};
const fingers = new Map();
let dragging = false;
function clearGesture() {
  fingers.clear();
  dragging = false;
}
const gap = () => {
  const [a, b] = fingers.values();
  return Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
};
// Track motion in screen pixels, independently of the game camera and pixel ratio.
canvas.onpointerdown = (e) => {
  if (e.button !== 0 || !s || (screen && screen !== "tower")) return;
  if (!fingers.size) dragging = false;
  fingers.set(e.pointerId, e);
  if (fingers.size > 1) dragging = true;
  if (canvas.hasPointerCapture?.(e.pointerId) === false)
    canvas.setPointerCapture(e.pointerId);
};
canvas.onpointermove = (e) => {
  const prev = fingers.get(e.pointerId);
  if (!prev) return;
  let dx = e.clientX - prev.clientX,
    dy = e.clientY - prev.clientY;
  if (!dragging && Math.hypot(dx, dy) < (e.pointerType === "mouse" ? 6 : 15))
    return;
  dragging = true;
  const old = fingers.size === 2 ? gap() : 0;
  fingers.set(e.pointerId, e);
  if (screen) return;
  if (old) {
    V.pan(0, 0, gap() / old);
    updateZoom();
  } else V.pan(dx, dy);
};
canvas.onlostpointercapture = canvas.onpointercancel = (e) => {
  if (fingers.delete(e.pointerId)) dragging = true;
};
canvas.onpointerup = (e) => {
  const start = fingers.get(e.pointerId);
  if (!start) return;
  fingers.delete(e.pointerId);
  if (dragging || !s || (screen && screen !== "tower")) return;
  if (aim !== null) {
    E.cast(s, aim, V.point(e), V.effect);
    aim = null;
    A.sound("boom");
    store();
    out.hidden = true;
    update();
    return;
  }
  const loc = devicePoint(s);
  if (
    !screen &&
    loc &&
    s.phase === "fight" &&
    E.near(V.point(e), { x: loc[0], y: loc[1] }, 39)
  ) {
    action("device");
    return;
  }
  const i = V.hitPad(s, start) ?? V.hitPad(s, e);
  if (i != null && selected !== i) {
    towerPanel(i);
    A.sound("tap");
  } else if (screen === "tower") close();
};
canvas.onwheel = (e) => {
  e.preventDefault();
  if (screen) return;
  V.pan(0, 0, e.deltaY > 0 ? 0.9 : 1.1);
  updateZoom();
};
window.addEventListener("resize", () => {
  clearGesture();
  positionPanel();
});
let lastDraw = 0,
  prev = 0,
  acc = 0,
  lastSave = 0,
  lastUI = 0,
  slow = 0;
function frame(now) {
  requestAnimationFrame(frame);
  let elapsed = now - prev;
  prev = now;
  if (!s || document.hidden) return;
  if (screen && screen !== "tower" && canvas.width > 0 && now - lastDraw < 100)
    return;
  lastDraw = now;
  if (elapsed > 38 && ++slow > 45) V.quality(true);
  if (!screen && s.phase === "fight") {
    acc += (Math.min(120, elapsed) * speed) / 1000;
    while (acc >= E.dt && s.phase === "fight") {
      E.tick(s, V.effect);
      acc -= E.dt;
    }
    if (s.phase !== "fight") {
      aim = null;
      acc = 0;
      A.scene(track());
      if (["win", "loss"].includes(s.phase)) {
        result();
        return;
      }
      if (s.phase === "pick") choices();
      else toast("第 " + s.wave + " 波守住了 · +" + s.earned + " 金币");
      store();
      update();
    } else {
      if (now - lastSave > 1500) {
        store();
        lastSave = now;
      }
      if (now - lastUI > 120) {
        update();
        lastUI = now;
      }
    }
  }
  V.draw(s, now, selected, aim, info);
}
function suspend() {
  clearGesture();
  if (s && !screen) pause();
  if (s) store();
  A.background();
  prev = performance.now();
  acc = 0;
}
window.onblur = () => {
  if (s && !screen) pause();
};
document.onvisibilitychange = () => {
  if (document.hidden) suspend();
};
window.onpagehide = suspend;
const portrait = matchMedia("(orientation:portrait)");
portrait.addEventListener("change", () => {
  if (portrait.matches && s && !screen) pause();
});
menu();
install();
if (loadError) toast(loadError);
V.loaded
  .then(() => {
    $("#splash").hidden = true;
    requestAnimationFrame(frame);
  })
  .catch(() => {
    $("#splash").innerHTML = "<h2>图像加载失败</h2>" + B("reload", "重新加载");
    $("#splash button").onclick = () => location.reload();
  });
