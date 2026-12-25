import { lostBox } from "./icons.js";
import { storm, hidden, devicePoint, deviceInfo } from "./waves.js";
import { maps, locate, pathsFor, routesFor } from "./maps.js";
import { foes, towers, heroes, flying } from "./data.js";
import { stat } from "./engine.js";
import { sound } from "./audio.js";
const canvas = document.querySelector("canvas"),
  ctx = canvas.getContext("2d", { alpha: false });
let world = document.createElement("canvas"),
  c = ctx,
  zoom = 1,
  ox = 0,
  oy = 0,
  terrain = -1,
  fxs = [],
  low = false;
world.width = 1800;
world.height = 900;
const images = {};
export const loaded = Promise.all(
  ["units", "monsters", "lost", ...maps.map((m) => "map" + m.id)].map((n) => {
    let a = (images[n] = new Image());
    a.src = "./assets/" + n + ".webp";
    return a.decode();
  }),
);
export function quality(q) {
  low = q;
}
export const isZoomed = () => zoom > 1.001;
export function resetView() {
  zoom = 1;
  ox = oy = 0;
}
export function reset() {
  resetView();
  fxs = [];
}
export function pan(x, y, z = 1) {
  zoom = Math.min(1.8, Math.max(1, zoom * z));
  let b = canvas.getBoundingClientRect();
  ox = Math.max(
    -500 * (zoom - 1),
    Math.min(500 * (zoom - 1), ox + (x * 1000) / b.width),
  );
  oy = Math.max(
    -250 * (zoom - 1),
    Math.min(250 * (zoom - 1), oy + (y * 500) / b.height),
  );
}
export function padPosition(s, i, b = canvas.getBoundingClientRect()) {
  const [x, y] = maps[s.map].pads[i];
  return {
    x: ((500 + ox + (x - 500) * zoom) * b.width) / 1000,
    y: ((250 + oy + (y - 250) * zoom) * b.height) / 500,
  };
}
export function hitPad(s, e) {
  const b = canvas.getBoundingClientRect(),
    px = e.clientX - b.left,
    py = e.clientY - b.top;
  let best = Infinity,
    index;
  // Extend the hit area up the body of a built tower. Use the nearest base on overlaps.
  const sx = (b.width * zoom) / 1000,
    sy = (b.height * zoom) / 500;
  maps[s.map].pads.forEach((_, i) => {
    const { x, y } = padPosition(s, i, b),
      t = s.slots[i];
    const height = t ? (35 + t.lv * 7) * sy : 0;
    const dx = px - x,
      dy = py - y;
    const dist = Math.hypot(
      dx / Math.max(28, 42 * sx),
      (dy < 0 ? Math.min(0, dy + height) : dy) / Math.max(26, 35 * sy),
    );
    const score = dist + Math.abs(dy) * 0.001;
    if (dist <= 1 && score < best) {
      best = score;
      index = i;
    }
  });
  return index;
}
export function point(e) {
  let b = canvas.getBoundingClientRect();
  return {
    x: 500 + (((e.clientX - b.left) * 1000) / b.width - 500 - ox) / zoom,
    y: 250 + (((e.clientY - b.top) * 500) / b.height - 250 - oy) / zoom,
  };
}
function oval(x, y, w, h, color, edge, l = 2) {
  c.beginPath();
  c.ellipse(x, y, w, h, 0, 0, Math.PI * 2);
  if (color) {
    c.fillStyle = color;
    c.fill();
  }
  if (edge) {
    c.strokeStyle = edge;
    c.lineWidth = l;
    c.stroke();
  }
}
function line(path, col, w) {
  c.beginPath();
  for (let p of path) c.lineTo(...p);
  c.strokeStyle = col;
  c.lineWidth = w;
  c.lineJoin = c.lineCap = "round";
  c.stroke();
}
function text(str, x, y, size = 16, color = "#fff3c2") {
  c.font = "bold " + size + "px sans-serif";
  c.textAlign = "center";
  c.lineWidth = 3;
  c.strokeStyle = "#221827";
  c.strokeText(str, x, y);
  c.fillStyle = color;
  c.fillText(str, x, y);
}
function sprite(i, x, y, w, h = w) {
  if (i >= 24) {
    c.drawImage(images.lost, ...lostBox(i), x - w / 2, y - h, w, h);
    return;
  }
  let id = i >= 16 ? i - 16 : i;
  c.drawImage(
    i >= 16 ? images.monsters : images.units,
    (id % 4) * 256 + 2,
    Math.floor(id / 4) * 256 + 2,
    252,
    252,
    x - w / 2,
    y - h,
    w,
    h,
  );
}
function ground(s) {
  const id = s.map;
  c = world.getContext("2d");
  c.setTransform(1.8, 0, 0, 1.8, 0, 0);
  c.drawImage(images["map" + id], 0, 0, 1000, 500);
  let m = maps[id],
    seed = 1097,
    rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  let colors =
    m.tint ||
    [
      ["#536631", "#b8874f", "#fbdb93", "#e8b66f"],
      ["#557ca2", "#7597ad", "#effbff", "#b1d9e7"],
      ["#3a2433", "#704336", "#e59a62", "#b47154"],
    ][id];
  for (let j = 0; j < 4; j++)
    for (let p of pathsFor(s)) line(p, colors[j], [56, 51, 46, 41][j]);
  for (let route of routesFor(s))
    for (let a of route.parts) {
      for (let i = 0; i < a.len; i += 3 + rand() * 4) {
        let dir = rand() > 0.5 ? -1 : 1,
          u = dir * (rand() > 0.4 ? 23 + rand() * 8 : rand() * 20);
        let x = a.x + (i * a.dx + u * a.dy) / a.len,
          y = a.y + (i * a.dy - u * a.dx) / a.len;
        oval(
          x,
          y,
          rand() * 5 + 1,
          1 + rand() * 2,
          rand() > 0.5 ? "#ffe5b94a" : "#44261229",
        );
        if (Math.abs(u) > 24 && rand() < 0.44) {
          let r = rand() * 4 + 2;
          oval(x, y + 2, r, r * 0.6, "#452e2966");
          oval(x, y, r, r * 0.65, colors[1]);
          oval(x - 1, y - 1, r * 0.7, r * 0.36, colors[2]);
        }
      }
    }
  for (let [x, y] of m.pads) {
    oval(x + 2, y + 6, 37, 23, "#20211b59");
    oval(x, y + 4, 34, 23, "#614233", "#4a3425");
    oval(x, y, 34, 22, "#f6d899", "#694f39");
    oval(x, y, 29, 18, "#926d47", "#fff3bf");
    oval(x, y + 2, 26, 15, "#ba905d");
  }
  c = ctx;
  terrain = pathsFor(s);
}
export function effect(k, a, b, color, r = 0, label = "") {
  if (typeof k === "number")
    sound(k === 0 ? "arrow" : k === 4 ? "boom" : "magic");
  if (fxs.length > (low ? 38 : 105)) return;
  fxs.push({
    k,
    x: a.x,
    y: a.y - 39,
    X: b.x,
    Y: b.y - 15,
    color,
    r,
    label,
    start: performance.now(),
    duration: typeof k === "number" ? 320 : 680,
  });
}
function drawFX(now) {
  fxs = fxs.filter((f) => now - f.start < f.duration);
  for (let { x, y, X, Y, k, color, r, label, start, duration } of fxs) {
    let u = Math.max(0, now - start) / duration,
      progress = Math.min(1, u * 2.3),
      dx = X - x,
      dy = Y - y;
    c.save();
    c.globalAlpha = Math.min(1, (1 - u) * 2);
    if (k === 9 || k === 11) {
      for (let j = 0; j < 3; j++)
        oval(
          X,
          Y,
          10 + ((u * 55 + j * 12) % 54),
          8 + ((u * 34 + j * 8) % 34),
          null,
          color,
          2,
        );
    } else if (k === 10) {
      sprite(
        33,
        x + dx * progress,
        y + dy * progress - 32 * Math.sin(progress * Math.PI),
        30,
      );
      line(
        [
          [x + dx * progress, y + dy * progress - 12],
          [X, Y],
        ],
        color,
        2,
      );
    } else if (k === 3 || k === 6 || k === 8) {
      let path = [[x, y]];
      for (let j = 1; j < 8; j++)
        path.push([
          x + (dx * j) / 8 + (k === 3 ? Math.sin(j * 37 + u * 8) * 10 : 0),
          y + (dy * j) / 8,
        ]);
      path.push([X, Y]);
      line(path, color, 6);
      line(path, "white", 1.8);
    } else if (typeof k === "number" || k === "meteor") {
      let px = x + dx * progress,
        py =
          y + dy * progress - (k === 4 ? 40 * Math.sin(progress * Math.PI) : 0);
      line(
        [
          [px - dx * 0.13, py - dy * 0.13],
          [px, py],
        ],
        color,
        k === 0 ? 2 : 5,
      );
      oval(
        px,
        py,
        k === 0 ? 2 : 6,
        k === 0 ? 2 : 6,
        k === 4 ? "#3a2f31" : "white",
        color,
      );
    } else if (k === "rain" || k === "storm") {
      for (let j = 0; j < 13; j++) {
        let a = X + Math.sin(j * 4) * r * 0.77,
          b = Y + Math.cos(j * 2) * r * 0.72 - 170 * ((u + j * 0.23) % 1);
        line(
          [
            [a - 14, b - 42],
            [a, b],
          ],
          color,
          3,
        );
      }
    }
    if (r)
      oval(X, Y, r * progress, r * progress * 0.77, color + "29", color, 3);
    if (!low)
      for (let i = 0; i < 7; i++) {
        let size = 3 * (1 - u),
          d = (r * 0.8 + 18) * u;
        oval(
          X + Math.cos(i * 7) * d,
          Y + Math.sin(i * 7) * d - 12 * u,
          size,
          size,
          color,
        );
      }
    let title = label || (/^[一-龥]/.test(k) ? k : "");
    if (title) text(title, X, Y - 35 * u, 16, color);
    c.restore();
  }
}
function atmosphere(s, now) {
  const m = maps[s.map],
    a = now / 1000,
    pulse = Math.sin(4 * a),
    time = s.time - s.started;
  const wet = s.map === 5;
  if (wet || s.map === 6) {
    for (let i = 0; i < (low ? 7 : 20); i++) {
      let x = ((i * 113 + a * (wet ? 14 : 33)) % 1140) - 70,
        y = i % 2 ? 485 - i * 2 : 10 + i * 2;
      if (wet) {
        y += Math.sin(x * 0.03 + a * 2) * 7 - (s.wave % 2 ? 0 : 16);
        line(
          [
            [x - 26, y],
            [x - 7, y + 5],
            [x + 11, y + 3],
            [x + 24, y - 2],
          ],
          "#c7ffffa5",
          3,
        );
      } else {
        for (let j = -1; j < 2; j++)
          oval(x + j * 43, y + 6 * Math.abs(j), 45, 20, "#ffe9ff40");
      }
    }
  }
  if (s.phase === "fight" && s.weather && s.weather !== 4) {
    if (storm(s)) {
      const stormColor = ["", "#76dbff30", "#ffc36442", "#446ed43d"][s.weather];
      c.fillStyle = stormColor;
      c.fillRect(0, 0, 1000, 500);
      for (let i = 0; i < (low ? 12 : 38); i++) {
        let x = ((i * 141 + now * 0.14) % 1300) - 150,
          y = (i * 73 + (s.weather === 3 ? now * 0.5 : 0)) % 500;
        if (s.weather === 1) oval(x, y, 132, 33, "#baeaff19");
        else
          line(
            [
              [x, y],
              [
                x + (s.weather === 2 ? 50 : -11),
                y + (s.weather === 2 ? -6 : 19),
              ],
            ],
            s.weather === 2 ? "#ffdb8f99" : "#c9f8ffbb",
            2,
          );
      }
    } else if (time % 12 >= 4 && time % 12 < 6)
      text(["", "幽雾将至", "沙暴将至", "雷雨将至"][s.weather], 500, 81, 18);
  }
  if (s.weather === 4) {
    for (const r of m.routes) {
      let p = { pos: r.length * 0.28 };
      locate(p, r);
      portal(p.x, p.y, pulse);
    }
  }
  for (const i of m.floating || []) {
    let [x, y] = m.pads[i];
    oval(x, y, 39 + pulse, 25, null, "#65ebff", 4);
    text("↑", x + 33, y - 15, 20, "#affaff");
  }
  const point = devicePoint(s);
  if (point) {
    const [x, y] = point,
      ready = s.device <= s.time,
      color = ready ? "#ffde76" : "#a3b8cc";
    oval(x, y, 35 + pulse, 16, "#10275599", color, 3);
    if (s.beaconMax) {
      sprite(28, x, y + 4, 77);
      text(
        (s.challenge === 7 ? "南城 " : "灯塔 ") + s.beacon,
        x,
        y - 73,
        17,
        s.beacon < 7 ? "#ffa473" : color,
      );
    } else {
      sprite(s.map === 4 ? 43 : 25, x, y + 3, 50);
      text(
        ready ? deviceInfo(s)[0] : Math.ceil(s.device - s.time) + "秒",
        x,
        y + 18,
        16,
        color,
      );
    }
  }
  if (s.bot?.until > s.time) sprite(42, s.bot.x, s.bot.y, 50);
}
function portal(x, y, pulse) {
  oval(x, y, 32 + pulse * 4, 19, "#552580ab", "#eba3ff", 4);
  oval(x, y, 20 - pulse * 5, 10, "#302453", "#bb83ff", 2);
}

