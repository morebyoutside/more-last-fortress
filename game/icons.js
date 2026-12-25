const paths = {
  arrowBack: "M14 5L7 12L14 19M7 12H21",
  cross: "M6 6L18 18M6 18L18 6",
  expand: "M3 9V3H9 M15 3H21V9 M21 15V21H15 M9 21H3V15",
  shrink: "M9 3V9H3 M21 9H15V3 M15 21V15H21 M3 15H9V21",
  hammer: "M4 21L2 19L12 9L15 12Z M9 6L13 2L22 11L18 15Z",
  zoomIn: "M17 10A7 7 0 1 1 3 10A7 7 0 1 1 17 10 M15 15L22 22M7 10H13M10 7V13",
  zoomOut: "M17 10A7 7 0 1 1 3 10A7 7 0 1 1 17 10 M15 15L22 22M7 10H13",
  crest: "M12 22Q3 18 3 9V5L8 8L12 2L16 8L21 5V9Q21 18 12 22Z M8 12H16M12 9V17",
  swords:
    "M3 2L7 3L19 16L16 19L3 6Z M14 20L21 13M18 18L22 22M13 8L17 3L21 2L21 6L16 11M9 13L5 16L8 19L11 16M3 13L10 20M6 18L2 22",
  loop: "M12 12C9 7 8 7 6 7A5 5 0 1 0 6 17C11 17 13 7 18 7A5 5 0 1 1 18 17Q15 17 12 12Z",
  tech: "M8 21H16M10 18H14M9 15V11L3 6V3H21V6L15 11V15ZM6 6H18M12 3V1",
  book: "M12 6Q7 3 2 5V20Q7 18 12 21Q17 18 22 20V5Q17 3 12 6V21M5 9L9 10M15 10L19 9M5 13L9 14M15 14L19 13",
  cup: "M6 3H18V8Q18 15 12 16Q6 15 6 8ZM6 6H2Q2 12 8 12M18 6H22Q22 12 16 12M12 16V20M7 21H17",
  settings:
    "M10 2H14L15 5L18 6L21 6L23 10L20 12L21 16L18 19L15 18L14 22H10L9 18L6 19L3 16L4 12L1 10L3 6L6 6L9 5ZM16 12A4 4 0 1 1 8 12A4 4 0 1 1 16 12",
  on: "M3 9H7L13 4V20L7 15H3ZM16 8Q21 12 16 16M19 4Q26 12 19 20",
  off: "M3 9H7L13 4V20L7 15H3ZM17 9L23 15M17 15L23 9",
  meteor:
    "M21 2L18 12Q16 22 8 21A7 7 0 0 1 3 10L10 3L9 8ZM7 12Q4 17 10 18L14 14L11 15L12 10Z",
  play: "M6 3L21 12L6 21Z",
  pause: "M8 5V19M16 5V19",
};
export const icon = (k) =>
  '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' +
  paths[k] +
  '"/></svg>';
// Generated atlas uses slightly different cell sizes. Canvas and CSS share the same crops.
const xs = [0, 257, 495, 745, 1004, 1254],
  ys = [0, 246, 487, 714, 954, 1230];
export function lostBox(n) {
  const c = (n - 24) % 5,
    r = Math.floor((n - 24) / 5);
  return [xs[c] + 2, ys[r] + 2, xs[c + 1] - xs[c] - 4, ys[r + 1] - ys[r] - 4];
}
export function tile(n) {
  if (n >= 24) {
    const box = lostBox(n);
    const [x, y, w, h] = box;
    return (
      '<span class="tile lost" style="background-size:' +
      125400 / w +
      "% " +
      125400 / h +
      "%;background-position:" +
      (100 * x) / (1254 - w) +
      "% " +
      (100 * y) / (1254 - h) +
      '%"></span>'
    );
  }
  return (
    '<span class="tile ' +
    (n > 15 ? "mon" : "") +
    '" style="background-position:' +
    ((n % 4) * 100) / 3 +
    "% " +
    (Math.floor((n % 16) / 4) * 100) / (n > 15 ? 1 : 3) +
    '%"></span>'
  );
}
