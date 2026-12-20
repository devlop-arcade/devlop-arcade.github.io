/** Keep the same game instance and connection while switching displays. */
export function enableFullscreen(stage: HTMLElement) {
  const button = stage.querySelector<HTMLButtonElement>("#game-fullscreen")!;
  const background = document.querySelectorAll<HTMLElement>(
    "body > header,body > aside,#rankings",
  );
  let active = false,
    native = false,
    scroll = 0;
  function display(on: boolean) {
    if (active === on) return;
    if (on) scroll = window.scrollY;
    active = on;
    stage.classList.toggle("is-fullscreen", on);
    document.documentElement.classList.toggle("game-full", on);
    for (const el of background) el.inert = on;
    button.setAttribute("aria-pressed", String(on));
    button.querySelector("span")!.textContent = on
      ? "Exit fullscreen"
      : "Fullscreen";
    if (!on) window.scrollTo({ top: scroll, behavior: "instant" });
  }
  function close() {
    if (document.fullscreenElement === stage)
      void document.exitFullscreen().catch(() => display(false));
    else display(false);
  }
  button.addEventListener("click", () => {
    if (active) return close();
    // Safari on iPhone and installed apps can use the entire available window.
    display(true);
    if (stage.requestFullscreen && document.fullscreenEnabled)
      void stage.requestFullscreen().catch(() => {
        /* Keep the full-window layout. */
      });
  });
  document.addEventListener("fullscreenchange", () => {
    if (document.fullscreenElement === stage) {
      native = true;
      if (!active) close();
    } else if (native) {
      native = false;
      display(false);
    }
  });
  window.addEventListener("keydown", (e) => {
    if (active && e.key === "Escape" && !document.querySelector("dialog[open]"))
      close();
  });
  window.addEventListener("pagehide", () => display(false));
}
