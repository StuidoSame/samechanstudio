import type { Metadata } from "next";
import { PolicyPageLayout } from "../components/PolicyPageLayout";
import { createPageMetadata } from "../lib/seo";
import { getRequestLocale } from "../i18n/requestLocale";
import { DeleteAccountContent } from "./DeleteAccountContent";
import "./delete-account.css";

export async function generateMetadata(): Promise<Metadata> {
  return createPageMetadata("delete-account", await getRequestLocale());
}

export default function DeleteAccountPage() {
  return (
    <PolicyPageLayout page="delete-account" title="DELETE ACCOUNT">
      <DeleteAccountContent />
    </PolicyPageLayout>
  );
}
