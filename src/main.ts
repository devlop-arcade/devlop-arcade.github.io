import "@fontsource-variable/nunito-sans/index.css";
import "../kit/theme.css";
import { emblem } from "../kit/pixels.js";
import { leaderboard } from "./leaderboard";
import "./style.css";
import "./fullscreen.css";
import { enableFullscreen } from "./fullscreen";
import {
  createIcons,
  House,
  Gamepad2,
  Users,
  Menu,
  X,
  Settings,
  CircleUserRound,
  Download,
  Play,
  ArrowRight,
  Star,
} from "lucide";
import games from "virtual:games";
import { createSDK } from "./sdk";
import { withLoginLock } from "./login";
import {
  auth,
  db,
  me,
  init,
  players,
  ready,
  signed,
  problem,
  profiles,
  slot,
  switchProfile,
  progressScope,
  progress,
  match,
  sendFrame,
  activity,
  watching,
  joining,
  boardReady,
  worldState,
  arenaState,
  smackLobby,
} from "./session";
import { supported, subscription, setNotifications } from "./push";
const icons = () =>
  createIcons({
    icons: {
      House,
      Gamepad2,
      Users,
      Menu,
      X,
      Settings,
      CircleUserRound,
      Download,
      Play,
      ArrowRight,
      Star,
    },
  });
const $ = (s: string) => document.querySelector<HTMLElement>(s)!;
$("#logo").innerHTML = emblem;
const dialog = document.querySelector("dialog")!;
const path = location.pathname,
  article = $("article");
const icon = (name: string) => '<i data-lucide="' + name + '"></i>';
const game = games.find((g) => g.path === path);
const featured = games.find((g) => g.id === "fruit-wars") ?? games[0];
const button = (id: string, label: string) =>
  `<button class="action arc-cta" id="${id}">${label}</button>`;
const close = () => dialog.close();
$("#close").onclick = close;
function modal(title: string, html: string) {
  $("dialog [role=alert]").textContent = "";
  $("dialog section").innerHTML = "<h2>" + title + "</h2>" + html;
  if (!dialog.open) dialog.showModal();
  icons();
}
function run(fn: () => Promise<unknown>) {
  $("dialog [role=alert]").textContent = "";
  fn().catch((err) => {
    $("dialog [role=alert]").textContent =
      err.message || "Unable to complete. Please try again.";
  });
}
function signIn() {
  run(() =>
    auth!.signinRedirect({
      state: path + location.hash,
      scope: "openid profile email offline_access",
      prompt: "consent",
    }),
  );
}
function account() {
  if (!signed) {
    modal(
      "Sign in",
      auth
        ? "<p>Sign in by email to play with friends. Your nickname, scores and live gameplay will be public.</p>" +
            button("login", "Continue with SpacetimeAuth")
        : "<p>Sign-in isn’t configured here yet. You can still play as a guest.</p>",
    );
    if (auth) $("#login").onclick = signIn;
    return;
  }
  const active = me();
  const creating = !active;
  modal(
    creating ? "Choose a display name" : "Account",
    (ready
      ? `
    ${active ? '<div id="profiles"></div><button id="add">＋ Add profile</button>' : ""}
    <form><label>${active ? "Edit display name" : "Display name"}<input required minlength="2" maxlength="24" autocomplete="nickname"></label>
    <p>Use a nickname. Your name, scores and live gameplay are public.</p>
    ${button("save", "Save name")}</form>
    ${!slot ? "<details><summary>My database identity</summary><code>" + db?.identity?.toHexString() + "</code></details>" : ""}`
      : "<p>Reconnecting automatically…</p>" +
        button("retry-login", "Sign in again")) +
      '<button id="logout">Sign out</button>',
  );
  if (ready) {
    const input = document.querySelector("input")!;
    input.value = active?.name ?? "";
    $("form").onsubmit = (e) => {
      e.preventDefault();
      run(async () => {
        if (slot) await db!.reducers.renameProfile({ slot, name: input.value });
        else await db!.reducers.setName({ name: input.value });
        close();
      });
    };
    if (active) {
      for (const profile of profiles) {
        const row = document.createElement("button");
        row.className = "profile";
        row.setAttribute("aria-pressed", String(profile.slot === slot));
        row.disabled = profile.slot === slot;
        const initial = document.createElement("span");
        initial.textContent = profile.name[0].toUpperCase();
        initial.style.background = ["#6847ef", "#16796d", "#ac3c65", "#96500b"][
          profile.slot % 4
        ];
        const action = document.createElement("small");
        action.textContent = row.disabled ? "✓ Playing" : "Switch";
        row.append(initial, profile.name, action);
        row.onclick = () => run(() => switchProfile(profile.slot));
        $("#profiles").append(row);
      }
      $("#add").onclick = addProfile;
    }
  }
  if (!ready) $("#retry-login").onclick = signIn;
  $("#logout").onclick = () =>
    run(async () => {
      try {
        const sub = await subscription();
        if (sub) {
          try {
            await setNotifications(false);
          } catch {
            await sub.unsubscribe();
          }
        }
      } catch {
        /* Always clear the local session, even if push is unavailable. */
      }
      await withLoginLock(() => auth!.removeUser());
      location.replace("/");
    });
}
function addProfile() {
  modal(
    "Add profile",
    `<form><label>Display name<input required minlength="2" maxlength="24" autocomplete="off"></label>
 <p>Each player gets their own scores and achievements. Everyone sharing this login can switch profiles. Names, scores and gameplay are public. Use a nickname.</p>
 ${button("save", "Create profile")} <button type="button" id="back">Cancel</button></form>`,
  );
  const input = document.querySelector("input")!;
  input.focus();
  $("#back").onclick = account;
  $("form").onsubmit = (e) => {
    e.preventDefault();
    run(async () => {
      await db!.reducers.addProfile({ name: input.value });
      await new Promise((r) => setTimeout(r, 0));
      account();
    });
  };
}
$("#account").onclick = account;
$("#settings").onclick = () => {
  modal(
    "Settings",
    `<h3>Notifications on this device</h3><p>${!signed ? "Sign in to manage notifications." : !supported ? "Push unavailable. On iPhone, install and open the Home Screen app." : "Only owner test messages are available."}</p><button role="switch" aria-checked="false" disabled id="push">Notifications off</button>${me()?.canTest ? button("test", "Send test to my devices") : ""}<hr><button id="help">How to install</button>`,
  );
  $("#help").onclick = install;
  if (supported && ready)
    run(async () => {
      const toggle = $("#push") as HTMLButtonElement;
      const refresh = async () => {
        const on = !!(await subscription());
        toggle.textContent = on ? "Notifications on" : "Notifications off";
        toggle.setAttribute("aria-checked", String(on));
        toggle.disabled = false;
      };
      await refresh();
      toggle.onclick = () =>
        run(async () => {
          toggle.disabled = true;
          try {
            await setNotifications(
              toggle.getAttribute("aria-checked") !== "true",
            );
          } finally {
            await refresh();
          }
        });
    });
  if (me()?.canTest)
    $("#test").onclick = () =>
      run(async () => {
        await db!.reducers.testPush({});
        $("#test").textContent = "Queued for delivery";
      });
};
function install() {
  modal(
    "Install Devlop Arcade",
    "<h3>iPhone</h3><p>Open in Safari, tap Share, then Add to Home Screen. Enable Open as Web App if shown.</p><h3>Desktop</h3><p>Choose Install in the address bar or browser menu in Chrome or Edge. In Safari, choose Add to Dock.</p>",
  );
}
$("#install").onclick = install;
function drawer() {
  document.body.classList.toggle("drawer");
  $("#shade").hidden = !document.body.classList.contains("drawer");
}
$("#menu").onclick = $("#shade").onclick = drawer;
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && !$("#shade").hidden) drawer();
});
for (const link of document.querySelectorAll("nav a"))
  if (link.getAttribute("href") === (game ? "/games/" : path))
    link.classList.add("active");
