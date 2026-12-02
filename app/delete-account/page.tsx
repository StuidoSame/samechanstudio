import type { Metadata } from "next";
import type { DocumentRouteQuery } from "../components/documents/DocumentRoute";
import { PolicyPageLayout } from "../components/PolicyPageLayout";
import { getRequestedDocumentAppId } from "../lib/documentRegistry";
import { createPageMetadata } from "../lib/seo";
import { getRequestLocale } from "../i18n/requestLocale";
import { DeleteAccountContent } from "./DeleteAccountContent";
import "./delete-account.css";

export async function generateMetadata(): Promise<Metadata> {
  return createPageMetadata("delete-account", await getRequestLocale());
}

export default async function DeleteAccountPage({ searchParams }: DocumentRouteQuery) {
  const query = await searchParams;
  return (
    <PolicyPageLayout page="delete-account" title="DELETE ACCOUNT">
      <DeleteAccountContent appId={getRequestedDocumentAppId(query?.app)} />
    </PolicyPageLayout>
  );
}
