import type { Metadata, Viewport } from "next";
import { preload } from "react-dom";
import { FontSizeProvider } from "./accessibility/FontSizeProvider";
import { FONT_SIZE_STORAGE_KEY } from "./accessibility/types";
import { BackgroundAudioProvider } from "./audio/BackgroundAudioProvider";
import { SeoLocaleSync } from "./components/SeoLocaleSync";
import { createCinematicIntroInitializationScript } from "./components/cinematic-intro/introPolicy";
import { I18nProvider } from "./i18n/I18nProvider";
import { LOCALE_STORAGE_KEY } from "./i18n/types";
import { createPageMetadata, FAVICON_LINKS, ROOT_METADATA } from "./lib/seo";
import { PageTransitionProvider } from "./navigation/PageTransitionProvider";
import { ThemeProvider } from "./theme/ThemeProvider";
import { THEME_STORAGE_KEY } from "./theme/types";
import { createFontLocaleInitializationScript } from "./typography/fontLocale";
import "./typography/noto-sans-sc.css";
import "./typography/fonts.css";
import "./globals.css";

const themeInitializationScript = `
  (() => {
    const storageKey = ${JSON.stringify(THEME_STORAGE_KEY)};
    let theme = "dark";
    try {
      const storedTheme = window.localStorage.getItem(storageKey);
      if (storedTheme === "light" || storedTheme === "dark") {
        theme = storedTheme;
      }
    } catch {}

    const root = document.documentElement;
    root.dataset.theme = theme;
    root.style.colorScheme = theme;

    const themeColor = document.querySelector('meta[name="theme-color"]');
    themeColor?.setAttribute(
      "content",
      theme === "dark" ? "#191522" : "#f3eeff",
    );
  })();
`;

const fontSizeInitializationScript = `
  (() => {
    const storageKey = ${JSON.stringify(FONT_SIZE_STORAGE_KEY)};
    let fontSize = "medium";
    try {
      const storedFontSize = window.localStorage.getItem(storageKey);
      if (["small", "medium", "large"].includes(storedFontSize)) {
        fontSize = storedFontSize;
      } else if (storedFontSize !== null) {
        window.localStorage.setItem(storageKey, fontSize);
      }
    } catch {}

    document.documentElement.dataset.fontSize = fontSize;
  })();
`;

export const metadata: Metadata = {
  ...ROOT_METADATA,
  ...createPageMetadata("home"),
};

export const viewport: Viewport = {
  themeColor: "#191522",
  // Vinext 0.0.50 omits viewportFit. Emit one complete tag below instead.
  width: undefined,
  initialScale: undefined,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  // React owns this hint; an explicit font link is hoisted twice by Vinext 0.0.50.
  preload("/fonts/line-seed/en/LINESeedSans_W_Bd.woff2?v=5f11153e44c4", {
    as: "font", type: "font/woff2", crossOrigin: "anonymous",
  });
  return (
    <html lang="ko" suppressHydrationWarning>
      <head>
        <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
        {FAVICON_LINKS.map(link => <link key={link.href} {...link} />)}
        <script dangerouslySetInnerHTML={{ __html: createFontLocaleInitializationScript(LOCALE_STORAGE_KEY) }} />
        <script dangerouslySetInnerHTML={{ __html: themeInitializationScript }} />
        <script
          dangerouslySetInnerHTML={{ __html: fontSizeInitializationScript }}
        />
        <script dangerouslySetInnerHTML={{ __html: createCinematicIntroInitializationScript(process.env.NODE_ENV === "development") }} />
      </head>
      <body>
        <BackgroundAudioProvider>
          <PageTransitionProvider>
            <ThemeProvider>
              <FontSizeProvider>
                <I18nProvider>
                  <SeoLocaleSync />
                  {children}
                </I18nProvider>
              </FontSizeProvider>
            </ThemeProvider>
          </PageTransitionProvider>
        </BackgroundAudioProvider>
      </body>
    </html>
  );
}
