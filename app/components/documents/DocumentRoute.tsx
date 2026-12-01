import { DocumentPage } from "./DocumentPage";
import { getDocumentApp, type DocumentWindowType } from "../../lib/documentRegistry";

export type DocumentRouteQuery = {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
};

/** Direct URLs render their complete selected document on the server. */
export async function DocumentRoute({ type, searchParams }: DocumentRouteQuery & { type: DocumentWindowType }) {
  const query = await searchParams;
  const requested = typeof query?.app === "string" ? query.app.slice(0, 100) : "studio";
  const appId = getDocumentApp(requested)?.id ?? requested;
  return <DocumentPage type={type} initialAppId={appId} />;
}
