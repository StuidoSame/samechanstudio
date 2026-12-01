import type { Locale } from "../i18n/types";

/** Self-contained so the pre-paint script and hydrated provider share one resolver. */
export function resolveFontLocale(stored: string | null, languages: readonly string[]): Locale {
  if (stored === "ko" || stored === "en" || stored === "ja" || stored === "zh-CN" || stored === "zh-TW") return stored;
  for (const language of languages) {
    const value = language.trim().replaceAll("_", "-").toLowerCase();
    if (value === "ko" || value.startsWith("ko-")) return "ko";
    if (value === "en" || value.startsWith("en-")) return "en";
    if (value === "ja" || value.startsWith("ja-")) return "ja";
    if (value === "zh-cn" || value === "zh-sg" || value.includes("hans")) return "zh-CN";
    if (value === "zh-tw" || value === "zh-hk" || value === "zh-mo" || value.includes("hant")) return "zh-TW";
  }
  return "ko";
}

export function applyFontLocale(root: { lang: string; dataset: { fontLocale?: string } }, locale: Locale) {
  root.lang = locale;
  root.dataset.fontLocale = locale;
}

export function createFontLocaleInitializationScript(storageKey: string) {
  return `(() => {
    let stored = null;
    try { stored = window.localStorage.getItem(${JSON.stringify(storageKey)}); } catch {}
    const languages = navigator.languages?.length ? navigator.languages : [navigator.language || ""];
    const locale = (${resolveFontLocale.toString()})(stored, languages);
    document.documentElement.lang = locale;
    document.documentElement.dataset.fontLocale = locale;
  })();`;
}
