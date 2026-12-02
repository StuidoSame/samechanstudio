import type { Metadata } from "next";
import { DesktopRoutePage } from "../components/desktop/DesktopRoutePage";
import { getRequestLocale } from "../i18n/requestLocale";
import { createPageMetadata } from "../lib/seo";

export async function generateMetadata(): Promise<Metadata> {
  return createPageMetadata("about", await getRequestLocale());
}

export default function AboutPage() {
  return <DesktopRoutePage type="about" />;
}
