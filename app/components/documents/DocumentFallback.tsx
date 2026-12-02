"use client";

import { useI18n } from "../../i18n/I18nProvider";
import { getDocumentMessages } from "../../i18n/documentMessages";
import { resolveDocument } from "../../lib/documentContentData";
import { DOCUMENT_APPS, getDocumentUrl, type DocumentWindowType } from "../../lib/documentRegistry";
import { DocumentArticle } from "./DocumentArticle";

/** Complete public HTML remains usable independently of the desktop modules. */
export function DocumentFallback({ type, appId, hidden }: { type: DocumentWindowType; appId: string; hidden: boolean }) {
  const { locale } = useI18n();
  const copy = getDocumentMessages(locale);
  const document = resolveDocument(type, appId, locale);
  const sections = document.status === "available" && (document.type === "privacy" || document.type === "terms") ? document.content.sections : [];
  return <section className="document-fallback" lang={locale} data-document-fallback="" data-document-type={type} hidden={hidden} inert={hidden} aria-hidden={hidden || undefined}>
    <nav className="document-fallback__navigation" aria-label={copy.navigation}>
      {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
      <a href="/">SAME STUDIO</a>
      {(["support", "privacy", "terms"] as const).map(item => <a key={item} href={getDocumentUrl(item, appId)} aria-current={item === type ? "page" : undefined}>{copy[item]}</a>)}
    </nav>
    <details className="document-fallback__applications"><summary>{copy.applications}</summary><ul>{DOCUMENT_APPS.map(app => <li key={app.id}><a href={getDocumentUrl(type, app.id)} aria-current={app.id === appId ? "page" : undefined}>{app.name}</a></li>)}</ul></details>
    <main>
      {sections.length > 0 && <nav className="document-window__contents" aria-label={copy.contents}><strong>{copy.contents}</strong><ol lang={document.sourceLocale ?? undefined}>{sections.map(section => <li key={section.id}><a href={`#${section.id}`}>{section.title}</a></li>)}</ol></nav>}
      <DocumentArticle staticContent document={document} idPrefix="" query="" openFaqIndex={null} onOpenFaqChange={() => {}} onOpenDocument={() => {}} onOpenContact={() => {}} />
    </main>
  </section>;
}
