import { SUPPORTED_LOCALES, type Locale } from "../i18n/types";
import { apps } from "../lib/apps";
import { STUDIO_INFORMATION } from "../lib/studioInformation";
import {
  absoluteUrl,
  SEO_CONTENT,
  SITE_NAME,
  SITE_URL,
} from "../lib/seo";

const organizationId = `${SITE_URL}/#organization`;
const websiteId = `${SITE_URL}/#website`;

export function HomeStructuredData({ locale }: { locale: Locale }) {
  const graph = [
    {
      "@type": "Organization",
      "@id": organizationId,
      name: SITE_NAME,
      url: absoluteUrl("/"),
      logo: absoluteUrl(STUDIO_INFORMATION.logoPath),
      email: STUDIO_INFORMATION.email,
      sameAs: [
        STUDIO_INFORMATION.githubUrl,
        "https://x.com/samechan0412",
        "https://www.instagram.com/do.ob0909",
        "https://www.threads.com/@do.ob0909?hl=ko",
      ],
    },
    {
      "@type": "WebSite",
      "@id": websiteId,
      name: SITE_NAME,
      url: absoluteUrl("/"),
      inLanguage: SUPPORTED_LOCALES,
      publisher: { "@id": organizationId },
    },
    ...apps.flatMap(app => {
      const url = app.appStoreUrl ?? app.googlePlayUrl;
      if (!url) return [];
      return [{
        "@type": "SoftwareApplication",
        "@id": `${SITE_URL}/#software-${app.id}`,
        name: app.name,
        operatingSystem: app.platforms.map(platform => platform === "apple" ? "iOS" : "Android").join(", "),
        description: SEO_CONTENT[locale].home.appDescriptions[app.id],
        url,
        downloadUrl: url,
        image: absoluteUrl(app.icon),
        sameAs: [app.appStoreUrl, app.googlePlayUrl].filter(Boolean),
        author: { "@id": organizationId },
      }];
    }),
  ];
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{
        __html: JSON.stringify({
          "@context": "https://schema.org",
          "@graph": graph,
        }).replaceAll("<", "\\u003c"),
      }}
    />
  );
}
