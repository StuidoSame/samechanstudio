import type { Metadata, Viewport } from "next";
import { preload } from "react-dom";
import { FontSizeProvider } from "./accessibility/FontSizeProvider";
import { FONT_SIZE_STORAGE_KEY, initializeFontSize } from "./accessibility/types";
import { BackgroundAudioProvider } from "./audio/BackgroundAudioProvider";
import { SeoLocaleSync } from "./components/SeoLocaleSync";
import { createCinematicIntroInitializationScript } from "./components/cinematic-intro/introPolicy";
import { I18nProvider } from "./i18n/I18nProvider";
import { getRequestLocale } from "./i18n/requestLocale";
import { createPageMetadata, FAVICON_LINKS, ROOT_METADATA } from "./lib/seo";
import { PageTransitionProvider } from "./navigation/PageTransitionProvider";
import { ThemeProvider } from "./theme/ThemeProvider";
import { THEME_STORAGE_KEY, initializeTheme } from "./theme/types";
import "./typography/noto-sans-sc.css";
import "./typography/fonts.css";
import "./globals.css";
import "./appearance.css";

const themeInitializationScript = `(${initializeTheme.toString()})(window, ${JSON.stringify(THEME_STORAGE_KEY)});`;

const fontSizeInitializationScript = `(${initializeFontSize.toString()})(window, ${JSON.stringify(FONT_SIZE_STORAGE_KEY)});`;

export async function generateMetadata(): Promise<Metadata> {
  return { ...ROOT_METADATA, ...createPageMetadata("home", await getRequestLocale()) };
}

export const viewport: Viewport = {
  themeColor: "#191522",
  // Vinext 0.0.50 omits viewportFit. Emit one complete tag below instead.
  width: undefined,
  initialScale: undefined,
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const initialLocale = await getRequestLocale();
  // React owns this hint; an explicit font link is hoisted twice by Vinext 0.0.50.
  preload("/fonts/line-seed/en/LINESeedSans_W_Bd.woff2?v=5f11153e44c4", {
    as: "font", type: "font/woff2", crossOrigin: "anonymous",
  });
  return (
    <html lang={initialLocale} data-font-locale={initialLocale} suppressHydrationWarning>
      <head>
        <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
        {FAVICON_LINKS.map(link => <link key={link.href} {...link} />)}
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
                <I18nProvider initialLocale={initialLocale}>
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
