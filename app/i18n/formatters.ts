import type { Locale } from "./types";

/** Store snapshots supply ISO dates; retain their source calendar day in every timezone. */
export function formatSourceDate(value: string, locale: Locale): string {
  if (!/^\d{4}-\d{2}-\d{2}(?:T.*)?$/.test(value)) return value;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  if (value.length === 10 && date.toISOString().slice(0, 10) !== value) return value;
  return new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeZone: "UTC" }).format(date);
}

export function formatContentLanguage(language: Locale, locale: Locale): string {
  const scriptLanguage = language === "zh-CN" ? "zh-Hans" : language === "zh-TW" ? "zh-Hant" : language;
  try {
    return new Intl.DisplayNames([locale], { type: "language" }).of(scriptLanguage) ?? language;
  } catch {
    return language;
  }
}
