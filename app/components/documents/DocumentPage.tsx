"use client";

import { useLayoutEffect, useRef, useState } from "react";
import Link from "next/link";
import { useI18n } from "../../i18n/I18nProvider";
import { getDocumentMessages } from "../../i18n/documentMessages";
import { SUPPORTED_LOCALES } from "../../i18n/types";
import { DEFAULT_DOCUMENT_READING, getDocumentUrl, type DocumentReadingState, type DocumentWindowType } from "../../lib/documentRegistry";
import { DocumentWindow } from "./DocumentWindow";
import { DirectPageTransition } from "./DirectPageTransition";
import { installDirectDocumentHistory, writeDirectDocumentPosition } from "./directDocumentHistory";
import "./direct-page.css";

export function DocumentPage({ type, initialAppId = "studio" }: { type: DocumentWindowType; initialAppId?: string }) {
  const { locale, setLocale, messages } = useI18n();
  const copy = getDocumentMessages(locale);
  const [appId, setAppId] = useState(initialAppId);
  const [readings, setReadings] = useState<Record<string, DocumentReadingState>>({ [initialAppId]: { ...DEFAULT_DOCUMENT_READING, mobileList: false } });
  const [restorationKey, setRestorationKey] = useState(0);
  const selectedApp = useRef(appId);
  const latestScroll = useRef(0);
  const lastHistorySnapshot = useRef(0);
  const reading = readings[appId] ?? { ...DEFAULT_DOCUMENT_READING, mobileList: false };
  useLayoutEffect(() => { selectedApp.current = appId; latestScroll.current = reading.scrollTop; }, [appId, reading.scrollTop]);
  useLayoutEffect(() => {
    return installDirectDocumentHistory(window, type, () => {
      const scroller = document.querySelector<HTMLElement>(".document-page .document-window__scroll");
      const scrollTop = scroller && scroller.clientHeight > 0 ? scroller.scrollTop : latestScroll.current;
      return { appId: selectedApp.current, scrollTop };
    }, saved => {
      setAppId(saved.appId);
      setReadings(current => ({ ...current, [saved.appId]: { ...(current[saved.appId] ?? DEFAULT_DOCUMENT_READING), scrollTop: saved.scrollTop, mobileList: false } }));
      setRestorationKey(current => current + 1);
    });
  }, [type]);
  const update = (patch: Partial<DocumentReadingState>) => {
    if (patch.scrollTop !== undefined) {
      latestScroll.current = patch.scrollTop;
      // Native Safari limits history writes. Beforeunload flushes the latest
      // position even when a scroll event arrives inside this throttle window.
      const now = Date.now();
      if (now - lastHistorySnapshot.current >= 400 && writeDirectDocumentPosition(window.history, type, { appId, scrollTop: patch.scrollTop })) lastHistorySnapshot.current = now;
    }
    setReadings(current => ({ ...current, [appId]: { ...(current[appId] ?? DEFAULT_DOCUMENT_READING), ...patch } }));
  };
  const selectApp = (next: string, patch?: Partial<DocumentReadingState>) => {
    const scrollTop = patch?.scrollTop ?? readings[next]?.scrollTop ?? 0;
    selectedApp.current = next;
    latestScroll.current = scrollTop;
    writeDirectDocumentPosition(window.history, type, { appId: next, scrollTop });
    lastHistorySnapshot.current = Date.now();
    setAppId(next);
    setReadings(current => ({ ...current, [next]: { ...(current[next] ?? DEFAULT_DOCUMENT_READING), mobileList: false, ...patch } }));
  };
  return <DirectPageTransition type={type} title={copy[type]}><div className="document-page">
    <header className="document-page__header"><Link href="/" prefetch={false}>SAME STUDIO</Link><nav aria-label={copy.navigation}>{(["support", "privacy", "terms"] as const).map(item => <a key={item} href={getDocumentUrl(item, appId)} aria-current={type === item ? "page" : undefined}>{copy[item]}</a>)}</nav><label>{copy.language}<select value={locale} onChange={event => setLocale(event.target.value as typeof locale)}>{SUPPORTED_LOCALES.map(code => <option key={code} value={code}>{messages.header.languageNames[code]}</option>)}</select></label></header>
    <main className="document-page__surface"><DocumentWindow direct restorationKey={restorationKey} type={type} appId={appId} readingState={reading} onSelectApp={selectApp} onReadingStateChange={update} onOpenDocument={(next, selected = appId) => { window.location.href = getDocumentUrl(next, selected); }} onOpenContact={() => { window.location.href = "mailto:contact@samestudio.kr"; }} /></main>
  </div></DirectPageTransition>;
}
