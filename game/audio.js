let ctx,
  music,
  effects,
  current,
  track = "menu",
  pending = {},
  pool = {},
  last = 0,
  active = 0;
const names =
  "menu battle boss voyage invasion relic arrow magic boom up build tap win loss".split(
    " ",
  );
export function volume(p) {
  if (!ctx) return;
  music.gain.value = p.mute ? 0 : p.music;
  effects.gain.value = p.mute ? 0 : p.sfx;
}
export function unlock(p) {
  try {
    if (!ctx) {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      music = ctx.createGain();
      effects = ctx.createGain();
      music.connect(ctx.destination);
      effects.connect(ctx.destination);
      volume(p);
    }
    ctx.resume().catch(() => {});
    for (let n of names)
      if (!pool[n] && !pending[n]) {
        pending[n] = fetch("./assets/" + n + ".mp3")
          .then((r) => r.arrayBuffer())
          .then((b) => ctx.decodeAudioData(b))
          .then((b) => {
            pool[n] = b;
            if (track === n) scene(n);
          })
          .catch(() => {
            pending[n] = null;
          });
      }
  } catch {}
}
export function scene(n) {
  if (track !== n && current) {
    current.stop();
    current.disconnect();
    current = null;
  }
  track = n;
  if (current || !pool[n]) return;
  current = ctx.createBufferSource();
  current.buffer = pool[n];
  current.loop = true;
  current.connect(music);
  current.start();
}
export function sound(n) {
  if (!pool[n] || active >= 10) return;
  if (["arrow", "magic", "boom"].includes(n)) {
    if (ctx.currentTime - last < 0.11) return;
    last = ctx.currentTime;
  }
  const a = ctx.createBufferSource();
  a.buffer = pool[n];
  a.connect(effects);
  a.onended = () => {
    a.disconnect();
    active--;
  };
  a.start();
  active++;
}
export function background() {
  if (ctx) ctx.suspend().catch(() => {});
}
