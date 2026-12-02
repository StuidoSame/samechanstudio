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
import { StoreWindow } from "../store/StoreWindow";
import { DocumentLink } from "../documents/DocumentLink";

function AppsPortfolio({ onOpen }: { onOpen: (id: DesktopWindowId) => void }) {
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
      {selected && <div><button className="desktop-back" onClick={() => setSelected(null)}>{copy.apps.back}</button><StoreWindow key={selected.id} appId={selected.id} /></div>}
    </div>
  );
}

function AboutStudio() {
  const { locale, messages } = useI18n();
  const copy = getDesktopMessages(locale);
  return (
    <article className="desktop-about">
      <div className="desktop-about__graphic" aria-hidden="true"><span /><span /></div>
      <div>
        <p className="desktop-eyebrow">{copy.windowNames.about}</p>
        <h2>SAME STUDIO</h2>
        <p className="desktop-about__motto">{copy.about.motto}</p>
        <p>{SEO_CONTENT[locale].home.introduction}</p>
        <a className="desktop-text-link" href="https://github.com/StuidoSame" target="_blank" rel="noopener noreferrer">GitHub</a>
        <nav className="desktop-policy-links" aria-label={copy.about.policies}>
          <DocumentLink type="support" appId="studio">{copy.menu.support}</DocumentLink><DocumentLink type="privacy" appId="studio">{copy.menu.privacy}</DocumentLink><DocumentLink type="terms" appId="studio">{copy.menu.terms}</DocumentLink><Link href="/delete-account/">{copy.about.deleteAccount}</Link>
        </nav>
        <details className="desktop-business"><summary>{copy.about.business}</summary><p>{messages.footer.businessNameLabel}: 세임스튜디오 (SAME STUDIO)<br />{messages.footer.businessRegistrationLabel}: 272-08-03608<br />{messages.footer.representativeLabel}: 김동찬 KIM DONGCHAN<br />{messages.footer.emailLabel}: <a href="mailto:contact@samestudio.kr">contact@samestudio.kr</a></p></details>
      </div>
    </article>
  );
}

export function DesktopWindowContent({ id, onOpen, contactRequest }: { id: DesktopWindowId; onOpen: (id: DesktopWindowId) => void; contactRequest?: ContactRequest | null }) {
  if (id === "mapary" || id === "pulto") return <StoreWindow appId={FEATURED_APPS[id].id} />;
  if (id === "apps") return <AppsPortfolio onOpen={onOpen} />;
  if (id === "about") return <AboutStudio />;
  if (id === "contact") return <ContactForm contactRequest={contactRequest} />;
  return <StoreWindow appId="zestoc" />;
}
