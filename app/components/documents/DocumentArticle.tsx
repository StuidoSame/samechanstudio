"use client";

import type { MouseEvent } from "react";
import Link from "next/link";
import { getDocumentMessages } from "../../i18n/documentMessages";
import type { Locale } from "../../i18n/types";
import { createSupportCategories, createSupportRequest, type EtcInquiryType } from "../../support/supportInquiries";
import type { ResolvedDocument } from "../../lib/documentContentData";
import { getDocumentAvailability, getDocumentUrl, type DocumentWindowType } from "../../lib/documentRegistry";
import "./document-article.css";

type DocumentArticleProps = {
  staticContent?: boolean;
  document: ResolvedDocument;
  idPrefix: string;
  query: string;
  openFaqIndex: number | null;
  onOpenFaqChange: (index: number | null) => void;
  onOpenDocument: (type: DocumentWindowType, appId?: string) => void;
  onOpenContact: (appId?: string) => void;
};

function makeMailto(subject: string, body: string) {
  return `mailto:contact@samestudio.kr?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

function ArticleHero({
  id,
  uiLocale,
  label,
  title,
  description,
  updated,
  translationReview,
  ariaLabel,
  appName,
  scope,
}: {
  id: string;
  uiLocale: Locale;
  label: string;
  title: string;
  description: string;
  updated?: string;
  translationReview?: string;
  ariaLabel?: string;
  appName?: string;
  scope?: string;
}) {
  return (
    <header className="document-article__hero">
      <div className="document-article__hero-kicker" aria-label={ariaLabel}>
        <span>{label}</span>
        {scope && <span className="document-article__scope" lang={uiLocale}>{scope}</span>}
      </div>
      {appName && <p className="document-article__app-name">{appName}</p>}
      <h1 id={id}>{title}</h1>
      <p className="document-article__description">{description}</p>
      {updated && <p className="document-article__updated">{updated}</p>}
      {translationReview && <p className="document-article__updated" lang={uiLocale}>{translationReview}</p>}
    </header>
  );
}

export function MissingDocumentArticle({ appName, locale, idPrefix = "" }: { appName?: string; locale: Locale; idPrefix?: string }) {
  const copy = getDocumentMessages(locale);
  return (
    <article className="document-article document-article--missing" lang={locale} aria-labelledby={`${idPrefix}document-missing-title`}>
      {appName && <p className="document-article__app-name">{appName}</p>}
      <h1 id={`${idPrefix}document-missing-title`}>{copy.missingTitle}</h1>
      <p>{copy.missingDescription}</p>
    </article>
  );
}

function PrivacyArticle({ document, idPrefix }: {
  document: Extract<ResolvedDocument, { type: "privacy"; status: "available" }>;
  idPrefix: string;
}) {
  const { content } = document;
  const copy = getDocumentMessages(document.requestedLocale);
  const contactMailto = makeMailto(content.contact.subject, "");
  const hasDeleteAccount = document.app?.kind === "studio" || document.app?.id === "evrune";

  return (
    <article className="document-article document-article--privacy" lang={document.sourceLocale ?? undefined} aria-labelledby={`${idPrefix}privacy-title`}>
      <ArticleHero
        id={`${idPrefix}privacy-title`}
        uiLocale={document.requestedLocale}
        label={content.hero.label}
        title={content.hero.title}
        description={content.hero.description}
        updated={content.hero.updated}
        translationReview={document.requestedLocale !== "ko" ? copy.translationReviewUnknown : undefined}
        ariaLabel={content.hero.archiveAriaLabel}
        appName={document.app?.name}
        scope={document.scope === "shared" ? copy.sharedPolicy : undefined}
      />

      <section className="document-article__summary" aria-label={content.contents.navigationLabel}>
        <p className="document-article__contents-label" aria-label={content.contents.mobileLabel}>{content.contents.label}</p>
        <span className="document-article__sr-only">{content.contents.mobileLabel}</span>
        {content.summary.map((item) => (
          <article className="document-article__summary-card" key={item.label}>
            <p className="document-article__eyebrow">{item.label}</p>
            <h2>{item.title}</h2>
            <p>{item.text}</p>
          </article>
        ))}
      </section>

      <div className="document-article__sections">
        {content.sections.map((section) => {
          const sectionId = `${idPrefix}${section.id}`;
          const titleId = `${sectionId}-title`;
          return (
            <section className="document-article__section" key={section.id} id={sectionId} aria-labelledby={titleId}>
              <div className="document-article__section-heading">
                <span className="document-article__section-number">{section.number}</span>
                <div>
                  <p className="document-article__eyebrow">{section.eyebrow}</p>
                  <h2 id={titleId}>{section.title}</h2>
                </div>
              </div>
              <p className="document-article__intro">{section.intro}</p>

              {section.items && (
                <div className="document-article__item-grid">
                  {section.items.map((item) => (
                    <article className="document-article__item" key={`${section.id}-${item.label}`}>
                      <p className="document-article__eyebrow">{item.label}</p>
                      <h3>{item.title}</h3>
                      <p>{item.text}</p>
                    </article>
                  ))}
                </div>
              )}

              {section.paragraphs && (
                <div className="document-article__copy">
                  {section.paragraphs.map((paragraph, index) => <p key={`${section.id}-paragraph-${index}`}>{paragraph}</p>)}
                </div>
              )}

              {section.id === "storage" && hasDeleteAccount && (
                <a className="document-article__inline-link" href="/delete-account/" aria-label={content.deletion.ariaLabel}>
                  {content.deletion.label}
                </a>
              )}

              {section.id === "rights" && (
                <ol className="document-article__rights">
                  {content.rights.map((right, index) => (
                    <li key={`${section.id}-right-${index}`}><span>{String(index + 1).padStart(2, "0")}</span>{right}</li>
                  ))}
                </ol>
              )}

              {section.id === "contact" && (
                <div className="document-article__contact-panel">
                  <h3>{content.contact.heading}</h3>
                  <dl>
                    <div><dt>{content.contact.businessLabel}</dt><dd>{content.contact.business}</dd></div>
                    <div><dt>{content.contact.representativeLabel}</dt><dd>{content.contact.representative}</dd></div>
                    <div><dt>{content.contact.emailLabel}</dt><dd><a href={contactMailto} aria-label={content.contact.emailAriaLabel}>contact@samestudio.kr</a></dd></div>
                    <div><dt>{content.contact.websiteLabel}</dt><dd><Link href="/" aria-label={content.navigation.websiteAriaLabel}>samestudio.kr</Link></dd></div>
                  </dl>
                  <a className="document-article__action" href={contactMailto} aria-label={content.contact.buttonAriaLabel}>
                    {content.contact.button}
                  </a>
                  <p>{content.contact.changeNotice}</p>
                </div>
              )}
            </section>
          );
        })}
      </div>

      <Link className="document-article__back" href="/" aria-label={content.navigation.backAriaLabel}>{content.navigation.back}</Link>
    </article>
  );
}

function TermsArticle({ document, idPrefix, onOpenDocument }: {
  document: Extract<ResolvedDocument, { type: "terms"; status: "available" }>;
  idPrefix: string;
  onOpenDocument: DocumentArticleProps["onOpenDocument"];
}) {
  const { content } = document;
  const copy = getDocumentMessages(document.requestedLocale);
  const supportMailto = makeMailto(content.actions.emailSubject, content.actions.emailBody);
  const privacyHref = getDocumentUrl("privacy", document.app?.id ?? document.appId);
  const openPrivacy = (event: MouseEvent<HTMLAnchorElement>) => {
    if (!idPrefix || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
    event.preventDefault();
    onOpenDocument("privacy", document.app?.id ?? document.appId);
  };

  return (
    <article className="document-article document-article--terms" lang={document.sourceLocale ?? undefined} aria-labelledby={`${idPrefix}terms-title`}>
      <ArticleHero
        id={`${idPrefix}terms-title`}
        uiLocale={document.requestedLocale}
        label={content.hero.label}
        title={content.hero.title}
        description={content.hero.description}
        updated={content.hero.updated}
        translationReview={document.requestedLocale !== "ko" ? copy.translationReviewUnknown : undefined}
        ariaLabel={content.hero.archiveAriaLabel}
        appName={document.app?.name}
        scope={document.scope === "shared" ? copy.sharedPolicy : undefined}
      />

      <section className="document-article__summary" aria-label={content.summary.ariaLabel}>
        <p className="document-article__contents-label">{content.contents.label}</p>
        <span className="document-article__sr-only">{content.contents.navigationLabel}</span>
        {content.summary.items.map((item) => (
          <article className="document-article__summary-card" key={item.label}>
            <p className="document-article__eyebrow">{item.label}</p>
            <h2>{item.title}</h2>
            <p>{item.text}</p>
          </article>
        ))}
      </section>

      <div className="document-article__sections" aria-label={content.contents.detailLabel}>
        {content.sections.map((section, index) => (
          <div className="document-article__section-group" key={section.id}>
            <section className="document-article__section" id={`${idPrefix}${section.id}`} aria-labelledby={`${idPrefix}${section.id}-title`}>
              <div className="document-article__section-heading">
                <span className="document-article__section-number">{section.number}</span>
                <div>
                  <p className="document-article__eyebrow">{section.eyebrow}</p>
                  <h2 id={`${idPrefix}${section.id}-title`}>{section.title}</h2>
                </div>
              </div>
              <div className="document-article__copy">
                {section.paragraphs.map((paragraph, paragraphIndex) => <p key={`${section.id}-paragraph-${paragraphIndex}`}>{paragraph}</p>)}
              </div>
              {section.id === "privacy" && (
                <a className="document-article__inline-link" href={privacyHref} aria-label={content.actions.privacyPolicyAriaLabel} onClick={openPrivacy}>
                  {content.actions.privacyPolicy}
                </a>
              )}
              {section.id === "contact" && (
                <a className="document-article__inline-link" href={supportMailto} aria-label={content.actions.emailSupportAriaLabel}>
                  {content.actions.emailSupport}
                </a>
              )}
            </section>

            {index === 1 && content.quotes[0] && (
              <blockquote className="document-article__quote">
                <p className="document-article__eyebrow">{content.quotes[0].eyebrow}</p>
                <p>{content.quotes[0].text}</p>
              </blockquote>
            )}
            {index === 4 && content.quotes[1] && (
              <blockquote className="document-article__quote">
                <p className="document-article__eyebrow">{content.quotes[1].eyebrow}</p>
                <p>{content.quotes[1].text}</p>
              </blockquote>
            )}
          </div>
        ))}
      </div>

      <Link className="document-article__back" href="/" aria-label={content.actions.backAriaLabel}>{content.actions.back}</Link>
    </article>
  );
}

function SupportArticle({ document, idPrefix, query, openFaqIndex, onOpenFaqChange, onOpenContact, onOpenDocument, staticContent = false }: {
  staticContent?: boolean;
  document: Extract<ResolvedDocument, { type: "support"; status: "available" }>;
  idPrefix: string;
  query: string;
  openFaqIndex: number | null;
  onOpenFaqChange: (index: number | null) => void;
  onOpenContact: DocumentArticleProps["onOpenContact"];
  onOpenDocument: DocumentArticleProps["onOpenDocument"];
}) {
  const support = document.content;
  const copy = getDocumentMessages(document.requestedLocale);
  const app = document.app;
  const isStudioOrLegacy = !app || app.kind === "studio" || app.kind === "legacy";
  const categories = createSupportCategories([]);
  const category: ReturnType<typeof createSupportCategories>[number] = isStudioOrLegacy
    ? categories[categories.length - 1]
    : { id: app.id, name: app.name, icon: app.icon ?? "", kind: "app" };
  const inquiryType: EtcInquiryType = app?.id === "pini" ? "pini" : app?.id === "pepesnap" ? "pepesnap" : "other";
  const { inquiryName, emailHref } = createSupportRequest(category, inquiryType, support);
  const contactOnly = app?.kind === "upcoming" || app?.kind === "legacy";
  const normalizedQuery = query.trim().toLocaleLowerCase(document.requestedLocale);
  const faqItems = contactOnly ? [] : support.faq
    .map((item, index) => ({ item, index }))
    .filter(({ item }) => !normalizedQuery || [item.question, ...item.answer].some((value) => value.toLocaleLowerCase(document.requestedLocale).includes(normalizedQuery)));

  return (
    <article className="document-article document-article--support" lang={document.sourceLocale ?? undefined} aria-labelledby={`${idPrefix}support-title`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {app?.icon && idPrefix && <img className="document-article__app-icon" src={app.icon} alt="" width={62} height={62} decoding="async" />}
      <ArticleHero
        id={`${idPrefix}support-title`}
        uiLocale={document.requestedLocale}
        label={support.hero.label}
        title={support.hero.title}
        description={support.hero.description}
        appName={app?.name}
        scope={document.scope === "shared" ? copy.sharedSupport : undefined}
      />

      <section className="document-article__section" aria-labelledby={`${idPrefix}support-contact-title`}>
        <div className="document-article__section-heading">
          <span className="document-article__section-number">01</span>
          <div><h2 id={`${idPrefix}support-contact-title`}>{support.sections.contact}</h2></div>
        </div>
        <p className="document-article__selected-app">{app?.name ?? app?.id ?? "SAME STUDIO"}</p>
        {!idPrefix && <a className="document-article__action" href={emailHref} aria-label={support.accessibility.emailSupport}>
          {support.actions.emailSupport}
        </a>}
        {idPrefix && (
          <button className="document-article__action" type="button" onClick={() => onOpenContact(app?.id ?? document.appId)}>
            {copy.contact}
          </button>
        )}
        {idPrefix ? <span className="document-article__email">contact@samestudio.kr</span> : <a className="document-article__email" href={emailHref} aria-label={support.accessibility.emailAddress}>contact@samestudio.kr</a>}
        {idPrefix && <nav className="document-article__policy-links" aria-label={copy.navigation}>
          {(["privacy", "terms"] as const).filter(type => getDocumentAvailability(type, app?.id ?? document.appId).available).map(type => <a key={type} href={getDocumentUrl(type, app?.id ?? document.appId)} onClick={event => {
            if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
            event.preventDefault();
            onOpenDocument(type, app?.id ?? document.appId);
          }}>{copy[type]}</a>)}
          {getDocumentAvailability("delete-account", app?.id ?? document.appId).available && <a href={getDocumentUrl("delete-account", app?.id ?? document.appId)}>{copy.deleteAccount}</a>}
        </nav>}
      </section>

      {!contactOnly && (
        <>
          <section className="document-article__section" aria-labelledby={`${idPrefix}support-details-title`}>
            <div className="document-article__section-heading">
              <span className="document-article__section-number">02</span>
              <div><h2 id={`${idPrefix}support-details-title`}>{support.sections.details}</h2></div>
            </div>
            {isStudioOrLegacy && <p className="document-article__intro">{support.etc.description}</p>}
            <div className="document-article__support-details" aria-label={support.accessibility.form}>
              <div><span>{isStudioOrLegacy ? support.etc.inquiryType : support.fields.appName}</span><strong>{inquiryName}</strong>{!isStudioOrLegacy && <small>{support.examples.appName}</small>}</div>
              <div><span>{support.fields.device}</span><small>{support.examples.device}</small></div>
              <div><span>{support.fields.osVersion}</span><small>{support.examples.osVersion}</small></div>
              <div><span>{support.fields.message}</span><small>{support.examples.message}</small></div>
            </div>
          </section>

          <aside className="document-article__response" aria-labelledby={`${idPrefix}support-response-title`}>
            <h2 id={`${idPrefix}support-response-title`}>{support.sections.responseTime}</h2>
            {support.responseLines.map((line, index) => <p key={`response-${index}`}>{line}</p>)}
          </aside>

          <section className="document-article__section" id={`${idPrefix}support-faq`} aria-labelledby={`${idPrefix}support-faq-title`}>
            <div className="document-article__section-heading">
              <span className="document-article__section-number">03</span>
              <div><h2 id={`${idPrefix}support-faq-title`}>{support.sections.faq}</h2></div>
            </div>
            {faqItems.length === 0 ? (
              <p className="document-article__no-results" role="status">{copy.noResults}</p>
            ) : (
              <div className="document-article__faq-list">
                {faqItems.map(({ item, index }) => {
                  const open = openFaqIndex === index;
                  const questionId = `${idPrefix}support-faq-question-${index}`;
                  const panelId = `${idPrefix}support-faq-panel-${index}`;
                  if (staticContent) return <details className="document-article__faq-item" key={item.question}><summary id={questionId}>{item.question}</summary><div>{item.answer.map((paragraph, answerIndex) => <p key={answerIndex}>{paragraph}</p>)}</div></details>;
                  return (
                    <section className="document-article__faq-item" key={item.question}>
                      <h3>
                        <button id={questionId} type="button" aria-expanded={open} aria-controls={panelId} onClick={() => onOpenFaqChange(open ? null : index)}>
                          <span>{item.question}</span><span aria-hidden="true">{open ? "−" : "+"}</span>
                        </button>
                      </h3>
                      <div id={panelId} role="region" aria-labelledby={questionId} aria-hidden={!open} hidden={!open}>
                        {item.answer.map((paragraph, answerIndex) => <p key={`answer-${answerIndex}`}>{paragraph}</p>)}
                      </div>
                    </section>
                  );
                })}
              </div>
            )}
          </section>
        </>
      )}
    </article>
  );
}

export function DocumentArticle({ document, idPrefix, query, openFaqIndex, onOpenFaqChange, onOpenDocument, onOpenContact, staticContent }: DocumentArticleProps) {
  if (document.status === "missing") return <MissingDocumentArticle appName={document.app?.name} locale={document.requestedLocale} idPrefix={idPrefix} />;
  if (document.type === "support") {
    return <SupportArticle document={document} idPrefix={idPrefix} query={query} openFaqIndex={openFaqIndex} onOpenFaqChange={onOpenFaqChange} onOpenContact={onOpenContact} onOpenDocument={onOpenDocument} staticContent={staticContent} />;
  }
  if (document.type === "privacy") return <PrivacyArticle document={document} idPrefix={idPrefix} />;
  if (document.type === "terms") return <TermsArticle document={document} idPrefix={idPrefix} onOpenDocument={onOpenDocument} />;
  return null;
}
