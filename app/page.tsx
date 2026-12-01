import type { Metadata } from "next";
import { HomeExperience } from "./components/HomeExperience";
import { HomeStructuredData } from "./components/HomeStructuredData";
import { createPageMetadata } from "./lib/seo";
import { HomeEntry } from "./components/cinematic-intro/HomeEntry";

export const metadata: Metadata = createPageMetadata("home");

export default function Home() {
  return (
    <>
      <link rel="preload" as="image" href="/assets/cinematic-intro/lavender-desktop.webp?v=1" />
      <HomeStructuredData />
      <HomeEntry><HomeExperience /></HomeEntry>
    </>
  );
}
