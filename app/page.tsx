import type { Metadata } from "next";
import { DesktopExperience } from "./components/desktop/DesktopExperience";
import { getDesktopAppLabel } from "./components/desktop/desktopRegistry";
import { HomeStructuredData } from "./components/HomeStructuredData";
import { HomeEntry } from "./components/cinematic-intro/HomeEntry";
import { getDesktopMessages } from "./i18n/desktopMessages";
import { getRequestLocale } from "./i18n/requestLocale";
import { getStoreMessages } from "./i18n/storeMessages";
import { apps } from "./lib/apps";
import { createPageMetadata, PAGE_PATHS, SEO_CONTENT } from "./lib/seo";
import { STUDIO_INFORMATION } from "./lib/studioInformation";
import "./public-fallback.css";

export async function generateMetadata(): Promise<Metadata> {
  return createPageMetadata("home", await getRequestLocale());
}

export default async function Home() {
  const locale = await getRequestLocale();
  const copy = getDesktopMessages(locale);
  const store = getStoreMessages(locale);
  const home = SEO_CONTENT[locale].home;
  return (
    <>
      <link rel="preload" as="image" href="/assets/cinematic-intro/lavender-desktop.webp?v=1" />
      <HomeStructuredData locale={locale} />
      <noscript>
        <main className="public-fallback">
          <h1 id="about">{home.heading}</h1>
          <p>{home.introduction}</p>
          <nav aria-label={copy.menu.navigationLabel}>
            <ul className="public-fallback__links">
              <li><a href={PAGE_PATHS.about}>{copy.windowNames.about}</a></li>
              <li><a href={PAGE_PATHS.support}>{copy.menu.support}</a></li>
              <li><a href={PAGE_PATHS.privacy}>{copy.menu.privacy}</a></li>
              <li><a href={PAGE_PATHS.terms}>{copy.menu.terms}</a></li>
              <li><a href={PAGE_PATHS["delete-account"]}>{copy.about.deleteAccount}</a></li>
            </ul>
          </nav>
          <section aria-labelledby="apps">
            <h2 id="apps">{copy.windowNames.apps}</h2>
            <ul className="public-fallback__apps">
              {apps.map(app => {
                const name = getDesktopAppLabel(app);
                return <li key={app.id}>
                  <h3>{name}</h3>
                  <p>{home.appDescriptions[app.id]}</p>
                  <ul className="public-fallback__links">
                    {app.appStoreUrl && <li><a href={app.appStoreUrl} aria-label={`${name} · ${store.appStore}`}>{store.appStore}</a></li>}
                    {app.googlePlayUrl && <li><a href={app.googlePlayUrl} aria-label={`${name} · ${store.googlePlay}`}>{store.googlePlay}</a></li>}
                  </ul>
                </li>;
              })}
            </ul>
          </section>
          <section aria-labelledby="contact">
            <h2 id="contact">{copy.windowNames.contact}</h2>
            <a href={`mailto:${STUDIO_INFORMATION.email}`}>{STUDIO_INFORMATION.email}</a>
          </section>
        </main>
      </noscript>
      <HomeEntry home><DesktopExperience /></HomeEntry>
    </>
  );
}
