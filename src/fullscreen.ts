/** Keep the board full-window even on iOS or after native fullscreen exits. */
export function enableFullscreen(stage: HTMLElement) {
  stage.classList.add("is-fullscreen");
  const root = document.documentElement;
  root.classList.add("game-full");
  if (!document.fullscreenEnabled) return;

  // Navigation loses user activation. Wait for a gesture on the game page.
  const gestures = new AbortController();
  function enter(event: Event) {
    if (!event.isTrusted || !navigator.userActivation.isActive) return;
    gestures.abort();
    if (!document.fullscreenElement)
      void root.requestFullscreen().catch(() => {
        // The full-window layout remains available if the browser declines.
      });
  }
  for (const type of ["click", "keydown", "touchend"])
    stage.addEventListener(type, enter, {
      capture: true,
      signal: gestures.signal,
    });
}
