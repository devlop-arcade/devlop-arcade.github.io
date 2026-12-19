import "@fontsource-variable/nunito-sans/index.css";
import "@fontsource/jersey-10/latin.css";
import "./style.css";
import { createIcons, House, Gamepad2, Users, Menu, X, Settings, CircleUserRound, Download, Play, ArrowRight, Star, ChevronLeft, } from "lucide";
import { hero, cover, mount } from "../../whack-a-mole/game.js";
import { auth, db, me, init, players, ready, signed, problem } from "./session";
import { supported, subscription, setNotifications } from "./push";
const icons = () => createIcons({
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
        ChevronLeft,
    },
});
const $ = (s) => document.querySelector(s);
const dialog = document.querySelector("dialog");
const path = location.pathname, article = $("article");
const icon = (name) => '<i data-lucide="' + name + '"></i>';
const game = "/whack-a-mole/";
const button = (id, label) => `<button class="action" id="${id}">${label}</button>`;
const close = () => dialog.close();
$("#close").onclick = close;
function modal(title, html) {
    $("dialog [role=alert]").textContent = "";
    $("dialog section").innerHTML = "<h2>" + title + "</h2>" + html;
    if (!dialog.open)
        dialog.showModal();
    icons();
}
function run(fn) {
    $("dialog [role=alert]").textContent = "";
    fn().catch((err) => {
        $("dialog [role=alert]").textContent =
            err.message || "Unable to complete. Please try again.";
    });
}
function account() {
    if (!signed) {
        modal("Sign in", auth
            ? "<p>Use an email magic link to join your friends.</p>" +
                button("login", "Continue with SpacetimeAuth")
            : "<p>Sign-in isn’t configured here yet. You can still play as a guest.</p>");
        if (auth)
            $("#login").onclick = () => run(() => auth.signinRedirect({ state: path }));
        return;
    }
    modal(me() ? "Account" : "Choose a display name", (ready
        ? `<form><label>Display name<input required minlength="2" maxlength="24" autocomplete="nickname"></label><p>Visible to other online players with your current game.</p>${button("save", "Save name")}</form><details><summary>My database identity</summary><code>${db?.identity?.toHexString() ?? ""}</code></details>`
        : "<p>Waiting for connection…</p>") +
        '<button id="logout">Sign out</button>');
    if (ready) {
        const input = document.querySelector("input");
        input.value = me()?.name ?? "";
        $("form").onsubmit = (e) => {
            e.preventDefault();
            run(async () => {
                await db.reducers.setName({ name: input.value });
                close();
            });
        };
    }
    $("#logout").onclick = () => run(async () => {
        try {
            const sub = await subscription();
            if (sub) {
                try {
                    await setNotifications(false);
                }
                catch {
                    await sub.unsubscribe();
                }
            }
        }
        catch {
            /* Always clear the local session, even if push is unavailable. */
        }
        await auth?.removeUser();
        location.replace("/");
    });
}
$("#account").onclick = account;
$("#settings").onclick = () => {
    modal("Settings", `<h3>Notifications on this device</h3><p>${!signed ? "Sign in to manage notifications." : !supported ? "Push unavailable. On iPhone, install and open the Home Screen app." : "Only owner test messages are available."}</p><button role="switch" aria-checked="false" disabled id="push">Notifications off</button>${me()?.canTest ? button("test", "Send test to my devices") : ""}<hr><button id="help">How to install</button>`);
    $("#help").onclick = install;
    if (supported && ready)
        run(async () => {
            const toggle = $("#push");
            const refresh = async () => {
                const on = !!(await subscription());
                toggle.textContent = on ? "Notifications on" : "Notifications off";
                toggle.setAttribute("aria-checked", String(on));
                toggle.disabled = false;
            };
            await refresh();
            toggle.onclick = () => run(async () => {
                toggle.disabled = true;
                try {
                    await setNotifications(toggle.getAttribute("aria-checked") !== "true");
                }
                finally {
                    await refresh();
                }
            });
        });
    if (me()?.canTest)
        $("#test").onclick = () => run(async () => {
            await db.reducers.testPush({});
            $("#test").textContent = "Queued for delivery";
        });
};
function install() {
    modal("Install Devlop Arcade", "<h3>iPhone</h3><p>Open in Safari, tap Share, then Add to Home Screen. Enable Open as Web App if shown.</p><h3>Desktop</h3><p>Choose Install in the address bar or browser menu in Chrome or Edge. In Safari, choose Add to Dock.</p>");
}
$("#install").onclick = install;
function drawer() {
    document.body.classList.toggle("drawer");
    $("#shade").hidden = !document.body.classList.contains("drawer");
}
$("#menu").onclick = $("#shade").onclick = drawer;
document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !$("#shade").hidden)
        drawer();
});
document
    .querySelector(`nav a[href="${path === game ? "/games/" : path}"]`)
    ?.classList.add("active");
