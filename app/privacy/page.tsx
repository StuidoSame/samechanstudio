import type { Metadata } from "next";
import { DocumentRoute, type DocumentRouteQuery } from "../components/documents/DocumentRoute";
import { createPageMetadata } from "../lib/seo";

export const metadata: Metadata = createPageMetadata("privacy");

export default function PrivacyPage({ searchParams }: DocumentRouteQuery) {
  return <DocumentRoute type="privacy" searchParams={searchParams} />;
}
