"use client";

import { useState } from "react";
import Link from "next/link";
import { useI18n } from "../../i18n/I18nProvider";
import { getDocumentMessages } from "../../i18n/documentMessages";
import { SUPPORTED_LOCALES } from "../../i18n/types";
import { DEFAULT_DOCUMENT_READING, getDocumentUrl, type DocumentReadingState, type DocumentWindowType } from "../../lib/documentRegistry";
import { DocumentWindow } from "./DocumentWindow";
import "./direct-page.css";

export function DocumentPage({ type, initialAppId = "studio" }: { type: DocumentWindowType; initialAppId?: string }) {
  const { locale, setLocale, messages } = useI18n();
  const copy = getDocumentMessages(locale);
  const [appId, setAppId] = useState(initialAppId);
  const [readings, setReadings] = useState<Record<string, DocumentReadingState>>({ [initialAppId]: { ...DEFAULT_DOCUMENT_READING, mobileList: false } });
  const reading = readings[appId] ?? { ...DEFAULT_DOCUMENT_READING, mobileList: false };
  const update = (patch: Partial<DocumentReadingState>) => setReadings(current => ({ ...current, [appId]: { ...(current[appId] ?? DEFAULT_DOCUMENT_READING), ...patch } }));
  return <div className="document-page">
    <header className="document-page__header"><Link href="/">SAME STUDIO</Link><nav aria-label={copy.navigation}>{(["support", "privacy", "terms"] as const).map(item => <a key={item} href={getDocumentUrl(item, appId)} aria-current={type === item ? "page" : undefined}>{copy[item]}</a>)}</nav><label>{copy.language}<select value={locale} onChange={event => setLocale(event.target.value as typeof locale)}>{SUPPORTED_LOCALES.map(code => <option key={code} value={code}>{messages.header.languageNames[code]}</option>)}</select></label></header>
    <main className="document-page__surface"><DocumentWindow direct type={type} appId={appId} readingState={reading} onSelectApp={(next, patch) => { setAppId(next); setReadings(current => ({ ...current, [next]: { ...(current[next] ?? DEFAULT_DOCUMENT_READING), mobileList: false, ...patch } })); }} onReadingStateChange={update} onOpenDocument={(next, selected = appId) => { window.location.href = getDocumentUrl(next, selected); }} onOpenContact={() => { window.location.href = "mailto:contact@samestudio.kr"; }} /></main>
  </div>;
}
