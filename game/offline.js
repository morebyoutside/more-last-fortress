const sw = navigator.serviceWorker;
let waiting = false;
export let offlineText = "准备离线资源…";
function status(text) {
  offlineText = text;
  document
    .querySelectorAll(".offline")
    .forEach((el) => (el.textContent = text));
}
function msg({ data: m }) {
  if (!m?.version) return;
  if (m.waiting) waiting = true;
  if (m.error) status("离线资源校验失败 · 联网重试");
  else if (m.ready || m.waiting)
    status(
      waiting ? "新版本已下载，请关闭所有游戏窗口后重开" : "离线游戏已准备完成",
    );
  else if (m.total) status("离线资源 " + m.done + " / " + m.total);
}
sw?.addEventListener("message", msg);
export async function install() {
  if (!sw) return status("离线安装需要 HTTPS 或本机访问");
  status("校验离线资源…");
  try {
    const reg = await sw.register("./sw.js", {
      scope: "./",
      updateViaCache: "none",
    });
    waiting = !!reg.waiting;
    if (reg.active) {
      if (reg.active.state === "activated") reg.active.postMessage("check");
      else (await sw.ready).active.postMessage("check");
    }
    const worker = reg.installing;
    worker?.addEventListener("statechange", () => {
      if (worker.state === "redundant") status("下载失败 · 点击重试");
    });
  } catch {
    status("离线安装失败 · 联网重试");
  }
}
