"use client";

import { useId, useLayoutEffect, useRef } from "react";
import { useI18n } from "../../i18n/I18nProvider";
import { getDocumentMessages } from "../../i18n/documentMessages";
import { resolveDocument } from "../../lib/documentContentData";
import { DOCUMENT_APPS, type DocumentWindowProps } from "../../lib/documentRegistry";
import { DocumentArticle } from "./DocumentArticle";
import "./document-window.css";

export function DocumentWindow({ type, appId, readingState, onSelectApp, onReadingStateChange, onOpenDocument, onOpenContact, direct = false }: DocumentWindowProps & { direct?: boolean }) {
  const { locale } = useI18n();
  const copy = getDocumentMessages(locale);
  const doc = resolveDocument(type, appId, locale);
  const id = useId().replace(/:/g, "");
  const prefix = direct ? "" : `document-${id}-`;
  const scroller = useRef<HTMLDivElement>(null);
  const firstRender = useRef(true);
  useLayoutEffect(() => {
    const node = scroller.current;
    if (!node) return;
    if (direct && firstRender.current && window.location.hash) {
      firstRender.current = false;
      return;
    }
    firstRender.current = false;
    node.scrollTop = readingState.scrollTop;
    // Restore only when document identity changes, not on every scroll update.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [appId, locale, type]);
  const sections = doc.status === "available" && (doc.type === "privacy" || doc.type === "terms") ? doc.content.sections : [];
  const jump = (sectionId: string) => {
    const target = document.getElementById(`${prefix}${sectionId}`);
    target?.scrollIntoView({ block: "start", behavior: "auto" });
    onReadingStateChange({ sectionId, mobileList: false });
  };
  return <div className="document-window" data-mobile-list={readingState.mobileList !== false}>
    <aside className="document-window__sidebar" aria-label={copy.applications}>
      <h2>{copy.applications}</h2>
      {/* Local official app icons are kept at their source dimensions. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <ul>{DOCUMENT_APPS.map(app => <li key={app.id}><button type="button" aria-current={app.id === doc.app?.id ? "page" : undefined} onClick={() => onSelectApp(app.id)}>{app.icon && <img src={app.icon} width={30} height={30} alt="" loading="lazy" decoding="async" />}<span>{app.name}</span></button></li>)}</ul>
    </aside>
    <div className="document-window__main">
      <div className="document-window__toolbar">
        <button type="button" className="document-window__back" onClick={() => onReadingStateChange({ mobileList: true })}>‹ {copy.backToApps}</button>
        <strong>{copy[type]}</strong>
        {type === "support" && doc.status === "available" && doc.app?.kind !== "legacy" && doc.app?.kind !== "upcoming" && <label className="document-window__search"><span className="document-window__sr-only">{copy.search}</span><input type="search" value={readingState.query ?? ""} placeholder={copy.searchPlaceholder} onChange={event => onReadingStateChange({ query: event.target.value, mobileList: false })} /></label>}
      </div>
      <div ref={scroller} className="document-window__scroll" tabIndex={0} onScroll={event => onReadingStateChange({ scrollTop: event.currentTarget.scrollTop, mobileList: false })}>
        {sections.length > 0 && <details className="document-window__contents"><summary>{copy.contents}</summary><nav aria-label={copy.contents}><ol>{sections.map(section => <li key={section.id}><button type="button" aria-current={readingState.sectionId === section.id ? "location" : undefined} onClick={() => jump(section.id)}>{section.title}</button></li>)}</ol></nav></details>}
        <DocumentArticle document={doc} idPrefix={prefix} query={readingState.query ?? ""} openFaqIndex={readingState.openFaqIndex ?? null} onOpenFaqChange={index => onReadingStateChange({ openFaqIndex: index })} onOpenDocument={onOpenDocument} onOpenContact={onOpenContact} />
      </div>
    </div>
  </div>;
}
