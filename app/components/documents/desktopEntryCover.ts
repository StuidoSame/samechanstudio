/** Cosmetic only: public HTML is never hidden or made inert by this bootstrap. */
export function bootstrapDesktopEntryCover(host: Window) {
  const doc = host.document;
  const cleanup: Array<() => void> = [];
  let done = false;
  const finish = () => {
    if (done) return;
    done = true;
    while (cleanup.length) { try { cleanup.pop()?.(); } catch { /* Cover cleanup is best effort. */ } }
    doc.documentElement.dataset.desktopEntryCover = "complete";
  };
  try {
    for (const type of ["pointerdown", "keydown", "error", "unhandledrejection"]) {
      host.addEventListener(type, finish, true);
      cleanup.push(() => host.removeEventListener(type, finish, true));
    }
    const deadline = host.setTimeout(finish, 1200);
    cleanup.push(() => host.clearTimeout(deadline));
    host.addEventListener("same-studio:desktop-ready", finish);
    cleanup.push(() => host.removeEventListener("same-studio:desktop-ready", finish));
    doc.documentElement.dataset.desktopEntryCover = "pending";
  } catch { finish(); }
}
export function createDesktopEntryCoverScript() { return `(${bootstrapDesktopEntryCover.toString()})(window);`; }
