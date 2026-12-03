import type { Metadata } from "next";
import { DesktopExperience } from "./components/desktop/DesktopExperience";
import { HomeStructuredData } from "./components/HomeStructuredData";
import { createPageMetadata } from "./lib/seo";
import { HomeEntry } from "./components/cinematic-intro/HomeEntry";
import { getRequestLocale } from "./i18n/requestLocale";

export async function generateMetadata(): Promise<Metadata> {
  return createPageMetadata("home", await getRequestLocale());
}

export default function Home() {
  return (
    <>
      <link rel="preload" as="image" href="/assets/cinematic-intro/lavender-desktop.webp?v=1" />
      <HomeStructuredData />
      <HomeEntry home><DesktopExperience /></HomeEntry>
    </>
  );
}
