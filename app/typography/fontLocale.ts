import type { Locale } from "../i18n/types";

export function applyFontLocale(root: { lang: string; dataset: { fontLocale?: string } }, locale: Locale) {
  root.lang = locale;
  root.dataset.fontLocale = locale;
}