const grid =
  '<div class="grid">' +
  games
    .map(
      (g) =>
        `<a class="card" href="${g.path}"><div class="cover">${g.cover}</div><div><strong>${g.name}</strong><small>${g.version ? "Arcade" : "Local preview"}</small></div><span>${icon("play")}</span></a>`,
    )
    .join("") +
  "</div>";
let refreshRanking = () => {};
let refreshGame = () => {};
let dispose = () => {};
function snapshot() {
  return {
    match: match(),
    world: worldState(),
    arena: arenaState(),
    player: me() ? { name: me()!.name } : null,
    online: ready && navigator.onLine,
    friends: players
      .filter((p) => !p.me)
      .map(({ name, game }) => ({ name, game })),
  };
}
async function startGame() {
  if (!game) return;
  if (!navigator.onLine && !game.offline) {
    $("#board").textContent = "This game needs an internet connection.";
    window.addEventListener("online", () => void startGame(), { once: true });
    return;
  }
  if (joining && !signed) {
    $("#board").innerHTML = button("signinJoin", "Sign in to join");
    $("#signinJoin").onclick = account;
    return;
  }
  $("#board").replaceChildren();
  const service = createSDK(
    game.id,
    progressScope(),
    snapshot,
    account,
    progress,
    sendFrame,
  );
  const { mount } = await game.load();
  const stop = mount($("#board"), service.sdk);
  refreshGame = service.refresh;
  dispose = () => {
    stop();
    service.dispose();
  };
}
if (path === "/") {
  article.innerHTML = `<section class="hero"><div class="land">${featured.hero}</div><div class="pitch"><span class="badge">${icon("star")} Featured game</span><h1>${featured.name}</h1><p>${featured.description}</p><a class="play arc-cta" href="${featured.path}">${icon("play")}Play now</a></div></section>
 <div id="live-fights"></div><section id="rankings"></section><div class="heading"><h2>Your games</h2><a href="/games/">View all ${icon("arrow-right")}</a></div>${grid}`;
} else if (path === "/games/") article.innerHTML = "<h2>Games</h2>" + grid;
else if (game) {
  article.innerHTML = `<div class="game-layout" data-game="${game.id}"><div id="game-stage">
    <button id="arcade-menu" aria-label="Arcade menu and friends" aria-haspopup="dialog">${icon("menu")}</button>
    <div id="board"></div></div></div>`;
  const panel = document.createElement("dialog");
  panel.id = "arcade-panel";
  panel.className = "game-layout";
  panel.setAttribute("aria-label", "Arcade menu");
  panel.innerHTML =
    '<div class="panel-actions"><a href="/">Back to hub</a><a href="/games/">Games</a><button aria-label="Return to game" autofocus>' +
    icon("x") +
    '</button></div><section id="game-friends"></section><section id="rankings"></section>';
  document.body.append(panel);
  panel.querySelector("button")!.onclick = () => panel.close();
  panel.querySelector(".panel-actions")!.after($("#tools"));
  $("#arcade-menu").onclick = () => panel.showModal();
  enableFullscreen($("#game-stage"));
  window.addEventListener("pagehide", () => dispose(), { once: true });
} else if (path === "/callback/")
  article.textContent = auth
    ? "Completing sign-in…"
    : "Sign-in is not configured.";
