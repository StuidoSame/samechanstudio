export const CINEMATIC_INTRO_SESSION_KEY = "same-studio-cinematic-intro-v1";

// Shared by the pre-paint script and hydration so the first scene never flashes the legacy home.
export function shouldPlayCinematicIntro(view: Window, development: boolean) {
  if (view.location.pathname !== "/" || view.location.hash) return false;
  const request = development ? new URLSearchParams(view.location.search).get("intro") : null;
  if (request === "skip") return false;
  if (request === "replay" || request === "full") return true;
  try {
    if (view.sessionStorage.getItem("same-studio-cinematic-intro-v1")) return false;
    const navigation = view.performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined;
    return navigation?.type !== "back_forward";
  } catch {
    return false;
  }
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
