import "./style.css";
import { icon } from "./art.js";
// Starter loop. The SDK gives each participant a separate numeric frame.
export function mount(root, arcade) {
  root.innerHTML = `<section class="game-template arc-panel">${icon}<h2 class="arc-title">game-template</h2><output class="arc-display"></output><button class="arc-cta">Wind gear</button></section>`;
  const button = root.querySelector("button");
  const output = root.querySelector("output");
  let points = 0;
  const draw = ({ match } = {}) => {
    button.hidden = !!(match?.watching || match?.ended);
    button.disabled = button.hidden;
    output.textContent = match?.ended
      ? "Match ended"
      : match?.members.length
        ? match.members
            .map((p) => p.name + " · " + (p.values[0] ?? 0))
            .join("\n")
        : "Score " + points;
  };
  const stop = arcade?.subscribe(draw);
  if (!arcade) draw();
  button.onclick = () => {
    if (button.disabled) return;
    points++;
    arcade?.scores.submit(points);
    arcade?.sendFrame([points]);
    if (points === 5) arcade?.achievements.unlock("five-turns");
    draw(arcade?.session());
  };
  return () => {
    stop?.();
    button.onclick = null;
  };
}