const card = `<a class="card" href="${game}"><div class="cover">${cover}</div><div><strong>Whack-a-Mole</strong><small>Arcade</small></div><span>${icon("play")}</span></a>`;
const grid = '<div class="grid">' + card + "</div>";
if (path === "/") {
    article.innerHTML = `<section class="hero"><div class="land">${hero}</div><div class="pitch"><span class="badge">${icon("star")} Featured game</span><h1>Whack-a-Mole</h1><p>30 seconds. How many can you hit?</p><a class="play" href="${game}">${icon("play")}Play now</a></div></section>
 <div class="heading"><h2>Your games</h2><a href="/games/">View all ${icon("arrow-right")}</a></div>${grid}`;
}
else if (path === "/games/")
    article.innerHTML = "<h2>Games</h2>" + grid;
else if (path === game) {
    article.innerHTML = `<a class="back" href="/games/">${icon("chevron-left")} Games</a><div id="board"></div>`;
    mount($("#board"));
}
else if (path === "/callback/")
    article.textContent = auth
        ? "Completing sign-in…"
        : "Sign-in is not configured.";
else if (path !== "/friends/")
    article.innerHTML = '<a href="/">Return home</a>';
let prompted = false;
function update() {
    if (path === "/callback/" && problem)
        article.innerHTML = '<a href="/">Return home</a>';
    const others = players.filter((p) => !p.me);
    $("#status").textContent = navigator.onLine
        ? problem
        : "Offline · Whack-a-Mole works here. Friends and account changes need a connection.";
    $("#account span").textContent =
        me()?.name || (signed ? "Account" : "Sign in");
    $("#count").textContent = others.length ? String(others.length) : "";
    if (ready && !me() && !prompted) {
        prompted = true;
        account();
    }
    if (path === "/friends/") {
        article.innerHTML = "<h2>Friends</h2><p>Everyone online is a friend.</p>";
        if (!signed) {
            article.insertAdjacentHTML("beforeend", button("join", "Sign in"));
            $("#join").onclick = account;
        }
        else if (!others.length)
            article.insertAdjacentHTML("beforeend", ready
                ? "<p>No other players online yet.</p>"
                : "<p>Waiting for connection…</p>");
        for (const p of others) {
            const row = document.createElement("div");
            row.className = "friend";
            const label = document.createElement("strong");
            label.textContent = p.name;
            row.append(label, p.game ? "Whack-a-Mole" : "In the lobby");
            article.append(row);
        }
    }
}
icons();
update();
init(update).catch(() => {
    $("#status").textContent = "Unable to connect. Guest play is available.";
});
window.addEventListener("online", update);
window.addEventListener("offline", update);
if (import.meta.env.PROD &&
    "serviceWorker" in navigator &&
    path !== "/callback/")
    navigator.serviceWorker.register("/sw.js").catch(() => {
        $("#status").textContent = "Offline installation unavailable.";
    });
