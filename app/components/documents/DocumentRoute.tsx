import { DesktopRoutePage } from "../desktop/DesktopRoutePage";
import { getDocumentApp, getRequestedDocumentAppId, type DocumentWindowType } from "../../lib/documentRegistry";

export type DocumentRouteQuery = {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
};

/** Direct URLs render their complete selected document on the server. */
export async function DocumentRoute({ type, searchParams }: DocumentRouteQuery & { type: DocumentWindowType }) {
  const query = await searchParams;
  const requested = getRequestedDocumentAppId(query?.app);
  const appId = getDocumentApp(requested)?.id ?? requested;
  return <DesktopRoutePage type={type} initialAppId={appId} />;
}
