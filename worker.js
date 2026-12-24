const base = self.registration.scope,
  prefix = "more-last-fortress:" + base + ":",
  name = prefix + version;
async function tell(info) {
  for (let client of await clients.matchAll({ includeUncontrolled: true }))
    if (client.url.startsWith(base)) client.postMessage({ ...info, version });
}
async function valid(response, digest) {
  if (!response?.ok) return false;
  const hash = await crypto.subtle.digest(
    "SHA-256",
    await response.clone().arrayBuffer(),
  );
  return (
    Array.from(new Uint8Array(hash), (b) =>
      b.toString(16).padStart(2, "0"),
    ).join("") === digest
  );
}
async function verify(install) {
  let cache = await caches.open(name),
    done = 0,
    total = Object.keys(files).length;
  try {
    for (let [path, digest] of Object.entries(files)) {
      const url = base + path;
      if (!(await valid(await cache.match(url), digest))) {
        const r = await fetch(url, { cache: "no-store" });
        if (!(await valid(r, digest))) throw Error(path);
        await cache.put(url, r);
        if (!(await valid(await cache.match(url), digest))) throw Error(path);
      }
      await tell({ done: ++done, total });
    }
    if (!install) await tell({ ready: true });
    else if (self.registration.active) await tell({ waiting: true });
  } catch (err) {
    await tell({ error: true });
    throw err;
  }
}
self.addEventListener("install", (e) => e.waitUntil(verify(true)));
self.addEventListener("activate", (e) =>
  e.waitUntil(
    (async () => {
      await clients.claim();
      for (let k of await caches.keys())
        if (k.startsWith(prefix) && k !== name) await caches.delete(k);
      await verify(false);
    })(),
  ),
);
self.addEventListener("message", (e) => {
  if (e.data === "check") e.waitUntil(verify(false));
});
self.addEventListener("fetch", (e) => {
  let url = e.request.url.split("?")[0];
  if (!url.startsWith(base) || e.request.method !== "GET") return;
  let path = url.slice(base.length) || "index.html";
  if (!Object.hasOwn(files, path)) return;
  e.respondWith(
    (async () => {
      const cache = await caches.open(name),
        key = base + path;
      const r = await cache.match(key);
      if (r) return r;
      let next = await fetch(key, { cache: "no-store" });
      if (await valid(next, files[path])) await cache.put(key, next.clone());
      return next;
    })(),
  );
});
