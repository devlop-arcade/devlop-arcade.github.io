// Original pixel primitives. All SVG geometry is in whole drawing units.
export const palette = {
  k: "#100e1a",
  s: "#291d27",
  b: "#633529",
  r: "#a4562f",
  o: "#dc823f",
  g: "#ffba56",
  y: "#ffe391",
  w: "#fff5d4",
  t: "#287482",
  u: "#59d8cd",
  v: "#b8ffef",
  m: "#405063",
  d: "#212938",
};
export const rect = (x, y, w, h, color) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${color}"/>`;
export const svg = (w, h, body) =>
  `<svg xmlns="http://www.w3.org/2000/svg" aria-hidden="true" viewBox="0 0 ${w} ${h}" shape-rendering="crispEdges">${body}</svg>`;
export const group = (x, y, scale, body) =>
  `<g transform="translate(${x} ${y}) scale(${scale})">${body}</g>`;
export function sprite(rows, x = 0, y = 0, s = 1, colors = palette) {
  let shapes = "";
  rows
    .trim()
    .split(/\s+/)
    .forEach((row, i) => {
      for (let j = 0; j < row.length;) {
        let end = j + 1;
        while (row[end] === row[j]) end++;
        if (colors[row[j]]) shapes += rect(j, i, end - j, 1, colors[row[j]]);
        j = end;
      }
    });
  return group(x, y, s, shapes);
}
export function gear(x, y, r, light = "#d48843", dark = "#703826") {
  let body = "";
  for (let j = -16; j <= 16; j++) {
    let row = "";
    for (let i = -16; i <= 16; i++) {
      const d = Math.hypot(i, j),
        angle = Math.atan2(j, i);
      const tooth = Math.cos(12 * angle) > 0.05;
      row +=
        (d > 13 && !tooth) ||
        d > 16 ||
        d < 2.8 ||
        (d > 5 && d < 10 && Math.abs(Math.sin(3 * angle)) > 0.35)
          ? "."
          : (d > 12 && d < 13) ||
              d < 4 ||
              (d >= 10 && d < 11) ||
              (d > 15 && j < 0)
            ? "h"
            : i + j > 5
              ? "b"
              : "a";
    }
    body += row + " ";
  }
  return sprite(body, x - r, y - r, r / 16, {
    h: light,
    a: dark,
    b: "#392630",
  });
}
export const spark = (x, y, s = 1) =>
  sprite("..g.. ..y.. gywyg ..y.. ..g..", x, y, s);
export function pipe(x, y, w) {
  let parts = ["#211522", "#f4af61", "#9c542f", "#743623", "#3b2425", "#171320"]
    .map((c, i) => rect(x, y + i, w, 1, c))
    .join("");
  for (let i = 3; i < w - 3; i += 27)
    parts += sprite(
      "bygrk bgork borkk borkk brbrk brbrk bbbrk bbbbk",
      x + i,
      y - 1,
    );
  return parts;
}
export const trophy = svg(
  18,
  18,
  sprite(`
...kkkkkkkkkkkk...
...kyyyyyyyyyyk...
.kkkywwgggggggkkk.
kgggywygggggoggggk
kg.kgygggggoook.gk
ko.kgygggggoook.ok
.ko.kooggggook.ok.
..kookooggoookok..
....kkroooorkk....
......krrork......
.......kgok.......
.......kyok.......
......kyggok......
....kggggggoook...
...kbbbbbbbbbbbk..
...kyyyyyyyyyygk..
...koooooooooook..
....kkkkkkkkkk....
`),
);
export const emblem = svg(
  40,
  40,
  gear(20, 20, 18, "#ffdb83", "#d47a35") +
    sprite(
      `
......kkkkkkk.....
...kkkgggggggkkk..
..kyyyyyyyyyyyyok.
.kyggggooooggggrok
.kgoookkkkkooogrkk
kookttuuuuuttkrokk
koktuvvvuvvvuutkok
kokuwwtuutwwvutkok
kokuwwtuutwwvutkok
kokuuttuuttuuttkok
kooktttttttttkrok.
.korokkkkkkkorok..
..kbgggggggggrk...
...kkrrkrkrkkk....
.....kkkkkkk......
`,
      2,
      5,
      2,
    ),
);
