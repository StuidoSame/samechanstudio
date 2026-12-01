"use client";

import { Fragment, useLayoutEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { useI18n } from "../../i18n/I18nProvider";
import { getDesktopMessages } from "../../i18n/desktopMessages";
import { apps, type AppItem } from "../../lib/apps";
import { getAppScreenshotSet, getAvailableDetailScreens } from "../../lib/appScreenshots";
import { SEO_CONTENT } from "../../lib/seo";
import { FEATURED_APPS, getDesktopAppLabel, getFeaturedWindowId, type DesktopWindowId, ZESTOC_ICON } from "./desktopRegistry";
import "./desktop-content.css";
import { createContactMailto } from "./contactMailto";

function AppShowcase({ app }: { app: AppItem }) {
  const { locale, messages, format } = useI18n();
  const copy = getDesktopMessages(locale);
  const screenshotSet = getAppScreenshotSet({ appId: app.screenshotId ?? app.id, locale, screen: "phone" });
  const screenshot = screenshotSet.screenshots[0];
  const previewSource = (app.id === "mapary" || app.id === "runtronome") && screenshot
    ? `/assets/desktop-previews/${app.id}-${screenshotSet.locale}.webp`
    : screenshot?.src;
  const details = messages.appDetail.apps[app.id as keyof typeof messages.appDetail.apps]?.iphone;
  const devices = getAvailableDetailScreens(app.screenshotId ?? app.id).map(screen => ({ phone: "iPhone", ipad: "iPad", watch: "Apple Watch" })[screen]);
  if (app.googlePlayUrl) devices.push("Android");
  return (
    <article className="desktop-showcase">
      <div className="desktop-showcase__info">
        {/* Existing official assets are reused without replacing their brand identity. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className="desktop-app-icon" src={app.icon} alt="" width={64} height={64} />
        <h2>{getDesktopAppLabel(app)}</h2>
        <p>{SEO_CONTENT[locale].home.appDescriptions[app.id] ?? app.tagline}</p>
        {details && <ul className="desktop-app-features">{details.keywords.map((feature) => <li key={feature}>{feature}</li>)}</ul>}
        <p className="desktop-app-devices">{devices.join(" · ")}</p>
        <div className="desktop-store-links">
          {app.appStoreUrl && <a href={app.appStoreUrl} target="_blank" rel="noopener noreferrer">App Store</a>}
          {app.googlePlayUrl && <a href={app.googlePlayUrl} target="_blank" rel="noopener noreferrer">Google Play</a>}
        </div>
        <Link className="desktop-text-link" href="/support/">{copy.apps.support}</Link>
      </div>
      {screenshot && (
        <div className="desktop-showcase__preview">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={previewSource} alt={format(copy.apps.screenshotAlt, { name: app.name })} width={screenshot.width} height={screenshot.height} loading="lazy" decoding="async" />
        </div>
      )}
    </article>
  );
}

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
        <h2>Apps</h2>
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
      {selected && <div><button className="desktop-back" onClick={() => setSelected(null)}>{copy.apps.back}</button><AppShowcase key={selected.id + locale} app={selected} /></div>}
    </div>
  );
}

function AboutStudio() {
  const { locale } = useI18n();
  const copy = getDesktopMessages(locale);
  return (
    <article className="desktop-about">
      <div className="desktop-about__graphic" aria-hidden="true"><span /><span /></div>
      <div>
        <p className="desktop-eyebrow">ABOUT</p>
        <h2>SAME STUDIO</h2>
        <p className="desktop-about__motto">{copy.about.motto}</p>
        <p>{SEO_CONTENT[locale].home.introduction}</p>
        <a className="desktop-text-link" href="https://github.com/StuidoSame" target="_blank" rel="noopener noreferrer">GitHub</a>
        <nav className="desktop-policy-links" aria-label={copy.about.policies}>
          <Link href="/support/">{copy.menu.support}</Link><Link href="/privacy/">{copy.menu.privacy}</Link><Link href="/terms/">{copy.menu.terms}</Link><Link href="/delete-account/">{copy.about.deleteAccount}</Link>
        </nav>
        <details className="desktop-business"><summary>{copy.about.business}</summary><p>세임스튜디오 (SAME STUDIO)<br />사업자등록번호 272-08-03608<br />대표자 김동찬 KIM DONGCHAN<br /><a href="mailto:contact@samestudio.kr">contact@samestudio.kr</a></p></details>
      </div>
    </article>
  );
}

function ContactStudio() {
  const { locale } = useI18n();
  const copy = getDesktopMessages(locale);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [prepared, setPrepared] = useState(false);
  const openEmail = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    window.location.href = createContactMailto(name, email, message);
    setPrepared(true);
  };
  return (
    <div className="desktop-contact">
      <h2>Contact</h2>
      <p>{copy.contact.intro}</p>
      <a className="desktop-text-link" href="mailto:contact@samestudio.kr">contact@samestudio.kr</a>
      <form onSubmit={openEmail}>
        <label>{copy.contact.name}<input autoComplete="name" name="name" required maxLength={80} value={name} onChange={(event) => setName(event.target.value)} /></label>
        <label>{copy.contact.email}<input autoComplete="email" type="email" name="email" required maxLength={254} value={email} onChange={(event) => setEmail(event.target.value)} /></label>
        <label>{copy.contact.message}<textarea name="message" required maxLength={5000} value={message} onChange={(event) => setMessage(event.target.value)} /></label>
        <button className="desktop-contact__send" type="submit">{copy.contact.compose}</button>
        <p className="desktop-contact__notice" role="status">{prepared ? copy.contact.prepared : copy.contact.notice}</p>
      </form>
      <Link className="desktop-text-link" href="/support/">{copy.contact.support}</Link>
    </div>
  );
}

export function DesktopWindowContent({ id, onOpen }: { id: DesktopWindowId; onOpen: (id: DesktopWindowId) => void }) {
  const { locale } = useI18n();
  const copy = getDesktopMessages(locale);
  if (id === "mapary" || id === "pulto") return <AppShowcase app={FEATURED_APPS[id]} />;
  if (id === "apps") return <AppsPortfolio onOpen={onOpen} />;
  if (id === "about") return <AboutStudio />;
  if (id === "contact") return <ContactStudio />;
  return <span className="desktop-sr-only">ZESTOC {copy.apps.comingSoon}</span>;
}