export function draw(s, now, selected, aim, info) {
  let w = Math.min(
      2200,
      Math.round(canvas.clientWidth * Math.min(2, devicePixelRatio)),
    ),
    h = Math.round((w * canvas.clientHeight) / canvas.clientWidth);
  if (!h || !w) return;
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
  }
  c.setTransform(w / 1000, 0, 0, h / 500, 0, 0);
  c.translate(500 + ox, 250 + oy);
  c.scale(zoom, zoom);
  c.translate(-500, -250);
  if (terrain !== pathsFor(s)) ground(s);
  c.drawImage(world, 0, 0, 1000, 500);
  c.fillStyle =
    "rgba(25,27,91," + (0.16 - 0.16 * Math.cos(s.wave * 0.65)) + ")";
  c.fillRect(0, 0, 1000, 500);
  let pulse = Math.sin(now * 0.004);
  atmosphere(s, now);
  pathsFor(s).forEach((p, i) => {
    let y = p[0][1];
    for (let j = 0; j < 2; j++) {
      let x = 33 + j * 13 + pulse * 4;
      line(
        [
          [x - 7, y - 9],
          [x + 2, y],
          [x - 7, y + 9],
        ],
        "#903d2e",
        6,
      );
      line(
        [
          [x - 7, y - 10],
          [x + 2, y - 1],
          [x - 7, y + 8],
        ],
        "#fff4bd",
        3,
      );
    }
  });
  if (selected >= 0) {
    let [x, y] = maps[s.map].pads[selected],
      t = s.slots[selected];
    let r = stat(s, t || { x, y, lv: 1, k: info, preview: true }).range;
    oval(x, y, r, r, "#e3faff30", "#edffb8");
  }
  oval(914, 275, 74, 31, "#2f231a66");
  sprite(12, 916, 303, 139, 152);
  if (s.hp < s.max * 0.5)
    for (let j = 0; j < 6; j++)
      oval(
        886 + j * 8,
        248 - ((now * 0.08 + j * 53) % 86),
        6 + j,
        10,
        j % 2 ? "#ff982bc9" : "#432f36aa",
      );
  s.slots.forEach((t, i) => {
    let [x, y] = maps[s.map].pads[i];
    if (!t) {
      if (i === selected) {
        oval(x, y, 38, 26, "#ffd46366", "#fff9c6", 4);
        oval(x, y, 42 + pulse * 2, 30 + pulse * 2, null, "#ffc85a", 2);
      }
      let col = i === selected ? "#fff792" : "#fffadd";
      for (let w of [9, 5]) {
        line(
          [
            [x - 9, y],
            [x + 9, y],
          ],
          w === 9 ? "#815334" : col,
          w,
        );
        line(
          [
            [x, y - 9],
            [x, y + 9],
          ],
          w === 9 ? "#815334" : col,
          w,
        );
      }
      return;
    }
    let size = 54 + t.lv * 7;
    if (t.lv > 1)
      oval(
        x,
        y,
        34,
        21,
        null,
        t.evo === 2 ? "#94ffff" : t.lv === 4 ? "#ffdf56" : "#ecf8ff",
        3,
      );
    let recoil = fxs.some((f) => f.k === t.k && f.x === x && now - f.start < 95)
      ? 4
      : 0;
    if (t.lv >= 3)
      for (let sign of [-1, 1]) {
        let bx = x + sign * 29;
        line(
          [
            [bx, y + 3],
            [bx, y - 44],
          ],
          "#513421",
          4,
        );
        line(
          [
            [bx, y + 3],
            [bx, y - 44],
          ],
          "#f7cc6c",
          1.5,
        );
        c.fillStyle =
          t.evo === 2 ? "#37cdde" : t.evo === 1 ? "#ff5939" : "#2651bb";
        c.beginPath();
        c.moveTo(bx, y - 43);
        c.lineTo(bx + sign * (12 + pulse * 2), y - 36);
        c.lineTo(bx, y - 29);
        c.fill();
        oval(bx, y - 45, 3, 3, "#ffdf7e");
      }
    sprite(
      towers[t.k].sprite,
      x,
      y + 8,
      size,
      size + Math.sin(now * 0.006 + i) * 1.4 - recoil,
    );
    if (t.lv === 4)
      text(
        t.evo === 1 ? "✦" : "✧",
        x,
        y - size + 10,
        20,
        t.evo === 1 ? "#ffdd65" : "#9af9ff",
      );
    if (t.jam > s.time) oval(x, y - 20, 32, 34, "#57cfff77", "#99edff");
    for (let j = 0; j < t.lv; j++)
      oval(
        x + (j - (t.lv - 1) / 2) * 10,
        y + 13,
        4,
        4,
        t.evo === 2 ? "#91ffff" : "#ffd64a",
        "#59351a",
      );
    if (t.guard?.until > s.time)
      sprite(t.k === 10 ? 42 : 8, t.guard.x - 19, t.guard.y + 8, 40);
  });
  const u = s.unit;
  oval(u.x, u.y + 4, 23, 10, "#ffd34866", "#ffefa1");
  sprite(heroes[s.hero].sprite, u.x, u.y + 6, 56);
  if (s.shield > s.time) oval(905, 222, 89, 103, "#fffab834", "#ffec90", 4);
  for (let e of s.enemies) {
    let boss = foes[e.k].boss,
      fly = flying(e),
      bob = Math.sin(s.time * 10 + e.pos * 0.02),
      size = boss
        ? 85 * Math.min(1, 0.18 + (s.time - e.born) * 2)
        : e.small
          ? 29
          : e.k === 2
            ? 55
            : 44;
    let x = e.x,
      y = e.y + (fly ? -21 : 6) + bob * (fly ? 6 : 2);
    oval(x, e.y + 5, size * 0.41, size * 0.16, "#2c141b59");
    if (e.dive > s.time) {
      oval(x, e.y, 32 + pulse * 4, 18, "#593718bb", "#ffe059", 4);
      text("！破土", x, e.y - 32, 17);
      continue;
    }
    if (boss && s.time - e.born < 1.5) portal(x, e.y, pulse);
    if (e.jump > s.time) {
      portal(x, e.y, pulse);
      text("跃迁", x, y - 78);
    }
    if (e.elite) oval(x, e.y, 30, 12, null, "#ff8357", 3);
    if (hidden(s, e)) {
      c.globalAlpha = 0.36;
      text("隐", x, y - 60);
    }
    sprite(foes[e.k].sprite, x, y, size, size + (!fly ? bob * 2 : 0));
    c.globalAlpha = 1;
    if (e.ward || e.frozen > s.time || e.slow > s.time)
      oval(
        x,
        y - size * 0.45,
        size * 0.53,
        size * 0.6,
        e.frozen > s.time ? "#75efffc2" : "#86cdff40",
        e.ward ? "#f7c470" : "#84edff",
      );
    if (s.time - e.born > 12 && (s.time - e.born) % 5 < 1.5)
      oval(x, y, size * 0.45, 7, null, "#fbcd72", 2);
    if (e.burn > s.time || e.poison > s.time)
      oval(x, y, size * 0.33, 7, e.poison > s.time ? "#b6ff37aa" : "#ff5417bb");
    let top = y - size - 6;
    c.fillStyle = "#3c2022";
    c.fillRect(x - 18, top, 36, 6);
    c.fillStyle = e.ward ? "#72e5fe" : "#ff6251";
    c.fillRect(x - 17, top + 1, (34 * e.hp) / e.max, 4);
    if (boss && e.cast - s.time < 1.25) {
      oval(x, y, 60 + pulse * 6, 36, "#ff54324a", "#ffce60", 3);
      text("！" + foes[e.k].warning, x, top - 8);
    }
  }
  drawFX(now);
  if (aim !== null && aim !== -1) {
    c.fillStyle = "#10244435";
    c.fillRect(0, 0, 1000, 500);
  }
}
