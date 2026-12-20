// Only used by the isolated arcade edition. Never gets auth credentials.
(() => {
  const send = (data) => parent.postMessage(data, "*");
  addEventListener("message", ({ source, data: m }) => {
    if (source !== parent || !m) return;
    if (window.arcade) {
      if (m.type === "init") Object.assign(arcade.initial, m);
      if (m.type === "update" || m.type === "init") {
        Object.assign(arcade.initial, { lobby: m.lobby, frame: m.frame });
        arcade.update?.(m);
      }
      return;
    }
    if (m.type !== "init") return;
    const store = m.store;
    const save = () => send({ type: "store", store });
    window.arcadeStore = {
      getItem: (key) => (Object.hasOwn(store, key) ? store[key] : null),
      setItem(key, value) {
        store[key] = String(value);
        save();
      },
      removeItem(key) {
        delete store[key];
        save();
      },
    };
    window.arcade = {
      initial: m,
      send,
      cmd: (op, arg = {}) => send({ type: "cmd", op, arg }),
    };
    const css = document.createElement("style");
    css.textContent =
      '#menu-code,.voice-row,[aria-controls="room-invite"],[aria-controls="menu-social"],#lobby-code,#menu-install,#install-hint,#game-voice,#game-voice-mute{display:none!important}.join-row{display:flex!important}#menu-join{flex:1}';
    document.head.append(css);
    const el = (s) => document.querySelector(s);
    el("#menu-join").textContent = m.authenticated
      ? "Host fight"
      : "Sign in to host";
    el(".join-hint").textContent =
      "Find live fights in Friends. No room codes needed.";
    el(".lobby-panel h2").firstChild.nodeValue = "Fight lobby";
    el(".lobby-panel .tagline").textContent =
      "Friends can join here from the arcade.";
    el("#builder-name").readOnly = true;
    if (m.watch) {
      css.textContent +=
        "#lobby-ready,#lobby-start,#lobby-edit,#lobby-leave,#lobby-setup,#game-quit,#game-edit,#touch-layer{display:none!important}";
      document.body.inert = true;
      store["smacktown.helped"] = "1";
    }
    const script = document.createElement("script");
    script.src = "client.js";
    document.body.append(script);
  });
  send({ type: "sm-ready" });
})();
