import type { Metadata } from "next";
import { DesktopExperience } from "./components/desktop/DesktopExperience";
import { HomeStructuredData } from "./components/HomeStructuredData";
import { createPageMetadata } from "./lib/seo";
import { HomeEntry } from "./components/cinematic-intro/HomeEntry";

export const metadata: Metadata = createPageMetadata("home");

export default function Home() {
  return (
    <>
      <link rel="preload" as="image" href="/assets/cinematic-intro/lavender-desktop.webp?v=1" />
      <HomeStructuredData />
      <HomeEntry><DesktopExperience /></HomeEntry>
    </>
  );
}
