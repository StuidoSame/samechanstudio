import { isLocale, LOCALE_STORAGE_KEY, type Locale } from "./types.ts";

const LOCALE_COOKIE_MAX_AGE = 365 * 24 * 60 * 60;
const LANGUAGE_TAG = /^[a-z]{2,8}(?:-[a-z0-9]{1,8})*$/;
const LANGUAGE_WEIGHT = /^q\s*=\s*(0(?:\.\d{0,3})?|1(?:\.0{0,3})?)$/i;

export function mapBrowserLanguage(language: string): Locale | null {
  const normalized = language.trim().replaceAll("_", "-").toLowerCase();
  if (!LANGUAGE_TAG.test(normalized)) return null;
  const [base, ...subtags] = normalized.split("-");

  if (base === "ko" || base === "en" || base === "ja") return base;
  if (base !== "zh") return null;

  const [scriptOrRegion] = subtags;
  if (scriptOrRegion === "hant" || ["tw", "hk", "mo"].includes(scriptOrRegion)) return "zh-TW";
  return "zh-CN";
}

export function resolveInitialLocale(
  storedLocale: string | null,
  browserLanguages: readonly string[],
): Locale {
  if (isLocale(storedLocale)) {
    return storedLocale;
  }

  for (const language of browserLanguages) {
    const locale = mapBrowserLanguage(language);
    if (locale) {
      return locale;
    }
  }

  return "ko";
}

export function resolveRequestLocale(cookieLocale: string | null, acceptLanguage: string | null): Locale {
  if (isLocale(cookieLocale)) return cookieLocale;

  const preferences: { locale: Locale; weight: number }[] = [];
  for (const entry of acceptLanguage?.split(",") ?? []) {
    const [language, quality, ...extra] = entry.split(";");
    const locale = mapBrowserLanguage(language);
    const weight = quality === undefined ? 1 : Number(LANGUAGE_WEIGHT.exec(quality.trim())?.[1]);
    if (locale && weight > 0 && extra.length === 0) preferences.push({ locale, weight });
  }
  preferences.sort((a, b) => b.weight - a.weight);
  return preferences[0]?.locale ?? "ko";
}

type LocaleBrowser = Pick<Window, "localStorage" | "location" | "navigator">;
type CookieDocument = Pick<Document, "cookie">;

function readLocaleCookie(document: CookieDocument): Locale | null {
  try {
    for (const cookie of document.cookie.split(";")) {
      const [key, value, ...rest] = cookie.trim().split("=");
      if (key === LOCALE_STORAGE_KEY && rest.length === 0 && isLocale(value)) return value;
    }
  } catch {
    // Cookies can be disabled by the browser.
  }
  return null;
}

function writeLocaleCookie(browser: LocaleBrowser, document: CookieDocument, locale: Locale) {
  try {
    const secure = browser.location.protocol === "https:" ? "; Secure" : "";
    document.cookie = `${LOCALE_STORAGE_KEY}=${locale}; Path=/; Max-Age=${LOCALE_COOKIE_MAX_AGE}; SameSite=Lax${secure}`;
  } catch {
    // Browser storage and in-memory locale changes can still work.
  }
}

export function restoreBrowserLocale(browser: LocaleBrowser, document: CookieDocument, initialLocale: Locale): Locale {
  let storedLocale: string | null = null;
  try {
    storedLocale = browser.localStorage.getItem(LOCALE_STORAGE_KEY);
  } catch {
    // Continue with the cookie or browser languages when storage is unavailable.
  }

  const cookieLocale = readLocaleCookie(document);
  if (isLocale(storedLocale)) {
    if (storedLocale !== cookieLocale) writeLocaleCookie(browser, document, storedLocale);
    return storedLocale;
  }

  const { languages, language } = browser.navigator;
  const browserLanguages = languages?.length ? languages : language ? [language] : [];
  if (!cookieLocale && browserLanguages.length === 0) return initialLocale;
  return resolveInitialLocale(cookieLocale, browserLanguages);
}

export function persistBrowserLocale(browser: LocaleBrowser, document: CookieDocument, locale: Locale) {
  try {
    browser.localStorage.setItem(LOCALE_STORAGE_KEY, locale);
  } catch {
    // The cookie can still preserve the preference when local storage is unavailable.
  }
  writeLocaleCookie(browser, document, locale);
}
