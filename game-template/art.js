import { gear, group, rect, spark, svg, pipe } from "./kit/pixels.js";
const symbol = gear(20, 20, 18) + spark(15, 15, 2);
export const icon = svg(40, 40, rect(0, 0, 40, 40, "#15343d") + symbol);
export const cover = svg(
  100,
  54,
  rect(0, 0, 100, 54, "#173440") + group(30, 7, 1, symbol),
);
export const hero = svg(
  360,
  132,
  rect(0, 0, 360, 132, "#1c3545") +
    group(210, 4, 3, symbol) +
    pipe(0, 123, 360),
);
