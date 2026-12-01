import type { Metadata } from "next";
import { DocumentRoute, type DocumentRouteQuery } from "../components/documents/DocumentRoute";
import { createPageMetadata } from "../lib/seo";

export const metadata: Metadata = createPageMetadata("support");

export default function SupportPage({ searchParams }: DocumentRouteQuery) {
  return <DocumentRoute type="support" searchParams={searchParams} />;
}
