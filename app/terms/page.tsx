import type { Metadata } from "next";
import { DocumentRoute, type DocumentRouteQuery } from "../components/documents/DocumentRoute";
import { createPageMetadata } from "../lib/seo";

export const metadata: Metadata = createPageMetadata("terms");

export default function TermsPage({ searchParams }: DocumentRouteQuery) {
  return <DocumentRoute type="terms" searchParams={searchParams} />;
}
