import games from "virtual:games";
import { boardReady, standings, me, ready, signed } from "./session";
import { trophy } from "../kit/pixels.js";
export function leaderboard(
  parent: HTMLElement,
  initial: string,
  account: () => void,
) {
  let selected = games.find((g) => g.id === initial) ?? games[0];
  parent.innerHTML = `<div class="heading"><h2>${trophy}Leaderboards</h2><span class="rule"></span><small>Top 10</small></div>
 <div class="rank-panel"><div class="picker"></div><div class="ranking"><div class="labels"><span>Rank</span><span>Player</span><span>Score</span></div><div class="rows"></div></div></div>`;
  const picker = parent.querySelector(".picker")!;
  const rows = parent.querySelector(".rows")!;
  const buttons = games
    .filter((g) => g.version)
    .map((g) => {
      const b = document.createElement("button");
      b.innerHTML = g.icon + "<span>" + g.name + "</span>";
      b.onclick = () => {
        selected = g;
        render();
      };
      picker.append(b);
      return { g, b };
    });
  let last = "";
  function render() {
    const scores = standings
      .filter((s) => s.game === selected.id)
      .sort((a, b) => a.rank - b.rank);
    const state = JSON.stringify([
      selected.id,
      scores,
      signed,
      ready,
      boardReady,
      navigator.onLine,
    ]);
    if (last === state) return;
    last = state;
    for (const { b, g } of buttons)
      b.setAttribute("aria-pressed", String(g === selected));
    parent.querySelector(".labels span:last-child")!.textContent =
      selected.id === "emberdeep"
        ? "Renown"
        : selected.id === "smack-town"
          ? "Lifetime kills"
          : "Score";
    const selectedButton = buttons.find(({ g }) => g === selected)?.b;
    if (selectedButton && picker.scrollWidth > picker.clientWidth)
      picker.scrollLeft =
        selectedButton.offsetLeft - (picker as HTMLElement).offsetLeft - 10;
    rows.replaceChildren();
    for (const { rank, name, score } of scores) {
      const row = document.createElement("div");
      row.className = "standing";
      for (const value of ["#" + rank, name, score.toLocaleString()]) {
        const cell = document.createElement("span");
        cell.textContent = value;
        row.append(cell);
      }
      rows.append(row);
    }
    if (!scores.length) {
      const empty = document.createElement("p");
      empty.textContent = !navigator.onLine
        ? "Connect to see the rankings."
        : !boardReady
          ? "Waiting for live scores…"
          : "No scores yet. Be the first on the board!";
      rows.append(empty);
    }
    if (!signed && navigator.onLine) {
      const share = document.createElement("button");
      share.className = "share-link";
      share.textContent = "Sign in to share your scores →";
      share.onclick = account;
      rows.append(share);
    }
  }
  render();
  return render;
}
