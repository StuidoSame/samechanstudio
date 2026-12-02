"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { isTheme, isThemePreference, THEME_STORAGE_KEY, type Theme, type ThemePreference } from "./types";

type ThemeContextValue = {
  theme: Theme;
  preference: ThemePreference;
  setPreference: (preference: ThemePreference) => void;
  setTheme: (theme: Theme) => void;
  toggleTheme: () => void;
};
const ThemeContext = createContext<ThemeContextValue | null>(null);
function updateThemeMetadata(theme: Theme, preference: ThemePreference) {
  document.documentElement.dataset.theme = theme;
  document.documentElement.dataset.themePreference = preference;
  document.documentElement.style.colorScheme = theme;
  document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')?.setAttribute("content", theme === "dark" ? "#191522" : "#f3eeff");
}
function resolveTheme(preference: ThemePreference): Theme {
  if (preference !== "system") return preference;
  try { return window.matchMedia?.("(prefers-color-scheme: dark)").matches ? "dark" : "light"; }
  catch { return "light"; }
}
export function ThemeProvider({ children }: { children: ReactNode }) {
  // The server and first hydration render match. The head bootstrap already sets the
  // actual colors before paint; this state is synchronized after hydration.
  const [theme, setThemeState] = useState<Theme>("light");
  const [preference, setPreferenceState] = useState<ThemePreference>("system");
  const apply = useCallback((next: ThemePreference, persist: boolean) => {
    const resolved = resolveTheme(next);
    setPreferenceState(next);
    setThemeState(resolved);
    updateThemeMetadata(resolved, next);
    if (persist) { try { window.localStorage.setItem(THEME_STORAGE_KEY, next); } catch { /* Memory fallback. */ } }
  }, []);
  const setPreference = useCallback((next: ThemePreference) => apply(next, true), [apply]);
  const setTheme = useCallback((next: Theme) => setPreference(next), [setPreference]);
  const toggleTheme = useCallback(() => setPreference(theme === "dark" ? "light" : "dark"), [setPreference, theme]);
  useEffect(() => {
    const root = document.documentElement;
    const initial = isThemePreference(root.dataset.themePreference) ? root.dataset.themePreference : (isTheme(root.dataset.theme) ? root.dataset.theme : "system");
    const timer = window.setTimeout(() => apply(initial, false), 0);
    return () => window.clearTimeout(timer);
  }, [apply]);
  useEffect(() => {
    if (preference !== "system") return;
    let media: MediaQueryList;
    try { media = window.matchMedia("(prefers-color-scheme: dark)"); } catch { return; }
    const changed = () => apply("system", false);
    media.addEventListener?.("change", changed);
    return () => media.removeEventListener?.("change", changed);
  }, [preference, apply]);
  const value = useMemo(() => ({ theme, preference, setPreference, setTheme, toggleTheme }), [theme, preference, setPreference, setTheme, toggleTheme]);
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}
export function useTheme() {
  const value = useContext(ThemeContext);
  if (!value) throw new Error("useTheme must be used within ThemeProvider");
  return value;
}
