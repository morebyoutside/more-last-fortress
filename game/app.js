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
  } catch {
    toast("存储空间不足，请导出存档");
  }
};
const B = (a, name, cls = "", off = false) =>
  `<button data-a="${a}" class="${cls}" ${off ? "disabled" : ""}>${name}</button>`;
const grid = (parts, n = 3) =>
  `<div class="grid" style="--n:${n}">${parts.join("")}</div>`;
const row = (str) => `<div class="row">${str}</div>`;
const hot = (a, name, off) => B(a, name, "hot", off);
const gold = (n) => `<span>◉ ${n}</span>`;
const homePanels = new Set(["tech", "cup", "book", "detail"]);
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
        icon("arrowBack") + (key === "detail" ? "图鉴" : "主城"),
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
 <div class="menu"><div class="logo"><h1>孤城</h1><div class="crest"><h2>最后防线</h2></div><small>LAST FORTRESS</small></div>
 <div class="actions">${hot("campaign", icon("swords") + "战役模式") + B("infinite", icon("loop") + "无尽模式")}</div>
 ${p.run ? B("continue", "▶  继续守城 · " + maps[p.run.map].name + "  第 " + Math.max(1, p.run.wave) + " 波") : ""}</div>
 <div class="deck">${[
   ["tech", "科技"],
   ["book", "图鉴"],
   ["cup", "战绩"],
 ]
   .map(([k, t]) => B(k, icon(k) + t))
   .join("")}</div>
 ${B("offline", '<i></i><span class="offline">' + offlineText + "</span>　V1.0.2")}</div>`;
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
function select() {
  modal(
    "map",
    endless ? "无尽模式 · 选择战场" : "战役模式 · 选择章节",
    grid(
      maps.map((m, i) =>
        B(
          "map:" + i,
          `<div class="cover" style="background-image:url(./assets/map${i}.webp)"></div><strong>${["Ⅰ", "Ⅱ", "Ⅲ"][i]}　${m.name}</strong><small>${i > p.clear ? "通关上一章解锁" : m.paths.length + " 条路线　" + (endless ? "无尽挑战" : "15 波")}</small>`,
          "card",
          i > p.clear,
        ),
      ),
    ) + "<p>黑雾正吞没大陆。守住人类最后的城堡，逐章收复失地。</p>",
  );
}
function prepare() {
  modal(
    "prep",
    maps[map].name,
    `<p>${maps[map].story}</p>${grid(
      heroes.map((u, i) =>
        B(
          "hero:" + i,
          tile(i + 8) +
            "<strong>" +
            u.name +
            "</strong><small>" +
            (S.unlocked(p, i)
              ? u.skill + " · Lv." + (1 + Math.min(5, Math.floor(p.xp[i] / 15)))
              : u.unlock) +
            "</small>",
          "card " + (i === h ? "active" : ""),
          !S.unlocked(p, i),
        ),
      ),
      4,
    )}
 <p>${heroes[h].info}</p>${row(levels.map((l, i) => B("level:" + i, l + (p.difficulty < i ? " · 锁" : ""), d === i ? "active" : "", i > p.difficulty)).join("") + hot("enter", "进入战场　›"))}
 <p>通关当前难度解锁下一档　·　${endless ? "坚持越久，战功越高" : "每五波迎战首领"}</p>`,
    select,
  );
}
function research() {
  const offset =
    screen === "tech" ? layer.querySelector(".dialog-body").scrollTop : 0;
  modal(
    "tech",
    "王城科技 · " + p.merit + " 战功",
    grid(
      tech.map((label, i) => {
        let lv = p.tech[i],
          price = 6 + lv * 6;
        return B(
          "learn:" + i,
          icon(["crest", "cup", "swords", "meteor", "book", "tech"][i]) +
            "<strong>" +
            label +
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
      "<p>每项最高三级，效果从下一局开始生效。战斗结算时按守住的波数、首领和难度发放战功。</p>",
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
              B(
                "detail:" + i,
                tile([i + 8, i >= 8 ? i + 5 : i + 16, i][book]) + o.name,
                "card",
              ),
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
        " / 75 波，每 15 波普攻 +5%"
      : book === 1
        ? "基础生命倍率 " + obj.hp + "　移速 " + obj.v + "　破城 " + obj.hit
        : gold(obj.cost);
  if (book !== 1)
    desc +=
      "<br>攻击 " + obj.dmg + "　间隔 " + obj.cd + " 秒　射程 " + obj.range;
  modal(
    "detail",
    obj.name,
    tile([i + 8, i >= 8 ? i + 5 : i + 16, i][book]) +
      `<p>${obj.info}</p><div class="tips">${desc}</div>`,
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
    <div>成就<strong>${p.medals.length} / 6</strong></div>
    </div>
    <div class="medals">${p.medals.map((name) => "<span>" + icon("cup") + name + "</span>").join("") || "完成首次防守，点亮成就"}</div>
    <div class="history">${p.history.map((r) => `<div class="match">${tile(8 + r.hero)}<span>${maps[r.map].name} · ${levels[r.d]}<small>${heroes[r.hero].name}</small></span><b>${r.endless ? "无尽" : r.won ? "胜利" : "失守"} · ${r.waves} 波</b><strong>${r.points} 分</strong></div>`).join("") || "尚无战斗记录"}</div>`,
  );
}
function help() {
  modal(
    "help",
    "守城指南",
    `<p>点道路旁的 <b class="gold">＋</b>，选塔后点金色「建造」，也可再点一次选中的塔。再点塔可升级、切换目标或出售。第三座起同类塔会减伤。</p>
 <p>点击「迎战」出兵。点英雄技能或陨星，再点地图施放。骑士与祭司直接保护城堡。双指缩放，放大后拖动地图。点放大镜可放大或恢复全景。</p>
 <p>每两波三选一，每五波有首领。弓箭克飞行，魔法破重甲。冰雷定身、焰毒爆燃、光雷加速、重炮碎冰。</p>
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
 ${row(B("export", "导出存档") + B("import", "导入存档") + B("erase", "删除存档", "danger"))}
 <p>数据仅保存在此设备，请定期导出备份。<br>More Game Studio · V1.0.2</p>`,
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
function exportSave() {
  let a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([S.encode(p)], { type: "application/json" }),
  );
  a.download = "Last-Fortress.json";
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
  if (!resume) p.run = E.create(map, h, d, endless, p.tech, p.xp[h]);
  s = p.run;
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
 ${B("cast:0", tile(8 + h) + "<small></small>", "skill") + B("cast:1", icon("meteor") + "<small></small>", "skill")}</div>
 <button id="go" class="hot" data-a="start"></button></div>`;
  update();
  A.scene(s.phase === "fight" && s.wave % 5 === 0 ? "boss" : "battle");
  if (s.phase === "pick") choices();
  else if (p.help) {
    help();
    p.help = false;
  } else if (s.phase === "fight") pause();
  store();
}
function update() {
  $("#hp").textContent = "♥ " + s.hp + "/" + s.max;
  $("#cash").textContent = "◉ " + s.gold;
  $("#wave").textContent =
    "第 " +
    (s.wave + (s.phase === "build" ? 1 : 0)) +
    (s.endless ? "" : "/15") +
    " 波";
  let b = s.enemies.find((e) => e.k >= 8),
    boss = $("#boss");
  boss.hidden = !b;
  const intel = $("#intel");
  intel.hidden = s.phase !== "build";
  if (!intel.hidden) {
    const q = E.roster(s),
      type = q.find((k) => k >= 8) ?? Math.max(...q);
    intel.innerHTML =
      tile(type >= 8 ? type + 5 : type + 16) + " 敌情 · " + q.length + " 只　›";
  }
  if (b) {
    boss.innerHTML = foes[b.k].name + "　" + Math.ceil(b.hp) + "<i></i>";
    boss.style.setProperty("--hp", (100 * b.hp) / b.max + "%");
  }
  let go = $("#go");
  go.hidden = s.phase !== "build" && aim === null;
  go.textContent =
    aim !== null ? "取消瞄准" : (s.wave + 1) % 5 ? "迎战　▶" : "首领战　▶";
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
    `<p>${levels[s.d]}　击败 ${s.kills}　共鸣 ${s.combos} 次</p>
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
    name = t ? towers[t.k].name + "　Lv." + t.lv : "选择防御塔",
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
        towers.map((o, j) =>
          B(
            "info:" + j,
            tile(j) + "<strong>" + o.name + "</strong>" + gold(E.cost(s, j)),
            "card " +
              (k === j ? "active" : "") +
              (s.gold < E.cost(s, j) ? " poor" : ""),
          ),
        ),
        4,
      ) +
      `<div class="spec"><strong>${data.info}</strong><div>${values({ x, y, k, lv: 1, preview: true })}</div>
 ${count >= 2 ? "<small>同类塔伤害降至 " + Math.round(100 * Math.max(0.28, 1 - 0.24 * (count - 1))) + "%</small>" : ""}</div>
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
        html += `<p>${hot("upgrade:" + evo, (evo ? [def.a + " · 强攻", def.b + " · 远射"][evo - 1] : "升级") + "<br><small>" + values({ ...t, lv: t.lv + 1, evo }) + "</small>", s.gold < price)}</p>`;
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
    "迷雾馈赠 · 三选一",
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
  modal(
    "result",
    r.won ? "守城胜利" : r.endless ? "无尽远征结束" : "城堡失守",
    `${tile(8 + h)}<h3>${maps[map].name} · ${levels[d]}</h3>
 <p>守住 ${r.waves} 波　·　击败 ${r.kills}　·　评分 ${r.points}</p>
 <h3>战功 +${r.merit}</h3><p>${r.medals.join("　")}</p>
 ${row(B("home", "返回主城") + hot("again", r.won && map < 2 ? "下一章" : "再次挑战"))}`,
    null,
    "narrow",
  );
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
      if (map < 2 && p.history[0].won) map++;
      menu();
      prepare();
      break;
    case "campaign":
    case "infinite":
      endless = a === "infinite";
      select();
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
      if (p.run)
        ask("开启新战局将覆盖未完成的进度，继续吗？", () => begin(), prepare);
      else begin();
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
              p = S.fresh();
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
        Array.from(new Set(q))
          .map(
            (k) =>
              '<div class="report">' +
              tile(k >= 8 ? k + 5 : k + 16) +
              '<div><b class="gold">' +
              foes[k].name +
              " × " +
              q.filter((x) => x === k).length +
              "</b><br>" +
              foes[k].info +
              "</div></div>",
          )
          .join("") + "<p>敌人入场满 12 秒后，每 5 秒获得 1.5 秒抗控。</p>",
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
        if (s.wave % 5 === 0) {
          A.scene("boss");
          toast("首领来袭 · " + foes[s.queue.find((k) => k >= 8)].name);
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
      A.scene("battle");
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
