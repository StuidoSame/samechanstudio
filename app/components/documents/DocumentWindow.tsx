"use client";

import { useId, useLayoutEffect, useRef } from "react";
import { useI18n } from "../../i18n/I18nProvider";
import { getDocumentMessages } from "../../i18n/documentMessages";
import { getDocumentExperienceMessages } from "../../i18n/documentExperienceMessages";
import { resolveDocument } from "../../lib/documentContentData";
import { DOCUMENT_APPS, type DocumentWindowProps, type DocumentWindowType } from "../../lib/documentRegistry";
import { DocumentArticle } from "./DocumentArticle";
import { DocumentExperience } from "./DocumentExperience";
import "./document-window.css";

export function DocumentWindow({ type, appId, readingState, onSelectApp, onReadingStateChange, onOpenDocument, onOpenContact, visible = true, restorationKey = 0, navigation, onReady }: DocumentWindowProps & { visible?: boolean; restorationKey?: number; navigation?: { key: number; sectionId?: string }; onReady?: (type: DocumentWindowType) => void }) {
  const { locale } = useI18n();
  const copy = getDocumentMessages(locale);
  const experienceCopy = getDocumentExperienceMessages(locale);
  const doc = resolveDocument(type, appId, locale);
  const id = useId().replace(/:/g, "");
  const prefix = `document-${id}-`;
  const scroller = useRef<HTMLDivElement>(null);
  const appliedNavigation = useRef<number | undefined>(undefined);
  const appliedRestoration = useRef(restorationKey);
  const directAnchor = useRef<{ id: string; appId: string; scrollTop: number } | null>(null);
  // null restores a saved position; an empty string intentionally opens the top.
  const pendingNavigation = useRef<string | null>(null);
  const showReader = readingState.view === "reader" || (readingState.view === undefined && appId !== "studio");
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
    if (navigation && navigation.key !== appliedNavigation.current) {
      directAnchor.current = navigation.sectionId ? { id: navigation.sectionId, appId, scrollTop: 0 } : null;
      appliedNavigation.current = navigation.key;
    }
    if (restorationKey !== appliedRestoration.current) {
      directAnchor.current = null;
      appliedRestoration.current = restorationKey;
    }
    const anchor = directAnchor.current;
    if (anchor && anchor.appId === appId) {
      const target = document.getElementById(`${prefix}${anchor.id}`);
      if (target && node.contains(target)) {
        node.scrollTop = Math.max(0, target.getBoundingClientRect().top - node.getBoundingClientRect().top + node.scrollTop - 16);
        anchor.scrollTop = node.scrollTop;
        return;
      }
    }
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
  }, [appId, locale, type, showReader, visible, restorationKey, navigation?.key]);
  useLayoutEffect(() => { onReady?.(type); }, [onReady, type, appId, locale, showReader]);

  const read = (sectionId = "") => {
    directAnchor.current = null;
    if (showReader) navigateReader(sectionId);
    else pendingNavigation.current = sectionId;
    onReadingStateChange({ view: "reader", sectionId: sectionId || undefined, mobileList: false });
  };
  const selectApp = (selected: string) => {
    directAnchor.current = null;
    pendingNavigation.current = null;
    onSelectApp(selected, { view: type === "support" || showReader ? "reader" : "home", mobileList: false });
  };
  const back = () => {
    pendingNavigation.current = "__home";
    if (type === "support" && appId !== "studio") onSelectApp("studio", { view: "home", mobileList: false });
    else onReadingStateChange({ view: "home", mobileList: false });
  };

  return <div className={`document-window document-window--${type}`} lang={locale} data-view={showReader ? "reader" : "home"}>
    {showReader && <div className="document-window__toolbar">
      <button type="button" className="document-window__back" onClick={back}>‹ {type === "support" ? copy.backToApps : experienceCopy.backToOverview}</button>
      <strong>{copy[type]}</strong>
      <label className="document-window__scope"><span>{experienceCopy.scope}</span><select value={doc.app?.id ?? appId} onChange={event => selectApp(event.target.value)}>{!doc.app && <option value={appId}>{copy.missingTitle}</option>}{DOCUMENT_APPS.map(app => <option key={app.id} value={app.id}>{app.name}</option>)}</select></label>
      {type === "support" && doc.status === "available" && doc.app?.kind !== "legacy" && doc.app?.kind !== "upcoming" && <label className="document-window__search"><span className="document-window__sr-only">{copy.search}</span><input type="search" value={readingState.query ?? ""} placeholder={experienceCopy.search} onChange={event => onReadingStateChange({ query: event.target.value })} /></label>}
    </div>}
    <div ref={scroller} className="document-window__scroll" tabIndex={0} onScroll={event => {
      if (!visible || event.currentTarget.clientHeight === 0) return;
      if (directAnchor.current && Math.abs(event.currentTarget.scrollTop - directAnchor.current.scrollTop) > 2) directAnchor.current = null;
      onReadingStateChange(showReader ? { scrollTop: event.currentTarget.scrollTop } : { homeScrollTop: event.currentTarget.scrollTop });
    }}>
      {showReader ? <div className="document-window__reader">
        {sections.length > 0 && <details className="document-window__contents"><summary>{copy.contents}</summary><nav aria-label={copy.contents}><ol lang={doc.sourceLocale ?? undefined}>{sections.map(section => <li key={section.id}><button type="button" aria-current={readingState.sectionId === section.id ? "location" : undefined} onClick={() => read(section.id)}>{section.title}</button></li>)}</ol></nav></details>}
        <DocumentArticle document={doc} idPrefix={prefix} query={readingState.query ?? ""} openFaqIndex={readingState.openFaqIndex ?? null} onOpenFaqChange={index => onReadingStateChange({ openFaqIndex: index })} onOpenDocument={onOpenDocument} onOpenContact={onOpenContact} />
      </div> : <DocumentExperience document={doc} query={readingState.query ?? ""} onQueryChange={query => onReadingStateChange({ query })} onSelectApp={selectApp} onRead={read} onOpenContact={onOpenContact} />}
    </div>
  </div>;
}