else if (path !== "/friends/")
  article.innerHTML = '<a href="/">Return home</a>';
if ($("#rankings"))
  refreshRanking = leaderboard(
    $("#rankings"),
    game?.id ?? featured.id,
    account,
  );
let prompted = false;
function update() {
  refreshGame();
  refreshRanking();
  if (path === "/callback/" && problem)
    article.innerHTML = '<a href="/">Return home</a>';
  const others = activity.filter((p) => !p.mine || p.mySlot !== slot);
  $("#status").textContent = navigator.onLine
    ? problem
    : "Offline · Available here: " +
      (games
        .filter((g) => g.offline)
        .map((g) => g.name)
        .join(", ") || "No games") +
      ". Friends and account changes need a connection.";
  $("#account span").textContent =
    me()?.name || (signed ? (ready ? "Account" : "Reconnecting…") : "Sign in");
  const fights = $("#live-fights");
  if (fights) {
    fights.replaceChildren();
    const spec = games.find((g) => g.id === "smack-town");
    if (spec)
      for (const host of others.filter(
        (p) => p.game === spec.id && p.room === p.seat && smackLobby(p.room),
      )) {
        const row = document.createElement("div");
        row.className = "friend";
        const title = document.createElement("strong");
        title.textContent = host.name + " · SmackTown";
        row.append(title);
        const size = activity.filter((p) => p.room === host.room).length;
        row.append(size + "/" + spec.maxPlayers + " fighters");
        for (const action of size < spec.maxPlayers
          ? ["Watch", "Join"]
          : ["Watch"]) {
          const a = document.createElement("a");
          a.textContent = action;
          a.href = spec.path + "#" + action.toLowerCase() + "/" + host.room;
          row.append(a);
        }
        fights.append(row);
      }
  }
  $("#count").textContent = others.length ? String(others.length) : "";
  $("#account").setAttribute(
    "aria-label",
    me() ? "Account, " + me()!.name : signed ? "Account" : "Sign in",
  );
  $("#account").dataset.initial = me()?.name[0].toUpperCase() ?? "";
  if (ready && !me() && !prompted) {
    prompted = true;
    account();
  }
  const friends = game ? $("#game-friends") : article;
  if (game || path === "/friends/") {
    friends.innerHTML =
      "<h2>Friends</h2><p>Everyone online is a friend. Watch a game or join an open match.</p>";
    if (!signed && !game) {
      friends.insertAdjacentHTML("beforeend", button("join", "Sign in"));
      $("#join").onclick = account;
    }
    if (!others.length)
      friends.insertAdjacentHTML(
        "beforeend",
        boardReady
          ? "<p>No other players online yet.</p>"
          : "<p>Waiting for connection…</p>",
      );
    for (const p of others) {
      const row = document.createElement("div");
      row.className = "friend";
      const label = document.createElement("strong");
      label.textContent = p.name;
      const spec = games.find((g) => g.id === p.game);
      row.append(label, spec?.name ?? "In the lobby");
      if (spec && p.room && (spec.id !== "smack-town" || smackLobby(p.room))) {
        const action = (text: string) => {
          const link = document.createElement("a");
          link.href = spec.path + "#" + text.toLowerCase() + "/" + p.room;
          link.textContent = text;
          row.append(link);
        };
        action("Watch");
        if (
          spec.id === "emberdeep" ||
          activity.filter((m) => m.room === p.room).length <
            (spec.id === "fruit-wars"
              ? (db?.db.fruitRooms.room.find(p.room)?.capacity ?? 0)
              : spec.maxPlayers)
        )
          action("Join");
      }
      friends.append(row);
    }
  }
}
icons();
update();
init(update)
  .then(startGame)
  .catch(() => {
    $("#status").textContent = "Unable to connect. Guest play is available.";
  });
window.addEventListener("online", update);
window.addEventListener("offline", update);
if (
  import.meta.env.PROD &&
  "serviceWorker" in navigator &&
  path !== "/callback/"
)
  navigator.serviceWorker.register("/sw.js").catch(() => {
    $("#status").textContent = "Offline installation unavailable.";
  });
