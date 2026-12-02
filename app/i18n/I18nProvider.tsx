"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useState,
  type Context,
  type ReactNode,
} from "react";
import type { ViteHotContext } from "vite/types/hot.d.ts";
import { applyFontLocale } from "../typography/fontLocale";
import { installFontDiagnostics } from "../typography/fontDiagnostics";
import { persistBrowserLocale, restoreBrowserLocale } from "./locale";
import { formatMessage, getMessages } from "./messages";
import type { Locale, TranslationMessages } from "./types";

type I18nContextValue = {
  locale: Locale;
  messages: TranslationMessages;
  format: typeof formatMessage;
  setLocale: (locale: Locale) => void;
};

const hot = (import.meta as ImportMeta & { hot?: ViteHotContext }).hot;
// Locale/catalog edits can refresh consumers before their provider. Retain
// one context identity across development updates; production creates it once.
const I18nContext =
  (hot?.data.sameStudioI18nContext as Context<I18nContextValue | null> | undefined)
  ?? createContext<I18nContextValue | null>(null);
if (hot) hot.data.sameStudioI18nContext = I18nContext;

export function I18nProvider({ children, initialLocale = "ko" }: { children: ReactNode; initialLocale?: Locale }) {
  const [locale, setLocaleState] = useState(initialLocale);

  useEffect(() => {
    if (process.env.NODE_ENV === "development") return installFontDiagnostics(window, document);
  }, [locale]);

  const applyLocale = useCallback((nextLocale: Locale) => {
    setLocaleState(nextLocale);
    applyFontLocale(document.documentElement, nextLocale);
  }, []);

  const setLocale = useCallback((nextLocale: Locale) => {
    applyLocale(nextLocale);
    persistBrowserLocale(window, document, nextLocale);
  }, [applyLocale]);

  // Hydrate with the SSR locale, then reconcile browser-only preferences before the next paint.
  useLayoutEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- Browser preferences are only available after SSR hydration.
    applyLocale(restoreBrowserLocale(window, document, initialLocale));
  }, [applyLocale, initialLocale]);

  const messages = useMemo(() => getMessages(locale), [locale]);
  const value = useMemo(
    () => ({ locale, messages, format: formatMessage, setLocale }),
    [locale, messages, setLocale],
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n() {
  const value = useContext(I18nContext);

  if (!value) {
    throw new Error("useI18n must be used within I18nProvider");
  }

  return value;
}
