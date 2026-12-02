"use client";

import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { useI18n } from "../../i18n/I18nProvider";
import { getStoreMessages } from "../../i18n/storeMessages";
import { getMessages } from "../../i18n/messages";
import { formatContentLanguage, formatSourceDate } from "../../i18n/formatters";
import type { Locale } from "../../i18n/types";
import { getStoreListing, type StorePlatform } from "../../lib/storeCatalog";
import { getDocumentAvailability } from "../../lib/documentRegistry";
import { getDocumentMessages } from "../../i18n/documentMessages";
import { DocumentLink } from "../documents/DocumentLink";
import "./store-window.css";

const PLATFORMS: StorePlatform[] = ["apple", "google"];
const languageNames = new Map(Object.entries(getMessages("ko").header.languageNames).map(([lang, name]) => [name, lang]));
const escapedLanguageNames = [...languageNames.keys()].map(name => name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
const languageNamesPattern = new RegExp("(" + escapedLanguageNames.join("|") + ")", "u");

function StoreText({ text, locale }: { text: string; locale: Locale | null }) {
  return <p className="store-window__text" lang={locale ?? ""} data-source-locale={locale ?? "unknown"}>
    {text.split(languageNamesPattern).map((part, index) => {
      const lang = languageNames.get(part);
      return lang && lang !== locale ? <span key={index} lang={lang}>{part}</span> : part;
    })}
  </p>;
}

function StoreImage({ src, alt, className, width, height, errorLabel, eager = false }: {
  src: string; alt: string; className: string; width?: number; height?: number; errorLabel: string; eager?: boolean;
}) {
  const [failed, setFailed] = useState(false);
  if (failed) return <span className="store-window__image-error" role="img" aria-label={errorLabel}>{errorLabel}</span>;
  // Store images can originate from the official store or local assets.
  // eslint-disable-next-line @next/next/no-img-element
  return <img className={className} src={src} alt={alt} width={width} height={height} loading={eager ? "eager" : "lazy"} decoding="async" onError={() => setFailed(true)} />;
}

export function StoreWindow({ appId }: { appId: string }) {
  const { locale } = useI18n();
  const copy = getStoreMessages(locale);
  const documentCopy = getDocumentMessages(locale);
  const [platform, setPlatform] = useState<StorePlatform>("apple");
  const [selection, setSelection] = useState<{ index: number; locale: string; platform: StorePlatform } | null>(null);
  const tabRefs = useRef<Partial<Record<StorePlatform, HTMLButtonElement | null>>>({});
  const galleryRef = useRef<HTMLDivElement>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const openerRef = useRef<HTMLButtonElement | null>(null);
  const id = useId();
  const listing = getStoreListing(appId, platform, locale);

  const zoom = selection && selection.locale === locale && selection.platform === platform && listing?.screenshots[selection.index] ? selection.index : null;
  const setZoom = (index: number | null) => setSelection(index === null ? null : { index, locale, platform });

  useEffect(() => {
    const dialog = dialogRef.current;
    if (zoom !== null && dialog && !dialog.open) dialog.showModal();
    if (zoom === null && dialog?.open) { dialog.close(); openerRef.current?.focus({ preventScroll: true }); }
  }, [zoom]);

  const closeZoom = () => {
    setZoom(null);
    requestAnimationFrame(() => openerRef.current?.focus({ preventScroll: true }));
  };
  const selectPlatform = (next: StorePlatform) => {
    setPlatform(next);
    galleryRef.current?.scrollTo({ left: 0 });
  };
  const onTabKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    const index = PLATFORMS.indexOf(platform);
    let next = index;
    if (event.key === "ArrowRight") next = (index + 1) % PLATFORMS.length;
    else if (event.key === "ArrowLeft") next = (index + PLATFORMS.length - 1) % PLATFORMS.length;
    else if (event.key === "Home") next = 0;
    else if (event.key === "End") next = PLATFORMS.length - 1;
    else return;
    event.preventDefault();
    selectPlatform(PLATFORMS[next]);
    tabRefs.current[PLATFORMS[next]]?.focus();
  };
  if (!listing) return null;
  const source = listing.source === "apple-lookup" ? copy.sourceApple : listing.source === "google-public" ? copy.sourceGoogle : listing.source === "local" ? copy.sourceLocal : null;
  const description = listing.description || listing.shortDescription;
  const formatDate = (value: string) => formatSourceDate(value, locale);
  const screenshot = zoom === null ? undefined : listing.screenshots[zoom];

  return <section className="store-window">
    <div className="store-window__tabs" role="tablist" aria-label={copy.tabsLabel}>
      {PLATFORMS.map((item) => <button key={item} ref={(node) => { tabRefs.current[item] = node; }} role="tab" type="button" id={`${id}-${item}-tab`} aria-controls={`${id}-${item}-panel`} aria-selected={platform === item} tabIndex={platform === item ? 0 : -1} onClick={() => selectPlatform(item)} onKeyDown={onTabKeyDown}>{item === "apple" ? copy.appStore : copy.googlePlay}</button>)}
    </div>
    {PLATFORMS.map((item) => <div key={item} role="tabpanel" id={`${id}-${item}-panel`} aria-labelledby={`${id}-${item}-tab`} hidden={platform !== item}>
      {platform === item && <div className="store-window__content" key={item}>
        <header className="store-window__hero">
          <StoreImage key={listing.icon} className="store-window__icon" src={listing.icon} alt="" width={88} height={88} errorLabel={copy.imageUnavailable} />
          <div className="store-window__identity"><h2 lang={listing.sourceLocale ?? ""} data-source-locale={listing.sourceLocale ?? "unknown"}>{listing.title}</h2>{listing.developer && <p>{listing.developer}</p>}
            {listing.status === "published" && listing.url ? <a className="store-window__download" href={listing.url}>{copy.download}</a> : <span className="store-window__status">{listing.status === "coming-soon" ? copy.comingSoon : copy.unavailable}</span>}
          </div>
        </header>
        {(listing.rating !== undefined || listing.version || listing.updatedAt || listing.releaseDate) && <dl className="store-window__facts">
          {listing.rating !== undefined && <div><dt>{copy.rating}</dt><dd>{listing.rating.toLocaleString(locale, { maximumFractionDigits: 1 })} / 5{listing.ratingCount !== undefined && <small>{listing.ratingCount.toLocaleString(locale)} {copy.ratings}</small>}</dd></div>}
          {listing.version && <div><dt>{copy.version}</dt><dd>{listing.version}</dd></div>}
          {listing.updatedAt && <div><dt>{copy.updated}</dt><dd>{formatDate(listing.updatedAt)}</dd></div>}
          {listing.releaseDate && <div><dt>{copy.released}</dt><dd>{formatDate(listing.releaseDate)}</dd></div>}
        </dl>}
        {listing.screenshots.length > 0 && <section className="store-window__section"><div className="store-window__section-heading"><h3>{copy.screenshots}</h3><div className="store-window__gallery-controls"><button type="button" aria-label={copy.previous} onClick={() => galleryRef.current?.scrollBy({ left: -240, behavior: "auto" })}>‹</button><button type="button" aria-label={copy.next} onClick={() => galleryRef.current?.scrollBy({ left: 240, behavior: "auto" })}>›</button></div></div>
          {listing.screenshotSource === "local" && <p className="store-window__provenance">{copy.sourceLocal}{listing.screenshotLocale && listing.screenshotLocale !== locale ? ` · ${copy.fallbackLanguage}: ${formatContentLanguage(listing.screenshotLocale, locale)}` : ""}</p>}
          <div className="store-window__gallery" ref={galleryRef}>
            {listing.screenshots.map((shot, index) => <button type="button" key={`${shot.src}-${index}`} aria-label={`${copy.openScreenshot} ${index + 1}`} onClick={(event) => { openerRef.current = event.currentTarget; setZoom(index); }}><StoreImage key={shot.src} className="store-window__thumbnail" src={shot.src} alt={`${copy.screenshotAlt} ${index + 1}`} width={shot.width} height={shot.height} errorLabel={copy.imageUnavailable} /></button>)}
          </div>
        </section>}
        {description && <section className="store-window__section"><h3>{copy.description}</h3><StoreText text={description} locale={listing.sourceLocale}/></section>}
        {listing.releaseNotes && <section className="store-window__section"><h3>{copy.whatsNew}</h3><StoreText text={listing.releaseNotes} locale={listing.sourceLocale}/></section>}
        <nav className="store-window__links">
          {getDocumentAvailability("support", appId).available && <DocumentLink type="support" appId={appId}>{copy.support}</DocumentLink>}
          {getDocumentAvailability("privacy", appId).available && <DocumentLink type="privacy" appId={appId}>{copy.privacy}</DocumentLink>}
          {getDocumentAvailability("terms", appId).available && <DocumentLink type="terms" appId={appId}>{documentCopy.termsOfService}</DocumentLink>}
          {appId === "evrune" && <a href="/delete-account/">{documentCopy.deleteAccount}</a>}
        </nav>
        {(source || listing.fetchedAt || (listing.sourceLocale && listing.sourceLocale !== locale) || (listing.description && !listing.sourceLocale)) && <p className="store-window__provenance">{source}{listing.fetchedAt && ` · ${copy.snapshot}: ${formatDate(listing.fetchedAt)}`}{listing.sourceLocale && listing.sourceLocale !== locale && ` · ${copy.fallbackLanguage}: ${formatContentLanguage(listing.sourceLocale, locale)}`}{listing.description && !listing.sourceLocale && ` · ${copy.unknownLanguage}`}</p>}
      </div>}
    </div>)}
    <dialog ref={dialogRef} className="store-window__dialog" aria-label={copy.screenshots} onKeyDown={(event) => {
      if (event.key === "Escape") { event.preventDefault(); event.stopPropagation(); closeZoom(); }
      else if (zoom !== null && (event.key === "ArrowLeft" || event.key === "ArrowRight")) {
        event.preventDefault(); event.stopPropagation();
        setZoom(Math.max(0, Math.min(listing.screenshots.length - 1, zoom + (event.key === "ArrowRight" ? 1 : -1))));
      }
    }} onCancel={(event) => { event.preventDefault(); closeZoom(); }} onClick={(event) => { if (event.target === event.currentTarget) closeZoom(); }}>
      {screenshot && <><button className="store-window__dialog-close" type="button" aria-label={copy.close} onClick={closeZoom}>×</button><StoreImage key={screenshot.src} className="store-window__dialog-image" src={screenshot.src} alt={`${copy.screenshotAlt} ${zoom! + 1}`} width={screenshot.width} height={screenshot.height} errorLabel={copy.imageUnavailable} eager /><div className="store-window__dialog-controls"><button type="button" disabled={zoom === 0} onClick={() => setZoom(zoom! - 1)} aria-label={copy.previous}>‹</button><span aria-live="polite">{zoom! + 1} / {listing.screenshots.length}</span><button type="button" disabled={zoom === listing.screenshots.length - 1} onClick={() => setZoom(zoom! + 1)} aria-label={copy.next}>›</button></div></>}
    </dialog>
  </section>;
}
