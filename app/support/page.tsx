import type { Metadata } from "next";
import { DocumentRoute, type DocumentRouteQuery } from "../components/documents/DocumentRoute";
import { createPageMetadata } from "../lib/seo";
import { getRequestLocale } from "../i18n/requestLocale";

export async function generateMetadata(): Promise<Metadata> {
  return createPageMetadata("support", await getRequestLocale());
}

export default function SupportPage({ searchParams }: DocumentRouteQuery) {
  return <DocumentRoute type="support" searchParams={searchParams} />;
}
