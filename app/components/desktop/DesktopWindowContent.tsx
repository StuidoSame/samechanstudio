"use client";

import { Fragment, useLayoutEffect, useRef, useState } from "react";
import Link from "next/link";
import { useI18n } from "../../i18n/I18nProvider";
import { getDesktopMessages } from "../../i18n/desktopMessages";
import { apps, type AppItem } from "../../lib/apps";
import { SEO_CONTENT } from "../../lib/seo";
import { FEATURED_APPS, getDesktopAppLabel, getFeaturedWindowId, type DesktopWindowId, ZESTOC_ICON } from "./desktopRegistry";
import "./desktop-content.css";
import { ContactForm } from "./ContactForm";
import type { ContactRequest } from "./contactMailto";
import { DeferredStoreWindow } from "../store/DeferredStoreWindow";
import { DocumentLink } from "../documents/DocumentLink";
import { STUDIO_INFORMATION } from "../../lib/studioInformation";

function AppsPortfolio({ open, onOpen }: { open: boolean; onOpen: (id: DesktopWindowId) => void }) {
  const { locale } = useI18n();
  const copy = getDesktopMessages(locale);
  const [selected, setSelected] = useState<AppItem | null>(null);
  const portfolio = useRef<HTMLDivElement>(null);
  const listScroll = useRef(0);
  const selectedRow = useRef<HTMLButtonElement | null>(null);
  useLayoutEffect(() => {
    const scroller = portfolio.current?.closest(".studio-window__content");
    if (!scroller) return;
    scroller.scrollTop = selected ? 0 : listScroll.current;
    if (!selected) selectedRow.current?.focus({ preventScroll: true });
  }, [selected]);
  return (
    <div className="desktop-portfolio" ref={portfolio}>
      <div hidden={selected !== null}>
        <h2>{copy.windowNames.apps}</h2>
        <p>{copy.apps.intro}</p>
        <ul className="desktop-app-list">
          {apps.map((app) => (
            <Fragment key={app.id}><li>
              <button onClick={(event) => {
                const featured = getFeaturedWindowId(app.id);
                if (featured) onOpen(featured);
                else {
                  listScroll.current = portfolio.current?.closest(".studio-window__content")?.scrollTop ?? 0;
                  selectedRow.current = event.currentTarget;
                  setSelected(app);
                }
              }}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={app.icon} width={36} height={36} alt="" loading="lazy" />
                <span><strong>{getDesktopAppLabel(app)}</strong><small>{SEO_CONTENT[locale].home.appDescriptions[app.id] ?? app.tagline}</small></span>
                <span className="desktop-list-chevron" aria-hidden="true">›</span>
              </button>
            </li>
            {app.id === FEATURED_APPS.pulto.id && <li><button onClick={() => onOpen("zestoc")}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={ZESTOC_ICON} width={36} height={36} alt="" loading="lazy" />
              <span><strong>ZESTOC</strong><small>{copy.apps.comingSoon}</small></span><span className="desktop-list-chevron" aria-hidden="true">›</span>
            </button></li>}
            </Fragment>
          ))}
        </ul>
      </div>
      {selected && <div><button className="desktop-back" onClick={() => setSelected(null)}>{copy.apps.back}</button><DeferredStoreWindow key={selected.id} appId={selected.id} open={open} /></div>}
    </div>
  );
}

