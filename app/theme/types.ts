export const THEME_STORAGE_KEY = "same-studio-theme-v1";

export const THEMES = ["light", "dark"] as const;

export type Theme = (typeof THEMES)[number];
export const THEME_PREFERENCES = ["light", "dark", "system"] as const;
export type ThemePreference = (typeof THEME_PREFERENCES)[number];
export function isThemePreference(value: unknown): value is ThemePreference {
  return typeof value === "string" && THEME_PREFERENCES.includes(value as ThemePreference);
}

/** This function is serialized into the document head before the first paint. */
export function initializeTheme(view: Window, storageKey: string) {
  let preference: ThemePreference = "system";
  try {
    const stored = view.localStorage.getItem(storageKey);
    if (stored === "light" || stored === "dark" || stored === "system") preference = stored;
  } catch { /* Storage is optional. */ }
  let systemDark = false;
  try { systemDark = view.matchMedia?.("(prefers-color-scheme: dark)").matches ?? false; } catch { /* Use light when unavailable. */ }
  const theme: Theme = preference === "system" ? (systemDark ? "dark" : "light") : preference;
  const root = view.document.documentElement;
  root.dataset.themePreference = preference;
  root.dataset.theme = theme;
  root.style.colorScheme = theme;
  view.document.querySelector('meta[name="theme-color"]')?.setAttribute("content", theme === "dark" ? "#191522" : "#f3eeff");
}

export function isTheme(value: unknown): value is Theme {
  return typeof value === "string" && THEMES.includes(value as Theme);
}
