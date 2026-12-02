"use client";

import { useId, useLayoutEffect, useRef } from "react";
import { useI18n } from "../../i18n/I18nProvider";
import { getDocumentMessages } from "../../i18n/documentMessages";
import { getDocumentExperienceMessages } from "../../i18n/documentExperienceMessages";
import { resolveDocument } from "../../lib/documentContentData";
import { DOCUMENT_APPS, type DocumentWindowProps } from "../../lib/documentRegistry";
import { DocumentArticle } from "./DocumentArticle";
import { DocumentExperience } from "./DocumentExperience";
import "./document-window.css";

export function DocumentWindow({ type, appId, readingState, onSelectApp, onReadingStateChange, onOpenDocument, onOpenContact, direct = false, visible = true }: DocumentWindowProps & { direct?: boolean; visible?: boolean }) {
  const { locale } = useI18n();
  const copy = getDocumentMessages(locale);
  const experienceCopy = getDocumentExperienceMessages(locale);
  const doc = resolveDocument(type, appId, locale);
  const id = useId().replace(/:/g, "");
  const prefix = direct ? "" : `document-${id}-`;
  const scroller = useRef<HTMLDivElement>(null);
  const firstRender = useRef(true);
  // null restores a saved position; an empty string intentionally opens the top.
  const pendingNavigation = useRef<string | null>(null);
  const showReader = direct || readingState.view === "reader" || (readingState.view === undefined && appId !== "studio");
  const sections = doc.status === "available" && (doc.type === "privacy" || doc.type === "terms") ? doc.content.sections : [];

  const navigateReader = (sectionId: string) => {
    const node = scroller.current;
    if (!node || !visible) return;
    const target = sectionId ? document.getElementById(`${prefix}${sectionId}`) : node.querySelector<HTMLElement>("h1");
    // Scroll only this document, keeping the surrounding virtual desktop still.
    node.scrollTop = target && sectionId ? Math.max(0, target.getBoundingClientRect().top - node.getBoundingClientRect().top + node.scrollTop - 16) : 0;
    if (target && node.contains(target)) {
      const heading = target.matches("h1, h2, h3") ? target : target.querySelector<HTMLElement>("h1, h2, h3");
      if (heading instanceof HTMLElement) {
        heading.tabIndex = -1;
        heading.focus({ preventScroll: true });
      }
    }
  };

  useLayoutEffect(() => {
    const node = scroller.current;
    if (!node || !visible) return;
    if (direct && firstRender.current && window.location.hash) {
      firstRender.current = false;
      return;
    }
    firstRender.current = false;
    if (pendingNavigation.current !== null && showReader) {
      navigateReader(pendingNavigation.current);
      pendingNavigation.current = null;
    } else {
      node.scrollTop = showReader ? readingState.scrollTop : (readingState.homeScrollTop ?? 0);
      if (pendingNavigation.current === "__home" && !showReader) {
        const heading = node.querySelector<HTMLElement>("h1, h2");
        if (heading) {
          heading.tabIndex = -1;
          heading.focus({ preventScroll: true });
        }
        pendingNavigation.current = null;
      }
    }
    // WebKit resets a display:none scroller to zero. Restore its saved position
    // before the first visible scroll event, including single-window switches.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [appId, locale, type, showReader, visible]);

  const read = (sectionId = "") => {
    if (showReader) navigateReader(sectionId);
    else pendingNavigation.current = sectionId;
    onReadingStateChange({ view: "reader", sectionId: sectionId || undefined, mobileList: false });
  };
  const selectApp = (selected: string) => {
    pendingNavigation.current = null;
    onSelectApp(selected, { view: type === "support" || showReader ? "reader" : "home", mobileList: false });
  };
  const back = () => {
    pendingNavigation.current = "__home";
    if (type === "support" && appId !== "studio") onSelectApp("studio", { view: "home", mobileList: false });
    else onReadingStateChange({ view: "home", mobileList: false });
  };

  return <div className={`document-window document-window--${type}`} data-view={showReader ? "reader" : "home"} data-direct={direct || undefined}>
    {showReader && <div className="document-window__toolbar">
      {!direct && <button type="button" className="document-window__back" onClick={back}>‹ {type === "support" ? copy.backToApps : experienceCopy.backToOverview}</button>}
      <strong>{copy[type]}</strong>
      <label className="document-window__scope"><span>{experienceCopy.scope}</span><select value={doc.app?.id ?? appId} onChange={event => selectApp(event.target.value)}>{!doc.app && <option value={appId}>{appId}</option>}{DOCUMENT_APPS.map(app => <option key={app.id} value={app.id}>{app.name}</option>)}</select></label>
      {type === "support" && doc.status === "available" && doc.app?.kind !== "legacy" && doc.app?.kind !== "upcoming" && <label className="document-window__search"><span className="document-window__sr-only">{copy.search}</span><input type="search" value={readingState.query ?? ""} placeholder={experienceCopy.search} onChange={event => onReadingStateChange({ query: event.target.value })} /></label>}
    </div>}
    <div ref={scroller} className="document-window__scroll" tabIndex={0} onScroll={event => {
      if (!visible || event.currentTarget.clientHeight === 0) return;
      onReadingStateChange(showReader ? { scrollTop: event.currentTarget.scrollTop } : { homeScrollTop: event.currentTarget.scrollTop });
    }}>
      {showReader ? <div className="document-window__reader">
        {sections.length > 0 && <details className="document-window__contents"><summary>{copy.contents}</summary><nav aria-label={copy.contents}><ol>{sections.map(section => <li key={section.id}><button type="button" aria-current={readingState.sectionId === section.id ? "location" : undefined} onClick={() => read(section.id)}>{section.title}</button></li>)}</ol></nav></details>}
        <DocumentArticle document={doc} idPrefix={prefix} query={readingState.query ?? ""} openFaqIndex={readingState.openFaqIndex ?? null} onOpenFaqChange={index => onReadingStateChange({ openFaqIndex: index })} onOpenDocument={onOpenDocument} onOpenContact={onOpenContact} />
      </div> : <DocumentExperience document={doc} query={readingState.query ?? ""} onQueryChange={query => onReadingStateChange({ query })} onSelectApp={selectApp} onRead={read} onOpenContact={onOpenContact} />}
    </div>
  </div>;
}