export function AboutStudio({ onOpenContact }: { onOpenContact?: () => void }) {
  const { locale, messages } = useI18n();
  const copy = getDesktopMessages(locale);
  const [status, setStatus] = useState<"copied" | "copyFailed" | null>(null);
  const copyAttempt = useRef(0);
  const info = STUDIO_INFORMATION;
  const fields = [
    { label: messages.footer.businessNameLabel, value: info.legalBusinessName, lang: "ko" },
    { label: messages.footer.representativeLabel, value: [info.representative, info.representativeRomanization].filter(Boolean).join(" "), lang: "ko" },
    { label: messages.footer.businessRegistrationLabel, value: info.registrationNumber, copyable: true },
    { label: copy.about.businessType, value: info.businessType },
    { label: copy.about.establishedDate, value: info.establishedDate },
    { label: copy.about.businessAddress, value: info.businessAddress },
    { label: copy.about.mailOrderRegistrationNumber, value: info.mailOrderRegistrationNumber },
    { label: messages.footer.emailLabel, value: info.email, href: `mailto:${info.email}`, copyable: true },
    { label: copy.about.website, value: info.website, href: info.website, copyable: true },
  ];
  async function copyValue(value: string) {
    const attempt = ++copyAttempt.current;
    setStatus(null);
    try {
      await navigator.clipboard.writeText(value);
      if (attempt === copyAttempt.current) setStatus("copied");
    } catch {
      if (attempt === copyAttempt.current) setStatus("copyFailed");
    }
  }
  const developer = info.developer;
  return (
    <article className="desktop-about">
      <header className="desktop-about__identity">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={info.logoPath} width={88} height={88} alt="" loading={onOpenContact ? "lazy" : undefined} />
        <h2>{info.studioName}</h2>
        <p className="desktop-about__type">{copy.about.studioType}</p>
        <p className="desktop-about__motto">{copy.about.motto}</p>
        <p>{SEO_CONTENT[locale].home.introduction}</p>
      </header>
      <section className="desktop-about__card" aria-label={copy.about.business}>
        <h3>{copy.about.business}</h3>
        <dl>
          {fields.map(({ label, value, href, copyable, lang }) => value && (
            <div className="desktop-about__row" key={label}>
              <dt>{label}</dt>
              <dd>
                <span lang={lang}>{href ? <a href={href}>{value}</a> : value}</span>
                {copyable && onOpenContact && (
                  <button type="button" aria-label={copy.about.copyValue.replace("{label}", label)} onClick={() => void copyValue(value)}>{copy.about.copy}</button>
                )}
              </dd>
            </div>
          ))}
        </dl>
        {onOpenContact && <p className="desktop-about__copy-status" role="status">{status ? copy.about[status] : ""}</p>}
      </section>
      {developer && (developer.name || developer.role?.[locale] || developer.introduction?.[locale] || developer.githubUrl) && <section className="desktop-about__card">
        <h3>{copy.about.developer}</h3>
        {developer.name && <p>{developer.name}</p>}
        {developer.role?.[locale] && <p>{developer.role[locale]}</p>}
        {developer.introduction?.[locale] && <p>{developer.introduction[locale]}</p>}
        {developer.githubUrl && <a href={developer.githubUrl} target="_blank" rel="noopener noreferrer">GitHub</a>}
      </section>}
      <nav className="desktop-about__links" aria-label={copy.about.officialLinks}>
        <a href={info.githubUrl} target="_blank" rel="noopener noreferrer">GitHub</a>
        {onOpenContact ? <button type="button" onClick={onOpenContact}>{copy.windowNames.contact}</button> : <a href={`mailto:${info.email}`}>{copy.windowNames.contact}</a>}
      </nav>
      <nav className="desktop-policy-links" aria-label={copy.about.policies}>
        <DocumentLink type="support" appId="studio">{copy.menu.support}</DocumentLink>
        <DocumentLink type="privacy" appId="studio">{copy.menu.privacy}</DocumentLink>
        <DocumentLink type="terms" appId="studio">{copy.menu.terms}</DocumentLink>
        <Link href="/delete-account/">{copy.about.deleteAccount}</Link>
      </nav>
      <p className="desktop-about__copyright">© {info.copyrightYear} {info.studioName}</p>
    </article>
  );
}

export function DesktopWindowContent({ id, open, onOpen, contactRequest }: { id: DesktopWindowId; open: boolean; onOpen: (id: DesktopWindowId) => void; contactRequest?: ContactRequest | null }) {
  if (id === "mapary" || id === "pulto") return <DeferredStoreWindow appId={FEATURED_APPS[id].id} open={open} />;
  if (id === "apps") return <AppsPortfolio open={open} onOpen={onOpen} />;
  if (id === "about") return <AboutStudio onOpenContact={() => onOpen("contact")} />;
  if (id === "contact") return <ContactForm contactRequest={contactRequest} />;
  return <DeferredStoreWindow appId="zestoc" open={open} />;
}
