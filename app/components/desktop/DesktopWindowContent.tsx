"use client";

import { Fragment, useLayoutEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { useI18n } from "../../i18n/I18nProvider";
import { apps, type AppItem } from "../../lib/apps";
import { getAppScreenshotSet, getAvailableDetailScreens } from "../../lib/appScreenshots";
import { SEO_CONTENT } from "../../lib/seo";
import { FEATURED_APPS, getDesktopAppLabel, getFeaturedWindowId, type DesktopWindowId } from "./desktopRegistry";
import "./desktop-content.css";
import { createContactMailto } from "./contactMailto";

function AppShowcase({ app }: { app: AppItem }) {
  const { locale, messages } = useI18n();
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
        <Link className="desktop-text-link" href="/support/">고객지원</Link>
      </div>
      {screenshot && (
        <div className="desktop-showcase__preview">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={previewSource} alt={`${app.name} 실제 앱 화면`} width={screenshot.width} height={screenshot.height} loading="lazy" decoding="async" />
        </div>
      )}
    </article>
  );
}

function AppsPortfolio({ onOpen }: { onOpen: (id: DesktopWindowId) => void }) {
  const { locale } = useI18n();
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
        <p>SAME STUDIO의 모든 앱을 한곳에서.</p>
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
                <span><strong>{getDesktopAppLabel(app)}</strong><small>{app.tagline}</small></span>
                <span className="desktop-list-chevron" aria-hidden="true">›</span>
              </button>
            </li>
            {app.id === FEATURED_APPS.pulto.id && <li><button onClick={() => onOpen("zestoc")}><span className="desktop-zestoc-placeholder" aria-hidden="true" /><span><strong>ZESTOC</strong><small>출시 준비 중</small></span><span className="desktop-list-chevron" aria-hidden="true">›</span></button></li>}
            </Fragment>
          ))}
        </ul>
      </div>
      {selected && <div><button className="desktop-back" onClick={() => setSelected(null)}>앱 목록</button><AppShowcase key={selected.id + locale} app={selected} /></div>}
    </div>
  );
}

function AboutStudio() {
  const { locale } = useI18n();
  return (
    <article className="desktop-about">
      <div className="desktop-about__graphic" aria-hidden="true"><span /><span /></div>
      <div>
        <p className="desktop-eyebrow">ABOUT</p>
        <h2>SAME STUDIO</h2>
        <p className="desktop-about__motto">Small apps, made with a lot of care.</p>
        <p>{SEO_CONTENT[locale].home.introduction}</p>
        <a className="desktop-text-link" href="https://github.com/StuidoSame" target="_blank" rel="noopener noreferrer">GitHub</a>
        <nav className="desktop-policy-links" aria-label="지원 및 정책">
          <Link href="/support/">Support</Link><Link href="/privacy/">Privacy</Link><Link href="/terms/">Terms</Link><Link href="/delete-account/">Delete Account</Link>
        </nav>
        <details className="desktop-business"><summary>사업자 정보</summary><p>세임스튜디오 (SAME STUDIO)<br />사업자등록번호 272-08-03608<br />대표자 김동찬 KIM DONGCHAN<br /><a href="mailto:contact@samestudio.kr">contact@samestudio.kr</a></p></details>
      </div>
    </article>
  );
}

function ContactStudio() {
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
      <p>앱 이용 문의, 제휴, 오류 제보는 이메일로 연락해주세요.</p>
      <a className="desktop-text-link" href="mailto:contact@samestudio.kr">contact@samestudio.kr</a>
      <form onSubmit={openEmail}>
        <label>이름<input autoComplete="name" name="name" required maxLength={80} value={name} onChange={(event) => setName(event.target.value)} /></label>
        <label>이메일<input autoComplete="email" type="email" name="email" required maxLength={254} value={email} onChange={(event) => setEmail(event.target.value)} /></label>
        <label>메시지<textarea name="message" required maxLength={5000} value={message} onChange={(event) => setMessage(event.target.value)} /></label>
        <button className="desktop-contact__send" type="submit">메일 앱에서 작성</button>
        <p className="desktop-contact__notice" role="status">{prepared ? "메일 앱 열기를 요청했습니다. 전송은 메일 앱에서 완료해 주세요." : "메일 앱을 열어 작성한 내용을 전달합니다."}</p>
      </form>
      <Link className="desktop-text-link" href="/support/">고객지원 문의 안내</Link>
    </div>
  );
}

export function DesktopWindowContent({ id, onOpen }: { id: DesktopWindowId; onOpen: (id: DesktopWindowId) => void }) {
  if (id === "mapary" || id === "pulto") return <AppShowcase app={FEATURED_APPS[id]} />;
  if (id === "apps") return <AppsPortfolio onOpen={onOpen} />;
  if (id === "about") return <AboutStudio />;
  if (id === "contact") return <ContactStudio />;
  return <span className="desktop-sr-only">ZESTOC 출시 준비 중</span>;
}
