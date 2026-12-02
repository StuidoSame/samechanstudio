import type { Metadata } from "next";
import { DocumentRoute, type DocumentRouteQuery } from "../components/documents/DocumentRoute";
import { createPageMetadata } from "../lib/seo";
import { getRequestLocale } from "../i18n/requestLocale";

export async function generateMetadata(): Promise<Metadata> {
  return createPageMetadata("terms", await getRequestLocale());
}

export default function TermsPage({ searchParams }: DocumentRouteQuery) {
  return <DocumentRoute type="terms" searchParams={searchParams} />;
}
