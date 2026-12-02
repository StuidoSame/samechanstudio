// Shared by the pre-paint script and hydration so the first scene never flashes the legacy home.
export function shouldPlayCinematicIntro(view: Window, development: boolean) {
  if (view.location.pathname !== "/") return false;
  // An internal window close/history step stays in this live desktop. A fresh
  // browser document never inherits this ephemeral flag, including reloads.
  if (view.__sameStudioDesktopRouting?.suppressIntro) return false;
  const request = development ? new URLSearchParams(view.location.search).get("intro") : null;
  return request !== "skip";
}

export function createCinematicIntroInitializationScript(development: boolean) {
  return `(() => { try {
    if ((${shouldPlayCinematicIntro.toString()})(window, ${JSON.stringify(development)})) {
      document.documentElement.dataset.cinematicIntro = "true";
      window.setTimeout(() => {
        if (!document.querySelector('.cinematic-intro')) delete document.documentElement.dataset.cinematicIntro;
      }, 8000);
    }
  } catch {} })();`;
}
